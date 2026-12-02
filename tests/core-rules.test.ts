import assert from 'node:assert/strict';
import { calculateFallingDamage, evaluateDegreeOfSuccess, computeMAP } from '../src/lib/pf2eRules';
import { crossesOppositeSquareSides, getEffectiveAC, getAreaCoverBonus, isFlankedBy, addOrUpdateCondition, reduceConditionValue, getConditionValue, tickConditionDurations, regainTurnActions, canReact, removePersistentDamageType, restoreTurnEconomy, criticalDamageMultiplier, isPhysicalDamageType, resolveDyingRecovery, computeReachableCells, canUseMovementMode, setObserverDetection, getEffectiveAttackBonus } from '../src/lib/combatEngine';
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

// Movement requirements and route continuity.
const mover = {...a,x:0,y:0,speedFt:25};
const arena = {gridWidth:6,gridHeight:6} as import('../src/types/pf2e').CombatEncounterData;
const proneMover = {...mover,conditions:[{name:'Prone'}]} as Combatant;
assert.equal(canUseMovementMode(proneMover,'stride'),false);
assert.equal(canUseMovementMode(proneMover,'crawl'),true);
assert.equal(canUseMovementMode(mover,'fly'),false);
assert.equal(canUseMovementMode({...mover,speedFt:5},'step'),false);
assert.equal(computeReachableCells(proneMover,arena,new Map(),[proneMover],'crawl').get('1,0')?.cost,5);
assert.equal(computeReachableCells(mover,arena,new Map(),[mover],'stride').get('2,2')?.cost,15);
const wall = {x:1,y:0,terrain:'wall'} as import('../src/types/pf2e').GridTile;
assert.equal(computeReachableCells(mover,arena,new Map([['1,0',wall]]),[mover],'step').has('1,1'),false);
const foe1 = {...t,id:'e1',x:1,y:0}, foe2 = {...t,id:'e2',x:2,y:0};
const corridor = {...arena,gridHeight:1};
assert.equal(computeReachableCells(mover,corridor,new Map(),[mover,foe1,foe2],'tumble').has('3,0'),false);
assert.equal(computeReachableCells(mover,corridor,new Map(),[mover,foe1],'tumble').get('2,0')?.passedEnemyId,'e1');
const cliff = new Map([['0,0',{x:0,y:0,elevationFt:10,terrain:'normal'} as unknown as import('../src/types/pf2e').GridTile]]);
assert.equal(computeReachableCells(mover,corridor,cliff,[mover],'stride').get('2,0')?.dropFt,10);

// Detection is observer-specific, and same-type circumstance bonuses/penalties do not stack.
const hidden = setObserverDetection([{name:'Undetected'}], 'observer1', ['observer1','observer2'], 'hidden');
assert.deepEqual(hidden,[{name:'Undetected',vsId:'observer2'},{name:'Hidden',vsId:'observer1'}]);
assert.deepEqual(setObserverDetection(hidden,'observer1',['observer1','observer2'],'observed'),[{name:'Undetected',vsId:'observer2'}]);
const blinded = {...t,conditions:[{name:'Blinded'}]} as Combatant;
assert.equal(getEffectiveAC(blinded,a,[a,blinded],new Map(),{ranged:true}).isOffGuard,true);
const shielded = {...t,shield:{currentHp:20,maxHp:20,acBonus:2},conditions:[{name:'Shield Raised'}]} as Combatant;
assert.equal(getEffectiveAC(shielded,a,[a,shielded],new Map(),{circumstanceBonus:2}).ac,18);
const weapon = {attackBonus:8,traits:[],isRanged:false} as import('../src/types/pf2e').WeaponAttack;
const aided = {...a,attacksThisTurn:0,conditions:[{name:'Prone'},{name:'Aided',value:2}]} as Combatant;
assert.equal(getEffectiveAttackBonus(aided,weapon,t,0,{circumstanceModifiers:[1,-2]}).bonus,8);
assert.equal(getEffectiveAttackBonus(aided,weapon,t,0,{circumstanceModifiers:[1,-2],ignoreCircumstancePenalties:true}).bonus,10);

