import { checkedDie, type DieRoller } from './checks';
import { stackModifiers, type NumericModifier } from './modifiers';

export interface WeaponDamageInput {
  weaponDice: number;
  dieSize: number;
  flat: number;
  /** Additional scoped damage candidates, not already included in flat. */
  modifiers?: readonly NumericModifier[];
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
  if (!Number.isSafeInteger(input.flat) || !Number.isSafeInteger(input.weaponDice) || input.weaponDice < 1
    || ![1, 2, 3, 4].includes(input.strikingDice)) throw new RangeError('Invalid weapon damage input');
  const modifiers = stackModifiers(input.modifiers ?? []);
  const size = input.critical && input.fatalDie ? input.fatalDie : input.dieSize;
  const baseDice = dice(input.weaponDice, size, roll);
  const base = Math.max(1, sum(baseDice) + input.flat + modifiers.total);
  const multiplier = input.critical && !input.criticalImmune ? 2 : 1;
  const deadly = input.critical && input.deadlyDie ? dice(Math.max(1, input.strikingDice - 1), input.deadlyDie, roll) : [];
  const fatal = input.critical && input.fatalDie ? dice(1, input.fatalDie, roll) : [];
  return { baseDice, size, base, modifiers, multiplier, deadly, fatal, total: base * multiplier + sum(deadly) + sum(fatal) };
}
export function scaleDamage(amount: number, multiplier: 0 | 0.5 | 1 | 2): number {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError('Invalid damage amount');
  if (amount === 0 || multiplier === 0) return 0;
  // Player Core: halving one point of damage still deals one point.
  return Math.max(1, Math.floor(amount * multiplier));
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
  /** Explicit policy for persistent or other unusual critical damage. */
  doubleOnCritical?: boolean;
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
  /** Explicit GM/rule authorization: an otherwise non-damaging contact may
   * trigger the named weakness. The damage type is an adjudicated input. */
  contactWeaknesses?: readonly { defenseId: string; damageType: string; tags?: readonly string[] }[];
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
export interface DefenseApplication { id: string; type: string; amount: number }
export interface ResistanceChoice { id: string; type: string; amount: number }

/** Combine only effects whose specific rule explicitly combines damage before
 * IWR (e.g. qualifying Hunted Shot). Preserve local source traits, so a
 * magical component never confers magical status to another component. */
export function combineDamageEffects(effects: readonly DamageEffect[]): DamageEffect {
  return {
    components: effects.flatMap(effect => effect.components.map(part => ({
      ...part, tags: [...new Set([...(effect.tags ?? []), ...(part.tags ?? [])])],
    }))),
    contactWeaknesses: effects.flatMap(effect => (effect.contactWeaknesses ?? []).map(contact => ({
      ...contact, tags: [...new Set([...(effect.tags ?? []), ...(contact.tags ?? [])])],
    }))),
  };
}

/** Apply an attack's critical multiplier to non-splash, non-persistent rolled
 * damage, including precision. The caller supplies crit-only riders AFTER this
 * step and separates independent effects. Persistent damage from a critical
 * hit may be doubled if the action specifies it; mark doubleOnCritical explicitly. */
export function scaleStrikeComponents(components: readonly DamageComponent[],
  critical: boolean, criticalImmune = false): DamageComponent[] {
  return components.map(part => ({
    ...part, amount: scaleDamage(part.amount,
      critical && !criticalImmune && part.category !== 'splash' && (part.doubleOnCritical ?? part.category !== 'persistent') ? 2 : 1),
  }));
}


/** Spring 2026 Player Core p408: one application per weakness/resistance per
 * effect, multiple distinct weaknesses stack, at most one resistance per type.
 * A Strike/spell is one effect; activity caller determines combined effects.
 * Explicit weakness destination can resolve ambiguous multi-type effects.
 */
export function mitigateDamage(effect: DamageEffect, defenses: DamageDefenses,
  weaknessDestinations: Readonly<Record<string, string>> = {},
  resistanceDestinations: Readonly<Record<string, string>> = {}) {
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
  // Freeze the triggering damage parts before adding weakness damage. A
  // weakness cannot recursively create a trigger for another weakness.
  const triggering = Array.from(buckets.values()).map(bucket => ({ bucket, parts: [...bucket.parts] }));
  const contacts = new Map<string, { type: string; options: Set<string> }[]>();
  for (const contact of effect.contactWeaknesses ?? []) {
    const defense = (defenses.weaknesses ?? []).find(d => d.id === contact.defenseId);
    if (!defense) throw new Error('Unknown contact weakness: ' + contact.defenseId);
    const options = tokens({ source: contact.defenseId, type: contact.damageType, amount: 0, tags: contact.tags }, effect);
    if (!matches(defense, options)) throw new Error('Inapplicable contact weakness: ' + contact.defenseId);
    if (!(defenses.immunities ?? []).some(d => matches(d, options))) {
      const existing = contacts.get(defense.id) ?? [];
      existing.push({ type: contact.damageType, options });
      contacts.set(defense.id, existing);
    }
  }
  const weaknesses: DefenseApplication[] = [];
  const weaknessChoices: { id: string; types: string[]; chosen: string; explicit: boolean }[] = [];
  for (const defense of defenses.weaknesses ?? []) {
    const candidates = triggering.map(({ bucket, parts }) => ({ bucket,
      parts: parts.filter(p => matches(defense, p.options)) })).filter(c => c.parts.length);
    // A contact authorization does not trigger the same weakness twice.
    const authorized = contacts.get(defense.id) ?? [];
    if (!candidates.length && authorized.length) {
      const chosen = weaknessDestinations[defense.id];
      const eligible = chosen === undefined ? authorized : authorized.filter(c => c.type === chosen);
      if (!eligible.length) throw new Error('Invalid contact weakness destination: ' + defense.id);
      const contact = eligible.reduce((best, c) => valueFor(defense, c.options) > valueFor(defense, best.options) ? c : best);
      const types = [...new Set(authorized.map(c => c.type))];
      if (types.length > 1) weaknessChoices.push({ id: defense.id, types, chosen: contact.type, explicit: chosen !== undefined });
      const bucket = buckets.get(contact.type) ?? { type: contact.type, amount: 0, parts: [] };
      const amount = valueFor(defense, contact.options);
      bucket.amount += amount;
      bucket.parts.push({ amount, options: contact.options });
      buckets.set(bucket.type, bucket);
      weaknesses.push({ id: defense.id, type: bucket.type, amount });
      continue;
    }
    if (!candidates.length) continue;
    const chosen = weaknessDestinations[defense.id];
    const candidate = chosen === undefined ? candidates[0] : candidates.find(c => c.bucket.type === chosen);
    if (!candidate) throw new Error('Invalid weakness destination: ' + defense.id);
    const part = candidate.parts.reduce((best, p) => valueFor(defense, p.options) > valueFor(defense, best.options) ? p : best);
    const amount = valueFor(defense, part.options);
    if (candidates.length > 1) weaknessChoices.push({ id: defense.id, types: candidates.map(c => c.bucket.type),
      chosen: candidate.bucket.type, explicit: chosen !== undefined });
    candidate.bucket.amount += amount;
    candidate.bucket.parts.push({ amount, options: part.options });
    weaknesses.push({ id: defense.id, type: candidate.bucket.type, amount });
  }
  // Find the best assignment of resistance entries to damage types. Broad
  // resistances may choose a type; no type gets two entries. Use memoized
  // search over type index and assigned resistance IDs, typically very small.
  const groups = Array.from(buckets.values());
  const resistances = defenses.resistances ?? [];
  const choices: ResistanceChoice[] = [];
  const reductions = groups.map(bucket => resistances.map(defense => {
    const eligible = bucket.parts.filter(p => matches(defense, p.options));
    const eligibleAmount = eligible.reduce((total, p) => total + p.amount, 0);
    const doubleAmount = eligible.filter(p => valueFor(defense, p.options) > defense.value)
      .reduce((total, p) => total + p.amount, 0);
    const amount = Math.min(eligibleAmount, defense.value + Math.min(defense.value, doubleAmount));
    if (amount > 0) choices.push({ id: defense.id, type: bucket.type, amount });
    return amount;
  }));
  const reservedTypes = new Map<string, string>();
  for (const [id, type] of Object.entries(resistanceDestinations)) {
    if (!choices.some(c => c.id === id && c.type === type)) throw new Error('Invalid resistance destination: ' + id);
    if (reservedTypes.has(type)) throw new Error('Multiple resistances assigned to ' + type);
    reservedTypes.set(type, id);
  }
  const memo = new Map<string, { amount: number; applications: DefenseApplication[] }>();
  function best(index: number, used: bigint): { amount: number; applications: DefenseApplication[] } {
    if (index === groups.length) return { amount: 0, applications: [] };
    const key = index + ':' + used;
    const cached = memo.get(key);
    if (cached) return cached;
    const bucket = groups[index];
    const reserved = reservedTypes.get(bucket.type);
    let result = reserved === undefined ? best(index + 1, used) : { amount: -Infinity, applications: [] as DefenseApplication[] };
    resistances.forEach((defense, i) => {
      const bit = 1n << BigInt(i);
      if ((used & bit) !== 0n) return;
      if (reserved !== undefined && reserved !== defense.id) return;
      const destination = resistanceDestinations[defense.id];
      if (destination !== undefined && destination !== bucket.type) return;
      const reduction = reductions[index][i];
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
  return { immunityTrace, weaknesses, weaknessChoices, resistanceChoices: choices, resistances: selected, byType, total: byType.reduce((a, b) => a + b.final, 0) };
}
/** No dying or condition mutation: D/A own those state transitions. */
export function absorbTemporaryHP(damage: number, hp: number, temporaryHP: number) {
  if (![damage, hp, temporaryHP].every(n => Number.isSafeInteger(n) && n >= 0)) throw new RangeError('Invalid HP/damage');
  const absorbed = Math.min(damage, temporaryHP);
  const hpDamage = damage - absorbed;
  return { absorbed, hpDamage, hpLost: Math.min(hp, hpDamage), hp: Math.max(0, hp - hpDamage), temporaryHP: temporaryHP - absorbed };
}


/** Scale ONE explicitly grouped damage roll. Caller must choose rounding:
 * 'whole-roll' preserves the rounded total, distributing fractional remainders
 * in input order (or explicit priority); 'per-type' scales type subtotals.
 * Neither policy is silently selected for mixed damage. Separate rolls and
 * independently scaled damage riders must be separate calls.
 */
export function scaleDamageRoll(components: readonly DamageComponent[], multiplier: 0 | 0.5 | 1 | 2,
  policy: 'whole-roll' | 'per-type', remainderPriority: readonly number[] = []) {
  if (!['whole-roll', 'per-type'].includes(policy)) throw new Error('Explicit rounding policy required');
  if (![0, 0.5, 1, 2].includes(multiplier)) throw new RangeError('Invalid multiplier');
  if (!components.every(p => Number.isSafeInteger(p.amount) && p.amount >= 0)) throw new RangeError('Invalid damage amount');
  if (new Set(remainderPriority).size !== remainderPriority.length ||
    !remainderPriority.every(i => Number.isSafeInteger(i) && i >= 0 && i < components.length)) throw new RangeError('Invalid rounding priority');
  const groups = new Map<string, number[]>();
  components.forEach((part, i) => {
    const key = policy === 'whole-roll' ? '*' : part.type;
    const indexes = groups.get(key) ?? [];
    indexes.push(i);
    groups.set(key, indexes);
  });
  const scaled = components.map(part => ({ ...part, amount: Math.floor(part.amount * multiplier) }));
  for (const indexes of groups.values()) {
    const total = indexes.reduce((n, i) => n + components[i].amount, 0);
    const target = scaleDamage(total, multiplier);
    let remaining = target - indexes.reduce((n, i) => n + scaled[i].amount, 0);
    const ranked = [...indexes].sort((a, b) => {
      const fraction = (components[b].amount * multiplier % 1) - (components[a].amount * multiplier % 1);
      const rank = (i: number) => remainderPriority.includes(i) ? remainderPriority.indexOf(i) : remainderPriority.length + i;
      return fraction || rank(a) - rank(b);
    });
    for (const i of ranked) {
      if (remaining === 0) break;
      if (components[i].amount > 0) { scaled[i].amount++; remaining--; }
    }
    if (remaining !== 0) throw new Error('Unallocated damage remainder');
  }
  return { components: scaled, policy, total: scaled.reduce((n, part) => n + part.amount, 0),
    trace: scaled.map((part, i) => ({ source: part.source, type: part.type, original: components[i].amount, scaled: part.amount })) };
}

export interface ShieldBlockInput {
  /** Post-IWR damage which the approved reaction is allowed to affect. */
  blockableDamage: number;
  /** Other damage that the reaction does not affect (policy supplied by E/H). */
  otherDamage?: number;
  hardness: number;
  /** Omit for a spell shield or another non-HP barrier. */
  shield?: { hp: number; brokenThreshold: number };
  /** Explicit feature adjustments, not an automatic rune progression. */
  extraPrevention?: number;
  shieldDamageOverride?: number;
}
/** Arithmetic only: caller has already approved the trigger, raised state,
 * reaction cost, and exceptions. Apply hardness once; remaining blockable
 * damage hits both creature and shield, never split between them. */
export function resolveShieldBlock(input: ShieldBlockInput) {
  const otherDamage = input.otherDamage ?? 0;
  const extra = input.extraPrevention ?? 0;
  const values = [input.blockableDamage, otherDamage, input.hardness, extra,
    ...(input.shield ? [input.shield.hp, input.shield.brokenThreshold] : []),
    ...(input.shieldDamageOverride === undefined ? [] : [input.shieldDamageOverride])];
  if (!values.every(n => Number.isSafeInteger(n) && n >= 0)) throw new RangeError('Invalid shield block input');
  if (input.blockableDamage === 0) throw new Error('No blockable damage');
  if (input.shield && input.shield.hp <= input.shield.brokenThreshold) throw new Error('Shield is already broken or destroyed');
  const prevented = Math.min(input.blockableDamage, input.hardness + extra);
  const remaining = input.blockableDamage - prevented;
  const shieldDamage = input.shield ? input.shieldDamageOverride ?? remaining : 0;
  const shieldHP = input.shield ? Math.max(0, input.shield.hp - shieldDamage) : null;
  return { prevented, creatureDamage: otherDamage + remaining, shieldDamage, shieldHP,
    shieldHPLost: input.shield ? input.shield.hp - shieldHP! : 0,
    broken: input.shield !== undefined && shieldHP! <= input.shield.brokenThreshold,
    destroyed: shieldHP === 0 };
}
