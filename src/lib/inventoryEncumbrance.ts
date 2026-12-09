import type { CharacterSheet, ConditionInstance } from '../types/pf2e';
import { computeBulkTotals,ensureCharacterInventory,normItemName } from './inventorySynthesis';
import { lookupEquipment } from './equipmentCompendium';
export const INVENTORY_BULK_SOURCE='inventory:encumbrance';
export function inventoryEncumbrance(pc:CharacterSheet):ConditionInstance|undefined {
 if(!pc.inventory?.length||!Number.isFinite(pc.attributes.str)||pc.size&&pc.size!=='small'&&pc.size!=='medium')return;
 // These effects alter capacity or item Bulk and are not covered by this projection.
 if(pc.feats.some(f=>/hefty hauler|titan wrestler|incredible investiture/i.test(f.name))||pc.specials.some(s=>/bulk|carrying capacity/i.test(s)))return;
 const items=ensureCharacterInventory(pc);
 if(items.some(i=>i.carryState!=='dropped'&&(i.bulk===undefined||!Number.isFinite(i.bulk)||!Number.isSafeInteger(i.quantity)||i.quantity<1)))return;
 // Only certified item Bulk: a source-pinned matching record or a custom
 // entry with an explicit Bulk observation (not an inferred legacy default).
 const verified=items.filter(i=>i.carryState!=='dropped').every(i=>{
  if(i.bulkVerified===true)return true;
  const rec=i.equipmentSourceId?lookupEquipment(i.equipmentSourceId):undefined;
  return !!rec&&normItemName(rec.n)===normItemName(i.name)&&rec.bulk!==undefined;
 });
 if(!verified)return;
 if(!computeBulkTotals(items,pc.attributes.str).isEncumbered)return;
 return {name:'Encumbered',sourceId:INVENTORY_BULK_SOURCE,applicationId:pc.id};
}
