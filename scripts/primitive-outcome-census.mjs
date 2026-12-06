import fs from 'node:fs';
import readline from 'node:readline';
import {compileOutcomeCandidates} from '../src/lib/rules/core/primitiveOutcomeCandidates.mjs';
export function makeOutcomeCensus(){
 const totals={records:0,blocks:0,linkedBlocks:0,compiledBlocks:0,compiledFullBlocks:0,compiledPartialBlocks:0,compiledOutcomeClauses:0,compiledRootLowRankSpells:0,compiledEmbeddedBlocks:0,compiledAcrossSeparators:0,compiledWithUnresolvedSiblingDegrees:0};
 const reasons=new Map(),owners={},groups=new Set(),lowRoots=new Set(),candidates=[];
 return {add(row){
  totals.records++;
  for(const c of compileOutcomeCandidates(row)){
   totals.blocks++;
   const key=c.status==='unlinked'?c.reason:c.status;
   reasons.set(key,(reasons.get(key)??0)+1);
   if(c.status==='unlinked')continue;
   totals.linkedBlocks++;owners[c.owner.kind]=(owners[c.owner.kind]??0)+1;
   if(c.status==='compiled-unbound'){
    totals.compiledBlocks++;totals.compiledOutcomeClauses+=c.clauseCount;
    if(row.parentId!==null)totals.compiledEmbeddedBlocks++;
    if(c.separatorBefore)totals.compiledAcrossSeparators++;
    if(c.unresolvedDegrees.length)totals.compiledWithUnresolvedSiblingDegrees++;
    totals[c.full?'compiledFullBlocks':'compiledPartialBlocks']++;
    groups.add(row.reviewKey??row.id);
    if(row.type==='spell'&&row.parentId===null&&Number.isSafeInteger(row.level)&&row.level<=3)lowRoots.add(row.id);
   }
   // Full artifact is the review queue. All candidates remain unapproved.
   candidates.push({name:row.name,type:row.type,reviewKey:row.reviewKey,...c});
  }
 },finish(){
  totals.compiledRootLowRankSpells=lowRoots.size;
  return {schemaVersion:1,scope:'Base source cross-clause syntax candidates only; missing branches remain unbound, no source or runtime approval',...totals,distinctCompiledGroups:groups.size,owners,reasons:Object.fromEntries([...reasons].sort((a,b)=>b[1]-a[1])),candidates};
 }};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 const [,,input,output]=process.argv;
 if(!input||!output)throw Error('Usage: node scripts/primitive-outcome-census.mjs content.jsonl outcome-census.json');
 const census=makeOutcomeCensus();
 for await(const line of readline.createInterface({input:fs.createReadStream(input),crlfDelay:Infinity}))if(line.trim())census.add(JSON.parse(line));
 const {candidates,...summary}=census.finish();
 fs.writeFileSync(output,JSON.stringify({...summary,candidates},null,2)+'\n',{flag:'wx'});
 console.log('OUTCOME_COMPONENT_CENSUS '+JSON.stringify({...summary,examples:candidates.filter(c=>c.status==='compiled-unbound'&&c.type==='spell').slice(0,8).map(c=>({name:c.name,owner:c.owner.kind,full:c.full,missingDegrees:c.missingDegrees,unresolvedDegrees:c.unresolvedDegrees,clauses:c.clauseCount}))}));
}
