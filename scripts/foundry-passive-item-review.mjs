// Exact review index join. Keep physical item selection, order, fresh
// baseline and authority unresolved; never infer them from source shape.
import {createHash} from 'node:crypto';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
export function itemOperation(doc,row,entry){
 if(row.key!=='ItemAlteration'||row.stages.translation==='disabled'||!entry)return null;
 if(entry.id!==doc.id||entry.revision!==doc.revision||entry.fingerprint!==doc.sourceFingerprint||
   digest(entry.dependencyIds)!==digest(doc.dependencyIds)||!entry.inventory.some(x=>x.id===row.id&&x.rawFingerprint===row.rawFingerprint))throw Error('Stale item review '+row.id);
 const c=entry.candidates.find(x=>x.id===row.id);
 if(!c)return null;
 const raw=row.raw;
 if(c.rawFingerprint!==row.rawFingerprint||digest(raw)!==row.rawFingerprint||c.sourceProperty!==raw.property||c.itemType!==raw.itemType||c.mode!==raw.mode||digest(c.value)!==digest(raw.value))throw Error('Stale item candidate '+row.id);
 // An item predicate must bind to actual selected-item/effect context.
 // This first batch accepts only unconditional integer operands.
 if(!Number.isSafeInteger(c.value)||raw.predicate!==undefined&&(!Array.isArray(raw.predicate)||raw.predicate.length))return null;
 return {kind:'item',candidate:c,requiredPolicy:['physical-item-selection','property-mapping','priority-order','fresh-native-item-base','ownership','native-overlap']};
}
// Ranking includes every affected cohort root once per exact property,
// item type, mode and reason, even when it also has other blockers.
export function itemGapCensus(records,nodes,rowsBy,itemReview){
 const byKey=new Map(),byProperty=new Map();
 for(const r of records){
  for(const id of r.closure.documentIds){
   const n=nodes.get(id);if(!n)continue;
   const rows=rowsBy.get(id)??[],review=itemReview.get(id);
   for(const row of rows.filter(x=>x.key==='ItemAlteration'&&x.stages.translation!=='disabled')){
    const raw=row.raw,op=n.operations.find(x=>x.id===row.id);
    const status=op?.kind==='item'?'shape-candidate':'blocked';
    const reason=status==='shape-candidate'?'explicit-binding-required':review?.issues.find(x=>x.occurrenceId===row.id)?.code??'unmapped-item-context-or-operand';
    const property=typeof raw.property==='string'?raw.property:'[missing-or-dynamic]';
    const itemType=typeof raw.itemType==='string'?raw.itemType:'[unspecified]';
    const mode=typeof raw.mode==='string'?raw.mode:'[unspecified]';
    const key=JSON.stringify([property,itemType,mode,status,reason]);
    const x=byKey.get(key)??{property,itemType,mode,status,reason,roots:new Set(),occurrences:new Set()};
    x.roots.add(r.id);x.occurrences.add(row.id);byKey.set(key,x);
    const y=byProperty.get(property)??{property,roots:new Set(),blocked:new Set(),candidates:new Set(),occurrences:new Set()};
    y.roots.add(r.id);y.occurrences.add(row.id);y[status==='blocked'?'blocked':'candidates'].add(r.id);byProperty.set(property,y);
   }
  }
 }
 const rank=(a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(JSON.stringify(a),JSON.stringify(b));
 const combinations=[...byKey.values()].map(x=>({property:x.property,itemType:x.itemType,mode:x.mode,status:x.status,reason:x.reason,uniqueRoots:x.roots.size,uniqueOccurrences:x.occurrences.size,rootIds:[...x.roots].sort(cmp),occurrenceIds:[...x.occurrences].sort(cmp)})).sort(rank);
 const properties=[...byProperty.values()].map(x=>({property:x.property,uniqueRoots:x.roots.size,blockedRoots:x.blocked.size,shapeCandidateRoots:x.candidates.size,uniqueOccurrences:x.occurrences.size})).sort(rank);
 return {properties,combinations,readinessPromotion:false};
}
