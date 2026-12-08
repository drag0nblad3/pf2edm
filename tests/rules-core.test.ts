import type { ActionDefinition, ActionRequest, RuleContext, RuleSource, StateChange } from '../src/lib/rules/core/contracts';
import { EffectRegistry } from '../src/lib/rules/core/effectRegistry';
import { ActionResolver, type ResolverPorts } from '../src/lib/rules/core/actionResolver';
import { RuleRegistry } from '../src/lib/rules/core/ruleRegistry';
import { resolveException } from '../src/lib/rules/core/exceptions';
import { validateActionDefinition } from '../src/lib/rules/core/definitionValidation';
import { matchesPredicate, isPredicate } from '../src/lib/rules/core/predicates';
import { MemoryRuleSnapshotStore, RecordedRandom, SeededRandom } from '../src/lib/rules/core/transactionSupport';
import type { RuleSnapshot } from '../src/lib/rules/core/transactions';

// No runtime, compendium, React, or network dependencies. Run: bun tests/rules-core.test.ts
function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
const source: RuleSource = { id: 'test:source', kind: 'basic', name: 'Fixture' };
const definition: ActionDefinition = {
  id: 'test:action', source, automation: 'automated',
  traits: { action: [{ id: 'attack' }], weapon: [{ id: 'agile' }] },
  target: { min: 1, max: 1, kind: 'creature' },
  costs: [{ id: 'action-cost', resource: 'actions', amount: 1 }], effects: [],
};
type State = { actions: number; hits: number; disruptions: number; pending: boolean; disrupted: boolean };
const registry = new RuleRegistry();
registry.registerAction(definition);
const change = (id: string, key: 'actions' | 'hits' | 'disruptions', delta: number): StateChange =>
  ({ id, type: key, entityId: 'a', source, data: { delta } });
let draws = 0;
const random = { next: () => { draws++; return 0.5; } };
const ports: ResolverPorts<State> = {
  authorizeChild: () => [], // Synthetic test policy only; real activity rules are delegated to E.
  context: (state, d, request): RuleContext => ({
    actorId: request.actorId, targetIds: request.targetIds, source: d.source, actionId: d.id,
    traits: d.traits, options: [], facts: { actions: state.actions },
  }),
  validate: (state, action) => action.costs.reduce((sum, c) => sum + c.amount, 0) > state.actions
    ? [{ code: 'insufficient-actions', ruleId: 'action-cost', message: 'Too few actions' }] : [],
  pay: (_state, action) => action.costs.map(c => change(c.id, 'actions', -c.amount)),
  mutate: (state, c) => {
    const key = c.type as 'actions' | 'hits' | 'disruptions';
    return { ...state, [key]: state[key] + Number(c.data.delta) };
  },
  onStart: state => state.pending ? { status: 'pending', choices: [], continuation: null }
    : { status: state.disrupted ? 'disrupted' : 'continue', changes: state.disrupted ? [change('reaction', 'disruptions', 1)] : [], events: [], trace: [] },
  resolve: (_state, _action, rng) => { rng.next(); return { changes: [change('hit', 'hits', 1)], events: [], trace: [] }; },
};
const resolver = new ActionResolver(registry, ports);
const initial: RuleSnapshot<State> = { revision: 0, state: { actions: 3, hits: 0, disruptions: 0, pending: false, disrupted: false }, receipts: [] };
const request: ActionRequest = { id: 'tx1', actionId: definition.id, actorId: 'a', targetIds: ['b'] };
assert(resolver.availability(initial, request).allowed, 'available');
assert(draws === 0 && initial.state.actions === 3, 'preview is pure');
assert(resolver.execute(initial, request, 1, random).status === 'rejected', 'stale revision rejected');
assert(resolver.execute(initial, { ...request, targetIds: [] }, 0, random).status === 'rejected', 'invalid targets rejected');
assert(draws === 0, 'invalid actions never roll');
const done = resolver.execute(initial, request, 0, random);
assert(done.status === 'completed', 'action completes');
assert(done.snapshot.state.actions === 2 && done.snapshot.state.hits === 1, 'cost and effect committed');
assert(initial.state.actions === 3 && initial.state.hits === 0, 'original snapshot unchanged');
assert(done.snapshot.revision === 1 && Number(draws) === 1, 'revision and single roll');
assert(done.receipt.events.map(e => e.type).join(',') === 'action.declared,action.started,action.completed', 'event order');
const replay = resolver.execute(done.snapshot, request, 0, random);
assert(replay.status === 'replayed' && Number(draws) === 1 && replay.snapshot.state.actions === 2, 'retry cannot double spend or reroll');
assert(resolver.execute(done.snapshot, { ...request, targetIds: ['c'] }, 1, random).status === 'rejected', 'transaction ID collision rejected');
const interrupted = resolver.execute({ ...initial, state: { ...initial.state, disrupted: true } }, request, 0, random);
assert(interrupted.status === 'disrupted', 'disruption recorded');
assert(interrupted.snapshot.state.actions === 2 && interrupted.snapshot.state.disruptions === 1 && interrupted.snapshot.state.hits === 0, 'disruption retains cost and reaction but skips effect');
assert(Number(draws) === 1, 'disrupted effect never rolls');
const pending = resolver.execute({ ...initial, state: { ...initial.state, pending: true } }, request, 0, random);
assert(pending.status === 'rejected' && pending.snapshot.state.actions === 3, 'unsupported pending window publishes no provisional state');
const context = ports.context(initial.state, definition, request);
assert(matchesPredicate({ trait: { domain: 'weapon', id: 'agile' } }, context), 'weapon trait found');
assert(!matchesPredicate({ trait: { domain: 'action', id: 'agile' } }, context), 'weapon trait not inherited indiscriminately');
assert(!matchesPredicate({ fact: 'missing', equals: null }, context), 'missing fact not null');
const exception = { id: 'e', source, domain: 'cost' as const, targetRuleId: 'action-cost', priority: 1, operation: { type: 'suppress' as const } };
assert(resolveException('cost', 'action-cost', [exception], context).winner?.id === 'e', 'exact exception');
assert(!resolveException('restriction', 'action-cost', [exception], context).winner, 'exception domain isolated');
assert(!resolveException('cost', 'different-cost', [exception], context).winner, 'exception target isolated');
const conflict = resolveException('cost', 'action-cost', [exception, { ...exception, id: 'e2', operation: { type: 'replace', value: 2 } }], context);
assert(conflict.issues.length === 1 && !conflict.winner, 'conflicting precedence fails closed');
registry.registerAction({ ...definition, id: 'test:unsupported', elements: [{ id: 'unknown', source, type: 'unmapped', data: {} }] });
assert(!resolver.availability(initial, { ...request, actionId: 'test:unsupported' }).allowed, 'unsupported elements never silently execute');
const duplicate = new ActionResolver(registry, { ...ports, resolve: () => ({ changes: [change('action-cost', 'hits', 1)], events: [], trace: [] }) });
assert(duplicate.execute(initial, request, 0, random).status === 'rejected' && initial.state.actions === 3, 'duplicate mutation aborts transaction');

