import {isSpecialAmmunition} from './rules/effects/compiledAmmunition';
import {isActivityItem} from './rules/effects/compiledItemActivities';
import {isUtilityOil} from './rules/effects/compiledUtilityOils';
import {isCoatingDose} from './rules/effects/compiledCoatings';
import {conditionCounteractDose} from './rules/integration/conditionCounteractDose';
import {externalRemedy} from './rules/integration/externalRemedyDefinitions';
import {objectItemReview} from './compendium/reviewedObjectItems';
import {preventiveDoseEffect} from './rules/integration/timedConsumableEffects';
import {isVoidHealingOilSource,publishedHealingActivationBound} from './rules/integration/healingConsumableAdmission';
import type { CharacterSheet, InventoryItemEntry } from '../types/pf2e';
import { lookupEquipment } from './equipmentCompendium';
import {inscriptionOf,spellCards} from './rules/effects/inscribedItems';
import {ordinaryStaffSource} from './rules/spellcasting/staffEquipment';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
/** Reviewed source identities from the bundled equipment archive:
 * Backpack (4 Bulk / first 2 excluded), Sack (8 Bulk), Spacious Pouch I–IV.
 * No name-only matching, no relief from unknown or overloaded containers. */
const rules:Record<string,{capacity:number;relief:number;wornRelief?:boolean;unwornShell?:number;mundane?:boolean}>={
 'equipment:3lgwjrFEsQVKzhh7':{capacity:40,relief:20,wornRelief:true,unwornShell:1,mundane:true},
 'equipment:DujblC14ytJEZMaz':{capacity:80,relief:0,mundane:true},
 'equipment:jaEEvuQ32GjAa8jy':{capacity:250,relief:250},
 'equipment:JBMBaN9dZLytfFLQ':{capacity:500,relief:500},
 'equipment:jkb2WNby4mjcYqq9':{capacity:1000,relief:1000},
 'equipment:34DA4rFy7bduRAld':{capacity:1500,relief:1500},
};
const packRatRevision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
/** Pack Rat (feats:hc4lWhWekIVb0wjL): +50% Bulk capacity for mundane storage containers. */
export function ownsPackRat(pc?:Partial<Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>>&{playerAncestry?:string;playerHeritage?:string}):boolean{
 const ancestry=pc?.ancestry??pc?.playerAncestry??'';
 const heritage=pc?.heritage??pc?.playerHeritage??'';
 return !!pc&&!!pc.feats&&typeof pc.level==='number'&&matchesAncestryFeat(['ratfolk'],ancestry,heritage)&&!!ownedFixedAncestrySource(pc.feats,pc.level,{feat:'Pack Rat',sourceId:'feats:hc4lWhWekIVb0wjL'},packRatRevision);
}
export function containerRule(item:InventoryItemEntry,packRat=false){
 const id=item.equipmentSourceId;
 const base=item.category==='container'&&item.quantity===1&&id&&lookupEquipment(id)?.n===item.name?rules[id]:undefined;
 return base&&packRat&&base.mundane?{...base,capacity:Math.floor(base.capacity*1.5)}:base;
}
export function itemLightBulk(i:InventoryItemEntry){
 return Number.isFinite(i.bulk)&&Number.isSafeInteger(i.quantity)&&i.quantity>0?Math.max(0,Math.round(i.bulk!*10))*i.quantity:0;
}
export function containerLoad(items:readonly InventoryItemEntry[],id:string){
 const entries=items.filter(i=>i.containerId===id&&(i.carryState==='stowed'||i.carryState==='held'&&packedDrinkItem(i))).map(i=>i.carryState==='held'?{...i,quantity:i.quantity-1}:i).filter(i=>i.quantity>0);
 return {light:entries.reduce((n,i)=>n+itemLightBulk(i),0),unknown:entries.some(i=>i.bulk===undefined||!Number.isFinite(i.bulk))};
}
export function containerBulkAdjustment(items:readonly InventoryItemEntry[],packRat=false){
 let adjustment=0;
 for(const item of items){
  const rule=containerRule(item,packRat);
  if(!rule||item.carryState==='dropped'||item.containerId)continue;
  const load=containerLoad(items,item.id);
  if(rule.unwornShell!==undefined&&item.carryState!=='worn')adjustment+=Math.max(0,rule.unwornShell-itemLightBulk(item));
  if(!load.unknown&&load.light<=rule.capacity&&(!rule.wornRelief||item.carryState==='worn'))adjustment-=Math.min(load.light,rule.relief);
 }
 return adjustment;
}
/** Reserve the return slot for each drawn dose of a partially packed stack.
 * Actual carried Bulk still reflects only physically packed units. */
