import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {readPack} from '../scripts/foundry-subclass-resource-review.mjs';
import {closeComposition} from '../scripts/build-passive-composition.mjs';
import {analyzePassiveGaps} from '../scripts/foundry-passive-gap-review.mjs';
import {supportsIsolatedShadowMutation} from '../scripts/foundry-passive-derived-policy-review.mjs';
const {baseline,gaps,derivedPolicy,composition:c}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(root);
const raw=new Map(readPack(root,archive,'feats').map(r=>[r.id,r]));
const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const sorted=x=>[...new Set(x)].sort();
const nodes=new Map(c.nodes.map(n=>[n.id,n]));
assert.equal(nodes.size,c.nodes.length);assert.equal(c.revision,archive.manifest.revision);
assert.deepEqual(gaps,analyzePassiveGaps(baseline));
assert.deepEqual(c.records.map(r=>r.id).sort(),baseline.records.map(r=>r.id).sort());
assert.equal(c.summary.passiveRoots,baseline.summary.passiveRoots);
for(const k of ['runtimeBound','executable','verified'])assert.equal(c.summary[k],0);
for(const n of c.nodes){
 const r=raw.get(n.id);assert.ok(r);assert.equal(n.source.archiveFingerprint,archive.documentFingerprints.get(n.id));
 assert.deepEqual(n.readiness,{runtimeBound:false,executable:false,verified:false});
 assert.deepEqual(n.occurrenceIds,r.system.rules.map((_,i)=>n.id+'/rule:'+i));
 assert.deepEqual(n.operations.map(o=>o.id),n.occurrenceIds);
 assert.deepEqual(sorted([...n.consumedDependencyIds,...n.remainingDependencyIds]),sorted(n.dependencyIds));
 assert.ok(!n.remainingDependencyIds.some(id=>n.consumedDependencyIds.includes(id)));
 for(const [i,o] of n.operations.entries()){
  const row=r.system.rules[i];assert.equal(o.rawFingerprint,digest(row));
  if(o.kind==='disabled')assert.equal(row.ignored,true);
  if(o.kind==='modifier')assert.equal(row.key,'FlatModifier');
  if(o.scope==='maneuver-check'){assert.ok(o.allowedChecks.length);assert.ok(o.requiredPolicy.includes('actual-executing-action'));}
  if(o.kind==='defense'){assert.ok(['Resistance','Weakness','Immunity'].includes(row.key));assert.deepEqual(o.types,[row.type].flat().sort());assert.equal(o.value,row.value);assert.ok(o.requiredPolicy.includes('same-type-native-overlap'));}
  if(o.scope==='strike-damage')assert.ok(o.requiredPolicy.length);
  if(o.kind==='item'){assert.equal(row.key,'ItemAlteration');assert.equal(o.candidate.sourceProperty,row.property);assert.equal(o.candidate.itemType,row.itemType);assert.equal(o.candidate.mode,row.mode);assert.equal(o.candidate.value,row.value);assert.ok(o.requiredPolicy.includes('physical-item-selection'));}
  if(o.kind==='degree'){assert.equal(row.key,'AdjustDegreeOfSuccess');assert.deepEqual(o.adjustments,Object.keys(row.adjustment).sort().map(from=>({from,shift:1})));}
  if(o.kind==='note'){assert.equal(row.key,'Note');assert.equal(o.text,row.text);assert.deepEqual(o.outcomes,row.outcome??null);assert.ok(o.requiredPolicy.includes('prose-mechanical-overlap'));}
  if(o.kind==='derived'){assert.equal(row.key,'ActiveEffectLike');assert.equal(o.candidate.value,row.value);assert.equal(o.candidate.mode,row.mode);assert.equal(o.candidate.rawFingerprint,o.rawFingerprint);assert.ok(o.requiredPolicy.includes('freshBase'))}
  if(o.kind==='choice'){assert.equal(row.key,'ChoiceSet');assert.deepEqual(o.definition.alternatives.map(a=>a.value),row.choices.map(a=>typeof a==='object'?a.value:a))}
  if(o.kind==='grant'){assert.equal(row.key,'GrantItem');assert.ok(o.requiredPolicy.includes('lifecycle'));if(o.target.documentId)assert.ok(n.targets.some(t=>t.documentId===o.target.documentId&&t.referenceId===o.target.referenceId));else assert.ok(n.choices.some(x=>x.occurrenceId===o.target.choiceOccurrenceId))}
 }
 for(const t of n.targets){assert.equal(t.archiveFingerprint,archive.documentFingerprints.get(t.documentId));assert.ok(n.consumedDependencyIds.includes(t.referenceId))}
}
for(const r of c.records){
 const n=nodes.get(r.id);assert.ok(n);
 assert.deepEqual(r.closure,closeComposition(r.id,nodes));
 assert.equal(r.status==='complete-operation-shape-candidate',r.closure.blockers.length===0);
 assert.deepEqual(r.readiness,{runtimeBound:false,executable:false,verified:false});
 if(r.status==='complete-operation-shape-candidate'){
  for(const id of r.closure.documentIds){const d=nodes.get(id);assert.ok(d);assert.equal(d.blockers.length,0);assert.equal(d.remainingDependencyIds.length,0);assert.ok(d.operations.every(o=>o.kind!=='blocked'));assert.ok(d.operations.some(o=>o.kind!=='disabled'))}
 }
 if(r.baselineStatus==='complete-structured-handoff-candidate')assert.equal(r.status,'complete-operation-shape-candidate');
}
const candidates=c.records.filter(r=>r.status==='complete-operation-shape-candidate');
assert.equal(c.summary.closureShapeCandidates,candidates.length);assert.equal(c.summary.additionalShapeCandidates,candidates.filter(r=>r.baselineStatus==='blocked').length);
assert.ok(c.summary.additionalShapeCandidates>=39);
assert.ok(c.summary.checkShapeCandidates>0);
assert.ok(c.nodes.some(n=>n.operations.some(o=>o.kind==='grant')));
assert.ok(c.nodes.some(n=>n.operations.some(o=>o.kind==='derived')));
assert.ok(c.nodes.some(n=>n.operations.some(o=>o.kind==='choice')));
for(const b of c.summary.closureBlockers)assert.equal(b.uniqueRoots,c.records.filter(r=>r.closure.blockers.includes(b.key)).length);
const n=(id,targets=[],blockers=[],choices=[])=>({id,targets:targets.map(documentId=>({documentId})),blockers,choices});
const graph=(...ns)=>new Map(ns.map(x=>[x.id,x]));
assert.deepEqual(closeComposition('a',graph(n('a',['b','c']),n('b'),n('c'))),{documentIds:['a','b','c'],blockers:[]});
assert.ok(closeComposition('a',graph(n('a',['b','c']),n('b'))).blockers.includes('missing-closure-target'));
assert.ok(closeComposition('a',graph(n('a',['b']),n('b',['a']))).blockers.includes('potential-composition-cycle'));
assert.ok(closeComposition('a',graph(n('a',['b','c']),n('b',['d']),n('c',['d']),n('d'))).blockers.includes('shared-target-ownership-review-required'));
assert.ok(closeComposition('a',graph(n('a',['b']),n('b',[],[],[{}]))).blockers.includes('nested-choice-review-required'));
assert.ok(closeComposition('a',graph(n('a',['b']),n('b',[],['no-structured-rule-evidence']))).blockers.includes('no-structured-rule-evidence'));
console.log(JSON.stringify({verifiedArchiveRoots:c.records.length,verifiedDocumentInventories:c.nodes.length,additionalOperationShapeCandidates:c.summary.additionalShapeCandidates,readinessPromotion:false}));