const activeSource: RuleSource = { id: 'item:test', kind: 'item', name: 'Test equipment' };
const named = { id: 'test:must-have-hands', predicate: { option: 'has-hands' }, message: 'Hands required' };
registry.registerAction({ ...definition, id: 'test:named', requirements: [
  { id: 'test:other', predicate: { all: [] } }, named,
] });
const namedRequest = { ...request, id: 'named1', actionId: 'test:named' };
assert(!resolver.availability(initial, namedRequest).allowed, 'named restriction applies');
const grant = { id: 'grant:hands', source: activeSource, domain: 'restriction' as const,
  targetRuleId: named.id, priority: 1, operation: { type: 'suppress' as const } };
const granted = new ActionResolver(registry, { ...ports, contribute: () => ({ exceptions: [grant] }) });
assert(granted.availability(initial, namedRequest).allowed, 'active item exception targets named rule');
registry.registerAction({ ...definition, id: 'test:reordered', requirements: [
  named, { id: 'test:other', predicate: { all: [] } },
] });
assert(granted.availability(initial, { ...namedRequest, actionId: 'test:reordered' }).allowed, 'reordering does not change named target');
const inherited = new ActionResolver(registry, { ...ports, contribute: () => ({
  requirements: [{ id: 'condition:restriction', predicate: { option: 'can-act' }, message: 'Condition prevents action' }],
}) });
assert(inherited.availability(initial, request).issues.some(i => i.ruleId === 'condition:restriction'), 'inherited restriction rejects action');
const modifier = { id: 'item:bonus', source: activeSource, selector: 'attack', type: 'item' as const, value: 1 };
registry.registerElement({ type: 'fixture-modifier', collect: () => ({ modifiers: [modifier] }) });
const activeElement = { id: 'instance:item:bonus', type: 'fixture-modifier', source: activeSource, data: {} };
let resolvedValue = -1;
const phases: string[] = [];
const refresh = new ActionResolver(registry, { ...ports,
  contribute: (state, _definition, _context, phase) => {
    phases.push(phase);
    return { elements: state.disruptions === 0 ? [activeElement] : [] };
  },
  onStart: (_state, action) => {
    assert(action.modifiers.length === 1, 'pre-window item modifier collected');
    return { status: 'continue', changes: [change('remove-item', 'disruptions', 1)], events: [], trace: [] };
  },
  resolve: (_state, action) => {
    resolvedValue = action.modifiers.length;
    return { changes: [], events: [], trace: [] };
  },
});
const refreshed = refresh.execute(initial, { ...request, id: 'refresh' }, 0, random);
assert(refreshed.status === 'completed' && Number(resolvedValue) === 0 && refreshed.snapshot.state.actions === 2,
  'post-window contributions refresh without double charging');
