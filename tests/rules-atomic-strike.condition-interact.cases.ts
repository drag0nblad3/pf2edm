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
  const spear:ConditionInstance={name:'Clumsy',value:2,sourceId:'caster',applicationId:'spear-one',interactRecovery:'self-athletics',spellDC:successful?1:99,durationRounds:10};
  const other:ConditionInstance={name:'Clumsy',value:1,sourceId:'other',applicationId:'clumsy-other',durationRounds:10};
  const subject={...hero,conditions:[spear,other],actionsRemaining:3,attacksThisTurn:1};
  const geometryForSubject={...geometry,strike:{...geometry.strike,turnOwnerId:subject.id}};
  const snapshot=initialCombatantSnapshot([subject]);
  assert.deepEqual(conditionInteractChoices(subject),[spear]);
  assert.deepEqual(conditionInteractChoices({...subject,conditions:[{...spear,spellDC:undefined},other]}),[]);
  assert.deepEqual(conditionInteractChoices({...subject,conditions:[spear,{...spear}]}),[]);
  const result=dispatchCombatAction(snapshot,conditionInteractRequest('remove-spear:'+successful,subject.id,'spear-one'),0,geometryForSubject,{next:()=>successful?.999:0});
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
  assert.equal(result.snapshot.state[0].actionsRemaining,2);
  assert.equal(result.snapshot.state[0].attacksThisTurn,1);
  assert.deepEqual(result.snapshot.state[0].conditions,successful?[other]:[spear,other]);
 }