assert.ok(supportsIsolatedShadowMutation({slots:['rank:athletics'],mode:'upgrade',sourcePhase:'applyAEs'}));
assert.ok(supportsIsolatedShadowMutation({slots:['dying:max'],mode:'add',sourcePhase:null}));
for(const candidate of [
 {slots:['hp:recovery-multiplier'],mode:'multiply',sourcePhase:null},
 {slots:['rank:attack:simple'],mode:'upgrade',sourcePhase:'applyAEs'},
 {slots:['rank:athletics','rank:defense:light'],mode:'upgrade',sourcePhase:null},
 {slots:['rank:athletics'],mode:'upgrade',sourcePhase:'beforeDerived'},
 {slots:['dying:max'],mode:'remove',sourcePhase:null},
])assert.equal(supportsIsolatedShadowMutation(candidate),false);
for(const policy of [derivedPolicy.isolated,derivedPolicy.rankFloors]){
 for(const row of policy.records.filter(x=>x.code==='native-shadow-scope-unavailable')){
  assert.equal(row.status,'blocked');assert.deepEqual(row.readiness,{runtimeBound:false,executable:false,verified:false});
  const operations=nodes.get(row.id)?.operations.filter(o=>o.kind==='derived')??[];
  assert.ok(operations.some(o=>!supportsIsolatedShadowMutation(o.candidate)),row.id);
 }
}
