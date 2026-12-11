import type {ActionAvailability,ActionDefinition,ActionRequest,ActionInstance,EventResolution,Json,RandomSource,ReactionDecision,ResolutionOutput,RuleContext,RuleContributions,RuleCost,RuleEvent,RuleException,RuleIssue,RuleModifier,RuleRollScope,RuleTrace,StateChange} from './contracts';
import type {MutationPort,RuleSnapshot,TransactionReceipt,PendingTransaction} from './transactions';

export interface PreparedAction {
  readonly definition: ActionDefinition;
  readonly context: RuleContext;
  readonly costs: readonly RuleCost[];
  readonly modifiers: readonly RuleModifier[];
  readonly exceptions: readonly RuleException[];
}

/** All ports except injected randomness are deterministic and pure. No external writes or UI calls. */
export interface ResolverPorts<S> {
  context(state: Readonly<S>, definition: ActionDefinition, request: ActionRequest, instance?: ActionInstance, phase?: 'validation' | 'resolution'): RuleContext;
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
  /** Shared post-resolution lifecycle settlement with transaction-local RNG; the native
   * transaction owner passes actual settled events, not caller-supplied events.
   * Interrupting event timing continues to use onStart/resolvePhased. */
  settleLifecycle?(state:Readonly<S>,request:ActionRequest,history:Readonly<ResolutionOutput>,context:{snapshot:RuleSnapshot<S>;random:RandomSource;status:'completed'|'disrupted'}):ResolutionOutput;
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
  /** Separately opt in to cross-actor delegation. Establish actual grant, consent, active parent and payment scope. */
  authorizeDelegatedChild?(state: Readonly<S>, invocation: ChildPreparation): readonly RuleIssue[];
  contextForRoll?(state: Readonly<S>, definition: ActionDefinition, request: ActionRequest,
    scope: RuleRollScope, instance?: ActionInstance): RuleContext;
}

export type ExecutionResult<S> =
  | { readonly status: 'completed' | 'disrupted' | 'replayed'; readonly snapshot: RuleSnapshot<S>; readonly receipt: TransactionReceipt }
  | { readonly status: 'pending'; readonly snapshot: RuleSnapshot<S>; readonly pending: PendingTransaction<S>; readonly replayed: boolean }
  | { readonly status: 'rejected'; readonly snapshot: RuleSnapshot<S>; readonly issues: readonly RuleIssue[]; readonly trace: readonly RuleTrace[] };

export type Preparation = ActionAvailability & { readonly action?: PreparedAction };

/** Trusted internal activity/reaction invocation. No public command can select these overrides. */
export interface ChildPreparation {
  readonly parent: ActionInstance;
  readonly mode: 'subordinate' | 'reaction';
  readonly request: ActionRequest;
  /** Explicit action-economy cost IDs covered by the parent's already-paid activity. */
  readonly coveredActionCostIds?: readonly string[];
  /** Internal grant occurrence, never supplied by a public ActionRequest. */
  readonly delegation?: {readonly grantId:string;readonly recipientId:string;readonly payment:'free'|'reaction'};
}

