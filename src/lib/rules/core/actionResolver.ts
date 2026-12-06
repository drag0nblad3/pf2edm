import type { ActionAvailability, ActionDefinition, ActionRequest, EventResolution, RandomSource, ResolutionOutput, RuleContext, RuleCost, RuleEvent, RuleException, RuleIssue, RuleModifier, RuleTrace, StateChange, RuleContributions, RuleRequirement, ReactionDecision, Json, ActionInstance, ContinuationPhase, RuleRollScope } from './contracts';
import { matchesPredicate, isJson, isNonemptyString } from './predicates';
import { validModifier, validException, validRequirement } from './definitionValidation';
import { resolveException } from './exceptions';
import { RuleRegistry } from './ruleRegistry';
import { applyChanges, checkRevision, commitResolution, findReceipt, publishPending, sameRequest, sameDecision, type MutationPort, type RuleSnapshot, type TransactionReceipt, type PendingTransaction } from './transactions';

import { RecordedRandom, sourceCheckpoint, restoreSource } from './transactionSupport';

export interface PreparedAction {
  readonly definition: ActionDefinition;
  readonly context: RuleContext;
  readonly costs: readonly RuleCost[];
  readonly modifiers: readonly RuleModifier[];
  readonly exceptions: readonly RuleException[];
}

/** All ports except injected randomness are deterministic and pure. No external writes or UI calls. */
export interface ResolverPorts<S> {
  context(state: Readonly<S>, definition: ActionDefinition, request: ActionRequest, instance?: ActionInstance): RuleContext;
  /** Collect active actor/target/item/condition/trait contributions from authoritative state.
   * Called once at validation and again after the start window; never charges costs.
   * Target-specific predicates/selectors must remain scoped to the appropriate roll.
   */
  contribute?(state: Readonly<S>, definition: ActionDefinition, context: RuleContext,
    phase: 'validation' | 'resolution'): RuleContributions;
  validate(state: Readonly<S>, action: PreparedAction): readonly RuleIssue[];
  /** Explicit capability preflight for every nonempty declarative effect list. */
  effectSupport?(state: Readonly<S>, action: PreparedAction): readonly RuleIssue[];
  /** A legacy effect port may validate its own payload but must never silently
   * ignore declarative gates. The registered composition runner supplies this capability. */
  effectOutcomeSupport?(action:PreparedAction):readonly RuleIssue[];
  /** Plan changes without applying them. Must check total resources, not each cost in isolation. */
  pay(state: Readonly<S>, action: PreparedAction): readonly StateChange[];
  mutate: MutationPort<S>;
  /** Deterministic changes after the root activity settles, including resumed and disrupted actions.
   * Initial state is the published pre-action state, never a pending working state. */
  finalize?(initial:Readonly<S>,state:Readonly<S>,request:ActionRequest,action:PreparedAction,status:'completed'|'disrupted'):readonly StateChange[];
  /** Delegated event window; may suspend when resumeStart is implemented. */
  onStart(state: Readonly<S>, action: PreparedAction, event: RuleEvent, random: RandomSource): EventResolution;
  /** E owns continuation contents and must revalidate eligible reactions against working state. */
  resumeStart?(state: Readonly<S>, action: PreparedAction, continuation: Json,
    decision: ReactionDecision, random: RandomSource): EventResolution;
  resolve(state: Readonly<S>, action: PreparedAction, random: RandomSource): ResolutionOutput;
  /** Optional phased effect runner. When present it is the sole effect executor. */
  resolvePhased?(state: Readonly<S>, action: PreparedAction, random: RandomSource): EventResolution;
  resumeResolution?(state: Readonly<S>, action: PreparedAction, continuation: Json,
    decision: ReactionDecision, random: RandomSource, history?: Readonly<ResolutionOutput>): EventResolution;
  /** Derive roll-specific facts/options from current state, not a previous roll's context. */
  /** E validates the child against the active activity/trigger and paid parent costs.
   * Missing policy means no child execution is authorized.
   */
  authorizeChild?(state: Readonly<S>, invocation: ChildPreparation): readonly RuleIssue[];
  contextForRoll?(state: Readonly<S>, definition: ActionDefinition, request: ActionRequest,
    scope: RuleRollScope, instance?: ActionInstance): RuleContext;
}

