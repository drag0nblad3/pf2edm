/** Internal activity sequencing. No duplicate cost, trait, MAP or damage math.
 * Parent has paid; child definitions remain authoritative. Other resources are
 * not automatically waived. Specific exceptions go through Agent A's resolver.
 */
/** @typedef {{actionId: string, optional?: boolean, damageGroup?: string, binding?: object}} ActivityStep */
/** @typedef {{id: string, steps: ActivityStep[], mapTiming: 'sequential' | 'deferred'}} ActivityPlan */
function requireThat(ok, message) { if (!ok) throw new Error(message); }
export function createActivity(plan, instanceId) {
  requireThat(typeof instanceId === 'string' && instanceId && plan.id && Array.isArray(plan.steps) && plan.steps.length, 'Invalid activity plan');
  requireThat(plan.mapTiming === 'sequential' || plan.mapTiming === 'deferred', 'Missing MAP timing');
  requireThat(plan.steps.every(s => typeof s.actionId === 'string' && s.actionId.length), 'Invalid child action');
  return {plan: structuredClone(plan), instanceId, revision: 0, index: 0, active: false, status: 'running', deferredMap: 0, outcomes: []};
}
function advance(activity, expectedRevision) {
  requireThat(activity.revision === expectedRevision, 'Stale activity continuation');
  requireThat(Number.isSafeInteger(activity.revision) && activity.revision < Number.MAX_SAFE_INTEGER, 'Invalid revision');
  requireThat(activity.status === 'running', 'Activity is no longer running');
  const next = structuredClone(activity);
  next.revision++;
  return next;
}
const childId = activity => JSON.stringify([activity.instanceId, activity.index]);
/** Revalidate child eligibility against current provisional state. Do not re-charge
 * its ordinary action-economy cost. Other costs and traits are unchanged.
 */
export function startActivityStep(activity, expectedRevision) {
  const next = advance(activity, expectedRevision);
  requireThat(!next.active && next.index < next.plan.steps.length, 'Activity child unavailable');
  const definition = next.plan.steps[next.index];
  next.active = true;
  return {activity: next, child: {instanceId: childId(next), parentInstanceId: next.instanceId, actionId: definition.actionId,
    optional: definition.optional === true, waiveActionEconomyCost: true, mapTiming: next.plan.mapTiming,
    ...(definition.damageGroup === undefined ? {} : {damageGroup: definition.damageGroup}),
    ...(definition.binding === undefined ? {} : {binding: structuredClone(definition.binding)})}};
}
/** mapAdvance comes from numerical/resolver rules, not inferred from traits or hits.
 * Caller applies the returned count exactly once in the enclosing transaction.
 * Not every disrupted child stops the parent: stopActivity is explicit.
 */
export function finishActivityStep(activity, expectedRevision, instanceId, outcome, mapAdvance, stopActivity = false) {
  const next = advance(activity, expectedRevision);
  requireThat(next.active && instanceId === childId(next), 'Wrong or inactive activity child');
  requireThat(['completed', 'skipped', 'disrupted'].includes(outcome), 'Invalid child outcome');
  requireThat(Number.isSafeInteger(mapAdvance) && mapAdvance >= 0, 'Invalid attack count increment');
  requireThat(outcome !== 'skipped' || (next.plan.steps[next.index].optional === true && mapAdvance === 0), 'Only optional children may be skipped without resolution');
  next.outcomes.push({instanceId, actionId: next.plan.steps[next.index].actionId, outcome});
  next.active = false;
  next.index++;
  let applyMapAdvance = mapAdvance;
  if (next.plan.mapTiming === 'deferred') {
    next.deferredMap += mapAdvance;
    requireThat(Number.isSafeInteger(next.deferredMap), 'Attack count overflow');
    applyMapAdvance = 0;
  }
  if (stopActivity || next.index === next.plan.steps.length) {
    next.status = stopActivity ? 'disrupted' : 'completed';
    if (next.plan.mapTiming === 'deferred') {
      applyMapAdvance = next.deferredMap;
      next.deferredMap = 0;
    }
  }
  return {activity: next, applyMapAdvance};
}
/** Stop between children after revalidation, preserving incurred MAP increments.
 * Finalize an active child first, including its actual attack-count contribution.
 */
export function interruptActivity(activity, expectedRevision) {
  const next = advance(activity, expectedRevision);
  requireThat(!next.active, 'Finalize active child before interrupting activity');
  next.status = 'disrupted';
  const applyMapAdvance = next.deferredMap;
  next.deferredMap = 0;
  return {activity: next, applyMapAdvance};
}
