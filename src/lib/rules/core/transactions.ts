import type { ActionRequest, ResolutionOutput, RuleIssue, StateChange } from './contracts';
import { equalJson } from './predicates';

export interface TransactionReceipt extends ResolutionOutput {
  readonly status: 'completed' | 'disrupted';
  readonly request: ActionRequest;
  readonly revision: number;
}
export interface RuleSnapshot<S> {
  readonly revision: number;
  readonly state: S;
  readonly receipts: readonly TransactionReceipt[];
}
export type MutationPort<S> = (state: Readonly<S>, change: StateChange) => S;

export function findReceipt<S>(snapshot: RuleSnapshot<S>, request: ActionRequest): TransactionReceipt | undefined {
  const receipt = snapshot.receipts.find(r => r.request.id === request.id);
  if (!receipt) return undefined;
  // Requests are JSON DTOs; property order is not part of identity.
  if (!equalJson(JSON.parse(JSON.stringify(receipt.request)), JSON.parse(JSON.stringify(request)))) {
    throw new Error('Transaction ID reused for different action input: ' + request.id);
  }
  return structuredClone(receipt);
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
  output: ResolutionOutput, status: TransactionReceipt['status']): { snapshot: RuleSnapshot<S>; receipt: TransactionReceipt } {
  if (findReceipt(snapshot, request)) throw new Error('Cannot commit a previously resolved request');
  if (!Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 || snapshot.revision >= Number.MAX_SAFE_INTEGER) throw new Error('Invalid revision');
  const eventIds = new Set<string>();
  for (const event of output.events) {
    if (!event.id || eventIds.has(event.id) || event.transactionId !== request.id) throw new Error('Invalid or duplicate event in transaction: ' + event.id);
    eventIds.add(event.id);
  }
  const receipt: TransactionReceipt = structuredClone({ ...output, status, request, revision: snapshot.revision + 1 });
  return { snapshot: { revision: receipt.revision, state: nextState, receipts: [...snapshot.receipts, structuredClone(receipt)] }, receipt };
}

/** Storage owner must compare-and-swap the whole envelope, not state alone. */
export function checkRevision<S>(snapshot: RuleSnapshot<S>, expected: number): RuleIssue[] {
  return snapshot.revision === expected ? [] : [{ code: 'stale-revision', ruleId: 'transaction', message: 'State changed; revalidate the action against the latest revision' }];
}
