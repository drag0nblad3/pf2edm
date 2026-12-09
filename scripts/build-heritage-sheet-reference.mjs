import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
// Display reference only: reject conditional, choice-dependent, malformed and unrecognized rule shapes.
function project(rows,revision) {
 const only=(rule,fields)=>Object.keys(rule).every(k=>fields.includes(k));
 const positive=n=>Number.isSafeInteger(n)&&n>0;
 const facts=rows.map(row=>{
   const rules=row.system.rules??[];
   const senses=rules.filter(r=>r.key==='Sense'&&only(r,['key','selector','acuity','range'])&&['scent','wavesense','magicsense'].includes(r.selector)&&['precise','imprecise','vague'].includes(r.acuity)&&positive(r.range)).map(r=>({type:r.selector,acuity:r.acuity,rangeFt:r.range}));
   const speeds=rules.filter(r=>r.key==='BaseSpeed'&&only(r,['key','selector','value'])&&['climb','swim','fly','burrow'].includes(r.selector)&&positive(r.value)).map(r=>({mode:r.selector,feet:r.value}));
   const weaknesses=rules.filter(r=>r.key==='Weakness'&&only(r,['key','type','value'])&&typeof r.type==='string'&&/^[a-z-]+$/.test(r.type)&&(positive(r.value)||r.value==='max(1,floor(@actor.level/2))')).map(r=>({type:r.type,value:r.value}));
   return {id:row.id,senses,speeds,weaknesses};
 }).filter(row=>row.senses.length||row.speeds.length||row.weaknesses.length).sort((a,b)=>a.id.localeCompare(b.id));
 return {revision,facts};
}
const data=project(read('data/pf2e-source/heritages-001.jsonl').trim().split('\n').map(JSON.parse),JSON.parse(read('data/pf2e-source/manifest.json')).revision);
const path='src/data/compendium/heritage-sheet-reference.json';
const output=JSON.stringify(data,null,2)+'\n';
if(process.argv.includes('--check')){if(read(path)!==output)throw Error('Heritage sheet reference is stale');}
else writeFileSync(new URL(path,root),output);
console.log('Heritage sheet reference: '+data.facts.length+' source records');
