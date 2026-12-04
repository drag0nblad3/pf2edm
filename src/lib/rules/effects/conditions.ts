import type { ConditionInstance } from '../../../types/pf2e';
import type { EffectDuration } from './durations';

/** Local payload (not a replacement for Agent A's shared transaction contracts).
 * IDs identify individual applications. Sources remain separate even if their
 * effective values overlap; expire/remove them independently. */
/** Canonical condition names used by persisted actors and screen controls. */
export const CONDITION_NAMES = [
  "Off-Guard",
  "Frightened",
  "Prone",
  "Grabbed",
  "Restrained",
  "Sickened",
  "Slowed",
  "Quickened",
  "Stunned",
  "Clumsy",
  "Enfeebled",
  "Dazzled",
  "Concealed",
  "Hidden",
  "Blessed",
  "Courageous",
  "Sure Strike",
  "Panache",
  "Raging",
  "Flying",
  "Hunted Prey",
  "Exploited Vulnerability",
  "Dying",
  "Wounded",
  "Persistent Damage",
  "Shield Raised",
  "Taking Cover",
  "Immobilized",
  "Boosted",
  "Disarmed",
  "Aided",
  "Blinded",
  "Confused",
  "Controlled",
  "Deafened",
  "Doomed",
  "Drained",
  "Fascinated",
  "Fatigued",
  "Fleeing",
  "Paralyzed",
  "Petrified",
  "Stupefied",
  "Unconscious",
  "Undetected",
  "Unnoticed",
  "Encumbered",
  "Climbing",
  "Lay on Hands AC",
  "Lay on Hands Penalty",
  "Soothe",
  "Frostbite Weakness",
  "Chilling Spray",
  "Bless Aura",
  "Sure Strike Immunity",
  "Guidance",
  "Guidance Immunity",
  "Guidance Armed",
  "Runic Weapon",
  "Magic Shield",
  "Shield Spell Immunity",
  "Bane Aura",
  "Baned",
  "Reinforced"
] as const;
export type ConditionName = typeof CONDITION_NAMES[number];
export const conditionKey = (name:string) => name.trim().toLowerCase().replace(/\s+/g,'-');
/** Conditions supported by the basic adjudication control. Complex payloads require specific actions. */
export const ADJUDICATION_CONDITIONS:readonly ConditionName[] = ['Off-Guard','Prone','Frightened','Slowed','Dazzled','Concealed','Clumsy','Enfeebled','Sickened','Stupefied','Blinded','Deafened','Fatigued','Fleeing','Confused','Immobilized','Paralyzed','Petrified','Stunned','Unconscious'];

export interface ConditionEffect {
  id: string;
  name: string; // canonical lower-case hyphenated condition identifier
  sourceId: string;
  duration: EffectDuration;
  value?: number;
  againstActorId?: string;
  /** For quickened; undefined means unresolved, null means explicitly unrestricted. */
  extraActions?: readonly string[] | null;
  /** Source-specific floor on automatic frightened decay, when applicable. */
  frightenedFloor?: number;
  /** Original effect DC for condition-specific recovery (e.g. retching). */
  recoveryDC?: number;
  damage?: { type: string; formula: string; min: number; max: number };
}

const valued = new Set(['clumsy','doomed','drained','dying','enfeebled','frightened','sickened','slowed','stupefied','wounded']);
export function addCondition(effects: readonly ConditionEffect[], incoming: ConditionEffect): ConditionEffect[] {
  if (effects.some(e => e.id === incoming.id)) throw new Error('Condition application ID already exists: ' + incoming.id);
  if (incoming.value !== undefined && (!Number.isSafeInteger(incoming.value) || incoming.value < 0)) throw new Error('Invalid condition value');
  if (incoming.recoveryDC !== undefined && (!Number.isSafeInteger(incoming.recoveryDC) || incoming.recoveryDC < 0)) throw new Error('Invalid recovery DC');
  if (valued.has(incoming.name) && incoming.value === undefined) throw new Error('Missing condition value: ' + incoming.name);
  return incoming.value === 0 ? [...effects] : [...effects, incoming];
}

export type ConditionView = ConditionEffect | ConditionInstance;
const observer = (e:ConditionView) => 'duration' in e ? e.againstActorId : e.vsId;
export function conditionSources<T extends ConditionView>(effects: readonly T[], name: string, againstActorId?: string): T[] {
  return effects.filter(e => conditionKey(e.name) === conditionKey(name) && (observer(e) === undefined || observer(e) === againstActorId));
}

export function conditionValue(effects: readonly ConditionView[], name: string, againstActorId?: string): number {
  return Math.max(0, ...conditionSources(effects, name, againstActorId).map(e => e.value ?? 1));
}

/** Remove a named condition completely, or only a particular source on expiry. */
export function removeCondition(effects: readonly ConditionEffect[], name: string): ConditionEffect[] {
  return effects.filter(e => e.name !== name);
}
export function removeConditionSource(effects: readonly ConditionEffect[], id: string): ConditionEffect[] {
  return effects.filter(e => e.id !== id);
}

/** Reductions apply to ALL redundant valued applications; zero ends a source. */
export function reduceCondition(effects: readonly ConditionEffect[], name: string, amount: number): ConditionEffect[] {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('Invalid reduction');
  return effects.flatMap(e => {
    if (e.name !== name || e.value === undefined) return [e];
    const value = Math.max(0, e.value - amount);
    return value === 0 ? [] : [{ ...e, value }];
  });
}

