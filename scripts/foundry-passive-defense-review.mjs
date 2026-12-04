// Review-only shapes for explicit damage-type defenses. Do not translate
// condition/effect immunities, broad/ambiguous defense selectors, dynamic
// values, exceptions, overrides or native duplicate arbitration here.
import {createHash} from 'node:crypto';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const canon=x=>Array.isArray(x)?x.map(canon):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canon(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canon(x))).digest('hex');
export const damageTypes=['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','positive','negative'];
const families=new Map([['Resistance','resistances'],['Weakness','weaknesses'],['Immunity','immunities']]);
export function defenseOperation(doc,row,revision){
 const r=row.raw;if(!obj(r)||!families.has(r.key)||row.stages.translation==='disabled')return null;
 if(row.sourceId!==doc.id||row.id!==doc.id+'/rule:'+row.index||!doc.occurrenceIds.includes(row.id)||doc.revision!==revision||hash(r)!==row.rawFingerprint)throw Error('Stale defense occurrence '+row.id);
 // Source arrays are explicit alternatives, not conjunctions. Expand into
 // one atomic defense per distinct type. No physical/all-damage/precision
 // alias, because the effect grouping and exception contract differs.
 const types=Array.isArray(r.type)?r.type:[r.type];
 if(!types.length||types.length>damageTypes.length||new Set(types).size!==types.length||!types.every(t=>damageTypes.includes(t)))return null;
 if(!Object.keys(r).every(k=>['key','type','value','predicate','ignored','label','exceptions','doubleVs'].includes(k))||r.ignored!==undefined&&r.ignored!==false||
   r.predicate!==undefined&&(!Array.isArray(r.predicate)||r.predicate.length)||
   r.exceptions!==undefined&&(!Array.isArray(r.exceptions)||r.exceptions.length)||
   r.doubleVs!==undefined&&(!Array.isArray(r.doubleVs)||r.doubleVs.length)||
   r.label!==undefined&&typeof r.label!=='string')return null;
 if(r.key==='Immunity'?r.value!==undefined:!Number.isSafeInteger(r.value)||r.value<=0)return null;
 return {kind:'defense',family:families.get(r.key),types:[...types].sort(cmp),...(r.key==='Immunity'?{}:{value:r.value}),
  requiredPolicy:['authoritative-target-acquisition','fresh-defense-inventory','damage-type-edition-mapping','same-type-native-overlap','effect-grouping','source-prose']};
}
export function defenseGapCensus(records,nodes,rowsBy){
 const out=new Map();
 for(const r of records)for(const id of r.closure.documentIds){
  const n=nodes.get(id);if(!n)continue;
  for(const row of (rowsBy.get(id)??[]).filter(x=>families.has(x.key)&&x.stages.translation!=='disabled')){
   const raw=row.raw,op=n.operations.find(o=>o.id===row.id),types=[raw.type].flat();
   const typeKey=types.length&&types.every(t=>typeof t==='string')?types.join('|'):'[dynamic-or-missing]';
   const status=op?.kind==='defense'?'shape-candidate':'blocked';
   const key=JSON.stringify([row.key,typeKey,status]),e=out.get(key)??{family:row.key,typeKey,status,roots:new Set(),occurrences:new Set()};
   e.roots.add(r.id);e.occurrences.add(row.id);out.set(key,e);
  }
 }
 return [...out.values()].map(x=>({family:x.family,typeKey:x.typeKey,status:x.status,uniqueRoots:x.roots.size,uniqueOccurrences:x.occurrences.size})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(JSON.stringify(a),JSON.stringify(b)));
}
