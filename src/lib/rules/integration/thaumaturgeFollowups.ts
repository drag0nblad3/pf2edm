import type { Combatant, DegreeOfSuccess, RecallQuestionKey } from '../../../types/pf2e';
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
import { buildTrueAnswer } from '../combat/recallAnswers';
import { updateCombatantsWithEnemyIntel } from '../combat/enemyDeduction';
import { RECALL_QUESTIONS } from '../combat/recallKnowledge';

export const THAUMATURGE_FEAT_IDS = {
  ammunitionThaumaturgy: 'feats:tn1PajS2DrHeBlGg',
  divineDisharmony: 'feats:fUR72e3t7p2IcqqG',
  rootToLife: 'feats:oQVp2UhXVBcELma5',
  scrollThaumaturgy: 'feats:sf73K6f8xlfhHS1n',
  callImplement: 'feats:bPMYOiiqhrb098s6',
  esotericWarden: 'feats:P6cTyDMTXcC8HBDr',
  talismanEsoterica: 'feats:ygCLN0brunmBYtJR',
  turnAwayMisfortune: 'feats:17jjQPpnBkHRkzPE',
  breachedDefenses: 'feats:5EzJVhiHQvr3v72n',
  instructiveStrike: 'feats:6TlBZSPr18Y8WiNk',
  thaumaturgicRitualist: 'feats:yMj9WfPctWQC7be2',
} as const;

const ESOTERIC_WARDEN_AC = THAUMATURGE_FEAT_IDS.esotericWarden + ':ac';
const ESOTERIC_WARDEN_SAVE = THAUMATURGE_FEAT_IDS.esotericWarden + ':save';
const ESOTERIC_WARDEN_USED = THAUMATURGE_FEAT_IDS.esotericWarden + ':used:';
const CALL_IMPLEMENT_BLOCKED = THAUMATURGE_FEAT_IDS.callImplement + ':blocked:';
const BREACHED_DEFENSE_SOURCE = THAUMATURGE_FEAT_IDS.breachedDefenses;

function ownsThaum(actor: Combatant, source: string, name: string, level: number): boolean {
  return ownsReviewedClassFeat(actor, { source, name, className: 'thaumaturge', level }, true);
}

// --- Divine Disharmony (L1, 1 action) ---
const DEVOUT_TRAITS = new Set(['celestial', 'fiend', 'monitor', 'angel', 'archon', 'azata', 'demon', 'devil', 'daemon', 'psychopomp', 'divine']);
export function isDevotedToDeity(target: Combatant): boolean {
  if (target.className?.trim().toLowerCase() === 'cleric' || target.className?.trim().toLowerCase() === 'champion') return true;
  return (target.traits ?? []).some((t) => DEVOUT_TRAITS.has(t.trim().toLowerCase()));
}

// --- Scroll Thaumaturgy (L1, passive) ---
export function thaumaturgeScrollAuthority(actor: Combatant): { anyTradition: true; dc: number; usesImplementHand: true } | undefined {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.scrollThaumaturgy, 'Scroll Thaumaturgy', 1) || !Number.isFinite(actor.classDC)) return undefined;
  return { anyTradition: true, dc: actor.classDC!, usesImplementHand: true };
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

export function esotericWardenBonus(actor: Combatant, attackerId: string | undefined, kind: 'ac' | 'save'): number {
  if (!attackerId) return 0;
  const source = kind === 'ac' ? ESOTERIC_WARDEN_AC : ESOTERIC_WARDEN_SAVE;
  const mark = exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, source);
  if (!mark || mark.targetId !== attackerId) return 0;
  const bonus = Number(mark.option);
  return bonus === 1 || bonus === 2 ? bonus : 0;
}

export function consumeEsotericWardenBonus(actor: Combatant, attackerId: string, kind: 'ac' | 'save'): { actor: Combatant; bonus: number } {
  const bonus = esotericWardenBonus(actor, attackerId, kind);
  if (!bonus) return { actor, bonus: 0 };
  const source = kind === 'ac' ? ESOTERIC_WARDEN_AC : ESOTERIC_WARDEN_SAVE;
  return {
    actor: { ...actor, sourceScopedEffects: removeScopedSource(actor.sourceScopedEffects ?? [], actor.id, source) },
    bonus,
  };
}

// --- Talisman Esoterica (L2, passive) ---
export function talismanEsotericaDailySpec(actor: Combatant): { count: number; maxItemLevel: number } | undefined {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.talismanEsoterica, 'Talisman Esoterica', 2)) return undefined;
  return { count: 2, maxItemLevel: Math.floor(actor.level / 2) };
}

// --- Turn Away Misfortune (L2, reaction) ---
export function canTurnAwayMisfortune(actor: Combatant, hasMisfortune: boolean, hasOtherFortune: boolean): boolean {
  return hasMisfortune && !hasOtherFortune && ownsThaum(actor, THAUMATURGE_FEAT_IDS.turnAwayMisfortune, 'Turn Away Misfortune', 2);
}

// --- Breached Defenses (L4, passive) ---
export function recordBreachedDefense(actor: Combatant, targetId: string, resistanceType: string): Combatant {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.breachedDefenses, 'Breached Defenses', 4) || !resistanceType.trim()) return actor;
  return {
    ...actor,
    sourceScopedEffects: replaceExclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, BREACHED_DEFENSE_SOURCE, {
      targetId,
      option: resistanceType.trim().toLowerCase(),
      duration: { kind: 'until-removed' },
    }),
  };
}

export function breachedDefenseForTarget(actor: Combatant, targetId: string): string | undefined {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.breachedDefenses, 'Breached Defenses', 4)) return undefined;
  const mark = exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actor.id, BREACHED_DEFENSE_SOURCE);
  return mark?.targetId === targetId ? mark.option : undefined;
}

// --- Instructive Strike (L4, 1 action; Strike resolved by caller) ---
export function settleInstructiveStrikeRecall(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  degree: DegreeOfSuccess,
  question: RecallQuestionKey,
): { state: Combatant[]; circumstanceBonus: number } | undefined {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  const spec = RECALL_QUESTIONS.find((q) => q.key === question);
  if (!actor || !target || !spec || (degree !== 'success' && degree !== 'criticalSuccess')) return undefined;
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.instructiveStrike, 'Instructive Strike', 4)) return undefined;
  const answer = buildTrueAnswer(target, question, degree === 'criticalSuccess');
  const next = updateCombatantsWithEnemyIntel([...state], targetId, (intel) => ({
    ...answer.applyIntel(intel),
    recalledFacts: [
      ...intel.recalledFacts,
      { id: `instructive-strike:${actorId}:${targetId}:${question}`, question, questionLabel: spec.label, askedByName: actor.name, skillUsed: 'Instructive Strike', text: answer.text },
    ],
    rkAskedQuestions: [...new Set([...intel.rkAskedQuestions, question])],
  }));
  return { state: next, circumstanceBonus: degree === 'criticalSuccess' ? 2 : 0 };
}

// --- Thaumaturgic Ritualist (L4, passive) ---
export function thaumaturgicRitualistSpec(actor: Combatant): { primaryCheckCircumstanceBonus: 2; ritualCount: number; maxRitualRank: number } | undefined {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.thaumaturgicRitualist, 'Thaumaturgic Ritualist', 4)) return undefined;
  const extra = Math.max(0, Math.floor((actor.level - 4) / 4));
  return { primaryCheckCircumstanceBonus: 2, ritualCount: 2 + extra, maxRitualRank: Math.floor(actor.level / 2) };
}
