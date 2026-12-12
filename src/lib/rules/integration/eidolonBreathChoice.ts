import type {AbilityFrequency} from './abilityResources';
/** Pinned Dragon Breath (Eidolon), actions:Vr3w3t028ZKDg0mO.
 * Native Dragon Eidolon currently uses the arcane tradition preset. */
export const DRAGON_EIDOLON='class-features:JttI3raKFGG4C8up';
export const DRAGON_BREATH='actions:Vr3w3t028ZKDg0mO';
export const EIDOLON_BREATH_FREQUENCY:AbilityFrequency={kind:'recharge',clock:'round',delay:{kind:'die',sides:4}};
export const dragonBreathTypes=['acid','cold','electricity','fire','piercing','poison','void','force'] as const;
export type DragonBreathChoice={shape:'line'|'cone';damageType:typeof dragonBreathTypes[number]};
export const defaultDragonBreath:DragonBreathChoice={shape:'cone',damageType:'fire'};
export function validDragonBreathChoice(value:unknown):value is DragonBreathChoice{
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==2)return false;
 const row=value as DragonBreathChoice;
 return (row.shape==='cone'||row.shape==='line')&&dragonBreathTypes.includes(row.damageType);
}
