import {ownsPublishedFeat} from './rules/imports/ownedRuleAdmission';
import {ownsBeastOfBurden} from './ancestryCombatPassives';
import {weightlessItems} from './rules/effects/compiledUtilityOils';
import {regimentArmorBulk} from './inventoryArmor';
import {ownsAdrenalineRush,adrenalineRushCapacity} from './playerBarbarianRules';
import type { CharacterSheet, Combatant, ConditionInstance, InventoryItemEntry } from '../types/pf2e';
import {reviewedMutagenBulkReduction} from './rules/integration/reviewedMutagenLifecycle';
import { computeBulkTotals,ensureCharacterInventory,normItemName,recordedCompendiumBulk,wornCapacityIssue } from './inventorySynthesis';
import {containerRule,containerCapacityIssue,ordinaryItemDrawable,ownsPackRat,packedDrinkItem} from './inventoryContainers';
import { ownsWarpriestArmor } from './reviewedArmorRanks';
import { lookupEquipment } from './equipmentCompendium';
import { lookupCompendiumFeat } from './pf2eRulesCompendium';
import { defaultAncestrySize,normalizeCreatureSize,type CreatureSize } from './rules/combat/gridGeometry';
export const INVENTORY_BULK_SOURCE='inventory:encumbrance';

/** One projection feeds both the roster and encounter condition. Estimates
 * are visible but cannot authorize a mechanical condition. Item size and
 * unsupported capacity effects remain explicit blockers. */
export function characterBulkProjection(pc:CharacterSheet,items:readonly InventoryItemEntry[]=ensureCharacterInventory(pc)){
 const size=normalizeCreatureSize(pc.size)??defaultAncestrySize(pc.ancestry);
 const hefty=lookupCompendiumFeat('Hefty Hauler');
 const heft=pc.feats.filter(f=>f.name.trim().toLowerCase()==='hefty hauler');
 const owned=hefty?.sourceId&&heft.length===1&&heft[0].publishedFeatSourceId===hefty.sourceId&&heft[0].level>=hefty.l&&heft[0].level<=pc.level&&['Skill','General'].includes(heft[0].category)&&/bulk limits by 2/i.test(hefty.d);
 const carried=items.filter(i=>i.carryState!=='dropped');
 const present=carried.filter(i=>i.quantity>0);
 const warpriest=ownsWarpriestArmor(pc.className,pc.subclass,pc.level,pc.feats);
 const bulkItems=weightlessItems(pc.persistentConditions,present).map(i=>{
  const regiment=regimentArmorBulk(pc,i);
  if(regiment!==undefined)return {...i,bulk:regiment};
  return warpriest&&i.category==='armor'&&i.carryState==='worn'&&i.bulk!==undefined&&i.bulk>=2?{...i,bulk:i.bulk-1}:i;
 });
 const rageOwner={...pc,side:'pc' as const,conditions:pc.persistentConditions??[]};
 const rageCapacity=adrenalineRushCapacity(rageOwner);
 const beastBonus=ownsBeastOfBurden(pc)?4:0;
 const traveler=ownsPublishedFeat(rageOwner,'feats:aznyI5mfMdEFSDr8',['Ancestry']);
 const baseCapacity=(owned?2:0)+beastBonus+(traveler?1:0);
 const bulk=computeBulkTotals(bulkItems,Number.isFinite(pc.attributes.str)?pc.attributes.str:0,baseCapacity+rageCapacity,size,reviewedMutagenBulkReduction(pc.persistentConditions??[]));
 let issue:string|undefined;
 if(!pc.inventory||!Number.isFinite(pc.attributes.str))issue='Structured inventory or Strength not recorded.';
 else if(pc.size&&!normalizeCreatureSize(pc.size))issue='Creature size is invalid.';
 else if(size!=='Small'&&size!=='Medium'&&present.some(i=>i.category==='container'||i.containerId))issue='Size-specific container capacity and relief are not verified.';
 else if(heft.length&&!owned)issue='Hefty Hauler acquisition is not verified.';
 else if(pc.feats.some(f=>f.name.toLowerCase()==="warpriest's armor")&&!warpriest)issue='Warpriest armor Bulk adjustment is not verified.';
 else if(pc.feats.some(f=>f.name.trim().toLowerCase()!=='hefty hauler'&&/bulk|hardy traveler|adrenaline rush|dreadnought subjectivity/i.test(f.name)&&!(f.name.trim().toLowerCase()==='adrenaline rush'&&ownsAdrenalineRush({...rageOwner,feats:[f]})))||pc.specials.some(s=>/bulk|carrying capacity/i.test(s))||wornCapacityIssue(present))issue='Additional carrying-capacity effects are not verified.';
 else if(carried.some(i=>!Number.isSafeInteger(i.quantity)||i.quantity<0||i.quantity===0&&!i.linkedConsumableId))issue='Invalid carried quantity.';
 else if(present.some(i=>i.bulk===undefined||!Number.isFinite(i.bulk)||i.bulk<0))issue='Bulk is missing or invalid.';
 else if(!present.every(i=>{
  if(i.bulkVerified===true)return true;
  const rec=i.equipmentSourceId?lookupEquipment(i.equipmentSourceId):undefined;
  return !!rec&&normItemName(rec.n)===normItemName(i.name)&&i.bulk===recordedCompendiumBulk(rec.bulk);
 }))issue='One or more carried items lack verified Bulk.';
 return {bulk,issue,bulkItems,capacityBonus:baseCapacity};
}
export function inventoryEncumbrance(pc:CharacterSheet):ConditionInstance|undefined {
 const {bulk,issue}=characterBulkProjection(pc);
 if(issue||!bulk.isEncumbered)return;
 return {name:'Encumbered',sourceId:INVENTORY_BULK_SOURCE,applicationId:pc.id};
}

