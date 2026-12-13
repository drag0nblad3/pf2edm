import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import archive from '../src/data/compendium/source-databases/hazards-001.json';
import {compileEnvironmentalRestraint,grantEnvironmentalRestraint,planEnvironmentalRestraintDamage} from '../src/lib/rules/integration/environmentalRestraint';
import {escapeChoices,settleEscapeConditions} from '../src/lib/rules/integration/conditionRecoveryActions';
const id='hazards:Or0jjL8xS3GyiMq0',source=(archive.records as Record<string,unknown>)[id],profile=compileEnvironmentalRestraint(id,source)!;
assert.ok(profile);assert.equal(profile.escapeDC,22);assert.equal(profile.formula,'1d6');
const actor={id:'pc',name:'PC',side:'pc',level:2,currentHp:50,maxHp:50,tempHp:0,conditions:[],defeated:false} as unknown as Combatant;
const auth={sourceId:id,strikeId:profile.strikeId,placementId:'noose-placement',applicationId:'noose-hit',targetId:actor.id,degree:'success' as const,suspensionAuthorized:true as const};
assert.equal(grantEnvironmentalRestraint([actor],{...auth,degree:'failure'}),undefined);
const held=grantEnvironmentalRestraint([actor],auth)!;
assert.ok(held);
const choices=escapeChoices(held[0],held,()=>{throw Error('Environmental DC must not use creature statistic');});
assert.equal(choices.length,1);assert.equal(choices[0].dc,22);
assert.deepEqual(planEnvironmentalRestraintDamage(held[0],()=>4),[{sourceId:'noose-placement',applicationId:'noose-hit',type:'bludgeoning',amount:4}]);
const failed=settleEscapeConditions(held[0],choices[0].condition,'failure');
assert.equal(planEnvironmentalRestraintDamage(failed,()=>4).length,1);
const escaped=settleEscapeConditions(held[0],choices[0].condition,'success');
assert.equal(planEnvironmentalRestraintDamage(escaped,()=>{throw Error('Escaped hold rolled');}).length,0);
assert.equal(actor.conditions.length,0);
console.log('Source-owned environmental hold: native Grabbed and Escape, recurring damage while held, no persistent recovery check.');

import {suspendEnvironmentalHold} from '../src/lib/rules/integration/environmentalSuspension';
import type {GridTile} from '../src/types/pf2e';
const onGround={...actor,x:1,y:1,zFt:0,size:'Medium' as const,actionsRemaining:3,attacksThisTurn:1};
const board={encounter:{gridWidth:4,gridHeight:4},tiles:new Map<string,GridTile>(),heldZFt:2.5,releaseAuthorized:true as const};
const suspended=suspendEnvironmentalHold([onGround],auth,board)!;
assert.ok(suspended);assert.equal(suspended[0].zFt,2.5);
assert.equal(suspended[0].actionsRemaining,3);assert.equal(suspended[0].attacksThisTurn,1);
const suspendedChoice=escapeChoices(suspended[0],suspended,()=>{throw Error('Expected fixed DC');})[0];
assert.equal(settleEscapeConditions(suspended[0],suspendedChoice.condition,'failure').zFt,2.5);
const landed=settleEscapeConditions(suspended[0],suspendedChoice.condition,'success');
assert.equal(landed.zFt,0);assert.equal(planEnvironmentalRestraintDamage(landed,()=>{throw Error('Released hold rolled');}).length,0);
assert.equal(suspendEnvironmentalHold([onGround],auth,{...board,heldZFt:10}),undefined);
assert.equal(suspendEnvironmentalHold([onGround],auth,{...board,tiles:new Map([['1,1',{x:1,y:1,terrain:'hazard' as const}]])}),undefined);
console.log('Short source-owned suspension uses native placement; successful Escape releases to reviewed ground without inventing a fall.');

