import type { Combatant } from '../../../types/pf2e';
import { ownsReviewedClassFeat } from '../imports/reviewedClassFeatOwnership';
import { exclusiveScopedEffect } from '../effects/sourceScopedEffects';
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
    if (!exclusiveScopedEffect(guardian.sourceScopedEffects ?? [], guardian.id, COVERING_STANCE_SOURCE)) continue;
    const mark = exclusiveScopedEffect(guardian.sourceScopedEffects ?? [], guardian.id, COVERED_ALLY_SOURCE);
    if (mark?.targetId === ally.id && creatureDistanceFt(guardian, ally) <= 5) return 1;
  }
  return 0;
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

export function breachedDefenseForTargetLeaf(actor: Combatant, targetId: string): string | undefined {
  if (!ownsReviewedClassFeat(actor, { source: BREACHED_DEFENSE_SOURCE, name: 'Breached Defenses', className: 'thaumaturge', level: 4 }, true)) return undefined;
  const mark = exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, BREACHED_DEFENSE_SOURCE);
  return mark?.targetId === targetId ? mark.option : undefined;
}
