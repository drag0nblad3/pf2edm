import { checkedDie, type DieRoller } from './checks';

export interface WeaponDamageInput {
  weaponDice: number;
  dieSize: number;
  flat: number;
  critical: boolean;
  criticalImmune?: boolean;
  /** Actual striking rune dice count (1-4); not other bonus weapon dice. */
  strikingDice: 1 | 2 | 3 | 4;
  deadlyDie?: number;
  fatalDie?: number;
}
function dice(count: number, sides: number, roll: DieRoller): number[] {
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(sides) || sides < 2) throw new RangeError('Invalid damage dice');
  return Array.from({ length: count }, () => checkedDie(roll, sides));
}
const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
/** Weapon base damage only. Other components (precision, runes, splash, etc.)
 * are separately constructed by the caller. Critical-only dice are never doubled.
 */
export function rollWeaponDamage(input: WeaponDamageInput, roll: DieRoller) {
  const size = input.critical && input.fatalDie ? input.fatalDie : input.dieSize;
  const baseDice = dice(input.weaponDice, size, roll);
  const base = Math.max(1, sum(baseDice) + input.flat);
  const multiplier = input.critical && !input.criticalImmune ? 2 : 1;
  const deadly = input.critical && input.deadlyDie ? dice(Math.max(1, input.strikingDice - 1), input.deadlyDie, roll) : [];
  const fatal = input.critical && input.fatalDie ? dice(1, input.fatalDie, roll) : [];
  return { baseDice, size, base, multiplier, deadly, fatal, total: base * multiplier + sum(deadly) + sum(fatal) };
}
export function scaleDamage(amount: number, multiplier: 0 | 0.5 | 1 | 2): number {
  return Math.floor(Math.max(0, amount) * multiplier);
}
export function basicSaveMultiplier(degree: 'criticalFailure' | 'failure' | 'success' | 'criticalSuccess'): 0 | 0.5 | 1 | 2 {
  return degree === 'criticalFailure' ? 2 : degree === 'failure' ? 1 : degree === 'success' ? 0.5 : 0;
}

export interface DamageComponent {
  source: string;
  type: string;
  /** Already rolled/scaled damage, with precision retaining its underlying type. */
  amount: number;
  category?: 'normal' | 'precision' | 'splash' | 'persistent';
  tags?: readonly string[];
}
/** Match explicit normalized tokens: damage types, physical, all-damage,
 * precision, source traits/materials. No description substring matching.
 * A selector with multiple required tokens is conjunctive.
 */
export interface DamageDefense {
  id: string;
  require: readonly string[];
  except?: readonly string[];
}
export interface ValuedDefense extends DamageDefense {
  value: number;
  /** Optional conditional doubling, e.g. non-magical damage. */
  doubleIf?: readonly string[];
}
export interface DamageEffect {
  components: readonly DamageComponent[];
  tags?: readonly string[];
}
export interface DamageDefenses {
  immunities?: readonly DamageDefense[];
  weaknesses?: readonly ValuedDefense[];
  resistances?: readonly ValuedDefense[];
}
const physical = new Set(['bludgeoning', 'piercing', 'slashing', 'bleed']);
function tokens(component: DamageComponent, effect: DamageEffect): Set<string> {
  return new Set(['all-damage', component.type, ...(physical.has(component.type) ? ['physical'] : []),
    ...(component.category ? [component.category] : []), ...(effect.tags ?? []), ...(component.tags ?? [])]);
}
function matches(defense: DamageDefense, options: Set<string>): boolean {
  return defense.require.length > 0 && defense.require.every(t => options.has(t)) && !(defense.except ?? []).some(t => options.has(t));
}
function valueFor(defense: ValuedDefense, options: Set<string>): number {
  return defense.value * (defense.doubleIf?.length && defense.doubleIf.every(t => options.has(t)) ? 2 : 1);
}
interface Bucket { type: string; amount: number; parts: { amount: number; options: Set<string> }[] }
interface DefenseApplication { id: string; type: string; amount: number }

/** Spring 2026 Player Core p408: one application per weakness/resistance per
 * effect, multiple distinct weaknesses stack, at most one resistance per type.
 * A Strike/spell is one effect; activity caller determines combined effects.
 * Explicit weakness destination can resolve ambiguous multi-type effects.
 */
