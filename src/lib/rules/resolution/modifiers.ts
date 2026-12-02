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
export interface ModifierResult { total: number; trace: ModifierTrace[] }

/** Apply the largest typed bonus AND the largest typed penalty, independently.
 * Untyped modifiers stack. Ties use input order solely for deterministic attribution.
 */
export function stackModifiers(modifiers: readonly NumericModifier[]): ModifierResult {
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
  return { total, trace };
}
export function proficiencyBonus(level: number, rank: 0 | 2 | 4 | 6 | 8): number {
  return rank === 0 ? 0 : level + rank;
}
export function resolveDC(baseModifier: number, modifiers: readonly NumericModifier[] = []) {
  const stacked = stackModifiers(modifiers);
  return { dc: 10 + baseModifier + stacked.total, baseModifier, ...stacked };
}
