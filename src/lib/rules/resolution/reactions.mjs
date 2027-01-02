import { createEventSchedule, openEventWindow, previewEventWindow, chooseEventReaction, finishEventReaction, closeEventWindow } from '../core/events.mjs';

/** Agent E adapter to Agent A's EventResolution and ReactionDecision contracts.
 * Provider ports are pure; the parent resolver alone commits authoritative state.
 * @typedef {import('../core/contracts').EventResolution} EventResolution
 * @typedef {import('../core/contracts').ReactionDecision} ReactionDecision
 */
function requireThat(ok, message) { if (!ok) throw new Error(message); }
const top = schedule => schedule.frames.at(-1);
const token = (schedule, reactorId) => JSON.stringify([schedule.transactionId, top(schedule).event.id, schedule.revision, reactorId]);
const empty = () => ({changes: [], events: [], trace: []});

/**
 * Required ports: candidates(state, action, event, disrupted), beginReaction(state, action,
 * choice, event, random), resumeReaction(state, action, choice, continuation,
 * nestedOutcome, random), mutate(state, change).
 *
 * Reaction execution returns {status:'finished', disruptsTrigger?, changes?,
 * events?, trace?} or {status:'window', event, moveInstanceId?, continuation,
 * changes?, events?, trace?}. The nested event itself is emitted by this driver;
 * do not also include it in events. The parent triggering event is already emitted
 * by the caller. A child action's own disruption does not automatically disrupt
 * the original trigger. Resource and effect resolution belongs to the providers.
 */
export function createReactionDriver(ports) {
  for (const name of ['candidates','beginReaction','resumeReaction','mutate']) {
    requireThat(typeof ports[name] === 'function', 'Missing reaction driver port: ' + name);
  }
  function operate(state, action, initial, decision, random) {
    let working = structuredClone(state);
    let schedule = structuredClone(initial.schedule);
    const suspended = structuredClone(initial.suspended);
    const output = empty();
    const changeIds = new Set(), eventIds = new Set(schedule.seenEvents);
    function append(result) {
      for (const change of result.changes ?? []) {
        requireThat(change.id && !changeIds.has(change.id), 'Duplicate reaction change: ' + change.id);
        changeIds.add(change.id);
        working = ports.mutate(working, structuredClone(change));
        output.changes.push(structuredClone(change));
      }
      for (const event of result.events ?? []) {
        requireThat(event.transactionId === schedule.transactionId && event.id && !eventIds.has(event.id), 'Invalid or duplicate reaction event: ' + event.id);
        eventIds.add(event.id);
        output.events.push(structuredClone(event));
      }
      output.trace.push(...structuredClone(result.trace ?? []));
    }
    function candidates() {
      return ports.candidates(working, action, top(schedule).event, top(schedule).disrupted);
    }
    function applyReaction(choice, result) {
      requireThat(result && ['finished','window'].includes(result.status), 'Invalid reaction result');
      append(result);
      if (result.status === 'finished') {
        schedule = finishEventReaction(schedule, schedule.revision, choice.id, result.disruptsTrigger === true);
      } else {
        requireThat(result.continuation !== undefined, 'Missing nested reaction continuation');
        requireThat(result.event?.parentEventId === top(schedule).event.id, 'Nested trigger must link to parent event');
        requireThat(!eventIds.has(result.event.id), 'Duplicate nested trigger event');
        suspended.push({choiceId: choice.id, continuation: structuredClone(result.continuation)});
        schedule = openEventWindow(schedule, schedule.revision, result.event, result.moveInstanceId);
        eventIds.add(result.event.id);
        output.events.push(structuredClone(result.event));
      }
    }
    if (decision) {
      const offer = initial.offer;
      requireThat(offer && decision.transactionId === schedule.transactionId && decision.windowId === offer.windowId, 'Stale reaction window');
      requireThat(decision.choiceId === null || offer.choiceIds.includes(decision.choiceId), 'Reaction choice was not offered');
      const legal = candidates();
      const current = previewEventWindow(schedule, legal);
      // No silent reassignment of a decline to another reactor. The enclosing
      // transaction freezes unrelated actions and retries via its own receipt.
      requireThat(current.status === 'pending' && current.reactorId === offer.reactorId &&
        token(schedule,current.reactorId) === offer.windowId, 'Reaction offer no longer eligible');
      const selected = chooseEventReaction(schedule, schedule.revision, legal, offer.reactorId, decision.choiceId);
      schedule = selected.schedule;
      output.trace.push({phase:'reaction',ruleId:selected.accepted?.actionId ?? top(schedule).event.actionId,
        outcome:selected.accepted ? 'applied' : 'observed',detail:selected.accepted ? 'Reaction selected' : 'Reaction declined'});
      if (selected.accepted) applyReaction(selected.accepted, ports.beginReaction(working, action, selected.accepted, top(schedule).event, random));
    }
    // Each nested close either completes an active reaction or opens another
    // window. Bound pathological authoring loops, never silently drop a trigger.
    for (let iterations=0; iterations<1024; iterations++) {
      const legal = candidates();
      const preview = previewEventWindow(schedule, legal);
      if (preview.status === 'pending') {
        const windowId = token(schedule, preview.reactorId);
        const continuation = {version:1,schedule,suspended,offer:{windowId,reactorId:preview.reactorId,choiceIds:preview.choices.map(c=>c.id)}};
        return {schedule, resolution:{status:'pending',windowId,choices:preview.choices,continuation,...output}};
      }
      requireThat(preview.status === 'closable', 'Unfinished reaction without nested trigger');
      const closed = closeEventWindow(schedule, schedule.revision, legal);
      schedule = closed.schedule;
      if (!schedule.frames.length) {
        requireThat(suspended.length === 0, 'Orphaned reaction continuation');
        return {schedule,resolution:{status:closed.disrupted ? 'disrupted' : 'continue',...output}};
      }
      const parent = top(schedule).active;
      const saved = suspended.pop();
      requireThat(parent && saved?.choiceId === parent.id, 'Mismatched nested continuation');
      applyReaction(parent, ports.resumeReaction(working, action, parent, saved.continuation,
        {event:closed.event,disrupted:closed.disrupted},random));
    }
    throw new Error('Reaction execution exceeded automatic transition limit');
  }
  const driver = {
    /** Start a root window. Retain returned schedule between sequential move
     * windows in a phased effect runner to preserve per-move deduplication.
     */
    open(state, action, event, random, previousSchedule, moveInstanceId) {
      const prior = previousSchedule ?? createEventSchedule(event.transactionId);
      requireThat(prior.frames.length === 0, 'Previous root reaction window is still open');
      return operate(state, action, {schedule:openEventWindow(prior,prior.revision,event,moveInstanceId),suspended:[]},null,random);
    },
    resume(state, action, continuation, decision, random) {
      requireThat(continuation?.version === 1 && continuation.schedule?.frames?.length && Array.isArray(continuation.suspended), 'Invalid reaction continuation');
      return operate(state, action, continuation, decision, random);
    },
    /** Directly compatible with Agent A's onStart / resumeStart ports. Phased
     * resolution callers may instead use open/resume and retain schedule.
     */
    onStart(state, action, event, random) {
      return driver.open(state,action,event,random).resolution;
    },
    resumeStart(state, action, continuation, decision, random) {
      return driver.resume(state,action,continuation,decision,random).resolution;
    }
  };
  return driver;
}
