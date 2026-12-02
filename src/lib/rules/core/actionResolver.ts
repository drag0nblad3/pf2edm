import type { ActionAvailability, ActionDefinition, ActionRequest, EventResolution, RandomSource, ResolutionOutput, RuleContext, RuleCost, RuleEvent, RuleException, RuleIssue, RuleModifier, RuleTrace, StateChange, RuleContributions, RuleRequirement } from './contracts';
import { matchesPredicate } from './predicates';
import { resolveException } from './exceptions';
import { RuleRegistry } from './ruleRegistry';
import { applyChanges, checkRevision, commitResolution, findReceipt, type MutationPort, type RuleSnapshot, type TransactionReceipt } from './transactions';

export interface PreparedAction {
  readonly definition: ActionDefinition;
  readonly context: RuleContext;
  readonly costs: readonly RuleCost[];
  readonly modifiers: readonly RuleModifier[];
  readonly exceptions: readonly RuleException[];
}

/** All ports except injected randomness are deterministic and pure. No external writes or UI calls. */
export interface ResolverPorts<S> {
  context(state: Readonly<S>, definition: ActionDefinition, request: ActionRequest): RuleContext;
  /** Collect active actor/target/item/condition/trait contributions from authoritative state.
   * Called once at validation and again after the start window; never charges costs.
   * Target-specific predicates/selectors must remain scoped to the appropriate roll.
   */
  contribute?(state: Readonly<S>, definition: ActionDefinition, context: RuleContext,
    phase: 'validation' | 'resolution'): RuleContributions;
  validate(state: Readonly<S>, action: PreparedAction): readonly RuleIssue[];
  /** Plan changes without applying them. Must check total resources, not each cost in isolation. */
  pay(state: Readonly<S>, action: PreparedAction): readonly StateChange[];
  mutate: MutationPort<S>;
  /** Delegated event window. This initial resolver supports synchronous windows only. */
  onStart(state: Readonly<S>, action: PreparedAction, event: RuleEvent, random: RandomSource): EventResolution;
  resolve(state: Readonly<S>, action: PreparedAction, random: RandomSource): ResolutionOutput;
}

export type ExecutionResult<S> =
  | { readonly status: 'completed' | 'disrupted' | 'replayed'; readonly snapshot: RuleSnapshot<S>; readonly receipt: TransactionReceipt }
  | { readonly status: 'rejected'; readonly snapshot: RuleSnapshot<S>; readonly issues: readonly RuleIssue[]; readonly trace: readonly RuleTrace[] };

type Preparation = ActionAvailability & { readonly action?: PreparedAction };
const issue = (code: string, ruleId: string, message: string): RuleIssue => ({ code, ruleId, message });

export class ActionResolver<S> {
  constructor(private readonly registry: RuleRegistry, private readonly ports: ResolverPorts<S>) {}

  private collect(state: Readonly<S>, definition: ActionDefinition, request: ActionRequest, phase: 'validation' | 'resolution') {
    const supplied = this.ports.context(state, definition, request);
    const context: RuleContext = { ...supplied, source: definition.source, actionId: definition.id,
      actorId: request.actorId, targetIds: [...request.targetIds] };
    const active = this.ports.contribute?.(state, definition, context, phase) ?? {};
    const elements = this.registry.collect([...(definition.elements ?? []), ...(active.elements ?? [])], context);
    const issues = [...(active.issues ?? []), ...elements.issues];
    const modifiers = [...(active.modifiers ?? []), ...elements.modifiers];
    const exceptions = [...(definition.exceptions ?? []), ...(active.exceptions ?? []), ...elements.exceptions];
    const requirements = [...(active.requirements ?? []), ...elements.requirements];
    // Never silently stack duplicate occurrences across providers or import paths.
    for (const [kind, entries] of [['modifier', modifiers], ['exception', exceptions], ['requirement', requirements]] as const) {
      const seen = new Set<string>();
      for (const entry of entries) {
        if (!entry.id || seen.has(entry.id)) issues.push(issue('duplicate-' + kind, entry.id, 'Missing or duplicate contribution ID'));
        seen.add(entry.id);
      }
    }
    return { context, issues, modifiers, exceptions, requirements };
  }

