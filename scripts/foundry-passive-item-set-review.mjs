// Literal set-property source review for the *existing* passive item census.
// No generic item writer, no trait capability activation, no inferred target.
import {createHash} from 'node:crypto';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const same=(a,b)=>digest(a)===digest(b);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const index=(xs,key)=>{const m=new Map();for(const x of xs){const k=key(x);check(!m.has(k),'Duplicate identity '+k);m.set(k,x)}return m};
const properties=new Set(['traits','other-tags']);
const token=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(x);
const allowed=new Set(['key','property','itemType','mode','value','predicate','priority','ignored','label','fromEquipment','itemId']);
const ordered=x=>[...new Set(x)].sort(cmp);
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export function classifyLiteralItemSet(row){
 const raw=row?.raw;
 if(!obj(raw)||raw.key!=='ItemAlteration'||!properties.has(raw.property)||raw.ignored===true)return {status:'out-of-scope'};
 const issues=[];
 if(!Object.keys(raw).every(k=>allowed.has(k))||raw.ignored!==undefined&&raw.ignored!==false||raw.label!==undefined&&typeof raw.label!=='string')issues.push('unsupported-set-fields');
 if(!token(raw.itemType))issues.push('unmapped-item-type');
 if(!['add','remove'].includes(raw.mode))issues.push('unsupported-set-mode');
 // Only one literal token; array/update/replacement semantics not inferred.
 if(!token(raw.value))issues.push('unsupported-set-value');
 if(raw.priority!==undefined&&!Number.isSafeInteger(raw.priority))issues.push('unsupported-priority');
 if(raw.fromEquipment!==undefined&&typeof raw.fromEquipment!=='boolean')issues.push('unsupported-equipment-selector');
 // Arbitrary or injected item IDs are not a reviewed selection contract.
 if(raw.itemId!==undefined)issues.push('explicit-item-id-binding-required');
 const predicate=raw.predicate===undefined?{status:'absent'}:row.syntax?.predicate??{status:'blocked',code:'missing-predicate-syntax'};
 if(!['absent','syntax-only'].includes(predicate.status))issues.push('unsupported-set-predicate');
 const selection={itemType:raw.itemType??null,fromEquipment:raw.fromEquipment??null,itemId:raw.itemId??null,predicate};
 return {status:issues.length?'blocked':'literal-item-set-source-review',property:raw.property,mode:raw.mode??null,value:raw.value??null,selection,
  sourcePriority:raw.priority??null,issues,requires:['actual-item-selection','authoritative-selected-item-context','fresh-native-set-base','typed-token-registry-and-scope','owner-lifecycle-and-order','native-overlap','source-prose-and-independent-verification']};
}
// Pure set fixture, not Foundry parity or a native mutation command.
// Stable order is deliberately not a policy; compare membership only.
export function setMembershipFixture(base,mode,value){
 if(!Array.isArray(base)||!base.every(token)||new Set(base).size!==base.length||!token(value)||!['add','remove'].includes(mode))return null;
 const set=new Set(base);
 if(mode==='add')set.add(value);else set.delete(value);
 return ordered(set);
}
export function buildItemSetReview(archive,report,packet){
 const c=packet?.composition??packet;
 check(archive.integrityVerified===true&&archive.manifest.revision===report.revision&&c?.revision===report.revision,'Unverified set review revision');
 check(c.schemaVersion===1&&c.summary?.runtimeBound===0&&c.summary.executable===0&&c.summary.verified===0&&Array.isArray(c.itemGaps?.combinations),'Invalid item composition census');
 const docs=index(report.documents,x=>x.id),rows=index(report.occurrences,x=>x.id),raw=index(archive.rules,x=>x.record.id),roots=index(c.records,x=>x.id),nodes=index(c.nodes,x=>x.id);
 // Use exact property census occurrence IDs, then reconcile each affected
 // root through the actual closure rather than count repeated references.
 const byOccurrence=new Map();
 for(const combination of c.itemGaps.combinations.filter(x=>properties.has(x.property))){
  check(combination.rootIds.length===combination.uniqueRoots&&new Set(combination.rootIds).size===combination.uniqueRoots&&combination.occurrenceIds.length===combination.uniqueOccurrences&&new Set(combination.occurrenceIds).size===combination.uniqueOccurrences,'Invalid item property census');
  for(const id of combination.occurrenceIds){
   const row=rows.get(id),d=docs.get(row?.sourceId),rec=raw.get(row?.sourceId)?.record;
   check(row&&d&&rec&&d.revision===report.revision&&d.archiveFingerprint===archive.documentFingerprints.get(d.id)&&hash(d.sourceFingerprint)&&
    row.id===d.id+'/rule:'+row.index&&d.occurrenceIds.includes(id)&&same(row.raw,rec.system.rules[row.index])&&row.rawFingerprint===digest(row.raw)&&
    row.raw.property===combination.property&&row.raw.ignored!==true,'Stale item set occurrence '+id);
   check(!byOccurrence.has(id),'Duplicate item set occurrence '+id);
   const affected=combination.rootIds.filter(rootId=>roots.get(rootId)?.closure.documentIds.includes(d.id));
   check(affected.length>0&&nodes.get(d.id)?.operations.some(o=>o.id===id&&o.rawFingerprint===row.rawFingerprint),'Unreconciled item set occurrence '+id);
   const shape=classifyLiteralItemSet(row);
   check(shape.status!=='out-of-scope','Unexpected set property '+id);
   const fixtureCases=shape.status==='literal-item-set-source-review'?[[],[row.raw.value],['fixture-other'].filter(x=>x!==row.raw.value)].map(base=>({base,expected:setMembershipFixture(base,row.raw.mode,row.raw.value)})):[];
   byOccurrence.set(id,{id,source:{id:d.id,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint},rawFingerprint:row.rawFingerprint,raw:row.raw,rootIds:ordered(affected),shape,fixtureCases});
  }
 }
 const records=[...byOccurrence.values()].sort((a,b)=>cmp(a.id,b.id));
 const expected=new Set();
 for(const n of c.nodes)for(const o of n.operations){
  const row=rows.get(o.id);
  if(row?.raw?.key==='ItemAlteration'&&row.raw.ignored!==true&&properties.has(row.raw.property))expected.add(o.id);
 }
 // Only nodes reached by the passive cohort qualify.
 const reached=new Set(c.records.flatMap(r=>r.closure.documentIds));
 const actualExpected=[...expected].filter(id=>reached.has(rows.get(id).sourceId));
 check(same(ordered(actualExpected),ordered(byOccurrence.keys())),'Item set occurrence census mismatch');
 const candidates=records.filter(x=>x.shape.status==='literal-item-set-source-review');
 const propertiesSummary=[...properties].map(property=>{
  const all=records.filter(r=>r.shape.property===property),good=candidates.filter(r=>r.shape.property===property);
  return {property,occurrences:all.length,candidateOccurrences:good.length,uniqueRoots:ordered(all.flatMap(r=>r.rootIds)).length,candidateAffectedRoots:ordered(good.flatMap(r=>r.rootIds)).length};
 });
 const blockers=new Map();
 for(const r of records)for(const code of r.shape.issues){const s=blockers.get(code)??new Set();for(const id of r.rootIds)s.add(id);blockers.set(code,s);}
 return {revision:report.revision,scope:'Literal set property source evidence; no selection, execution, trait capability or complete root credit',records,
  summary:{occurrences:records.length,candidateOccurrences:candidates.length,candidateAffectedRoots:ordered(candidates.flatMap(r=>r.rootIds)).length,properties:propertiesSummary,
   blockers:[...blockers].map(([code,ids])=>({code,uniqueRoots:ids.size})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(a.code,b.code)),runtimeBound:0,executable:0,verified:0}};
}
