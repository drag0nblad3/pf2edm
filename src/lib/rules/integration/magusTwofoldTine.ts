import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {activeClassStance} from '../../earlyClassFeatures';
import {weaponAttackHands,weaponHands,weaponReady,isShieldAttachment} from '../../playerEquipmentRules';
import {isDniFeat} from '../../compendium/contentDni';

export const TWOFOLD_TINE='class-features:h6WJ9Se8ahvOG3XB';
function activeTwofoldTine(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.className==='Magus'&&!actor.masterCombatantId&&
 actor.playerSubclass==='Twofold Tine'&&actor.level>=1&&actor.level<=20&&
 !isDniFeat('Twofold Tine',TWOFOLD_TINE)&&activeClassStance(actor)==='Arcane Cascade';
}
/** At the instant of the Strike, two different, wielded melee weapons
 * occupy the two hands. Unknown or ambiguous grip facts grant nothing. */
function otherHeldMeleeWeapon(actor:Combatant,weaponId:string):string|undefined{
 if(!activeTwofoldTine(actor)||!actor.heldWeaponHands||actor.shieldHeld||
 (actor.combatGrabHands??0)>0||Object.values(actor.heldItemHands??{}).some(n=>n>0))return;
 const held=Object.entries(actor.heldWeaponHands).filter(([,n])=>n!==0);
 if(held.length!==2||held.some(([,n])=>n!==1)||!held.some(([id])=>id===weaponId))return;
 const weapons=held.map(([id])=>actor.weapons.filter(w=>w.id===id));
 if(weapons.some(rows=>rows.length!==1))return;
 if(weapons.some(([w])=>w.isRanged||w.traits.some(t=>t.trim().toLowerCase()==='unarmed')||
 isShieldAttachment(w)||weaponHands(w)!==1||weaponAttackHands(w)!==1||!weaponReady(actor,w)))return;
 return held.find(([id])=>id!==weaponId)?.[0];
}
export function twofoldTineEmpoweredWeapon(actor:Combatant,struckWeaponId:string):string|undefined{
 return otherHeldMeleeWeapon(actor,struckWeaponId);
}
/** A recorded grant lasts until the end of this turn, including a miss.
 * The recipient must still be the same actual melee weapon when used.
 * Never infer the original recipient from the current hand state. */
export function twofoldTineIntensified(actor:Combatant,weapon:WeaponAttack,turnId:string|undefined):boolean{
 return !!turnId&&activeTwofoldTine(actor)&&!weapon.isRanged&&actor.heldWeaponHands?.[weapon.id]===1&&
 weaponHands(weapon)===1&&weaponAttackHands(weapon)===1&&!isShieldAttachment(weapon)&&weaponReady(actor,weapon)&&
 actor.weapons.filter(w=>w.id===weapon.id).length===1&&
 !!actor.weaponAttemptsThisTurn?.some(a=>a.turnId===turnId&&a.weaponId!==weapon.id&&a.twofoldTineWeaponId===weapon.id);
}