  private prepare(state: Readonly<S>, request: ActionRequest): Preparation {
    const issues: RuleIssue[] = [], trace: RuleTrace[] = [];
    const definition = this.registry.action(request.actionId);
    if (!definition) return { allowed: false, issues: [issue('unknown-action', request.actionId, 'Action is not registered')], trace };
    if (definition.automation !== 'automated') issues.push(issue('manual-action', definition.id, 'Action requires manual adjudication'));
    if (!request.id || !request.actorId) issues.push(issue('invalid-request', definition.id, 'Actor and transaction IDs are required'));
    const { min, max } = definition.target;
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || max < min ||
        request.targetIds.length < min || request.targetIds.length > max || new Set(request.targetIds).size !== request.targetIds.length) {
      issues.push(issue('invalid-targets', definition.id, 'Target count or target definition is invalid'));
    }
    if (issues.length) return { allowed: false, issues, trace };
    const collected = this.collect(state, definition, request, 'validation');
    issues.push(...collected.issues);
    const { context, exceptions } = collected;
    const requirements: RuleRequirement[] = [
      ...(definition.requirements ?? []).map((r, index) => 'id' in r ? r : {
        id: definition.id + ':requirement:' + index, predicate: r, source: definition.source,
      }),
      ...collected.requirements,
    ];
    const requirementIds = new Set<string>();
    for (const requirement of requirements) {
      const { id } = requirement;
      if (!id || requirementIds.has(id)) {
        issues.push(issue('duplicate-requirement', id, 'Missing or duplicate requirement ID'));
        continue;
      }
      requirementIds.add(id);
      const ex = resolveException('restriction', id, exceptions, context);
      issues.push(...ex.issues); trace.push(...ex.trace);
      if (ex.winner?.operation.type === 'suppress') continue;
      if (ex.winner?.operation.type === 'replace') {
        issues.push(issue('unsupported-restriction-replacement', id, 'Restriction replacement requires a dedicated handler'));
      } else if (!matchesPredicate(requirement.predicate, context)) {
        issues.push({ ...issue('requirement', id, requirement.message ?? 'Action requirement not met'), source: requirement.source });
        trace.push({ phase: 'validation', ruleId: id, outcome: 'rejected', detail: requirement.message ?? 'Action requirement not met', source: requirement.source });
      } else trace.push({ phase: 'validation', ruleId: id, outcome: 'observed', detail: 'Requirement satisfied', source: requirement.source });
    }
    const costs: RuleCost[] = [], costIds = new Set<string>();
    for (const cost of definition.costs) {
      if (!cost.id || costIds.has(cost.id) || !cost.resource || !Number.isSafeInteger(cost.amount) || cost.amount < 0) {
        issues.push(issue('invalid-cost', cost.id, 'Cost must have a unique ID, resource and nonnegative integer amount'));
        continue;
      }
      costIds.add(cost.id);
      const ex = resolveException('cost', cost.id, exceptions, context);
      issues.push(...ex.issues); trace.push(...ex.trace);
      if (ex.winner?.operation.type === 'suppress') continue;
      const amount = ex.winner?.operation.type === 'replace' ? ex.winner.operation.value : cost.amount;
      if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0) {
        issues.push(issue('invalid-cost-replacement', cost.id, 'Replacement cost must be a nonnegative integer'));
      } else costs.push({ ...cost, amount });
    }
    const action: PreparedAction = { definition, context, costs, modifiers: collected.modifiers, exceptions };
    if (!issues.length) issues.push(...this.ports.validate(state, action));
    return { allowed: !issues.length, issues, trace, action };
  }

  availability(snapshot: RuleSnapshot<S>, request: ActionRequest): ActionAvailability {
    try {
      const { allowed, issues, trace } = this.prepare(structuredClone(snapshot.state), structuredClone(request));
      return { allowed, issues, trace };
    } catch (error) {
      return { allowed: false, issues: [issue('invalid-definition', request.actionId, String(error))], trace: [] };
    }
  }

  execute(snapshot: RuleSnapshot<S>, request: ActionRequest, expectedRevision: number, random: RandomSource): ExecutionResult<S> {
    const reject = (issues: readonly RuleIssue[], trace: readonly RuleTrace[] = []): ExecutionResult<S> =>
      ({ status: 'rejected', snapshot, issues, trace });
    try {
      const prior = findReceipt(snapshot, request);
      if (prior) return { status: 'replayed', snapshot, receipt: prior };
      const stale = checkRevision(snapshot, expectedRevision);
      if (stale.length) return reject(stale);
      const input = structuredClone(request);
      let state = structuredClone(snapshot.state);
      const prepared = this.prepare(state, input);
      if (!prepared.allowed || !prepared.action) return reject(prepared.issues, prepared.trace);
      const action = prepared.action;
      const trace = [...prepared.trace], changes: StateChange[] = [], events: RuleEvent[] = [];
      const seen = new Set<string>();
      const apply = (planned: readonly StateChange[]) => {
        state = applyChanges(state, planned, this.ports.mutate, seen);
        changes.push(...planned);
      };
      const event = (type: RuleEvent['type']): RuleEvent => ({
        id: input.id + ':' + type, transactionId: input.id, type, actorId: input.actorId,
        targetIds: input.targetIds, actionId: input.actionId, data: {},
      });
      events.push(event('action.declared'));
      apply(this.ports.pay(state, action));
      const started = event('action.started'); events.push(started);
      const window = this.ports.onStart(state, action, started, random);
      if (window.status === 'pending') return reject([issue('pending-window-unsupported', input.actionId,
        'Reaction continuation requires Agent E integration; no provisional state published')], trace);
      apply(window.changes); events.push(...window.events); trace.push(...window.trace);
      const status = window.status === 'disrupted' ? 'disrupted' : 'completed';
      if (status === 'completed') {
        const updated = this.collect(state, action.definition, input, 'resolution');
        if (updated.issues.length) return reject(updated.issues, trace);
        // Legality/costs were decided before the start window. Do not re-charge or
        // revalidate the paid budget. The event owner decides whether the action was disrupted.
        const currentAction: PreparedAction = { ...action, context: updated.context,
          modifiers: updated.modifiers, exceptions: updated.exceptions };
        const result = this.ports.resolve(state, currentAction, random);
        apply(result.changes); events.push(...result.events); trace.push(...result.trace);
      }
      events.push(event(status === 'completed' ? 'action.completed' : 'action.disrupted'));
      const committed = commitResolution(snapshot, state, input, { changes, events, trace }, status);
      return { status, ...committed };
    } catch (error) {
      return reject([issue('transaction-failed', request.actionId, String(error))]);
    }
  }
}
