import assert from 'node:assert/strict';
import type {Combatant,CombatObjective} from '../src/types/pf2e';
import {applyObjectiveAttempt,objectiveAttemptIssue,rollObjective} from '../src/lib/combatObjectives';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {reconcileCombatMutation} from '../src/lib/rules/integration/combatMutationReconciliation';
import {resolveSpellSave,spellAttackAC} from '../src/lib/rules/integration/spellChecks';
import {isFlankedBy} from '../src/lib/combatEngine';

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
// A studied enemy: weak to spells of two traditions, and no friend of the enemies beside it.
const book={rank:9,isCantrip:false,isFocus:false,traits:[],publishedSpellSourceId:'spells:test'};
const caster=(tradition:string)=>({...hero,id:tradition,level:20,skills:{arcana:30,nature:20},spellcasters:[{name:'Spells',tradition,spells:[{id:'s',name:'Test',...book,tradition}]}]} as unknown as Combatant);
const rival=(id:string,x:number)=>({...foe,id,x,y:0,sourceEnemyId:id,level:20,ac:40,maxHp:400,currentHp:200,tempHp:0,traits:[],weapons:[{id:'jaws',name:'Jaws',isRanged:false,traits:[]}],saves:{fortitude:30,reflex:30,will:30},skills:{},resistances:[],
 weaknesses:[{type:'arcane spells',value:20},{type:'primal spells',value:20}],rivalry:{healing:100}} as unknown as Combatant);
const mage=caster('arcane'),priest=caster('divine'),worm=rival('worm',1),ants=rival('ants',-1);
const hurt=(by:Combatant,spell=true)=>applyCombatDamage([by,worm],{targetId:'worm',rawDamage:30,damageType:'mental',extra:{spell,...(spell?{spellSourceId:'spells:test'}:{}),attackerId:by.id,packets:[{amount:20,type:'mental'},{amount:10,type:'mental'}]}},by.id,()=>1);
assert.equal(hurt(mage).damage,50);assert.equal(hurt(priest).damage,30);assert.equal(hurt(mage,false).damage,30);
assert.deepEqual(hurt(mage).state[1].intel?.knownWeaknesses,[{type:'arcane spells',value:20,exact:true}]);
const study:CombatObjective={id:'study',title:'Study',description:'',kind:'interact_check',skills:['arcana','nature'],dc:40,requiredSuccesses:2,targetEnemyId:'worm',oncePerRoundGroup:'study',tacticalReward:'expose_spell_weakness',completionText:''};
const learned=applyObjectiveAttempt([mage,worm,ants],study,'arcane',false,1,1);
assert.deepEqual(learned[1].intel?.knownWeaknesses.map(w=>w.type),['arcane spells','primal spells']);
assert.deepEqual(learned[1].conditions,[]);
assert.equal(objectiveAttemptIssue({...study,id:'other',targetEnemyId:'ants'},learned[0],learned,1,[]),'Already attempted this round');
assert.equal(objectiveAttemptIssue(study,learned[0],learned,2,[]),undefined);
assert.equal(objectiveAttemptIssue(study,mage,[mage,{...worm,defeated:true}],1,[]),'Nothing left to study');
const [,exposed]=applyObjectiveAttempt(learned,study,'arcane',true,2,1);
const saveOf=(by:Combatant,t:Combatant,save:'reflex'|'will')=>resolveSpellSave(by,t,book as never,save,10,40).rollTotal;
const acOf=(by:Combatant,t:Combatant)=>spellAttackAC(t,by,[by,t],new Map(),book as never).ac;
for(const save of ['reflex','will'] as const){assert.equal(saveOf(mage,exposed,save)-saveOf(mage,worm,save),-2);assert.equal(saveOf(priest,exposed,save),saveOf(priest,worm,save));}
assert.equal(acOf(mage,exposed)-acOf(mage,worm),-2);assert.equal(acOf(priest,exposed),acOf(priest,worm));
assert.equal(isFlankedBy(mage,worm,[mage,worm,ants]),false);
assert.equal(isFlankedBy(mage,{...worm,rivalry:undefined},[mage,{...worm,rivalry:undefined},ants]),true);
// When one rival falls the other regains Hit Points, once however often the state is reconciled.
const start=[mage,worm,ants],fallen=reconcileCombatMutation(start,start.map(c=>c.id==='worm'?{...c,currentHp:0,defeated:true}:c));
assert.equal(fallen[2].currentHp,300);assert.equal(reconcileCombatMutation(start,fallen)[2].currentHp,300);
console.log('Combat secondary objectives: gates, best-skill check, progress and reward passed.');
