import type { CharacterSheet, ConditionInstance, InventoryItemEntry } from '../types/pf2e';
import { computeBulkTotals,ensureCharacterInventory,normItemName,recordedCompendiumBulk } from './inventorySynthesis';
import { ownsWarpriestArmor } from './reviewedArmorRanks';
import { lookupEquipment } from './equipmentCompendium';
import { lookupCompendiumFeat } from './pf2eRulesCompendium';
import { defaultAncestrySize } from './rules/combat/gridGeometry';
export const INVENTORY_BULK_SOURCE='inventory:encumbrance';

/** One projection feeds both the roster and encounter condition. Estimates
 * are visible but cannot authorize a mechanical condition. Item size and
 * unsupported capacity effects remain explicit blockers. */
export function characterBulkProjection(pc:CharacterSheet,items:readonly InventoryItemEntry[]=ensureCharacterInventory(pc)){
 const size=pc.size??defaultAncestrySize(pc.ancestry);
 const hefty=lookupCompendiumFeat('Hefty Hauler');
 const heft=pc.feats.filter(f=>f.name.trim().toLowerCase()==='hefty hauler');
 const owned=hefty?.sourceId&&heft.length===1&&heft[0].publishedFeatSourceId===hefty.sourceId&&heft[0].level>=hefty.l&&heft[0].level<=pc.level&&['Skill','General'].includes(heft[0].category)&&/bulk limits by 2/i.test(hefty.d);
 const carried=items.filter(i=>i.carryState!=='dropped');
 const present=carried.filter(i=>i.quantity>0);
 const warpriest=ownsWarpriestArmor(pc.className,pc.subclass,pc.level,pc.feats);
 const bulkItems=warpriest?present.map(i=>i.category==='armor'&&i.carryState==='worn'&&i.bulk!==undefined&&i.bulk>=2?{...i,bulk:i.bulk-1}:i):present;
 const bulk=computeBulkTotals(bulkItems,Number.isFinite(pc.attributes.str)?pc.attributes.str:0,owned?2:0);
 let issue:string|undefined;
 if(!pc.inventory||!Number.isFinite(pc.attributes.str))issue='Structured inventory or Strength not recorded.';
 else if(size!=='Small'&&size!=='Medium')issue='Size-specific item Bulk conversion not verified.';
 else if(heft.length&&!owned)issue='Hefty Hauler acquisition is not verified.';
 else if(pc.feats.some(f=>f.name.toLowerCase()==="warpriest's armor")&&!warpriest)issue='Warpriest armor Bulk adjustment is not verified.';
 else if(pc.feats.some(f=>f.name.trim().toLowerCase()!=='hefty hauler'&&/bulk|hardy traveler|adrenaline rush|dreadnought subjectivity/i.test(f.name))||pc.specials.some(s=>/bulk|carrying capacity/i.test(s))||present.some(i=>i.carryState==='worn'&&/lifting belt/i.test(i.name)))issue='Additional carrying-capacity effects are not verified.';
 else if(carried.some(i=>!Number.isSafeInteger(i.quantity)||i.quantity<0||i.quantity===0&&!i.linkedConsumableId))issue='Invalid carried quantity.';
 else if(present.some(i=>i.bulk===undefined||!Number.isFinite(i.bulk)||i.bulk<0))issue='Bulk is missing or invalid.';
 else if(!present.every(i=>{
  if(i.bulkVerified===true)return true;
  const rec=i.equipmentSourceId?lookupEquipment(i.equipmentSourceId):undefined;
  return !!rec&&normItemName(rec.n)===normItemName(i.name)&&i.bulk===recordedCompendiumBulk(rec.bulk);
 }))issue='One or more carried items lack verified Bulk.';
 return {bulk,issue};
}
export function inventoryEncumbrance(pc:CharacterSheet):ConditionInstance|undefined {
 const {bulk,issue}=characterBulkProjection(pc);
 if(issue||!bulk.isEncumbered)return;
 return {name:'Encumbered',sourceId:INVENTORY_BULK_SOURCE,applicationId:pc.id};
}
