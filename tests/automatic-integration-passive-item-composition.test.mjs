import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {readPack} from '../scripts/foundry-subclass-resource-review.mjs';
import {itemOperation,itemGapCensus} from '../scripts/foundry-passive-item-review.mjs';
const {composition:c}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const dir=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(dir);
const raw=new Map(readPack(dir,archive,'feats').map(r=>[r.id,r])),nodes=new Map(c.nodes.map(n=>[n.id,n]));
const expected=new Map();
for(const r of c.records)for(const id of r.closure.documentIds){
 const n=nodes.get(id);if(!n)continue;
 for(const [i,row] of raw.get(id).system.rules.entries()){
  if(row.key!=='ItemAlteration'||row.ignored===true)continue;
  const prop=typeof row.property==='string'?row.property:'[missing-or-dynamic]';
  const x=expected.get(prop)??{roots:new Set(),blocked:new Set(),candidates:new Set(),occurrences:new Set()};
  x.roots.add(r.id);x.occurrences.add(id+'/rule:'+i);
  x[n.operations[i].kind==='item'?'candidates':'blocked'].add(r.id);expected.set(prop,x);
 }
}
assert.equal(c.itemGaps.properties.length,expected.size);
for(const p of c.itemGaps.properties){
 const e=expected.get(p.property);assert.ok(e);
 assert.deepEqual([p.uniqueRoots,p.blockedRoots,p.shapeCandidateRoots,p.uniqueOccurrences],[e.roots.size,e.blocked.size,e.candidates.size,e.occurrences.size]);
}
for(const k of c.itemGaps.combinations){
 assert.equal(k.rootIds.length,k.uniqueRoots);assert.equal(k.occurrenceIds.length,k.uniqueOccurrences);
 assert.equal(new Set(k.rootIds).size,k.uniqueRoots);assert.equal(new Set(k.occurrenceIds).size,k.uniqueOccurrences);
 for(const id of k.rootIds)assert.ok(c.records.some(r=>r.id===id&&r.closure.documentIds.some(d=>k.occurrenceIds.some(o=>o.startsWith(d+'/rule:')))));
}
assert.ok(c.itemGaps.properties.length>0);
assert.equal(c.itemGaps.readinessPromotion,false);
// Test the shape adapter against a pinned synthetic row, including stale
// archive stamp and unsupported predicate/operand rejection.
import {createHash} from 'node:crypto';
const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const doc={id:'feats:fixture',revision:c.revision,sourceFingerprint:'a'.repeat(64),dependencyIds:[]};
const fixture=(extra={})=>{
 const raw={key:'ItemAlteration',itemType:'armor',property:'check-penalty',mode:'upgrade',value:0,...extra},id=doc.id+'/rule:0',rawFingerprint=hash(raw);
 const row={id,key:raw.key,raw,rawFingerprint,stages:{translation:'translated-candidate'}};
 const candidate={id,rawFingerprint,sourceProperty:raw.property,nativeProperty:raw.property,itemType:raw.itemType,mode:raw.mode,value:raw.value,sourcePriority:null,selection:'reviewed-physical-instance-required'};
 const entry={id:doc.id,revision:doc.revision,fingerprint:doc.sourceFingerprint,dependencyIds:[],inventory:[{id,rawFingerprint}],candidates:[candidate]};
 return {row,entry};
};
const {row,entry}=fixture();assert.equal(itemOperation(doc,row,entry).kind,'item');
assert.throws(()=>itemOperation(doc,row,{...entry,fingerprint:'b'.repeat(64)}),/Stale item review/);
assert.throws(()=>itemOperation(doc,row,{...entry,candidates:[{...entry.candidates[0],value:9}]}),/Stale item candidate/);
for(const extra of [{predicate:['unknown']},{value:'@actor.level'}]){const f=fixture(extra);assert.equal(itemOperation(doc,f.row,f.entry),null)}
console.log(JSON.stringify({itemPropertyFamilies:expected.size,propertyModeContextCombinations:c.itemGaps.combinations.length,readinessPromotion:false}));
