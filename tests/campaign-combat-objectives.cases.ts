import assert from 'node:assert/strict';
import type {Combatant,CombatObjective} from '../src/types/pf2e';
import {applyObjectiveAttempt,objectiveAttemptIssue,rollObjective} from '../src/lib/combatObjectives';

// Secondary objectives: one shared gate, check and reward for board and sim.
const hero={id:'pc',side:'pc',x:0,y:0,zFt:0,size:'Medium',actionsRemaining:3,defeated:false,conditions:[],skills:{thievery:7,athletics:2},currentHp:20,maxHp:20} as unknown as Combatant;
const foe={id:'en',side:'enemy',x:5,y:5,zFt:0,size:'Medium',defeated:false,conditions:[],currentHp:10,maxHp:40,resistances:[{type:'fire',value:5}]} as unknown as Combatant;
const lever:CombatObjective={id:'lever',title:'Lever',description:'',kind:'interact_check',x:1,y:0,skills:['thievery','athletics'],dc:15,actions:2,requiredSuccesses:2,tacticalReward:'strip_enemy_resistance',completionText:''} as CombatObjective;
assert.equal(objectiveAttemptIssue(lever,hero,[hero,foe],1,[]),undefined);
assert.equal(objectiveAttemptIssue(lever,{...hero,x:9} as Combatant,[hero,foe],1,[]),'Out of range');
assert.equal(objectiveAttemptIssue(lever,{...hero,actionsRemaining:1} as Combatant,[hero,foe],1,[]),'Not enough actions');
assert.equal(objectiveAttemptIssue({...lever,maxRound:2},hero,[hero,foe],3,[]),'Expired');
const first=rollObjective(lever,hero,0,10);
assert.equal(first.skill,'thievery');assert.equal(first.degree,'success');assert.equal(first.complete,false);
const crit=rollObjective(lever,hero,0,20);
assert.equal(crit.gain,2);assert.equal(crit.complete,true);
const after=applyObjectiveAttempt([hero,foe],lever,'pc',true);
assert.equal(after[0].actionsRemaining,1);assert.deepEqual(after[1].resistances,[]);
const morale:CombatObjective={id:'m',title:'Surrender',description:'',kind:'morale_surrender',unlockWhenEnemyHpPctBelow:20,completionText:''} as CombatObjective;
assert.equal(objectiveAttemptIssue(morale,hero,[hero,foe],1,[]),'Enemies not yet broken');
assert.equal(objectiveAttemptIssue(morale,hero,[hero,{...foe,currentHp:4} as Combatant],1,[]),undefined);
console.log('Combat secondary objectives: gates, best-skill check, progress and reward passed.');
