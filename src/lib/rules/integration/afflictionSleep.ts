import type {ConditionInstance} from '../../../types/pf2e';

/** Damage wakes a creature that a stage of an affliction put to sleep. The
 * affliction keeps its stage and its clock: its carrier records the waking, so
 * the sleep returns only when a stage grants it again. */
export function wakeFromAffliction(conditions:readonly ConditionInstance[]):ConditionInstance[]{
 const asleep=new Map(conditions.flatMap(c=>c.name==='Unconscious'&&c.afflictionGrant&&!c.afflictionGrant.recoveryLocked?[[c.afflictionGrant.instanceId,c.afflictionGrant.effectId] as const]:[]));
 if(!asleep.size)return [...conditions];
 return conditions.flatMap(c=>{
  if(c.name==='Unconscious'&&c.afflictionGrant&&asleep.has(c.afflictionGrant.instanceId))return [];
  const effectId=c.affliction&&asleep.get(c.affliction.occurrence.lifecycle.instanceId);
  return [effectId?{...c,affliction:{...c.affliction!,stageConditionReductions:{...c.affliction!.stageConditionReductions,[effectId]:1}}}:c];
 });
}
