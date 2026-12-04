// Independent M4 composition census. Do not import the candidate planner,
// closure function, or gap analyzer.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive,resolveReference} from './foundry-content-automation.mjs';
const [packetPath,pin,out]=process.argv.slice(2);
const {baseline,gaps,composition}=JSON.parse(readFileSync(packetPath,'utf8'));
const root=new URL('../data/pf2e-source/',import.meta.url),archive=loadArchive(fileURLToPath(root));
assert.equal(archive.integrityVerified,true);
assert.equal(composition.revision,archive.manifest.revision);
const canon=x=>Array.isArray(x)?x.map(canon):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canon(x))).digest('hex');
const pack=archive.manifest.packs.find(p=>p.pack==='feats');
const raw=pack.source.files.flatMap(f=>readFileSync(new URL(f.file,root),'utf8').trim().split('\n').map(JSON.parse));
const source=new Map(raw.map(r=>[r.id,r]));
const cohort=raw.filter(r=>r.type==='feat'&&!r.parentId&&r.system.actionType?.value==='passive'&&[1,2,3,4,5].includes(r.system.level?.value));
const sorted=x=>[...new Set(x)].sort();
const uniqueIndex=xs=>{const m=new Map(xs.map(x=>[x.id,x]));assert.equal(m.size,xs.length);return m};
const base=uniqueIndex(baseline.records),records=uniqueIndex(composition.records),nodes=uniqueIndex(composition.nodes);
assert.deepEqual([...records.keys()].sort(),cohort.map(r=>r.id).sort());
assert.deepEqual([...records.keys()].sort(),[...base.keys()].sort());
const families=new Map(),blockers=new Map(),bundles=new Map(),levelCounts={},newRoots=[];
const count=(m,k)=>m.set(k,(m.get(k)??0)+1);
const rank=m=>[...m].map(([key,uniqueRoots])=>({key,uniqueRoots})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||(a.key<b.key?-1:a.key>b.key?1:0));
const edgesByNode=new Map();
let localComplete=0,complete=0,added=0,operationChecks=0,edgeChecks=0,alternativeChecks=0,duplicateArcs=0;
for(const n of nodes.values()){
 const r=source.get(n.id);assert.ok(r&&!r.parentId&&r.type==='feat');
 assert.equal(n.name,r.name);assert.equal(n.source.documentId,r.id);assert.equal(n.source.revision,composition.revision);
 const fingerprint=archive.documentFingerprints.get(n.id);
 assert.equal(n.source.archiveFingerprint,fingerprint);assert.equal(n.source.fingerprint,hash([archive.docs.get(n.id),fingerprint,null,null]));
 assert.deepEqual(n.readiness,{runtimeBound:false,executable:false,verified:false});
 const rules=r.system.rules??[],edges=new Map();
 for(const [i,rule] of rules.entries()){
  if(!rule||typeof rule!=='object'||rule.ignored===true)continue;
  const ref=(at,v)=>edges.set(r.id+'/rule:'+i+'/ref:'+JSON.stringify(at),v);
  function scan(v,at){
   if(typeof v==='string'&&v.startsWith('Compendium.')){ref(at,v);return}
   if(Array.isArray(v)){v.forEach((x,j)=>scan(x,[...at,j]));return}
   if(!v||typeof v!=='object')return;
   for(const [k,x] of Object.entries(v)){
    if(['uuid','itemUuid','effectUuid'].includes(k))ref([...at,k],x);else scan(x,[...at,k]);
   }
  }
  scan(rule,[]);
  if(rule.key==='GrantItem'&&!Object.hasOwn(rule,'uuid'))ref(['uuid'],undefined);
 }
 const relation=(at,v)=>{if(typeof v==='string'&&v.startsWith('Compendium.'))edges.set(r.id+'/relationship:'+JSON.stringify(at),v)};
 relation(['system','selfEffect','uuid'],r.system.selfEffect?.uuid);
 if(Array.isArray(r.system.subfeatures?.suppressedFeatures))r.system.subfeatures.suppressedFeatures.forEach((v,i)=>relation(['system','subfeatures','suppressedFeatures',i],v));
 assert.deepEqual(n.dependencyIds.slice().sort(),[...edges.keys()].sort(),n.id);
 assert.deepEqual([...n.consumedDependencyIds,...n.remainingDependencyIds].sort(),[...edges.keys()].sort());
 assert.equal(n.operations.length,rules.length);
 assert.deepEqual(n.occurrenceIds,rules.map((_,i)=>n.id+'/rule:'+i));
 for(const [i,o] of n.operations.entries()){
  const rule=rules[i];assert.equal(o.id,n.occurrenceIds[i]);assert.equal(o.rawFingerprint,hash(rule));operationChecks++;
  if(o.kind==='disabled'){assert.equal(rule.ignored,true);continue}
  if(o.kind==='blocked'){assert.ok(n.blockers.includes(o.code));continue}
  assert.notEqual(rule.ignored,true);
  assert.equal(rule.key,({modifier:'FlatModifier',grant:'GrantItem',choice:'ChoiceSet',derived:'ActiveEffectLike'})[o.kind]);
  if(o.kind==='derived'){
   assert.equal(o.candidate.value,rule.value);assert.equal(o.candidate.mode,rule.mode);
   assert.ok(Number.isSafeInteger(rule.value));assert.ok(!rule.predicate?.length);
   assert.ok(['phase','priority','order','freshBase','ownership'].every(x=>o.requiredPolicy.includes(x)));
  }
  if(o.kind==='choice'){
   assert.ok(Array.isArray(rule.choices));assert.equal(o.definition.flag,rule.flag);
   assert.deepEqual(o.definition.alternatives.map(a=>a.value),rule.choices.map(a=>typeof a==='object'?a.value:a));
   alternativeChecks+=o.definition.alternatives.length;
  }
  if(o.kind==='grant')assert.ok(o.requiredPolicy.includes('lifecycle'));
 }
 for(const t of n.targets){
  assert.ok(n.consumedDependencyIds.includes(t.referenceId));assert.ok(edges.has(t.referenceId));
  assert.equal(resolveReference(edges.get(t.referenceId),archive).targetId,t.documentId);
  assert.equal(t.archiveFingerprint,archive.documentFingerprints.get(t.documentId));
  assert.equal(t.fingerprint,hash([archive.docs.get(t.documentId),t.archiveFingerprint,null,null]));edgeChecks++;
 }
 const targets=sorted(n.targets.map(t=>t.documentId));
 if(targets.length!==n.targets.length)duplicateArcs++;
 edgesByNode.set(n.id,targets);
 if(n.remainingDependencyIds.length)assert.ok(n.blockers.includes('unresolved-composition-dependency'));
 if(!n.operations.some(o=>!['blocked','disabled'].includes(o.kind)))assert.ok(n.blockers.includes('no-compatible-operation'));
 if(r.system.actionType?.value!=='passive')assert.ok(n.blockers.includes('active-target-execution-review'));
}
// Independent DFS cycle detection (candidate uses topological sorting).
function closure(rootId){
 const done=new Set(),active=new Set(),incoming=new Map(),b=new Set();
 function visit(id){
  if(active.has(id)){b.add('potential-composition-cycle');return}
  if(done.has(id))return;
  assert.ok(done.size<4096,'Independent graph exceeds declared scope');
  done.add(id);active.add(id);
  const n=nodes.get(id);
  if(!n)b.add('missing-closure-target');
  else{
   for(const reason of n.blockers)b.add(reason);
   if(id!==rootId&&n.choices.length)b.add('nested-choice-review-required');
   for(const target of edgesByNode.get(id)){
    count(incoming,target);visit(target);
   }
  }
  active.delete(id);
 }
 visit(rootId);
 if([...incoming.values()].some(n=>n>1))b.add('shared-target-ownership-review-required');
 return {documentIds:sorted(done),blockers:sorted(b)};
}
for(const r of records.values()){
 const n=nodes.get(r.id);assert.ok(n);
 assert.equal(r.baselineStatus,base.get(r.id).status);assert.deepEqual(r.localBlockers,n.blockers);
 assert.deepEqual(r.closure,closure(r.id),r.id);
 assert.deepEqual(r.readiness,{runtimeBound:false,executable:false,verified:false});
 const ok=r.closure.blockers.length===0;
 assert.equal(r.status,ok?'complete-operation-shape-candidate':'blocked-composition');
 if(!n.blockers.length)localComplete++;
 const l=levelCounts[r.level]??={total:0,complete:0,additional:0};l.total++;
 if(ok){complete++;l.complete++;if(r.baselineStatus==='blocked'){added++;l.additional++;newRoots.push(r.id)}}
 if(r.baselineStatus==='complete-structured-handoff-candidate')assert.ok(ok);
 for(const b of r.closure.blockers)count(blockers,b);
 for(const k of new Set(n.operations.filter(o=>!['disabled','blocked'].includes(o.kind)).map(o=>o.kind)))count(families,k);
}
assert.deepEqual(composition.summary,{passiveRoots:cohort.length,localShapeCompleteRoots:localComplete,closureShapeCandidates:complete,additionalShapeCandidates:added,blockedRoots:cohort.length-complete,reachableDocuments:nodes.size,operationFamilies:rank(families),closureBlockers:rank(blockers),runtimeBound:0,executable:0,verified:0});
// Independently re-evaluate substantive blockers excluding the diagnostic
// no-compatible-handoff marker. Compare exact affected root identities.
const byGap=new Map();
for(const r of base.values()){
 if(r.status!=='blocked')continue;
 const substantive=sorted(r.blockers.filter(x=>x!=='no-compatible-handoff'));
 if(!substantive.length)substantive.push('unclassified-no-handoff');
 for(const key of substantive){
  const e=byGap.get(key)??{ids:[],sole:[]};e.ids.push(r.id);if(substantive.length===1)e.sole.push(r.id);byGap.set(key,e);
 }
 const key=JSON.stringify(substantive);const group=bundles.get(key)??[];group.push(r.id);bundles.set(key,group);
}
assert.equal(gaps.ranked.length,byGap.size);assert.equal(gaps.bundles.length,bundles.size);
for(const g of gaps.ranked){
 const e=byGap.get(g.key);assert.ok(e);assert.deepEqual(g.rootIds,sorted(e.ids));assert.deepEqual(g.soleBlockerRootIds,sorted(e.sole));
 assert.equal(g.uniqueRoots,e.ids.length);assert.equal(g.soleSubstantiveBlockerRoots,e.sole.length);
}
for(const g of gaps.bundles)assert.deepEqual(g.rootIds,sorted(bundles.get(JSON.stringify(g.blockers))));
const evidence={candidateCommit:pin,revision:composition.revision,summary:composition.summary,levelCounts,newRoots:sorted(newRoots),operationChecks,edgeChecks,alternativeChecks,duplicateArcs,priority:gaps.priority.map(({key,uniqueRoots,soleSubstantiveBlockerRoots})=>({key,uniqueRoots,soleSubstantiveBlockerRoots})),limitation:'Structural composition only. No runtime grants, phase ordering, actual choices, acquisition or mechanical readiness certified. Duplicate local arcs are diagnostic, not proof of distinct ownership.'};
writeFileSync(out,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(evidence));