/** Verified starting inventory for quantity and ordinary unpacking updates.
 * Physical throws remain unsupported. */
export interface CombatBulkBasis {
 ownerId:string;size:CreatureSize;strength:number;capacityBonus:number;
 items:InventoryItemEntry[];
 stock:{id:string;name:string;quantity:number;used:number}[];
}
export function combatBulkBasis(pc:CharacterSheet):CombatBulkBasis|undefined{
 const size=normalizeCreatureSize(pc.size)??defaultAncestrySize(pc.ancestry);
 const {issue,bulkItems,capacityBonus}=characterBulkProjection(pc);
 if(issue||bulkItems.some(i=>i.containerId&&!i.linkedConsumableId&&!ordinaryItemDrawable(i)&&!i.linkedWeaponId&&!i.linkedShield)||pc.weapons.some(w=>w.traits.some(t=>/^thrown\b/i.test(t))))return;
 const packed=bulkItems.filter(i=>i.containerId);
 if(packed.some(i=>{const c=bulkItems.find(b=>b.id===i.containerId);return !c||!containerRule(c)||c.containerId||containerCapacityIssue(bulkItems,c.id,ownsPackRat(pc));}))return;
 const ids=bulkItems.flatMap(i=>i.linkedConsumableId?[i.linkedConsumableId]:[]);
 if(!ids.length&&!packed.some(i=>ordinaryItemDrawable(i)||i.linkedWeaponId||i.linkedShield)&&!ownsAdrenalineRush({...pc,side:'pc'})||new Set(ids).size!==ids.length)return;
 const stock=ids.map(id=>pc.consumables.filter(c=>c.id===id));
 if(stock.some(matches=>matches.length!==1))return;
 const records=stock.map(([c])=>({id:c.id,name:c.name,quantity:c.quantity,used:c.usedThisSession}));
 if(records.some(c=>!Number.isSafeInteger(c.quantity)||!Number.isSafeInteger(c.used)||c.used<0||c.quantity<c.used))return;
 return {ownerId:pc.id,size,strength:pc.attributes.str,capacityBonus,items:bulkItems.map(i=>({...i})),stock:records};
}
export function liveCombatBulk(actor:Combatant,basis=actor.combatBulkBasis){
 if(!basis||actor.side!=='pc'||actor.masterCombatantId||actor.sourceCharacterId!==basis.ownerId||actor.size!==basis.size||actor.playerAttributes?.str!==basis.strength)return;
 const remaining=new Map<string,number>();
 for(const initial of basis.stock){
  const matches=actor.consumables?.filter(c=>c.id===initial.id)??[];
  if(matches.length!==1)return;
  const c=matches[0];
  if(c.name!==initial.name||c.quantity!==initial.quantity||!Number.isSafeInteger(c.usedThisSession)||c.usedThisSession<initial.used||c.usedThisSession>initial.quantity)return;
  remaining.set(c.id,c.quantity-c.usedThisSession);
 }
 const lent=new Set(actor.carriedItems?.filter(i=>i.borrowed).map(i=>i.id)),taken=actor.unpackedItemIds??[],unpacked=Array.isArray(taken)?taken.filter(id=>!lent.has(id)):taken;
 if(!Array.isArray(unpacked)||new Set(unpacked).size!==unpacked.length||unpacked.some(id=>!basis.items.some(i=>i.id===id&&i.containerId&&(ordinaryItemDrawable(i)||i.linkedWeaponId||i.linkedShield||packedDrinkItem(i)&&actor.carriedItems?.some(c=>c.id===i.id&&c.consumableId===i.linkedConsumableId&&c.initialContainerId===i.containerId&&c.drawAllowed)))))return;
 const items=basis.items.map(i=>{
  const quantity=i.linkedConsumableId?remaining.get(i.linkedConsumableId)??i.quantity:i.quantity;
  const stack=actor.carriedItems?.find(x=>x.id===i.id&&x.packedDoseStack&&x.initialContainerId===i.containerId&&x.consumableId===i.linkedConsumableId);
  // The quantity is still the whole stock. containerLoad subtracts exactly
  // one held dose, never all remaining doses.
  if(stack&&packedDrinkItem(i))return {...i,quantity,carryState:actor.heldItemHands?.[i.id]?'held' as const:'stowed' as const};
  return {...i,quantity,...(unpacked.includes(i.id)?{containerId:undefined,carryState:(i.linkedWeaponId?actor.heldWeaponHands?.[i.linkedWeaponId]:i.linkedShield?actor.shieldHeld:actor.heldItemHands?.[i.id])?'held' as const:'stowed' as const}:{})};
 }).filter(i=>i.quantity>0);
 return computeBulkTotals(items,basis.strength,basis.capacityBonus+adrenalineRushCapacity(actor),basis.size,reviewedMutagenBulkReduction(actor.conditions));
}
/** Crossing the ordinary encumbrance threshold only changes the owned
 * Encumbered condition. Never drop, destroy, transfer, or unhold items.
 * Above-maximum admission is a separate inventory-capacity policy. */
