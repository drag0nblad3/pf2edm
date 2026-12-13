import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem,ensureCharacterInventory,setInventoryItemInvested} from '../src/lib/inventoryState';
import {ordinaryCombatItems,changeOrdinaryHeldItem} from '../src/lib/combatCarriedItems';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {wornHealingAmplification,wornEquipmentResistances} from '../src/lib/rules/integration/wornResistanceEquipment';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import type {Combatant} from '../src/types/pf2e';

for(const [id,type] of [['equipment:99B5wzvBZ8jZ4Ie7','fire'],['equipment:azZNewz2sEWwZwtZ','mental'],['equipment:vQxQStEySU3IcjE7','fire']] as const){
 const source=lookupEquipment(id)!;
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});
 assert.ok(acquired.ok);
 const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 assert.equal(ordinaryCombatItems(acquired.sheet).some(i=>i.wornPassiveSourceId===id),false);
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);
 assert.ok(invested.ok);
 const carriedItems=ordinaryCombatItems(invested.sheet),link=carriedItems.find(i=>i.wornPassiveSourceId===id)!;
 assert.ok(link);
 assert.equal(link.drawAllowed,false);
 const actor={id:'worn-resistance-test',side:'pc',conditions:[],level:1,carriedItems,heldItemHands:{},heldWeaponHands:{},freeHands:2} as unknown as Combatant;
 assert.deepEqual(wornEquipmentResistances(actor),[{type,value:5}]);
 assert.equal(resolveDamagePackets(actor,[{type,amount:12}]).total,7);
 assert.equal(resolveDamagePackets({...actor,resistances:[{type,value:3}]},[{type,amount:12}]).total,7);
 assert.equal(resolveDamagePackets({...actor,resistances:[{type,value:8}]},[{type,amount:12}]).total,4);
 assert.equal(resolveDamagePackets({...actor,carriedItems:[]},[{type,amount:12}]).total,12);
 assert.equal(changeOrdinaryHeldItem(actor,link.id,true),null);
 const removed=setInventoryItemInvested(invested.sheet,item.id,false);
 assert.ok(removed.ok);
 assert.equal(ordinaryCombatItems(removed.sheet).some(i=>i.wornPassiveSourceId===id),false);
}
console.log('Worn resistance equipment: source ownership, investment, damage mitigation and strongest stacking.');

import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {setAeonStoneSocket,setInventoryItemCarryState} from '../src/lib/inventoryState';
{
 const id='equipment:ZtiSyJMXellZRPRB',source=lookupEquipment(id)!;
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter'),level:7});
 const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});
 assert.ok(acquired.ok);
 const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);
 assert.ok(invested.ok);
 const carriedItems=ordinaryCombatItems(invested.sheet);
 const actor={id:'vital-amplification',side:'pc',conditions:[],level:7,carriedItems,heldItemHands:{},heldWeaponHands:{},freeHands:2,currentHp:10,maxHp:100,tempHp:0,defeated:false} as unknown as Combatant;
 assert.ok(carriedItems.some(i=>i.wornPassiveSourceId===id));
 assert.equal(wornHealingAmplification(actor,0),0);
 assert.equal(wornHealingAmplification(actor,5),1);
 assert.equal(wornHealingAmplification(actor,25),2);
 assert.equal(applyCombatHealing([actor],actor.id,25).restored,27);
 assert.equal(applyCombatHealing([actor],actor.id,5).restored,6);
 assert.equal(applyCombatHealing([{...actor,currentHp:99}],actor.id,25).restored,1);
 assert.equal(applyCombatHealing([{...actor,currentHp:100}],actor.id,25).restored,0);
 assert.equal(applyCombatHealing([{...actor,carriedItems:[]}],actor.id,25).restored,25);
 assert.deepEqual(wornEquipmentResistances(actor),[]);
 const wayfinder=lookupEquipment('equipment:gbwr57aT9ou8yKWT')!;
 const host=addInventoryItem(acquired.sheet,{name:wayfinder.n,equipmentSourceId:wayfinder.id,carryState:'stowed'});
 assert.ok(host.ok);
 const hostItem=ensureCharacterInventory(host.sheet).find(i=>i.equipmentSourceId===wayfinder.id)!;
 const socketed=setAeonStoneSocket(host.sheet,item.id,hostItem.id);
 assert.ok(socketed.ok);
 const pair=setInventoryItemInvested(socketed.sheet,item.id,true);
 assert.ok(pair.ok);
 const socketActor={...actor,carriedItems:ordinaryCombatItems(pair.sheet)};
 assert.deepEqual(wornEquipmentResistances(socketActor),[{type:'void',value:5}]);
 assert.equal(applyCombatHealing([socketActor],actor.id,25).restored,27);
 const stowed=setInventoryItemCarryState(invested.sheet,item.id,'stowed');
 assert.ok(stowed.ok);
 assert.equal(ordinaryCombatItems(stowed.sheet).some(i=>i.wornPassiveSourceId===id),false);
}
console.log('Vital amplification: real invested stone, actual restored HP, capped bonus and stowed suppression.');

import {impulseAttackModifier} from '../src/lib/rules/integration/dedicationCombatEffects';
import {wornImpulseAttackBonus} from '../src/lib/rules/integration/wornResistanceEquipment';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
{
 const encounter:CombatEncounterData={id:'gate-attenuator',title:'Equipment',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 for(const [id,level,bonus] of [['equipment:ioiMUDqv85BI4shY',3,1],['equipment:RC3axCXEWwiSEEUl',11,2]] as const){
  const source=lookupEquipment(id)!;
  const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',level),subclassName:'Fire Gate'});
  const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});
  assert.ok(acquired.ok);
  const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
  const invested=setInventoryItemInvested(acquired.sheet,item.id,true);assert.ok(invested.ok);
  const spawn=(sheet:typeof base)=>initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
  const plain=spawn(acquired.sheet),actor=spawn(invested.sheet);
  assert.ok(actor.classDC!==undefined);
  assert.ok(actor.carriedItems?.some(i=>i.wornPassiveSourceId===id));
  assert.equal(impulseAttackModifier(actor),actor.classDC!-10+bonus);
  assert.equal(impulseAttackModifier(plain),actor.classDC!-10);
  assert.equal(actor.classDC,plain.classDC);
  assert.equal(wornImpulseAttackBonus(actor,[{source:'other',type:'item',value:3}]),3);
  assert.equal(impulseAttackModifier({...actor,className:'Fighter',feats:[]}),undefined);
  const removed=setInventoryItemInvested(invested.sheet,item.id,false);assert.ok(removed.ok);
  assert.equal(impulseAttackModifier(spawn(removed.sheet)),actor.classDC!-10);
  const stowed=setInventoryItemCarryState(invested.sheet,item.id,'stowed');assert.ok(stowed.ok);
  assert.equal(impulseAttackModifier(spawn(stowed.sheet)),actor.classDC!-10);
 }
}
