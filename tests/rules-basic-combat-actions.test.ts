import assert from 'node:assert/strict';
import type { Combatant } from '../src/types/pf2e';
import { initialCombatantSnapshot, updateLegacyCombatants, previewBasicAction, executeBasicAction, shieldRequest } from '../src/lib/rules/integration/basicCombatActions';
import { tickConditionDurations } from '../src/lib/combatEngine';
import { computeMAP, evaluateDegreeOfSuccess } from '../src/lib/pf2eRules';
const base = { id:'hero', name:'Hero', side:'pc', actionsRemaining:3, reactionAvailable:true, conditions:[],
  shieldHeld:true, shield:{name:'Steel shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},
  quickTemperAvailable:true, quickenedAction:true } as unknown as Combatant;
const request=shieldRequest('tx','hero');
const initial=initialCombatantSnapshot([base]);
const preview=previewBasicAction(initial,request);
assert.equal(preview.route,'resolver');
assert.ok(preview.route==='resolver' && preview.result.allowed);
assert.equal(initial.state[0].actionsRemaining,3);
const done=executeBasicAction(initial,request,0);
assert.equal(done.revision,1);
assert.equal(done.state[0].actionsRemaining,2);
assert.equal(done.state[0].quickenedAction,true);
assert.equal(done.state[0].quickTemperAvailable,false);
assert.equal(done.state[0].reactionAvailable,true);
assert.equal(done.receipts.length,1);
assert.ok(done.receipts[0].changes.some(c=>c.type==='shield.raise'));
assert.deepEqual(done.state[0].conditions,[{name:'Shield Raised',durationRounds:1,expiresOnId:'hero',expiresAt:'start',value:undefined}]);
assert.equal(executeBasicAction(done,request,0),done);
assert.equal(executeBasicAction(done,shieldRequest('duplicate','hero'),1),done);
const unrelated=tickConditionDurations(done.state,['enemy'],'start');
assert.equal(unrelated.combatants[0].conditions.length,1);
const expired=updateLegacyCombatants(done,s=>tickConditionDurations(s,['hero'],'start').combatants);
assert.equal(expired.state[0].conditions.length,0);
assert.equal(expired.revision,2);
assert.equal(executeBasicAction(expired,shieldRequest('stale','hero'),1),expired);
const roundtrip=JSON.parse(JSON.stringify(expired));
assert.equal(executeBasicAction(roundtrip,request,0),roundtrip);
for (const patch of [
  {actionsRemaining:0}, {shieldHeld:false}, {shield:undefined},
  {shield:{...base.shield!,currentHp:10}}, {conditions:[{name:'Unconscious'}]},
]) {
  const state=initialCombatantSnapshot([{...base,...patch} as Combatant]);
  const p=previewBasicAction(state,request);
  assert.ok(p.route==='resolver'&&!p.result.allowed);
  assert.equal(executeBasicAction(state,request,0),state);
}
const tandem=initialCombatantSnapshot([{...base,actionsRemaining:0,tandemBonusAction:true}]);
const tandemDone=executeBasicAction(tandem,request,0);
assert.equal(tandemDone.revision,1);
assert.equal(tandemDone.state[0].tandemBonusAction,false);
assert.equal(tandemDone.state[0].quickenedAction,true);
const enemy=initialCombatantSnapshot([{...base,side:'enemy'}]);
assert.equal(executeBasicAction(enemy,request,0).state[0].actionsRemaining,2);
const eidolon=initialCombatantSnapshot([{...base,actionsRemaining:0,companionKind:'eidolon',masterCombatantId:'master'}, {...base,id:'master'}]);
const shared=executeBasicAction(eidolon,request,0);
assert.equal(shared.state[1].actionsRemaining,2);
assert.equal(shared.state[0].conditions.length,1);
assert.equal(shared.state[1].conditions.length,0);
// Live legacy callers must use canonical trait and numerical semantics.
assert.equal(computeMAP(1,['Agile']),-4);
assert.equal(computeMAP(1,['not-agile']),-5);
assert.equal(computeMAP(2,['agile'],true),-4);
assert.equal(computeMAP(2,[],true),-6);
assert.equal(evaluateDegreeOfSuccess(20,5,15),'failure');
assert.equal(evaluateDegreeOfSuccess(1,25,15),'success');
console.log('Production basic-action pilot checks passed.');