export function reconcileCombatInventoryBulk(actor:Combatant):Combatant{
 const bulk=liveCombatBulk(actor);
 if(!bulk)return actor;
 const current=actor.conditions.filter(c=>c.sourceId===INVENTORY_BULK_SOURCE&&c.name==='Encumbered');
 if(bulk.isEncumbered&&current.length===1&&current[0].applicationId===actor.sourceCharacterId||!bulk.isEncumbered&&current.length===0)return actor;
 const conditions=actor.conditions.filter(c=>!(c.name==='Encumbered'&&c.sourceId===INVENTORY_BULK_SOURCE));
 if(bulk.isEncumbered)conditions.push({name:'Encumbered',sourceId:INVENTORY_BULK_SOURCE,applicationId:actor.sourceCharacterId});
 return {...actor,conditions};
}

/** Require a verified Small/Medium load that stays within maximum capacity
 * even if unpacked. Ordinary encumbrance remains legal and never forces item
 * disposal. Above-maximum loads require separate capacity review. */
export function canApplyCognitiveMutagen(actor:Combatant):boolean{
 const basis=actor.combatBulkBasis;
 if(!basis||!liveCombatBulk(actor)||!['Small','Medium'].includes(basis.size))return false;
 const unpacked=basis.items.map(i=>({...i,containerId:undefined}));
 return !computeBulkTotals(unpacked,basis.strength,basis.capacityBonus,basis.size,{encumbered:2,maximum:4}).isOverloaded;
}
