import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import type {CharacterSheet,ConditionInstance,ConsumableItem,InventoryItemEntry} from '../../../types/pf2e';
import type {DegreeAdjustment} from '../resolution/checks';
import type {NumericModifier} from '../resolution/modifiers';
import {itemEntries} from '../imports/compiledEntries';

export const ITEM_UTILITY='item.utility';
/** An oil for an object outside battle: a lock about to be picked, a carried
 * item, or a damaged shield. */
export type UtilityOil={seconds:number}&({on:'lock';bonus:number}|{on:'item';maxBulk:number});
const oils=new Map<string,UtilityOil>(itemEntries.flatMap((entry):[string,UtilityOil][]=>{
 const effect=entry.actions[0]?.effects[0];
 if(effect?.type!==ITEM_UTILITY)return [];
 const {target,seconds,statusBonus,maxBulk}=effect.data,positive=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>0;
 if(entry.actions[0].effects.length===1&&positive(seconds)){
  if(target==='lock'&&positive(statusBonus))return [[entry.sourceId,{on:'lock',bonus:statusBonus,seconds}]];
  if(target==='carried-item'&&positive(maxBulk))return [[entry.sourceId,{on:'item',maxBulk,seconds}]];
 }
 throw Error('Unsupported compiled utility oil: '+entry.sourceId);
}));
export const utilityOil=(sourceId:string|undefined):UtilityOil|undefined=>sourceId===undefined?undefined:oils.get(sourceId);
/** The rank of Mending this item's own text casts, one minute per use. */
export function mendingRank(sourceId:string|undefined):number|undefined{
 const record=sourceId?lookupEquipment(sourceId):undefined;
 if(record?.type!=='consumable'||record.category!=='oil')return;
 const rank=/^Activate 1 minute \(manipulate\)\n[\s\S]*Applying this oil to an item casts a ([1-9])(?:st|nd|rd|th)-rank @UUID\[Compendium\.pf2e\.spells-srd\.Item\.Mending\] spell to repair the item\.\s*$/.exec(record.d)?.[1];
 return rank?Number(rank):undefined;
}
export const isUtilityOil=(item:Pick<ConsumableItem,'equipmentSourceId'>|undefined):boolean=>!!item&&(!!utilityOil(item.equipmentSourceId)||mendingRank(item.equipmentSourceId)!==undefined);
export function utilityOilStock(record:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 if(!record||lookupEquipment(record.id)!==record||!isUtilityOil({equipmentSourceId:record.id})||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:record.n,equipmentSourceId:record.id,category:'other',quantity,usedThisSession:0,itemLevel:record.l,traits:record.t};
}

/** Both markers name their oil and the one lock or item it is on. */
const marks=(c:ConditionInstance,on:UtilityOil['on'])=>c.name===(on==='lock'?'Oiled Lock':'Weightless Item')&&!!c.applicationId&&utilityOil(c.sourceId)?.on===on;
export const isUtilityOilMarker=(c:ConditionInstance):boolean=>(marks(c,'lock')||marks(c,'item'))&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&c.durationRounds===undefined;
function oiledLock(actor:Pick<CharacterSheet,'persistentConditions'>,hotspotId:string,action:string|undefined,skill:string){
 if(action!=='pick-a-lock'||skill!=='thievery')return;
 return (actor.persistentConditions??[]).filter(c=>marks(c,'lock')&&c.applicationId===hotspotId).map(c=>({source:c.sourceId!,oil:utilityOil(c.sourceId) as Extract<UtilityOil,{on:'lock'}>})).sort((a,b)=>b.oil.bonus-a.oil.bonus)[0];
}
export function oiledLockModifiers(actor:Pick<CharacterSheet,'persistentConditions'>,hotspotId:string,action:string|undefined,skill:string):NumericModifier[]{
 const lock=oiledLock(actor,hotspotId,action,skill);
 return lock?[{source:lock.source,type:'status',value:lock.oil.bonus}]:[];
}
export function oiledLockDegrees(actor:Pick<CharacterSheet,'persistentConditions'>,hotspotId:string,action:string|undefined,skill:string):DegreeAdjustment[]{
 const lock=oiledLock(actor,hotspotId,action,skill);
 return lock?[{source:lock.source,from:'criticalFailure',to:'failure'}]:[];
}
export const canBeWeightless=(item:InventoryItemEntry,oil:UtilityOil):boolean=>oil.on==='item'&&item.quantity===1&&item.carryState!=='dropped'&&item.bulk!==undefined&&item.bulk>0&&item.bulk<=oil.maxBulk;
/** Carried items, with negligible Bulk for those under a live oil. */
export function weightlessItems<T extends InventoryItemEntry>(conditions:readonly ConditionInstance[]|undefined,items:readonly T[]):T[]{
 const light=new Map((conditions??[]).filter(c=>marks(c,'item')).map(c=>[c.applicationId!,utilityOil(c.sourceId)!]));
 return items.map(i=>{const oil=light.get(i.id);return oil&&canBeWeightless(i,oil)?{...i,bulk:0}:i;});
}