assert(phases.join(',') === 'validation,resolution', 'provider called in explicit phases');
const double = new ActionResolver(registry, { ...ports, contribute: () => ({ elements: [activeElement], modifiers: [modifier] }) });
assert(double.availability(initial, request).issues.some(i => i.code === 'duplicate-modifier'), 'duplicate active/element contribution fails closed');
const store = new MemoryRuleSnapshotStore(initial);
assert(store.compareAndSwap(0, done.snapshot), 'atomic commit accepted');
assert(!store.compareAndSwap(0, done.snapshot), 'stale atomic commit rejected');
assert(!store.compareAndSwap(1, { ...done.snapshot, revision: 3 }), 'skipped revision rejected');
const copied = store.read(); copied.state.actions = 99;
assert(store.read().state.actions === 2, 'store does not expose mutable internal snapshot');
let tapeDraws = 0;
const tape = new RecordedRandom({ next: () => ++tapeDraws / 10 });
assert(tape.next() === 0.1 && tape.next() === 0.2, 'random stream records draws');
tape.rewind(0);
assert(tape.next() === 0.1 && Number(tapeDraws) === 2, 'rewind does not reroll');
const restored = new RecordedRandom({ next: () => 0.3 }, JSON.parse(JSON.stringify(tape.checkpoint())));
assert(restored.next() === 0.2 && restored.next() === 0.3, 'serialized tape replays then continues');

const offer = (id: string) => ({ id: 'choice:' + id, reactorId: 'b', eventId: 'react:' + id, actionId: 'reaction:test' });
let resumedCalls = 0, paidCalls = 0, reactionDraws = 0;
const rng = { next: () => ++reactionDraws / 10 };
const resumable = new ActionResolver(registry, {
  ...ports,
  pay: (state, action) => { paidCalls++; return ports.pay(state, action); },
  onStart: (_state, _action, _event, random) => {
    assert(random.next() === 0.1, 'initial window draw');
    return { status: 'pending', windowId: 'w1', choices: [offer('one')], continuation: { step: 1 },
      changes: [change('prior-effect', 'hits', 1)] };
  },
  resumeStart: (state, _action, continuation, decision, random) => {
    resumedCalls++;
    assert(state.actions === 2, 'cost already paid in working state');
    assert(state.hits === 1, 'prior effect retained across pause');
    if (decision.windowId === 'w1') {
      assert(decision.choiceId === 'choice:one' && random.next() === 0.2, 'accepted reaction and new roll');
      return { status: 'pending', windowId: 'w2', choices: [offer('two')], continuation: { step: 2 },
        changes: [change('first-reaction', 'disruptions', 1)] };
    }
    assert(state.disruptions === 1 && decision.choiceId === null, 'second window sees accepted first reaction and decline');
    assert(JSON.stringify(continuation) === '{"step":2}', 'correct continuation restored');
    return { status: 'disrupted', changes: [], events: [], trace: [] };
  },
});
const reactionRequest = { ...request, id: 'reaction-tx' };
const first = resumable.execute(initial, reactionRequest, 0, rng);
assert(first.status === 'pending' && first.snapshot.revision === 1 && first.pending.workingState.actions === 2, 'first suspension persists paid costs');
assert(first.snapshot.state.actions === 3 && first.snapshot.state.hits === 0, 'public state remains baseline pending commit');
assert(first.pending.random.draws.length === 1 && first.pending.random.cursor === 1, 'random checkpoint retained');
const pendingStore = new MemoryRuleSnapshotStore(initial);
assert(pendingStore.compareAndSwap(0, first.snapshot), 'publish pending envelope atomically');
const replayFirst = resumable.execute(first.snapshot, reactionRequest, 0, rng);
assert(replayFirst.status === 'pending' && replayFirst.replayed && Number(paidCalls) === 1 && Number(reactionDraws) === 1, 'duplicate action does not start twice');
assert(!resumable.availability(first.snapshot, { ...reactionRequest, id: 'different' }).allowed, 'pending transaction blocks unrelated action preview');
assert(resumable.execute(first.snapshot, { ...reactionRequest, id: 'different' }, 1, rng).status === 'rejected', 'no unrelated action while suspended');
const response1 = { id: 'response1', transactionId: reactionRequest.id, windowId: 'w1', choiceId: 'choice:one' };
assert(resumable.resume(first.snapshot, { ...response1, choiceId: 'fake' }, 1, rng).status === 'rejected', 'unoffered choice rejected');
assert(resumable.resume(first.snapshot, response1, 0, rng).status === 'rejected', 'stale response rejected');
assert(Number(resumedCalls) === 0, 'invalid response never dispatches');
const serialized = JSON.parse(JSON.stringify(first.snapshot)) as RuleSnapshot<State>;
const second = resumable.resume(serialized, response1, 1, rng);
assert(second.status === 'pending' && second.snapshot.revision === 2 && second.pending.windowId === 'w2', 'resume from serialized snapshot to next window');
assert(second.pending.random.draws.length === 2 && second.pending.workingState.disruptions === 1, 'partial effects and draws retained');
assert(pendingStore.compareAndSwap(1, second.snapshot), 'publish second pending window');
const replayResponse = resumable.resume(second.snapshot, response1, 1, rng);
assert(replayResponse.status === 'pending' && replayResponse.replayed && Number(resumedCalls) === 1, 'duplicate response replays current pending state');
assert(resumable.resume(second.snapshot, { ...response1, choiceId: null }, 2, rng).status === 'rejected', 'changed response ID rejected');
assert(resumable.resume(second.snapshot, { ...response1, id: 'late' }, 2, rng).status === 'rejected', 'old window rejected even with fresh revision');
const response2 = { id: 'response2', transactionId: reactionRequest.id, windowId: 'w2', choiceId: null };
const terminal = resumable.resume(second.snapshot, response2, 2, rng);
assert(terminal.status === 'disrupted' && !terminal.snapshot.pending && terminal.snapshot.revision === 3, 'terminal disruption clears pending envelope');
assert(terminal.snapshot.state.actions === 2 && terminal.snapshot.state.hits === 1 && terminal.snapshot.state.disruptions === 1, 'terminal disruption commits costs and legitimate prior effects only');
assert(terminal.receipt.decisions?.length === 2 && Number(paidCalls) === 1 && Number(reactionDraws) === 2, 'decision history, single payment and no repeated draws');
assert(pendingStore.compareAndSwap(2, terminal.snapshot) && !pendingStore.compareAndSwap(2, terminal.snapshot), 'terminal commit once');
assert(resumable.resume(terminal.snapshot, response2, 2, rng).status === 'replayed' && Number(resumedCalls) === 2, 'terminal decision replay is idempotent');
assert(resumable.resume(terminal.snapshot, { ...response2, id: 'unknown' }, 3, rng).status === 'rejected', 'unrecorded terminal response rejected');

