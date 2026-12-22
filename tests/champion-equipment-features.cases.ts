import {initializeCombatants} from '../src/lib/combatEngine';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import type {CombatEncounterData} from '../src/types/pf2e';
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {deificWeaponIds} from '../src/lib/rules/progression/deificWeapon';
import {armorSpecializationResistance,championArmorSpecializationResistances} from '../src/lib/rules/progression/armorSpecialization';
import {collectOwnedWeaponSteps} from '../src/lib/rules/integration/weaponStepRules';
import {resolveWeaponDice} from '../src/lib/rules/resolution/weaponDamage';
import {CHAMPION_DEITIES} from '../src/lib/rules/progression/championDeity';

const deity=CHAMPION_DEITIES.find(d=>d.name==='Pharasma')!;
const base=createRecommendedDraft('Champion',1);
const pc=buildCharacterSheetFromDraft({...base,championDeity:{deityId:deity.id,sanctification:'None'},primaryWeaponId:'dagger',secondaryWeaponId:'mace',selectedFeats:[],attachCompanion:false});
const dagger=pc.weapons.find(w=>w.id==='wpn-b-dagger')!;
assert.deepEqual(deificWeaponIds(pc),[dagger.id]);
assert.equal(dagger.damageDie,4);
const actor={id:pc.id,side:'pc' as const,className:'Champion',level:1,deificWeaponIds:deificWeaponIds(pc)};
const steps=collectOwnedWeaponSteps(actor,{},dagger);
assert.equal(resolveWeaponDice({count:1,faces:4},false,steps).faces,6);
assert.equal(resolveWeaponDice({count:1,faces:4},false,[...steps,{id:'other',priority:0,mode:'upgrade'}]).faces,6);
assert.equal(collectOwnedWeaponSteps(actor,{},pc.weapons.find(w=>w.id==='wpn-b-mace')!).length,0);
assert.deepEqual(deificWeaponIds({...pc,creationRecord:undefined}),[]);
assert.deepEqual(deificWeaponIds({...pc,sanctification:'Holy'}),[]);
assert.deepEqual(armorSpecializationResistance('plate','heavy',1),[{type:'slashing',value:3}]);
assert.deepEqual(armorSpecializationResistance('leather','medium',0),[{type:'bludgeoning',value:1}]);
assert.deepEqual(armorSpecializationResistance('composite','medium',2),[{type:'piercing',value:3}]);
assert.deepEqual(armorSpecializationResistance('plate','light',1),[]);
assert.deepEqual(armorSpecializationResistance('chain','medium',1),[]);
assert.deepEqual(championArmorSpecializationResistances(pc),[]);
const seventh=buildCharacterSheetFromDraft({...createRecommendedDraft('Champion',7),armorId:'half_plate',selectedFeats:[],attachCompanion:false});
assert.deepEqual(championArmorSpecializationResistances(seventh),[{type:'slashing',value:2}]);
console.log('Champion equipment features passed');