import {grantImpalement,impalementSpeedModifiers,impalementGrantValid,STONE_LANCE_SOURCE} from '../src/lib/rules/integration/impalement';
import {reconcileConditionDependencies} from '../src/lib/rules/integration/conditionDependencies';
{
 const origin={...onGround,id:'caster',side:'pc' as const};
 const recipient={...onGround,id:'target',side:'enemy' as const,conditions:[{name:'Immobilized' as const,sourceId:'other',applicationId:'unrelated',spellDC:19}]};
 const cast={sourceId:STONE_LANCE_SOURCE,originId:origin.id,recipientId:recipient.id,applicationId:'lance-hit',castRank:5,dc:24,degree:'criticalSuccess' as const,grounded:true};
 assert.equal(grantImpalement([origin,recipient],{...cast,degree:'failure'}),undefined);
 assert.equal(grantImpalement([origin,recipient],{...cast,castRank:2}),undefined);
 for(const grounded of [true,false])for(const degree of ['success','criticalSuccess'] as const){
  const next=grantImpalement([origin,recipient],{...cast,degree,grounded})!;
  const target=next[1],marker=target.conditions.find(c=>c.name==='Impaled')!;
  assert.ok(impalementGrantValid(marker));
  assert.deepEqual(impalementSpeedModifiers(target.conditions),[{source:'lance-hit',type:'circumstance',value:-10}]);
  assert.equal(target.conditions.filter(c=>c.name==='Immobilized').length,grounded&&degree==='criticalSuccess'?2:1);
  const choices=escapeChoices(target,next,()=>{throw Error('Expected retained DC');});
  assert.equal(choices.length,2);
  assert.equal(choices.find(c=>c.condition===marker)?.dc,24);
  assert.equal(settleEscapeConditions(target,marker,'failure'),target);
  assert.equal(settleEscapeConditions(target,marker,'criticalFailure').escapeLockedThisTurn,true);
  const released=settleEscapeConditions(target,marker,'success');
  assert.equal(released.conditions.some(c=>c.name==='Impaled'),false);
  assert.equal(released.conditions.filter(c=>c.name==='Immobilized').length,1);
  assert.equal(released.conditions.find(c=>c.name==='Persistent Damage')?.damageFormula,'5');
  assert.equal(impalementSpeedModifiers(released.conditions).length,0);
  assert.equal(reconcileConditionDependencies(target.conditions.filter(c=>c!==marker)).length,1);
  assert.equal(settleEscapeConditions(released,marker,'success'),released);
  const immune=settleEscapeConditions({...target,immunities:['bleed']},marker,'success');
  assert.equal(immune.conditions.some(c=>c.name==='Persistent Damage'),false);
 }
}

import {impalementGrounded,nativePrimitiveImpalement} from '../src/lib/rules/integration/nativePrimitiveImpalement';
import type {ActionDefinition} from '../src/lib/rules/core/contracts';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
{
 const grounded={...onGround,zFt:0};
 const air={...grounded,zFt:5};
 const g={tileMap:new Map<string,GridTile>()} as StrikeGeometry;
 assert.equal(impalementGrounded(grounded,g),true);
 assert.equal(impalementGrounded(air,g),false);
 const action:Omit<ActionDefinition,'effects'|'automation'>={id:'stone-lance',source:{id:STONE_LANCE_SOURCE,kind:'spell',name:'Stone Lance'},traits:{},target:{kind:'creature',min:1,max:1},costs:[]};
 const review={sourceId:STONE_LANCE_SOURCE,sourceFingerprint:'0'.repeat(64),fullActionReview:'approved' as const,steps:[],action};
 const op={id:'hit-impale',type:'condition.impalement',scope:'target' as const,requirements:[],data:{recipient:'recipient',degree:'success',grounding:'board-at-hit',duration:{value:10,unit:'round'}},when:{effectId:'attack',outcomes:['success']}};
 const binding=nativePrimitiveImpalement(()=>undefined,()=>true,g).contract;
 assert.deepEqual(binding.bind(op,review,{castRank:5,recoveryDC:24}),{ok:true,data:{recipient:'recipient',degree:'success',castRank:5,dc:24}});
 assert.equal(binding.bind({...op,when:undefined},review,{castRank:5,recoveryDC:24}).ok,false);
 assert.equal(binding.bind({...op,when:{effectId:'attack',outcomes:['criticalSuccess']}},review,{castRank:5,recoveryDC:24}).ok,false);
 assert.equal(binding.bind(op,review,{castRank:2,recoveryDC:24}).ok,false);
 assert.equal(binding.bind(op,review,{castRank:5}).ok,false);
}
