// Review-only conversion of exact, previously reviewed save-trait aliases
// into the native trait predicate. No new runtime provider or evaluator.
import assert from 'node:assert/strict';
export const reviewedSaveTraits=Object.freeze(['emotion','fear','plant','poison','wood','air','electricity','inhaled']);
const traits=new Set(reviewedSaveTraits),saves=new Set(['fortitude','reflex','will']);
export function bindReviewedEffectTraits(predicate,selector){
 const changes=new Set();
 function visit(p){
  if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Invalid predicate node');
  if(Object.keys(p).length===1){
   if(Array.isArray(p.all))return {all:p.all.map(visit)};
   if(Array.isArray(p.any))return {any:p.any.map(visit)};
   if(Object.hasOwn(p,'not'))return {not:visit(p.not)};
   if(typeof p.option==='string'&&saves.has(selector)&&p.option.startsWith('effect:trait:')){
    const id=p.option.slice('effect:trait:'.length);
    if(traits.has(id)){changes.add(id);return {trait:{domain:'effect',id}};}
   }
  }
  return p;
 }
 return {predicate:visit(predicate),traits:[...changes].sort()};
}
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=x=>[...new Set(x)].sort(cmp);
// Count exact missing requirements; group only for prioritization, never infer
// that a prefix represents a complete semantic option provider.
export function optionGroup(option){
 if(typeof option!=='string')return 'invalid';
 if(option.includes('{')||option.includes('@'))return 'dynamic';
 if(!option.includes(':'))return 'bare-option';
 const parts=option.split(':');
 return parts.slice(0,parts.length>2?2:1).join(':');
}
export function summarizeBridgeGaps(rows){
 const groups=new Map(),exact=new Map(),sources=new Map();
 const add=(map,key,r)=>{
  const v=map.get(key)??{key,occurrences:new Set(),sources:new Set(),soleGroupOccurrences:new Set()};
  v.occurrences.add(r.id);v.sources.add(r.sourceId);map.set(key,v);return v;
 };
 for(const r of rows){
  assert.ok(typeof r.id==='string'&&typeof r.sourceId==='string'&&Array.isArray(r.requirements));
  const requirements=sorted(r.requirements),keys=sorted(requirements.map(k=>k.startsWith('option:')?'option:'+optionGroup(k.slice(7)):k.startsWith('selector:')?'selector:'+optionGroup(k.slice(9)):k.startsWith('numeric:')?'numeric:'+optionGroup(k.slice(8)):k.startsWith('fact:')?'fact:'+optionGroup(k.slice(5)):k));
  const source=sources.get(r.sourceId)??new Set();requirements.forEach(k=>source.add(k));sources.set(r.sourceId,source);
  for(const k of requirements)add(exact,k,r);
  for(const k of keys){const g=add(groups,k,r);if(keys.length===1)g.soleGroupOccurrences.add(r.id);}
 }
 const rank=map=>[...map.values()].map(v=>({key:v.key,occurrences:v.occurrences.size,sources:v.sources.size,soleGroupOccurrences:v.soleGroupOccurrences.size})).sort((a,b)=>b.sources-a.sources||b.occurrences-a.occurrences||cmp(a.key,b.key));
 return {scope:'bridge requirements only; not complete source readiness or marginal RAW unlocks',rows:rows.length,sources:sources.size,groups:rank(groups),exact:rank(exact)};
}
