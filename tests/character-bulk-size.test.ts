import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {bulkForCarrier,bulkForSizedEquipment,sizeBulkLimit} from '../src/lib/inventoryBulkSize';
import {computeBulkTotals} from '../src/lib/inventorySynthesis';
import {characterBulkProjection,inventoryEncumbrance,liveCombatBulk} from '../src/lib/inventoryEncumbrance';
import {addInventoryItem,recordInventoryPhysicalBulk} from '../src/lib/inventoryState';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {initialCombatantSnapshot,updateLegacyCombatants} from '../src/lib/rules/integration/basicCombatState';
import {carriedItemCheckpointIssue,expectedCarriedItems} from '../src/lib/combatCarriedItems';

{
 const units=(bulk:number,quantity:number)=>[{id:'unit',name:'Units',category:'other' as const,carryState:'stowed' as const,bulk,quantity,bulkVerified:true}];
 assert.equal(computeBulkTotals(units(0,10),0,0,'Tiny').totalBulk,1);
 assert.equal(computeBulkTotals(units(0.1,10),0,0,'Tiny').totalBulk,1);
 assert.equal(computeBulkTotals(units(1,10),0,0,'Large').totalBulk,1);
 assert.equal(computeBulkTotals(units(2,10),0,0,'Huge').totalBulk,1);
 assert.equal(computeBulkTotals(units(4,10),0,0,'Gargantuan').totalBulk,1);
 assert.equal(computeBulkTotals(units(1,100),0,0,'Huge').totalBulk,0);
 assert.equal(computeBulkTotals(units(2,100),0,0,'Gargantuan').totalBulk,0);
 assert.equal(computeBulkTotals(units(3,2),0,0,'Large').totalBulk,6);
 assert.equal(sizeBulkLimit(7,'Tiny'),3);
 assert.equal(sizeBulkLimit(7,'Large'),14);
 assert.equal(sizeBulkLimit(7,'Huge'),28);
 assert.equal(sizeBulkLimit(7,'Gargantuan'),56);
 assert.equal(bulkForCarrier(0.1,'Large'),0);
 assert.equal(bulkForSizedEquipment(1,'Tiny'),0.1);
 assert.equal(bulkForSizedEquipment(3,'Tiny'),1);
 assert.equal(bulkForSizedEquipment(0,'Huge'),1);
 assert.equal(bulkForSizedEquipment(0.1,'Gargantuan'),4);
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const pc:CharacterSheet={...base,size:'Large',attributes:{...base.attributes,str:0},inventory:units(3,4),equipment:[],weapons:[],shield:undefined,consumables:[],feats:[],specials:[]};
 assert.equal(characterBulkProjection(pc).issue,undefined);
 assert.equal(characterBulkProjection(pc).bulk.encumberedLimit,10);
 assert.equal(inventoryEncumbrance(pc)?.name,'Encumbered');
 assert.equal(inventoryEncumbrance({...pc,size:'Huge'}),undefined);
 const edited=recordInventoryPhysicalBulk(pc,'unit',1);assert.ok(edited.ok);
 assert.equal(characterBulkProjection(edited.sheet).bulk.totalBulk,0);
 assert.equal(characterBulkProjection(edited.sheet).bulk.remainderLight,4);
 assert.equal(recordInventoryPhysicalBulk(pc,'missing',1).ok,false);
 assert.equal(recordInventoryPhysicalBulk(pc,'unit',NaN).ok,false);
}

{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 assert.equal(addInventoryItem(base,{name:'Invalid bulk',bulk:-1}).ok,false);
 assert.equal(addInventoryItem(base,{name:'Invalid bulk',bulk:NaN}).ok,false);
 assert.equal(addInventoryItem(base,{name:'Invalid bulk',bulk:0.03}).ok,false);
 const potion={id:'large-potion',name:'Test Potion',quantity:1,usedThisSession:0,category:'potion'} as CharacterSheet['consumables'][number];
 const pc:CharacterSheet={...base,size:'Large',attributes:{...base.attributes,str:0},inventory:[
 {id:'cargo',name:'Cargo',category:'other',carryState:'stowed',quantity:1,bulk:10,bulkVerified:true},
 {id:'stock',name:potion.name,category:'consumable',carryState:'held',hands:1,quantity:1,bulk:2,bulkVerified:true,linkedConsumableId:potion.id}
 ],equipment:[],weapons:[],shield:undefined,consumables:[potion],feats:[],specials:[]};
 const encounter={id:'large-bulk',title:'Bulk',subtitle:'Test',description:'Test',severity:'Low' as const,xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright' as const,terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
 assert.equal(liveCombatBulk(actor)?.totalBulk,12);
 assert.equal(actor.heldItemHands?.stock,1);
 const next=updateLegacyCombatants(initialCombatantSnapshot([actor]),actors=>actors.map(a=>({...a,consumables:a.consumables!.map(c=>({...c,usedThisSession:1}))}))).state[0];
 assert.equal(liveCombatBulk(next)?.totalBulk,10);
 assert.ok(!next.conditions.some(c=>c.name==='Encumbered'&&c.sourceId==='inventory:encumbrance'));
 assert.equal(next.heldItemHands?.stock,undefined);
 assert.equal(carriedItemCheckpointIssue([next],expectedCarriedItems([pc])),undefined);
 assert.ok(characterBulkProjection({...pc,inventory:[...pc.inventory!,{id:'bag',name:'Backpack',category:'container',carryState:'worn',quantity:1,bulk:0,bulkVerified:true}]}).issue);
}
console.log('Character size and Bulk regressions passed');
