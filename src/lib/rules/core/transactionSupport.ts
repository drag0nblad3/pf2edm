import type { RandomSource } from './contracts';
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

export interface RandomCheckpoint {
  readonly cursor: number;
  readonly draws: readonly number[];
}
function validDraw(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value < 1;
}
/** Per-transaction recorded random stream for E's pause/resume implementation.
 * Restore with a source positioned AFTER the recorded draws (or independent
 * entropy); rewinding reuses the tape without pulling new values.
 * Checkpoint is serializable, but does not encode the external RNG's own seed/state.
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
  }
  next(): number {
    if (this.cursor < this.draws.length) return this.draws[this.cursor++];
    const draw = this.source.next();
    if (!validDraw(draw)) throw new Error('Random draw must be in [0,1)');
    this.draws.push(draw);
    this.cursor++;
    return draw;
  }
  checkpoint(): RandomCheckpoint { return { cursor: this.cursor, draws: [...this.draws] }; }
  rewind(cursor: number): void {
    if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor > this.draws.length) throw new Error('Invalid random cursor');
    this.cursor = cursor;
  }
}
