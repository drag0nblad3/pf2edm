import assert from 'node:assert/strict';
import {hero,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {conditionInteractRequest,conditionInteractChoices} from '../src/lib/rules/integration/conditionInteractRecovery';
import type {ConditionInstance} from '../src/types/pf2e';
const grant:ConditionInstance={name:'Blinded',sourceId:'caster',applicationId:'wipe-one',interactRecovery:'self',durationRounds:1};
const unrelated:ConditionInstance={name:'Blinded',sourceId:'caster',applicationId:'keep-one',durationRounds:1};
const dazzled:ConditionInstance={name:'Dazzled',sourceId:'caster',applicationId:'keep-two',durationRounds:10};
const actor={...hero,conditions:[grant,unrelated,dazzled],actionsRemaining:3};
const ground={...geometry,strike:{...geometry.strike,turnOwnerId:actor.id}};
const snap=initialCombatantSnapshot([actor]);
assert.deepEqual(conditionInteractChoices(actor),[grant]);
const request=conditionInteractRequest('wipe-condition',actor.id,'wipe-one');
const result=dispatchCombatAction(snap,request,0,ground,{next:()=>.5});
assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
assert.equal(result.snapshot.state[0].actionsRemaining,2);
assert.deepEqual(result.snapshot.state[0].conditions,[unrelated,dazzled]);
const bad=dispatchCombatAction(result.snapshot,conditionInteractRequest('wipe-unrelated',actor.id,'keep-one'),result.snapshot.revision,ground,{next:()=>{throw Error('Invalid recovery rolled');}});
assert.equal(bad.snapshot.revision,result.snapshot.revision);
const stale=dispatchCombatAction(result.snapshot,conditionInteractRequest('wipe-stale',actor.id,'wipe-one'),result.snapshot.revision,ground,{next:()=>{throw Error('Stale recovery rolled');}});
assert.equal(stale.snapshot.revision,result.snapshot.revision);

 // Checked removal reuses the same paid Interact and source ownership.
 // These are synthetic grants; native spell authoring is a separate binding.
 for(const successful of [true,false]){
  const spear:ConditionInstance={name:'Clumsy',value:2,sourceId:'caster',applicationId:'spear-one',interactRecovery:'self-athletics',spellDC:15,durationRounds:10};
  const other:ConditionInstance={name:'Clumsy',value:1,sourceId:'other',applicationId:'clumsy-other',durationRounds:10};
  const subject={...hero,skills:{athletics:5},conditions:[spear,other],actionsRemaining:3,attacksThisTurn:1};
  const geometryForSubject={...geometry,strike:{...geometry.strike,turnOwnerId:subject.id}};
  const snapshot=initialCombatantSnapshot([subject]);
  assert.deepEqual(conditionInteractChoices(subject),[spear]);
  assert.deepEqual(conditionInteractChoices({...subject,conditions:[{...spear,spellDC:undefined},other]}),[]);
  assert.deepEqual(conditionInteractChoices({...subject,conditions:[spear,{...spear}]}),[]);
  const result=dispatchCombatAction(snapshot,conditionInteractRequest('remove-spear:'+successful,subject.id,'spear-one'),0,geometryForSubject,{next:()=>successful?.999:0});
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
  assert.equal(result.snapshot.state[0].actionsRemaining,2);
  assert.equal(result.snapshot.state[0].attacksThisTurn,1);
  const check=result.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.degree'&&e.id.endsWith(':athletics'));
  assert.equal(check?.data.total,successful?25:6);
  assert.equal(check?.data.dc,15);
  assert.equal(check?.data.degree,successful?'criticalSuccess':'criticalFailure');
  assert.deepEqual(result.snapshot.state[0].conditions,successful?[other]:[spear,other]);
 }

import {getConditionValue} from '../src/lib/rules/combat/conditionState';
import {projectCombatConditions} from '../src/lib/rules/integration/combatConditionProjection';
import {conditionValue,conditionModifiers} from '../src/lib/rules/effects/conditions';
{
 const base:ConditionInstance={name:'Clumsy',value:2,sourceId:'other',applicationId:'base'};
 const spear:ConditionInstance={name:'Clumsy',value:1,conditionValueMode:'additive',interactRecovery:'self-athletics',spellDC:1,sourceId:'caster',applicationId:'additive',durationRounds:10};
 const subject={...hero,skills:{athletics:5},conditions:[base,spear],actionsRemaining:3};
 const projected=projectCombatConditions(subject);
 assert.equal(getConditionValue(subject,'Clumsy'),3);
 assert.equal(conditionValue(projected,'clumsy'),3);
 assert.equal(conditionModifiers(projected,{kind:'dc',selector:'ac'}).find(m=>m.source==='clumsy')?.value,-3);
 assert.equal(getConditionValue({...subject,conditions:[spear]},'Clumsy'),1);
 assert.equal(getConditionValue({...subject,conditions:[base,spear,{...spear,applicationId:'other-spear'}]},'Clumsy'),3);
 const encumbered={...subject,conditions:[{name:'Encumbered' as const},spear]};
 assert.equal(conditionModifiers(projectCombatConditions(encumbered),{kind:'dc',selector:'ac'}).find(m=>m.source==='clumsy')?.value,-2);
 const g={...geometry,strike:{...geometry.strike,turnOwnerId:subject.id}};
 const result=dispatchCombatAction(initialCombatantSnapshot([subject]),conditionInteractRequest('remove-additive',subject.id,'additive'),0,g,{next:()=>.999});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(getConditionValue(result.snapshot.state[0],'Clumsy'),2);
 assert.deepEqual(result.snapshot.state[0].conditions,[base]);
}

import {grantLodgedProjectile,planLodgedProjectileBursts,consumeLodgedProjectileBurst,WINTER_BOLT_SOURCE} from '../src/lib/rules/integration/lodgedProjectile';
{
 const caster={...hero,id:'bolt-caster',x:0,y:0,conditions:[]};
 const bearer={...hero,id:'bolt-target',x:3,y:3,zFt:0,conditions:[],actionsRemaining:3};
 const ally={...hero,id:'bolt-neighbor',x:4,y:3,zFt:0,conditions:[]};
 const distant={...hero,id:'bolt-distant',x:7,y:7,zFt:0,conditions:[]};
 const state=[caster,bearer,ally,distant];
 const authority={sourceId:WINTER_BOLT_SOURCE,originId:caster.id,recipientId:bearer.id,applicationId:'bolt-hit',castRank:3,degree:'criticalSuccess' as const};
 assert.equal(grantLodgedProjectile(state,{...authority,degree:'failure'}),undefined);
 const initial=grantLodgedProjectile(state,authority)!;
 const g={...geometry,strike:{...geometry.strike,turnOwnerId:bearer.id}};
 const first=dispatchCombatAction(initialCombatantSnapshot(initial),conditionInteractRequest('bolt-remove-1',bearer.id,'bolt-hit'),0,g,{next:()=>.5});
 assert.ok(first.route.route==='resolver'&&first.route.result.status==='completed',JSON.stringify(first.route));
 const partly=first.snapshot.state[1];
 assert.equal(partly.actionsRemaining,2);
 assert.equal(partly.conditions[0].lodgedProjectile?.remainingInteracts,1);
 let dice=0;
 const bursts=planLodgedProjectileBursts(first.snapshot.state,bearer.id,new Map(),()=>{dice++;return 4;});
 assert.equal(dice,3);
 assert.equal(bursts.length,1);assert.equal(bursts[0].amount,24);
 assert.deepEqual(bursts[0].targetIds,[bearer.id,ally.id]);
 const detonated=consumeLodgedProjectileBurst(first.snapshot.state,bursts[0]);
 assert.deepEqual(planLodgedProjectileBursts(detonated,bearer.id,new Map(),()=>{throw Error('Duplicate burst');}),[]);
 assert.throws(()=>consumeLodgedProjectileBurst(detonated,bursts[0]));
 const second=dispatchCombatAction(first.snapshot,conditionInteractRequest('bolt-remove-2',bearer.id,'bolt-hit'),first.snapshot.revision,g,{next:()=>.5});
 assert.ok(second.route.route==='resolver'&&second.route.result.status==='completed',JSON.stringify(second.route));
 assert.equal(second.snapshot.state[1].actionsRemaining,1);
 assert.deepEqual(planLodgedProjectileBursts(second.snapshot.state,bearer.id,new Map(),()=>{throw Error('Removed bolt rolled');}),[]);
 const normal=grantLodgedProjectile(state,{...authority,degree:'success'})!;
 assert.equal(planLodgedProjectileBursts(normal,bearer.id,new Map(),()=>4)[0].amount,12);
}

import {persistentRecoveryDC} from '../src/lib/rules/integration/persistentDamage';
{
 const injury:ConditionInstance={name:'Persistent Damage',sourceId:'bomb-thrower',applicationId:'crystal-hit',damageFormula:'1',damageType:'bleed',conditionSpeedPenaltyFt:-5,persistentRecoveryInteract:'pending',interactRecovery:'self'};
 const subject={...hero,conditions:[injury],actionsRemaining:3};
 const g={...geometry,strike:{...geometry.strike,turnOwnerId:subject.id}};
 assert.equal(persistentRecoveryDC(subject,'bleed'),15);
 const removed=dispatchCombatAction(initialCombatantSnapshot([subject]),conditionInteractRequest('crystal-removal',subject.id,'crystal-hit'),0,g,{next:()=>.5});
 const after=removed.snapshot.state[0];
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.conditions[0].persistentRecoveryInteract,'removed');
 assert.equal(after.conditions[0].conditionSpeedPenaltyFt,-5);
 assert.equal(persistentRecoveryDC(after,'bleed'),10);
 assert.equal(conditionInteractChoices(after).length,0);
}
