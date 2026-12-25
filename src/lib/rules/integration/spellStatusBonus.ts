import type {Combatant,GridTile,SpellEntry} from '../../../types/pf2e';
import {sorcerousPotency} from '../../spellEffects';
import {isRecord} from '../core/predicates';
import {stackModifiers} from '../resolution/modifiers';
import {channelersStanceActiveSpellDamageBonus} from './classFeatsL4NonCoreCasters';
import {elementalResonanceModifiers} from './lowLevelMonsterPassives';
import {meddlingSpellDamage} from './meddlingFutures';
import {psycheDamageBonus} from './psychicPsyche';
import type {SpellCastDebitResult} from './spellCastDebit';
import {witchConditionValue} from './witchHexEffects';

/** The best status bonus the caster adds to a spell's damage roll (Sorcerous Potency, Stoke the Heart, Unleash Psyche...). */
export function spellStatusBonus(state:readonly Combatant[],caster:Combatant,spell:SpellEntry,plan:Pick<Extract<SpellCastDebitResult,{ok:true}>,'castKind'|'casterIndex'>,rank:number,traits:readonly string[],tiles:Map<string,GridTile>):number{
 const resonance=stackModifiers(elementalResonanceModifiers(caster,state,traits,tiles)).total;
 return Math.max(sorcerousPotency(caster,plan.castKind,rank),witchConditionValue(caster,'Stoke the Heart'),psycheDamageBonus(caster,spell,plan.castKind,caster.spellcasters?.[plan.casterIndex]),resonance,meddlingSpellDamage(caster,rank),channelersStanceActiveSpellDamageBonus(caster,traits,rank));
}
/** The types one damage roll of a spell program deals to everyone, when there
 * are several: a status bonus is added to one of them, and its caster says which. */
export function mixedDamageTypes(steps:unknown):readonly string[]{
 const found=new Set<string>();
 const read=(value:unknown):void=>{
  if(Array.isArray(value)){value.forEach(read);return;}
  if(!isRecord(value))return;
  const kinds=Array.isArray(value.recipientTraits)?value.recipientTraits:undefined,packets=Array.isArray(value.packets)?value.packets.filter(isRecord):[];
  // Damage only some creatures take is never the part that gets the bonus.
  const only=kinds?.some(Boolean)||packets.some(p=>p.recipientTrait!==undefined),types=Array.isArray(value.types)?value.types.map(String).filter((_,i)=>!kinds?.[i]):packets.flatMap(p=>typeof p.type==='string'&&p.recipientTrait===undefined?[p.type]:[]);
  if(new Set(types).size>1||only&&types.length)types.forEach(t=>found.add(t));
  Object.values(value).forEach(read);
 };
 read(steps);
 return [...found];
}
