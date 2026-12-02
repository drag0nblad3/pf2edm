// Offline, maintainer-only source preservation. No Foundry code is executed.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {revision, packs as creaturePacks} from './build-pf2e-bestiary.mjs';

export const sourcePacks = [...creaturePacks, 'actions', 'equipment', 'feats', 'spells', 'familiar-abilities'];
const openLicenses = new Set(['ORC', 'OGL']);
const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const publication = d => d.system?.publication ?? d.system?.details?.publication;
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const relative = (root,file) => path.relative(root,file).split(path.sep).join('/');

// Preserve JSON, including false, zero, null, nested predicates, dynamic values,
// brackets, overlays and descriptions. Never interpret a Foundry expression here.
export function preserveDocument(d, pack, file, diagnostics, parent = null) {
  const p = publication(d);
  const license = p?.license ?? parent?.license;
  const origin = { pack, file, sourceId: d._id ?? null, parentId: parent?.id ?? null };
  if (!openLicenses.has(license)) {
    diagnostics.push({ code:'license-not-open-or-missing', ...origin, license:license ?? null });
    return null;
  }
  if (typeof d._id !== 'string' || !d._id || !isObject(d.system)) {
    diagnostics.push({ code:'invalid-source-document', ...origin });
    return null;
  }
  const id = parent ? parent.id + '/item:' + d._id : pack + ':' + d._id;
  const record = {
    id, ...origin, name:d.name ?? '', type:d.type ?? null, license,
    publication:p ?? parent?.publication ?? null,
    sourceIdReference:d.flags?.core?.sourceId ?? d._stats?.compendiumSource ?? null,
    system:d.system,
  };
  if (Array.isArray(d.items)) {
    record.items = d.items.map(item => preserveDocument(item, pack, file, diagnostics, record))
      .filter(Boolean).sort((a,b) => compare(a.id,b.id));
  }
  return record;
}

export function inventory(records, diagnostics = []) {
  const keys = new Map();
  const predicates = new Map();
  const ids = new Set();
  const unresolved = [];
  const increment = (map,key) => map.set(key,(map.get(key) ?? 0)+1);
  function predicateShape(value) {
    if (typeof value === 'string') increment(predicates,'option-string');
    else if (Array.isArray(value)) {
      increment(predicates,'array');
      value.forEach(predicateShape);
    } else if (isObject(value)) {
      const entries = Object.entries(value);
      if (!entries.length) increment(predicates,'empty-object');
      for (const [operator,operand] of entries) {
        increment(predicates,'operator:'+operator);
        predicateShape(operand);
      }
    } else increment(predicates,value === null ? 'null' : typeof value);
  }
  function visit(record) {
    if (ids.has(record.id)) throw Error('Duplicate source document: '+record.id);
    ids.add(record.id);
    const rules = record.system.rules;
    if (rules !== undefined && !Array.isArray(rules)) {
      diagnostics.push({code:'invalid-rule-list',id:record.id});
    }
    if (Array.isArray(rules)) rules.forEach((rule,index) => {
      const ref = {id:record.id,index};
      if (!isObject(rule) || typeof rule.key !== 'string' || !rule.key.trim()) {
        diagnostics.push({code:'invalid-rule-element',...ref});
        unresolved.push({...ref,key:null,status:'malformed'});
        return;
      }
      increment(keys,rule.key);
      if (Object.hasOwn(rule,'predicate')) predicateShape(rule.predicate);
      // Until an authoritative adapter is registered, presence does not imply support.
      unresolved.push({...ref,key:rule.key,status:'untranslated'});
    });
    (record.items ?? []).forEach(visit);
  }
  records.forEach(visit);
  const counts = map => Object.fromEntries([...map].sort(([a],[b]) => compare(a,b)));
  return {documentCount:ids.size, ruleElementCount:unresolved.length,
    keyCounts:counts(keys), predicateShapes:counts(predicates), unresolved, diagnostics};
}

function walk(dir) {
  return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>compare(a.name,b.name)).flatMap(entry => {
    const file = path.join(dir,entry.name);
    return entry.isDirectory() ? walk(file) :
      entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_') ? [file] : [];
  });
}
export function buildRuleSources(root, selected = sourcePacks) {
  const records = [], diagnostics = [];
  if (!selected.length || new Set(selected).size !== selected.length ||
      selected.some(pack => !sourcePacks.includes(pack))) throw Error('Invalid source pack selection');
  for (const pack of [...selected].sort(compare)) {
    const files = walk(path.join(root,pack));
    if (!files.length) throw Error('Empty source pack: '+pack);
    const before = records.length;
    for (const file of files) {
      const d = JSON.parse(fs.readFileSync(file,'utf8'));
      const record = preserveDocument(d,pack,relative(root,file),diagnostics);
      if (record) records.push(record);
    }
    if (records.length === before) throw Error('No eligible source documents: '+pack);
  }
  records.sort((a,b)=>compare(a.id,b.id));
  return {schemaVersion:1, upstream:'foundryvtt/pf2e', expectedRevision:revision,
    packs:[...selected].sort(compare), records, inventory:inventory(records,diagnostics)};
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [root,out,...selected] = process.argv.slice(2);
  if (!root || !out) throw Error('Usage: node scripts/build-pf2e-rule-sources.mjs <packs/pf2e> <output.json> [pack ...]');
  const snapshot = buildRuleSources(root,selected.length ? selected : sourcePacks);
  // Explicit output only: normal builds and existing compendium refreshes are unchanged.
  fs.writeFileSync(out,JSON.stringify(snapshot)+'\n');
  console.log(JSON.stringify({documents:snapshot.inventory.documentCount,
    rules:snapshot.inventory.ruleElementCount, keys:snapshot.inventory.keyCounts},null,2));
}
