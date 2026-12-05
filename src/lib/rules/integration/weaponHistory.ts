import type { Combatant, WeaponAttack, TurnWeaponAttempt } from '../../../types/pf2e';
import { weaponTraitProfile } from '../traits/weaponProfile';

/** Scope is the actual initiative owner's turn, including linked units.
 * An off-turn reaction cannot inherit or extend the prior turn's attempts. */
export function weaponTurnId(actor:Combatant,ownerId:string|undefined,round:number):string|undefined{
 return ownerId&&(ownerId===actor.id||ownerId===actor.masterCombatantId)?JSON.stringify([round,ownerId]):undefined;
}
export function recordWeaponAttempt(actor:Combatant,attempt:TurnWeaponAttempt):TurnWeaponAttempt[]{
 const history=(actor.weaponAttemptsThisTurn??[]).filter(h=>h.turnId===attempt.turnId);
 const index=history.findIndex(h=>h.id===attempt.id);
 if(index<0)return [...history,attempt];
 // A fortune reroll replaces the outcome of the same attempt, never adds MAP or another attempt.
 return history.map((h,i)=>i===index?attempt:h);
}
export function liveWeaponTraitProfile(actor:Combatant,weapon:WeaponAttack,targetId:string,turnId?:string){
 const history=(actor.weaponAttemptsThisTurn??[]).map(h=>({...h,actorId:actor.id,weaponTypeId:h.weaponId}));
 // Weapon type identity is deliberately not guessed from names. Twin remains
 // unsupported until imported instance/type identifiers are separately available.
 return weaponTraitProfile(weapon.traits,{actorId:actor.id,targetId,weaponId:weapon.id,weaponTypeId:weapon.id,
   turnId:turnId??'',onOwnTurn:turnId!==undefined,mode:weapon.isRanged?'ranged':'melee',
   grip:actor.heldWeaponHands?.[weapon.id]===2?'two-hand':weapon.traits.some(t=>t.toLowerCase()==='unarmed')?'unarmed':'one-hand',
   baseDamageType:weapon.damageType,baseDie:weapon.damageDie,rangeIncrementFeet:weapon.rangeIncrementFt,reachFeet:weapon.reachFt},history);
}

export function weaponHistoryProfile(actor:Combatant,weapon:WeaponAttack,targetId:string,turnId?:string){
 return liveWeaponTraitProfile(actor,weapon,targetId,turnId).history;
}

/** Gravity Weapon affects a weapon, not unarmed attacks, and expires for the
 * current round even when the first qualifying Strike misses. */
export function countsAsWeaponStrike(weapon:WeaponAttack):boolean{
 return !weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed');
}
export function gravityWeaponDamage(actor:Combatant,weapon:WeaponAttack,round:number):number{
 return countsAsWeaponStrike(weapon)&&actor.lastWeaponStrikeRound!==round&&actor.conditions.some(c=>c.name==='Gravity Weapon')?2*weapon.damageDice:0;
}
