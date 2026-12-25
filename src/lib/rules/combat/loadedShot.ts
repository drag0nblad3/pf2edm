import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';

/** What a reload or an Interact leaves in the weapon for its next shot. */

/** Clears a jam. */
export const RISKY_RELOAD='feats:BmAk6o14CutgnIOG' as const;
export const ALCHEMICAL_SHOT='feats:Q1O4P1YIkCfeedHH' as const;
export const INSTANT_BACKUP='feats:dC14a0DZqDBA9B8g';
/** Changing a combination weapon between its ranged and melee forms. */
export const SWITCH_FORM='basic:switch-form' as const;
export const CLEAR_MISFIRE='basic:clear-misfire' as const;
/** The Interact inside Alchemical Shot; never offered on its own. */
export const POUR_BOMB='activity:pour-bomb' as const;

/** The weapon as it is for the shot a bomb was poured into. */
export function projectBombMix(actor:Combatant):Combatant{
 return actor.weapons?.some(w=>w.bombMix)?{...actor,weapons:actor.weapons.map(w=>w.bombMix?
  {...w,damageType:w.bombMix.damageType,traits:w.traits.filter(t=>!/^(?:versatile\b|concussive$)/i.test(t.trim()))}:w)}:actor;
}
export const bombMixDamage=(weapon:WeaponAttack)=>weapon.bombMix?[{category:'persistent' as const,damageType:weapon.bombMix.damageType,formula:weapon.bombMix.dice+'d6'}]:[];

/** Crossbow Crack Shot (Guns & Gears gunslinger 1): the first crossbow
 * reloaded each round shoots farther and harder with its next Strike. */
export const CRACK_SHOT='Crossbow Crack Shot';
const CRACK_SHOT_FEAT='feats:s6h0xkdKf3gecLk6';
export function markCrackShot(actor:Combatant,weapon:WeaponAttack):Combatant{
 if(weapon.group!=='crossbow'||actor.turnSourceUses?.includes(CRACK_SHOT_FEAT)||!ownsPublishedFeat(actor,CRACK_SHOT_FEAT))return actor;
 return {...actor,turnSourceUses:[...actor.turnSourceUses??[],CRACK_SHOT_FEAT],
  conditions:[...actor.conditions.filter(c=>c.name!==CRACK_SHOT||c.weaponId!==weapon.id),{name:CRACK_SHOT,sourceId:actor.id,weaponId:weapon.id}]};
}
export const crackShotReady=(actor:object&{conditions?:Combatant['conditions']},weapon:Pick<WeaponAttack,'id'>)=>!!actor.conditions?.some(c=>c.name===CRACK_SHOT&&c.weaponId===weapon.id);
/** 1 precision per weapon damage die; a backstabber crossbow deals 2 to an off-guard target in place of the trait's own damage. */
export function crackShotPrecision(actor:Combatant,weapon:WeaponAttack,offGuard:boolean):{amount:number;replacesBackstabber:boolean}|undefined{
 if(!crackShotReady(actor,weapon))return;
 const replacesBackstabber=offGuard&&weapon.traits.some(t=>t.trim().toLowerCase()==='backstabber');
 return {amount:weapon.damageDice*(replacesBackstabber?2:1),replacesBackstabber};
}
