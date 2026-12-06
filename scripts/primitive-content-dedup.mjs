// Exact review-work sharing, NOT actor acquisition or runtime equivalence.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function canonical(x){
 if(Array.isArray(x))return x.map(canonical);
 if(x!==null&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])]));
 return x;
}
export function reviewKey(record){
 const system={...record.system};
 // A spellcasting entry locator belongs to the instance. Preserve it in the
 // alias. Do not normalize any other location shape, rules, traits, slug,
 // formulas, description, damage IDs, publication/remaster or actor statistics.
 if(record.type==='spell'&&system.location&&Object.keys(system.location).length===1&&typeof system.location.value==='string')delete system.location;
 return hash(JSON.stringify(canonical({type:record.type,name:record.name,system,
  publication:record.publication??null,license:record.license??null})));
}
export function createReviewGroups(){
 const groups=new Map(),ids=new Set();
 return {
  add(record,entry){
   if(ids.has(record.id))throw Error('Duplicate review alias '+record.id);ids.add(record.id);
   const key=reviewKey(record);
   if(!groups.has(key))groups.set(key,{key,type:record.type,name:record.name,aliases:[],representative:record.id});
   const group=groups.get(key);
   group.aliases.push({id:record.id,parentId:record.parentId??null,rootId:entry.rootId,sourceFile:entry.sourceFile,
    sourceFingerprint:entry.sourceFingerprint,sourceIdReference:record.sourceIdReference??null,
    location:record.system?.location??null,priorityLevel:entry.priorityLevel??null});
   // Prefer a standalone source to an embedded copy, then stable lexical ID.
   const current=group.aliases.find(a=>a.id===group.representative);
   if((current.parentId&&!record.parentId)||Boolean(current.parentId)===Boolean(record.parentId)&&cmp(record.id,current.id)<0)group.representative=record.id;
   return key;
  },
  finish(){
   const rows=[...groups.values()].sort((a,b)=>cmp(a.key,b.key));
   for(const g of rows)g.aliases.sort((a,b)=>cmp(a.id,b.id));
   const types={};
   for(const g of rows){const t=types[g.type]??={groups:0,records:0};t.groups++;t.records+=g.aliases.length;}
   return {groups:rows,summary:{records:ids.size,reviewGroups:rows.length,repeatedRecords:ids.size-rows.length,
    repeatedGroups:rows.filter(g=>g.aliases.length>1).length,types}};
  }
 };
}
