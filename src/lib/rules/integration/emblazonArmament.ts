import type {CharacterSheet,Combatant,WeaponAttack} from '../../../types/pf2e';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';

/** Emblazon Armament (PC1 cleric L2): 10 minutes to emblazon your deity's
 * symbol on a weapon or shield, lasting a year; a new emblazon replaces the
 * old. For a follower of the deity: shield +1 status Hardness, weapon +1
 * status damage. The cleric is the follower modeled here; the choice is made
 * (and the 10 minutes spent) during daily preparations and persists. */
export const EMBLAZON_ARMAMENT='feats:7RFjTTzznsdPcaYB';
type Owner={className?:string;level:number;feats?:CharacterSheet['feats']|Combatant['feats'];side?:Combatant['side'];masterCombatantId?:string};
const owns=(a:Owner)=>acquiredClassFeat({...a,side:a.side??'pc'} as Combatant,'cleric','emblazon armament',2)&&!a.masterCombatantId;
export const emblazonWeaponKey=(w:Pick<WeaponAttack,'id'>)=>'weapon:'+w.id;
export const emblazonShieldKey=(name:string)=>'shield:'+name;
export function emblazonArmamentOptions(pc:Pick<CharacterSheet,'className'|'level'|'feats'|'weapons'|'shield'>):{value:string;label:string}[]{
 if(!owns(pc))return [];
 return [...pc.weapons.filter(w=>w.weaponCategory!=='unarmed'&&!w.traits.some(t=>/^unarmed$/i.test(t.trim()))).map(w=>({value:emblazonWeaponKey(w),label:w.name+' (+1 status damage)'})),
  ...(pc.shield?[{value:emblazonShieldKey(pc.shield.name),label:pc.shield.name+' (+1 status Hardness)'}]:[])];
}
export function emblazonedWeaponDamage(actor:Combatant,weapon:Pick<WeaponAttack,'id'>):number{
 return actor.side==='pc'&&owns(actor)&&actor.daily?.emblazonedItemId===emblazonWeaponKey(weapon)?1:0;
}
export function emblazonedShieldHardness(actor:Pick<Combatant,'shield'>&Partial<Combatant>):number{
 return actor.side==='pc'&&actor.shield&&actor.className&&actor.level!==undefined&&owns(actor as Owner)&&actor.daily?.emblazonedItemId===emblazonShieldKey(actor.shield.name)?1:0;
}
