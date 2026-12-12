import type {CharacterSheet,ConsumableItem} from '../types/pf2e';
import {lookupEquipment,lookupEquipmentByName,equipmentUnitPrice} from './equipmentCompendium';
import {ensureCharacterInventory} from './inventorySynthesis';

/** Ammunition Tracking campaigns spend carried arrows, bolts and sling bullets
 * from the expedition's exact consumable ledger, like torch fuel. Each owned,
 * undropped ammunition entry becomes one linked consumable stack, so encounter
 * spending, session settlement and inventory quantities stay one record.
 * Idempotent; campaigns without tracking never call this. */
export function linkAmmunitionStock(pc:CharacterSheet):CharacterSheet{
 const items=ensureCharacterInventory(pc),added:ConsumableItem[]=[];
 const linked=items.map(entry=>{
  if(entry.linkedConsumableId||entry.linkedWeaponId||entry.linkedShield||entry.carryState==='dropped'||!Number.isSafeInteger(entry.quantity)||entry.quantity<1)return entry;
  const source=entry.equipmentSourceId?lookupEquipment(entry.equipmentSourceId):lookupEquipmentByName(entry.name);
  if(source?.type!=='ammo'||!source.baseItem)return entry;
  const id='ammo-'+entry.id;
  if(pc.consumables.some(c=>c.id===id))return entry;
  added.push({id,name:entry.name,equipmentSourceId:source.id,quantity:entry.quantity,usedThisSession:0,category:'other',priceGp:equipmentUnitPrice(source),itemLevel:source.l,traits:source.t});
  return {...entry,equipmentSourceId:source.id,linkedConsumableId:id,category:'consumable' as const};
 });
 if(!added.length)return pc;
 const next={...pc,inventory:linked,consumables:[...pc.consumables,...added]};
 return {...next,inventory:ensureCharacterInventory(next)};
}
