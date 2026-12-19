import type { RandomSource, Json } from './contracts';
import type { RuleSnapshot } from './transactions';

/** Store an entire encounter envelope with a compare-and-swap revision.
 * H owns the production adapter; this in-memory implementation is a reference
 * for headless tests, not a new save format.
 */
export interface RuleSnapshotStore<S> {
  read(): RuleSnapshot<S>;
  compareAndSwap(expectedRevision: number, next: RuleSnapshot<S>): boolean;
}

export class MemoryRuleSnapshotStore<S> implements RuleSnapshotStore<S> {
  private snapshot: RuleSnapshot<S>;
  constructor(initial: RuleSnapshot<S>) { this.snapshot = structuredClone(initial); }
  read(): RuleSnapshot<S> { return structuredClone(this.snapshot); }
  compareAndSwap(expectedRevision: number, next: RuleSnapshot<S>): boolean {
    if (this.snapshot.revision !== expectedRevision || !Number.isSafeInteger(expectedRevision) ||
        expectedRevision < 0 || expectedRevision >= Number.MAX_SAFE_INTEGER ||
        next.revision !== expectedRevision + 1) return false;
    this.snapshot = structuredClone(next);
    return true;
  }
}

/** Transaction-local sources only; do not rewind a shared/global RNG. */
export interface CheckpointRandomSource extends RandomSource {
  readonly algorithm: string;
  checkpoint(): Json;
  restore(checkpoint: Json): void;
}
export interface SourceCheckpoint {
  readonly algorithm: string;
  readonly state: Json;
}
export function isCheckpointRandom(source: RandomSource): source is CheckpointRandomSource {
  const candidate = source as Partial<CheckpointRandomSource>;
  return typeof candidate.algorithm === 'string' && typeof candidate.checkpoint === 'function' && typeof candidate.restore === 'function';
}
export function sourceCheckpoint(source: RandomSource): SourceCheckpoint | undefined {
  return isCheckpointRandom(source) ? { algorithm: source.algorithm, state: structuredClone(source.checkpoint()) } : undefined;
}
export function restoreSource(source: RandomSource, checkpoint: SourceCheckpoint): void {
  if (!isCheckpointRandom(source) || source.algorithm !== checkpoint.algorithm) throw new Error('Random source algorithm mismatch');
  source.restore(structuredClone(checkpoint.state));
}

/** Versioned deterministic PRNG for headless tests and transaction-local streams.
 * Not cryptographic; seed must be supplied by trusted runtime/simulator.
 */
export class SeededRandom implements CheckpointRandomSource {
  readonly algorithm = 'mulberry32-v1';
  private state: number;
  constructor(seed: number) {
    this.state = 0;
    this.restore(seed);
  }
  checkpoint(): Json { return this.state; }
  restore(checkpoint: Json): void {
    if (typeof checkpoint !== 'number' || !Number.isSafeInteger(checkpoint) || checkpoint < 0 || checkpoint > 0xffffffff) throw new Error('Invalid seed/state');
    this.state = checkpoint;
  }
  next(): number {
    this.state = (this.state + 0x6D2B79F5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

export interface RandomCheckpoint {
  readonly cursor: number;
  readonly draws: readonly number[];
  readonly source?: SourceCheckpoint;
}
function validDraw(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value < 1;
}
/** Per-transaction recorded random stream for E's pause/resume implementation.
 * Restore with a source positioned AFTER the recorded draws (or independent
 * entropy); rewinding reuses the tape without pulling new values.
 * Checkpointable sources additionally restore their versioned state automatically.
 */
export class RecordedRandom implements RandomSource {
  private cursor: number;
  private readonly draws: number[];
  constructor(private readonly source: RandomSource, checkpoint: RandomCheckpoint = { cursor: 0, draws: [] }) {
    if (!Number.isSafeInteger(checkpoint.cursor) || checkpoint.cursor < 0 ||
        checkpoint.cursor > checkpoint.draws.length || !checkpoint.draws.every(validDraw)) {
      throw new Error('Invalid random checkpoint');
    }
    this.cursor = checkpoint.cursor;
    this.draws = [...checkpoint.draws];
    if (checkpoint.source) restoreSource(source, checkpoint.source);
  }
  next(): number {
    if (this.cursor < this.draws.length) return this.draws[this.cursor++];
    const draw = this.source.next();
    if (!validDraw(draw)) throw new Error('Random draw must be in [0,1)');
    this.draws.push(draw);
    this.cursor++;
    return draw;
  }
  checkpoint(): RandomCheckpoint { return { cursor: this.cursor, draws: [...this.draws], source: sourceCheckpoint(this.source) }; }
  rewind(cursor: number): void {
    if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor > this.draws.length) throw new Error('Invalid random cursor');
    this.cursor = cursor;
  }
}

/** Encounter-start entropy, not a serialized combatant roster. A checkpoint
 * seed reproduces the original draws; it does not authenticate their fairness.
 * Character sheets, placements, flags, templates and approved initiative
 * sources must still come from the independent encounter owner. */
export interface EncounterStartEvidence {
 readonly algorithm:'mulberry32-v1';
 readonly seed:number;
 /** Character ids that chose After You when initiative was about to be
  * rolled (sorted, unique). A start-of-combat choice, so it is replayed
  * with the seed. */
 readonly afterYou?:readonly string[];
 /** Investigators' chosen lead before combat: character id -> authored
  * enemy index, or -1 for no lead. Replayed with the seed. */
 readonly leads?:Readonly<Record<string,number>>;
 /** Initiative-trigger free actions chosen before rolling, as sorted unique
  * "key:characterId" entries (Swaggering Initiative, Scout's Warning). */
 readonly initiativeActions?:readonly string[];
}
export function validEncounterStartEvidence(value:unknown):value is EncounterStartEvidence{
 if(!value||typeof value!=='object')return false;
 const row=value as Partial<EncounterStartEvidence>;
 if(!Object.keys(row).every(k=>['algorithm','seed','afterYou','leads','initiativeActions'].includes(k)))return false;
 if('afterYou' in row&&!(Array.isArray(row.afterYou)&&row.afterYou.length>0&&row.afterYou.every((id,i,a)=>typeof id==='string'&&id.length>0&&(i===0||a[i-1]<id))))return false;
 if('initiativeActions' in row&&!(Array.isArray(row.initiativeActions)&&row.initiativeActions.length>0&&row.initiativeActions.every((id,i,a)=>typeof id==='string'&&/^[a-z-]+:.+/.test(id)&&(i===0||a[i-1]<id))))return false;
 if('leads' in row&&!(row.leads&&typeof row.leads==='object'&&!Array.isArray(row.leads)&&Object.keys(row.leads).length>0&&Object.entries(row.leads).every(([id,idx])=>id.length>0&&Number.isSafeInteger(idx)&&idx>=-1)))return false;
 return row.algorithm==='mulberry32-v1'&&typeof row.seed==='number'&&Number.isSafeInteger(row.seed)&&row.seed>=0&&row.seed<=0xffffffff;
}
