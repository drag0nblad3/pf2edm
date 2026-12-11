import {isElapsedRecoveryLocked,isRevivalImmunity} from '../effects/elapsedRecoveryLock';
import {illuminationGrant} from './illumination';
import {isPersistentTimedConsumable} from './timedConsumableEffects';
import type {ConditionInstance} from '../../../types/pf2e';
import {advanceDuration} from '../effects/durations';
/** Only explicitly elapsed conditions use this clock. Malformed or unknown
 * clocks cannot authorize removing a restriction. Never tick a round twice. */
export function advanceElapsedConditions(conditions:ConditionInstance[],nowSeconds:number|undefined):ConditionInstance[]{
 if(nowSeconds===undefined)return conditions;
 if(!Number.isSafeInteger(nowSeconds)||nowSeconds<0)throw Error('Invalid elapsed condition clock');
 return conditions.filter(c=>{
  if(c.expiresAtSeconds===undefined)return true;
  if(!Number.isSafeInteger(c.expiresAtSeconds)||c.expiresAtSeconds<0||c.durationRounds!==undefined||c.expiresAt!==undefined||c.expiresOnId!==undefined)return true;
  return advanceDuration({kind:'elapsed',expiresAtSeconds:c.expiresAtSeconds},{kind:'time',nowSeconds})!==null;
 });
}
/** Only the reviewed cooldown is currently authorized to survive an encounter
 * with an absolute clock. Do not persist arbitrary combat effects. */
export function persistentElapsedCondition(c:ConditionInstance):boolean{
 return isElapsedRecoveryLocked(c)||isRevivalImmunity(c)||!!illuminationGrant(c)||isPersistentTimedConsumable(c)||c.name==='Shield Spell Immunity'&&typeof c.expiresAtSeconds==='number'&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined;
}
