import {test} from 'bun:test';
import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../../src/types/pf2e';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../../src/lib/pf2eBuilderData';
import {classifyImportedFeat} from '../../src/lib/compendium/characterRules';
const weapon={id:'bow',name:'Bow',attackBonus:9,damageDice:1,damageDie:6,damageBonus:0,damageType:'piercing',isRanged:true,rangeIncrementFt:10,reload:0,traits:[],propertyRunes:[],hands:1} as unknown as WeaponAttack;
const hero={id:'hero',name:'Hero',side:'pc',className:'Ranger',x:0,y:0,zFt:0,level:4,actionsRemaining:3,currentHp:30,maxHp:30,tempHp:0,ac:20,saves:{fortitude:8,reflex:8,will:6},conditions:[],weapons:[weapon],heldWeaponHands:{bow:1},attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false,speedFt:25,vision:'normal',initiative:20,feats:[]} as unknown as Combatant;
const enemy={...hero,id:'enemy',name:'Enemy',side:'enemy' as const,x:3,initiative:10} as Combatant;
const tiles=new Map();
import {getEffectiveAC,isOffGuardAgainst} from '../../src/lib/rules/combat/statistics';
test('Dread Striker: source-pinned frightened condition, attacker ownership and AC',()=>{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Rogue',4),selectedFeats:['Dread Striker'],attachCompanion:false});
 const feat=sheet.feats.find(f=>f.name==='Dread Striker');assert.ok(feat);
 assert.ok(!buildCharacterSheetFromDraft({...createRecommendedDraft('Rogue',3),selectedFeats:['Dread Striker'],attachCompanion:false}).feats.some(f=>f.name==='Dread Striker'));
 const actor={...hero,className:'Rogue',feats:[feat]};
 const other={...actor,id:'other',feats:[]};
 for(const value of [1,2,3]){
  const scared={...enemy,conditions:[{name:'Frightened' as const,value}]};
  const units=[actor,other,scared];
  for(const ranged of [false,true]){
   assert.equal(isOffGuardAgainst(scared,actor,units,!ranged).offGuard,true);
   assert.equal(isOffGuardAgainst(scared,other,units,!ranged).offGuard,false);
   assert.equal(getEffectiveAC(scared,actor,units,tiles,{ranged}).ac,getEffectiveAC(scared,other,units,tiles,{ranged}).ac-2);
   const already={...scared,conditions:[...scared.conditions,{name:'Off-Guard' as const}]};
   assert.equal(getEffectiveAC(already,actor,[actor,other,already],tiles,{ranged}).ac,getEffectiveAC(already,other,[actor,other,already],tiles,{ranged}).ac);
  }
  assert.equal(isOffGuardAgainst(scared,{...actor,level:3},units).offGuard,false);
  const imported=classifyImportedFeat('Dread Striker','Archetype',4);
  assert.equal(isOffGuardAgainst(scared,{...actor,className:'Fighter',feats:[imported]},units).offGuard,true);
  const restored=JSON.parse(JSON.stringify(actor)) as Combatant;
  assert.equal(isOffGuardAgainst(scared,restored,units).offGuard,true);
  assert.equal(isOffGuardAgainst({...scared,conditions:[]},actor,units).offGuard,false);
 }
 assert.equal(actor.actionsRemaining,3);
});