export function decayFrightened(effects: readonly ConditionEffect[]): ConditionEffect[] {
  return effects.flatMap(e => {
    if (e.name !== 'frightened' || e.value === undefined) return [e];
    const value = Math.max(Math.min(e.value, e.frightenedFloor ?? 0), e.value - 1);
    return value <= 0 ? [] : [{ ...e, value }];
  });
}

/** Conditions inherited without storing duplicate condition instances. */
export function effectiveConditions(effects: readonly ConditionView[], againstActorId?: string): Set<string> {
  const names = new Set(effects.filter(e => observer(e) === undefined || observer(e) === againstActorId).map(e => conditionKey(e.name)));
  if (names.has('restrained')) { names.delete('grabbed'); names.add('immobilized'); names.add('off-guard'); }
  if (names.has('grabbed')) { names.add('immobilized'); names.add('off-guard'); }
  if (names.has('dying')) names.add('unconscious');
  if (names.has('encumbered')) names.add('clumsy');
  if (names.has('confused')) names.add('off-guard');
  if (names.has('unconscious')) { names.add('blinded'); names.add('off-guard'); }
  if (names.has('prone') || names.has('paralyzed')) names.add('off-guard');
  if (names.has('blinded')) names.delete('dazzled');
  if (names.has('unnoticed')) names.add('undetected');
  return names;
}

export interface ConditionCheck {
  kind: 'check' | 'dc' | 'damage';
  attribute?: 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
  selector?: 'ac' | 'perception' | 'save' | 'reflex' | 'attack' | 'skill';
  /** Required for contextual sensory/fascinated penalties. */
  hearingBased?: boolean;
  initiative?: boolean;
  visionOnlyPrecise?: boolean;
  unrelatedToFascination?: boolean;
  againstActorId?: string;
}
export interface ConditionModifier { source: string; type: 'status' | 'circumstance'; value: number }

/** Return candidates, not a stacked total. Agent C owns numerical stacking. */
export function conditionModifiers(effects: readonly ConditionView[], check: ConditionCheck): ConditionModifier[] {
  const out: ConditionModifier[] = [];
  const names = effectiveConditions(effects, check.againstActorId);
  const add = (source: string, value: number, type: ConditionModifier['type'] = 'status') => {
    if (value > 0) out.push({ source, type, value: -value });
  };
  const v = (name: string) => conditionValue(effects, name, check.againstActorId);
  if (check.kind !== 'damage') {
    add('frightened', v('frightened')); add('sickened', v('sickened'));
    if (check.attribute === 'dex' || check.selector === 'ac' || check.selector === 'reflex') {
      add('clumsy', Math.max(v('clumsy'), names.has('encumbered') ? 1 : 0));
    }
    if (check.attribute === 'con') add('drained', v('drained'));
    if (check.attribute && ['int','wis','cha'].includes(check.attribute)) add('stupefied', v('stupefied'));
    if (names.has('fatigued') && ['ac','save','reflex'].includes(check.selector ?? '')) add('fatigued', 1);
    if (names.has('unconscious') && ['ac','perception','reflex'].includes(check.selector ?? '')) add('unconscious', 4);
    if (names.has('blinded') && check.kind === 'check' && check.selector === 'perception' && check.visionOnlyPrecise) add('blinded', 4);
    if (names.has('off-guard') && check.selector === 'ac') add('off-guard', 2, 'circumstance');
    if (names.has('prone') && check.selector === 'attack') add('prone', 2, 'circumstance');
    if (names.has('deafened') && check.kind === 'check' && check.selector === 'perception' && (check.hearingBased || check.initiative)) add('deafened', 2);
    if (names.has('fascinated') && check.kind === 'check' && ['perception','skill'].includes(check.selector ?? '')) add('fascinated', 2);
  }
  if (check.attribute === 'str') add('enfeebled', v('enfeebled'));
  return out;
}

export interface ConditionAction {
  id: string;
  traits: readonly string[];
  mentalOnly?: boolean;
  willinglyIngests?: boolean;
  relatedToFascination?: boolean;
}
export interface ConditionRestriction { condition: string; reason: string }

/** Definite restrictions only; discretionary GM permissions remain explicit. */
export function conditionRestrictions(effects: readonly ConditionView[], action: ConditionAction): ConditionRestriction[] {
  const names = effectiveConditions(effects);
  const out: ConditionRestriction[] = [];
  const block = (condition: string, reason: string) => out.push({ condition, reason });
  const trait = (name: string) => action.traits.includes(name);
  for (const name of ['unconscious','dying','petrified','stunned']) if (names.has(name)) block(name, 'Cannot act');
  if (names.has('paralyzed') && action.id !== 'recall-knowledge' && !action.mentalOnly) block('paralyzed', 'Only mental actions');
  if (names.has('restrained') && (trait('attack') || trait('manipulate')) && !['escape','force-open-bonds'].includes(action.id)) block('restrained', 'Attack or manipulate prohibited');
  if (names.has('immobilized') && trait('move') && action.id !== 'escape') block('immobilized', 'Move actions prohibited');
  if (names.has('prone') && trait('move') && !['crawl','stand'].includes(action.id)) block('prone', 'Only Crawl and Stand move actions');
  if (names.has('fascinated') && trait('concentrate') && action.relatedToFascination === false) block('fascinated', 'Concentrate unrelated to fascination');
  if (names.has('sickened') && action.willinglyIngests) block('sickened', 'Cannot willingly ingest');
  return out;
}

export function stupefiedSpellFlatCheckDC(effects: readonly ConditionView[]): number | null {
  const v = conditionValue(effects, 'stupefied');
  return v > 0 ? 5 + v : null;
}
