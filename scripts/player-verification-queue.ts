import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {emptyState,planBatch,freshness,validateFullCase,declaredConceptStamp,dedicatedCaseDisposition,type FullCase,type State,type Assessment} from './player-verification-policy';
import {probe} from './player-verification-probes';
import {mechanicalIndex} from '../src/lib/rules/diagnostics/mechanicalConceptRegistry';
import type {Row} from './player-automation-summary';
const output=process.argv[2]??'/tmp/player-report';
const mode=process.argv[3]==='schedule'?'schedule':'push';
const limit=Number(process.env.PLAYER_VERIFICATION_BATCH??64);
const day=new Date().toISOString().slice(0,10);
const statePath='docs/player-verification-state.json';
const read=(p:string)=>readFileSync(p,'utf8');
const hash=(x:string|Buffer)=>createHash('sha256').update(x).digest('hex');
const digest=(x:unknown)=>hash(JSON.stringify(x));
const hashes=new Map<string,string>();
function fileHash(path:string){
 if(!hashes.has(path))hashes.set(path,existsSync(path)?hash(readFileSync(path)):'missing');
 return hashes.get(path)!;
}
const reportPath=join(output,'player-automation-report.json');
const report=JSON.parse(read(reportPath)) as {rows:Row[];sourceCommit:string;[key:string]:unknown};
const prior:State=existsSync(statePath)?JSON.parse(read(statePath)):emptyState();
if(prior.version!==1)throw Error('Unsupported verification state');
const tracked=execFileSync('git',['ls-files','-z','src','scripts','tests','package.json','bun.lock','bun.lockb','tsconfig.json','tsconfig.*.json','data/pf2e-source/manifest.json'],{encoding:'utf8'}).split('\0').filter(Boolean).sort();
const sharedFiles=tracked.filter(p=>
 (p.startsWith('src/')&&/\.(ts|tsx|js|mjs|json)$/.test(p)&&!/^src\/data\/compendium\/(feats|spells|familiar-abilities)\.json$/.test(p))||
 /^(scripts\/player-verification-|scripts\/player-automation-(?:report|summary)\.)/.test(p)&&!p.endsWith('cases.json')||
 p.startsWith('tests/')&&!/\.test\.[^.]+$/.test(p)||
 /^(package\.json|bun\.lockb?|tsconfig(?:\.[\w-]+)?\.json|data\/pf2e-source\/manifest\.json)$/.test(p));
