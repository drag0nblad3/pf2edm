import type { ActionRequest, ResolutionOutput, RuleIssue, StateChange, Json, ReactionChoice, ReactionDecision, ContinuationPhase } from './contracts';
import type { PreparedAction } from './actionResolver';
import type { RandomCheckpoint } from './transactionSupport';
import { equalJson } from './predicates';

export interface TransactionReceipt extends ResolutionOutput {
  readonly status: 'completed' | 'disrupted';
  readonly request: ActionRequest;
  readonly revision: number;
  readonly decisions?: readonly ReactionDecision[];
  /** Complete resolver draw transcript; absent on older/manual receipts. */
  readonly randomDraws?: readonly number[];
}
export interface PendingTransaction<S> extends ResolutionOutput {
  readonly request: ActionRequest;
  readonly action: PreparedAction;
  readonly workingState: S;
  readonly windowId: string;
  /** Absent in revision-3 envelopes; interpreted as start. */
  readonly phase?: ContinuationPhase;
  readonly rulesetVersion?: string;
  readonly choices: readonly ReactionChoice[];
  readonly continuation: Json;
  readonly random: RandomCheckpoint;
  readonly decisions: readonly ReactionDecision[];
}
export interface RuleSnapshot<S> {
  readonly revision: number;
  readonly state: S;
  readonly receipts: readonly TransactionReceipt[];
  /** Published state remains pre-action; only resume may advance workingState. */
  readonly pending?: PendingTransaction<S>;
}
export type MutationPort<S> = (state: Readonly<S>, change: StateChange) => S;

export function findReceipt<S>(snapshot: RuleSnapshot<S>, request: ActionRequest): TransactionReceipt | undefined {
  const receipt = snapshot.receipts.find(r => r.request.id === request.id);
  if (!receipt) return undefined;
  // Requests are JSON DTOs; property order is not part of identity.
  if (!sameRequest(receipt.request, request)) {
    throw new Error('Transaction ID reused for different action input: ' + request.id);
  }
  return structuredClone(receipt);
}

export function sameRequest(a: ActionRequest, b: ActionRequest): boolean {
  return equalJson(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
}
export function sameDecision(a: ReactionDecision, b: ReactionDecision): boolean {
  return a.id === b.id && a.transactionId === b.transactionId && a.windowId === b.windowId && a.choiceId === b.choiceId;
}

/** Apply to a private working copy; only the resolver may publish its final revision. */
export function applyChanges<S>(state: S, changes: readonly StateChange[], mutate: MutationPort<S>, seen: Set<string>): S {
  let next = state;
  for (const change of changes) {
    if (!change.id || seen.has(change.id)) throw new Error('Duplicate or empty state-change ID: ' + change.id);
    seen.add(change.id);
    next = mutate(next, change);
  }
  return next;
}

export function commitResolution<S>(snapshot: RuleSnapshot<S>, nextState: S, request: ActionRequest,
  output: ResolutionOutput, status: TransactionReceipt['status'], decisions: readonly ReactionDecision[] = [], randomDraws?:readonly number[]): { snapshot: RuleSnapshot<S>; receipt: TransactionReceipt } {
  if (findReceipt(snapshot, request)) throw new Error('Cannot commit a previously resolved request');
  if (snapshot.pending && !sameRequest(snapshot.pending.request, request)) throw new Error('Another transaction is pending');
  validateRevision(snapshot.revision);
  validateEvents(request, output);
  if(randomDraws?.some(v=>!Number.isFinite(v)||v<0||v>=1))throw Error('Invalid receipt random draw');
  const receipt: TransactionReceipt = structuredClone({ ...output, status, request, revision: snapshot.revision + 1, decisions, ...(randomDraws===undefined?{}:{randomDraws}) });
  return { snapshot: { revision: receipt.revision, state: nextState, receipts: [...snapshot.receipts, structuredClone(receipt)] }, receipt };
}

export function validateRevision(revision: number): void {
  if (!Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER) throw new Error('Invalid revision');
}

export function validateEvents(request: ActionRequest, output: ResolutionOutput): void {
  const eventIds = new Set<string>();
  for (const event of output.events) {
    if (!event.id || eventIds.has(event.id) || event.transactionId !== request.id) throw new Error('Invalid or duplicate event in transaction: ' + event.id);
    eventIds.add(event.id);
  }
}

export function publishPending<S>(snapshot: RuleSnapshot<S>, pending: PendingTransaction<S>): RuleSnapshot<S> {
  validateRevision(snapshot.revision);
  validateEvents(pending.request, pending);
  if (snapshot.pending && !sameRequest(snapshot.pending.request, pending.request)) throw new Error('Another transaction is pending');
  if (!pending.windowId || pending.decisions.some(d => d.windowId === pending.windowId)) throw new Error('Missing or repeated reaction window ID');
  const choiceIds = new Set<string>();
  for (const choice of pending.choices) {
    if (!choice.id || choiceIds.has(choice.id)) throw new Error('Missing or duplicate reaction choice ID');
    choiceIds.add(choice.id);
  }
  return { ...snapshot, revision: snapshot.revision + 1, pending: structuredClone(pending) };
}

/** Storage owner must compare-and-swap the whole envelope, not state alone. */
export function checkRevision<S>(snapshot: RuleSnapshot<S>, expected: number): RuleIssue[] {
  return snapshot.revision === expected ? [] : [{ code: 'stale-revision', ruleId: 'transaction', message: 'State changed; revalidate the action against the latest revision' }];
}
