import {isUtilityOilMarker} from '../effects/compiledUtilityOils';
import {isPersistentCoating} from '../effects/compiledCoatings';
import {LIFE_TAP} from './thrallSourceIds';
import {isDiseaseInoculation} from '../effects/diseaseInoculation';
import {advanceCumulativeDecay,shadowEnfeeblement,shadowEnfeeblementPolicy} from '../effects/cumulativeDecay';
import {externalRecoveryGrant,externalRemedyImmunity} from './externalRemedyDefinitions';
import {bloodInfusionCondition} from '../effects/damageImmunitySuppression';
import {isElapsedRecoveryLocked,isRevivalImmunity} from '../effects/elapsedRecoveryLock';
import {illuminationGrant,advanceIlluminationRadius} from './illumination';
import {isPersistentTimedConsumable} from './timedConsumableEffects';
import type {ConditionInstance} from '../../../types/pf2e';
import {advanceDuration} from '../effects/durations';
export const DAY_SECONDS=86400;
/** The expiry is the final point's deadline. Each additional failure adds
 * one day without delaying recovery of the first point. */
export function recoverDailyPenalty(c:ConditionInstance,now:number):ConditionInstance|undefined{
 if(c.name!=='Loathsome Bite'&&!(c.persistsAcrossEncounters&&c.sourceId?.includes('/rider:'))||!Number.isSafeInteger(c.expiresAtSeconds)||!Number.isSafeInteger(now)||now<0)return c;
 const remaining=Math.ceil((c.expiresAtSeconds!-now)/DAY_SECONDS);
 if(remaining<=0)return;
 return remaining<(c.value??1)?{...c,value:remaining}:c;
}
export {LIFE_TAP} from './thrallSourceIds';
export function lifeTapElapsedCondition(c:ConditionInstance):boolean{
 return c.sourceId===LIFE_TAP&&!!c.applicationId&&typeof c.expiresAtSeconds==='number'&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined&&(c.name==='Life Tap Immunity'&&c.value===undefined||c.name==='Drained'&&[1,2,3].includes(c.value??0));
}
/** Only explicitly elapsed conditions use this clock. Malformed or unknown
 * clocks cannot authorize removing a restriction. Never tick a round twice. */
export function advanceElapsedConditions(conditions:ConditionInstance[],nowSeconds:number|undefined):ConditionInstance[]{
 if(nowSeconds===undefined)return conditions;
 if(!Number.isSafeInteger(nowSeconds)||nowSeconds<0)throw Error('Invalid elapsed condition clock');
 return conditions.flatMap(c=>{
  if(shadowEnfeeblement(c)){const next=advanceCumulativeDecay(c,shadowEnfeeblementPolicy,nowSeconds);return next?[next]:[];}
  return recoverDailyPenalty(advanceIlluminationRadius(c,nowSeconds),nowSeconds)??[];
 }).filter(c=>{
  if(c.expiresAtSeconds===undefined)return true;
  if(!Number.isSafeInteger(c.expiresAtSeconds)||c.expiresAtSeconds<0||c.durationRounds!==undefined||c.expiresAt!==undefined||c.expiresOnId!==undefined)return true;
  return advanceDuration({kind:'elapsed',expiresAtSeconds:c.expiresAtSeconds},{kind:'time',nowSeconds})!==null;
 });
}
/** Only the reviewed cooldown is currently authorized to survive an encounter
 * with an absolute clock. Do not persist arbitrary combat effects. */
export function persistentElapsedCondition(c:ConditionInstance):boolean{
 return isDiseaseInoculation(c)||!!externalRecoveryGrant(c)||!!externalRemedyImmunity(c)||shadowEnfeeblement(c)||bloodInfusionCondition(c)||lifeTapElapsedCondition(c)||isElapsedRecoveryLocked(c)||isRevivalImmunity(c)||!!illuminationGrant(c)||isPersistentTimedConsumable(c)||isPersistentCoating(c)||isUtilityOilMarker(c)||c.name==='Shield Spell Immunity'&&typeof c.expiresAtSeconds==='number'&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined;
}
