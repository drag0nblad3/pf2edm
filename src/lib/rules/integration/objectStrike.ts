import {spendAttackMisfortune} from '../combat/attackMisfortune';
import {settleJinxedAttack} from './jinxedAttack';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {projectEnemyTemplate} from '../../pf2eRules';
import {templateStrike} from '../core/creatureTemplate';
import {samePublishedRangedWeapon} from './strikeTraitAdmission';
import type {CombatEncounterData} from '../../../types/pf2e';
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
function publishedNaturalObjectWeapon(actor:Combatant,w:WeaponAttack,encounter:CombatEncounterData|undefined){
 if(!encounter||actor.side!=='enemy'||!w.traits.includes('unarmed'))return false;
 const placement=ownedEnemyPlacement(actor,encounter),source=placement?.compendiumId&&lookupCreature(placement.compendiumId);
 const printed=source&&source.strikes.find(s=>s.id===w.id);
 const projection=source&&projectEnemyTemplate(actor,encounter,source.level);
 if(!placement||!printed||!projection||!samePublishedRangedWeapon(templateStrike(printed,projection.template),w))return false;
 const parts=w.damageComponents??[];
 // A single printed physical packet is represented exactly by the native
 // dice fields. Do not discard additional packets, riders or materials.
 return parts.length===1&&!parts[0].category&&parts[0].type===w.damageType&&
  parts[0].formula.replace(/\s/g,'')===w.damageDice+'d'+w.damageDie+(w.damageBonus>0?'+'+w.damageBonus:w.damageBonus<0?String(w.damageBonus):'');
}
export function objectStrikeWeapon(actor:Combatant,weaponId:string,distanceFt:number,encounter?:CombatEncounterData):WeaponAttack|undefined{
 const matches=actor.weapons.filter(w=>w.id===weaponId),w=matches[0];
 const natural=w&&publishedNaturalObjectWeapon(actor,w,encounter);
 if(matches.length!==1||actor.defeated||actor.currentHp<=0||!actor.heldWeaponHands&&!natural||
    !Number.isSafeInteger(distanceFt)||distanceFt<0||w.isRanged||w.reload!==0||
    !['bludgeoning','piercing','slashing'].includes(w.damageType)||w.propertyRunes.length||
    w.damageComponents?.length&&!natural||w.attackEffects?.length||w.critPersistentDamage||w.bestialRageAttack||
    ![1,2,3,4].includes(w.damageDice)||!Number.isSafeInteger(w.damageDie)||w.damageDie<2||
    !Number.isSafeInteger(w.damageBonus)||!Number.isSafeInteger(w.attackBonus)||
    !weaponReady(actor,w)||publishedPhysicalWeaponIssue(actor,w)||stanceStrikeProblem(actor,w)||
    distanceFt>meleeReachFt(actor,w)||actor.finisherUsed||
    combatActionRestrictions(actor,{id:'strike',traits:['attack']}).length||
    actor.conditions.some(c=>c.name==='Disarmed'&&(c.value??1)>=2))return;
 const traits=normalizeTraits(w.traits,'weapon');
 if(traits.conflicts.length||traits.inputs.some(t=>t.status!=='recognized'||!ordinaryTraits.has(t.id)&&!(natural&&['holy','unholy','magical'].includes(t.id))))return;
 if(!liveWeaponTraitProfile(actor,w,'object').usable)return;
 return w;
}
/** Shared Strike check, MAP/action debit and weapon dice kernel. No creature
 * damage/condition side effects: the object owner settles the hit against
 * its actual durability and publishes it with the action receipt. */
function objectTargetValid(actor:Combatant,target:ObjectStrikeTarget){
 return !!target.id&&!!target.sourceId&&target.id!==actor.id&&target.lineOfEffect===true&&
  Number.isSafeInteger(target.ac)&&target.ac>0&&typeof target.criticalImmune==='boolean'&&target.precisionImmune===true;
}
/** The attack roll alone, for a throw whose damage is not a weapon's. */
export const rollObjectAttack=(actor:Combatant,weapon:WeaponAttack,target:Pick<ObjectStrikeTarget,'id'|'ac'>,roll:DieRoller,map:number,rangePenalty=0)=>
 rollStrikeCheck(actor,target.id,weapon,getEffectiveAttackBonus(actor,weapon,null,map).bonus-rangePenalty,target.ac,roll);
