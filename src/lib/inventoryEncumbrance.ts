import type { CharacterSheet, ConditionInstance } from '../types/pf2e';
import { computeBulkTotals,ensureCharacterInventory,normItemName,parseCompendiumBulk } from './inventorySynthesis';
import { lookupEquipment } from './equipmentCompendium';
import { defaultAncestrySize } from './rules/combat/gridGeometry';
export const INVENTORY_BULK_SOURCE='inventory:encumbrance';
export function inventoryEncumbrance(pc:CharacterSheet):ConditionInstance|undefined {
 const size=pc.size??defaultAncestrySize(pc.ancestry);
 if(!pc.inventory?.length||!Number.isFinite(pc.attributes.str)||(size!=='Small'&&size!=='Medium'))return;
 // These effects alter capacity or item Bulk and are not covered by this projection.
 if(pc.feats.some(f=>/hefty hauler|expeditious search|bulk/i.test(f.name))||pc.specials.some(s=>/bulk|carrying capacity/i.test(s)))return;
 const items=ensureCharacterInventory(pc);
 // A spent linked consumable can retain a zero-quantity row until settlement.
 // Reject invalid quantities, but do not require Bulk evidence for absent stock.
 const carried=items.filter(i=>i.carryState!=='dropped');
 if(carried.some(i=>!Number.isSafeInteger(i.quantity)||i.quantity<0||i.quantity===0&&!i.linkedConsumableId))return;
 const present=carried.filter(i=>i.quantity>0);
 if(present.some(i=>i.bulk===undefined||!Number.isFinite(i.bulk)||i.bulk<0))return;
 // Only certified item Bulk: a source-pinned matching record or a custom
 // entry with an explicit Bulk observation (not an inferred legacy default).
 const verified=present.every(i=>{
  if(i.bulkVerified===true)return true;
  const rec=i.equipmentSourceId?lookupEquipment(i.equipmentSourceId):undefined;
  return !!rec&&normItemName(rec.n)===normItemName(i.name)&&rec.bulk!==undefined&&i.bulk===parseCompendiumBulk(rec.bulk);
 });
 if(!verified)return;
 if(!computeBulkTotals(present,pc.attributes.str).isEncumbered)return;
 return {name:'Encumbered',sourceId:INVENTORY_BULK_SOURCE,applicationId:pc.id};
}
