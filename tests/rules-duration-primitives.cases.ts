import assert from 'node:assert/strict';
import {advanceDuration,startSustainedDuration} from '../src/lib/rules/effects/durations';
const end=(actorId:string)=>({kind:'turn' as const,actorId,boundary:'end' as const});
// Shared definition-time scheduling; compiled and scoped effects use the
// same persisted duration and existing boundary advancement.
import {bindDurationTemplate,durationTemplateIssue,type DurationBindingContext} from '../src/lib/rules/effects/durationBinding';
const bindingContext:DurationBindingContext={originId:'caster',recipientId:'target',clock:{kind:'combat',encounterId:'enc',turnOwnerId:'caster',phase:'during-turn',nowSeconds:100}};
const elapsedContext:DurationBindingContext={originId:'caster',recipientId:'target',clock:{kind:'elapsed',nowSeconds:100}};
const recipientEnd=bindDurationTemplate({kind:'actor-boundary',subject:'recipient',boundary:'end',occurrences:2},bindingContext);
assert.deepEqual(recipientEnd,{kind:'turns',actorId:'target',boundary:'end',remaining:2});
assert.equal(advanceDuration(recipientEnd,end('caster')),recipientEnd);
assert.equal(advanceDuration(advanceDuration(recipientEnd,end('target'))!,end('target')),null);
const nextDaily=bindDurationTemplate({kind:'daily-preparations',subject:'recipient'},elapsedContext);
assert.equal(advanceDuration(nextDaily,{kind:'daily-preparations',actorId:'caster'}),nextDaily);
assert.equal(advanceDuration(nextDaily,{kind:'daily-preparations',actorId:'target'}),null);
const deadline=bindDurationTemplate({kind:'elapsed',seconds:60},bindingContext);
assert.deepEqual(deadline,bindDurationTemplate({kind:'elapsed',seconds:60},elapsedContext));
assert.equal(advanceDuration(deadline,{kind:'time',nowSeconds:159}),deadline);
assert.equal(advanceDuration(deadline,{kind:'time',nowSeconds:160}),null);
assert.deepEqual(bindDurationTemplate({kind:'origin-start-or-elapsed',rounds:10,seconds:60},elapsedContext),deadline);
const finite=bindDurationTemplate({kind:'origin-start-or-elapsed',rounds:10,seconds:60},bindingContext);
assert.deepEqual(finite,{kind:'turns',actorId:'caster',boundary:'start',remaining:10,elapsedExpiresAtSeconds:160});
const ticked=advanceDuration(finite,{kind:'turn',actorId:'caster',boundary:'start'})!;
assert.deepEqual(ticked,{kind:'turns',actorId:'caster',boundary:'start',remaining:9,elapsedExpiresAtSeconds:160});
assert.equal(advanceDuration(ticked,{kind:'time',nowSeconds:160}),ticked); // combat owner-start ordering unchanged
assert.deepEqual(advanceDuration(ticked,{kind:'encounter-end',encounterId:'enc',nowSeconds:130}),deadline);
assert.equal(advanceDuration(ticked,{kind:'encounter-end',encounterId:'enc',nowSeconds:160}),null);
assert.equal(advanceDuration(ticked,{kind:'encounter-end',encounterId:'enc'}),ticked);
assert.equal(advanceDuration(recipientEnd,{kind:'encounter-end',encounterId:'enc',nowSeconds:130}),recipientEnd);
const encounterClock=bindDurationTemplate({kind:'encounter'},bindingContext);
assert.equal(advanceDuration(encounterClock,{kind:'encounter-end',encounterId:'other'}),encounterClock);
assert.equal(advanceDuration(encounterClock,{kind:'encounter-end',encounterId:'enc'}),null);
const otherTurn:DurationBindingContext={...bindingContext,clock:{kind:'combat',encounterId:'enc',turnOwnerId:'target',phase:'during-turn',nowSeconds:100}};
const offTurn=bindDurationTemplate({kind:'sustained',maximumSeconds:600},otherTurn);
assert.deepEqual(offTurn,startSustainedDuration('caster',100,false));
assert.equal(advanceDuration(offTurn,end('caster')),null);
const roundOnly:DurationBindingContext={...bindingContext,clock:{kind:'combat',encounterId:'enc',turnOwnerId:'caster',phase:'during-turn',turnCapOnly:true}};
assert.deepEqual(bindDurationTemplate({kind:'sustained',maximumSeconds:60},roundOnly),{kind:'sustained-turn',ownerId:'caster',remainingEnds:2,maximumStartsRemaining:10});
assert.throws(()=>bindDurationTemplate({kind:'elapsed',seconds:60},roundOnly));
assert.throws(()=>bindDurationTemplate({kind:'actor-boundary',subject:'origin',boundary:'start',occurrences:1},elapsedContext));
assert.throws(()=>bindDurationTemplate({kind:'encounter'},elapsedContext));
assert.throws(()=>bindDurationTemplate({kind:'sustained',maximumSeconds:61},roundOnly));
assert.throws(()=>bindDurationTemplate({kind:'elapsed',seconds:Number.MAX_SAFE_INTEGER},elapsedContext));
assert.ok(durationTemplateIssue({kind:'actor-boundary',subject:'other',boundary:'end',occurrences:1}));
assert.ok(durationTemplateIssue({kind:'origin-start-or-elapsed',rounds:2,seconds:6}));
assert.ok(durationTemplateIssue({kind:'until-removed',actorId:'forged'}));
assert.ok(durationTemplateIssue({kind:'elapsed',seconds:0}));
assert.equal(durationTemplateIssue({kind:'daily-preparations',subject:'origin'}),undefined);
console.log('Shared duration binding fixtures passed');