export type ExecutionResult<S> =
  | { readonly status: 'completed' | 'disrupted' | 'replayed'; readonly snapshot: RuleSnapshot<S>; readonly receipt: TransactionReceipt }
  | { readonly status: 'pending'; readonly snapshot: RuleSnapshot<S>; readonly pending: PendingTransaction<S>; readonly replayed: boolean }
  | { readonly status: 'rejected'; readonly snapshot: RuleSnapshot<S>; readonly issues: readonly RuleIssue[]; readonly trace: readonly RuleTrace[] };

export type Preparation = ActionAvailability & { readonly action?: PreparedAction };
const issue = (code: string, ruleId: string, message: string): RuleIssue => ({ code, ruleId, message });

/** Trusted internal activity/reaction invocation. No public command can select these overrides. */
export interface ChildPreparation {
  readonly parent: ActionInstance;
  readonly mode: 'subordinate' | 'reaction';
  readonly request: ActionRequest;
  /** Explicit action-economy cost IDs covered by the parent's already-paid activity. */
  readonly coveredActionCostIds?: readonly string[];
}

export class ActionResolver<S> {
  constructor(private readonly registry: RuleRegistry, private readonly ports: ResolverPorts<S>,
    private readonly rulesetVersion: string = 'rules-core-v1') {
    if (!isNonemptyString(rulesetVersion)) throw new Error('Ruleset version required');
  }

  private collect(state: Readonly<S>, definition: ActionDefinition, request: ActionRequest, phase: 'validation' | 'resolution', scope?: RuleRollScope, instance = this.rootInstance(request), extraExceptions: readonly RuleException[] = []) {
    if (scope && !this.ports.contextForRoll) throw new Error('Roll-scoped context provider unavailable');
    const supplied = scope ? this.ports.contextForRoll!(state, definition, request, scope, instance) : this.ports.context(state, definition, request, instance);
    const context: RuleContext = { ...supplied, source: definition.source, actionId: definition.id,
      actorId: request.actorId, targetIds: [...request.targetIds], instance, roll: scope };
    const active = this.ports.contribute?.(state, definition, context, phase) ?? {};
    const elements = this.registry.collect([...(definition.elements ?? []), ...(active.elements ?? [])], context);
    const issues = [...(active.issues ?? []), ...elements.issues];
    const modifiers = [...(active.modifiers ?? []), ...elements.modifiers];
    const exceptions = [...(definition.exceptions ?? []), ...(active.exceptions ?? []), ...elements.exceptions, ...extraExceptions];
    const requirements = [...(active.requirements ?? []), ...elements.requirements];
    for (const [kind, entries, validator] of [
      ['modifier', modifiers, validModifier], ['exception', exceptions, validException], ['requirement', requirements, validRequirement],
    ] as const) for (const entry of entries) {
      if (!validator(entry)) issues.push(issue('invalid-' + kind, entry?.id ?? 'unknown', 'Malformed rule contribution'));
    }
    // Never silently stack duplicate occurrences across providers or import paths.
    for (const [kind, entries] of [['modifier', modifiers], ['exception', exceptions], ['requirement', requirements]] as const) {
      const seen = new Set<string>();
      for (const entry of entries) {
        if (!entry?.id || seen.has(entry.id)) issues.push(issue('duplicate-' + kind, entry?.id ?? 'unknown', 'Missing or duplicate contribution ID'));
        else seen.add(entry.id);
      }
    }
    return { context, issues, modifiers, exceptions, requirements };
  }