const repeatedWindow = new ActionResolver(registry, { ...ports,
  onStart: () => ({ status: 'pending', windowId: 'same', choices: [offer('one')], continuation: null }),
  resumeStart: () => ({ status: 'pending', windowId: 'same', choices: [offer('two')], continuation: null }),
});
const repeating = repeatedWindow.execute(initial, reactionRequest, 0, random);
assert(repeating.status === 'pending', 'repeated-window fixture starts');
const rejectedRepeat = repeatedWindow.resume(repeating.snapshot, { ...response1, windowId: 'same' }, 1, random);
assert(rejectedRepeat.status === 'rejected' && rejectedRepeat.snapshot.revision === 1 && rejectedRepeat.snapshot.pending?.windowId === 'same',
  'duplicate window fails closed and preserves pending transaction');

const accepted = new ActionResolver(registry, { ...ports,
  onStart: () => ({ status: 'pending', windowId: 'confirm', choices: [offer('one')], continuation: null }),
  resumeStart: () => ({ status: 'continue', changes: [], events: [], trace: [] }),
});
const confirming = accepted.execute(initial, reactionRequest, 0, random);
assert(confirming.status === 'pending', 'completion fixture starts');
const completedResume = accepted.resume(confirming.snapshot, { ...response1, windowId: 'confirm', choiceId: null }, 1, random);
assert(completedResume.status === 'completed' && completedResume.snapshot.state.actions === 2 && completedResume.snapshot.state.hits === 1,
  'decline resumes and completes normal effect once');