import {lowerReviewedDuration} from '../src/lib/rules/effects/reviewedDurationTranslation';
import {refreshScopedEffectFromTemplate,advanceScopedEffects,scopedEffectActivity} from '../src/lib/rules/effects/sourceScopedEffects';
import {registerEffectGroup,advanceEffectGroups} from '../src/lib/rules/effects/effectGroups';
import type {DurationTemplate} from '../src/lib/rules/effects/durationBinding';
function lowered(input:unknown,review:Parameters<typeof lowerReviewedDuration>[1]={}):DurationTemplate{
 const result=lowerReviewedDuration(input,review);
 if(!result.ok)throw Error(result.reason);
 return result.template;
}
const nextEnd=lowered({boundary:'end',owner:'origin',turn:'next'});
const selfEnd=bindDurationTemplate(nextEnd,bindingContext);
assert.deepEqual(selfEnd,{kind:'turns',actorId:'caster',boundary:'end',remaining:2});
assert.deepEqual(bindDurationTemplate(nextEnd,otherTurn),{kind:'turns',actorId:'caster',boundary:'end',remaining:1});
assert.deepEqual(bindDurationTemplate(lowered({boundary:'start',owner:'origin',turn:'next'}),bindingContext),{kind:'turns',actorId:'caster',boundary:'start',remaining:1});
assert.deepEqual(bindDurationTemplate(lowered({boundary:'end',owner:'subject',turn:'next'},{subject:'recipient'}),bindingContext),{kind:'turns',actorId:'target',boundary:'end',remaining:1});
assert.deepEqual(lowered({event:'daily-preparations',owner:'origin',occurrence:'next'}),{kind:'daily-preparations',subject:'origin'});
assert.deepEqual(lowered({value:1,unit:'minute'}),{kind:'elapsed',seconds:60});
assert.deepEqual(lowered({value:2,unit:'days'}),{kind:'elapsed',seconds:172800});
assert.deepEqual(lowered({value:3,unit:'rounds'},{roundPolicy:'origin-start-or-elapsed'}),{kind:'origin-start-or-elapsed',rounds:3,seconds:18});
assert.deepEqual(lowered({kind:'maximum',value:1,unit:'minute'},{maximumPolicy:'sustained'}),{kind:'sustained',maximumSeconds:60});
for(const input of [null,{kind:'unlimited'},{policy:'end-owning-effect'},{value:2,unit:'turns'},{value:1,unit:'months'},{value:1,unit:'rounds'},{kind:'maximum',value:1,unit:'minute'},{boundary:'end',owner:'subject',turn:'next'},{value:1,unit:'minute',scopeBinding:'requires-review'},{value:Number.MAX_SAFE_INTEGER,unit:'days'}])assert.equal(lowerReviewedDuration(input).ok,false);
const scope={ownerId:'caster',sourceId:'spell-a',targetId:'target',option:'immune:spell-a'};
const scoped=refreshScopedEffectFromTemplate([],scope,lowered({value:1,unit:'minute'}),elapsedContext);
assert.equal(scopedEffectActivity(scoped,scope,{nowSeconds:159}),true);
assert.equal(scopedEffectActivity(scoped,scope,{nowSeconds:160}),false);
assert.equal(scopedEffectActivity(scoped,scope),undefined);
assert.equal(advanceScopedEffects(scoped,{kind:'time',nowSeconds:160}).expired.length,1);
assert.throws(()=>refreshScopedEffectFromTemplate([],scope,nextEnd,{...bindingContext,recipientId:'other'}));
const otherScope={...scope,sourceId:'spell-b'};
const both=refreshScopedEffectFromTemplate(scoped,otherScope,lowered({value:2,unit:'minutes'}),elapsedContext);
assert.deepEqual(advanceScopedEffects(both,{kind:'time',nowSeconds:160}).active.map(x=>x.sourceId),['spell-b']);
const members=[{kind:'modifier' as const,entityId:'target',occurrenceId:'m1'}];
const groups=registerEffectGroup([], {id:'application',ownerId:'caster',sourceId:'spell-a',members,duration:selfEnd});
const afterCurrent=advanceEffectGroups(groups,end('caster'));
assert.equal(afterCurrent.cleanup.length,0);
assert.deepEqual(advanceEffectGroups(afterCurrent.active,end('caster')).cleanup[0].members,members);
console.log('Reviewed translation duration and native ownership fixtures passed');

