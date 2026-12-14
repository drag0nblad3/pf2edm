import type {CharacterSheet} from '../../../types/pf2e';
import {ADVENTURERS_KIT_ID,ADVENTURERS_KIT_NAME} from '../../../data/campaigns/adventurersKit';
import {ensureCharacterInventory,normItemName} from '../../inventorySynthesis';
import {accessibleInventoryItem} from '../../equipmentToolkits';

/** The kit replaces ordinary tool ownership, not checks, hands, restrictions or
 * higher-grade item bonuses. Use the actual owned instance and its storage. */
export function ownedAdventurersKit(pc:CharacterSheet){
 if(!Array.isArray(pc.equipment)||!Array.isArray(pc.weapons)||!Array.isArray(pc.consumables))return;
 const items=ensureCharacterInventory(pc);
 return items.find(i=>i.equipmentSourceId===ADVENTURERS_KIT_ID&&normItemName(i.name)===normItemName(ADVENTURERS_KIT_NAME)&&
  i.category==='adventuring'&&!i.linkedWeaponId&&!i.linkedShield&&!i.linkedConsumableId&&
  items.filter(j=>j.id===i.id).length===1&&accessibleInventoryItem(items,i));
}
