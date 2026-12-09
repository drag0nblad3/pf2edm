import {mergeResistanceIgnores,matchingResistanceIgnores,validateResistanceIgnores,maximumResistanceAssignment} from './damageResistance';
export {maximumResistanceAssignment} from './damageResistance';
export { rollWeaponDamage, resolveWeaponDice, type WeaponDamageInput, type WeaponDiceOverride } from './weaponDamage';

export function scaleDamage(amount: number, multiplier: 0 | 0.5 | 1 | 2): number {
  if (!Number.isSafeInteger(amount) || amount < 0 || ![0, 0.5, 1, 2].includes(multiplier)) throw new RangeError('Invalid damage scaling');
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
  resistanceIgnores?: readonly ResistanceIgnore[];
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
/** Preselected component or whole-effect resistance ignore, not immunity or weakness
 * suppression. Exact single-token defense selector; no wildcard expansion.
 * Bounded/partial ignores and redirect policies need a separate contract. */
export interface ResistanceIgnore {sourceId:string;defenseType:string}
export interface DamageEffect {
  components: readonly DamageComponent[];
  tags?: readonly string[];
  resistanceIgnores?: readonly ResistanceIgnore[];
  /** Explicit GM/rule authorization: an otherwise non-damaging contact may
   * trigger the named weakness. The damage type is an adjudicated input. */
  contactWeaknesses?: readonly { defenseId: string; damageType: string; tags?: readonly string[]; resistanceIgnores?:readonly ResistanceIgnore[] }[];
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
interface DamagePart {amount:number;options:Set<string>;defenseOptions?:Set<string>;ignores:readonly ResistanceIgnore[]}
interface Bucket { type: string; amount: number; parts: DamagePart[] }
export interface DefenseApplication { id: string; type: string; amount: number }
export interface ResistanceChoice { id: string; type: string; amount: number }

/** Combine only effects whose specific rule explicitly combines damage before
 * IWR (e.g. qualifying Hunted Shot). Preserve local source traits, so a
 * magical component never confers magical status to another component. */
export function combineDamageEffects(effects: readonly DamageEffect[]): DamageEffect {
  return {
    components: effects.flatMap(effect => effect.components.map(part => ({
      ...part, tags: [...new Set([...(effect.tags ?? []), ...(part.tags ?? [])])],
      ...(effect.resistanceIgnores?.length||part.resistanceIgnores?.length?{resistanceIgnores:mergeResistanceIgnores(effect.resistanceIgnores,part.resistanceIgnores)}:{}),
    }))),
    contactWeaknesses: effects.flatMap(effect => (effect.contactWeaknesses ?? []).map(contact => ({
      ...contact, tags: [...new Set([...(effect.tags ?? []), ...(contact.tags ?? [])])],
      ...(effect.resistanceIgnores?.length||contact.resistanceIgnores?.length?{resistanceIgnores:mergeResistanceIgnores(effect.resistanceIgnores,contact.resistanceIgnores)}:{}),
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
  return mitigateDamageInternal(effect,defenses,weaknessDestinations,resistanceDestinations);
}

/** A homogeneous physical damage component can use another physical type
 * solely for immunity and resistance. Choose by the actual defense severity,
 * not by damage after weaknesses or by capped rolled damage. Preserve the
 * original damage type and all source/category facts. No mixed-packet or
 * contact policy is implied by this primitive. */
export function mitigateAlternativePhysicalDefense(effect:DamageEffect,defenses:DamageDefenses,alternate:string){
  const part=effect.components[0],allowed=new Set(['piercing','bludgeoning','slashing']);
  if(effect.components.length!==1||!part||part.category&&part.category!=='normal'||
     !allowed.has(part.type)||!allowed.has(alternate)||part.type===alternate||effect.contactWeaknesses?.length||
     [...(part.tags??[]),...(effect.tags??[])].some(t=>allowed.has(t)))throw Error('Invalid alternative physical defense scope');
  const ignores=mergeResistanceIgnores(effect.resistanceIgnores,part.resistanceIgnores);
  const score=(type:string)=>{
    const options=tokens({...part,type},effect);
    const immune=(defenses.immunities??[]).some(d=>matches(d,options));
    const resistance=Math.max(0,...(defenses.resistances??[]).filter(d=>matches(d,options)&&!matchingResistanceIgnores(d,ignores).length).map(d=>valueFor(d,options)));
    return immune?Infinity:resistance;
  };
  const selected=score(alternate)<score(part.type)?alternate:part.type;
  return {...mitigateDamageInternal(effect,defenses,{}, {},selected),mitigationType:selected};
}

function mitigateDamageInternal(effect:DamageEffect,defenses:DamageDefenses,
  weaknessDestinations: Readonly<Record<string,string>>,resistanceDestinations: Readonly<Record<string,string>>,
  mitigationType?:string){
  const all = [...(defenses.immunities ?? []), ...(defenses.weaknesses ?? []), ...(defenses.resistances ?? [])];
  if (new Set(all.map(d => d.id)).size !== all.length) throw new Error('Duplicate defense IDs');
  for (const defense of [...(defenses.weaknesses ?? []), ...(defenses.resistances ?? [])]) {
    if (!Number.isSafeInteger(defense.value) || defense.value < 0) throw new RangeError('Invalid defense value');
  }
  validateResistanceIgnores(effect.resistanceIgnores);
  for(const p of [...effect.components,...(effect.contactWeaknesses??[])])mergeResistanceIgnores(effect.resistanceIgnores,p.resistanceIgnores);
  const buckets = new Map<string, Bucket>();
  const immunityTrace = effect.components.map(component => {
    if (!Number.isSafeInteger(component.amount) || component.amount < 0) throw new RangeError('Invalid damage amount');
    const options = tokens(component, effect);
    const defenseOptions = mitigationType&&mitigationType!==component.type?tokens({...component,type:mitigationType},effect):undefined;
    const immune = (defenses.immunities ?? []).filter(d => matches(d, defenseOptions??options)).map(d => d.id);
    if (!immune.length && component.amount > 0) {
      const bucket = buckets.get(component.type) ?? { type: component.type, amount: 0, parts: [] };
      bucket.amount += component.amount;
      bucket.parts.push({ amount: component.amount, options,defenseOptions,ignores:mergeResistanceIgnores(effect.resistanceIgnores,component.resistanceIgnores) });
      buckets.set(component.type, bucket);
    }
    return { source: component.source, type: component.type, amount: component.amount, immune,
      prevented: immune.length ? component.amount : 0 };
  });
  // Freeze the triggering damage parts before adding weakness damage. A
  // weakness cannot recursively create a trigger for another weakness.
  const triggering = Array.from(buckets.values()).map(bucket => ({ bucket, parts: [...bucket.parts] }));
  const contacts = new Map<string, { type: string; options: Set<string>; ignores:readonly ResistanceIgnore[] }[]>();
  for (const contact of effect.contactWeaknesses ?? []) {
    const defense = (defenses.weaknesses ?? []).find(d => d.id === contact.defenseId);
    if (!defense) throw new Error('Unknown contact weakness: ' + contact.defenseId);
    const options = tokens({ source: contact.defenseId, type: contact.damageType, amount: 0, tags: contact.tags }, effect);
    if (!matches(defense, options)) throw new Error('Inapplicable contact weakness: ' + contact.defenseId);
    if (!(defenses.immunities ?? []).some(d => matches(d, options))) {
      const existing = contacts.get(defense.id) ?? [];
      existing.push({ type: contact.damageType, options,ignores:mergeResistanceIgnores(effect.resistanceIgnores,contact.resistanceIgnores) });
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
      bucket.parts.push({ amount, options: contact.options,ignores:contact.ignores });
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
    candidate.bucket.parts.push({ amount, options: part.options,defenseOptions:part.defenseOptions,ignores:part.ignores });
    weaknesses.push({ id: defense.id, type: candidate.bucket.type, amount });
  }
  // Find a maximum-weight one-to-one assignment in polynomial time.
  // Broad defenses can choose a type; no type gets two resistances.
  const groups = Array.from(buckets.values());
  const allResistances=defenses.resistances??[];
  const ignoreTrace=allResistances.flatMap(d=>{
    const matching=groups.flatMap(g=>g.parts.filter(p=>matches(d,p.defenseOptions??p.options)));
    const sources=[...new Set(matching.flatMap(p=>matchingResistanceIgnores(d,p.ignores)))].sort();
    return sources.length?[{id:d.id,sources,full:matching.every(p=>matchingResistanceIgnores(d,p.ignores).length>0)}]:[];
  });
  const ignoredResistances=ignoreTrace.filter(r=>r.full).map(({full,...r})=>r);
  const partiallyIgnoredResistances=ignoreTrace.filter(r=>!r.full).map(({full,...r})=>r);
  const resistances=allResistances.filter(d=>!ignoredResistances.some(i=>i.id===d.id));
  const choices: ResistanceChoice[] = [];
  const reductions = groups.map(bucket => resistances.map(defense => {
    const eligible = bucket.parts.filter(p => matches(defense, p.defenseOptions??p.options)&&!matchingResistanceIgnores(defense,p.ignores).length);
    const eligibleAmount = eligible.reduce((total, p) => total + p.amount, 0);
    const doubleAmount = eligible.filter(p => valueFor(defense, p.defenseOptions??p.options) > defense.value)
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
  const selected: DefenseApplication[] = [];
  const freeRows = groups.map((_, i) => i).filter(i => !reservedTypes.has(groups[i].type));
  const freeCols = resistances.map((_, i) => i).filter(i => !Object.prototype.hasOwnProperty.call(resistanceDestinations, resistances[i].id));
  for (const [type, id] of reservedTypes) {
    const row = groups.findIndex(g => g.type === type);
    const col = resistances.findIndex(r => r.id === id);
    selected.push({ id, type, amount: reductions[row][col] });
  }
  const optimal = maximumResistanceAssignment(freeRows.map(row => freeCols.map(col => reductions[row][col])));
  optimal.forEach(({ row, col }) => {
    const i = freeRows[row], j = freeCols[col];
    selected.push({ id: resistances[j].id, type: groups[i].type, amount: reductions[i][j] });
  });
  selected.sort((a,b) => groups.findIndex(g => g.type === a.type) - groups.findIndex(g => g.type === b.type));
  const byType = groups.map(bucket => ({ type: bucket.type, beforeResistance: bucket.amount,
    final: bucket.amount - (selected.find(r => r.type === bucket.type)?.amount ?? 0) }));
  const incoming = effect.components.reduce((n,p) => n + p.amount,0);
  const immunityPrevented = immunityTrace.reduce((n,p) => n + p.prevented,0);
  const weaknessAdded = weaknesses.reduce((n,p) => n + p.amount,0);
  const resistancePrevented = selected.reduce((n,p) => n + p.amount,0);
  const total = byType.reduce((a,b) => a + b.final,0);
  const resistanceTrace = resistances.map(defense => {
    const candidates = choices.filter(c => c.id === defense.id);
    const applied = selected.find(c => c.id === defense.id);
    return { id: defense.id, candidates, applied: applied ?? null,
      reason: applied ? 'applied' : candidates.length ? 'not-selected' : 'no-matching-positive-damage' };
  });
  return { immunityTrace, weaknesses, weaknessChoices, resistanceChoices: choices, resistances: selected, resistanceTrace,
    byType, total, ...(effect.resistanceIgnores?.length||effect.components.some(p=>p.resistanceIgnores?.length)||effect.contactWeaknesses?.some(p=>p.resistanceIgnores?.length)?{ignoredResistances,partiallyIgnoredResistances}:{}),
    accounting: { incoming, immunityPrevented, weaknessAdded, resistancePrevented, total } };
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


export interface PoolDamageCandidate {
  /** Unique resolution ID, not the spell's compendium identifier. */
  id: string;
  /** The same effect occurrence across targets, not across repeated casts. */
  effectId: string;
  targetId: string;
  poolId: string;
  /** Damage after target-specific mitigation and reactions, before shared HP. */
  amount: number;
}

/** Summoner/eidolon or other explicitly shared pool: group the SAME effect,
 * keep the greater amount once. Separate effects stay separate. D/H own
 * entity linkage, transaction idempotency and HP mutation. Stable input order
 * resolves equal amounts for provenance only. */
export function groupSharedPoolDamage(candidates: readonly PoolDamageCandidate[]) {
  const ids = new Set<string>();
  const pools = new Map<string, Map<string, PoolDamageCandidate[]>>();
  for (const candidate of candidates) {
    if (![candidate.id,candidate.effectId,candidate.targetId,candidate.poolId].every(s => typeof s === 'string' && s.length > 0)
      || ids.has(candidate.id) || !Number.isSafeInteger(candidate.amount) || candidate.amount < 0) throw new Error('Invalid or duplicate pool damage candidate');
    ids.add(candidate.id);
    const effects = pools.get(candidate.poolId) ?? new Map<string, PoolDamageCandidate[]>();
    const group = effects.get(candidate.effectId) ?? [];
    if (group.some(c => c.targetId === candidate.targetId)) throw new Error('Resolve all components for one target before grouping');
    group.push(candidate);
    effects.set(candidate.effectId,group);
    pools.set(candidate.poolId,effects);
  }
  return [...pools.entries()].flatMap(([poolId,effects]) => [...effects.entries()].map(([effectId,group]) => {
    const chosen = group.reduce((best,c) => c.amount > best.amount ? c : best);
    return { poolId, effectId, amount: chosen.amount, chosenId: chosen.id,
      trace: group.map(c => ({ ...c, applied: c.id === chosen.id })) };
  }));
}

/** Split approved damage, without re-running IWR or implicitly copying it.
 * Specific feature defines how much transfers and which defenses apply;
 * do not use for effects that create independent damage instead. */
export function splitDamageTransfer(amount: number, transferred: number) {
  if (![amount,transferred].every(n => Number.isSafeInteger(n) && n >= 0) || transferred > amount) throw new RangeError('Invalid damage transfer');
  return { original: amount, retained: amount - transferred, transferred };
}
