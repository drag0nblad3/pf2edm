/** Internal scheduling for Agent A's shared event and reaction contracts.
 * The transaction owner must atomically publish the enclosing continuation.
 * This module does not spend resources, roll dice, or apply effects.
 */
/** @typedef {import('./contracts').RuleEvent} RuleEvent */
/** @typedef {import('./contracts').ReactionChoice} ReactionChoice */
/** @typedef {{event: RuleEvent, moveInstanceId?: string, decided: string[], active: ReactionChoice | null, disrupted: boolean, responseAccepted?: boolean}} Frame */
/** @typedef {{transactionId: string, revision: number, frames: Frame[], seenEvents: string[], moveOpportunities: string[]}} Schedule */
function requireThat(ok, message) { if (!ok) throw new Error(message); }
const top = schedule => schedule.frames.at(-1);
const key = (...parts) => JSON.stringify(parts);

/** @returns {Schedule} */
export function createEventSchedule(transactionId) {
  requireThat(typeof transactionId === 'string' && transactionId.length, 'Missing transaction ID');
  return {transactionId, revision: 0, frames: [], seenEvents: [], moveOpportunities: []};
}
function advance(schedule, expectedRevision) {
  requireThat(expectedRevision === schedule.revision, 'Stale reaction continuation');
  requireThat(Number.isSafeInteger(schedule.revision) && schedule.revision < Number.MAX_SAFE_INTEGER, 'Invalid revision');
  const next = structuredClone(schedule);
  next.revision++;
  return next;
}
/** Open before the interruptible effect. Only movement-trigger windows receive
 * moveInstanceId (the execution identity, not the action definition ID).
 */
export function openEventWindow(schedule, expectedRevision, event, moveInstanceId) {
  const next = advance(schedule, expectedRevision);
  requireThat(event.transactionId === next.transactionId && typeof event.id === 'string' && event.id.length, 'Invalid event identity');
  requireThat(!next.seenEvents.includes(event.id), 'Duplicate event occurrence');
  requireThat(!next.frames.length || top(next).active !== null, 'Nested window requires active reaction');
  requireThat(moveInstanceId === undefined || (typeof moveInstanceId === 'string' && moveInstanceId.length), 'Invalid move instance');
  next.seenEvents.push(event.id);
  next.frames.push({event: structuredClone(event), ...(moveInstanceId === undefined ? {} : {moveInstanceId}), decided: [], active: null, disrupted: false});
  return next;
}
/** Pure preview. Supply freshly discovered legal candidates in explicit adjudication
 * order. One reactor chooses one response (or declines), not one response per feat.
 */
export function previewEventWindow(schedule, candidates) {
  const frame = top(schedule);
  requireThat(frame, 'No open reaction window');
  if (frame.active) return {status: 'resolving', choice: structuredClone(frame.active)};
  if(frame.event.data?.responsePolicy==='first-accepted'&&frame.responseAccepted===true)return {status:'closable',disrupted:frame.disrupted};
  const ids = new Set(), eligible = [];
  for (const candidate of candidates) {
    requireThat(candidate.eventId === frame.event.id && candidate.id && candidate.reactorId && candidate.actionId, 'Invalid reaction candidate');
    requireThat(!ids.has(candidate.id), 'Duplicate reaction choice ID');
    ids.add(candidate.id);
    if (frame.decided.includes(candidate.reactorId)) continue;
    if (frame.moveInstanceId !== undefined && schedule.moveOpportunities.includes(key(frame.moveInstanceId, candidate.reactorId))) continue;
    eligible.push(candidate);
  }
  if (!eligible.length) return {status: 'closable', disrupted: frame.disrupted};
  const reactorId = eligible[0].reactorId;
  return {status: 'pending', reactorId, choices: structuredClone(eligible.filter(c => c.reactorId === reactorId))};
}
/** null explicitly declines. The caller executes an accepted choice through the
 * authoritative resolver; a scheduler revision alone is not a storage-level CAS.
 */
export function chooseEventReaction(schedule, expectedRevision, candidates, reactorId, choiceId) {
  const next = advance(schedule, expectedRevision);
  const preview = previewEventWindow(next, candidates);
  requireThat(preview.status === 'pending' && preview.reactorId === reactorId, 'Reaction reactor is not currently eligible');
  const choice = choiceId === null ? null : preview.choices.find(c => c.id === choiceId);
  requireThat(choiceId === null || choice, 'Reaction choice is no longer eligible');
  const frame = top(next);
  frame.decided.push(reactorId);
  if (frame.moveInstanceId !== undefined) next.moveOpportunities.push(key(frame.moveInstanceId, reactorId));
  frame.active = choice ?? null;
  return {schedule: next, accepted: choice ? structuredClone(choice) : null};
}
/** A nested frame must close before its outer reaction finishes. Disruption is
 * an explicit outcome of the reaction rule, never inferred from a critical hit.
 */
export function finishEventReaction(schedule, expectedRevision, choiceId, disruptsTrigger = false) {
  const next = advance(schedule, expectedRevision);
  const frame = top(next);
  requireThat(frame?.active && frame.active.id === choiceId, 'Reaction not active in current window');
  frame.active = null;
  if(frame.event.data?.responsePolicy==='first-accepted')frame.responseAccepted=true;
  frame.disrupted ||= disruptsTrigger === true;
  return next;
}
/** Recollect eligibility after every decision and reaction effect; disruption alone
 * does not remove other candidates. Caller decides what is still legally eligible.
 */
export function closeEventWindow(schedule, expectedRevision, candidates) {
  const next = advance(schedule, expectedRevision);
  requireThat(previewEventWindow(next, candidates).status === 'closable', 'Reaction window still has pending work');
  const frame = next.frames.pop();
  return {schedule: next, event: frame.event, disrupted: frame.disrupted};
}