import './rules-primitive-interface.cases';

import './rules-native-roll-immunity.cases';

import './rules-reviewed-lifecycle-effects.cases';

import './rules-reviewed-conditional-effects.cases';

import './rules-reviewed-cost-period.cases';

import './rules-portable-scoped-effects.cases';

import './rules-reviewed-optional-decision.cases';

import './rules-reviewed-save-retry.cases';

import './rules-reviewed-spell-retry-composition.cases';

import './rules-reviewed-retry-clause-admission.cases';

import {bindTemporaryTerrain,planTemporaryTerrainDamage,temporaryDifficultTerrainCells,advanceTemporaryTerrain,type TemporaryTerrainPolicy} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import type {GridTile} from '../src/types/pf2e';
{
 const board={id:'enc',gridWidth:8,gridHeight:8};
 const tiles=new Map<string,GridTile>([['2,2',{x:2,y:2,terrain:'hazard'}],['3,2',{x:3,y:2,terrain:'open'}]]);
 const squares=[{x:2,y:2},{x:3,y:2}];
 const policy:TemporaryTerrainPolicy={anchor:'target-space',difficult:true,duration:{boundary:'end',owner:'recipient',turn:'next'},damage:{formula:'2d6',type:'fire',trigger:'end-turn'}};
 const owner={id:'cast:terrain',sourceId:'spells:fixture'};
 const zone=bindTemporaryTerrain(policy,owner,board,tiles,squares,bindingContext);
 const large={id:'target',x:2,y:2,size:'Large',zFt:0};
 const endContact=planTemporaryTerrainDamage([zone],board,tiles,{kind:'turn-end',actor:large});
 assert.equal(endContact.length,1);assert.deepEqual(endContact[0].cells,['2,2','3,2']);
 assert.equal(planTemporaryTerrainDamage([zone],board,tiles,{kind:'turn-end',actor:{...large,zFt:5}}).length,0);
 assert.deepEqual(temporaryDifficultTerrainCells([zone],board,tiles),zone.cells);
 assert.equal(tiles.get('2,2')!.terrain,'hazard');
 assert.equal(advanceTemporaryTerrain([zone],board,end('caster')).active.length,1);
 assert.equal(advanceTemporaryTerrain([zone],board,end('target')).active.length,0);
 const movement=bindTemporaryTerrain({...policy,damage:{formula:'1d4',type:'piercing',trigger:'enter-square',save:{statistic:'reflex',basic:true}}},{...owner,id:'entry',saveDC:20},board,tiles,squares,bindingContext);
 const hits=planTemporaryTerrainDamage([movement],board,tiles,{kind:'movement-entry',previous:{x:2,y:1,zFt:0,size:'Medium'},actor:large});
 assert.equal(hits.length,2);assert.equal(hits[0].save?.dc,20);
 assert.equal(planTemporaryTerrainDamage([movement],board,tiles,{kind:'movement-entry',previous:large,actor:large}).length,0);
 const area={...movement,damage:{...movement.damage!,trigger:'enter-area' as const}};
 assert.equal(planTemporaryTerrainDamage([area],board,tiles,{kind:'movement-entry',previous:{x:2,y:1,zFt:0},actor:large}).length,1);
 assert.equal(planTemporaryTerrainDamage([area],board,tiles,{kind:'movement-entry',previous:{x:2,y:2,zFt:0},actor:large}).length,0);
 assert.throws(()=>bindTemporaryTerrain(policy,owner,board,tiles,[{x:2,y:2},{x:2,y:2}],bindingContext));
}
