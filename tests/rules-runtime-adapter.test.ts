import { createLegacyAdapter, type ActionOwner, type RuntimeStore } from '../src/lib/rules/integration/legacyAdapter';
function assert(ok: unknown, message: string): asserts ok { if (!ok) throw new Error(message); }
type S = { revision: number; state: number; pending?: { id: string } };
type R = { actionId: string; id: string };
type D = { id: string };
type E = { snapshot: S; status: 'completed' | 'disrupted' | 'rejected' | 'replayed' } | { snapshot: S; status: 'pending'; replayed: boolean };
let current: S = { revision: 0, state: 3 }, calls = 0, writes = 0, failCAS = false;
const store: RuntimeStore<S> = {
  read: () => structuredClone(current),
  compareAndSwap: (expected, next) => {
    if (failCAS || current.revision !== expected) return false;
    current = structuredClone(next); writes++; return true;
  },
};
const resolver = {
  availability: (s: S, _r: R) => ({ allowed: s.state > 0 }),
  execute: (s: S, r: R, expected: number, _random: unknown): E => {
    calls++;
    if (r.id === 'throw') throw Error('failure');
    if (r.id === 'replay') return { status: 'replayed', snapshot: s };
    if (s.pending) return r.id === s.pending.id ? { status: 'pending', snapshot: s, replayed: true } : { status: 'rejected', snapshot: s };
    if (expected !== s.revision || r.id === 'reject') return { status: 'rejected', snapshot: s };
    if (r.id === 'invalid') return { status: 'completed', snapshot: s };
    if (r.id === 'wait') return { status: 'pending', replayed: false, snapshot: { ...s, revision: s.revision + 1, pending: { id: r.id } } };
    return { status: r.id === 'disrupt' ? 'disrupted' : 'completed', snapshot: { revision: s.revision + 1, state: s.state - 1 } };
  },
  resume: (s: S, d: D, expected: number, _random: unknown): E => {
    if (!s.pending && d.id === 'answer') return { status: 'replayed', snapshot: s };
    if (!s.pending || expected !== s.revision || d.id !== 'answer') return { status: 'rejected', snapshot: s };
    return { status: 'completed', snapshot: { revision: s.revision + 1, state: s.state - 1 } };
  },
};
const owners = new Map<string, ActionOwner>([['stand', 'resolver'], ['strike', 'legacy']]);
const gate = createLegacyAdapter(store, resolver, owners);
const send = (id: string, rev = current.revision, actionId = 'stand') => gate.dispatch({ id, actionId }, rev, null);
const routed = (r: ReturnType<typeof send>, status: E['status']) => assert(r.route === 'resolver' && r.result.status === status, `expected ${status}`);
const blocked = (r: ReturnType<typeof send>, reason: string) => assert(r.route === 'blocked' && r.reason === reason, `expected ${reason}`);
assert(gate.preview({ id: 'p', actionId: 'stand' }).route === 'resolver' && writes === 0 && calls === 0, 'preview is read-only');
assert(send('legacy', 0, 'strike').route === 'legacy', 'explicit legacy route');
blocked(send('legacy', -1, 'strike'), 'stale-revision');
blocked(send('unknown', 0, 'missing'), 'unowned-action');
owners.set('stand', 'legacy');
routed(send('first'), 'completed');
assert(current.state === 2 && current.revision === 1 && Number(writes) === 1, 'commit once and ownership immutable');
routed(send('reject'), 'rejected'); routed(send('stale', 0), 'rejected');
routed(send('replay', 0), 'replayed');
blocked(send('throw'), 'resolver-error'); blocked(send('invalid'), 'invalid-result');
assert(Number(writes) === 1, 'no publication on rejected/replayed/invalid result');
failCAS = true; blocked(send('conflict'), 'publication-conflict'); failCAS = false;
assert(current.state === 2, 'CAS failure did not commit');
routed(send('wait'), 'pending');
assert(current.pending?.id === 'wait' && current.state === 2 && Number(writes) === 2, 'pending envelope published, pre-action state retained');
blocked(send('legacy', current.revision, 'strike'), 'pending-transaction');
assert(gate.preview({ id: 'p', actionId: 'stand' }).route === 'blocked', 'preview blocked while pending');
routed(send('other'), 'rejected'); routed(send('wait', 1), 'pending');
assert(Number(writes) === 2, 'pending replay does not publish');
routed(gate.resume({ id: 'wrong' }, current.revision, null), 'rejected');
routed(gate.resume({ id: 'answer' }, current.revision, null), 'completed');
routed(gate.resume({ id: 'answer' }, 2, null), 'replayed');
assert(!current.pending && Number(current.state) === 1 && Number(writes) === 3, 'response published exactly once');
routed(send('disrupt'), 'disrupted');
assert(Number(current.state) === 0 && Number(writes) === 4, 'disruption commits without fallback');
console.log('runtime adapter routing, revision, replay, pending and CAS checks passed');
