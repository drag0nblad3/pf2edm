// Maintainer-only Foundry UUID resolution. Never executes rule elements or grants items.
const literalId = x => typeof x === 'string' && /^[A-Za-z0-9_-]+$/.test(x);
const collection = x => typeof x === 'string' && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(x);
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;

// A pack directory is not necessarily its Foundry collection ID. The caller
// must supply an audited pack -> collection mapping from the pinned manifest.
export function buildSourceReferenceIndex(snapshot, packCollections = {}, {allowSourceNames=false} = {}) {
  const records = new Map(), uuids = new Map(), collections = new Set(), names = new Map();
  for (const [pack,name] of Object.entries(packCollections)) {
    if (!snapshot.packs.includes(pack) || !collection(name) || collections.has(name))
      throw Error('Invalid or duplicate collection mapping: '+pack);
    collections.add(name);
  }
  function add(record, parent = null, parentUuid = null) {
    if (!literalId(record.sourceId) || typeof record.id !== 'string' ||
        records.has(record.id)) throw Error('Invalid or duplicate source record: '+record.id);
    if (parent && (record.parentId !== parent.id || record.pack !== parent.pack ||
        record.id !== parent.id+'/item:'+record.sourceId)) throw Error('Invalid embedded identity: '+record.id);
    if (!parent && (record.parentId != null || record.id !== record.pack+':'+record.sourceId))
      throw Error('Invalid root identity: '+record.id);
    records.set(record.id,record);
    const name = Object.hasOwn(packCollections,record.pack) ? packCollections[record.pack] : null;
    // The scanner's current root packs contain NPC Actors or Items. Do not
    // infer UUID namespaces for unknown document types.
    const itemTypes = new Set(['action','feat','spell','equipment','weapon','armor','shield',
      'consumable','treasure','backpack','effect','condition','melee','spellcastingEntry','lore',
      'ancestry','heritage','background','class','deity','kit','book','campaignFeature','physical']);
    let uuid = null;
    if (parent) {
      if (parent.type === 'npc' && parentUuid && itemTypes.has(record.type))
        uuid = parentUuid+'.Item.'+record.sourceId;
    } else if (name) {
      if (record.type === 'npc') uuid = 'Compendium.'+name+'.Actor.'+record.sourceId;
      else if (itemTypes.has(record.type)) uuid = 'Compendium.'+name+'.Item.'+record.sourceId;
    }
    if (uuid) {
      if (uuids.has(uuid)) throw Error('Duplicate canonical UUID: '+uuid);
      uuids.set(uuid,record.id);
      // Foundry's pinned pack compiler converts exact, qualified source names
      // to IDs. Keep ambiguity instead of picking a printing by accident.
      if (allowSourceNames && !parent && typeof record.name==='string' && record.name.trim()===record.name && record.name.length && !/[{}@]/.test(record.name)) {
        const nameKey=uuid.slice(0,uuid.lastIndexOf('.')+1)+record.name;
        const matches=names.get(nameKey)??[];matches.push(record.id);names.set(nameKey,matches);
      }
    }
    for (const item of record.items ?? []) add(item,record,uuid);
  }
  for (const record of snapshot.records) add(record);
  return {records,uuids,collections,names,allowSourceNames};
}

export function resolveSourceReference(index, reference) {
  const fail = code => ({status:'unresolved',code,reference});
  if (typeof reference !== 'string' || !reference.trim()) return fail('invalid-reference');
  if (/[{}@]/.test(reference)) return fail('dynamic-reference');
  // Canonical document references only: no name, slug, sourceIdReference
  // alias, legacy UUID guessing, world actor, or relative embedded lookup.
  if(index.allowSourceNames){
    const match=/^Compendium\.([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\.(Item|Actor)\.(.+)$/.exec(reference);
    if(match&&match[3].trim()===match[3]){
      if(!index.collections.has(match[1]))return fail('unmapped-collection');
      const byId=index.uuids.get(reference),byName=index.names.get(reference)??[];
      const matches=[...new Set([...(byId?[byId]:[]),...byName])];
      if(matches.length>1)return fail('ambiguous-source-name');
      if(matches.length===1){const id=matches[0];return {status:'resolved-source',reference,id,type:index.records.get(id).type};}
      // Embedded canonical UUIDs still use the strict path below.
      if(!/^Compendium\.[^.]+\.[^.]+\.Actor\.[^.]+\.Item\.[^.]+$/.test(reference))return fail('target-not-in-snapshot');
    }
  }
  const parts = reference.split('.');
  if (parts[0] !== 'Compendium' || ![5,7].includes(parts.length) ||
      !collection(parts.slice(1,3).join('.')) || !literalId(parts[4]) ||
      !['Item','Actor'].includes(parts[3]) ||
      (parts.length === 7 && (parts[3] !== 'Actor' || parts[5] !== 'Item' || !literalId(parts[6]))))
    return fail('unsupported-reference-format');
  if (!index.collections.has(parts.slice(1,3).join('.'))) return fail('unmapped-collection');
  const id = index.uuids.get(reference);
  if (!id) return fail('target-not-in-snapshot');
  return {status:'resolved-source',reference,id,type:index.records.get(id).type};
}

// A resolved UUID establishes source identity only. It says nothing about
// whether the item can be granted, its predicate, deletion policy, duplicates,
// reevaluation, alterations, or its runtime representation.
export function auditGrantReferences(snapshot, packCollections = {}, options = {}) {
  const index = buildSourceReferenceIndex(snapshot,packCollections,options);
  const occurrences = [];
  for (const record of [...index.records.values()].sort((a,b)=>compare(a.id,b.id))) {
    if (!Array.isArray(record.system?.rules)) continue;
    record.system.rules.forEach((rule,i)=>{
      if (rule?.key !== 'GrantItem') return;
      const base = {id:record.id+'/rule:'+i,sourceId:record.id,index:i};
      if (rule.ignored === true) {
        occurrences.push({...base,status:'disabled',code:'source-ignored'});
        return;
      }
      if (rule.ignored !== undefined && rule.ignored !== false) {
        occurrences.push({...base,status:'unresolved',code:'invalid-ignored-flag'});
        return;
      }
      const result = resolveSourceReference(index,rule.uuid);
      if (result.status === 'resolved-source' && ['npc','character','hazard','vehicle','army','familiar'].includes(result.type)) {
        occurrences.push({...base,status:'unresolved',code:'grant-target-is-actor',reference:rule.uuid});
        return;
      }
      occurrences.push({...base,...result,targetId:result.id,id:base.id});
    });
  }
  const counts = {resolvedSource:0,unresolved:0,disabled:0};
  const reasons = new Map();
  for (const occurrence of occurrences) {
    if (occurrence.status === 'resolved-source') counts.resolvedSource++;
    else if (occurrence.status === 'disabled') counts.disabled++;
    else {
      counts.unresolved++;
      reasons.set(occurrence.code,(reasons.get(occurrence.code)??0)+1);
    }
  }
  return {counts,reasons:Object.fromEntries([...reasons].sort(([a],[b])=>compare(a,b))),occurrences};
}
