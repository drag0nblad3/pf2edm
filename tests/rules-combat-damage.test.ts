import assert from 'node:assert/strict';
import type { Combatant, ConditionInstance } from '../src/types/pf2e';
import { addOrUpdateCondition } from '../src/lib/combatEngine';
import { planPersistentDamageTicks, removePersistentDamageType, strongestPersistentConditions } from '../src/lib/rules/integration/persistentDamage';
import { nominalDamageMean, doubledDamageFormula } from '../src/lib/rules/resolution/damageFormula';
import { rollFormula } from '../src/lib/pf2eRules';
import { applyCombatDamage } from '../src/lib/rules/integration/combatDamage';
const base={id:'hero',name:'Hero',side:'pc',currentHp:12,maxHp:12,tempHp:3,actionsRemaining:3,reactionAvailable:true,conditions:[],initiative:15,defeated:false} as unknown as Combatant;
const owner={...base,id:'owner',name:'Owner',initiative:20};
const noRoll=()=>{throw Error('Unexpected roll');};
const input={targetId:'hero',rawDamage:5,damageType:'slashing'};
const initial=[owner,base];
const ordinary=applyCombatDamage(initial,input,'owner',noRoll);
assert.equal(ordinary.damage,5);
assert.equal(ordinary.hpDamage,2);
assert.equal(ordinary.state[1].tempHp,0);
assert.equal(ordinary.state[1].currentHp,10);
assert.equal(initial[1].currentHp,12);
assert.equal(initial[1].tempHp,3);
const crit=applyCombatDamage(initial,{...input,rawDamage:20,isCrit:true},'owner',noRoll);
assert.equal(crit.state[0].id,'hero');
assert.equal(crit.state[0].conditions.find(c=>c.name==='Dying')?.value,2);
assert.ok(crit.state[0].conditions.some(c=>c.name==='Unconscious'));
assert.equal(crit.state[0].actionsRemaining,0);
assert.equal(crit.initiativeShift?.ownerIndex,1);
assert.equal(crit.initiativeShift?.actorId,'hero');
const linked=[base,{...base,id:'eidolon',companionKind:'eidolon' as const,masterCombatantId:'hero'}];
const hit=applyCombatDamage(linked,input,'hero',noRoll);
assert.equal(hit.state[0].currentHp,10);
assert.equal(hit.state[1].currentHp,10);
const confused=[{...base,conditions:[{name:'Confused' as const}]}];
let rolls=0;
const recovered=applyCombatDamage(confused,{...input,extra:{strike:true}},'hero',sides=>{assert.equal(sides,20);rolls++;return 11});
assert.equal(rolls,1);
assert.equal(recovered.state[0].conditions.length,0);
const resistant=[{...base,resistances:[{type:'slashing',value:2}]}];
assert.equal(applyCombatDamage(resistant,input,'hero',noRoll).damage,3);
const immune=[{...base,immunities:['slashing']}];
assert.equal(applyCombatDamage(immune,input,'hero',noRoll).damage,0);
assert.equal(applyCombatDamage(initial,{...input,targetId:'missing'},'owner',noRoll).state,initial);
// Persistent damage shares the same additive grammar as direct damage.
assert.equal(nominalDamageMean('1d6 + 1d4 + 2'),8);
assert.equal(nominalDamageMean('d6+2'),5.5);
assert.equal(nominalDamageMean('1d6 junk'),undefined);
assert.equal(doubledDamageFormula('1d6+1d4+2'),'2d6+2d4+4');
assert.equal(doubledDamageFormula('1'),'2');
assert.equal(doubledDamageFormula('1d6-1'),'2d6-2');
assert.equal(doubledDamageFormula('51d6'),undefined);
assert.equal(rollFormula('1d6+1d4+2',s=>s).total,12);
const p=(type:string,formula:string,vsId?:string):ConditionInstance=>({name:'Persistent Damage',damageType:type,damageFormula:formula,vsId});
const first=[p('fire','1d8','a'),p('bleed','1d4')];
const stronger=addOrUpdateCondition(first,p('Fire','1d4+1d6','b'));
assert.equal(stronger.filter(c=>c.name==='Persistent Damage').length,2);
assert.equal(strongestPersistentConditions(stronger).find(c=>c.damageType==='fire')?.damageFormula,'1d4+1d6');
assert.equal(strongestPersistentConditions(addOrUpdateCondition(stronger,p('fire','1d4'))).find(c=>c.damageType==='fire')?.damageFormula,'1d4+1d6');
assert.equal(addOrUpdateCondition(stronger,p('fire','malformed')).length,2);
assert.deepEqual(strongestPersistentConditions([p('positive','1d4'),p('vitality','2d4')]).map(c=>c.damageFormula),['2d4']);
assert.equal(removePersistentDamageType([p('negative','1d4'),p('void','2d4'),p('bleed','1d6')],'void').length,1);
const duplicate=[p('fire','1d4'),p('Fire','1d6'),p('bleed','1d4')];
const rollsForTick=[5,15,3,14];let i=0;
const ticks=planPersistentDamageTicks(duplicate,sides=>{const n=rollsForTick[i++];assert.ok(n<=sides);return n;});
assert.equal(i,4);
assert.deepEqual(ticks.map(t=>[t.type,t.rawDamage,t.recovery.success]),[['fire',5,true],['bleed',3,false]]);
assert.deepEqual(removePersistentDamageType(duplicate,ticks[0].type).map(c=>c.damageType),['bleed']);
const pdInput={...input,rawDamage:0,extra:{persistent:[{formula:'1d4',type:'Fire'},{formula:'1d6',type:'negative'},{formula:'1d4',type:'slashing'}]}};
const pdImmune=[{...base,immunities:['fire','physical'],voidHealing:true}];
assert.equal(applyCombatDamage(pdImmune,pdInput,'hero',noRoll).state[0].conditions.length,0);
const pdApplied=applyCombatDamage([base],pdInput,'hero',noRoll).state[0];
assert.deepEqual(pdApplied.conditions.map(c=>c.damageType),['fire','void','slashing']);
// Typed damage-trigger evidence uses the settled packet, not the roll or
// the HP loss. In particular, temporary HP still counts as taking damage.
const typedTarget={...base,tempHp:10};
const bleedHit=applyCombatDamage([typedTarget],{targetId:base.id,rawDamage:2,damageType:'bleed'},'owner',noRoll);
assert.deepEqual(bleedHit.settledDamageTypes,['bleed']);
assert.equal(bleedHit.hpDamage,0);
assert.deepEqual(applyCombatDamage([{...typedTarget,immunities:['bleed']}],{targetId:base.id,rawDamage:2,damageType:'bleed'},'owner',noRoll).settledDamageTypes,[]);
assert.deepEqual(applyCombatDamage([{...typedTarget,resistances:[{type:'bleed',value:2}]}],{targetId:base.id,rawDamage:2,damageType:'bleed'},'owner',noRoll).settledDamageTypes,[]);
const mixedDamage={targetId:base.id,rawDamage:6,damageType:'fire',extra:{spell:true,packets:[{type:'bleed',amount:2},{type:'fire',amount:4}]}};
const mixedHit=applyCombatDamage([typedTarget],mixedDamage,'owner',noRoll);
assert.deepEqual([...(mixedHit.settledDamageTypes??[])].sort(),['bleed','fire']);
const blockedMixed=applyCombatDamage([typedTarget],{...mixedDamage,extra:{...mixedDamage.extra,magicShieldHardness:3}},'owner',noRoll);
assert.deepEqual(blockedMixed.settledDamageTypes,['fire']);
const blockedAll=applyCombatDamage([typedTarget],{...mixedDamage,extra:{...mixedDamage.extra,magicShieldHardness:6}},'owner',noRoll);
assert.deepEqual(blockedAll.settledDamageTypes,[]);
const physicalMixed={targetId:base.id,rawDamage:6,damageType:'slashing',extra:{packets:[{type:'slashing',amount:4},{type:'bleed',amount:2}],blockHardness:4}};
assert.deepEqual(applyCombatDamage([typedTarget],physicalMixed,'owner',noRoll).settledDamageTypes,['bleed']);
const zeroTick=applyCombatDamage([typedTarget],{targetId:base.id,rawDamage:0,damageType:'bleed',extra:{persistent:[{type:'bleed',formula:'1d4'}]}},'owner',noRoll);
assert.deepEqual(zeroTick.settledDamageTypes,[]);
assert.ok(zeroTick.state[0].conditions.some(c=>c.name==='Persistent Damage'));
console.log('Shared combat damage transition and persistence checks passed.');

