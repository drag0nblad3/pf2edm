import test from 'node:test';
import assert from 'node:assert/strict';
import {baselineActivityIds,buildBaselineActivityPlan} from '../src/lib/rules/resolution/activityPlans.mjs';
import {createActivity,startActivityStep,finishActivityStep} from '../src/lib/rules/resolution/activities.mjs';
const lookup=id=>'basic:'+id;
const build=(id,options)=>buildBaselineActivityPlan(id,lookup,options);
test('all baseline plans use registered child actions without authoring new action costs or traits',()=>{
 for(const id of baselineActivityIds){
   const p=build(id);
   assert.equal(p.id,id);
   assert.equal(p.steps.every(s=>s.actionId.startsWith('basic:') && !('cost' in s) && !('traits' in s)),true);
   const run=createActivity(p,'tx:'+id);
   const first=startActivityStep(run,0);
   assert.equal(first.child.waiveActionEconomyCost,true);
   assert.deepEqual(first.child.binding,p.steps[0].binding);
 }
});
test('Sudden Charge is two move instances followed by an optional reachable enemy strike',()=>{
 const p=build('sudden-charge',{movement:'fly'});
 assert.deepEqual(p.steps.map(s=>s.actionId),['basic:fly','basic:fly','basic:strike']);
 assert.equal(p.steps[2].optional,true);
 assert.equal(p.steps[2].binding.targetPolicy,'enemy-in-reach-after-movement');
 assert.throws(()=>build('sudden-charge',{movement:'step'}),/Unsupported/);
});
test('Double Slice alone delays MAP and scopes non-agile penalty and precision to authored activity',()=>{
 const p=build('double-slice');
 assert.equal(p.mapTiming,'deferred');
 assert.equal(p.steps[1].binding.targetPolicy,'same-as-first');
 assert.equal(p.steps[1].binding.nonAgilePenalty,-2);
 assert.equal(p.steps[0].binding.nonAgilePenalty,undefined);
 assert.equal(p.combine.precision,'once-on-chosen-hit-if-both-hit');
 assert.equal(p.combine.scope,'same-target-within-activity');
});
test('Flurry and ranger paired strikes advance MAP normally and group by actual target',()=>{
 for(const id of ['flurry-of-blows','hunted-shot','twin-takedown']){
   const p=build(id);
   assert.equal(p.mapTiming,'sequential');
   assert.equal(p.steps[0].damageGroup,p.steps[1].damageGroup);
   assert.equal(p.combine.scope,'same-target-within-activity');
   assert.equal(p.combine.precision,undefined);
   let a=createActivity(p,'tx');
   const s=startActivityStep(a,0);
   const f=finishActivityStep(s.activity,s.activity.revision,s.child.instanceId,'completed',1);
   assert.equal(f.applyMapAdvance,1);
 }
 assert.equal(build('hunted-shot').steps[1].binding.weaponRole,'same-as-first');
 assert.equal(build('twin-takedown').steps[1].binding.weaponRole,'second-distinct-melee');
});
test('Quick Draw and Running Reload preserve Interact as an independent child',()=>{
 const q=build('quick-draw');
 assert.deepEqual(q.steps.map(s=>s.actionId),['basic:interact','basic:strike']);
 assert.equal(q.steps[0].binding.intent,'draw');
 assert.equal(q.steps[1].binding.weaponRole,'drawn-by-first-step');
 const r=build('running-reload',{movement:'step'});
 assert.deepEqual(r.steps.map(s=>s.actionId),['basic:step','basic:interact']);
 assert.equal(r.steps[1].binding.intent,'reload');
 assert.throws(()=>build('running-reload',{movement:'fly'}),/Unsupported/);
});
test('unknown plans and unresolved registered actions fail closed; plan metadata is independent',()=>{
 assert.throws(()=>build('spellstrike'),/Unsupported/);
 assert.throws(()=>buildBaselineActivityPlan('quick-draw',()=>undefined),/Missing registered/);
 const a=build('double-slice');a.combine.purpose.push('fake');
 assert.deepEqual(build('double-slice').combine.purpose,['resistance','weakness']);
});
