import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadArchive,catalogSources} from './foundry-content-automation.mjs';
import {readChoiceQueryCensus} from './foundry-choice-root-review.mjs';
export function runCompilerCLI(compileArchive,compilerDelta){
 const root=path.resolve(fileURLToPath(new URL('../',import.meta.url))),opts={},args=process.argv.slice(2);
 for(let i=0;i<args.length;i++){
  const key=args[i];if(!['--out','--previous','--delta-out','--reference-approvals','--choice-cohorts-out'].includes(key)||Object.hasOwn(opts,key)||!args[i+1]||args[i+1].startsWith('--'))throw Error('Usage: node scripts/foundry-unified-compiler.mjs [--out report.json] [--previous report.json --delta-out delta.json] [--reference-approvals approvals.json] [--choice-cohorts-out query-review.json]');
  opts[key]=args[++i];
 }
 const previous=opts['--previous']?JSON.parse(fs.readFileSync(opts['--previous'],'utf8')):null;
 if(opts['--delta-out']&&!previous)throw Error('--delta-out requires --previous');
 const archive=loadArchive(path.join(root,'data/pf2e-source'));
 const referenceApprovals=opts['--reference-approvals']?JSON.parse(fs.readFileSync(opts['--reference-approvals'],'utf8')):null;
 const report=compileArchive(archive,{previous,referenceApprovals,archiveRoot:path.join(root,'data/pf2e-source'),sourceSupplementDirectory:path.join(root,'src/data/compendium'),sourceDatabaseDirectory:path.join(root,'src/data/compendium/source-databases'),catalogs:catalogSources(path.join(root,'src/data/compendium'),archive.manifest.revision)});
 const write=(file,value)=>{
  const target=path.resolve(file),parent=fs.realpathSync(path.dirname(target));
  if(['src','data'].some(d=>parent===path.join(root,d)||parent.startsWith(path.join(root,d)+path.sep)))throw Error('Refusing runtime/source output');
  fs.writeFileSync(target,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
 };
 if(opts['--out'])write(opts['--out'],report);
 if(opts['--delta-out'])write(opts['--delta-out'],compilerDelta(previous,report));
 if(opts['--choice-cohorts-out']){
  const query=readChoiceQueryCensus(archive,report.documents,report.occurrences,path.join(root,'data/pf2e-source'));
  if(query.status!=='query-census-review')throw Error('Choice query census: '+query.code);
  write(opts['--choice-cohorts-out'],query);
  console.log(JSON.stringify({choiceQueryCensus:{counts:query.counts,queryRoots:query.queryRoots,lowQueryRoots:query.lowQueryRoots,blockers:query.blockers.slice(0,20)}}));
 }
 console.log(JSON.stringify({revision:report.revision,summary:report.summary,sourceDatabaseSummary:report.sourceDatabaseSummary,sourceSupplementSummary:report.sourceSupplementSummary,capabilityCensus:{occurrences:report.capabilityInventory.occurrences,families:report.capabilityInventory.families.map(({key,occurrences,disabled,malformed,mappingStatus})=>({key,occurrences,disabled,malformed,mappingStatus})),reviewShapes:{...report.capabilityInventory.reviewShapes,blockers:report.capabilityInventory.reviewShapes.blockers.slice(0,25)},rootBlockers:report.capabilityInventory.rootBlockers.slice(0,25)},mutationPriorities:report.mutationReview.families.slice(0,15),capabilityImpact:report.dependencyAnalysis.capabilityImpact,familyPriorities:report.familyPriorities.slice(0,25),priorities:report.priorities.slice(0,25)},null,2));
}