let startCalls = 0, effectCalls = 0, laterCalls = 0, laterDraws = 0;
const laterRandom = { next: () => ++laterDraws / 10 };
const later = new ActionResolver(registry, { ...ports,
  onStart: () => { startCalls++; return { status: 'pending', windowId: 'declare', choices: [offer('one')], continuation: null }; },
  resumeStart: () => ({ status: 'continue', changes: [], events: [], trace: [] }),
  resolve: () => { throw Error('legacy effect path must never run with phased execution'); },
  resolvePhased: (_state, _action, rng) => {
    effectCalls++;
    const roll = rng.next();
    return { status: 'pending', windowId: 'damage', choices: [offer('two')], continuation: { roll },
      changes: [change('movement-before-damage', 'hits', 1)] };
  },
  resumeResolution: (state, _action, continuation, decision, rng) => {
    laterCalls++;
    assert(state.actions === 2 && state.hits === 1, 'later phase observes already committed working effects');
    assert(JSON.stringify(continuation) === '{"roll":0.1}', 'pre-damage roll preserved in continuation');
    assert(decision.windowId === 'damage' && decision.choiceId === 'choice:two', 'damage window decision routed to correct phase');
    assert(rng.next() === 0.2, 'subsequent roll is next draw, not replay of prior roll');
    return { status: 'continue', changes: [change('damage-after-reaction', 'hits', 2)], events: [], trace: [] };
  },
});
const lateRequest = { ...request, id: 'late-phase' };
const lateStart = later.execute(initial, lateRequest, 0, laterRandom);
assert(lateStart.status === 'pending' && lateStart.pending.phase === 'start', 'start phase persists');
const lateFirst = later.resume(lateStart.snapshot, { id: 'late1', transactionId: lateRequest.id, windowId: 'declare', choiceId: null }, 1, laterRandom);
assert(lateFirst.status === 'pending' && lateFirst.pending.phase === 'resolution', 'start window advances to resolution window');
assert(lateFirst.pending.workingState.hits === 1 && lateFirst.pending.random.draws.length === 1, 'partial resolution preserved');
const lateDecision = { id: 'late2', transactionId: lateRequest.id, windowId: 'damage', choiceId: 'choice:two' };
const lateFinal = later.resume(JSON.parse(JSON.stringify(lateFirst.snapshot)), lateDecision, 2, laterRandom);
assert(lateFinal.status === 'completed' && lateFinal.snapshot.state.actions === 2 && lateFinal.snapshot.state.hits === 3, 'later window finishes once');
assert(Number(startCalls) === 1 && Number(effectCalls) === 1 && Number(laterCalls) === 1 && Number(laterDraws) === 2, 'no repeated start/effect/roll');
assert(later.resume(lateFinal.snapshot, lateDecision, 2, laterRandom).status === 'replayed' && Number(laterCalls) === 1, 'later-phase response replay');
const lateDisruption = new ActionResolver(registry, { ...ports,
  resolvePhased: () => ({ status: 'pending', windowId: 'mid-move', choices: [offer('one')], continuation: null,
    changes: [change('first-square', 'hits', 1)] }),
  resumeResolution: () => ({ status: 'disrupted', changes: [change('interrupt', 'disruptions', 1)], events: [], trace: [] }),
});
const moving = lateDisruption.execute(initial, lateRequest, 0, random);
assert(moving.status === 'pending' && moving.pending.phase === 'resolution', 'direct mid-effect suspension');
const stopped = lateDisruption.resume(moving.snapshot, { id: 'stop', transactionId: lateRequest.id, windowId: 'mid-move', choiceId: 'choice:one' }, 1, random);
assert(stopped.status === 'disrupted' && stopped.snapshot.state.actions === 2 && stopped.snapshot.state.hits === 1 && stopped.snapshot.state.disruptions === 1,
  'mid-effect disruption preserves prior effects without completing the rest');

const scoped = new ActionResolver(registry, { ...ports,
  contextForRoll: (state, d, r, scope) => ({ ...ports.context(state, d, r), facts: { subject: scope.subjectId }, options: ['subject:' + scope.subjectId] }),
  contribute: (_state, _definition, ctx) => ({ modifiers: ctx.roll?.subjectId === 'b' ? [modifier] : [] }),
});
const multiTargetRequest = { ...request, targetIds: ['b', 'c'] };
const saveB = scoped.collectForRoll(initial.state, multiTargetRequest, { id: 'save-b', kind: 'save', selector: 'reflex', subjectId: 'b', opposingId: 'a' });
const saveC = scoped.collectForRoll(initial.state, multiTargetRequest, { id: 'save-c', kind: 'save', selector: 'reflex', subjectId: 'c', opposingId: 'a' });
assert(saveB.context.actorId === 'a' && saveB.context.roll?.subjectId === 'b' && saveB.modifiers.length === 1, 'save subject distinct from root actor');
assert(saveC.context.facts.subject === 'c' && saveC.modifiers.length === 0 && !saveC.context.options.includes('subject:b'), 'fresh roll context prevents target leakage');
let absentProvider = false;
try { resolver.collectForRoll(initial.state, request, { id: 'roll', kind: 'save', selector: 'reflex', subjectId: 'b' }); } catch { absentProvider = true; }
assert(absentProvider, 'missing roll provider fails explicitly');

registry.registerAction({ ...definition, id: 'test:child', traits: { action: [{ id: 'move' }] },
  costs: [{ id: 'child-actions', resource: 'actions', amount: 1 }, { id: 'child-item', resource: 'consumable', amount: 1 }] });
