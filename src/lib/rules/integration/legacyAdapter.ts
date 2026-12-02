/** Runtime-only routing and publication boundary. Structurally compatible with
 * Agent A's RuleSnapshot / ActionResolver; no mechanical rules live here. */
type Envelope = { readonly revision: number; readonly pending?: unknown };
type Request = { readonly actionId: string };
type Result<S> = { readonly snapshot: S } & (
  | { readonly status: 'completed' | 'disrupted' | 'replayed' | 'rejected' }
  | { readonly status: 'pending'; readonly replayed: boolean }
);
export type ActionOwner = 'legacy' | 'resolver';
export interface RuntimeStore<S extends Envelope> {
  read(): S;
  /** Atomically compare the current revision and publish the ENTIRE envelope.
   * Return false on conflict; never publish a partial state. */
  compareAndSwap(expectedRevision: number, next: S): boolean;
}
export interface RuntimeResolver<S, R, D, P, E, Random> {
  availability(snapshot: S, request: R): P;
  execute(snapshot: S, request: R, expectedRevision: number, random: Random): E;
  resume(snapshot: S, decision: D, expectedRevision: number, random: Random): E;
}
export type RuntimeBlock = { readonly route: 'blocked'; readonly reason:
  'unowned-action' | 'pending-transaction' | 'stale-revision' | 'busy' |
  'publication-conflict' | 'invalid-result' | 'resolver-error' };
export type RuntimeRoute<T> = RuntimeBlock | { readonly route: 'legacy' } |
  { readonly route: 'resolver'; readonly result: T };

/** Explicit ownership only. Unknown actions are not eligible for legacy fallback.
 * The legacy route is a handoff, not an executor or authorization of its mechanics.
 * Legacy callers must commit their own state through the same revisioned store
 * before enabling any mixed-mode runtime; never mutate a published snapshot. */
export function createLegacyAdapter<S extends Envelope, R extends Request, D, P, E extends Result<S>, Random>(
  store: RuntimeStore<S>, resolver: RuntimeResolver<S, R, D, P, E, Random>,
  ownership: ReadonlyMap<string, ActionOwner>,
) {
  const owners = new Map(ownership);
  let busy = false;
  const block = (reason: RuntimeBlock['reason']): RuntimeBlock => ({ route: 'blocked', reason });
  const classify = (snapshot: S, actionId: string): RuntimeBlock | { route: ActionOwner } => {
    const owner = owners.get(actionId);
    if (!owner) return block('unowned-action');
    if (owner === 'legacy' && snapshot.pending != null) return block('pending-transaction');
    return { route: owner };
  };
  const preview = (request: R): RuntimeRoute<P> => {
    if (busy) return block('busy');
    try {
      const snapshot = store.read(), route = classify(snapshot, request.actionId);
      if (route.route === 'blocked') return route;
      if (route.route === 'legacy') return { route: 'legacy' };
      if (snapshot.pending != null) return block('pending-transaction');
      return { route: 'resolver', result: resolver.availability(snapshot, request) };
    } catch { return block('resolver-error'); }
  };
  const publish = (before: S, result: E): RuntimeRoute<E> => {
    const writes = result.status === 'completed' || result.status === 'disrupted' ||
      (result.status === 'pending' && !result.replayed);
    if (writes) {
      if (result.snapshot.revision !== before.revision + 1 ||
          (result.status === 'pending') !== (result.snapshot.pending != null)) return block('invalid-result');
      if (!store.compareAndSwap(before.revision, result.snapshot)) return block('publication-conflict');
    } else if (result.snapshot.revision !== before.revision) return block('invalid-result');
    // Only publish presentations from a newly committed result, never a replay.
    return { route: 'resolver', result };
  };
  const dispatch = (request: R, expectedRevision: number, random: Random): RuntimeRoute<E> => {
    if (busy) return block('busy');
    busy = true;
    try {
      const snapshot = store.read(), route = classify(snapshot, request.actionId);
      if (route.route === 'blocked') return route;
      if (route.route === 'legacy') return snapshot.revision === expectedRevision
        ? { route: 'legacy' } : block('stale-revision');
      // The core owns replay-before-stale behavior and pending request identity.
      // Never turn a rejection, pending result or exception into a legacy route.
      return publish(snapshot, resolver.execute(snapshot, request, expectedRevision, random));
    } catch { return block('resolver-error'); }
    finally { busy = false; }
  };
  const resume = (decision: D, expectedRevision: number, random: Random): RuntimeRoute<E> => {
    if (busy) return block('busy');
    busy = true;
    try {
      const snapshot = store.read();
      // A prior decision can be replayed after completion, so do not require pending here.
      return publish(snapshot, resolver.resume(snapshot, decision, expectedRevision, random));
    } catch { return block('resolver-error'); }
    finally { busy = false; }
  };
  return { preview, dispatch, resume };
}
