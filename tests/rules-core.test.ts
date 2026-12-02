import type { ActionDefinition, ActionRequest, RuleContext, RuleSource, StateChange } from '../src/lib/rules/core/contracts';
import { ActionResolver, type ResolverPorts } from '../src/lib/rules/core/actionResolver';
import { RuleRegistry } from '../src/lib/rules/core/ruleRegistry';
import { resolveException } from '../src/lib/rules/core/exceptions';
import { matchesPredicate } from '../src/lib/rules/core/predicates';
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
console.log('Rules core fixture checks passed');
