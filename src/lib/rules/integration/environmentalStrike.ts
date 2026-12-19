import {settleEquipmentHp} from '../resolution/equipmentDurability';
import type {Combatant} from '../../../types/pf2e';
import {resolveCheck,type DieRoller} from '../resolution/checks';
import {rollWeaponDamage} from '../resolution/weaponDamage';
import {applyCombatDamage,resolveCombatDamageMitigation} from './combatDamage';
import {hasCriticalHitImmunity} from '../../damagePackets';

/** Printed fixed attack statistic, without a synthetic creature, weapon
 * inventory, action debit or inherited MAP. Component ownership and
 * reaction windows belong to the calling hazard transaction. */
export interface EnvironmentalStrikeProfile {bonus:number;formula:string;damageType:string;deadlyDie?:number}
export interface EnvironmentalStrikeAuthority {targetId:string;effectiveAc:number;turnOwnerId:string;ordinarySettlementAuthorized:true;nowSeconds?:number}
export function validEnvironmentalStrike(profile:EnvironmentalStrikeProfile){
 const m=/^([1-9][0-9]?)d(4|6|8|10|12|20)(?:\+([0-9]{1,4}))?$/.exec(profile.formula);
 return !!m&&Number(m[1])<=20&&Number.isSafeInteger(profile.bonus)&&['piercing','slashing','bludgeoning'].includes(profile.damageType)&&
  (profile.deadlyDie===undefined||[4,6,8,10,12].includes(profile.deadlyDie));
}
export function environmentalStrikeTarget(state:readonly Combatant[],profile:EnvironmentalStrikeProfile,a:EnvironmentalStrikeAuthority){
 if((a.nowSeconds!==undefined&&(!Number.isSafeInteger(a.nowSeconds)||a.nowSeconds<0))||!validEnvironmentalStrike(profile)||a.ordinarySettlementAuthorized!==true||!Number.isSafeInteger(a.effectiveAc)||a.effectiveAc<=0||
    new Set(state.map(c=>c.id)).size!==state.length||!state.some(c=>c.id===a.turnOwnerId))return;
 const target=state.find(c=>c.id===a.targetId);
 if(!target||target.defeated||target.currentHp<=0||target.regenerationState||target.masterCombatantId||target.companionKind||state.some(c=>c.masterCombatantId===target.id))return;
 return target;
}
/** Pure working-state transition. A block callback may settle a previously
 * authorized response to mitigated damage, never invent a reaction window. */
export function settleEnvironmentalStrike(state:readonly Combatant[],profile:EnvironmentalStrikeProfile,a:EnvironmentalStrikeAuthority,roll:DieRoller,
 blockFor?:(target:Combatant,mitigated:number)=>{hardness:number;shieldHP:number}|undefined){
 const target=environmentalStrikeTarget(state,profile,a);
 if(!target)return;
 const m=/^([1-9][0-9]?)d(4|6|8|10|12|20)(?:\+([0-9]{1,4}))?$/.exec(profile.formula)!;
 const check=resolveCheck({baseModifier:profile.bonus,dc:a.effectiveAc},roll);
 const critical=check.degree==='criticalSuccess',hit=critical||check.degree==='success';
 const damage=hit?rollWeaponDamage({weaponDice:Number(m[1]),dieSize:Number(m[2]),flat:Number(m[3]??0),
  strikingDice:1,critical,criticalImmune:hasCriticalHitImmunity(target),deadlyDie:profile.deadlyDie},roll):undefined;
 const rolled=damage?.base??0,amount=damage?.total??0;
 const input={targetId:target.id,rawDamage:amount,damageType:profile.damageType,isCrit:critical,
  extra:{nowSeconds:a.nowSeconds,physicalAttack:true,strike:true,criticalAttack:critical,damageSource:{magical:false,ghostTouch:false}}};
 const mitigated=hit?resolveCombatDamageMitigation(state,target,input).total:0;
 const block=blockFor?.(target,mitigated);
 const result=hit?applyCombatDamage(structuredClone([...state]),{...input,extra:{...input.extra,...(block?{blockHardness:block.hardness}:{})}},a.turnOwnerId,roll):undefined;
 if(block&&result)result.state=result.state.map(c=>c.id===target.id?{...c,reactionAvailable:false,shield:settleEquipmentHp(target.shield!,block.shieldHP)}:c);
 const hpLost=result?target.currentHp-(result.state.find(c=>c.id===target.id)?.currentHp??target.currentHp):0;
 return {check,rolled,amount,mitigated,block,result,hpLost,state:result?.state??[...state]};
}
