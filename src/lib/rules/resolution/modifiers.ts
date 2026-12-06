/** Numeric candidates are already scoped to a statistic by the caller.
 * Predicate evaluation and source lifecycle belong to the core/effect engines.
 */
export type NumericModifierType = 'circumstance' | 'item' | 'status' | 'proficiency' | 'untyped';
export interface NumericModifier {
  source: string;
  type: NumericModifierType;
  value: number;
  applicable?: boolean;
  exclusionReason?: string;
}
export interface ModifierTrace {
  modifier: NumericModifier;
  applied: boolean;
  reason: 'applied' | 'inapplicable' | 'zero' | 'same-type';
  suppressedBy?: string;
}
/** Adjustments are already selected by an authoritative, statistic-local
 * context. These targets match native candidates, never raw actor paths.
 * A future compiler must map exact slugs and resolve predicates before use. */
export type ModifierAdjustmentTarget =
  | { source: string }
  | { type: NumericModifierType; sign?: 'bonus' | 'penalty' }
  | { all: true };
type ModifierChange =
  | { mode: 'suppress' }
  | { mode: 'add' | 'subtract' | 'multiply' | 'upgrade' | 'downgrade' | 'override'; value: number };
export type NumericModifierAdjustment = ModifierChange & {
  id: string;
  priority: number;
  target: ModifierAdjustmentTarget;
  reason?: string;
};
export interface ModifierAdjustmentTrace {
  id: string;
  candidateIndex: number;
  source: string;
  before: number;
  after: number;
  suppressed: boolean;
}
export interface ModifierResult {
  total: number;
  trace: ModifierTrace[];
  adjustmentTrace?: ModifierAdjustmentTrace[];
}
/** Existing native attack options share the same scoped suppression rule. */
export function circumstancePenaltyAdjustments(ignore: boolean | undefined,
  reason = 'Circumstance penalties ignored'): readonly NumericModifierAdjustment[] {
  return ignore ? [{id:'check:ignore-circumstance-penalties',priority:50,
    target:{type:'circumstance',sign:'penalty'},mode:'suppress',reason}] : [];
}
const modifierTypes: readonly NumericModifierType[] = ['circumstance','item','status','proficiency','untyped'];
function validTarget(target: ModifierAdjustmentTarget): boolean {
  if (!target || typeof target !== 'object') return false;
  const keys = Object.keys(target);
  if ('source' in target) return keys.length === 1 && typeof target.source === 'string' && !!target.source;
  if ('all' in target) return keys.length === 1 && target.all === true;
  return keys.every(k => k === 'type' || k === 'sign') && modifierTypes.includes(target.type)
    && (target.sign === undefined || target.sign === 'bonus' || target.sign === 'penalty');
}
function matchesAdjustment(target: ModifierAdjustmentTarget, m: NumericModifier): boolean {
  if ('source' in target) return target.source === m.source;
  if ('all' in target) return true;
  return m.type === target.type && (target.sign === undefined ||
    (target.sign === 'bonus' ? m.value > 0 : m.value < 0));
}
/** Apply scoped numerical changes before stacking. No candidates or source
 * objects are mutated. Suppression is terminal within this statistic. */
export function adjustNumericModifiers(modifiers: readonly NumericModifier[], adjustments: readonly NumericModifierAdjustment[]) {
  const ids = new Set<string>();
  for (const a of adjustments) {
    if (!a.id || ids.has(a.id) || !Number.isSafeInteger(a.priority) || !validTarget(a.target) ||
      !['add','subtract','multiply','upgrade','downgrade','override','suppress'].includes(a.mode) ||
      (a.mode !== 'suppress' && (!Number.isFinite(a.value) ||
        (a.mode !== 'multiply' && !Number.isSafeInteger(a.value)))))
      throw new RangeError('Invalid modifier adjustment: ' + a.id);
    ids.add(a.id);
  }
  const ordered = [...adjustments].sort((a,b) => a.priority - b.priority ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const adjustmentTrace: ModifierAdjustmentTrace[] = [];
  const candidates = modifiers.map((original,candidateIndex) => {
    if (!Number.isSafeInteger(original.value)) throw new RangeError('Invalid modifier: ' + original.source);
    let m = original;
    for (const a of ordered) {
      if (m.applicable === false || !matchesAdjustment(a.target,m)) continue;
      const before = m.value;
      let after = before;
      switch(a.mode) {
        case 'add': after = before + a.value; break;
        case 'subtract': after = before - a.value; break;
        case 'multiply': after = Math.trunc(before * a.value); break;
        case 'upgrade': after = Math.max(before,a.value); break;
        case 'downgrade': after = Math.min(before,a.value); break;
        case 'override': after = a.value; break;
        case 'suppress': break;
      }
      if (!Number.isSafeInteger(after)) throw new RangeError('Invalid adjusted modifier: ' + a.id);
      const suppressed = a.mode === 'suppress';
      m = suppressed ? {...m,applicable:false,exclusionReason:a.reason ?? a.id} : {...m,value:after};
      adjustmentTrace.push({id:a.id,candidateIndex,source:original.source,before,after,suppressed});
    }
    return m;
  });
  return {candidates,adjustmentTrace};
}

/** Apply the largest typed bonus AND the largest typed penalty, independently.
 * Untyped modifiers stack. Ties use input order solely for deterministic attribution.
 */
export function stackModifiers(modifiers: readonly NumericModifier[], adjustments: readonly NumericModifierAdjustment[] = []): ModifierResult {
  const adjusted = adjustments.length ? adjustNumericModifiers(modifiers, adjustments) : undefined;
  modifiers = adjusted?.candidates ?? modifiers;
  const winners = new Map<string, number>();
  modifiers.forEach((m, i) => {
    if (!Number.isSafeInteger(m.value)) throw new RangeError('Invalid modifier: ' + m.source);
    if (m.applicable === false || m.value === 0 || m.type === 'untyped') return;
    const key = m.type + ':' + Math.sign(m.value);
    const old = winners.get(key);
    if (old === undefined || Math.abs(m.value) > Math.abs(modifiers[old].value)) winners.set(key, i);
  });
  let total = 0;
  const trace: ModifierTrace[] = modifiers.map((modifier, i) => {
    if (modifier.applicable === false) return { modifier, applied: false, reason: 'inapplicable' };
    if (modifier.value === 0) return { modifier, applied: false, reason: 'zero' };
    const winner = winners.get(modifier.type + ':' + Math.sign(modifier.value));
    if (modifier.type !== 'untyped' && winner !== i) {
      return { modifier, applied: false, reason: 'same-type', suppressedBy: modifiers[winner!].source };
    }
    total += modifier.value;
    return { modifier, applied: true, reason: 'applied' };
  });
  return { total, trace, ...(adjusted ? { adjustmentTrace: adjusted.adjustmentTrace } : {}) };
}
export function proficiencyBonus(level: number, rank: 0 | 2 | 4 | 6 | 8): number {
  return rank === 0 ? 0 : level + rank;
}
export function resolveDC(baseModifier: number, modifiers: readonly NumericModifier[] = []) {
  const stacked = stackModifiers(modifiers);
  return { dc: 10 + baseModifier + stacked.total, baseModifier, ...stacked };
}
