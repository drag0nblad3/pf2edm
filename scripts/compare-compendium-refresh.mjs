// Compare regenerated projections against current playable data without
// overwriting manual fixes. Report every added, removed or changed entry.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const names=['feats.json','spells.json','familiar-abilities.json','staves.json','tactics.json','creatures.json','equipment.json','runtime-feat-rules.json'];
const [before,after,out]=process.argv.slice(2);
if(!before||!after||!out)throw Error('Usage: node scripts/compare-compendium-refresh.mjs <old> <new> <report>');
function entries(data){
 if(Array.isArray(data.records))return new Map(data.records.map(r=>[r.id,r]));
 if(Array.isArray(data))return new Map(data.map(r=>[r.id,r]));
 return new Map(Object.entries(data));
}
const report={schemaVersion:1,notes:'Candidates only. Existing playable snapshots are not overwritten.',datasets:{}};
for(const name of names){
 const old=entries(JSON.parse(fs.readFileSync(path.join(before,name),'utf8')));
 const next=entries(JSON.parse(fs.readFileSync(path.join(after,name),'utf8')));
 const added=[],removed=[],changed=[];
 for(const [id,v] of old){
   if(!next.has(id))removed.push(id);
   else if(hash(v)!==hash(next.get(id))){
     const other=next.get(id),fields=[...new Set([...Object.keys(v),...Object.keys(other)])].filter(k=>hash(v[k]??null)!==hash(other[k]??null)).sort();
     changed.push({id,fields});
   }
 }
 for(const id of next.keys())if(!old.has(id))added.push(id);
 report.datasets[name]={before:old.size,after:next.size,added,removed,changed};
}
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(Object.fromEntries(Object.entries(report.datasets).map(([k,v])=>[k,{before:v.before,after:v.after,added:v.added.length,removed:v.removed.length,changed:v.changed.length}])),null,2));
