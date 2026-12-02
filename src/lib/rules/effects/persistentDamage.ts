import type { ConditionEffect } from './conditions';

type Persistent = ConditionEffect & { damage: NonNullable<ConditionEffect['damage']> };
function isPersistent(e: ConditionEffect): e is Persistent {
  return e.name === 'persistent-damage' && e.damage !== undefined;
}

/** Same-type amounts that are unambiguously ordered replace one another.
 * Overlapping ranges require an explicit adjudication instead of guessing by mean. */
export function applyPersistentDamage(effects: readonly ConditionEffect[], incoming: Persistent, choose?: (existing: Persistent, incoming: Persistent) => 'existing' | 'incoming'): ConditionEffect[] {
  if (!isPersistent(incoming) || !Number.isFinite(incoming.damage.min) || !Number.isFinite(incoming.damage.max) || incoming.damage.min < 0 || incoming.damage.max < incoming.damage.min) throw new Error('Invalid persistent damage');
  const same = effects.filter(isPersistent).filter(e => e.damage.type === incoming.damage.type);
  if (same.length > 1) throw new Error('Multiple existing same-type persistent damage sources');
  const existing = same[0];
  if (!existing) return [...effects, incoming];
  const a = existing.damage, b = incoming.damage;
  const winner = a.formula === b.formula || a.min >= b.max ? 'existing'
    : b.min >= a.max ? 'incoming' : choose?.(existing, incoming);
  if (!winner) throw new Error('Ambiguous persistent damage amount: explicit adjudication required');
  return winner === 'existing' ? [...effects] : [...effects.filter(e => e.id !== existing.id), incoming];
}

export interface PersistentDamageTick {
  effectId: string;
  damageType: string;
  amount: number;
}
/** One damage event contains all types; Agent C resolves each component's IWR.
 * Roll recovery only AFTER the caller commits this single damage event. */
export function rollPersistentDamage(effects: readonly ConditionEffect[], rollFormula: (formula: string) => number): PersistentDamageTick[] {
  const seen = new Set<string>();
  return effects.filter(isPersistent).map(e => {
    if (seen.has(e.damage.type)) throw new Error('Duplicate persistent damage type: ' + e.damage.type);
    seen.add(e.damage.type);
    const amount = rollFormula(e.damage.formula);
    if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('Invalid persistent damage roll');
    return { effectId: e.id, damageType: e.damage.type, amount };
  });
}
export function recoverPersistentDamage(effects: readonly ConditionEffect[], ticks: readonly PersistentDamageTick[], rollD20: () => number, dc = 15): { active: ConditionEffect[]; recovered: string[] } {
  const ids = new Set(ticks.map(t => t.effectId));
  const recovered: string[] = [];
  for (const e of effects.filter(isPersistent)) {
    if (!ids.has(e.id)) continue;
    const roll = rollD20();
    if (!Number.isInteger(roll) || roll < 1 || roll > 20) throw new Error('Invalid flat check roll');
    if (roll >= dc) recovered.push(e.id);
  }
  return { active: effects.filter(e => !recovered.includes(e.id)), recovered };
}