  /** Collect freshly scoped modifiers and exceptions for one trusted mechanical occurrence.
   * C still owns numerical stacking and selector/predicate applicability.
   * This is not an action execution or permission to invent an additional roll.
   */
  collectForRoll(state: Readonly<S>, request: ActionRequest, scope: RuleRollScope) {
    if (!scope.id || !scope.subjectId || !scope.selector) throw new Error('Incomplete roll scope');
    const definition = this.registry.action(request.actionId);
    if (!definition) throw new Error('Unknown action: ' + request.actionId);
    return this.collect(structuredClone(state), definition, structuredClone(request), 'resolution', structuredClone(scope));
  }

  /** Derive a fresh roll context for an already authorized internal child.
   * E retains ownership of active instance identity and sequencing.
   */
  collectForChildRoll(state: Readonly<S>, request: ActionRequest, prepared: PreparedAction, scope: RuleRollScope) {
    const instance = prepared.context.instance;
    if (!instance || instance.mode === 'ordinary' || !instance.parentId ||
        instance.id !== request.id || instance.actionId !== request.actionId || instance.actorId !== request.actorId ||
        prepared.definition.id !== request.actionId ||
        prepared.context.targetIds.length !== request.targetIds.length ||
        !prepared.context.targetIds.every((id, i) => id === request.targetIds[i]))
      throw new Error('Child roll does not match prepared execution identity');
    if (!scope.id || !scope.subjectId || !scope.selector) throw new Error('Incomplete roll scope');
    const definition = this.registry.action(request.actionId);
    if (!definition) throw new Error('Unknown child action');
    return this.collect(structuredClone(state), definition, structuredClone(request), 'resolution', structuredClone(scope), structuredClone(instance));
  }

  /** Prepare a child using the same legality and cost pipeline. E owns actual
   * sequencing, uniqueness within the activity, and applying the planned costs.
   * This pure method never commits a transaction or authorizes an external request.
   */
  prepareChild(state: Readonly<S>, invocation: ChildPreparation): Preparation {
    const { parent, mode, request } = invocation;
    const fail = (message: string): Preparation => ({
      allowed: false, issues: [issue('invalid-child', request.actionId, message)], trace: [],
    });
    try {
      if (!parent.id || !parent.rootId || !request.id || request.id === parent.id || request.id === parent.rootId)
        return fail('Child requires a distinct execution ID and valid parent/root');
      if (mode !== 'subordinate' && mode !== 'reaction') return fail('Unknown child mode');
      if (mode === 'subordinate' && request.actorId !== parent.actorId) return fail('Subordinate actor must match parent; linked-actor exceptions require explicit integration');
      if (!this.ports.authorizeChild) return fail('Child authorization policy unavailable');
      const authorization = this.ports.authorizeChild(structuredClone(state), structuredClone(invocation));
      if (authorization.length) return { allowed: false, issues: authorization, trace: [] };
      const parentDefinition = this.registry.action(parent.actionId), definition = this.registry.action(request.actionId);
      if (!parentDefinition || !definition) return fail('Unregistered parent or child action');
      const covered = invocation.coveredActionCostIds ?? [];
      if (mode !== 'subordinate' && covered.length) return fail('Reaction cannot inherit paid parent action costs');
      if (new Set(covered).size !== covered.length) return fail('Repeated covered cost ID');
      const exceptions: RuleException[] = [];
      for (const id of covered) {
        const cost = definition.costs.find(c => c.id === id);
        if (!cost || cost.resource !== 'actions') return fail('Only explicitly identified action-economy costs can be covered');
        exceptions.push({ id: request.id + ':covered:' + id, source: parentDefinition.source,
          domain: 'cost', targetRuleId: id, priority: 0, operation: { type: 'suppress' } });
      }
      const instance: ActionInstance = { id: request.id, rootId: parent.rootId, parentId: parent.id,
        actionId: request.actionId, actorId: request.actorId, mode };
      return this.prepare(structuredClone(state), structuredClone(request), instance, exceptions);
    } catch (error) { return fail(String(error)); }
  }

