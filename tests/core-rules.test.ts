import assert from 'node:assert/strict';
import { calculateFallingDamage, evaluateDegreeOfSuccess, computeMAP } from '../src/lib/pf2eRules';
import { crossesOppositeSquareSides, getEffectiveAC, getAreaCoverBonus, isFlankedBy } from '../src/lib/combatEngine';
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
