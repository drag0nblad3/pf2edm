import type { EffectDuration } from './durations';

/** Local payload (not a replacement for Agent A's shared transaction contracts).
 * IDs identify individual applications. Sources remain separate even if their
 * effective values overlap; expire/remove them independently. */
export interface ConditionEffect {
  /** A source-owned Grab may explicitly omit inherited Immobilized. */
  nonImmobilizingGrab?: true;
  /** Prone still restricts movement and attacks, but does not itself impose Off-Guard. */
  proneWithoutOffGuard?: true;
  id: string;
  name: string; // canonical lower-case hyphenated condition identifier
  sourceId: string;
  duration: EffectDuration;
  value?: number;
  conditionValueMode?: 'additive';
  againstActorId?: string;
  /** For quickened; undefined means unresolved, null means explicitly unrestricted. */
  extraActions?: readonly string[] | null;
  /** Source-specific floor on automatic frightened decay, when applicable. */
  frightenedFloor?: number;
  /** Original effect DC for condition-specific recovery (e.g. retching). */
  recoveryDC?: number;
  /** Source-owned check contributions; expire with this application. */
  checkModifiers?: readonly EffectCheckModifier[];
  /** A source may permit only these canonical actions; independent grants intersect. */
  allowedActionIds?: readonly string[];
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

export function conditionSources(effects: readonly ConditionEffect[], name: string, againstActorId?: string): ConditionEffect[] {
  return effects.filter(e => e.name === name && (e.againstActorId === undefined || e.againstActorId === againstActorId));
}

/** An explicit increase is a separate contribution, not a snapshot of the
 * current value. Duplicate increases do not stack with one another. */
export function combinedConditionValue(effects:readonly {value?:number;conditionValueMode?:'additive'}[],baseFloor=0):number{
  return Math.max(baseFloor,...effects.filter(e=>e.conditionValueMode!=='additive').map(e=>e.value??1))+
    Math.max(0,...effects.filter(e=>e.conditionValueMode==='additive').map(e=>e.value??1));
}
export function conditionValue(effects: readonly ConditionEffect[], name: string, againstActorId?: string): number {
  const sources=conditionSources(effects,name,againstActorId);
  return name==='clumsy'?combinedConditionValue(sources):Math.max(0,...sources.map(e=>e.value??1));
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
export function effectiveConditions(effects: readonly ConditionEffect[], againstActorId?: string): Set<string> {
  const names = new Set(effects.filter(e => e.againstActorId === undefined || e.againstActorId === againstActorId).map(e => e.name));
  if (names.has('restrained')) { names.delete('grabbed'); names.add('immobilized'); names.add('off-guard'); }
  if (names.has('grabbed')) { if(effects.some(e=>e.name==='grabbed'&&!e.nonImmobilizingGrab&&(e.againstActorId===undefined||e.againstActorId===againstActorId)))names.add('immobilized'); names.add('off-guard'); }
  if (names.has('dying')) names.add('unconscious');
  if (names.has('encumbered')) names.add('clumsy');
  if (names.has('confused')) names.add('off-guard');
  if (names.has('unconscious')) { names.add('blinded'); names.add('off-guard'); }
  if (names.has('paralyzed') || effects.some(e=>e.name==='prone'&&!e.proneWithoutOffGuard&&(e.againstActorId===undefined||e.againstActorId===againstActorId))) names.add('off-guard');
  if (names.has('blinded')) names.delete('dazzled');
  if (names.has('unnoticed')) names.add('undetected');
  return names;
}

export interface ConditionCheck {
  kind: 'check' | 'dc' | 'damage';
  attribute?: 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
  selector?: 'ac' | 'perception' | 'save' | 'reflex' | 'attack' | 'skill' | 'spell-dc';
  /** Which kind of attack or DC this is, for effects that single one out. */
  only?: 'ranged' | 'spell' | 'magical';
  /** Required for contextual sensory/fascinated penalties. */
  hearingBased?: boolean;
  initiative?: boolean;
  visionOnlyPrecise?: boolean;
  unrelatedToFascination?: boolean;
  againstActorId?: string;
  effectTraits?: readonly string[];
}
export interface ConditionModifier { source: string; type: 'status' | 'circumstance' | 'item'; value: number }
export interface EffectCheckModifier {
  kind: ConditionCheck['kind'];
  selector: NonNullable<ConditionCheck['selector']>;
  attribute?: ConditionCheck['attribute'];
  type: ConditionModifier['type'];
  value: number;
  anyEffectTraits?: readonly string[];
  /** Only ranged attack rolls, only spell attack rolls and spell DCs, or only saves against magic. */
  only?: ConditionCheck['only'];
}
export function effectCheckModifiers(effects: readonly Pick<ConditionEffect,'name'|'checkModifiers'|'againstActorId'>[], check: ConditionCheck): ConditionModifier[] {
  return effects.flatMap(effect => {
    if (effect.againstActorId !== undefined && effect.againstActorId !== check.againstActorId) return [];
    return (effect.checkModifiers ?? []).filter(m => m.kind === check.kind && m.selector === check.selector && (m.only === undefined || m.only === check.only) && (m.attribute === undefined || m.attribute === check.attribute) && (m.anyEffectTraits===undefined || m.anyEffectTraits.some(t=>check.effectTraits?.some(v=>v.trim().toLowerCase()===t)))).map(m => ({source:effect.name,type:m.type,value:m.value}));
  });
}

/** Return candidates, not a stacked total. Agent C owns numerical stacking. */
export function conditionModifiers(effects: readonly ConditionEffect[], check: ConditionCheck): ConditionModifier[] {
  const out: ConditionModifier[] = [];
  const names = effectiveConditions(effects, check.againstActorId);
  const add = (source: string, value: number, type: ConditionModifier['type'] = 'status') => {
    if (value > 0) out.push({ source, type, value: -value });
  };
  const v = (name: string) => conditionValue(effects, name, check.againstActorId);
  out.push(...effectCheckModifiers(effects,check));
  if (check.kind !== 'damage') {
    add('frightened', v('frightened')); add('sickened', v('sickened'));
    if (check.attribute === 'dex' || check.selector === 'ac' || check.selector === 'reflex') {
      add('clumsy', combinedConditionValue(conditionSources(effects,'clumsy',check.againstActorId),names.has('encumbered')?1:0));
    }
    if (check.kind==='check' && check.attribute==='cha') add('loathsome-bite',v('loathsome-bite'));
    if (check.attribute === 'con') add('drained', v('drained'));
    if (check.attribute && ['int','wis','cha'].includes(check.attribute)) add('stupefied', v('stupefied'));
    if (names.has('fatigued') && ['ac','save','reflex'].includes(check.selector ?? '')) add('fatigued', 1);
    if (names.has('unconscious') && ['ac','perception','reflex'].includes(check.selector ?? '')) add('unconscious', 4);
    if (names.has('blinded') && check.kind === 'check' && check.selector === 'perception' && check.visionOnlyPrecise) add('blinded', 4);
    if (names.has('off-guard') && check.selector === 'ac') add('off-guard', 2, 'circumstance');
    if (names.has('prone') && check.selector === 'attack') add('prone', 2, 'circumstance');
    if (names.has('calming-urges') && check.selector === 'attack') add('calming-urges', 1);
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
  /** Reaction timing is distinct from the action's mechanical ID. */
  reaction?: boolean;
  willinglyIngests?: boolean;
  relatedToFascination?: boolean;
}
export interface ConditionRestriction { condition: string; reason: string }

/** Definite restrictions only; discretionary GM permissions remain explicit. */
export function conditionRestrictions(effects: readonly ConditionEffect[], action: ConditionAction): ConditionRestriction[] {
  const names = effectiveConditions(effects);
  const out: ConditionRestriction[] = [];
  const block = (condition: string, reason: string) => out.push({ condition, reason });
  const id=action.id.trim().toLowerCase().replace(/^basic:/,'');
  const traits=new Set(action.traits.map(t=>t.trim().toLowerCase()));
  const trait = (name: string) => traits.has(name);
  for(const e of effects)if(e.againstActorId===undefined&&e.allowedActionIds!==undefined&&!e.allowedActionIds.includes(id))block(e.name,'Action not permitted by '+e.sourceId);
  for (const name of ['dead','unconscious','dying','petrified','stunned']) if (names.has(name)) block(name, 'Cannot act');
  if (names.has('paralyzed') && id !== 'recall-knowledge' && !action.mentalOnly) block('paralyzed', 'Only mental actions');
  if (names.has('restrained') && (trait('attack') || trait('manipulate')) && !['escape','force-open-bonds'].includes(id)) block('restrained', 'Attack or manipulate prohibited');
  if (names.has('immobilized') && trait('move') && id !== 'escape') block('immobilized', 'Move actions prohibited');
  if (names.has('prone') && trait('move') && !['crawl','stand'].includes(id)) block('prone', 'Only Crawl and Stand move actions');
  if (names.has('fascinated') && trait('concentrate') && action.relatedToFascination === false) block('fascinated', 'Concentrate unrelated to fascination');
  // Calm: no hostile actions. Reactions in a fight are hostile ones.
  const calm=['calmed','deeply-calmed'].find(n=>names.has(n));
  if (calm && (trait('attack')||action.reaction||id==='reaction')) block(calm,'Cannot use hostile actions');
  const order=[...names].find(n=>n.startsWith('compelled-'));
  if (order && (action.reaction||id==='reaction'||id==='delay')) block(order,'Cannot react or Delay before obeying the command');
  if (names.has('confused') && (action.reaction||id==='reaction')) block('confused','Cannot use reactions');
  if (names.has('sickened') && action.willinglyIngests) block('sickened', 'Cannot willingly ingest');
  return out;
}

export function stupefiedSpellFlatCheckDC(effects: readonly ConditionEffect[]): number | null {
  const v = conditionValue(effects, 'stupefied');
  return v > 0 ? 5 + v : null;
}
