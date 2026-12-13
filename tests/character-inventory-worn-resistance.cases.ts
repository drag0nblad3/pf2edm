import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem,ensureCharacterInventory,setInventoryItemInvested} from '../src/lib/inventoryState';
import {ordinaryCombatItems,changeOrdinaryHeldItem} from '../src/lib/combatCarriedItems';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {wornEquipmentResistances} from '../src/lib/rules/integration/wornResistanceEquipment';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import type {Combatant} from '../src/types/pf2e';

for(const [id,type] of [['equipment:99B5wzvBZ8jZ4Ie7','fire'],['equipment:azZNewz2sEWwZwtZ','mental']] as const){
 const source=lookupEquipment(id)!;
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});
 assert.ok(acquired.ok);
 const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 assert.equal(ordinaryCombatItems(acquired.sheet).some(i=>i.wornResistanceSourceId===id),false);
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);
 assert.ok(invested.ok);
 const carriedItems=ordinaryCombatItems(invested.sheet),link=carriedItems.find(i=>i.wornResistanceSourceId===id)!;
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
 assert.equal(ordinaryCombatItems(removed.sheet).some(i=>i.wornResistanceSourceId===id),false);
}
console.log('Worn resistance equipment: source ownership, investment, damage mitigation and strongest stacking.');