import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {healHp,type Vitality} from '../src/lib/rules/effects/vitality';
const projectedVitality:Vitality={hp:0,maxHp:12,temporaryHp:3,dying:2,wounded:1,doomed:0,drained:0,dead:false};
let actualRestored=-1;
const amplified=healHp(projectedVitality,5,false,restored=>{actualRestored=restored;return 1;});
assert.equal(actualRestored,5);
assert.equal(amplified.hp,6);
assert.equal(amplified.dying,0);
assert.equal(amplified.wounded,2);
assert.equal(amplified.temporaryHp,3);
const lockedAmplified=healHp({...projectedVitality,unrecoverableHp:8},99,false,restored=>{actualRestored=restored;return 3;});
assert.equal(actualRestored,4);
assert.equal(lockedAmplified.hp,4);
assert.equal(lockedAmplified.wounded,2);
assert.throws(()=>healHp(projectedVitality,1,false,()=>-1));
const healingBase={...base,level:2,currentHp:4,tempHp:3};
const ordinaryHealing=applyCombatHealing([healingBase],healingBase.id,5);
assert.equal(ordinaryHealing.restored,5);
assert.equal(ordinaryHealing.state[0].currentHp,9);
assert.equal(ordinaryHealing.state[0].tempHp,3);
assert.equal(healingBase.currentHp,4);
const drainedHealing=applyCombatHealing([{...healingBase,conditions:[{name:'Drained',value:1}]}],healingBase.id,99);
assert.equal(drainedHealing.state[0].currentHp,10);
const dyingTarget:Combatant={...healingBase,currentHp:0,actionsRemaining:0,conditions:[{name:'Dying',value:2},{name:'Wounded',value:1},{name:'Unconscious'},{name:'Prone'}]};
const dyingState=[dyingTarget];
const recoveredHealing=applyCombatHealing(dyingState,dyingTarget.id,3);
assert.equal(recoveredHealing.recoveredFromDying,true);
assert.equal(recoveredHealing.state[0].currentHp,3);
assert.equal(recoveredHealing.state[0].actionsRemaining,0);
assert.equal(recoveredHealing.state[0].conditions.find(c=>c.name==='Wounded')?.value,2);
assert.ok(!recoveredHealing.state[0].conditions.some(c=>c.name==='Dying'||c.name==='Unconscious'));
assert.ok(recoveredHealing.state[0].conditions.some(c=>c.name==='Prone'));
assert.equal(applyCombatHealing(dyingState,dyingTarget.id,0).state,dyingState);
const defeatedHealing=applyCombatHealing([{...dyingTarget,defeated:true}],dyingTarget.id,5);
assert.equal(defeatedHealing.state[0].currentHp,0);
assert.equal(defeatedHealing.recoveredFromDying,false);
const linkedHealing=applyCombatHealing([healingBase,{...healingBase,id:'heal-eidolon',masterCombatantId:healingBase.id,companionKind:'eidolon'}],'heal-eidolon',4);
assert.deepEqual(linkedHealing.state.map(c=>c.currentHp),[8,8]);
assert.throws(()=>applyCombatHealing(dyingState,dyingTarget.id,-1));
assert.equal(applyCombatHealing(dyingState,'missing',5).state,dyingState);
console.log('Shared combat healing: cap, Dying recovery, zero healing, dead targets, shared HP and immutability passed.');

