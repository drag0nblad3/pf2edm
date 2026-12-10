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