const shared=digest(sharedFiles.map(p=>[p,fileHash(p)]));
const caseList:FullCase[]=JSON.parse(read('scripts/player-verification-cases.json'));
const cases=new Map<string,FullCase>();
const tests=new Set<string>();
const rowById=new Map(report.rows.map(r=>[r.id,r]));
for(const c of caseList){
 validateFullCase(c);
 if(cases.has(c.id)||tests.has(c.test)||!rowById.has(c.id))throw Error('Duplicate or unknown dedicated case '+c.id);
 for(const p of [c.test,...c.dependencies])if(fileHash(p)==='missing')throw Error('Missing case dependency '+p);
 cases.set(c.id,c);tests.add(c.test);
}
const candidates=report.rows.map(r=>{
 if(!r.sourceDigest)throw Error('Missing source fingerprint '+r.id);
 const c=cases.get(r.id);
 const dependencies=[r.review?.path,r.review?.test,...(c?.dependencies??[]),c?.test].filter((p):p is string=>!!p).sort();
 const directParts:unknown[]=[r.sourceDigest,r.review??null,r.signals,c??null,dependencies.map(p=>[p,fileHash(p)])];
 const requirements=r.review?.mechanicalRequirements?.rules;
 if(requirements?.length){
  directParts.push(declaredConceptStamp(requirements,id=>{
   const concept=mechanicalIndex.get(id);
   if(!concept)return undefined;
   // Record the concept declaration and its explicit implementation file.
   // A changed concept or handler queues only declared dependents directly;
   // all other affected consumers still become stale via shared hashing.
   const path=concept.implementation?.path;
   if(path&&(!/^src\/[\w./-]+$/.test(path)||path.split('/').includes('..')))throw Error('Unsafe concept dependency '+id);
   return {concept,implementationDigest:path?fileHash(path):null};
  }));
 }
 const fingerprint={source:r.sourceDigest,direct:digest(directParts)};
 // Core low-level reviewed items first, then core content; archive census is separate.
 const priority=c?0:r.review?.test?1:r.review?2:r.source==='Pathfinder Player Core'||r.source==='Pathfinder Player Core 2'?3:r.kind==='archive'?5:4;
 return {id:r.id,fingerprint,priority};
});
const plan=planBatch(candidates,prior,shared,day,mode,limit);
const items:Record<string,Assessment>={};
for(const c of candidates)if(prior.items[c.id])items[c.id]=prior.items[c.id];
const suites=new Map<string,{ok:boolean;detail?:string}>();
function runTest(path:string,dedicated=false){
 if(!/^tests\/[\w./-]+\.test\.(ts|tsx|mjs)$/.test(path)||path.split('/').includes('..'))throw Error('Unsafe test path '+path);
 const key=path;
 if(!suites.has(key)){
  try{
   const args=path.endsWith('.mjs')?['node','--test',path]:dedicated||path.startsWith('tests/player-verification/')||path==='tests/rest-tracking.test.ts'?['bun','test',path]:['bun',path];
   execFileSync(args[0],args.slice(1),{stdio:'inherit',timeout:120000});
   suites.set(key,{ok:true});
  }catch(e){suites.set(key,{ok:false,detail:String(e).slice(0,500)});}
 }
 const result=suites.get(key)!;
 if(!result.ok)throw Error('Regression suite failed: '+path+' '+result.detail);
}
for(const chosen of plan.chosen){
 const row=rowById.get(chosen.id)!;
 const c=cases.get(row.id);
 const checks:string[]=[];
 let outcome='baseline-pass-needs-case',detail:string|undefined;
 try{
  checks.push(...probe(row));
  if(row.review?.test){runTest(row.review.test);checks.push('scoped-suite:'+row.review.test);outcome='scoped-pass-needs-case';}
  if(c){
   const disposition=dedicatedCaseDisposition(c,chosen.fingerprint.source,row.archiveSource);
   if(disposition==='source-review-required'){
    outcome=disposition;detail=!row.archiveSource?'No exact archived source identity; dedicated case needs source review.':'Published source or exact source fingerprint changed; dedicated case needs renewed review.';
   }else{
    runTest(c.test,true);checks.push('dedicated-case:'+c.test);outcome=disposition;
   }
  }
 }catch(e){outcome='failed';detail=String(e).slice(0,500);}
 items[row.id]={...chosen.fingerprint,shared,day,outcome,checks,...(detail?{detail}:{})};
}
const selected=new Set(plan.chosen.map(c=>c.id));
const pending=plan.pending.filter(id=>!selected.has(id));
const state:State={version:1,shared,inventory:Object.fromEntries(candidates.map(c=>[c.id,c.fingerprint])),pending,items};
const counts:Record<string,number>={};const outcomes:Record<string,number>={};
const byScope:Record<string,Record<string,number>>={};
for(const c of candidates){
 const row=rowById.get(c.id)!;
 const item=items[c.id];
 const age=freshness(item,c.fingerprint,shared,day,pending.includes(c.id));
 counts[age]=(counts[age]??0)+1;
 const outcome=age==='fresh'?item!.outcome:age;
 outcomes[outcome]=(outcomes[outcome]??0)+1;
 const scope=row.kind==='archive'?'archive':'playable';
 const group=byScope[scope]??(byScope[scope]={});
 group[outcome]=(group[outcome]??0)+1;
 Object.assign(row,{verificationFreshness:age,assessment:item??null});
}
const verification={sharedFingerprint:shared,counts,outcomes,byScope,selected:plan.chosen.length,suites:[...suites.keys()],pendingDirect:pending.length};
report.verification=verification;
writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');
writeFileSync(join(output,'player-verification-state.json'),JSON.stringify(state,null,2)+'\n');
const lines=['# Incremental player verification','',
 'Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.','',
 'Input revision: '+report.sourceCommit,'',
 '| Outcome / freshness | Playable | Archive |','|---|---:|---:|',
 ...[...new Set(Object.values(byScope).flatMap(g=>Object.keys(g)))].sort().map(k=>'| '+k+' | '+(byScope.playable?.[k]??0)+' | '+(byScope.archive?.[k]??0)+' |'),
 '',
 'Pending direct changes: '+pending.length,
 '',
 '## Current failures and source-review blockers',
 ...candidates.filter(c=>{const i=items[c.id];return i&&freshness(i,c.fingerprint,shared,day,pending.includes(c.id))==='fresh'&&['failed','source-review-required'].includes(i.outcome);}).map(c=>'- '+c.id+': '+(items[c.id].detail??items[c.id].outcome).replace(/\r?\n/g,' ').slice(0,400)),
 '',
 '## How to read this',
 '- A baseline pass checks real materialization or archive identity, not complete gameplay.',
 '- A scoped pass additionally reruns a linked regression suite.',
 '- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.',
 '- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.',
 '- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.',
 '',
 '[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)'];
writeFileSync(join(output,'PLAYER_VERIFICATION.md'),lines.join('\n')+'\n');
const md=join(output,'PLAYER_AUTOMATION_REPORT.md');
writeFileSync(md,read(md)+'\n## Incremental verification\n\nSee [current verification freshness and test outcomes](PLAYER_VERIFICATION.md). Automation classification and test freshness are independent.\n');
console.log('Selected '+selected.size+' items; current outcomes: '+JSON.stringify(outcomes));