export function containerReservedCapacityIssue(items:readonly InventoryItemEntry[],id:string,packRat=false){
 return containerCapacityIssue(items.map(i=>i.containerId===id&&i.carryState==='held'&&packedDrinkItem(i)?{...i,carryState:'stowed' as const}:i),id,packRat);
}
export function containerCapacityIssue(items:readonly InventoryItemEntry[],id:string,packRat=false):string|undefined{
 const item=items.find(i=>i.id===id);
 if(!item)return 'Container is missing.';
 const rule=containerRule(item,packRat);
 if(!rule)return;
 const load=containerLoad(items,id);
 if(load.unknown)return 'Record the Bulk of packed equipment first.';
 if(load.light>rule.capacity)return 'Container capacity exceeded ('+load.light/10+' / '+rule.capacity/10+' Bulk).';
 if(item.equipmentSourceId==='equipment:DujblC14ytJEZMaz'&&item.carryState==='worn'&&load.light>20)return 'A worn sack cannot contain more than 2 Bulk.';
}

/** Only ordinary single items currently have native Draw/Stow operations.
 * Linked weapons, shields and consumable stacks have distinct action paths. */
export function ordinaryItemDrawable(i:InventoryItemEntry){
 return i.quantity===1&&!i.invested&&!i.linkedWeaponId&&!i.linkedShield&&!i.linkedConsumableId&&(!['armor','weapon','shield','consumable'].includes(i.category)||i.category==='consumable'&&(!!inscriptionOf(i.equipmentSourceId)?.daily||!!spellCards(i.equipmentSourceId))||i.category==='weapon'&&!i.containerId&&!!ordinaryStaffSource(i));
}

/** Structural eligibility for unpacking a drink dose. The caller must
 * independently establish potion/elixir identity, stock and accessible parent.
 * Used by the live Bulk projection only with an authoritative carried link. */
export function packedDrinkItem(i:InventoryItemEntry){
 return i.category==='consumable'&&!!i.linkedConsumableId&&!!i.containerId&&(i.carryState==='stowed'||i.carryState==='held')&&Number.isSafeInteger(i.quantity)&&i.quantity>=1&&i.hands===1&&!i.invested;
}

/** Exact owned non-transient drink stock. Inventory state and the combat
 * projection agree that holding a linked drink stack holds only one dose. */
export function ownedDrinkStack(pc:Pick<CharacterSheet,'consumables'>,i:InventoryItemEntry){
 if(i.category!=='consumable'||!i.linkedConsumableId||!Number.isSafeInteger(i.quantity)||i.quantity<1||i.invested)return false;
 const matches=pc.consumables.filter(c=>c.id===i.linkedConsumableId),c=matches[0];
 return matches.length===1&&(c.category==='potion'||c.category==='elixir'||c.category==='scroll'&&!!c.scrollSpell||c.category==='bomb'&&!!c.equipmentSourceId&&!c.riderManual&&!!c.damageFormula||c.category==='other'&&(!!objectItemReview(c.equipmentSourceId)||!!preventiveDoseEffect(c)||!!externalRemedy(c)||isCoatingDose(c)||isSpecialAmmunition(c)||isActivityItem(c)||isUtilityOil(c)||!!conditionCounteractDose(c)||isVoidHealingOilSource(c)&&publishedHealingActivationBound(c)))&&!c.infused&&!c.quickAlchemyExpiry&&
  Number.isSafeInteger(c.quantity)&&Number.isSafeInteger(c.usedThisSession)&&c.usedThisSession>=0&&c.quantity-c.usedThisSession===i.quantity;
}