const parent = { id: 'activity-instance', rootId: 'activity-instance', actionId: definition.id, actorId: 'a', mode: 'ordinary' as const };
const childRequest = { id: 'child-instance', actorId: 'a', actionId: 'test:child', targetIds: ['b'] };
const child = resolver.prepareChild(initial.state, { parent, mode: 'subordinate', request: childRequest, coveredActionCostIds: ['child-actions'] });
assert(child.allowed && child.action?.costs.length === 1 && child.action.costs[0].id === 'child-item', 'parent coverage only waives explicitly named action cost');
assert(child.action?.context.instance?.mode === 'subordinate' && child.action.context.instance.rootId === parent.rootId &&
  child.action.context.instance.parentId === parent.id && child.action.context.instance.id === childRequest.id, 'child instance identity preserved');
assert(child.action?.context.traits.action?.some(t => t.id === 'move') && !child.action.context.traits.action?.some(t => t.id === 'attack'), 'child does not inherit parent traits wholesale');
assert(child.trace.some(t => t.ruleId === 'child-instance:covered:child-actions' && t.outcome === 'applied'), 'covered cost exception is traceable');
assert(!resolver.prepareChild(initial.state, { parent, mode: 'subordinate', request: childRequest, coveredActionCostIds: ['child-item'] }).allowed, 'parent cannot waive consumable cost');
assert(!resolver.prepareChild(initial.state, { parent, mode: 'subordinate', request: { ...childRequest, actorId: 'b' } }).allowed, 'unauthorized linked actor cannot be subordinate');
assert(!resolver.prepareChild(initial.state, { parent, mode: 'subordinate', request: { ...childRequest, id: parent.id } }).allowed, 'child cannot reuse parent identity');
assert(!resolver.prepareChild(initial.state, { parent, mode: 'reaction', request: childRequest, coveredActionCostIds: ['child-actions'] }).allowed, 'reaction cannot borrow activity payment');
const reactionChild = resolver.prepareChild(initial.state, { parent, mode: 'reaction', request: { ...childRequest, actorId: 'b' } });
assert(reactionChild.allowed && reactionChild.action?.costs.length === 2 && reactionChild.action.context.instance?.actorId === 'b', 'reaction retains own costs and actor identity');
assert(initial.state.actions === 3 && initial.state.hits === 0, 'child preparation is pure');

const deniedChild = new ActionResolver(registry, { ...ports, authorizeChild: undefined });
assert(!deniedChild.prepareChild(initial.state, { parent, mode: 'subordinate', request: childRequest }).allowed, 'missing child authorization fails closed');
const restrictedChild = new ActionResolver(registry, { ...ports, authorizeChild: () => [{ code: 'not-a-step', ruleId: 'test:child', message: 'Not an active step' }] });
assert(restrictedChild.prepareChild(initial.state, { parent, mode: 'subordinate', request: childRequest }).issues[0].code === 'not-a-step', 'activity authorization rejects unlisted step');
assert(child.action, 'authorized prepared child available');
const childScope = scoped.collectForChildRoll(initial.state, childRequest, child.action, { id: 'child-roll', kind: 'save', selector: 'reflex', subjectId: 'b' });
assert(childScope.context.instance?.id === childRequest.id && childScope.context.instance.rootId === parent.id &&
  childScope.context.instance.mode === 'subordinate' && childScope.modifiers.length === 1, 'child roll preserves root and child identities');
let wrongChild = false;
try { scoped.collectForChildRoll(initial.state, { ...childRequest, targetIds: ['c'] }, child.action, { id: 'wrong', kind: 'save', selector: 'reflex', subjectId: 'c' }); } catch { wrongChild = true; }
assert(wrongChild, 'mismatched child target rejected');

assert(!isPredicate({ any: [{ all: [] }, { unsupported: true }] }), 'short-circuited unknown branch detected');
assert(!isPredicate({ not: { option: 'x', unsupported: true } }), 'ambiguous negation rejected');
assert(!isPredicate({ fact: 'x', equals: NaN }), 'non-JSON fact rejected');
assert(!isPredicate({ all: [null] }), 'null predicate rejected');
let badPredicate = false;
try { matchesPredicate({ any: [{ all: [] }, { unsupported: true }] } as any, context); } catch { badPredicate = true; }
assert(badPredicate, 'evaluation validates whole predicate even on short circuit');
assert(validateActionDefinition({ ...definition, automation: 'unknown' }).length > 0, 'bad automation status rejected');
assert(validateActionDefinition({ ...definition, costs: [definition.costs[0], definition.costs[0]] }).length > 0, 'duplicate cost registration rejected');
assert(validateActionDefinition({ ...definition, effects: [{ id: 'x', type: 'custom', data: { x: Infinity } }] }).length > 0, 'nonfinite effect data rejected');
assert(validateActionDefinition({ ...definition, effects: [{ id: 'x', type: 'custom', data: {} }] }).length === 0, 'structural validity not mechanical coverage');
let badDefinition = false;
try { registry.registerAction({ ...definition, id: 'bad', requirements: [{ not: { unsupported: true } }] } as any); } catch { badDefinition = true; }
assert(badDefinition && !registry.action('bad'), 'invalid definition never registered');
const malformedProvider = new ActionResolver(registry, { ...ports, contribute: () => ({ modifiers: [{ ...modifier, value: Infinity }] }) });
assert(malformedProvider.availability(initial, request).issues.some(i => i.code === 'invalid-modifier'), 'invalid active modifier rejected');

