import assert from 'node:assert/strict';
import {inventoryEncumbrance,INVENTORY_BULK_SOURCE} from '../src/lib/inventoryEncumbrance';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {combatStatusPenalty} from '../src/lib/rules/integration/combatConditionModifiers';
import {ordinaryCombatItems,changeOrdinaryHeldItem,expectedCarriedItems,carriedItemCheckpointIssue,combatCarrySettlement,applyCombatCarrySettlement} from '../src/lib/combatCarriedItems';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem,ensureCharacterInventory,initialHeldEquipmentFromSheet} from '../src/lib/inventoryState';
import type {CharacterSheet} from '../src/types/pf2e';
// Inventory-generated Encumbered uses the existing Speed and Clumsy consumers.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const pc:CharacterSheet={...base,size:'Medium',inventory:[{id:'heavy-cargo',name:'Heavy cargo',category:'other',quantity:1,carryState:'stowed',bulk:30,bulkVerified:true}],equipment:[],weapons:[],shield:undefined,consumables:[],feats:[],specials:[]};
 const burden=inventoryEncumbrance(pc);assert.ok(burden);assert.equal(burden.sourceId,INVENTORY_BULK_SOURCE);
 const actor={id:'pc',side:'pc',conditions:[burden],speedFt:25,level:1,feats:[],playerSpecials:[],weapons:[],attributes:pc.attributes} as unknown as import('../src/types/pf2e').Combatant;
 assert.equal(movementAllowanceFt(actor,[actor],'stride'),15);
 assert.equal(combatStatusPenalty(actor,'skill-dex'),1);
 assert.equal(inventoryEncumbrance({...pc,inventory:pc.inventory!.map(i=>({...i,carryState:'dropped'}))}),undefined);
 assert.equal(inventoryEncumbrance({...pc,inventory:pc.inventory!.map(i=>({...i,bulkVerified:false}))}),undefined);
}

{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none'});
 const added=addInventoryItem(base,{name:'Audit Torch',category:'held',carryState:'stowed',hands:1,bulk:0.1});assert.ok(added.ok);
 const pc=added.sheet,items=ordinaryCombatItems(pc),torch=items.find(i=>i.name==='Audit Torch');assert.ok(torch);
 const held=initialHeldEquipmentFromSheet(pc,pc.weapons);
 const actor={id:'comb-pc-'+pc.id,sourceCharacterId:pc.id,side:'pc',weapons:pc.weapons,...held,carriedItems:items,armorCheck:expectedCarriedItems([pc]).get('comb-pc-'+pc.id)?.armorCheck,combatBulkBasis:expectedCarriedItems([pc]).get('comb-pc-'+pc.id)?.bulk} as import('../src/types/pf2e').Combatant;
 assert.equal(carriedItemCheckpointIssue([actor],expectedCarriedItems([pc])),undefined);
 assert.ok(carriedItemCheckpointIssue([{...actor,heldItemHands:{unknown:1}}],expectedCarriedItems([pc])));
 const drawn=changeOrdinaryHeldItem(actor,torch.id,true);assert.ok(drawn);assert.equal(drawn.freeHands,0);
 const next=applyCombatCarrySettlement(pc,combatCarrySettlement({...actor,...drawn})!);
 assert.equal(ensureCharacterInventory(next).find(i=>i.id===torch.id)?.carryState,'held');
 const stowed=changeOrdinaryHeldItem({...actor,...drawn},torch.id,false);assert.ok(stowed);assert.equal(stowed.freeHands,1);
 assert.equal(changeOrdinaryHeldItem(actor,'unknown',true),null);
}


import {battleMedicineToolkit,combatToolkitCheck} from '../src/lib/rules/integration/combatToolkits';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
{
 const pc=createStarterRoster(1).find(p=>p.id==='iconic-kyra')!;
 const inventory=ensureCharacterInventory(pc),kit=inventory.find(i=>i.equipmentSourceId==='equipment:s1vB3HdXjMigYAnY')!;
 assert.ok(kit);
 const projected={...pc,inventory:inventory.map(i=>i.id===kit.id?{...i,carryState:'worn' as const}:i)};
 const actor={id:'comb-pc-'+pc.id,side:'pc',level:pc.level,skills:Object.fromEntries(Object.entries(pc.skills).map(([k,v])=>[k,v.modifier])),skillRanks:Object.fromEntries(Object.entries(pc.skills).map(([k,v])=>[k,v.profRank])),playerAttributes:pc.attributes,conditions:[],weapons:[],heldWeaponHands:{},shieldHeld:false,carriedItems:ordinaryCombatItems(projected),feats:[]} as unknown as import('../src/types/pf2e').Combatant;
 assert.equal(battleMedicineToolkit(actor)?.sourceId,kit.equipmentSourceId);
 assert.equal(battleMedicineToolkit({...actor,heldWeaponHands:{weapon:2}}),undefined);
 assert.equal(changeOrdinaryHeldItem(actor,kit.id,true),null);
 assert.equal(combatCarrySettlement(actor)?.ordinary.some(i=>i.itemId===kit.id),false);
 const stowed={...projected,inventory:projected.inventory.map(i=>i.id===kit.id?{...i,carryState:'stowed' as const}:i)};
 const stowedActor={...actor,carriedItems:ordinaryCombatItems(stowed)};
 assert.equal(battleMedicineToolkit(stowedActor),undefined);
 const drawn=changeOrdinaryHeldItem(stowedActor,kit.id,true);assert.ok(drawn);
 assert.equal(battleMedicineToolkit({...stowedActor,...drawn})?.sourceId,kit.equipmentSourceId);
 const expanded={...projected,inventory:projected.inventory.map(i=>i.id===kit.id?{...i,name:"Healer's Toolkit (Expanded)",equipmentSourceId:'equipment:SGkOHFyBbzWdBk8D'}:i),equipment:projected.equipment.map(n=>n===kit.name?"Healer's Toolkit (Expanded)":n)};
 const improved={...actor,carriedItems:ordinaryCombatItems(expanded)};
 assert.equal(combatToolkitCheck(improved,'medicine',battleMedicineToolkit(improved)!),pc.skills.medicine.modifier+1);
}
