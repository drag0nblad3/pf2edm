import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import archive from '../src/data/compendium/source-databases/hazards-001.json';
import {STARSTONE_LATER_HAZARD_BINDINGS,STARSTONE_BASIC_SAVE_HAZARD_BINDINGS} from '../src/data/campaigns/starstone/hazardPlacements';
import {bindMovingHazard} from '../src/lib/rules/exploration/movingHazard';
import {bindEchoHazard} from '../src/lib/rules/exploration/echoHazard';
import {bindBasicSaveHazard} from '../src/lib/rules/exploration/hazardBasicSave';
import {compileEnvironmentalSaveProfile} from '../src/lib/rules/integration/environmentalSaveCompilation';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';

const placements=createCampaignState().sessions.flatMap(s=>Object.values(s.nodes)).flatMap(n=>n.type==='exploration'?n.hazardPlacements??[]:[]);
const source=(id:string)=>(archive.records as Record<string,unknown>)[id];
const blade=placements.find(p=>p.id==='hazard-s14-royal-flensing-blades')!;
const echo=placements.find(p=>p.id==='hazard-s22-memorial-symphony')!;
const basic=placements.find(p=>!!STARSTONE_BASIC_SAVE_HAZARD_BINDINGS[p.id])!;
const bladeProfile=bindMovingHazard(blade,source(blade.sourceId),STARSTONE_LATER_HAZARD_BINDINGS[blade.id])!.effect;
const echoProfile=bindEchoHazard(echo,source(echo.sourceId),STARSTONE_LATER_HAZARD_BINDINGS[echo.id])!.effect;
const fireball=bindBasicSaveHazard(basic,source(basic.sourceId),STARSTONE_BASIC_SAVE_HAZARD_BINDINGS[basic.id])!;
const profiles=[bladeProfile,echoProfile,{...fireball,magical:true,rows:{criticalSuccess:{multiplier:0 as const},success:{multiplier:.5 as const},failure:{multiplier:1 as const},criticalFailure:{multiplier:2 as const}}}];
for(const profile of profiles){
 const {plan}=compileEnvironmentalSaveProfile(profile);
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.equal(plan.executable,false);
 assert.equal(plan.declarations.length,1);
 assert.equal(plan.declarations[0].type,'environmental-origin');
 assert.ok(plan.requirements.includes('environmental-action-owner'));
 assert.equal(plan.operations.filter(o=>o.type==='roll.shared-amount').length,1);
 assert.equal(plan.operations.filter(o=>o.type==='check.save').length,1);
 const damage=plan.operations.filter(o=>o.type==='damage.apply');
 assert.equal(damage.length,3);
 assert.ok(damage.every(o=>o.data.producerId===plan.operations[0].id&&o.when?.effectId===plan.operations[1].id));
}
const blades=compileEnvironmentalSaveProfile(bladeProfile).plan;
assert.equal(blades.operations.filter(o=>o.type==='damage.persistent').length,2);
assert.ok(blades.operations.some(o=>o.type==='condition.increase'&&o.data.name==='Wounded'&&o.data.amount===1));
const wail=compileEnvironmentalSaveProfile(echoProfile).plan;
assert.ok(wail.operations.some(o=>o.type==='condition.increase'&&o.data.name==='Drained'&&o.data.amount==='1d4'));
assert.ok(wail.operations.some(o=>o.type==='condition.increase'&&o.data.name==='Drained'&&o.data.amount===4));
assert.equal(compilePrimitiveSteps([{primitive:'condition.increase',input:{recipient:'recipient',name:'Drained',amount:0}}]).status,'blocked');
console.log('Environmental save composition: three actual hazard profiles compile; shared roll, save branches, persistent and additive conditions remain explicitly unbound.');

import {bindEnvironmentalSaveProfile} from '../src/lib/rules/integration/environmentalSaveBinding';
import {resolveHazardSaveEffect} from '../src/lib/rules/exploration/hazardSaveEffects';
import type {HazardSaveEffect} from '../src/lib/rules/exploration/hazardSaveEffects';
for(const profile of profiles){
 const review:HazardSaveEffect=profile;
 const {steps}=compileEnvironmentalSaveProfile(review);
 assert.deepEqual(bindEnvironmentalSaveProfile(review,steps)?.rows,review.rows);
 const altered=steps.map((step,i)=>i===0?{...step,input:{...step.input,sourceId:'hazards:other'}}:step);
 assert.equal(bindEnvironmentalSaveProfile(review,altered),undefined);
}
const invalid={...bladeProfile,rows:{...bladeProfile.rows,criticalFailure:{...bladeProfile.rows.criticalFailure,increase:{name:'Wounded' as const,amount:0}}}};
assert.equal(resolveHazardSaveEffect(invalid,[],{recipients:[],allRecipientsAndResponsesAuthorized:true},'bad',()=>{throw Error('unbound profile rolled');}),undefined);
console.log('Native environmental group binding: all three profiles lower to exact atomic settlement rows; mismatched source and invalid increase fail before dice.');

import {compileEnvironmentalRoutine,type EnvironmentalRoutineReview} from '../src/lib/rules/integration/environmentalRoutineCompilation';
const routineReview:EnvironmentalRoutineReview={trigger:{mode:'dwell',count:3,radiusFt:100,seconds:6,eligible:'living'},turn:{initiativeModifier:30,actions:1,actionPolicy:'prior-outcome-emitter'},disable:{required:3,criticalSuccess:2,budgetReduction:0}};
const routinePlan=compileEnvironmentalRoutine(routineReview,echo.sourceId)!;
assert.deepEqual(routinePlan.policy,routineReview);
assert.equal(routinePlan.plan.executable,false);
assert.ok(routinePlan.plan.requirements.includes('continuous-occupancy'));
assert.ok(routinePlan.plan.requirements.includes('outcome-target-authority'));
assert.equal(compileEnvironmentalRoutine({...routineReview,trigger:{mode:'dwell',count:3,radiusFt:100,seconds:0,eligible:'living'}},echo.sourceId),undefined);
assert.equal(compileEnvironmentalRoutine(routineReview,echo.sourceId,[]),undefined);
console.log('Environmental routine compilation: entry/dwell, initiative and disable declarations bind to existing hazard owner.');
