import type { Combatant } from '../../../types/pf2e';
import { isDniFeat } from '../../compendium/contentDni';
import { combatReactionEligible, spendCombatReaction } from './combatReactionDebit';
import { creatureDistanceFt } from '../combat/gridGeometry';

export interface DefensiveReactionSpec {
  id: string;
  name: string;
  level: number;
  classes: readonly string[];
  traits: readonly string[];
}

export const L4_DEFENSIVE_REACTION_SPECS = {
  farabellusFlip: { id: 'feats:PH5b61x3iJSKP3Xi', name: 'Farabellus Flip', level: 4, classes: ['barbarian', 'fighter', 'ranger'], traits: ['barbarian', 'fighter', 'ranger'] },
  hitTheDirt: { id: 'feats:6LFBPpPPJjDq07fg', name: 'Hit the Dirt!', level: 1, classes: ['gunslinger'], traits: ['gunslinger'] },
  deflectingWave: { id: 'feats:ie64VAbWnOGg9uad', name: 'Deflecting Wave', level: 1, classes: ['kineticist'], traits: ['impulse', 'kineticist', 'water'] },
  voidSiphon: { id: 'feats:Uiabur0YPdwoZmVH', name: 'Void Siphon (Necromancer)', level: 4, classes: ['necromancer'], traits: ['necromancer'] },
  inspiringResilience: { id: 'feats:AbsqV1P8OAhChcRl', name: 'Inspiring Resilience', level: 4, classes: ['bard', 'champion'], traits: ['bard', 'champion', 'emotion', 'mental'] },
  emergencyTarge: { id: 'feats:uY03kVQBA81gbTj9', name: 'Emergency Targe', level: 4, classes: ['magus'], traits: ['magus'] },
  reactiveDismissal: { id: 'feats:3EtlXNK4vc44R3Gm', name: 'Reactive Dismissal', level: 4, classes: ['summoner'], traits: ['summoner'] },
} as const satisfies Record<string, DefensiveReactionSpec>;

export type L4DefensiveReactionKey = keyof typeof L4_DEFENSIVE_REACTION_SPECS;

function ownsReaction(actor: Combatant, key: L4DefensiveReactionKey): boolean {
  const spec = L4_DEFENSIVE_REACTION_SPECS[key];
  if (actor.side !== 'pc' || actor.masterCombatantId || isDniFeat(spec.name, spec.id)) return false;
  if (!(spec.classes as readonly string[]).includes(actor.className?.trim().toLowerCase() ?? '')) return false;
  if (typeof actor.level !== 'number' || !Number.isSafeInteger(actor.level) || actor.level < spec.level) return false;
  return !!actor.feats?.some(
    (f) =>
      f.category === 'Class' &&
      f.level >= spec.level &&
      f.level <= actor.level &&
      f.name.trim().toLowerCase() === spec.name.toLowerCase() &&
      (!f.publishedFeatSourceId || f.publishedFeatSourceId === spec.id),
  );
}

function canReact(actor: Combatant, key: L4DefensiveReactionKey): boolean {
  const spec = L4_DEFENSIVE_REACTION_SPECS[key];
  return ownsReaction(actor, key) && combatReactionEligible(actor, { id: spec.id, traits: [...spec.traits], reaction: true });
}

function spend(actor: Combatant, key: L4DefensiveReactionKey): Combatant {
  const spec = L4_DEFENSIVE_REACTION_SPECS[key];
  return spendCombatReaction(actor, { id: spec.id, traits: [...spec.traits], reaction: true });
}

/** Farabellus Flip: melee Strike trigger -> spend reaction for +2 circumstance AC. */
export function useFarabellusFlip(actor: Combatant, isMeleeStrike: boolean): { actor: Combatant; acBonus: number } | undefined {
  if (!isMeleeStrike || !canReact(actor, 'farabellusFlip')) return undefined;
  return { actor: spend(actor, 'farabellusFlip'), acBonus: 2 };
}

/** Hit the Dirt!: ranged Strike trigger -> spend reaction for +2 circumstance AC. */
export function useHitTheDirt(actor: Combatant, isRangedStrike: boolean): { actor: Combatant; acBonus: number } | undefined {
  if (!isRangedStrike || !canReact(actor, 'hitTheDirt')) return undefined;
  return { actor: spend(actor, 'hitTheDirt'), acBonus: 2 };
}

/** Deflecting Wave: bludgeoning/slashing (level) or acid/fire (2 * level) resistance on reaction. */
export function useDeflectingWave(actor: Combatant, damageType: string): { actor: Combatant; resistance: number } | undefined {
  const t = damageType.trim().toLowerCase();
  const resistance = t === 'bludgeoning' || t === 'slashing' ? actor.level : t === 'acid' || t === 'fire' ? actor.level * 2 : 0;
  if (!resistance || !canReact(actor, 'deflectingWave')) return undefined;
  return { actor: spend(actor, 'deflectingWave'), resistance };
}

