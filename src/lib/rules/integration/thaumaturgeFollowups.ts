import type { Combatant, DegreeOfSuccess } from '../../../types/pf2e';
import { ownsReviewedClassFeat } from '../imports/reviewedClassFeatOwnership';
import { exclusiveScopedEffect, replaceExclusiveScopedEffect, removeScopedSource } from '../effects/sourceScopedEffects';
import { creatureDistanceFt } from '../combat/gridGeometry';
import { hasCondition, removeCondition } from '../combat/conditionState';
import { settleCombatConditionGrants } from './combatConditionGrants';
import { planCombatActionDebit, applyCombatActionDebit } from './combatActionDebit';
import { resolveRolledEffectSave } from '../combat/statistics';
import { evaluateCheckDegree, resolveFlatCheck, dieRollerFromRandom } from '../resolution/checks';
import type { RandomSource } from '../core/contracts';
import { isThaumaturge, implementHeld, exploitCreatureKey } from './thaumaturge';

export const THAUMATURGE_FEAT_IDS = {
  ammunitionThaumaturgy: 'feats:tn1PajS2DrHeBlGg',
  divineDisharmony: 'feats:fUR72e3t7p2IcqqG',
  rootToLife: 'feats:oQVp2UhXVBcELma5',
  scrollThaumaturgy: 'feats:sf73K6f8xlfhHS1n',
  callImplement: 'feats:bPMYOiiqhrb098s6',
  esotericWarden: 'feats:P6cTyDMTXcC8HBDr',
  turnAwayMisfortune: 'feats:17jjQPpnBkHRkzPE',
  breachedDefenses: 'feats:5EzJVhiHQvr3v72n',
  instructiveStrike: 'feats:6TlBZSPr18Y8WiNk',
  thaumaturgicRitualist: 'feats:yMj9WfPctWQC7be2',
  sympatheticVulnerabilities: 'feats:d00Ip4YHVmk2tecD',
  cursedEffigy: 'feats:kPjBGlHMvBqFXNq2',
} as const;

const ESOTERIC_WARDEN_AC = THAUMATURGE_FEAT_IDS.esotericWarden + ':ac';
const ESOTERIC_WARDEN_SAVE = THAUMATURGE_FEAT_IDS.esotericWarden + ':save';
const ESOTERIC_WARDEN_USED = THAUMATURGE_FEAT_IDS.esotericWarden + ':used:';
const CALL_IMPLEMENT_BLOCKED = THAUMATURGE_FEAT_IDS.callImplement + ':blocked:';

function ownsThaum(actor: Combatant, source: string, name: string, level: number): boolean {
  return ownsReviewedClassFeat(actor, { source, name, className: 'thaumaturge', level }, true);
}

// --- Divine Disharmony (L1, 1 action) ---
const DEVOUT_TRAITS = new Set(['celestial', 'fiend', 'monitor', 'angel', 'archon', 'azata', 'demon', 'devil', 'daemon', 'psychopomp', 'divine']);
export function isDevotedToDeity(target: Combatant): boolean {
  if (target.className?.trim().toLowerCase() === 'cleric' || target.className?.trim().toLowerCase() === 'champion') return true;
  return (target.traits ?? []).some((t) => DEVOUT_TRAITS.has(t.trim().toLowerCase()));
}

// --- Esoteric Warden (L2, passive) ---
export function grantEsotericWarden(
  actor: Combatant,
  target: Combatant,
  degree: DegreeOfSuccess,
): Combatant {
  const bonus = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
  let effects = removeScopedSource(removeScopedSource(actor.sourceScopedEffects ?? [], actor.id, ESOTERIC_WARDEN_AC), actor.id, ESOTERIC_WARDEN_SAVE);
  if (!bonus || !ownsThaum(actor, THAUMATURGE_FEAT_IDS.esotericWarden, 'Esoteric Warden', 2)) {
    return { ...actor, sourceScopedEffects: effects };
  }
  const key = exploitCreatureKey(target) ?? target.id;
  const usedSource = ESOTERIC_WARDEN_USED + key;
  if (exclusiveScopedEffect(effects, actor.id, usedSource)) return { ...actor, sourceScopedEffects: effects };
  effects = replaceExclusiveScopedEffect(effects, actor.id, usedSource, {
    targetId: target.id,
    option: 'used',
    duration: { kind: 'daily-preparations', actorId: actor.id },
  });
  effects = replaceExclusiveScopedEffect(effects, actor.id, ESOTERIC_WARDEN_AC, {
    targetId: target.id,
    option: String(bonus),
    duration: { kind: 'daily-preparations', actorId: actor.id },
  });
  effects = replaceExclusiveScopedEffect(effects, actor.id, ESOTERIC_WARDEN_SAVE, {
    targetId: target.id,
    option: String(bonus),
    duration: { kind: 'daily-preparations', actorId: actor.id },
  });
  return { ...actor, sourceScopedEffects: effects };
}

