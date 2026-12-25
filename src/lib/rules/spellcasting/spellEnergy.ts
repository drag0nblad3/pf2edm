import type {SpellEntry} from '../../../types/pf2e';

/** A spell dealing fire or cold in place of its own energy. */
export type EnergyShift='fire'|'cold';
const DAMAGE_TRAITS=new Set(['acid','cold','electricity','fire','force','mental','poison','sonic','spirit','vitality','void']);
const retype=(value:unknown,to:EnergyShift):unknown=>Array.isArray(value)?value.map(v=>retype(v,to)):!value||typeof value!=='object'?value:
 Object.fromEntries(Object.entries(value).map(([key,v])=>[key,key==='type'&&typeof v==='string'?to:key==='types'&&Array.isArray(v)?v.map(()=>to):retype(v,to)]));
/** Every damage leaf of a program, dealt as the chosen energy. Defenses and conditions keep theirs. */
export function shiftProgram<T>(steps:T,to:EnergyShift):T{
 return retype(steps,to) as T;
}
export function shiftTraits(traits:readonly string[],to:EnergyShift):string[]{
 return [...traits.filter(t=>!DAMAGE_TRAITS.has(t.toLowerCase())),to];
}
/** The spell as this psychic casts it. It keeps the spell it came from, so that
 * its rank, its actions and its program are still read from the published one. */
export function shiftSpellEnergy(spell:SpellEntry,to:EnergyShift):SpellEntry{
 return {...spell,energyShift:to,shiftedFrom:spell,traits:shiftTraits(spell.traits??[],to),...(spell.damageType?{damageType:to}:{}),
  ...(spell.damageComponents?{damageComponents:spell.damageComponents.map(c=>({...c,type:to}))}:{}),
  ...(spell.persistentDamage?{persistentDamage:{...spell.persistentDamage,type:to}}:{})};
}
export const energyShiftLabel=(spell:Pick<SpellEntry,'energyShift'>):string=>spell.energyShift==='fire'?' (adding energy: fire)':spell.energyShift==='cold'?' (removing energy: cold)':'';