export function mitigateDamage(effect: DamageEffect, defenses: DamageDefenses,
  weaknessDestinations: Readonly<Record<string, string>> = {}) {
  const all = [...(defenses.immunities ?? []), ...(defenses.weaknesses ?? []), ...(defenses.resistances ?? [])];
  if (new Set(all.map(d => d.id)).size !== all.length) throw new Error('Duplicate defense IDs');
  for (const defense of [...(defenses.weaknesses ?? []), ...(defenses.resistances ?? [])]) {
    if (!Number.isSafeInteger(defense.value) || defense.value < 0) throw new RangeError('Invalid defense value');
  }
  const buckets = new Map<string, Bucket>();
  const immunityTrace = effect.components.map(component => {
    if (!Number.isSafeInteger(component.amount) || component.amount < 0) throw new RangeError('Invalid damage amount');
    const options = tokens(component, effect);
    const immune = (defenses.immunities ?? []).filter(d => matches(d, options)).map(d => d.id);
    if (!immune.length && component.amount > 0) {
      const bucket = buckets.get(component.type) ?? { type: component.type, amount: 0, parts: [] };
      bucket.amount += component.amount;
      bucket.parts.push({ amount: component.amount, options });
      buckets.set(component.type, bucket);
    }
    return { source: component.source, type: component.type, amount: component.amount, immune };
  });
  const groups = Array.from(buckets.values());
  const weaknesses: DefenseApplication[] = [];
  for (const defense of defenses.weaknesses ?? []) {
    const candidates = groups.map(bucket => ({ bucket,
      parts: bucket.parts.filter(p => matches(defense, p.options)) })).filter(c => c.parts.length);
    if (!candidates.length) continue;
    const chosen = weaknessDestinations[defense.id];
    const candidate = chosen === undefined ? candidates[0] : candidates.find(c => c.bucket.type === chosen);
    if (!candidate) throw new Error('Invalid weakness destination: ' + defense.id);
    const part = candidate.parts.reduce((best, p) => valueFor(defense, p.options) > valueFor(defense, best.options) ? p : best);
    const amount = valueFor(defense, part.options);
    candidate.bucket.amount += amount;
    candidate.bucket.parts.push({ amount, options: part.options });
    weaknesses.push({ id: defense.id, type: candidate.bucket.type, amount });
  }
  // Find the best assignment of resistance entries to damage types. Broad
  // resistances may choose a type; no type gets two entries. Use memoized
  // search over type index and assigned resistance IDs, typically very small.
  const resistances = defenses.resistances ?? [];
  const memo = new Map<string, { amount: number; applications: DefenseApplication[] }>();
  function best(index: number, used: bigint): { amount: number; applications: DefenseApplication[] } {
    if (index === groups.length) return { amount: 0, applications: [] };
    const key = index + ':' + used;
    const cached = memo.get(key);
    if (cached) return cached;
    const bucket = groups[index];
    let result = best(index + 1, used);
    resistances.forEach((defense, i) => {
      const bit = 1n << BigInt(i);
      if ((used & bit) !== 0n) return;
      const eligible = bucket.parts.filter(p => matches(defense, p.options));
      if (!eligible.length) return;
      // Conditional double resistance is limited to eligible damage; the
      // base value can cover all matching components of this type.
      const eligibleAmount = eligible.reduce((total, p) => total + p.amount, 0);
      const doubleAmount = eligible.filter(p => valueFor(defense, p.options) > defense.value).reduce((total, p) => total + p.amount, 0);
      const reduction = Math.min(eligibleAmount, defense.value + Math.min(defense.value, doubleAmount));
      if (!reduction) return;
      const rest = best(index + 1, used | bit);
      if (reduction + rest.amount > result.amount) result = { amount: reduction + rest.amount,
        applications: [{ id: defense.id, type: bucket.type, amount: reduction }, ...rest.applications] };
    });
    memo.set(key, result);
    return result;
  }
  const selected = best(0, 0n).applications;
  const byType = groups.map(bucket => ({ type: bucket.type, beforeResistance: bucket.amount,
    final: bucket.amount - (selected.find(r => r.type === bucket.type)?.amount ?? 0) }));
  return { immunityTrace, weaknesses, resistances: selected, byType, total: byType.reduce((a, b) => a + b.final, 0) };
}
/** No dying or condition mutation: D/A own those state transitions. */
export function absorbTemporaryHP(damage: number, hp: number, temporaryHP: number) {
  const absorbed = Math.min(damage, temporaryHP);
  const hpDamage = damage - absorbed;
  return { absorbed, hpDamage, hpLost: Math.min(hp, hpDamage), hp: Math.max(0, hp - hpDamage), temporaryHP: temporaryHP - absorbed };
}