/** Void Siphon (Necromancer): living owner spends reaction against void damage. */
export function useVoidSiphon(actor: Combatant, damageType: string): { actor: Combatant; resistance: number } | undefined {
  const t = damageType.trim().toLowerCase();
  if (t !== 'void' && t !== 'negative') return undefined;
  if ((actor.traits ?? []).some((tr) => tr.trim().toLowerCase() === 'undead')) return undefined;
  if (!canReact(actor, 'voidSiphon')) return undefined;
  return { actor: spend(actor, 'voidSiphon'), resistance: Math.max(2, Math.floor(actor.level / 2)) };
}

/** Inspiring Resilience: emotion/fear/mental save targeting owner + at least one ally within 30 ft. */
export function useInspiringResilience(
  state: readonly Combatant[],
  ownerId: string,
  effectTraits: readonly string[],
  targetIds: readonly string[],
  fromUndead: boolean,
): { state: Combatant[]; allyIds: string[]; circumstanceBonus: number } | undefined {
  const owner = state.find((c) => c.id === ownerId);
  if (!owner || !targetIds.includes(ownerId) || !canReact(owner, 'inspiringResilience')) return undefined;
  const hasTriggerTrait = effectTraits.some((t) => ['emotion', 'fear', 'mental'].includes(t.trim().toLowerCase()));
  if (!hasTriggerTrait) return undefined;
  const allyIds = state
    .filter((c) => c.id !== ownerId && !c.defeated && c.side === owner.side && targetIds.includes(c.id) && creatureDistanceFt(owner, c) <= 30)
    .map((c) => c.id);
  if (!allyIds.length) return undefined;
  const paid = spend(owner, 'inspiringResilience');
  return {
    state: state.map((c) => (c.id === ownerId ? paid : c)),
    allyIds,
    circumstanceBonus: fromUndead ? 2 : 1,
  };
}

/** Emergency Targe (Sparkling Targe): spends reaction to raise shield against triggering hit/failed save. */
export function useEmergencyTarge(actor: Combatant, triggered: boolean): { actor: Combatant; raised: true } | undefined {
  if (!triggered || actor.playerSubclass !== 'Sparkling Targe' || !canReact(actor, 'emergencyTarge')) return undefined;
  return { actor: spend(actor, 'emergencyTarge'), raised: true };
}

export const L4_DEFENSIVE_REACTION_PAYMENT = 'strike.l4-defensive-reaction';

export const L4_DEFENSIVE_REACTION_ACTIONS = {
  farabellusFlip: 'reaction:farabellus-flip',
  hitTheDirt: 'reaction:hit-the-dirt',
  deflectingWave: 'reaction:deflecting-wave',
  voidSiphon: 'reaction:void-siphon',
  emergencyTarge: 'reaction:emergency-targe',
  reactiveDismissal: 'feats:3EtlXNK4vc44R3Gm',
} as const;

export type L4StrikeReactionKey = keyof typeof L4_DEFENSIVE_REACTION_ACTIONS;

/** Highest applicable resistance from a packet list for Deflecting Wave or Void Siphon. */
export function l4DamageReactionResistance(
  actor: Combatant,
  key: 'deflectingWave' | 'voidSiphon',
  packets: readonly { type: string; amount: number }[],
): number {
  let best = 0;
  for (const p of packets) {
    if (p.amount <= 0) continue;
    const res = key === 'deflectingWave' ? useDeflectingWave(actor, p.type)?.resistance : useVoidSiphon(actor, p.type)?.resistance;
    if (res && res > best) best = res;
  }
  return best;
}

export function l4DefensiveReactionPayment(
  id: string,
  reactorId: string,
  key: L4StrikeReactionKey,
  eventId: string,
  value?: number,
) {
  const spec = L4_DEFENSIVE_REACTION_SPECS[key];
  return {
    id,
    type: L4_DEFENSIVE_REACTION_PAYMENT,
    entityId: reactorId,
    source: { id: spec.id, kind: 'feat' as const, name: spec.name },
    data: { key, eventId, ...(value !== undefined ? { value } : {}) },
  };
}

export function applyL4DefensiveReactionPayment(
  state: readonly Combatant[],
  change: { type: string; entityId: string; data: Record<string, unknown> },
): Combatant[] {
  const key = change.data.key as L4StrikeReactionKey;
  if (change.type !== L4_DEFENSIVE_REACTION_PAYMENT || !(key in L4_DEFENSIVE_REACTION_ACTIONS)) {
    throw Error('Invalid L4 defensive reaction receipt');
  }
  const actor = state.find((c) => c.id === change.entityId);
  if (!actor || !canReact(actor, key)) {
    throw Error('L4 defensive reaction unavailable');
  }
  const paid = spend(actor, key);
  return state.map((c) => (c.id === paid.id ? paid : c));
}
