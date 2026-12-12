// Compare generated implementation reports without counting stacked PR evidence twice.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const stages=['catalogued','code-linked','integrated'];
const key=b=>JSON.stringify([b.sourceId,b.route]);
function index(report){
 if(!Array.isArray(report.implementation?.bindings))throw Error('Report does not include implementation discovery');
 const map=new Map();
 for(const b of report.implementation.bindings){
  if(!b.sourceId||!b.route||!stages.includes(b.stage))throw Error('Invalid binding');
  const k=key(b),prior=map.get(k);
  if(!prior||stages.indexOf(prior.stage)<stages.indexOf(b.stage))map.set(k,b);
 }
 return map;
}
export function compareImplementationReports(base,branches){
 const baseline=index(base),union=new Map(baseline),contributors=new Map();
 const perBranch=branches.map(({label,report})=>{
  if(report.archiveRevision!==base.archiveRevision)throw Error('Archive revision mismatch for '+label);
  const current=index(report),added=[],promoted=[];
  for(const [k,b] of current){
   const old=baseline.get(k);
   if(!old)added.push(b);
   else if(stages.indexOf(old.stage)<stages.indexOf(b.stage))promoted.push(b);
   else continue;
   const labels=contributors.get(k)??new Set();labels.add(label);contributors.set(k,labels);
   const prior=union.get(k);
   if(!prior||stages.indexOf(prior.stage)<stages.indexOf(b.stage))union.set(k,b);
  }
  return {label,sourceCommit:report.sourceCommit,scope:report.implementation.scope??'full',added,promoted,missingBaseBindings:report.implementation.scope==='catalog-only'?null:[...baseline].filter(([k])=>!current.has(k)).map(([,b])=>b)};
 });
 const additions=[...union].filter(([k])=>!baseline.has(k)).map(([,b])=>b);
 const promotions=[...union].filter(([k,b])=>baseline.has(k)&&stages.indexOf(b.stage)>stages.indexOf(baseline.get(k).stage)).map(([,b])=>b);
 const sourceStages=map=>{const result=new Map();for(const b of map.values()){const old=result.get(b.sourceId);if(old===undefined||stages.indexOf(old)<stages.indexOf(b.stage))result.set(b.sourceId,b.stage);}return result;};
 const baseStages=sourceStages(baseline),unionStages=sourceStages(union);
 const stageCounts=map=>Object.fromEntries(stages.map(s=>[s,[...map.values()].filter(v=>v===s).length]));
 const baseSources=new Set(baseStages.keys());
 const addedSources=[...new Set(additions.map(b=>b.sourceId))].filter(id=>!baseSources.has(id)).sort();
 return {baseCommit:base.sourceCommit,baseBindings:baseline.size,unionBindings:union.size,baseUniqueSources:baseStages.size,unionUniqueSources:unionStages.size,baseSourceStages:stageCounts(baseStages),unionSourceStages:stageCounts(unionStages),addedSources,additions,promotions,perBranch,
  overlaps:[...contributors].filter(([,labels])=>labels.size>1).map(([k,labels])=>({binding:union.get(k),branches:[...labels]})),
  note:'Deduplicated observed branch union; not a merged execution result. Missing base evidence may be stale branch ancestry; overlapping routes can conflict.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [base,...branches]=process.argv.slice(2);
 if(!base||!branches.length)throw Error('Usage: node scripts/implementation-pr-delta.mjs BASE.json PR1.json [PR2.json ...]');
 const read=path=>JSON.parse(readFileSync(path,'utf8'));
 console.log(JSON.stringify(compareImplementationReports(read(base),branches.map(label=>({label,report:read(label)}))),null,2));
}
