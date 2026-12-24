import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import type {ConsumableItem} from '../../../types/pf2e';
import {itemEntries} from '../imports/compiledEntries';

export const ITEM_SPELLGUN='item.spellgun';
/** What one result of the attack roll does. */
export interface SpellgunHit {readonly times:1|2;readonly pushFt?:number;readonly blindedRounds?:number;
 /** Until the shooter's next turn, or as long as this shot's fire burns. */
 readonly dazzled?:'one-round'|'while-burning';
 /** Only for a creature with a weakness to the shot's material, for 1 minute. */
 readonly enfeebledIfWeak?:number;
 readonly drained?:number;readonly drainedBelowHalf?:number;readonly doomed?:number}
/** One shot, with the shooter's own spell or firearm attack modifier. */
export interface CompiledSpellgun {readonly name:string;readonly traits:readonly string[];readonly actions:2;readonly rangeFt:number;
 readonly damage:{readonly formula:string;readonly type:string};
 /** Larger dice at night. */
 readonly night?:string;readonly persistent?:{readonly formula:string;readonly type:string};readonly material?:'silver';
 readonly criticalSuccess:SpellgunHit;readonly success:SpellgunHit}
const facts=['rangeFt','damage','night','persistent','material','criticalSuccess','success'],does=['times','pushFt','blindedRounds','dazzled','enfeebledIfWeak','drained','drainedBelowHalf','doomed'];
const dice=(v:unknown)=>typeof v==='string'&&/^[1-9]\d*d(?:4|6|8|10|12)$/.test(v),count=(v:unknown)=>v===undefined||Number.isSafeInteger(v)&&Number(v)>0;
const validHit=(h:SpellgunHit|undefined,burns:boolean,material:boolean)=>!!h&&Object.keys(h).every(k=>does.includes(k))&&[1,2].includes(h.times)&&[h.blindedRounds,h.enfeebledIfWeak,h.drained,h.drainedBelowHalf,h.doomed,h.pushFt].every(count)&&(h.pushFt??0)%5===0&&(h.dazzled===undefined||h.dazzled==='one-round'||h.dazzled==='while-burning'&&burns)&&(!h.enfeebledIfWeak||material)&&!h.drained===!h.drainedBelowHalf;
const guns=new Map<string,CompiledSpellgun>(itemEntries.flatMap(entry=>{
 const [action]=entry.actions,[effect]=action?.effects??[];
 if(effect?.type!==ITEM_SPELLGUN)return [];
 const d=effect.data as unknown as Omit<CompiledSpellgun,'name'|'traits'|'actions'>;
 if(Object.keys(d).some(k=>!facts.includes(k))||!count(d.rangeFt)||!dice(d.damage?.formula)||d.night!==undefined&&!dice(d.night)||d.persistent&&!dice(d.persistent.formula)||d.material!==undefined&&d.material!=='silver'||
  ![d.criticalSuccess,d.success].every(h=>validHit(h,!!d.persistent,!!d.material))||action.costs.find(c=>c.resource==='actions')?.amount!==2)throw Error('Unsupported compiled spellgun: '+entry.sourceId);
 return [[entry.sourceId,{...d,name:action.source.name,actions:2,traits:(action.traits.action??[]).map(t=>t.id)}] as const];
}));
export const compiledSpellgun=(sourceId:string|undefined):CompiledSpellgun|undefined=>sourceId===undefined?undefined:guns.get(sourceId);
export const isSpellgun=(item:ConsumableItem|undefined):boolean=>!!item&&item.category==='other'&&!!compiledSpellgun(item.equipmentSourceId)&&!item.infused&&!item.healFormula&&!item.damageFormula;
export function spellgunStock(record:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 if(!record||lookupEquipment(record.id)!==record||!compiledSpellgun(record.id)||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:record.n,equipmentSourceId:record.id,category:'other',quantity,usedThisSession:0,itemLevel:record.l,traits:record.t};
}
