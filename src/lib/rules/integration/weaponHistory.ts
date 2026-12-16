import {twofoldTineEmpoweredWeapon} from './magusTwofoldTine';
import {projectTwistingTreeStaff} from './magusTwistingTree';
import {bestialBrutalityApplies} from '../../ancestryWeaponFamiliarity';
import type { Combatant, WeaponAttack, TurnWeaponAttempt } from '../../../types/pf2e';
import { weaponTraitProfile } from '../traits/weaponProfile';
import {lookupEquipment} from '../../equipmentCompendium';
import {publishedJoustingDie} from '../../weaponEquipmentFacts';
import {normalizeTraits} from '../traits/traitRegistry';

/** Scope is the actual initiative owner's turn, including linked units.
 * An off-turn reaction cannot inherit or extend the prior turn's attempts. */
export function weaponTurnId(actor:Combatant,ownerId:string|undefined,round:number):string|undefined{
 return ownerId&&(ownerId===actor.id||ownerId===actor.masterCombatantId)?JSON.stringify([round,ownerId]):undefined;
}
export function recordWeaponAttempt(actor:Combatant,attempt:TurnWeaponAttempt):TurnWeaponAttempt[]{
 const history=(actor.weaponAttemptsThisTurn??[]).filter(h=>h.turnId===attempt.turnId);
 const index=history.findIndex(h=>h.id===attempt.id);
 if(index<0){
  const {twofoldTineWeaponId:_ignored,...receipt}=attempt;
  const recipient=twofoldTineEmpoweredWeapon(actor,attempt.weaponId);
  return [...history,{...receipt,...(recipient?{twofoldTineWeaponId:recipient}:{})}];
 }
 // A fortune reroll replaces the outcome of the same attempt, never adds MAP or another attempt.
 return history.map((h,i)=>i===index?{...h,outcome:attempt.outcome}:h);
}
/** Twin requires distinct physical instances of the same exact published
 * type. Keep unresolved imports and unowned profiles on instance identity.
 * Fundamental/property runes are not part of the weapon's type. */
export function ownedTwinType(actor:Combatant,w:WeaponAttack):string|undefined{
 if(actor.side!=='pc'||w.isRanged||!w.equipmentSourceId)return;
 const source=lookupEquipment(w.equipmentSourceId),owned=actor.weapons.filter(v=>v.id===w.id);
 if(!source||source.type!=='weapon'||source.l!==0||!source.baseItem||!source.t.includes('twin')||source.usage!=='held-in-one-hand'||source.group!==w.group||source.category!==w.weaponCategory||owned.length!==1)return;
 const matches=(v:WeaponAttack)=>{
  const t=normalizeTraits(v.traits,'weapon');
  return v.equipmentSourceId===source.id&&!v.isRanged&&v.group===source.group&&v.weaponCategory===source.category&&v.reload===0&&v.handsRequired===1&&v.attackHands===1&&
   !t.conflicts.length&&t.inputs.some(x=>x.id==='twin'&&x.status==='recognized');
 };
 return matches(w)&&matches(owned[0])?'published:'+source.id:undefined;
}
export function twinAdmissionTraits(actor:Combatant,w:WeaponAttack,raw:readonly string[]):readonly string[]{
 return ownedTwinType(actor,w)?raw.filter(t=>!normalizeTraits([t],'weapon').inputs.some(x=>x.id==='twin'&&x.status==='recognized')):raw;
}
export function liveWeaponTraitProfile(actor:Combatant,weapon:WeaponAttack,targetId:string,turnId?:string){
 weapon=projectTwistingTreeStaff(actor,weapon);
 const type=(id:string)=>{
  const owned=actor.weapons.filter(w=>w.id===id);
  return owned.length===1?ownedTwinType(actor,owned[0])??'instance:'+id:'instance:'+id;
 };
 const history=(actor.weaponAttemptsThisTurn??[]).map(h=>({...h,actorId:actor.id,weaponTypeId:type(h.weaponId)}));
 const traits=bestialBrutalityApplies(actor,weapon)&&!weapon.traits.some(t=>t.toLowerCase()==='deadly d6'||t.toLowerCase()==='deadly-d6')?[...weapon.traits,'deadly d6']:weapon.traits;
 const jousting=actor.mountedOnId&&actor.heldWeaponHands?.[weapon.id]===1?(publishedJoustingDie(weapon)??(actor.side==='enemy'?Number(traits.map(t=>/^jousting[- ]d(4|6|8|10|12)$/i.exec(t)).find(Boolean)?.[1])||undefined:undefined)):undefined;
 return weaponTraitProfile(traits,{actorId:actor.id,targetId,weaponId:weapon.id,weaponTypeId:ownedTwinType(actor,weapon)??'instance:'+weapon.id,
   turnId:turnId??'',onOwnTurn:turnId!==undefined,mode:weapon.isRanged?'ranged':'melee',
   grip:actor.heldWeaponHands?.[weapon.id]===2?'two-hand':weapon.traits.some(t=>t.toLowerCase()==='unarmed')?'unarmed':'one-hand',
   baseDamageType:weapon.damageType,baseDie:jousting??weapon.damageDie,rangeIncrementFeet:weapon.rangeIncrementFt,reachFeet:weapon.reachFt},history);
}

/** Versatile: the attacker picks the damage type for each Strike (Player
 * Core, weapon traits). The engine picks for them: avoid immunity, then the
 * largest weakness minus resistance, preferring the base type on a tie. */
export function strikeDamageType(actor:Combatant,weapon:WeaponAttack,target:Combatant,turnId?:string):string{
 const types=liveWeaponTraitProfile(actor,weapon,target.id,turnId).damageTypes;
 if(types.length<2)return weapon.damageType;
 const norm=(x:string)=>x.trim().toLowerCase();
 const physical=(t:string)=>['bludgeoning','piercing','slashing'].includes(t);
 const matches=(entry:string,t:string)=>{const e=norm(entry);return e===t||e==='physical'&&physical(t)||e==='all-damage'||e==='all damage';};
 const value=(list:readonly {type:string;value:number}[]|undefined,t:string)=>Math.max(0,...(list??[]).filter(x=>matches(x.type,t)).map(x=>x.value));
 const score=(t:string)=>(target.immunities??[]).some(i=>matches(String(i),t))?-Infinity:value(target.weaknesses,t)-value(target.resistances,t);
 return types.reduce((best,t)=>score(norm(t))>score(norm(best))?t:best,weapon.damageType);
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
