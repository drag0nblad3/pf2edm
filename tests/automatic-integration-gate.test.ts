import test from 'node:test';
import assert from 'node:assert/strict';
import { assessIntegrationRoot, type IntegrationRoot, type IntegrationOccurrence } from '../src/lib/rules/core/automaticIntegrationGate.ts';

const source = {id:'feats:example',kind:'feat' as const,name:'Fixture',origin:'fixture@revision:example'};
const occurrence: IntegrationOccurrence = {id:'feats:example/rule:0',source,capabilities:['modifier:attack:v1'],blockers:[],compiled:true,bound:true,ownership:'disjoint',passingFixtures:['fixture:attack']};
const root: IntegrationRoot = {source,revision:'fixture-revision',occurrenceIds:[occurrence.id],inventoryComplete:true,blockers:[],occurrences:[occurrence]};
const supported = new Set(['modifier:attack:v1']);
const assess = (changes: Partial<IntegrationOccurrence> = {}, rootChanges: Partial<IntegrationRoot> = {}) =>
  assessIntegrationRoot({...root,occurrences:[{...occurrence,...changes}],...rootChanges},supported);

test('complete evidence is eligible for review, not activation',()=>{
  assert.deepEqual(assess(),{stage:'verified',issues:[],eligibleForReview:true});
});
test('translation alone cannot reach runtime binding',()=>{
  assert.equal(assess({compiled:false}).stage,'imported');
  assert.equal(assess({bound:false}).stage,'compiled');
  assert.equal(assess({ownership:'unresolved'}).issues[0]?.code,'ownership-unresolved');
});
test('capabilities must be explicit and supported at exact scope',()=>{
  assert.equal(assess({capabilities:[]}).stage,'bound');
  assert.equal(assess({capabilities:['modifier:attack:v2']}).stage,'bound');
  assert.equal(assess({capabilities:['modifier:damage:v1']}).eligibleForReview,false);
});
test('verification requires nonempty behavioral fixture evidence',()=>{
  assert.equal(assess({passingFixtures:[]}).stage,'executable');
  assert.equal(assess({passingFixtures:[' ']}).eligibleForReview,false);
});
test('partial, extra or duplicate inventory cannot pass',()=>{
  for(const changes of [
    {inventoryComplete:false},
    {occurrenceIds:[]},
    {occurrenceIds:[occurrence.id,'missing']},
    {occurrenceIds:[occurrence.id,occurrence.id]},
    {occurrences:[occurrence,occurrence]},
    {occurrences:[occurrence,{...occurrence,id:'unexpected'}]},
  ]) assert.equal(assess({},changes).stage,'imported');
});
test('explicit blockers and missing provenance prevent review',()=>{
  const blocker={code:'unresolved-reference',ruleId:occurrence.id,message:'Missing source'};
  assert.equal(assess({blockers:[blocker]}).eligibleForReview,false);
  assert.equal(assess({},{blockers:[blocker]}).eligibleForReview,false);
  assert.equal(assess({},{revision:''}).eligibleForReview,false);
  assert.equal(assess({source:{...source,origin:undefined}}).eligibleForReview,false);
});
test('one verified rule cannot hide an unbound sibling',()=>{
  const sibling={...occurrence,id:'feats:example/rule:1',bound:false};
  assert.equal(assess({},{occurrenceIds:[occurrence.id,sibling.id],occurrences:[occurrence,sibling]}).stage,'compiled');
});
