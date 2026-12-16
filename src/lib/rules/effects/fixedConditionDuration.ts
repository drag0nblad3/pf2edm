import type {ConditionInstance} from '../../../types/pf2e';

/** A recipient-owned duration contribution, evaluated against the original
 * direct effect and not a condition name or the originating creature's traits. */
export interface FixedConditionDurationReduction {
 sourceId:string;
 rounds:number;
 effectTraits?:readonly string[];
 conditions:readonly ConditionInstance['name'][];
}
/** Only standalone round-counted grants may be shortened by this primitive.
 * Other lifetime owners (Sustain, elapsed clocks, afflictions, dependencies)
 * must settle their own complete application and are intentionally excluded.
 * Overlapping reductions use the largest applicable contribution once. */
export function reduceFixedConditionDurations(
 grants:readonly ConditionInstance[],effectTraits:readonly string[]|undefined,
 reductions:readonly FixedConditionDurationReduction[]
):ConditionInstance[]{
 const tags=new Set(effectTraits?.map(t=>t.trim().toLowerCase())??[]);
 return grants.map(grant=>{
  const rounds=grant.durationRounds;
  if(!Number.isSafeInteger(rounds)||rounds!<2||grant.expiresAtSeconds!==undefined||
    grant.affliction||grant.afflictionGrant||grant.sustainClock||grant.sustainSourceKind||
    grant.hexSustainRemaining!==undefined||grant.hymnRoundsRemaining!==undefined||
    grant.expiresWithCondition||grant.expiresWhileCondition||grant.conditionFloor||
    grant.firstActionWindow||grant.sourceHostilityExpiry||grant.environmentalRestraint||
    grant.holdingReachFt!==undefined||grant.impalement||grant.lodgedProjectile||
    grant.counteractTarget&&grant.persistsAcrossEncounters)return grant;
  const reduction=Math.max(0,...reductions.filter(r=>!!r.sourceId&&Number.isSafeInteger(r.rounds)&&r.rounds>0&&
    r.conditions.includes(grant.name)&&(r.effectTraits??[]).every(t=>tags.has(t)))
    .map(r=>r.rounds));
  return reduction?{...grant,durationRounds:Math.max(1,rounds!-reduction)}:grant;
 });
}
