import assert from 'node:assert/strict';
import {publishedMonsterFeatures,followupAbility} from '../src/lib/monsterRules';
import {instantiateCreature,searchCreatures} from '../src/lib/bestiary';
import type {Combatant} from '../src/types/pf2e';
const enemy=(name:string)=>{const c=searchCreatures({query:name}).find(c=>c.name===name)!;return instantiateCreature({compendiumId:c.id,id:'test',spawnX:0,spawnY:0});};
const zombie=enemy('Zombie Shambler');
assert.equal(publishedMonsterFeatures(zombie.abilities).innateSlow,true);
assert.equal(publishedMonsterFeatures(zombie.abilities).voidHealing,true);
const wolf=enemy('Wolf');assert.equal(publishedMonsterFeatures(wolf.abilities).packAttackFormula,'1d4');
const w=wolf.weapons.find(w=>w.attackEffects?.includes('knockdown'))!;
assert.ok(w);
const target={id:'hero',conditions:[],defeated:false} as unknown as Combatant;
const c={...wolf,actionsRemaining:1,lastStrikeHit:{targetId:'hero',weaponId:w.id}} as unknown as Combatant;
assert.equal(followupAbility(c,target,w),'knockdown');
assert.equal(followupAbility({...c,lastStrikeHit:undefined},target,w),undefined);
assert.equal(followupAbility(c,{...target,conditions:[{name:'Prone'}]},w),undefined);
console.log('Published monster features passed.');

import {publishedEnemyCantrip} from '../src/lib/monsterSpells';
const adept=enemy('Adept');assert.ok(adept.abilities.some(a=>a.name==='Daze'&&a.type==='spell'&&a.dc===15));
assert.equal(publishedEnemyCantrip('Daze',1,['Manual spellcasting: Arcane (DC 16, attack 8).','Manual spellcasting: Occult (DC 15, attack 7).']),undefined);
assert.equal(publishedEnemyCantrip('Fireball',5,['Manual spellcasting: Arcane (DC 21, attack 11).']),undefined);

import {planCombatActionDebit,applyCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {decideEnemyAction,buildTileMap} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
const ready={...c,side:'enemy' as const,actionsRemaining:3,attacksThisTurn:1,conditions:[],defeated:false,x:1,y:1,zFt:0};
const victim={...target,side:'pc' as const,x:2,y:1,zFt:0,currentHp:20,maxHp:20};
const state=[ready,victim];
const pay=(cost:number,attacks=0)=>{
 const debit=planCombatActionDebit(state,ready.id,cost,attacks);
 assert.ok(debit);
 return applyCombatActionDebit(state,debit)[0];
};
assert.equal(followupAbility(ready,victim,w),'knockdown');
assert.equal(pay(1).lastStrikeHit,undefined,'intervening action clears preceding hit');
assert.equal(pay(1,1).lastStrikeHit,undefined,'new Strike clears prior hit before any roll, including flat-check failure');
assert.equal(pay(1,1).attacksThisTurn,2);
assert.equal(pay(0).lastStrikeHit,ready.lastStrikeHit,'off-turn reaction payment does not grant or consume the preceding hit');
assert.equal(pay(1).attacksThisTurn,1,'follow-up action debit does not advance MAP');
assert.equal(followupAbility(pay(1),victim,w),undefined);
assert.equal(followupAbility({...ready,skills:{athletics:NaN}},victim,w),undefined);
assert.equal(followupAbility({...ready,conditions:[{name:'Restrained'}]},victim,w),undefined);
assert.equal(followupAbility({...ready,defeated:true},victim,w),undefined);
assert.equal(followupAbility(ready,victim,{...w,isRanged:true}),undefined);
assert.equal(followupAbility({...ready,abilities:[...ready.abilities!,...ready.abilities!]},victim,w),undefined);
const encounter={gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
assert.equal(decideEnemyAction(ready,state,encounter,buildTileMap([])).type,'followup');
const longReach={...w,reachFt:10};
const longEnemy={...ready,weapons:[longReach]};
const farVictim={...victim,x:3};
const wall=buildTileMap([{x:2,y:1,terrain:'wall'}]);
assert.notEqual(decideEnemyAction(longEnemy,[longEnemy,farVictim],encounter,wall).type,'followup','blocked line of effect prevents follow-up');
assert.notEqual(decideEnemyAction(ready,[ready,{...victim,x:4}],encounter,buildTileMap([])).type,'followup','out of reach prevents follow-up');
console.log('Monster immediate-Strike follow-up, debit and geometry regressions passed.');

import {explicitConditionImmunity,explicitEffectTraitImmunities} from '../src/lib/rules/integration/creatureImmunity';
import {spellEffectImmunity} from '../src/lib/rules/integration/spellDisruption';
import {applySpellOutcomeConditions} from '../src/lib/rules/integration/spellSaveOutcomes';
for(const name of ['Shadow','Brine Shark','Living Waterfall','Mist Stalker']){
 const actor={...ready,...enemy(name),conditions:[]} as unknown as Combatant;
 assert.deepEqual(spellEffectImmunity(actor,{id:'poison-effect',traits:['poison']}),['poison'],name);
 assert.deepEqual(spellEffectImmunity(actor,{id:'poison-name-only'}),[],name+' unknown trait');
 assert.deepEqual(spellEffectImmunity(actor,{id:'unrelated',traits:['fire']}),[],name+' damage resistance is not effect immunity');
 assert.equal(explicitConditionImmunity(actor,{name:'Paralyzed'}),'paralyzed',name);
 assert.equal(explicitConditionImmunity(actor,{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d4'}),'bleed',name);
 const result=applySpellOutcomeConditions(actor,[{name:'Paralyzed'},{name:'Clumsy',value:1}]);
 assert.deepEqual(result.conditions,[{name:'Clumsy',value:1}],name);
 assert.deepEqual(actor.conditions,[],name+' immutable input');
 const restored=JSON.parse(JSON.stringify(actor)) as Combatant;
 assert.equal(explicitConditionImmunity(restored,{name:'Paralyzed'}),'paralyzed',name+' JSON restore');
 if(name==='Shadow'){
  assert.deepEqual(explicitEffectTraitImmunities(actor,['death','disease','poison']),['poison','disease','death-effects']);
  assert.equal(explicitConditionImmunity(actor,{name:'Unconscious'}),'unconscious');
 }else{
  assert.deepEqual(explicitEffectTraitImmunities(actor,['sleep']),['sleep']);
  assert.equal(explicitConditionImmunity(actor,{name:'Unconscious'}),undefined,'sleep immunity is not unconditional unconscious immunity');
 }
}
assert.deepEqual(explicitEffectTraitImmunities({immunities:['mental','poison']},['mental','poison','poison']),['mental','poison']);
assert.deepEqual(explicitEffectTraitImmunities({immunities:['disease']},undefined),[]);
assert.equal(explicitConditionImmunity({immunities:['poison']},{name:'Sickened',value:2}),undefined,'condition does not prove poison origin');
assert.equal(explicitConditionImmunity({immunities:['mental']},{name:'Frightened',value:1}),undefined,'condition does not prove mental origin');
console.log('Exact creature condition and trait immunities passed.');
