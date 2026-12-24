import type { Combatant } from '../../../types/pf2e';
import { ownsReviewedClassFeat } from '../imports/reviewedClassFeatOwnership';
import { exclusiveScopedEffect, removeScopedSource } from '../effects/sourceScopedEffects';
import { creatureDistanceFt } from '../combat/gridGeometry';

/** Leaf-only read helpers for AC, save, and resistance-bypass projections so
 * armorClass.ts, statistics.ts, and combatDamageMitigation.ts never import
 * action/debit modules (avoiding ESM circular-initialization cycles). */
const COVERING_STANCE_SOURCE = 'feats:sMKUJQ29CYYoB7b0';
const COVERED_ALLY_SOURCE = COVERING_STANCE_SOURCE + ':ally';
const SPELL_PARRY_SOURCE = 'feats:X9AkydrMdFwg7qIn';
const ESOTERIC_WARDEN_SOURCE = 'feats:P6cTyDMTXcC8HBDr';
const BREACHED_DEFENSE_SOURCE = 'feats:5EzJVhiHQvr3v72n';

export function coveringStanceAcBonusLeaf(state: readonly Combatant[], ally: Combatant): number {
  for (const guardian of state) {
    if (guardian.defeated || guardian.side !== ally.side) continue;
    if (guardian.stanceState?.active?.id !== COVERING_STANCE_SOURCE) continue;
    const mark = exclusiveScopedEffect(guardian.sourceScopedEffects ?? [], guardian.id, COVERED_ALLY_SOURCE);
    if (mark?.targetId === ally.id && creatureDistanceFt(guardian, ally) <= 5) return 1;
  }
  return 0;
}

/** "That ally loses this benefit if they move to a space that is no longer adjacent to you." */
export function dropLapsedCover(state: Combatant[], movedId: string): Combatant[] {
  const ally = state.find((c) => c.id === movedId);
  return !ally ? state : state.map((c) => (c.sourceScopedEffects?.some((e) => e.ownerId === c.id && e.sourceId === COVERED_ALLY_SOURCE && e.targetId === movedId) && creatureDistanceFt(c, ally) > 5
    ? { ...c, sourceScopedEffects: removeScopedSource(c.sourceScopedEffects, c.id, COVERED_ALLY_SOURCE) }
    : c));
}

export function spellParryBonusLeaf(actor: Combatant): number {
  if (!ownsReviewedClassFeat(actor, { source: SPELL_PARRY_SOURCE, name: 'Spell Parry', className: 'magus', level: 2 }, true) || (actor.freeHands ?? 0) < 1) return 0;
  return exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, SPELL_PARRY_SOURCE) ? 1 : 0;
}

export function esotericWardenBonusLeaf(actor: Combatant, attackerId: string | undefined, kind: 'ac' | 'save'): number {
  if (!attackerId) return 0;
  const mark = exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, ESOTERIC_WARDEN_SOURCE + ':' + kind);
  if (!mark || mark.targetId !== attackerId) return 0;
  const bonus = Number(mark.option);
  return bonus === 1 || bonus === 2 ? bonus : 0;
}

/** The bonus covers the creature's next attack and the next save against it, each once. */
export function spendEsotericWarden(actor: Combatant, againstId: string, kind: 'ac' | 'save'): Combatant {
  return esotericWardenBonusLeaf(actor, againstId, kind)
    ? { ...actor, sourceScopedEffects: removeScopedSource(actor.sourceScopedEffects ?? [], actor.id, ESOTERIC_WARDEN_SOURCE + ':' + kind) }
    : actor;
}

export function breachedDefenseForTargetLeaf(actor: Combatant, targetId: string): string | undefined {
  if (!ownsReviewedClassFeat(actor, { source: BREACHED_DEFENSE_SOURCE, name: 'Breached Defenses', className: 'thaumaturge', level: 4 }, true)) return undefined;
  const mark = exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, BREACHED_DEFENSE_SOURCE);
  return mark?.targetId === targetId ? mark.option : undefined;
}

const DEFEND_SUMMONER_SOURCE = 'feats:xlparPCGhkgjdhx2';

/** +2 circumstance AC for a Summoner while within reach of their Defend Summoner eidolon. */
export function defendSummonerAcBonusLeaf(state: readonly Combatant[], summoner: Combatant): number {
  if (!ownsReviewedClassFeat(summoner, { source: DEFEND_SUMMONER_SOURCE, name: 'Defend Summoner', className: 'summoner', level: 4 }, true)) return 0;
  for (const eidolon of state) {
    if (eidolon.defeated || eidolon.side !== summoner.side || eidolon.masterCombatantId !== summoner.id) continue;
    const mark = exclusiveScopedEffect(eidolon.sourceScopedEffects ?? [], eidolon.id, DEFEND_SUMMONER_SOURCE);
    if (mark?.targetId !== summoner.id) continue;
    const reachFt = Math.max(5, ...(eidolon.weapons ?? []).filter((w) => !w.isRanged).map((w) => w.reachFt ?? 5));
    if (creatureDistanceFt(eidolon, summoner) <= reachFt) return 2;
  }
  return 0;
}
