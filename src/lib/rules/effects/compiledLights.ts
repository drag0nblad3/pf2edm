import type {ConsumableItem} from '../../../types/pf2e';
import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import {itemEntries} from '../imports/compiledEntries';

export const ITEM_LIGHT='item.light';
/** The light one use sheds, and what it takes to light it. */
export interface CompiledLight {name:string;seconds:number;bright:number;dim:number;magical:boolean;ignition:'fire'|'strike'|'warmth'|'activate';fadeInterval?:number;fadeStep?:number}
const facts=['seconds','bright','dim','ignition','fadeInterval','fadeStep'];
const lights=new Map<string,CompiledLight>(itemEntries.flatMap(entry=>{
 const [action]=entry.actions,[effect]=action?.effects??[];
 if(effect?.type!==ITEM_LIGHT)return [];
 const data=effect.data as unknown as Omit<CompiledLight,'name'|'magical'>;
 if(action.effects.length!==1||entry.resources[0]?.max!==1||Object.keys(data).some(k=>!facts.includes(k)))throw Error('Unsupported compiled light: '+entry.sourceId);
 return [[entry.sourceId,{...data,name:action.source.name,magical:(action.traits.action??[]).some(t=>t.id==='magical')}] as const];
}));
export const compiledLight=(sourceId:string|undefined):CompiledLight|undefined=>sourceId===undefined?undefined:lights.get(sourceId);
export function compiledLightStock(source:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 if(!source||lookupEquipment(source.id)!==source||!compiledLight(source.id)||!id||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:source.n,equipmentSourceId:source.id,category:'other',quantity,usedThisSession:0,itemLevel:source.l,priceGp:source.priceGp,traits:[...source.t]};
}
