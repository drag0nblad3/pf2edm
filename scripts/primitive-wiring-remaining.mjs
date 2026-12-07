// Consolidate existing exact sweep results, not a new interpretation pass.
// Each queue item retains its original owner/stage and artifact locator.
// Counts use per-lane units; never add them to claim whole-content coverage.
import {createReadStream,createWriteStream,readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import readline from 'node:readline';
import {makeSemanticFamilyHandoff} from './primitive-semantic-family-handoff.mjs';
const sorted=xs=>[...new Set(xs.filter(x=>typeof x==='string'&&x.length))].sort();
const bump=(o,k)=>{o[k]=(o[k]??0)+1;};
const array=x=>Array.isArray(x)?x:[];
export function canonicalWork(row){
 if(row.stage==='nonmechanical')return [];
 const entries=array(row.entries).filter(e=>array(e.issues).length);
 if(!entries.length)return row.stage==='blocked'?[{status:'blocked',reasons:['no-native-entry-evidence']}]:[];
 return entries.map(e=>({entry:e.id,stage:e.stage,status:['native-shape-bound','existing-profile-match','draft-bound'].includes(e.stage)?'review-required':'blocked',owner:e.owner??e.lane,
  reasons:sorted(e.issues.filter(i=>i.code!=='instance-authority').map(i=>e.lane+':'+i.code+(i.primitive?':'+i.primitive:''))),
  requirements:sorted(e.issues.filter(i=>i.code==='instance-authority').map(i=>e.lane+':'+i.code))}));
}
const semanticDispositions=new Set(['descriptive-reference','corroborating-rule-reference','mechanical-dependency','mechanical-constraint','unresolved-intent']);
const semanticPending=row=>row.kind==='inline-uuid'&&row.stage==='canonical-identity-bound'&&row.owner?.stage==='semantic-review'&&row.owner?.code==='inline-reference-intent';
const occurrenceId=(row,fingerprint)=>createHash('sha256').update(JSON.stringify([row.sourceId,fingerprint,row.path,row.reference,row.targetId,row.targetFingerprint])).digest('hex');
const fingerprint=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
/** Consume only the validator's expanded, independently reviewed occurrence
 * rows. Every match must still agree with the current pinned source and target
 * fingerprints and canonical identities. This is backlog evidence, not a
 * permission to activate an effect or remove another lane's blockers. */
export function semanticReferenceIndex(decisions){
 const index=new Map(),matched=new Set(),dispositions={},unmatchedExamples=[];
 for(const row of decisions){
  if(!row||!fingerprint(row.id)||!fingerprint(row.sourceFingerprint)||!fingerprint(row.targetFingerprint)||!fingerprint(row.contextHash)||!Array.isArray(row.path)||!['sourceId','targetId','reference','sourceDefinition','targetDefinition','family','rationale'].every(k=>typeof row[k]==='string'&&row[k].trim())||!semanticDispositions.has(row.disposition)||occurrenceId(row,row.sourceFingerprint)!==row.id||index.has(row.id))throw Error('Invalid or duplicate validated semantic decision');
  index.set(row.id,row);
 }
 return {match(row,source){
  if(!semanticPending(row)||!source||!fingerprint(source.sourceFingerprint)||!fingerprint(row.targetFingerprint))return;
  const id=occurrenceId(row,source.sourceFingerprint),decision=index.get(id);
  if(!decision||decision.sourceDefinition!==row.sourceDefinition||decision.targetDefinition!==row.targetDefinition)return;
  if(matched.has(id))throw Error('Duplicate current reviewed reference '+id);
  matched.add(id);bump(dispositions,decision.disposition);
  return decision;
 },finish(){
  for(const [id,row] of index)if(!matched.has(id)&&unmatchedExamples.length<10)unmatchedExamples.push({id,sourceId:row.sourceId,targetId:row.targetId,disposition:row.disposition});
  return {reviewed:index.size,matched:matched.size,unmatched:index.size-matched.size,dispositions,unmatchedExamples,productionActivated:0};
 }};
}
export function referenceWork(row,decision){
 if(row.stage==='supporting'||row.owner?.stage==='existing-native-grant')return;
 if(row.stage!=='canonical-identity-bound')return {status:'blocked',reason:'identity:'+row.stage,stage:row.stage};
 const owner=row.owner;
 if(owner?.stage==='semantic-review'){
  if(semanticPending(row)&&decision){
   if(['descriptive-reference','corroborating-rule-reference'].includes(decision.disposition))return;
   const semantic={id:decision.id,disposition:decision.disposition,family:decision.family,contextHash:decision.contextHash};
   if(decision.disposition==='unresolved-intent')return {status:'semantic-review',reason:'unresolved-intent:'+decision.family,stage:owner.stage,semantic};
   if(['mechanical-dependency','mechanical-constraint'].includes(decision.disposition))return {status:'review-required',reason:decision.disposition+':'+decision.family,stage:'semantic-mechanical-owner-review',requirements:['scoped-native-owner-and-execution-proof'],semantic};
  }
  return {status:'semantic-review',reason:owner.code??'inline-reference-intent',stage:owner.stage};
 }
 if(owner?.stage==='literal-grant-candidate')return {status:'review-required',reason:'grant-acquisition-authority',stage:owner.stage};
 return {status:'blocked',reason:owner?.code??'missing-native-owner',stage:owner?.stage??'unknown'};
}
export function auditSemanticQueueDelta(review,before,beforeSemantic,lane){
 const count=k=>review.dispositions[k]??0;
 const removed=count('descriptive-reference')+count('corroborating-rule-reference');
 const reclassified=count('mechanical-dependency')+count('mechanical-constraint');
 const unresolved=count('unresolved-intent');
 if(review.matched!==removed+reclassified+unresolved||review.reviewed!==review.matched+review.unmatched||
    lane?.queue!==before-removed||(lane.statuses['semantic-review']??0)!==beforeSemantic-removed-reclassified)
  throw Error('Semantic queue accounting mismatch');
 return {referenceQueueBefore:before,referenceQueueAfter:lane.queue,referenceOccurrencesRemoved:removed,
  semanticQueueBefore:beforeSemantic,semanticQueueAfter:lane.statuses['semantic-review']??0,
  mechanicalOccurrencesReclassified:reclassified,matchedUnresolvedIntent:unresolved};
}
export function gameplayWork(row){
 if(row.stage==='gateway-executed')return;
 return {status:row.stage==='outside-priority-scope'?'not-attempted':'blocked',reason:row.reason??row.stage,stage:row.stage};
}
export function fixtureWork(stage,success,reasons,requirements=[]){
 const review=success.includes(stage),actual=sorted(reasons);
 return {status:review?'review-required':'blocked',stage,reasons:actual.length?actual:review?[]:[stage],requirements:sorted([...requirements,...(review?['independent-source-and-instance-authority']:[])])};
}
export function makeQueueSummary(){
 const lanes={},groups=new Map(),requirements=new Map();
 return {observe(lane,stage){const l=lanes[lane]??={observed:0,stages:{},queue:0,statuses:{}};l.observed++;bump(l.stages,stage);},
 add(row){
  const l=lanes[row.lane];if(!l)throw Error('Unknown observed lane '+row.lane);
  l.queue++;bump(l.statuses,row.status);
  const subject=String(row.locator.key??row.locator.id??JSON.stringify(row.locator));
  for(const [kind,values,index] of [['blocker',row.reasons??[row.reason],groups],['requirement',row.requirements??[],requirements]]){
   for(const reason of sorted(values)){
    const key=JSON.stringify([row.lane,row.status,reason]),g=index.get(key)??{lane:row.lane,status:row.status,reason,kind,count:0,subjects:new Set(),lowSubjects:new Set(),examples:[]};
    g.count++;g.subjects.add(subject);if(row.locator.low===true)g.lowSubjects.add(subject);
    if(g.examples.length<5&&!g.examples.some(e=>String(e.key??e.id??JSON.stringify(e))===subject))g.examples.push(row.locator);
    index.set(key,g);
   }
  }
 },finish(){
  const project=index=>[...index.values()].map(({subjects,lowSubjects,...g})=>({...g,distinctSubjects:subjects.size,lowPrioritySubjects:lowSubjects.size})).sort((a,b)=>b.lowPrioritySubjects-a.lowPrioritySubjects||b.distinctSubjects-a.distinctSubjects||b.count-a.count||a.lane.localeCompare(b.lane)||a.reason.localeCompare(b.reason));
  return {lanes,batches:project(groups),authorityRequirements:project(requirements)};
 }};
}
async function* lines(file){for await(const l of readline.createInterface({input:createReadStream(file),crlfDelay:Infinity}))if(l.trim())yield JSON.parse(l);}
export async function run(root,out,semanticBaseline){
 const read=p=>JSON.parse(readFileSync(join(root,p),'utf8'));
 const canonical=read('canonical-wiring/summary.json');
 const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 if(canonical.repositoryRevision!==revision)throw Error('Canonical sweep revision differs from checkout');
 mkdirSync(out);
 let semanticIndex,sourceIndex,familyHandoff;
 if(semanticBaseline){
  const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..'),batchDir=join(repo,'data/reviews/inline-reference-semantic');
  const batches=readdirSync(batchDir).filter(f=>/^batch-\d+\.json$/.test(f)).sort().map(f=>join(batchDir,f));
  if(!batches.length)throw Error('No committed semantic review batches');
  const reviewOut=join(out,'validated-semantic-review');
  execFileSync('python3',[join(repo,'scripts/validate-inline-reference-semantic.py'),resolve(semanticBaseline),...batches,'--out',reviewOut],{stdio:'inherit'});
  const decisions=[];for await(const row of lines(join(reviewOut,'decisions.jsonl')))decisions.push(row);
  semanticIndex=semanticReferenceIndex(decisions);
  familyHandoff=makeSemanticFamilyHandoff(JSON.parse(readFileSync(join(repo,'src/lib/rules/diagnostics/mechanicalConcepts.json'),'utf8')));
  sourceIndex=new Map();
  for await(const row of lines(join(root,'content.jsonl'))){
   if(sourceIndex.has(row.id))throw Error('Duplicate current source '+row.id);
   const level=row.priorityLevel??row.level,low=Number.isInteger(level)&&level<=(row.type==='spell'&&!row.parentId?3:6);
   sourceIndex.set(row.id,{sourceFingerprint:row.sourceFingerprint,low});
  }
 }
 const stream=createWriteStream(join(out,'remaining.jsonl'),{flags:'wx'}),summary=makeQueueSummary();
 let originalReferenceQueue=0,originalSemanticQueue=0;
 const push=async(lane,artifact,locator,work)=>{
  const row={lane,artifact,locator,...work,productionActivated:false};
  summary.add(row);if(!stream.write(JSON.stringify(row)+'\n'))await once(stream,'drain');
 };
 try{
  const canonicalArtifact='canonical-wiring/definitions.jsonl';
  for await(const row of lines(join(root,canonicalArtifact))){
   summary.observe('canonical-definition',row.stage);
   for(const work of canonicalWork(row))await push('canonical-definition',canonicalArtifact,{key:row.key,representativeId:row.representative?.id,entry:work.entry,low:row.low},{status:work.status,stage:work.stage??row.stage,owner:work.owner,reasons:work.reasons,requirements:work.requirements});
  }
  const references='canonical-references.jsonl';
  for await(const row of lines(join(root,references))){
   summary.observe('reference-occurrence',row.stage);
   const original=referenceWork(row);
   if(original)originalReferenceQueue++;
   if(original?.status==='semantic-review')originalSemanticQueue++;
   const source=sourceIndex?.get(row.sourceId),decision=semanticIndex?.match(row,source);
   if(decision)familyHandoff?.add(decision,source);
   const work=referenceWork(row,decision);
   if(work)await push('reference-occurrence',references,{id:row.sourceId,path:row.path,targetId:row.targetId,reference:row.reference,...(source?{low:source.low}:{}),...(decision?{semanticOccurrenceId:decision.id}:{})},work);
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
   const work=fixtureWork(result.stage,['native-acquisition-fixture','native-empty-fixture'],[result.code,...(Array.isArray(result.issues)?result.issues:Object.keys(result.issues??{}))],array(row.reviewRequired));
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
   const work=fixtureWork(row.status,row.full?['compiled-unbound']:[],[...(row.full?[]:['incomplete-degree-table']),...array(row.unresolvedDegrees).map(d=>'unresolved-degree:'+d),...array(row.missingDegrees).map(d=>'missing-degree:'+d),...array(row.plan?.issues).map(i=>i.primitive+':'+i.code)]);
   await push('linked-outcome-block',outcomes,{id:row.rowId,layer:row.layerKey,segment:row.segment,sourceFingerprint:row.sourceFingerprint},work);
  }
 }finally{stream.end();await once(stream,'finish');}
 const semanticReview=semanticIndex?.finish(),finished=summary.finish();
 if(semanticReview){
  Object.assign(semanticReview,auditSemanticQueueDelta(semanticReview,originalReferenceQueue,originalSemanticQueue,finished.lanes['reference-occurrence']));
  writeFileSync(join(out,'semantic-reference-application.json'),JSON.stringify(semanticReview,null,2)+'\n',{flag:'wx'});
  console.log('SEMANTIC_REFERENCE_APPLICATION '+JSON.stringify(semanticReview));
  const families=familyHandoff.finish();
  if(families.summary.mechanicalOccurrences!==semanticReview.mechanicalOccurrencesReclassified)throw Error('Semantic family census mismatch');
  writeFileSync(join(out,'semantic-family-summary.json'),JSON.stringify(families.summary,null,2)+'\n',{flag:'wx'});
  const packets=createWriteStream(join(out,'semantic-family-handoff.jsonl'),{flags:'wx'});
  try{for(const row of families.rows)if(!packets.write(JSON.stringify(row)+'\n'))await once(packets,'drain');}finally{packets.end();await once(packets,'finish');}
  console.log('SEMANTIC_FAMILY_HANDOFF '+JSON.stringify({...families.summary,families:families.summary.families.slice(0,25)}));
 }
 const report={schemaVersion:2,repositoryRevision:revision,...(semanticReview?{semanticReview}:{}),scope:'Cross-lane index of remaining work from one complete sweep. Units and scopes differ; fixture and shape success require source/instance review. Semantic review and authority requirements are separate from engine defects. Distinct subjects count canonical keys or exact source IDs per lane and reason; lowPrioritySubjects counts known low-level subjects only. Successful gameplay is not full RAW certification.',...finished};
 if(report.lanes['canonical-definition']?.observed!==canonical.groups||report.lanes['reference-occurrence']?.observed!==read('canonical-references.json').edges)throw Error('Incomplete remaining work inventory');
 writeFileSync(join(out,'summary.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log('WIRING_REMAINING '+JSON.stringify({revision,lanes:report.lanes,topBatches:report.batches.slice(0,25).map(({examples,...b})=>b),topAuthorityRequirements:report.authorityRequirements.slice(0,15).map(({examples,...b})=>b)}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [,,root,out,flag,baseline,...extra]=process.argv;
 if(!root||!out||extra.length||flag!==undefined&&(flag!=='--semantic-baseline'||!baseline))throw Error('Usage: node scripts/primitive-wiring-remaining.mjs primitive-content-directory new-output-directory [--semantic-baseline pinned-artifact.zip]');
 await run(root,out,baseline);
}