const seeded = new SeededRandom(123);
const expectedSeeded = new SeededRandom(123);
assert(seeded.next() === expectedSeeded.next(), 'seeded generator deterministic');
const failedRng = new ActionResolver(registry, { ...ports, resolve: (_state, _action, rng) => { rng.next(); throw Error('technical failure'); } });
const seedBefore = seeded.checkpoint();
assert(failedRng.execute(initial, request, 0, seeded).status === 'rejected' && seeded.checkpoint() === seedBefore, 'rejected execution restores transaction-local generator');
assert(seeded.next() === expectedSeeded.next(), 'retry receives same draw as clean sequence');
const resumableSeed = new SeededRandom(4321);
const baselineSeed = new SeededRandom(4321);
const firstRoll = baselineSeed.next(), nextRoll = baselineSeed.next();
let simulateFailure = true;
const seededResolver = new ActionResolver(registry, { ...ports,
  onStart: (_state, _action, _event, rng) => {
    assert(rng.next() === firstRoll, 'seeded initial roll');
    return { status: 'pending', windowId: 'seeded', choices: [offer('one')], continuation: null };
  },
  resumeStart: (_state, _action, _continuation, _decision, rng) => {
    assert(rng.next() === nextRoll, 'restored continuation uses identical future draw');
    if (simulateFailure) throw Error('retryable technical error');
    return { status: 'disrupted', changes: [], events: [], trace: [] };
  },
});
const seededPending = seededResolver.execute(initial, reactionRequest, 0, resumableSeed);
assert(seededPending.status === 'pending' && seededPending.pending.random.source?.algorithm === 'mulberry32-v1', 'pending tape persists versioned generator state');
const freshSeed = new SeededRandom(0);
const seededResponse = { id: 'seeded-response', transactionId: reactionRequest.id, windowId: 'seeded', choiceId: null };
const seededSaved = JSON.parse(JSON.stringify(seededPending.snapshot));
const failedResume = seededResolver.resume(seededSaved, seededResponse, 1, freshSeed);
assert(failedResume.status === 'rejected' && freshSeed.checkpoint() === 0 && failedResume.snapshot.pending?.windowId === 'seeded', 'failed resume restores source and retains pending window');
simulateFailure = false;
const successfulResume = seededResolver.resume(seededSaved, seededResponse, 1, freshSeed);
assert(successfulResume.status === 'disrupted' && successfulResume.snapshot.state.actions === 2, 'retry with restored generator succeeds once');
assert(freshSeed.checkpoint() === baselineSeed.checkpoint(), 'resumed RNG state matches uninterrupted sequence');
const mismatchResume = seededResolver.resume(seededSaved, seededResponse, 1, { next: () => 0.5 });
assert(mismatchResume.status === 'rejected', 'cannot substitute incompatible RNG source for saved deterministic stream');

