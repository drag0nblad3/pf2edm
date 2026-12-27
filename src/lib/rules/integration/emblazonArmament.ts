import type {CharacterSheet,Combatant,WeaponAttack} from '../../../types/pf2e';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';

/** Emblazon Armament (PC1 cleric L2): 10 minutes to emblazon your deity's
 * symbol on a weapon or shield, lasting a year; a new emblazon replaces the
 * old. For a follower of the deity: shield +1 status Hardness, weapon +1
 * status damage. The cleric is the follower modeled here; the choice is made
 * (and the 10 minutes spent) during daily preparations and persists. */
export const EMBLAZON_ARMAMENT='feats:7RFjTTzznsdPcaYB';
export const EMBLAZON_ENERGY='feats:rKZE8BA9IQHSSWoW';
export const EMBLAZON_ENERGY_TYPES=['acid','cold','electricity','fire','sonic'] as const;
export type EmblazonEnergyType=typeof EMBLAZON_ENERGY_TYPES[number];
type Owner={className?:string;level:number;feats?:CharacterSheet['feats']|Combatant['feats'];side?:Combatant['side'];masterCombatantId?:string};
const owns=(a:Owner)=>acquiredClassFeat({...a,side:a.side??'pc'} as Combatant,'cleric','emblazon armament',2)&&!a.masterCombatantId;
const ownsEnergy=(a:Owner)=>owns(a)&&acquiredClassFeat({...a,side:a.side??'pc'} as Combatant,'cleric','emblazon energy',8);
export const emblazonWeaponKey=(w:Pick<WeaponAttack,'id'>)=>'weapon:'+w.id;
export const emblazonShieldKey=(name:string)=>'shield:'+name;
export const emblazonEnergyWeaponKey=(w:Pick<WeaponAttack,'id'>,energy:EmblazonEnergyType)=>'weapon-energy:'+energy+':'+w.id;
export const emblazonEnergyShieldKey=(name:string,energy:EmblazonEnergyType)=>'shield-energy:'+energy+':'+name;
export function emblazonArmamentOptions(pc:Pick<CharacterSheet,'className'|'level'|'feats'|'weapons'|'shield'>):{value:string;label:string}[]{
 if(!owns(pc))return [];
 const weapons=pc.weapons.filter(w=>w.weaponCategory!=='unarmed'&&!w.traits.some(t=>/^unarmed$/i.test(t.trim())));
 const base=[...weapons.map(w=>({value:emblazonWeaponKey(w),label:w.name+' (+1 status damage)'})),
  ...(pc.shield?[{value:emblazonShieldKey(pc.shield.name),label:pc.shield.name+' (+1 status Hardness)'}]:[])];
 if(!ownsEnergy(pc))return base;
 const res=pc.level>=12?10:5;
 const energyOpts=[
  ...weapons.flatMap(w=>EMBLAZON_ENERGY_TYPES.map(e=>({value:emblazonEnergyWeaponKey(w,e),label:`${w.name} (+1d4 ${e})`}))),
  ...(pc.shield?EMBLAZON_ENERGY_TYPES.map(e=>({value:emblazonEnergyShieldKey(pc.shield!.name,e),label:`${pc.shield!.name} (resist ${e} ${res})`})):[]),
 ];
 return [...base,...energyOpts];
}
export function emblazonedWeaponDamage(actor:Combatant,weapon:Pick<WeaponAttack,'id'>):number{
 return actor.side==='pc'&&owns(actor)&&actor.daily?.emblazonedItemId===emblazonWeaponKey(weapon)?1:0;
}
export function emblazonedShieldHardness(actor:Pick<Combatant,'shield'>&Partial<Combatant>):number{
 return actor.side==='pc'&&actor.shield&&actor.className&&actor.level!==undefined&&owns(actor as Owner)&&actor.daily?.emblazonedItemId===emblazonShieldKey(actor.shield.name)?1:0;
}
export function emblazonedEnergyWeaponDamage(actor:Combatant,weapon:Pick<WeaponAttack,'id'>):{formula:'1d4';damageType:EmblazonEnergyType}|undefined{
 if(actor.side!=='pc'||!ownsEnergy(actor))return;
 for(const energy of EMBLAZON_ENERGY_TYPES){
  if(actor.daily?.emblazonedItemId===emblazonEnergyWeaponKey(weapon,energy))return {formula:'1d4',damageType:energy};
 }
}
export function emblazonedEnergyShieldResistance(actor:Pick<Combatant,'shield'>&Partial<Combatant>):{type:EmblazonEnergyType;value:5|10}|undefined{
 if(actor.side!=='pc'||!actor.shield||!actor.className||actor.level===undefined||!ownsEnergy(actor as Owner))return;
 for(const energy of EMBLAZON_ENERGY_TYPES){
  if(actor.daily?.emblazonedItemId===emblazonEnergyShieldKey(actor.shield.name,energy))return {type:energy,value:actor.level>=12?10:5};
 }
}
