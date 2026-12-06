import fs from 'node:fs';
import readline from 'node:readline';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
export function makePrimitiveCompilationCensus(){
 const totals={records:0,candidateClauses:0,compiledUnbound:0,declarationOnly:0,parserDisagreements:0,blocked:0,unresolvedSpans:0,recordsWithCompiledClause:0,recordsAllCandidateClausesCompiled:0,executableRecords:0};
 const issues=new Map(),requirements=new Map();
 return {
  add(row){
   totals.records++;
   let count=0,compiled=0;
   for(const layer of row.compositionReview?.layers??[])for(const segment of layer.segments??[]){
    totals.unresolvedSpans+=(segment.unresolved??[]).length;
    for(const clause of [...(segment.clauses??[]),...Object.values(segment.branches??{}).flat()]){
     count++;totals.candidateClauses++;
     if(clause.parserComparison==='different-operations-review')totals.parserDisagreements++;
     const plan=compilePrimitiveSteps(clause.steps,{namespace:'clause'});
     if(plan.status==='compiled-unbound'){compiled++;if(!plan.operations.length&&!plan.schedules.length&&plan.declarations.length)totals.declarationOnly++;else totals.compiledUnbound++;}
     else totals.blocked++;
     for(const issue of plan.issues){
      const key=JSON.stringify([issue.primitive,issue.code]);
      if(!issues.has(key))issues.set(key,{primitive:issue.primitive,code:issue.code,occurrences:0,examples:[]});
      const entry=issues.get(key);entry.occurrences++;
      if(entry.examples.length<3)entry.examples.push({rowId:row.id,clauseKey:clause.clauseKey,path:issue.path});
     }
     for(const name of plan.requirements)requirements.set(name,(requirements.get(name)??0)+1);
    }
   }
   if(compiled)totals.recordsWithCompiledClause++;
   if(count&&compiled===count)totals.recordsAllCandidateClausesCompiled++;
  },
  finish(){return {schemaVersion:1,scope:'clause syntax preflight only; no source/runtime authority or executable coverage',...totals,issues:[...issues.values()].sort((a,b)=>b.occurrences-a.occurrences||a.primitive.localeCompare(b.primitive)),requirements:[...requirements].map(([id,occurrences])=>({id,occurrences})).sort((a,b)=>b.occurrences-a.occurrences||a.id.localeCompare(b.id))};}
 };
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 const [, , input, output]=process.argv;
 if(!input||!output)throw Error('Usage: node scripts/primitive-compilation-census.mjs content.jsonl output.json');
 const census=makePrimitiveCompilationCensus();
 for await(const line of readline.createInterface({input:fs.createReadStream(input),crlfDelay:Infinity}))if(line.trim())census.add(JSON.parse(line));
 const summary=census.finish();
 fs.writeFileSync(output,JSON.stringify(summary,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...summary,issues:summary.issues.slice(0,25)},null,2));
}