const declarative: ActionDefinition = { ...definition, id: 'test:declarative', effects: [
  { id: 'first', type: 'add-hit', data: { amount: 1 } },
  { id: 'middle', type: 'wait-effect', data: {} },
  { id: 'last', type: 'add-hit', data: { amount: 2 } },
] };
registry.registerAction(declarative);
const declarativeRequest = { ...request, id: 'declarative-tx', actionId: declarative.id };
assert(resolver.availability(initial, declarativeRequest).issues.some(i => i.code === 'effect-support-unverified'), 'declarative effects need explicit capability preflight');
const effects = new EffectRegistry<State>();
let simpleEffects = 0, waitingBegins = 0, waitingResumes = 0;
effects.register({ type: 'add-hit', validate: (_s, v) => typeof v.effect.data.amount === 'number' ? [] :
  [{ code: 'invalid-effect-data', ruleId: v.effect.id, message: 'Number required' }],
  begin: (s, v) => {
    simpleEffects++;
    if (v.index === 2) assert(s.hits === 2, 'later registered effect sees previous effects');
    return { status: 'continue', changes: [change(v.occurrenceId, 'hits', Number(v.effect.data.amount))], events: [], trace: [] };
  },
});
const effectPorts = effects.ports(ports.mutate);
const registered = new ActionResolver(registry, { ...ports, ...effectPorts, resolve: () => { throw Error('No legacy effect path'); } }, 'test-ruleset-v1');
assert(registered.availability(initial, declarativeRequest).issues.some(i => i.code === 'unsupported-effect' && i.ruleId === 'middle'), 'missing registered handler blocks before costs');
assert(simpleEffects === 0, 'preflight never executes registered effects');
effects.register({ type: 'wait-effect', validate: () => [],
  begin: (s, v, rng) => {
    waitingBegins++;
    assert(s.hits === 1 && s.actions === 2, 'middle effect sees prior effect and paid cost');
    return { status: 'pending', windowId: 'registered-window', choices: [offer('one')], continuation: { value: rng.next() },
      changes: [change(v.occurrenceId + ':partial', 'hits', 1)] };
  },
  resume: (s, _v, continuation, decision) => {
    waitingResumes++;
    assert(s.hits === 2 && JSON.stringify(continuation) === '{"value":0.5}', 'registered effect restores own continuation');
    assert(decision.choiceId === null, 'registered effect decline');
    return { status: 'continue', changes: [], events: [], trace: [] };
  },
});
assert(registered.availability(initial, declarativeRequest).allowed, 'registered effects available');
const effectPending = registered.execute(initial, declarativeRequest, 0, random);
assert(effectPending.status === 'pending' && effectPending.pending.workingState.hits === 2 && effectPending.pending.rulesetVersion === 'test-ruleset-v1', 'effect runner checkpoints partial work and ruleset identity');
const effectResponse = { id: 'effect-response', transactionId: declarativeRequest.id, windowId: 'registered-window', choiceId: null };
const mismatched = new ActionResolver(registry, { ...ports, ...effectPorts }, 'test-ruleset-v2');
assert(mismatched.resume(effectPending.snapshot, effectResponse, 1, random).status === 'rejected', 'different ruleset cannot resume old pending effect');
const finishedEffect = registered.resume(JSON.parse(JSON.stringify(effectPending.snapshot)), effectResponse, 1, random);
assert(finishedEffect.status === 'completed' && finishedEffect.snapshot.state.hits === 4 && finishedEffect.snapshot.state.actions === 2, 'registered effects complete in order and pay once');
assert(Number(simpleEffects) === 2 && Number(waitingBegins) === 1 && Number(waitingResumes) === 1, 'registered effect runner does not repeat completed effects');
assert(registered.resume(finishedEffect.snapshot, effectResponse, 1, random).status === 'replayed' && Number(waitingResumes) === 1, 'registered effect response replay');
// A duplicated occurrence is ambiguous even when callers only consume candidates.
const ownedFlat = { id: 'owned:duplicate', source, type: 'FlatModifier',
  data: { selector: 'attack', type: 'untyped', value: 2 } };
const conflictingFlat = { ...ownedFlat, data: { ...ownedFlat.data, value: -3 } };
const independentFlat = { ...ownedFlat, id: 'owned:independent' };
for (const copies of [[ownedFlat, ownedFlat], [ownedFlat, conflictingFlat], [conflictingFlat, ownedFlat]]) {
  const result = registry.collect([...copies, independentFlat], context);
  assert(result.issues.filter(i => i.code === 'duplicate-element').length === 1,
    'duplicated occurrence diagnosed once');
  assert(result.modifiers.length === 1 && result.modifiers[0].id === independentFlat.id,
    'all copies excluded regardless of order; independent contribution remains');
}
const malformedDuplicate = { ...ownedFlat, type: '' };
const malformedResult = registry.collect([ownedFlat, malformedDuplicate], context);
assert(malformedResult.modifiers.length === 0 && malformedResult.issues.length > 0,
  'malformed duplicate cannot leave a valid-looking first contribution');
const derivedContext = { ...context, roll: { id: 'test:roll', kind: 'attack' as const, selector: 'attack', subjectId: context.actorId } };
const optionProducer = { id: 'owned:option', source, type: 'RollOption',
  data: { selector: 'attack', option: 'owned-option:fixture' } };
const dependentFlat = { ...independentFlat, predicate: { option: 'owned-option:fixture' } };
const optionResult = registry.collect([optionProducer, optionProducer, dependentFlat], derivedContext, ['owned-option:fixture']);
assert(optionResult.rollOptions.length === 0 && optionResult.modifiers.length === 0 &&
  optionResult.issues.some(i => i.code === 'duplicate-element'),
  'duplicate option producer cannot authorize dependent mechanics');

console.log('Rules core fixture checks passed');
