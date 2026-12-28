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

type LightBearer = import('../../../types/pf2e').Combatant;
export const CYCLE_SPELL='feats:EsA2F4R3UwUdI8Px';
const spiralFeats=new Set([CYCLE_SPELL,'feats:4HqPkJeSDpqYeGNn','feats:8rKzUpDxAi8tMk7I',
 'feats:GkPbsX5RZWyI0qFj','feats:L7hs5XOCbJmh0H0e','feats:ef57tIj30IaPnSgC','feats:tBg3FZST3nX5TfLf']);
// Encounter projection assumes the warden carries the prepared emblem.
// Hidden triggers need separate Stealth evidence before they can reveal themselves.
export function spiralLight(id:string|undefined,state:readonly LightBearer[]){
 const bearer=state.find(c=>c.id===id);
 if(!bearer?.feats?.some(f=>f.publishedFeatSourceId==='feats:yWawboNWFoJMVl0g'))return;
 const triggered=state.some(c=>{
  if(c.defeated||!c.traits?.some(t=>t.toLowerCase()==='undead')||
    c.conditions.some(k=>k.name==='Hidden'||k.name==='Undetected'))return false;
  const dx=Math.abs(c.x-bearer.x),dy=Math.abs(c.y-bearer.y);
  return Math.max(dx,dy)+Math.floor(Math.min(dx,dy)/2)<=20;
 });
 if(!triggered)return;
 const bright=new Set(bearer.feats.map(f=>f.publishedFeatSourceId).filter(s=>s&&spiralFeats.has(s))).size>=2;
 return {id:'owned-light:spiral:'+id,label:'Soul Warden spiral',x:bearer.x,y:bearer.y,
  brightRadiusFt:bright?10:0,dimRadiusFt:bright?20:10,attachedToCombatantId:bearer.id,magical:true as const};
}