/** Shared destinations for the roster's acquisition and repacking controls. */
export function inventoryStorageOptions(items:readonly InventoryItemEntry[]){
 return items.filter(i=>i.category==='container'&&i.quantity===1&&i.carryState!=='dropped'&&!i.containerId)
  .map(i=>{const load=containerLoad(items,i.id),rule=containerRule(i),duplicate=items.filter(x=>x.category==='container'&&x.name===i.name).length>1;
   const capacity=rule&&i.equipmentSourceId==='equipment:DujblC14ytJEZMaz'&&i.carryState==='worn'?20:rule?.capacity;
   return {id:i.id,label:i.name+(duplicate?' ('+i.id.slice(-6)+')':'')+' · '+(load.unknown?'unknown':String(load.light/10))+(capacity===undefined?' Bulk (capacity unverified)':' / '+capacity/10+' Bulk')};});
}

export interface AncestryBodyStorageProfile {
  sourceId: string;
  feat: string;
  maxItems: number;
  maxLightBulkEach: number;
  maxCoins?: number;
  storeInteractActions: number;
  emptyActionCost?: 1;
  seekStealDcCircumstanceBonus?: number;
  drawAndStrikeOneAction?: boolean;
  impedesSpeechWhenFilled?: boolean;
  cleansItemsOnEmpty?: boolean;
  nonPreciousMaxHours?: number;
  nonPreciousCondition?: 'Clumsy 1';
}
type StorageOwner=Partial<Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>>&{playerAncestry?:string;playerHeritage?:string};
export function ancestryBodyStorageProfiles(pc?:StorageOwner):AncestryBodyStorageProfile[]{
  const ancestry=pc?.ancestry??pc?.playerAncestry??'';
  const heritage=pc?.heritage??pc?.playerHeritage??'';
  if(!pc?.feats||typeof pc.level!=='number')return [];
  const out:AncestryBodyStorageProfile[]=[];
  if(matchesAncestryFeat(['android'],ancestry,heritage)&&ownedFixedAncestrySource(pc.feats,pc.level,{feat:'Internal Compartment',sourceId:'feats:upMcjxPDgNOLuu7N'},packRatRevision)){
    out.push({sourceId:'feats:upMcjxPDgNOLuu7N',feat:'Internal Compartment',maxItems:1,maxLightBulkEach:1,storeInteractActions:3,seekStealDcCircumstanceBonus:4,drawAndStrikeOneAction:true});
  }
  if(heritage.trim().toLowerCase()==='dragonscaled kobold'&&matchesAncestryFeat(['kobold'],ancestry,heritage)&&ownedFixedAncestrySource(pc.feats,pc.level,{feat:"Hoarder's Craw",sourceId:'feats:nJTQIUGjzZcDsBHw'},packRatRevision)){
    out.push({sourceId:'feats:nJTQIUGjzZcDsBHw',feat:"Hoarder's Craw",maxItems:1,maxLightBulkEach:1,maxCoins:100,storeInteractActions:1,nonPreciousMaxHours:1,nonPreciousCondition:'Clumsy 1'});
  }
  if(matchesAncestryFeat(['nagaji'],ancestry,heritage)&&ownedFixedAncestrySource(pc.feats,pc.level,{feat:'Throat Pocket',sourceId:'feats:XVrpC00xqwm9mO9W'},packRatRevision)){
    out.push({sourceId:'feats:XVrpC00xqwm9mO9W',feat:'Throat Pocket',maxItems:4,maxLightBulkEach:1,storeInteractActions:1,emptyActionCost:1,impedesSpeechWhenFilled:true,cleansItemsOnEmpty:true});
  }
  if(matchesAncestryFeat(['ratfolk'],ancestry,heritage)&&ownedFixedAncestrySource(pc.feats,pc.level,{feat:'Cheek Pouches',sourceId:'feats:Pox93XMBaFmeLIDM'},packRatRevision)){
    out.push({sourceId:'feats:Pox93XMBaFmeLIDM',feat:'Cheek Pouches',maxItems:4,maxLightBulkEach:1,storeInteractActions:1,emptyActionCost:1,impedesSpeechWhenFilled:true});
  }
  return out;
}