// Cleric vitality feat modifiers are shared by all action-cost variants, and
// must not leak to a different spell, class, or unacquired future feat.
import { vitalSpellDice, basicDamage } from '../src/lib/spellEffects';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
const clericHands={...base,className:'Cleric',level:3,feats:[classifyImportedFeat('Healing Hands','Class',2)]};
for(const rank of [1,2,10]){
 assert.equal(vitalSpellDice(clericHands,'Heal',rank),rank+'d10');
 assert.equal(vitalSpellDice(clericHands,'Harm',rank),rank+'d8');
 assert.equal(vitalSpellDice(clericHands,'Lay on Hands',rank),rank+'d6');
 const harmful={...clericHands,feats:[classifyImportedFeat('Harming Hands','Class',2)]};
 assert.equal(vitalSpellDice(harmful,'Harm',rank),rank+'d10');
 assert.equal(vitalSpellDice(harmful,'Heal',rank),rank+'d8');
 assert.equal(basicDamage(rollFormula(vitalSpellDice(harmful,'Harm',rank),s=>s).total,'success'),rank*5);
}
assert.equal(vitalSpellDice({...clericHands,level:1},'Heal',1),'1d8');
assert.equal(vitalSpellDice({...clericHands,className:'Druid'},'Heal',1),'1d8');
assert.equal(vitalSpellDice({...clericHands,feats:[classifyImportedFeat('Healing Hands','General',1)]},'Heal',1),'1d8');
assert.equal(vitalSpellDice({...clericHands,feats:[]},'Heal',1),'1d8');
assert.equal(classifyImportedFeat('Harming Hands','Class',2).ruleStatus,'automated');

import {panicTheDeadConditions} from '../src/lib/spellEffects';
const panicCaster={...clericHands,feats:[classifyImportedFeat('Panic the Dead','Class',2)]};
const mindlessUndead={traits:['undead','mindless'],immunities:['mental']};
assert.deepEqual(panicTheDeadConditions(panicCaster,mindlessUndead,'Heal','failure'),[{name:'Frightened',value:1}]);
assert.deepEqual(panicTheDeadConditions(panicCaster,mindlessUndead,'Heal','criticalFailure'),[{name:'Frightened',value:1},{name:'Fleeing',durationRounds:1,expiresOnId:panicCaster.id,expiresAt:'start'}]);
for(const degree of ['success','criticalSuccess'] as const)assert.deepEqual(panicTheDeadConditions(panicCaster,mindlessUndead,'Heal',degree),[]);
assert.deepEqual(panicTheDeadConditions(panicCaster,{...mindlessUndead,immunities:['mental','fear']},'Heal','failure'),[]);
assert.deepEqual(panicTheDeadConditions(panicCaster,{traits:['undead'],immunities:['mental']},'Heal','failure'),[]);
assert.deepEqual(panicTheDeadConditions(panicCaster,{traits:[],immunities:[]},'Heal','failure'),[]);
assert.deepEqual(panicTheDeadConditions(panicCaster,mindlessUndead,'Harm','failure'),[]);
assert.deepEqual(panicTheDeadConditions({...panicCaster,level:1},mindlessUndead,'Heal','failure'),[]);
assert.deepEqual(panicTheDeadConditions({...panicCaster,feats:[]},mindlessUndead,'Heal','failure'),[]);

