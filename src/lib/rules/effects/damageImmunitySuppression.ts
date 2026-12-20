import {BLOOD_INFUSION} from '../integration/thrallSourceIds';
import type {ConditionInstance} from '../../../types/pf2e';

export {BLOOD_INFUSION} from '../integration/thrallSourceIds';
/** Exact source-owned elapsed effect. The authoritative elapsed-condition
 * owner removes it at the deadline; never mutate the creature's base IWR. */
export function bloodInfusionCondition(c:ConditionInstance):boolean{
 return c.name==='Blood Infusion'&&c.sourceId===BLOOD_INFUSION&&!!c.applicationId&&c.value===undefined&&
  Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined;
}
/** Blood Infusion also supplies a positive blood-bearing eligibility fact.
 * Callers must still validate all other requirements of their own effect. */
export function bloodInfusionActive(conditions:readonly ConditionInstance[]|undefined):boolean{
 return conditions?.some(bloodInfusionCondition)===true;
}
/** Fixed damage-immunity suppression, shared by packet and persistent
 * admission. A broader immunity or resistance is not an explicit bleed immunity. */
export function projectDamageImmunities(immunities:readonly string[],conditions:readonly ConditionInstance[]|undefined):string[]{
 return bloodInfusionActive(conditions)?immunities.filter(t=>t.trim().toLowerCase()!=='bleed'):[...immunities];
}
