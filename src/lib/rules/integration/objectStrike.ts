import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {weaponReady} from '../../playerEquipmentRules';
import {stanceStrikeProblem} from '../../earlyClassFeatures';
import {getEffectiveAttackBonus,statusBonus,statusPenalty} from '../combat/statistics';
import {meleeReachFt,sizeMeleeDamageBonus} from '../combat/sizeEffects';
import {normalizeTraits} from '../traits/traitRegistry';
import {rollWeaponDamage} from '../resolution/weaponDamage';
import type {DieRoller} from '../resolution/checks';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {rollStrikeCheck} from './strikeCheck';
import {liveWeaponTraitProfile} from './weaponHistory';
import {publishedPhysicalWeaponIssue} from './publishedReloadStock';

/** An object is a distinct target, not a fabricated creature. Geometry and
 * source defenses are supplied by the authoritative scene owner. */
export interface ObjectStrikeTarget {
 id:string;sourceId:string;ac:number;distanceFt:number;lineOfEffect:boolean;
 criticalImmune:boolean;precisionImmune:boolean;
}
const ordinaryTraits=new Set(['agile','finesse','unarmed','monk','reach','two-hand','versatile','deadly','fatal','trip','shove','disarm','grapple','thrown','parry']);
/** Initially admit held, ordinary melee physical attacks. Do not silently
 * drop weapon riders or unsupported history/resource requirements. */
export function objectStrikeWeapon(actor:Combatant,weaponId:string,distanceFt:number):WeaponAttack|undefined{
 const matches=actor.weapons.filter(w=>w.id===weaponId),w=matches[0];
 if(matches.length!==1||actor.defeated||actor.currentHp<=0||!actor.heldWeaponHands||
    !Number.isSafeInteger(distanceFt)||distanceFt<0||w.isRanged||w.reload!==0||
    !['bludgeoning','piercing','slashing'].includes(w.damageType)||w.propertyRunes.length||
    w.damageComponents?.length||w.attackEffects?.length||w.critPersistentDamage||w.bestialRageAttack||
    ![1,2,3,4].includes(w.damageDice)||!Number.isSafeInteger(w.damageDie)||w.damageDie<2||
    !Number.isSafeInteger(w.damageBonus)||!Number.isSafeInteger(w.attackBonus)||
    !weaponReady(actor,w)||publishedPhysicalWeaponIssue(actor,w)||stanceStrikeProblem(actor,w)||
    distanceFt>meleeReachFt(actor,w)||actor.finisherUsed||
    combatActionRestrictions(actor,{id:'strike',traits:['attack']}).length||
    actor.conditions.some(c=>c.name==='Disarmed'&&(c.value??1)>=2))return;
 const traits=normalizeTraits(w.traits,'weapon');
 if(traits.conflicts.length||traits.inputs.some(t=>t.status!=='recognized'||!ordinaryTraits.has(t.id)))return;
 if(!liveWeaponTraitProfile(actor,w,'object').usable)return;
 return w;
}
/** Shared Strike check, MAP/action debit and weapon dice kernel. No creature
 * damage/condition side effects: the object owner settles the hit against
 * its actual durability and publishes it with the action receipt. */
export function resolveObjectStrike(actor:Combatant,weaponId:string,target:ObjectStrikeTarget,roll:DieRoller){
 if(!target.id||!target.sourceId||target.id===actor.id||target.lineOfEffect!==true||
    !Number.isSafeInteger(target.ac)||target.ac<=0||typeof target.criticalImmune!=='boolean'||
    target.precisionImmune!==true)return;
 const weapon=objectStrikeWeapon(actor,weaponId,target.distanceFt);
 const debit=planCombatActionDebit([actor],actor.id,1,1,'strike');
 if(!weapon||!debit)return;
 const check=rollStrikeCheck(actor,target.id,weapon,getEffectiveAttackBonus(actor,weapon,null).bonus,target.ac,roll);
 const paid=applyCombatActionDebit([actor],debit)[0];
 const hit=check.degree==='success'||check.degree==='criticalSuccess';
 const profile=liveWeaponTraitProfile(actor,weapon,target.id);
 const damage=hit?rollWeaponDamage({
  weaponDice:weapon.damageDice,dieSize:profile.normalDie,flat:weapon.damageBonus,
  strikingDice:weapon.damageDice as 1|2|3|4,critical:check.degree==='criticalSuccess',
  criticalImmune:target.criticalImmune,deadlyDie:profile.deadly?.sides,fatalDie:profile.fatalDie,
  modifiers:[{source:'attack damage status',type:'status',value:Math.max(statusBonus(actor,'damage'),sizeMeleeDamageBonus(actor))},
   {source:'strength damage penalty',type:'status',value:-statusPenalty(actor,'damage-str')}],
 },roll):undefined;
 return {actor:paid,weaponId:weapon.id,targetId:target.id,check,damage,amount:damage?.total??0};
}