// Defeated sparse combatants in the generic damage adapter are not reviewed holders.
const sparseEnemy={...base,side:'enemy' as const,id:'sparse-enemy'};
assert.ok(applyCombatDamage([sparseEnemy],{targetId:sparseEnemy.id,rawDamage:100,damageType:'force'},'owner',noRoll).state[0].defeated);

const massiveTarget={...base,tempHp:0};
const massive=applyCombatDamage([massiveTarget],{...input,rawDamage:24},'hero',noRoll).state[0];
assert.equal(massive.defeated,true);assert.equal(massive.currentHp,0);
assert.equal(massive.conditions.some(c=>c.name==='Dying'),false);
const justBelow=applyCombatDamage([massiveTarget],{...input,rawDamage:23},'hero',noRoll).state[0];
assert.equal(justBelow.defeated,false);assert.ok(justBelow.conditions.some(c=>c.name==='Dying'));
const mitigatedMassive=applyCombatDamage([{...massiveTarget,resistances:[{type:'slashing',value:2}]}],{...input,rawDamage:24},'hero',noRoll).state[0];
assert.equal(mitigatedMassive.defeated,false);
assert.equal(applyCombatDamage(confused,input,'hero',noRoll).state[0].conditions.some(c=>c.name==='Confused'),true);
assert.equal(applyCombatDamage([{...confused[0],tempHp:10}],{...input,extra:{spell:true}},'hero',()=>11).state[0].conditions.some(c=>c.name==='Confused'),false);

