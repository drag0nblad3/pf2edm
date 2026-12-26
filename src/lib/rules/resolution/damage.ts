import {mergeResistanceIgnores} from './damageResistance';
export {maximumResistanceAssignment} from './damageResistance';
export { rollWeaponDamage, resolveWeaponDice, type WeaponDamageInput, type WeaponDiceOverride } from './weaponDamage';

export function scaleDamage(amount: number, multiplier: 0 | 0.5 | 1 | 1.5 | 2): number {
  if (!Number.isSafeInteger(amount) || amount < 0 || ![0, 0.5, 1, 1.5, 2].includes(multiplier)) throw new RangeError('Invalid damage scaling');
  if (amount === 0 || multiplier === 0) return 0;
  // Player Core: halving one point of damage still deals one point.
  return Math.max(1, Math.floor(amount * multiplier));
}
type SaveDefense = {damageAvoidance?: 'fortitude'|'reflex'|'will'};
export function avoidsSaveDamage(target:SaveDefense|undefined,save:string|undefined,degree:string){
  return degree==='success' && !!save && target?.damageAvoidance===save;
}
export function basicSaveMultiplier(degree: 'criticalFailure' | 'failure' | 'success' | 'criticalSuccess',target?:SaveDefense,save?:string): 0 | 0.5 | 1 | 2 {
  if(avoidsSaveDamage(target,save,degree))return 0;
  return degree === 'criticalFailure' ? 2 : degree === 'failure' ? 1 : degree === 'success' ? 0.5 : 0;
}

/** Component-scoped alternative selectors; the original type still owns weaknesses and final damage. */
export interface ComponentDefenseAlternative {types:readonly ('piercing'|'bludgeoning')[]; includesImmunity?:true}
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
  defenseAlternative?:ComponentDefenseAlternative;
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
import {mitigateDamage as resolveDamageMitigation} from './damageMitigation';
export {mitigateAlternativePhysicalDefense,mitigateSourceDamage,type DefenseApplication,type ResistanceChoice} from './damageMitigation';
/** Stable public primitive gateway; implementation lives in the IWR module. */
export function mitigateDamage(...args:Parameters<typeof resolveDamageMitigation>){
 return resolveDamageMitigation(...args);
}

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
export function scaleDamageRoll(components: readonly DamageComponent[], multiplier: 0 | 0.5 | 1 | 1.5 | 2,
  policy: 'whole-roll' | 'per-type', remainderPriority: readonly number[] = []) {
  if (!['whole-roll', 'per-type'].includes(policy)) throw new Error('Explicit rounding policy required');
  if (![0, 0.5, 1, 1.5, 2].includes(multiplier)) throw new RangeError('Invalid multiplier');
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

import {resolveObjectDamage} from './objectDurability';

export interface ShieldBlockInput {
  /** Post-IWR damage which the approved reaction is allowed to affect. */
  blockableDamage: number;
  /** Other damage that the reaction does not affect (policy supplied by E/H). */
  otherDamage?: number;
  hardness: number;
  /** Omit for a spell shield or another non-HP barrier. */
  shield?: { hp: number; brokenThreshold: number; temporaryPatch?: true };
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
  if (input.shield && (input.shield.hp===0||input.shield.hp <= input.shield.brokenThreshold&&!input.shield.temporaryPatch)) throw new Error('Shield is already broken or destroyed');
  const prevented = Math.min(input.blockableDamage, input.hardness + extra);
  const remaining = input.blockableDamage - prevented;
  const shieldDamage = input.shield ? input.shieldDamageOverride ?? remaining : 0;
  const settled=input.shield?resolveObjectDamage({hp:input.shield.hp,maxHp:Math.max(input.shield.hp,input.shield.brokenThreshold),hardness:input.hardness,brokenThreshold:input.shield.brokenThreshold},input.blockableDamage,{postHardnessDamage:shieldDamage}):undefined;
  const shieldHP=settled?.object.hp??null;
  return { prevented, creatureDamage: otherDamage + remaining, shieldDamage, shieldHP,
    shieldHPLost: settled?.hpLost??0,
    broken: (settled?.broken??false)&&!(input.shield?.temporaryPatch&&settled?.hpLost===0),
    destroyed: settled?.destroyed??false };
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


/** Source-authorized immunity-to-resistance conversion for a homogeneous
 * direct damage event. Keep weaknesses, ignore prior resistances, convert
 * only damage-type immunity (not unrelated effect or precision immunity). */
export function replaceHomogeneousResistance(defenses:DamageDefenses,components:readonly DamageComponent[],override?:{type:string;immunityValue:number}):DamageDefenses{
 if(!override)return defenses;
 if(!Number.isSafeInteger(override.immunityValue)||override.immunityValue<0||components.some(c=>c.type!==override.type||c.category))throw Error('Invalid homogeneous resistance replacement');
 const applicable=new Set([override.type,'all-damage',...(['bludgeoning','piercing','slashing','bleed'].includes(override.type)?['physical']:[])]);
 const converted=(defenses.immunities??[]).filter(d=>d.require.length===1&&applicable.has(d.require[0])&&!d.except?.length);
 return {...defenses,immunities:(defenses.immunities??[]).filter(d=>!converted.includes(d)),
  resistances:converted.map(d=>({...d,value:override.immunityValue}))};
}
