// Consolidate existing exact sweep results, not a new interpretation pass.
// Each queue item retains its original owner/stage and artifact locator.
// Counts use per-lane units; never add them to claim whole-content coverage.
import {createReadStream,createWriteStream,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import readline from 'node:readline';
const sorted=xs=>[...new Set(xs.filter(x=>typeof x==='string'&&x.length))].sort();
const bump=(o,k)=>{o[k]=(o[k]??0)+1;};
const array=x=>Array.isArray(x)?x:[];
export function canonicalWork(row){
 if(row.stage==='nonmechanical')return [];
 const entries=array(row.entries).filter(e=>array(e.issues).length);
 if(!entries.length)return row.stage==='blocked'?[{status:'blocked',reasons:['no-native-entry-evidence']}]:[];
 return entries.map(e=>({entry:e.id,stage:e.stage,status:['native-shape-bound','existing-profile-match','draft-bound'].includes(e.stage)?'review-required':'blocked',owner:e.owner??e.lane,
  reasons:sorted(e.issues.map(i=>e.lane+':'+i.code)),...(e.evidence?{evidenceLocator:e.evidence}:{} )}));
}
export function referenceWork(row){
 if(row.stage==='supporting'||row.owner?.stage==='existing-native-grant')return;
 if(row.stage!=='canonical-identity-bound')return {status:'blocked',reason:'identity:'+row.stage,stage:row.stage};
 const owner=row.owner;
 if(owner?.stage==='semantic-review')return {status:'semantic-review',reason:owner.code??'inline-reference-intent',stage:owner.stage};
 if(owner?.stage==='literal-grant-candidate')return {status:'review-required',reason:'grant-acquisition-authority',stage:owner.stage};
 return {status:'blocked',reason:owner?.code??'missing-native-owner',stage:owner?.stage??'unknown'};
}
export function gameplayWork(row){
 if(row.stage==='gateway-executed')return;
 return {status:row.stage==='outside-priority-scope'?'not-attempted':'blocked',reason:row.reason??row.stage,stage:row.stage};
}
export function fixtureWork(stage,success,reasons){
 return {status:success.includes(stage)?'review-required':'blocked',stage,reasons:sorted(reasons.length?reasons:[success.includes(stage)?'independent-source-and-instance-authority':stage])};
}
export function makeQueueSummary(){
 const lanes={},groups=new Map();
 return {observe(lane,stage){const l=lanes[lane]??={observed:0,stages:{},queue:0,statuses:{}};l.observed++;bump(l.stages,stage);},
 add(row){
  const l=lanes[row.lane];if(!l)throw Error('Unknown observed lane '+row.lane);
  l.queue++;bump(l.statuses,row.status);
  for(const reason of sorted(row.reasons??[row.reason])){
   const key=JSON.stringify([row.lane,row.status,reason]),g=groups.get(key)??{lane:row.lane,status:row.status,reason,count:0,examples:[]};
   g.count++;if(g.examples.length<5)g.examples.push(row.locator);groups.set(key,g);
  }
 },finish(){return {lanes,batches:[...groups.values()].sort((a,b)=>a.lane.localeCompare(b.lane)||b.count-a.count||a.reason.localeCompare(b.reason))};}};
}
async function* lines(file){for await(const l of readline.createInterface({input:createReadStream(file),crlfDelay:Infinity}))if(l.trim())yield JSON.parse(l);}
export async function run(root,out){
 const read=p=>JSON.parse(readFileSync(join(root,p),'utf8'));
 const canonical=read('canonical-wiring/summary.json');
 const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 if(canonical.repositoryRevision!==revision)throw Error('Canonical sweep revision differs from checkout');
 mkdirSync(out);
 const stream=createWriteStream(join(out,'remaining.jsonl'),{flags:'wx'}),summary=makeQueueSummary();
 const push=async(lane,artifact,locator,work)=>{
  const row={lane,artifact,locator,...work,productionActivated:false};
  summary.add(row);if(!stream.write(JSON.stringify(row)+'\n'))await once(stream,'drain');
 };
 try{
  const canonicalArtifact='canonical-wiring/definitions.jsonl';
  for await(const row of lines(join(root,canonicalArtifact))){
   summary.observe('canonical-definition',row.stage);
   for(const work of canonicalWork(row))await push('canonical-definition',canonicalArtifact,{key:row.key,representativeId:row.representative?.id,entry:work.entry,low:row.low},{status:work.status,stage:work.stage??row.stage,owner:work.owner,reasons:work.reasons});
  }
  const references='canonical-references.jsonl';
  for await(const row of lines(join(root,references))){
   summary.observe('reference-occurrence',row.stage);
   const work=referenceWork(row);
   if(work)await push('reference-occurrence',references,{id:row.sourceId,path:row.path,targetId:row.targetId,reference:row.reference},work);
  }
  for(const [lane,artifact] of [['spell-gameplay','expanded-gameplay-sweep.json'],['strike-gameplay','strike-gameplay-sweep.json']]){
   for(const row of read(artifact).rows){
    summary.observe(lane,row.stage);const work=gameplayWork(row);
    if(work)await push(lane,artifact,{id:row.id,name:row.name,rank:row.rank,level:row.level,sourceFingerprint:row.sourceFingerprint},work);
   }
  }
  const grants='conditional-acquisition-sweep.json';
  for(const row of read(grants).rows){
   const result=row.result;summary.observe('acquisition-root',result.stage);
   const work=fixtureWork(result.stage,['native-acquisition-fixture','native-empty-fixture'],[result.code,...(Array.isArray(result.issues)?result.issues:Object.keys(result.issues??{})),...array(row.reviewRequired)]);
   await push('acquisition-root',grants,{id:row.id,key:row.canonicalKey,sourceFingerprint:row.archiveFingerprint},work);
  }
  const effects='effect-lifecycle-sweep.json';
  for(const row of read(effects).rows){
   summary.observe('effect-definition',row.stage);
   const work=fixtureWork(row.stage,['live-lifecycle-executed','core-lifecycle-executed'],[...array(row.blockers),...array(row.results).flatMap(r=>[r.code,r.liveIssue])]);
   await push('effect-definition',effects,{id:row.id,sourceFingerprint:row.archiveFingerprint},work);
  }
  const outcomes='outcome-census.json';
  for(const row of read(outcomes).candidates){
   summary.observe('linked-outcome-block',row.status);
   const work=fixtureWork(row.status,['compiled-unbound'],[...(row.full?[]:['incomplete-degree-table']),...array(row.unresolvedDegrees).map(d=>'unresolved-degree:'+d),...array(row.missingDegrees).map(d=>'missing-degree:'+d),...array(row.plan?.issues).map(i=>i.primitive+':'+i.code)]);
   await push('linked-outcome-block',outcomes,{id:row.rowId,layer:row.layerKey,segment:row.segment,sourceFingerprint:row.sourceFingerprint},work);
  }
 }finally{stream.end();await once(stream,'finish');}
 const report={schemaVersion:1,repositoryRevision:revision,scope:'Cross-lane index of remaining work from one complete sweep. Units and scopes differ; fixture and shape success require source/instance review. Semantic review is separate from engine defects. Successful gameplay is not full RAW certification.',...summary.finish()};
 if(report.lanes['canonical-definition']?.observed!==canonical.groups||report.lanes['reference-occurrence']?.observed!==read('canonical-references.json').edges)throw Error('Incomplete remaining work inventory');
 writeFileSync(join(out,'summary.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log('WIRING_REMAINING '+JSON.stringify({revision,lanes:report.lanes,topBatches:report.batches.slice(0,25)}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [,,root,out]=process.argv;if(!root||!out)throw Error('Usage: node scripts/primitive-wiring-remaining.mjs primitive-content-directory new-output-directory');
 await run(root,out);
}
