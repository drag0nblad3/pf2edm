import {draftAssist} from '../src/lib/rules/combat/mountSupport';
import assert from 'node:assert/strict';
import {ANIMAL_COMPANION_PRESETS,createAnimalCompanion} from '../src/lib/pf2eCompanions';
import {additionalCompanions} from '../src/lib/additionalCompanions';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import type {CombatEncounterData,Combatant} from '../src/types/pf2e';

const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
const field={id:'pets',gridWidth:12,gridHeight:10,pcSpawns:[{x:0,y:0}],terrainTiles:[],enemies:[]} as unknown as CombatEncounterData;
const names=ANIMAL_COMPANION_PRESETS.map(p=>p.subtype);
assert.equal(new Set(names).size,names.length);
assert.equal(additionalCompanions.length,13);
for(const def of additionalCompanions){
 const pet=createAnimalCompanion(def.subtype,1,{isMature:def.subtype==='Draft Lizard'});
 assert.equal(pet.subtype,def.subtype);
 assert.equal(pet.isMount,['Draft Lizard','Triceratops','Rhinoceros'].includes(def.subtype));
 const [owner,comp]=initializeCombatants([{...sheet,companions:[{...pet,startMounted:pet.isMount}]}],field,[]);
 if(pet.isMount)assert.equal(owner.mountedOnId,comp.id,def.subtype);
 assert.equal(comp.speedFt,def.speedFt);
 if(def.mountSpeeds)assert.deepEqual(comp.alternateSpeeds,def.mountSpeeds);
 if(def.subtype==='Scorpion'){
   assert.equal(comp.weapons[0].damageComponents?.[1].type,'poison');
   assert.equal(comp.weapons[1].damageComponents,undefined);
 }
 if(def.supportEffectKey==='generic_support')continue;
 const victim:Combatant={...owner,id:'victim',side:'enemy',x:2,y:0,mountedOnId:undefined,conditions:[],currentHp:30,maxHp:30};
 const ready={...comp,x:1,y:0,supportBenefitActive:true};
 const hit=(support:Combatant=ready,prone=false,damage=3)=>applyCombatDamage([owner,
   {...victim,conditions:prone?[{name:'Prone'}]:[]},support],
   {targetId:victim.id,rawDamage:damage,damageType:'slashing',isCrit:false,extra:{attackerId:owner.id,strike:true}},
   owner.id,()=>3).state;
 assert.deepEqual(hit({...ready,x:8})[1].conditions,[]);
 assert.deepEqual(hit(ready,false,0)[1].conditions,[]);
 const [,hurt,after]=hit();
 switch(def.subtype){
   case 'Draft Lizard':
     assert.equal(draftAssist([ready],owner.id,victim)?.id,ready.id);
     assert.equal(draftAssist([{...ready,x:8}],owner.id,victim),undefined);
     break;
   case 'Triceratops':
     assert.deepEqual(hurt.conditions,[]);
     assert.equal(hit(ready,true)[1].conditions.find(c=>c.damageType==='bleed')?.damageFormula,'1d8');
     break;
   case 'Rhinoceros':
     assert.equal(hurt.conditions.find(c=>c.name==='Clumsy')?.expiresOnId,owner.id);
     assert.deepEqual(hit(after)[1].conditions,[]);
     break;
   case 'Scorpion':assert.equal(hurt.conditions.find(c=>c.damageType==='poison')?.damageFormula,'1d6');break;
   case 'Ape':case 'Tyrannosaurus':assert.equal(hurt.conditions.find(c=>c.name==='Frightened')?.value,1);
 }
}
console.log('Animal companion roster, mounted starts, movement profiles and damage-triggered Support passed.');