// Baseline class features: target-bound benefits, precision hit counts, and Intelligence substitution.
import { huntPreyRangePenalty, rangerPrecisionDice, outwitBonus, usesAttackStratagem, strategicStrikeModifier } from '../src/lib/combatEngine';
const ranger = {...a, level:1,rangerEdge:'precision' as const,huntedPreyId:t.id};
assert.equal(huntPreyRangePenalty(ranger,t.id,60,30),0);
assert.equal(huntPreyRangePenalty(ranger,t.id,61,30),-4);
assert.equal(huntPreyRangePenalty(ranger,'other',60,30),-2);
assert.equal(rangerPrecisionDice(ranger,t.id,0),1);
assert.equal(rangerPrecisionDice(ranger,t.id,1),0);
assert.equal(rangerPrecisionDice(ranger,'other',0),0);
assert.equal(outwitBonus({...ranger,rangerEdge:'outwit'},t.id,'ac'),1);
assert.equal(outwitBonus({...ranger,rangerEdge:'outwit'},t.id,'skill'),2);
assert.equal(usesAttackStratagem({devisedRoll:1,devisedTargetId:t.id},t.id),true);
assert.equal(usesAttackStratagem({devisedRoll:20,devisedTargetId:t.id},'other'),false);
const investigator = {...a,className:'Investigator',intMod:4,strMod:1,dexMod:2,level:5};
assert.deepEqual(strategicStrikeModifier(investigator,{...weapon,traits:['finesse']}),{attackDelta:2,precisionDice:2});
assert.deepEqual(strategicStrikeModifier(investigator,{...weapon,traits:[]}),{attackDelta:0,precisionDice:0});

import { innateCombatActions } from '../src/lib/combatEngine';
assert.equal(innateCombatActions({className:'Ranger',feats:[]})[0].combatActionKey,'hunt_prey');
assert.equal(innateCombatActions({className:'Monk',feats:[]})[0].category,'Feature');
assert.equal(innateCombatActions({className:'Wizard',feats:[]}).length,0);
const original = {id:'original',name:'Rage',category:'Feature' as const,level:1,summary:'Rage'};
assert.equal(innateCombatActions({className:'Barbarian',feats:[original]})[0].id,'original');
assert.equal(innateCombatActions({className:'Barbarian',feats:[original]}).length,1);

import { swashbucklerBravado, gainPanache, preciseStrike, swashbucklerSpeedBonus, enterRage, endRage, rageDamage, chooseVulnerability, vulnerabilityFor } from '../src/lib/combatEngine';
const swash = {...a,className:'Swashbuckler',subclass:'Gymnast',level:3,conditions:[]};
assert.equal(swashbucklerBravado(swash,'trip'),true);
assert.equal(swashbucklerBravado(swash,'feint'),false);
assert.equal(gainPanache(swash,'failure').conditions.find(c=>c.name==='Panache')?.durationRounds,2);
assert.equal(gainPanache(swash,'criticalFailure').conditions.length,0);
const panache = gainPanache(swash,'success');
assert.equal(swashbucklerSpeedBonus(panache),10);
assert.equal(swashbucklerSpeedBonus(swash),5);
assert.equal(preciseStrike({...swash,level:5},{...weapon,traits:['finesse']}),3);
assert.equal(preciseStrike(swash,{...weapon,isRanged:true,traits:['finesse']}),0);
const barb = {...a,className:'Barbarian',subclass:'Fury Instinct',level:1,conMod:3,tempHp:0,conditions:[]};
const raging = enterRage(barb,1);
assert.equal(raging.tempHp,4);
assert.equal(rageDamage(raging,false),3);
assert.equal(rageDamage(raging,true),1);
const ended = endRage(raging,2);
assert.equal(ended.tempHp,0);
assert.equal(enterRage(ended,3).tempHp,0);
assert.equal(endRage(enterRage({...barb,tempHp:9},1),2).tempHp,9);
const thaum = {...a,className:'Thaumaturge',level:4};
const weakTarget = {...t,sourceEnemyId:'wolf',weaknesses:[{type:'silver',value:6}]};
const mortal = chooseVulnerability(thaum,weakTarget,'success');
assert.equal(mortal?.mode,'mortal');
assert.equal(chooseVulnerability(thaum,weakTarget,'failure')?.amount,4);
assert.equal(chooseVulnerability(thaum,weakTarget,'criticalFailure'),undefined);
assert.equal(vulnerabilityFor({...thaum,vulnerability:mortal},{...weakTarget,id:'another'} )?.value,6);
assert.equal(vulnerabilityFor({...thaum,vulnerability:mortal},{...weakTarget,id:'another',sourceEnemyId:'other'}),undefined);

import { rageAllowsAction } from '../src/lib/combatEngine';
assert.equal(rageAllowsAction(raging,['concentrate'],'Recall Knowledge'),false);
assert.equal(rageAllowsAction(raging,['concentrate'],'Seek'),true);
assert.equal(rageAllowsAction(raging,['concentrate','rage'],'Demoralize'),true);
assert.equal(rageAllowsAction(ended,['concentrate'],'Cast a Spell'),true);