export function rollObjectStrike(actor:Combatant,weapon:WeaponAttack,target:ObjectStrikeTarget,roll:DieRoller,map:number,rangePenalty=0){
 const check=rollObjectAttack(actor,weapon,target,roll,map,rangePenalty);
 const hit=check.degree==='success'||check.degree==='criticalSuccess';
 const profile=liveWeaponTraitProfile(actor,weapon,target.id);
 const damage=hit?rollWeaponDamage({
  weaponDice:weapon.damageDice,dieSize:profile.normalDie,flat:weapon.damageBonus,
  strikingDice:weapon.damageDice as 1|2|3|4,critical:check.degree==='criticalSuccess',
  criticalImmune:target.criticalImmune,deadlyDie:profile.deadly?.sides,fatalDie:profile.fatalDie,
  modifiers:[{source:'attack damage status',type:'status',value:Math.max(statusBonus(actor,'damage'),sizeMeleeDamageBonus(actor))},
   {source:'strength damage penalty',type:'status',value:-statusPenalty(actor,'damage-str')}],
 },roll):undefined;
 return {weaponId:weapon.id,targetId:target.id,check,damage,amount:damage?.total??0};
}
export function resolveObjectStrike(actor:Combatant,weaponId:string,target:ObjectStrikeTarget,roll:DieRoller){
 if(!objectTargetValid(actor,target))return;
 const weapon=objectStrikeWeapon(actor,weaponId,target.distanceFt);
 const debit=planCombatActionDebit([actor],actor.id,1,1,'strike');
 if(!weapon||!debit)return;
 const result=rollObjectStrike(actor,weapon,target,roll,actor.attacksThisTurn);
 return {actor:jinxed(applyCombatActionDebit([actor],debit)[0],result,roll),...result};
}
/** A misfortune on the attack roll is spent on an object, too, and hurts who fails. */
export const jinxed=(actor:Combatant,{check,weaponId}:Pick<ReturnType<typeof rollObjectStrike>,'check'|'weaponId'>,roll:DieRoller)=>settleJinxedAttack([actor],actor,check.degree,check.mode==='lower','object-strike:'+weaponId,roll).state[0];

/** Parent-owned object Strike activity. Independent checks, one action
 * payment and an expressly exempt MAP policy; combined amount is passed
 * once to the object's resistance/Hardness owner. No invented creature. */
export function rollObjectStrikeSeries(actor:Combatant,weaponIds:readonly string[],target:ObjectStrikeTarget,encounter:CombatEncounterData,roll:DieRoller){
 if(!objectTargetValid(actor,target)||weaponIds.length<2||weaponIds.length>4)return;
 const weapons=weaponIds.map(id=>objectStrikeWeapon(actor,id,target.distanceFt,encounter));
 if(weapons.some(w=>!w)||new Set(weapons.map(w=>w?.damageType)).size!==1)return;
 const strikes=weapons.map((w,i)=>rollObjectStrike(i?spendAttackMisfortune(actor):actor,w!,target,roll,0));
 return {strikes,amount:strikes.reduce((n,s)=>n+s.amount,0),damageType:weapons[0]!.damageType};
}
export function resolveObjectStrikeSeries(actor:Combatant,weaponIds:readonly string[],target:ObjectStrikeTarget,encounter:CombatEncounterData,roll:DieRoller,policy:{cost:number;map:'exempt';combine:true}){
 if(policy.map!=='exempt'||policy.combine!==true||!Number.isSafeInteger(policy.cost)||policy.cost<1||policy.cost>3)return;
 const debit=planCombatActionDebit([actor],actor.id,policy.cost,0,'ordinary');
 if(!debit)return;
 const result=rollObjectStrikeSeries(actor,weaponIds,target,encounter,roll);
 return result?{actor:jinxed(applyCombatActionDebit([actor],debit)[0],result.strikes[0],roll),...result}:undefined;
}
