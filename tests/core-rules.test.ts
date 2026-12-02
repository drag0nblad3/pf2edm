import assert from 'node:assert/strict';
import { calculateFallingDamage, evaluateDegreeOfSuccess, computeMAP } from '../src/lib/pf2eRules';
import { crossesOppositeSquareSides, getEffectiveAC, getAreaCoverBonus, isFlankedBy, addOrUpdateCondition, reduceConditionValue, getConditionValue, tickConditionDurations, regainTurnActions, canReact, removePersistentDamageType, restoreTurnEconomy, criticalDamageMultiplier, isPhysicalDamageType, resolveDyingRecovery } from '../src/lib/combatEngine';
import { newRestClock, takeShortRest, logTreatWounds, treatWoundsCooldown, advanceMinutes, takeDailyRest } from '../src/lib/restTracking';
import type { Combatant } from '../src/types/pf2e';

assert.equal(calculateFallingDamage(5, false), 0);
assert.equal(calculateFallingDamage(10, false), 5);
assert.equal(calculateFallingDamage(2000, false), 750);
assert.equal(calculateFallingDamage(15, true, 2), 0);
assert.equal(evaluateDegreeOfSuccess(20, 18, 30), 'failure');
assert.equal(evaluateDegreeOfSuccess(1, 30, 20), 'success');
assert.equal(computeMAP(2, ['agile']), -8);
assert.equal(computeMAP(2), -10);

assert.equal(crossesOppositeSquareSides(-1, 0, 1, 0, 0, 0), true);
assert.equal(crossesOppositeSquareSides(-1, -1, 1, 1, 0, 0), true);
assert.equal(crossesOppositeSquareSides(-2, -1, 3, 1, 0, 0), true);
assert.equal(crossesOppositeSquareSides(-3, -1, 1, 3, 0, 0), false);
assert.equal(crossesOppositeSquareSides(-2, -1, 2, 0, 0, 0), false);
assert.equal(crossesOppositeSquareSides(-1, 0, 0, 1, 0, 0), false);

const actor = (id: string, side: 'pc' | 'enemy', x: number, y: number) => ({
  id, side, x, y, zFt: 0, ac: 16, conditions: [], weapons: [{ isRanged: false, reachFt: 5 }]
}) as unknown as Combatant;
const a = actor('a','pc',-1,0), b = actor('b','pc',1,0), t = actor('t','enemy',0,0);
const all = [a,b,t];
assert.equal(isFlankedBy(t,a,all), true);
assert.equal(isFlankedBy(t,{...a,conditions:[{name:'Restrained'}]},all), false);
assert.equal(getEffectiveAC(t,a,all,new Map(),{ranged:true}).isOffGuard,false);
const prone = {...t, conditions:[{name:'Prone'},{name:'Taking Cover'}]} as Combatant;
assert.equal(getEffectiveAC(prone,a,[a,prone],new Map(),{ranged:false}).coverBonus,0);
assert.equal(getEffectiveAC(prone,a,[a,prone],new Map(),{ranged:true}).coverBonus,4);
assert.equal(getAreaCoverBonus(prone,-1,0,new Map()),0);

let clock = logTreatWounds(takeShortRest(newRestClock(),'Treatment'),'patient','Done');
assert.equal(clock.totalMinutes,10);
assert.equal(treatWoundsCooldown(clock,'patient'),50);
clock = advanceMinutes(clock,50);
assert.equal(treatWoundsCooldown(clock,'patient'),0);
assert.equal(takeDailyRest(clock,'Rest').totalMinutes,600);
console.log('Core rules regression checks passed');

// Condition transitions, overlapping durations, actions and reactions.
assert.deepEqual(reduceConditionValue([{name:'Frightened',value:3}], 'Frightened', 1), [{name:'Frightened',value:2}]);
assert.deepEqual(reduceConditionValue([{name:'Dying',value:2}], 'Dying', 1), [{name:'Dying',value:1}]);
assert.deepEqual(reduceConditionValue([{name:'Frightened',value:1}], 'Frightened', 1), []);
let conditions = addOrUpdateCondition([{name:'Slowed',value:1,durationRounds:6}], {name:'Slowed',value:2,durationRounds:1});
let conditioned = {...a,conditions};
assert.equal(getConditionValue(conditioned,'Slowed'),2);
conditioned = tickConditionDurations([conditioned], [a.id], 'end').combatants[0];
assert.equal(getConditionValue(conditioned,'Slowed'),1);
conditions = addOrUpdateCondition([{name:'Clumsy',value:1,durationRounds:4}], {name:'Clumsy',value:1,durationRounds:1});
assert.equal(conditions[0].durationRounds,4);
assert.deepEqual(regainTurnActions(2,1),{actions:1,stunSpent:1});
assert.deepEqual(regainTurnActions(1,4),{actions:0,stunSpent:3});
assert.deepEqual(regainTurnActions(0,0,true),{actions:4,stunSpent:0});
assert.deepEqual(regainTurnActions(0,0,false,true),{actions:0,stunSpent:0});
assert.equal(canReact({...a,reactionAvailable:true,conditions:[{name:'Stunned',value:1}]}),false);
assert.equal(canReact({...a,reactionAvailable:true,conditions:[{name:'Confused'}]}),false);
assert.equal(canReact({...a,reactionAvailable:true,masterCombatantId:'master'}),false);
assert.equal(canReact({...a,reactionAvailable:true}),true);
assert.deepEqual(removePersistentDamageType([{name:'Persistent Damage',damageType:'Fire',damageFormula:'1d6'},{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d4'}], 'fire'), [{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d4'}]);

assert.equal(restoreTurnEconomy({...a,conditions:[{name:'Slowed',value:1}]}).actionsRemaining,2);
const stun4 = restoreTurnEconomy({...a,conditions:[{name:'Stunned',value:4}]});
assert.equal(stun4.actionsRemaining,0);
assert.equal(getConditionValue(stun4,'Stunned'),1);
const stun1 = restoreTurnEconomy(stun4);
assert.equal(stun1.actionsRemaining,2);
assert.equal(getConditionValue(stun1,'Stunned'),0);
assert.equal(criticalDamageMultiplier({immunities:['critical hits']},true),1);
assert.equal(criticalDamageMultiplier({immunities:['precision']},true),2);
assert.equal(criticalDamageMultiplier({},false),1);
assert.equal(isPhysicalDamageType('bleed'),true);
assert.equal(isPhysicalDamageType('fire'),false);

const dying = {...a, currentHp:0, conditions:[{name:'Dying',value:3},{name:'Unconscious'},{name:'Wounded',value:1}]} as Combatant;
const improving = resolveDyingRecovery(dying,'success');
assert.equal(getConditionValue(improving,'Dying'),2);
const stable = resolveDyingRecovery(improving,'criticalSuccess');
assert.equal(getConditionValue(stable,'Dying'),0);
assert.equal(getConditionValue(stable,'Wounded'),2);
assert.equal(getConditionValue(stable,'Unconscious'),1);
assert.equal(stable.currentHp,0);
assert.equal(resolveDyingRecovery(dying,'failure').defeated,true);
const doomed = {...dying, conditions:[{name:'Dying',value:2},{name:'Doomed',value:1}]} as Combatant;
assert.equal(resolveDyingRecovery(doomed,'failure').defeated,true);

assert.equal(getConditionValue({...a,conditions:[{name:'Aided',value:-1}]},'Aided'),-1);
