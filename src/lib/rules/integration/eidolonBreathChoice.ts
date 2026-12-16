import type {AbilityFrequency} from './abilityResources';
import type {SkillKey} from '../../../types/pf2e';
/** Pinned Dragon Breath (Eidolon), actions:Vr3w3t028ZKDg0mO.
 * The parent Dragon Eidolon grants one tradition, its skill, and a compatible breath. */
export const DRAGON_EIDOLON='class-features:JttI3raKFGG4C8up';
export const DRAGON_BREATH='actions:Vr3w3t028ZKDg0mO';
export const EIDOLON_BREATH_FREQUENCY:AbilityFrequency={kind:'recharge',clock:'round',delay:{kind:'die',sides:4}};
export const dragonEidolonTraditions=['arcane','divine','occult','primal'] as const;
export type DragonEidolonTradition=typeof dragonEidolonTraditions[number];
export const dragonEidolonSkills:Readonly<Record<DragonEidolonTradition,SkillKey>>={arcane:'arcana',divine:'religion',occult:'occultism',primal:'nature'};
const commonBreathTypes=['acid','cold','electricity','fire','piercing','poison','void'] as const;
export const dragonBreathTypes=[...commonBreathTypes,'force','spirit','mental'] as const;
type BreathDamage=typeof dragonBreathTypes[number];
const extraBreath:Partial<Record<DragonEidolonTradition,BreathDamage>>={arcane:'force',divine:'spirit',occult:'mental'};
export function dragonBreathTypesFor(tradition:DragonEidolonTradition):readonly BreathDamage[]{
 const extra=extraBreath[tradition];return extra?[...commonBreathTypes,extra]:commonBreathTypes;
}
// Old sheets omit tradition; they retain the original arcane acquisition.
export type DragonBreathChoice={shape:'line'|'cone';damageType:BreathDamage;tradition?:DragonEidolonTradition};
export const defaultDragonBreath:DragonBreathChoice={shape:'cone',damageType:'fire'};
export function validDragonBreathChoice(value:unknown):value is DragonBreathChoice{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const row=value as DragonBreathChoice,keys=Object.keys(row);
 if(!keys.includes('shape')||!keys.includes('damageType')||keys.some(k=>!['shape','damageType','tradition'].includes(k)))return false;
 const tradition=row.tradition??'arcane';
 return dragonEidolonTraditions.includes(tradition)&&(row.shape==='cone'||row.shape==='line')&&dragonBreathTypesFor(tradition).includes(row.damageType);
}
export function dragonEidolonTradition(choice:unknown):DragonEidolonTradition{
 return validDragonBreathChoice(choice)?choice.tradition??'arcane':'arcane';
}