  private prepare(state: Readonly<S>, request: ActionRequest, instance = this.rootInstance(request),
    extraExceptions: readonly RuleException[] = []): Preparation {
    const issues: RuleIssue[] = [], trace: RuleTrace[] = [];
    const definition = this.registry.action(request.actionId);
    if (!definition) return { allowed: false, issues: [issue('unknown-action', request.actionId, 'Action is not registered')], trace };
    if (definition.automation !== 'automated') issues.push(issue('manual-action', definition.id, 'Action requires manual adjudication'));
    if (!isNonemptyString(request.id) || !isNonemptyString(request.actorId) || (request.choices !== undefined && !isJson(request.choices))) issues.push(issue('invalid-request', definition.id, 'Actor and transaction IDs are required'));
    const { min, max } = definition.target;
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || max < min ||
        !Array.isArray(request.targetIds) || !request.targetIds.every(isNonemptyString) || request.targetIds.length < min || request.targetIds.length > max || new Set(request.targetIds).size !== request.targetIds.length) {
      issues.push(issue('invalid-targets', definition.id, 'Target count or target definition is invalid'));
    }
    if (issues.length) return { allowed: false, issues, trace };
    const collected = this.collect(state, definition, request, 'validation', undefined, instance, extraExceptions);
    issues.push(...collected.issues);
    const { context, exceptions } = collected;
    if (issues.length) return { allowed: false, issues, trace };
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
    if (!issues.length && definition.effects.some(e=>e.when!==undefined)) {
      if(!this.ports.resolvePhased||!this.ports.effectOutcomeSupport)issues.push(issue('effect-composition-unverified',definition.id,'No registered outcome composition runner installed'));
      else issues.push(...this.ports.effectOutcomeSupport(action));
    }
    if (!issues.length && definition.effects.length) {
      if (!this.ports.effectSupport) issues.push(issue('effect-support-unverified', definition.id, 'No effect capability preflight installed'));
      else issues.push(...this.ports.effectSupport(state, action));
    }
    if (!issues.length) issues.push(...this.ports.validate(state, action));
    return { allowed: !issues.length, issues, trace, action };
  }

  availability(snapshot: RuleSnapshot<S>, request: ActionRequest): ActionAvailability {
    try {
      if (snapshot.pending) return { allowed: false, issues: [issue('transaction-pending', request.actionId, 'Resolve the pending reaction first')], trace: [] };
      const { allowed, issues, trace } = this.prepare(structuredClone(snapshot.state), structuredClone(request));
      return { allowed, issues, trace };
    } catch (error) {
      return { allowed: false, issues: [issue('invalid-definition', request.actionId, String(error))], trace: [] };
    }
  }

  /** Rejected attempts restore checkpointable transaction-local entropy. */
  private withRandomRecovery(snapshot: RuleSnapshot<S>, ruleId: string, random: RandomSource, run: () => ExecutionResult<S>): ExecutionResult<S> {
    try {
      const checkpoint = sourceCheckpoint(random);
      const result = run();
      if (result.status === 'rejected' && checkpoint) restoreSource(random, checkpoint);
      return result;
    } catch (error) {
      return { status: 'rejected', snapshot, issues: [issue('random-recovery-failed', ruleId, String(error))], trace: [] };
    }
  }

  execute(snapshot: RuleSnapshot<S>, request: ActionRequest, expectedRevision: number, random: RandomSource): ExecutionResult<S> {
    return this.withRandomRecovery(snapshot, request.actionId, random, () => this.executeInternal(snapshot, request, expectedRevision, random));
  }

  private executeInternal(snapshot: RuleSnapshot<S>, request: ActionRequest, expectedRevision: number, random: RandomSource): ExecutionResult<S> {
    const reject = (issues: readonly RuleIssue[], trace: readonly RuleTrace[] = []): ExecutionResult<S> =>
      ({ status: 'rejected', snapshot, issues, trace });
    try {
      const prior = findReceipt(snapshot, request);
      if (prior) return { status: 'replayed', snapshot, receipt: prior };
      if (snapshot.pending) {
        if (snapshot.pending.request.id !== request.id) return reject([issue('transaction-pending', request.actionId, 'Another action is waiting for a reaction')]);
        if (!sameRequest(snapshot.pending.request, request)) return reject([issue('request-id-conflict', request.actionId, 'Transaction ID reused with different input')]);
        return { status: 'pending', snapshot, pending: structuredClone(snapshot.pending), replayed: true };
      }
      const stale = checkRevision(snapshot, expectedRevision);
      if (stale.length) return reject(stale);
      const input = structuredClone(request);
      const state = structuredClone(snapshot.state);
      const prepared = this.prepare(state, input);
      if (!prepared.allowed || !prepared.action) return reject(prepared.issues, prepared.trace);
      const action = prepared.action;
      const costs = this.ports.pay(state, action);
      const paidState = applyChanges(state, costs, this.ports.mutate, new Set<string>());
      const started = this.event(input, 'action.started');
      const tape = new RecordedRandom(random);
      const window = this.ports.onStart(paidState, action, started, tape);
      return this.advance(snapshot, input, action, paidState, {
        changes: costs, events: [this.event(input, 'action.declared'), started], trace: prepared.trace,
      }, [], tape, window);
    } catch (error) {
      return reject([issue('transaction-failed', request.actionId, String(error))]);
    }
  }

  /** A response is a command against one persisted window. No costs are paid again.
   * Store owners must CAS each returned revision before exposing it to callers.
   */
  resume(snapshot: RuleSnapshot<S>, decision: ReactionDecision, expectedRevision: number, random: RandomSource): ExecutionResult<S> {
    return this.withRandomRecovery(snapshot, decision.transactionId, random, () => this.resumeInternal(snapshot, decision, expectedRevision, random));
  }

  private resumeInternal(snapshot: RuleSnapshot<S>, decision: ReactionDecision, expectedRevision: number, random: RandomSource): ExecutionResult<S> {
    const reject = (code: string, detail: string): ExecutionResult<S> =>
      ({ status: 'rejected', snapshot, issues: [issue(code, decision.transactionId, detail)], trace: [] });
    try {
      if (!decision.id || !decision.transactionId || !decision.windowId) return reject('invalid-decision', 'Decision, transaction and window IDs are required');
      const committed = snapshot.receipts.find(r => r.request.id === decision.transactionId);
      if (committed) {
        const prior = committed.decisions?.find(d => d.id === decision.id);
        return prior && sameDecision(prior, decision)
          ? { status: 'replayed', snapshot, receipt: structuredClone(committed) }
          : reject('closed-transaction', 'Transaction completed; decision does not match its recorded response');
      }
      const pending = snapshot.pending;
      if (!pending || pending.request.id !== decision.transactionId) return reject('unknown-pending-transaction', 'No matching pending transaction');
      const prior = pending.decisions.find(d => d.id === decision.id);
      if (prior) return sameDecision(prior, decision)
        ? { status: 'pending', snapshot, pending: structuredClone(pending), replayed: true }
        : reject('decision-id-conflict', 'Decision ID reused with different input');
      if (checkRevision(snapshot, expectedRevision).length) return reject('stale-revision', 'State changed; use the current window');
      if (pending.windowId !== decision.windowId) return reject('stale-window', 'Response belongs to a different window');
      if (decision.choiceId !== null && !pending.choices.some(c => c.id === decision.choiceId)) return reject('invalid-choice', 'Choice was not offered by this window');
      if ((pending.rulesetVersion ?? 'rules-core-v1') !== this.rulesetVersion) return reject('ruleset-version-mismatch', 'Pending transaction belongs to a different ruleset version');
      const phase = pending.phase ?? 'start';
      if (phase !== 'start' && phase !== 'resolution') return reject('invalid-phase', 'Unknown continuation phase');
      const resume = phase === 'start' ? this.ports.resumeStart : this.ports.resumeResolution;
      if (!resume) return reject('resume-unsupported', 'Event continuation handler unavailable for ' + phase);
      const work = structuredClone(pending), response = structuredClone(decision);
      const tape = new RecordedRandom(random, work.random);
      const window = phase==='resolution'
        ? this.ports.resumeResolution!(work.workingState,work.action,work.continuation,response,tape,{changes:work.changes,events:work.events,trace:work.trace})
        : this.ports.resumeStart!(work.workingState,work.action,work.continuation,response,tape);
      return this.advance(snapshot, work.request, work.action, work.workingState, work, [...work.decisions, response], tape, window, phase);
    } catch (error) {
      return reject('transaction-failed', String(error));
    }
  }

  private rootInstance(input: ActionRequest): ActionInstance {
    return { id: input.id, rootId: input.id, actionId: input.actionId, actorId: input.actorId, mode: 'ordinary' };
  }

  private event(input: ActionRequest, type: RuleEvent['type']): RuleEvent {
    return { id: input.id + ':' + type, transactionId: input.id, type, actorId: input.actorId,
      targetIds: input.targetIds, actionId: input.actionId, instance: this.rootInstance(input), data: {} };
  }

  private advance(snapshot: RuleSnapshot<S>, input: ActionRequest, action: PreparedAction, state: S,
    output: ResolutionOutput, decisions: readonly ReactionDecision[], tape: RecordedRandom, window: EventResolution, phase: ContinuationPhase = 'start'): ExecutionResult<S> {
    const trace = [...output.trace], changes = [...output.changes], events = [...output.events];
    const seen = new Set(changes.map(c => c.id));
    const apply = (planned: readonly StateChange[]) => {
      state = applyChanges(state, planned, this.ports.mutate, seen);
      changes.push(...planned);
    };
    const reject = (issues: readonly RuleIssue[]): ExecutionResult<S> => ({ status: 'rejected', snapshot, issues, trace });
    if (window.status === 'pending' && (!(phase === 'start' ? this.ports.resumeStart : this.ports.resumeResolution) || !window.windowId)) {
      return reject([issue('pending-window-unsupported', input.actionId, 'Resumable window requires a handler and stable window ID')]);
    }
    apply(window.changes ?? []); events.push(...(window.events ?? [])); trace.push(...(window.trace ?? []));
    if (window.status === 'pending') {
      const pending: PendingTransaction<S> = {
        request: input, action, workingState: state, changes, events, trace,
        windowId: window.windowId!, phase, rulesetVersion: this.rulesetVersion, choices: window.choices, continuation: window.continuation,
        random: tape.checkpoint(), decisions,
      };
      const next = publishPending(snapshot, pending);
      return { status: 'pending', snapshot: next, pending: structuredClone(next.pending!), replayed: false };
    }
    const status = window.status === 'disrupted' ? 'disrupted' : 'completed';
    if (status === 'completed' && phase === 'start') {
      const updated = this.collect(state, action.definition, input, 'resolution');
      if (updated.issues.length) return reject(updated.issues);
      // Recompute roll contributions, not paid declaration costs.
      const currentAction: PreparedAction = { ...action, context: updated.context,
        modifiers: updated.modifiers, exceptions: updated.exceptions };
      if (this.ports.resolvePhased) {
        const result = this.ports.resolvePhased(state, currentAction, tape);
        return this.advance(snapshot, input, currentAction, state, { changes, events, trace }, decisions, tape, result, 'resolution');
      }
      const result = this.ports.resolve(state, currentAction, tape);
      apply(result.changes); events.push(...result.events); trace.push(...result.trace);
    }
    apply(this.ports.finalize?.(snapshot.state,state,input,action,status)??[]);
    events.push(this.event(input, status === 'completed' ? 'action.completed' : 'action.disrupted'));
    const committed = commitResolution(snapshot, state, input, { changes, events, trace }, status, decisions);
    return { status, ...committed };
  }
}
