import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {runningSpellRank} from '../imports/liveEffectRules';
import {EMBODIMENT} from '../integration/sustainedGifts';

export const isUnarmedAttack=(w:Pick<WeaponAttack,'weaponCategory'|'traits'>):boolean=>w.weaponCategory==='unarmed'||!!w.traits?.some(t=>t.trim().toLowerCase()==='unarmed');
/** Embodiment of Battle: martial weapons use the proficiency its caster has
 * with simple ones. The difference goes on top of the weapon's own bonus. */
export function borrowedMartialTraining(attacker:Combatant,weapon:WeaponAttack):NumericModifier[]{
 if(weapon.weaponCategory!=='martial'||isUnarmedAttack(weapon)||!attacker.className||runningSpellRank(attacker,EMBODIMENT)===undefined)return [];
 const rank=(category:'simple'|'martial')=>getClassWeaponRank(attacker.className!.toLowerCase(),attacker.level,category,weapon.group,attacker.playerFighterWeaponGroup,attacker.playerSubclass),bonus=(r:number)=>r?attacker.level+r:0;
 const attribute=attacker.playerAttributes?.[weapon.attackAttribute??(weapon.isRanged?'dex':'str')];
 // A feat may already have trained them with this weapon.
 const now=attribute===undefined?bonus(rank('martial')):weapon.attackBonus-attribute-(weapon.potency??0),value=bonus(rank('simple'))-Math.max(now,bonus(rank('martial')));
 return value>0?[{source:'Embodiment of Battle (martial weapons)',type:'untyped',value}]:[];
}