import {grantCombatTemporaryHp,expireCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
const ownedPool=grantCombatTemporaryHp({...base,tempHp:0},8,'grant:a');
assert.equal(grantCombatTemporaryHp(ownedPool,4,'grant:b'),ownedPool);
const replacedPool=grantCombatTemporaryHp(ownedPool,10,'grant:b');
assert.equal(expireCombatTemporaryHp(replacedPool,'grant:a'),replacedPool);
const damagedPool=applyCombatDamage([replacedPool],input,'hero',noRoll).state[0];
assert.equal(damagedPool.tempHp,5);assert.equal(damagedPool.temporaryHpSource,'grant:b');
assert.equal(expireCombatTemporaryHp(damagedPool,'grant:b').tempHp,0);
assert.equal(applyCombatDamage([damagedPool],input,'hero',noRoll).state[0].temporaryHpSource,undefined);
const separatePool={...base,id:'eidolon',companionKind:'eidolon' as const,masterCombatantId:'hero',tempHp:9,temporaryHpSource:'grant:other'};
const separateHit=applyCombatDamage([replacedPool,separatePool],input,'hero',noRoll).state;
assert.equal(separateHit[1].tempHp,9);assert.equal(separateHit[1].temporaryHpSource,'grant:other');

import {reconcileCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
const boundCondition={name:'Familiar Restored Spirit' as const,sourceId:'a',durationRounds:1};
const boundPool=grantCombatTemporaryHp({...base,tempHp:0,conditions:[boundCondition]},6,'grant:condition',true,{name:boundCondition.name,sourceId:'a'});
assert.equal(reconcileCombatTemporaryHp(boundPool),boundPool);
assert.equal(reconcileCombatTemporaryHp({...boundPool,conditions:[{...boundCondition,sourceId:'b'}]}).tempHp,0);
const newerPool=grantCombatTemporaryHp(boundPool,7,'grant:newer');
assert.equal(reconcileCombatTemporaryHp({...newerPool,conditions:[]}).tempHp,7);
assert.equal(newerPool.temporaryHpExpiresWith,undefined);

import {planPersistentDamageBatch,settlePersistentRecovery} from '../src/lib/rules/integration/persistentDamage';
const multiPersistent=[p('fire','2'),p('bleed','3')];
const ticking={...base,currentHp:0,tempHp:0,conditions:[{name:'Dying' as const,value:1},{name:'Unconscious' as const},...multiPersistent]};
const batch=planPersistentDamageBatch(ticking.conditions,noRoll);
assert.deepEqual(batch.map(t=>[t.type,t.rawDamage]),[['fire',2],['bleed',3]]);
const recoveryRolls=[15,14];
const ticked=applyCombatDamage([ticking],{targetId:base.id,rawDamage:5,damageType:'fire',extra:{packets:batch.map(t=>({type:t.type,amount:t.rawDamage})),persistentRecovery:batch.map(t=>t.condition)}},base.id,sides=>{assert.equal(sides,20);return recoveryRolls.shift()!;});
assert.equal(ticked.state[0].conditions.find(c=>c.name==='Dying')?.value,2);
assert.deepEqual([...(ticked.settledDamageTypes??[])].sort(),['bleed','fire']);
assert.deepEqual(ticked.state[0].conditions.filter(c=>c.name==='Persistent Damage').map(c=>c.damageType),['bleed']);
assert.deepEqual(ticked.persistentRecovery?.map(r=>[r.type,r.recovery.success]),[['fire',true],['bleed',false]]);
assert.equal(recoveryRolls.length,0);
const replacement={...base,conditions:[{...multiPersistent[0],sourceId:'new',damageFormula:'4'}]};
assert.equal(settlePersistentRecovery(replacement,[multiPersistent[0]],noRoll).actor.conditions.length,1);

import {fallingDamage} from '../src/lib/rules/effects/movement';
assert.equal(fallingDamage(5),0);
assert.equal(fallingDamage(6),3);
assert.equal(fallingDamage(2000),750);
assert.equal(fallingDamage(30,25),0);
const falling={targetId:'hero',rawDamage:5,damageType:'bludgeoning',extra:{falling:true}};
assert.equal(applyCombatDamage([base],falling,'hero',noRoll).state[0].conditions.some(c=>c.name==='Prone'),true);
assert.equal(applyCombatDamage([{...base,resistances:[{type:'bludgeoning',value:5}]}],falling,'hero',noRoll).state[0].conditions.some(c=>c.name==='Prone'),false);
assert.equal(applyCombatDamage([{...base,tempHp:10}],falling,'hero',noRoll).state[0].conditions.some(c=>c.name==='Prone'),true);

import {reconcileReachBoundConditions} from '../src/lib/rules/combat/conditionState';
const reachGrant={name:'Clumsy' as const,value:1,sourceId:'missing-source',applicationId:'reach-a',endsOutsideSourceHandReach:true};
const reachPool=grantCombatTemporaryHp({...base,tempHp:0,conditions:[reachGrant,{...reachGrant,applicationId:'independent',endsOutsideSourceHandReach:false}]},6,'grant:reach-a',true,{name:reachGrant.name,sourceId:reachGrant.sourceId,applicationId:reachGrant.applicationId});
const reachExpired=reconcileReachBoundConditions([reachPool])[0];
assert.equal(reachExpired.tempHp,0);
assert.equal(reachExpired.temporaryHpSource,undefined);
assert.equal(reachExpired.conditions.length,1);
assert.equal(reachExpired.conditions[0].applicationId,'independent');
assert.equal(reconcileReachBoundConditions([grantCombatTemporaryHp(reachPool,9,'other-grant')])[0].tempHp,9);

// Both lethal and nonlethal first knockouts settle resources and initiative.
const nonlethalHit=applyCombatDamage(initial,{...input,rawDamage:15,extra:{nonlethal:true}},'owner',noRoll);
assert.equal(nonlethalHit.state[0].id,'hero');
assert.equal(nonlethalHit.initiativeShift?.actorId,'hero');
assert.equal(nonlethalHit.state[0].currentHp,0);
assert.equal(nonlethalHit.state[0].defeated,false);
assert.equal(nonlethalHit.state[0].reactionAvailable,false);
assert.equal(nonlethalHit.state[0].conditions.some(c=>c.name==='Dying'),false);
assert.ok(nonlethalHit.state[0].conditions.some(c=>c.name==='Unconscious'));
assert.equal(crit.state[0].reactionAvailable,false);
const healedKnockout=applyCombatHealing(nonlethalHit.state,'hero',1);
assert.equal(healedKnockout.state[0].currentHp,1);
assert.equal(healedKnockout.state[0].conditions.some(c=>c.name==='Wounded'),false);
const inactivePeer={...linked[1],currentHp:0,defeated:true};
const inactiveHit=applyCombatDamage([base,inactivePeer],input,'hero',noRoll);
assert.equal(inactiveHit.state[0].currentHp,10);
assert.equal(inactiveHit.state[1],inactivePeer);
const unevenHit=applyCombatDamage([base,{...linked[1],currentHp:8}],input,'hero',noRoll);
assert.deepEqual(unevenHit.state.map(c=>c.currentHp),[6,6]);

// Production damage transition: only the selected incoming packet bypasses resistance.
const localDefense={...base,currentHp:30,maxHp:30,tempHp:0,resistances:[{type:'fire',value:8}]};
const mixedFire=[{type:'fire',amount:3},{type:'fire',amount:10}];
const localHit=applyCombatDamage([localDefense],{targetId:base.id,rawDamage:13,damageType:'fire',extra:{packets:mixedFire,damageSource:{packetResistanceIgnores:[{packetIndex:1,ignores:[{sourceId:'scoped-fire',defenseType:'fire'}]}]}}},base.id,noRoll);
assert.equal(localHit.damage,10);
assert.equal(localHit.state[0].currentHp,20);
assert.equal(localDefense.currentHp,30);
const nextHit=applyCombatDamage(localHit.state,{targetId:base.id,rawDamage:13,damageType:'fire',extra:{packets:mixedFire}},base.id,noRoll);
assert.equal(nextHit.damage,5);
assert.equal(nextHit.state[0].currentHp,15);

import {grantCombatTemporaryHp as grantTimedHp,advanceCombatTemporaryHp,settleCombatTemporaryHp as consumeTimedHp} from '../src/lib/rules/integration/combatTemporaryHp';
const emptyPool={tempHp:0};
const endPool=grantTimedHp(emptyPool,5,'source:a',true,undefined,undefined,{kind:'turns',actorId:'a',boundary:'end',remaining:2});
assert.equal(advanceCombatTemporaryHp(endPool,new Set(['a']),'start').tempHp,5);
const partialPool=consumeTimedHp(endPool,2);
const firstEnd=advanceCombatTemporaryHp(partialPool,new Set(['a']),'end');
assert.equal(firstEnd.tempHp,2);
assert.equal(advanceCombatTemporaryHp(firstEnd,new Set(['a']),'end').tempHp,0);
const startPool=grantTimedHp(endPool,6,'source:b',true,undefined,'b');
assert.equal(advanceCombatTemporaryHp(startPool,new Set(['a']),'end').tempHp,6);
assert.equal(advanceCombatTemporaryHp(startPool,new Set(['b']),'start').tempHp,0);

import {endTurnRequest,previewEndTurn,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
const turnTicking={...owner,tempHp:0,currentHp:2,conditions:[p('fire','3')],side:'enemy' as const};
const following={...base,id:'next',actionsRemaining:0,conditions:[]};
const boundarySnapshot=initialCombatantSnapshot([turnTicking,following]);
const turnRequest=endTurnRequest('turn-fixture',turnTicking.id);
const turnGeometry={round:1,turnOwnerId:turnTicking.id};
assert.equal(previewEndTurn(boundarySnapshot,turnRequest,turnGeometry).allowed,true);
const ended=executeEndTurn(boundarySnapshot,turnRequest,turnGeometry,0,{next:()=>0});
assert.equal(ended.status,'completed');
if(ended.status==='completed'){
 assert.equal(ended.snapshot.state[0].defeated,true);
 assert.equal(ended.snapshot.state[1].actionsRemaining,3);
 assert.equal(ended.receipt.changes[0].data.nextIndex,1);
 assert.equal(ended.receipt.changes[0].data.nextRound,1);
 assert.equal(ended.receipt.events.find(e=>e.type==='damage.after')?.data.amount,3);
 assert.equal(executeEndTurn(ended.snapshot,turnRequest,turnGeometry,ended.snapshot.revision,{next:()=>{throw Error('Replay rolled dice');}}).status,'replayed');
}
assert.equal(boundarySnapshot.state[0].currentHp,2);
assert.equal(executeEndTurn(boundarySnapshot,turnRequest,turnGeometry,1,{next:()=>0}).status,'rejected');
console.log('Native turn boundary persistent damage, defeat, initiative and replay passed');

const recovering={...base,id:'recovering',currentHp:0,tempHp:0,heroPoints:1,conditions:[{name:'Dying' as const,value:1},{name:'Unconscious' as const}]};
const recoverySnapshot=initialCombatantSnapshot([recovering,following]);
const recoveryRequest=endTurnRequest('heroic-turn',recovering.id,'heroic');
const heroicTurn=executeEndTurn(recoverySnapshot,recoveryRequest,{round:1,turnOwnerId:recovering.id},0,{next:()=>{throw Error('Heroic recovery drew dice');}});
assert.equal(heroicTurn.status,'completed');
if(heroicTurn.status==='completed'){
 assert.equal(heroicTurn.snapshot.state[0].heroPoints,0);
 assert.equal(heroicTurn.snapshot.state[0].conditions.some(c=>c.name==='Dying'),false);
 assert.equal(heroicTurn.receipt.events.some(e=>e.type==='turn.recover'),true);
}

import {reconcileConditionDependencies} from '../src/lib/rules/integration/conditionDependencies';
import {removeLiveConditionSource,reduceLiveCondition,tickConditionDurations} from '../src/lib/rules/combat/conditionState';
// Recovery removes the exact dependent rider, never unrelated effects.
const linkedFire:ConditionInstance={...p('fire','1d8'),sourceId:'owner',applicationId:'fire-cast'};
const linkedWeak:ConditionInstance={name:'Enfeebled',value:1,sourceId:'owner',applicationId:'weak-cast',expiresWithCondition:{name:'Persistent Damage',sourceId:'owner',applicationId:'fire-cast',damageType:'fire'}};
const unrelatedWeak:ConditionInstance={name:'Enfeebled',value:2,sourceId:'other',applicationId:'other-cast'};
const linkedActor={...base,conditions:[linkedFire,linkedWeak,unrelatedWeak,p('bleed','1d4')]};
const recoveredFire=settlePersistentRecovery(linkedActor,[linkedFire],()=>20).actor;
assert.deepEqual(recoveredFire.conditions,[unrelatedWeak,linkedActor.conditions[3]]);
assert.deepEqual(settlePersistentRecovery(linkedActor,[linkedFire],()=>1).actor.conditions,linkedActor.conditions);
// A rejected weaker packet must not lose a surviving dependency.
assert.ok(addOrUpdateCondition(linkedActor.conditions,{...linkedFire,damageFormula:'1d4',applicationId:'weaker'}).includes(linkedWeak));
assert.ok(!addOrUpdateCondition(linkedActor.conditions,{...linkedFire,damageFormula:'2d8',applicationId:'replacement'}).includes(linkedWeak));
const linkedSick:ConditionInstance={name:'Sickened',value:2,sourceId:'owner',applicationId:'sick-cast',spellDC:18};
const linkedPain:ConditionInstance={...p('mental','1d4'),sourceId:'owner',applicationId:'pain-cast',expiresWithCondition:{name:'Sickened',sourceId:'owner',applicationId:'sick-cast'}};
assert.ok(reduceLiveCondition([linkedSick,linkedPain],'Sickened',1).includes(linkedPain));
assert.equal(reduceLiveCondition([linkedSick,linkedPain],'Sickened',2).length,0);
assert.equal(removeLiveConditionSource([linkedSick,linkedPain],'Sickened','owner','sick-cast').length,0);
const expiring={...linkedSick,durationRounds:1,expiresOnId:base.id,expiresAt:'end' as const};
assert.equal(tickConditionDurations([{...base,conditions:[expiring,linkedPain]}],[base.id],'end').combatants[0].conditions.length,0);
assert.deepEqual(reconcileConditionDependencies([linkedWeak,unrelatedWeak]),[unrelatedWeak]);
console.log('Exact condition lifetimes survive partial recovery and expire with the owning persistent or Sickened application');

import {recordOngoingSelfishness,ongoingSelfishnessResistance} from '../src/lib/rules/progression/champion';
import {resolveCombatDamageMitigation as sharedMitigation} from '../src/lib/rules/integration/combatDamage';
import {strikeDamageInput} from '../src/lib/rules/integration/strikeDamageInput';
{
 const foe={...owner,side:'enemy' as const};
 const champion=recordOngoingSelfishness({...base,level:4,className:'Champion',championCause:'desecration',hasChampionsReaction:true,feats:[{id:'feats:MRMW0EiuOO20pzG2',name:'Ongoing Selfishness',category:'Class',level:1} as NonNullable<Combatant['feats']>[number]]},foe.id,foe.id);
 const resistance=ongoingSelfishnessResistance(champion,foe.id);
 assert.ok(resistance>0);
 const damage={targetId:champion.id,rawDamage:10,damageType:'fire'};
 const origin={sourceId:'fixture',applicationId:'fixture:application'};
 const source={attackerId:foe.id,damageSource:{magical:true,directEffectTraits:['fire']}};
 // One direct event classification is shared by all source-scoped defenses.
 assert.equal(sharedMitigation([champion,foe],champion,{...damage,extra:source}).total,10-resistance);
 assert.equal(sharedMitigation([champion,foe],champion,{...damage,extra:{...source,persistentOrigin:origin}}).total,10-resistance);
 assert.equal(sharedMitigation([champion,foe],champion,{...damage,extra:{...source,persistentRecovery:[{name:'Persistent Damage',damageType:'fire',damageFormula:'10'}]}}).total,10);
 assert.equal(sharedMitigation([champion,foe],champion,{...damage,extra:{attackerId:foe.id,persistentOrigin:origin}}).total,10);
 const plan={targetId:champion.id,damageType:'fire',packets:[{type:'fire',amount:10}],persistent:[],critical:false,attackerId:foe.id,turnOwnerId:foe.id,damageSource:source.damageSource,aquaticResistance:true};
 const event=strikeDamageInput(plan,123);
 assert.equal(event.rawDamage,10);
 assert.equal(event.extra?.nowSeconds,123);
 assert.equal(event.extra?.aquaticResistance,true);
 assert.equal(event.extra?.damageSource,source.damageSource);
 const predicted=sharedMitigation([champion,foe],champion,event);
 assert.equal(applyCombatDamage([champion,foe],event,foe.id,noRoll).damage,predicted.total);
}

// L8-L10 party passives: Surging Focus (Cleric), Lucky Keepsake (Leshy), Vivacious Conduit (Gnome), Aura Shaping (Kineticist).
import { resolveEffectSave } from '../src/lib/rules/combat/statistics';
import { kineticAuraRadiusFt, kineticAuraContains } from '../src/lib/rules/integration/kineticistAuraJunctions';
import { restHealing } from '../src/lib/campaigns/restHealing';
{
  // Surging Focus (L8 Cleric, 1/day): ally drops to 0 HP -> Cleric regains 1 Focus Point once per day.
  const cleric: Combatant = {
    ...base, id: 'cleric', name: 'Cleric', side: 'pc', level: 8, currentHp: 40, maxHp: 40,
    focusPointsCurrent: 1, focusPointsMax: 3,
    feats: [{ id: 'feats:MRxQDZFNPpUKC0CL', publishedFeatSourceId: 'feats:MRxQDZFNPpUKC0CL', name: 'Surging Focus', category: 'Class', level: 8, summary: '', ruleStatus: 'automated' }],
  };
  const ally1: Combatant = { ...base, id: 'ally1', name: 'Ally 1', side: 'pc', currentHp: 10, maxHp: 30, tempHp: 0 };
  const ally2: Combatant = { ...base, id: 'ally2', name: 'Ally 2', side: 'pc', currentHp: 10, maxHp: 30, tempHp: 0 };
  const afterDrop1 = applyCombatDamage([cleric, ally1, ally2], { targetId: 'ally1', rawDamage: 12, damageType: 'slashing' }, 'enemy', noRoll).state;
  const cleric1 = afterDrop1.find((c) => c.id === 'cleric')!;
  assert.equal(cleric1.focusPointsCurrent, 2, 'Surging Focus regains 1 Focus Point when an ally drops to 0 HP');
  const afterDrop2 = applyCombatDamage(afterDrop1, { targetId: 'ally2', rawDamage: 12, damageType: 'slashing' }, 'enemy', noRoll).state;
  assert.equal(afterDrop2.find((c) => c.id === 'cleric')!.focusPointsCurrent, 2, 'Surging Focus is once per day');

  // Lucky Keepsake (L9 Leshy): +1 circumstance bonus to saves against spells and magical effects.
  const leshyBase: Combatant = { ...base, id: 'leshy-base', level: 9, saves: { fortitude: 10, reflex: 10, will: 10 } };
  const leshy: Combatant = {
    ...leshyBase, id: 'leshy', name: 'Leshy',
    feats: [{ id: 'feats:zsubK6PaY58fOYCb', publishedFeatSourceId: 'feats:zsubK6PaY58fOYCb', name: 'Lucky Keepsake', category: 'Ancestry', level: 9, summary: '', ruleStatus: 'automated' }],
  };
  const baseWill = resolveEffectSave(leshyBase, 'will', ['arcane']).total;
  const leshyMagicWill = resolveEffectSave(leshy, 'will', ['arcane']).total;
  const leshyNonMagicWill = resolveEffectSave(leshy, 'will', ['poison']).total;
  assert.equal(leshyMagicWill, baseWill + 1, 'Lucky Keepsake grants +1 circumstance bonus vs magical/spell saves');
  assert.equal(leshyNonMagicWill, resolveEffectSave(leshyBase, 'will', ['poison']).total, 'Lucky Keepsake does not apply to non-magical saves');

  // Vivacious Conduit (L9 Gnome): Con mod * floor(level / 2) HP on 10-minute rest.
  assert.equal(restHealing({ ancestry: 'Gnome', heritage: '', level: 9, attributes: { str: 0, dex: 2, con: 3, int: 1, wis: 1, cha: 4 }, feats: [{ id: 'feats:7vUOlVqjheZV0Nmc', publishedFeatSourceId: 'feats:7vUOlVqjheZV0Nmc', name: 'Vivacious Conduit', category: 'Ancestry', level: 9, summary: '', ruleStatus: 'automated' }] }).amount, 12);
  assert.equal(restHealing({ ancestry: 'Gnome', heritage: '', level: 9, attributes: { str: 0, dex: 2, con: 3, int: 1, wis: 1, cha: 4 }, feats: [] }).amount, 0);

  // Aura Shaping (L10 Kineticist): kinetic aura expands to 20 ft (L10), 25 ft (L15), 30 ft (L20).
  const kinBase: Combatant = { ...base, id: 'kin', className: 'Kineticist', playerSubclass: 'Single Gate (Wood)', level: 10, kineticAuraActive: true, x: 0, y: 0, feats: [] };
  const thresholdFeats: NonNullable<Combatant['feats']> = [
    { id: 'class-features:vEiENk0IzuzRQesp', publishedFeatSourceId: 'class-features:vEiENk0IzuzRQesp', name: "Gate's Threshold", category: 'Feature', level: 5, summary: '', extra: 'Expand: Wood aura — test', ruleStatus: 'automated' },
    { id: 'class-features:jx70hPakuTgB3lM5', publishedFeatSourceId: 'class-features:jx70hPakuTgB3lM5', name: 'Gate Junction', category: 'Feature', level: 5, summary: '', extra: 'aura:wood', ruleStatus: 'automated' },
  ];
  const kinShaped: Combatant = {
    ...kinBase,
    feats: [
      { id: 'feats:pX3nHLodbT3BqwdC', publishedFeatSourceId: 'feats:pX3nHLodbT3BqwdC', name: 'Aura Shaping', category: 'Class', level: 10, summary: '', ruleStatus: 'automated' },
      ...thresholdFeats,
    ],
  };
  assert.equal(kineticAuraRadiusFt(kinBase), 10);
  assert.equal(kineticAuraRadiusFt(kinShaped), 20);
  assert.equal(kineticAuraRadiusFt({ ...kinShaped, level: 15 }), 25);
  assert.equal(kineticAuraRadiusFt({ ...kinShaped, level: 20 }), 30);
  const farTarget: Combatant = { ...base, id: 'far', x: 4, y: 0 }; // 20 ft away
  assert.equal(kineticAuraContains(kinShaped, farTarget, new Map(), 'wood'), true, 'Aura Shaping reaches 20 ft');
  assert.equal(kineticAuraContains({ ...kinShaped, feats: thresholdFeats }, farTarget, new Map(), 'wood'), false, 'without Aura Shaping 20 ft is outside aura');
}
