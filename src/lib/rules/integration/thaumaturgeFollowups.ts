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

export function resolveDivineDisharmony(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  skillModifier: number,
  naturalRoll: number,
): { state: Combatant[]; degree: DegreeOfSuccess; total: number } | undefined {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!actor || !target || target.defeated || target.side === actor.side) return undefined;
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.divineDisharmony, 'Divine Disharmony', 1)) return undefined;
  if (creatureDistanceFt(actor, target) > 60) return undefined;
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return undefined;
  const bonus = isDevotedToDeity(target) ? 2 : 0;
  const total = naturalRoll + skillModifier + bonus;
  const dc = 10 + target.saves.will;
  const degree = evaluateCheckDegree(naturalRoll, total, dc);
  let next = applyCombatActionDebit(state, debit);
  if (degree === 'criticalSuccess') {
    next = settleCombatConditionGrants(next, targetId, [{ name: 'Off-Guard', durationRounds: 2, expiresAt: 'end', expiresOnId: actorId }], { sourceId: THAUMATURGE_FEAT_IDS.divineDisharmony, applicationId: `dd:${actorId}:${targetId}` });
  } else if (degree === 'success') {
    next = settleCombatConditionGrants(next, targetId, [{ name: 'Off-Guard', durationRounds: 1, expiresAt: 'end', expiresOnId: actorId }], { sourceId: THAUMATURGE_FEAT_IDS.divineDisharmony, applicationId: `dd:${actorId}:${targetId}` });
  }
  return { state: next, degree, total };
}

// --- Root to Life (L1, 1 or 2 actions) ---
export function resolveRootToLife(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  actions: 1 | 2,
  random?: RandomSource,
): { state: Combatant[]; stabilized: boolean; persistentCleared: number } | undefined {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!actor || !target || target.side !== actor.side || creatureDistanceFt(actor, target) > 5) return undefined;
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.rootToLife, 'Root to Life', 1)) return undefined;
  const wasDying = hasCondition(target, 'Dying');
  if (!wasDying && (actions !== 2 || !target.conditions.some((c) => c.name === 'Persistent Damage'))) return undefined;
  const debit = planCombatActionDebit(state, actorId, actions);
  if (!debit) return undefined;
  let next = applyCombatActionDebit(state, debit);
  if (wasDying) {
    next = next.map((c) =>
      c.id === targetId ? { ...c, conditions: removeCondition(c.conditions, 'Dying') } : c,
    );
    next = settleCombatConditionGrants(next, targetId, [{ name: 'Unconscious' }], { sourceId: THAUMATURGE_FEAT_IDS.rootToLife, applicationId: `rtl:${actorId}:${targetId}` });
  }
  let persistentCleared = 0;
  if (actions === 2 && random) {
    const roll = dieRollerFromRandom(random);
    next = next.map((c) => {
      if (c.id !== targetId) return c;
      const kept = c.conditions.filter((cond) => {
        if (cond.name !== 'Persistent Damage') return true;
        if (resolveFlatCheck(10, roll).success) {
          persistentCleared += 1;
          return false;
        }
        return true;
      });
      return { ...c, conditions: kept };
    });
  }
  return { state: next, stabilized: wasDying, persistentCleared };
}

// --- Scroll Thaumaturgy (L1, passive) ---
export function thaumaturgeScrollAuthority(actor: Combatant): { anyTradition: true; dc: number; usesImplementHand: true } | undefined {
  if (!ownsThaum(actor, THAUMATURGE_FEAT_IDS.scrollThaumaturgy, 'Scroll Thaumaturgy', 1) || !Number.isFinite(actor.classDC)) return undefined;
  return { anyTradition: true, dc: actor.classDC!, usesImplementHand: true };
}

// --- Call Implement (L2, 1 action) ---
export function resolveCallImplement(
  state: readonly Combatant[],
  actorId: string,
  holderId?: string,
  willNaturalRoll?: number,
): { state: Combatant[]; retrieved: boolean; blockedUntilMidnight: boolean } | undefined {
  const actor = state.find((c) => c.id === actorId);
  if (!actor || !isThaumaturge(actor) || !actor.thaumaturgeImplement || !ownsThaum(actor, THAUMATURGE_FEAT_IDS.callImplement, 'Call Implement', 2)) return undefined;
  if ((actor.freeHands ?? 0) < 1 && !implementHeld(actor)) return undefined;
  const blockKey = CALL_IMPLEMENT_BLOCKED + (holderId ?? 'unattended');
  if (holderId && exclusiveScopedEffect(actor.sourceScopedEffects ?? [], actorId, blockKey)) return undefined;
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return undefined;
  let next = applyCombatActionDebit(state, debit);
  if (holderId) {
    const holder = next.find((c) => c.id === holderId);
    if (!holder || !Number.isFinite(actor.classDC) || willNaturalRoll === undefined) return undefined;
    const save = resolveRolledEffectSave(holder, 'will', willNaturalRoll, actor.classDC!, ['teleportation', 'thaumaturge']);
    if (save.degree === 'success' || save.degree === 'criticalSuccess') {
      next = next.map((c) =>
        c.id === actorId
          ? {
              ...c,
              sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, blockKey, {
                targetId: holderId,
                option: 'blocked',
                duration: { kind: 'daily-preparations', actorId: c.id },
              }),
            }
          : c,
      );
      return { state: next, retrieved: false, blockedUntilMidnight: true };
    }
  }
  return { state: next, retrieved: true, blockedUntilMidnight: false };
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