const encounter:CombatEncounterData={id:'champion-equipment',title:'Equipment',subtitle:'Fixture',description:'Equipment features',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
const divineActor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
assert.deepEqual(divineActor.deificWeaponIds,[dagger.id]);
assert.equal(resolveWeaponDice({count:1,faces:4},false,collectOwnedWeaponSteps(divineActor,{},dagger)).faces,6);
const armoredActor=initializeCombatants([seventh],encounter,[]).find(c=>c.side==='pc')!;
assert(armoredActor.resistances?.some(r=>r.type==='slashing'&&r.value===2));
const dealt=applyCombatDamage([armoredActor],{targetId:armoredActor.id,rawDamage:10,damageType:'slashing'},armoredActor.id,()=>1);
assert.equal(dealt.damage,8);
const stowed={...seventh,inventory:seventh.inventory?.map(i=>i.category==='armor'?{...i,carryState:'stowed' as const}:i)};
assert.deepEqual(championArmorSpecializationResistances(stowed),[]);

import {chainSpecializationLimit,championChainSpecialization} from '../src/lib/rules/progression/armorSpecialization';
import {boundedCriticalDamageReduction} from '../src/lib/rules/resolution/weaponDamage';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
assert.equal(chainSpecializationLimit('chain','medium',0),4);
assert.equal(chainSpecializationLimit('chain','heavy',2),8);
assert.equal(chainSpecializationLimit('chain','light',2),0);
assert.equal(boundedCriticalDamageReduction(2,2,4),2);
assert.equal(boundedCriticalDamageReduction(10,2,4),4);
assert.equal(boundedCriticalDamageReduction(10,1,4),0);
const chain=buildCharacterSheetFromDraft({...createRecommendedDraft('Champion',7),armorId:'chain_mail',selectedFeats:[],attachCompanion:false});
assert.equal(championChainSpecialization(chain),4);
const chainActor=initializeCombatants([chain],encounter,[]).find(c=>c.side==='pc')!;
assert.equal(chainActor.chainSpecializationReduction,4);
const defender={...chainActor,id:'chain-defender'};
const plain={...defender,chainSpecializationReduction:undefined};
const crit=planStrikeDamage(divineActor,plain,dagger,[divineActor,plain],1,true,false,false,undefined,sides=>sides);
const reduced=planStrikeDamage(divineActor,defender,dagger,[divineActor,defender],1,true,false,false,undefined,sides=>sides);
assert.equal(crit.baseDmg-reduced.baseDmg,4);
assert.equal(planStrikeDamage(divineActor,defender,dagger,[divineActor,defender],1,false,false,false,undefined,sides=>sides).baseDmg,planStrikeDamage(divineActor,plain,dagger,[divineActor,plain],1,false,false,false,undefined,sides=>sides).baseDmg);

import {WEAPON_CATALOG} from '../src/data/characterBuilder/equipment';
import {resolveEquipmentReference} from '../src/lib/equipmentCompendium';
import {championStartingWeaponAllowed,catalogWeaponId,NATURAL_FAVORED} from '../src/lib/rules/progression/championDeity';
// Every favored weapon in the current native deity roster has a builder profile.
for(const god of CHAMPION_DEITIES)for(const favored of god.weapons){
 if(NATURAL_FAVORED.has(favored))continue;
 const item=WEAPON_CATALOG.find(w=>w.id===catalogWeaponId(favored));
 assert.ok(item,`Missing favored weapon ${favored} for ${god.name}`);
 if(favored==='fist')continue;
 const source=resolveEquipmentReference(undefined,[item.name],'weapon');
 assert.ok(source,`Missing equipment source for ${item.name}`);
 assert.equal(source.category,item.category);
 assert.equal(source.group,item.group);
}
const shizuru=CHAMPION_DEITIES.find(d=>d.name==='Shizuru')!;
const katanaDraft={...base,championDeity:{deityId:shizuru.id,sanctification:'None' as const},primaryWeaponId:'katana',selectedFeats:[],attachCompanion:false};
assert.equal(championStartingWeaponAllowed(katanaDraft,'katana'),true);
assert.equal(championStartingWeaponAllowed(katanaDraft,'spiked_chain'),false);
assert.equal(championStartingWeaponAllowed({...katanaDraft,className:'Fighter'},'katana'),false);
assert.equal(championStartingWeaponAllowed({...katanaDraft,championDeity:{deityId:shizuru.id,sanctification:'Unholy'}},'katana'),false);
const katanaOwner=buildCharacterSheetFromDraft(katanaDraft);
assert.ok(katanaOwner.weapons.some(w=>w.id==='wpn-b-katana'&&w.damageDie===6));
assert.deepEqual(deificWeaponIds(katanaOwner),[]); // martial weapon, no die increase
assert.ok(!buildCharacterSheetFromDraft({...katanaDraft,championDeity:{deityId:deity.id,sanctification:'None'}}).weapons.some(w=>w.id==='wpn-b-katana'));
