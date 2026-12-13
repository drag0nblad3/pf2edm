import {advanceCumulativeDecay,shadowEnfeeblement,shadowEnfeeblementPolicy} from '../effects/cumulativeDecay';
import {bloodInfusionCondition} from '../effects/damageImmunitySuppression';
import {isElapsedRecoveryLocked,isRevivalImmunity} from '../effects/elapsedRecoveryLock';
import {illuminationGrant} from './illumination';
import {isPersistentTimedConsumable} from './timedConsumableEffects';
import type {ConditionInstance} from '../../../types/pf2e';
import {advanceDuration} from '../effects/durations';
export const LIFE_TAP='spells:fgmxDC2PH2TEYGKG';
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
  if(c.expiresAtSeconds===undefined)return [c];
  if(!Number.isSafeInteger(c.expiresAtSeconds)||c.expiresAtSeconds<0||c.durationRounds!==undefined||c.expiresAt!==undefined||c.expiresOnId!==undefined)return [c];
  return advanceDuration({kind:'elapsed',expiresAtSeconds:c.expiresAtSeconds},{kind:'time',nowSeconds})!==null?[c]:[];
 });
}
/** Only the reviewed cooldown is currently authorized to survive an encounter
 * with an absolute clock. Do not persist arbitrary combat effects. */
export function persistentElapsedCondition(c:ConditionInstance):boolean{
 return shadowEnfeeblement(c)||bloodInfusionCondition(c)||lifeTapElapsedCondition(c)||isElapsedRecoveryLocked(c)||isRevivalImmunity(c)||!!illuminationGrant(c)||isPersistentTimedConsumable(c)||c.name==='Shield Spell Immunity'&&typeof c.expiresAtSeconds==='number'&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined;
}
