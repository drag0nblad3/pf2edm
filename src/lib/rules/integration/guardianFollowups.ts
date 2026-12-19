import type { Combatant, DegreeOfSuccess } from '../../../types/pf2e';
import { ownsReviewedClassFeat } from '../imports/reviewedClassFeatOwnership';
import { exclusiveScopedEffect, replaceExclusiveScopedEffect, removeScopedSource } from '../effects/sourceScopedEffects';
import { creatureDistanceFt } from '../combat/gridGeometry';
import { hasCondition, getConditionValue, reduceLiveCondition } from '../combat/conditionState';
import { settleCombatConditionGrants } from './combatConditionGrants';
import { grantCombatTemporaryHp } from './combatTemporaryHp';
import { type AbilityClock } from './abilityResources';
import { shieldIssues } from './basicCombatActionIssues';
import { planCombatActionDebit, applyCombatActionDebit } from './combatActionDebit';
import { settlePaidTaunt, tauntedEnemy, type tauntIssue } from './guardianActions';

type Geometry = NonNullable<Parameters<typeof tauntIssue>[4]>;

export const GUARDIAN_FEAT_IDS = {
  bodyguard: 'feats:hLchognQOno3KWr1',
  shoulderCheck: 'feats:HtLFPJeL0QTDLEfq',
  coveringStance: 'feats:sMKUJQ29CYYoB7b0',
  hamperingStance: 'feats:UKXaMhb9qlPYw1HD',
  shieldingTaunt: 'feats:qD5At83TIxznCwPg',
  tauntingStrike: 'feats:Um5owecqPW17dtl2',
  armoredCourage: 'feats:eje2BkIpxCrf39E9',
  notSoFast: 'feats:46mkvetP7cdi7LO0',
  proudNail: 'feats:YHeKwgJq1zkdcV0p',
  shieldedAttrition: 'feats:IQGx2nSNsyPGtzYt',
} as const;

const BODYGUARD_SOURCE = GUARDIAN_FEAT_IDS.bodyguard;
const COVERING_STANCE_SOURCE = GUARDIAN_FEAT_IDS.coveringStance;
const COVERED_ALLY_SOURCE = GUARDIAN_FEAT_IDS.coveringStance + ':ally';
const HAMPERING_STANCE_SOURCE = GUARDIAN_FEAT_IDS.hamperingStance;
const ARMORED_COURAGE_COOLDOWN = GUARDIAN_FEAT_IDS.armoredCourage + ':cooldown';
const SHIELDED_ATTRITION_SOURCE = GUARDIAN_FEAT_IDS.shieldedAttrition;

function ownsGuardian(actor: Combatant, source: string, name: string, level: number): boolean {
  return ownsReviewedClassFeat(actor, { source, name, className: 'guardian', level }, true);
}

function wearingMediumOrHeavy(actor: Combatant): boolean {
  return actor.wornArmorCategory === 'medium' || actor.wornArmorCategory === 'heavy';
}

// --- Bodyguard (L1) ---
export function setBodyguardCharge(state: readonly Combatant[], guardianId: string, allyId: string): Combatant[] {
  const guardian = state.find((c) => c.id === guardianId);
  const ally = state.find((c) => c.id === allyId);
  if (!guardian || !ally || ally.id === guardian.id || ally.side !== guardian.side) return [...state];
  if (!ownsGuardian(guardian, GUARDIAN_FEAT_IDS.bodyguard, 'Bodyguard', 1)) return [...state];
  return state.map((c) =>
    c.id === guardianId
      ? {
          ...c,
          sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, BODYGUARD_SOURCE, {
            targetId: allyId,
            option: 'charge',
            duration: { kind: 'daily-preparations', actorId: c.id },
          }),
        }
      : c,
  );
}

export function bodyguardChargeId(guardian: Combatant): string | undefined {
  if (!ownsGuardian(guardian, GUARDIAN_FEAT_IDS.bodyguard, 'Bodyguard', 1)) return undefined;
  return exclusiveScopedEffect(guardian.sourceScopedEffects ?? [], guardian.id, BODYGUARD_SOURCE)?.targetId;
}

/** Taunt penalty is -2 against a Bodyguard's chosen charge, -1 otherwise. */
export function guardianTauntPenaltyForTargets(guardian: Combatant, targetIds: readonly string[]): number {
  const charge = bodyguardChargeId(guardian);
  return charge && targetIds.includes(charge) ? -2 : -1;
}

// --- Shoulder Check (L1, 1 action) ---
export function canUseShoulderCheck(actor: Combatant): boolean {
  return ownsGuardian(actor, GUARDIAN_FEAT_IDS.shoulderCheck, 'Shoulder Check', 1) && wearingMediumOrHeavy(actor);
}

export function settleShoulderCheck(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  degree: DegreeOfSuccess,
): Combatant[] {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!actor || !target || !canUseShoulderCheck(actor)) return [...state];
  if (degree === 'criticalSuccess') {
    return settleCombatConditionGrants([...state], targetId, [{ name: 'Off-Guard', durationRounds: 2, expiresAt: 'end', expiresOnId: actorId }], { sourceId: GUARDIAN_FEAT_IDS.shoulderCheck, applicationId: `shoulder-check:${actorId}:${targetId}` });
  }
  if (degree === 'success') {
    return settleCombatConditionGrants([...state], targetId, [{ name: 'Off-Guard', durationRounds: 1, expiresAt: 'end', expiresOnId: actorId }], { sourceId: GUARDIAN_FEAT_IDS.shoulderCheck, applicationId: `shoulder-check:${actorId}:${targetId}` });
  }
  if (degree === 'criticalFailure') {
    return settleCombatConditionGrants([...state], actorId, [{ name: 'Off-Guard', durationRounds: 2, expiresAt: 'end', expiresOnId: targetId }], { sourceId: GUARDIAN_FEAT_IDS.shoulderCheck, applicationId: `shoulder-check-cf:${actorId}:${targetId}` });
  }
  return [...state];
}

// --- Covering Stance (L2, 1 action stance) ---
export function enterCoveringStance(state: readonly Combatant[], guardianId: string): Combatant[] | undefined {
  const guardian = state.find((c) => c.id === guardianId);
  if (!guardian || !ownsGuardian(guardian, GUARDIAN_FEAT_IDS.coveringStance, 'Covering Stance', 2)) return undefined;
  const debit = planCombatActionDebit(state, guardianId, 1);
  if (!debit) return undefined;
  return applyCombatActionDebit(state, debit).map((c) =>
    c.id === guardianId
      ? {
          ...c,
          sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, COVERING_STANCE_SOURCE, {
            targetId: c.id,
            option: 'active',
            duration: { kind: 'until-removed' },
          }),
        }
      : c,
  );
}

export function isCoveringStanceActive(guardian: Combatant): boolean {
  return !!exclusiveScopedEffect(guardian.sourceScopedEffects ?? [], guardian.id, COVERING_STANCE_SOURCE);
}

export function chooseCoveringStanceAlly(state: readonly Combatant[], guardianId: string, allyId: string): Combatant[] {
  const guardian = state.find((c) => c.id === guardianId);
  const ally = state.find((c) => c.id === allyId);
  if (!guardian || !ally || ally.id === guardian.id || ally.side !== guardian.side || !isCoveringStanceActive(guardian)) return [...state];
  if (creatureDistanceFt(guardian, ally) > 5) return [...state];
  return state.map((c) =>
    c.id === guardianId
      ? {
          ...c,
          sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, COVERED_ALLY_SOURCE, {
            targetId: allyId,
            option: 'lesser-cover',
            duration: { kind: 'turns', actorId: guardian.id, boundary: 'start', remaining: 1 },
          }),
        }
      : c,
  );
}

/** +1 circumstance AC from lesser cover while the chosen ally remains adjacent. */
export function coveringStanceAcBonus(state: readonly Combatant[], ally: Combatant): number {
  for (const guardian of state) {
    if (guardian.defeated || guardian.side !== ally.side || !isCoveringStanceActive(guardian)) continue;
    const mark = exclusiveScopedEffect(guardian.sourceScopedEffects ?? [], guardian.id, COVERED_ALLY_SOURCE);
    if (mark?.targetId === ally.id && creatureDistanceFt(guardian, ally) <= 5) return 1;
  }
  return 0;
}

export function clearCoveringStanceAllyIfNotAdjacent(state: readonly Combatant[], allyId: string): Combatant[] {
  const ally = state.find((c) => c.id === allyId);
  if (!ally) return [...state];
  return state.map((c) => {
    const mark = exclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, COVERED_ALLY_SOURCE);
    if (mark?.targetId !== allyId || creatureDistanceFt(c, ally) <= 5) return c;
    return { ...c, sourceScopedEffects: removeScopedSource(c.sourceScopedEffects ?? [], c.id, COVERED_ALLY_SOURCE) };
  });
}

// --- Hampering Stance (L2, 1 action stance) ---
export function enterHamperingStance(state: readonly Combatant[], guardianId: string): Combatant[] | undefined {
  const guardian = state.find((c) => c.id === guardianId);
  if (!guardian || !ownsGuardian(guardian, GUARDIAN_FEAT_IDS.hamperingStance, 'Hampering Stance', 2)) return undefined;
  const debit = planCombatActionDebit(state, guardianId, 1);
  if (!debit) return undefined;
  return applyCombatActionDebit(state, debit).map((c) =>
    c.id === guardianId
      ? {
          ...c,
          sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, HAMPERING_STANCE_SOURCE, {
            targetId: c.id,
            option: 'active',
            duration: { kind: 'until-removed' },
          }),
        }
      : c,
  );
}

export function isHamperingStanceActive(guardian: Combatant): boolean {
  return !!exclusiveScopedEffect(guardian.sourceScopedEffects ?? [], guardian.id, HAMPERING_STANCE_SOURCE);
}

export function isHamperedDifficultTerrain(state: readonly Combatant[], mover: Combatant, x: number, y: number, zFt = mover.zFt ?? 0): boolean {
  return state.some(
    (g) =>
      !g.defeated &&
      g.side !== mover.side &&
      isHamperingStanceActive(g) &&
      creatureDistanceFt(g, { ...mover, x, y, zFt }) <= 5,
  );
}

// --- Shielding Taunt (L2, 1 action) ---
export function resolveShieldingTaunt(
  state: readonly Combatant[],
  guardianId: string,
  targetId: string,
  turnOwnerId: string,
  g: Geometry,
): Combatant[] | undefined {
  const guardian = state.find((c) => c.id === guardianId);
  if (!guardian || !ownsGuardian(guardian, GUARDIAN_FEAT_IDS.shieldingTaunt, 'Shielding Taunt', 2)) return undefined;
  if (shieldIssues(state, guardianId).some((i) => i.code !== 'already-raised')) return undefined;
  const debit = planCombatActionDebit(state, guardianId, 1);
  if (!debit) return undefined;
  const paid = applyCombatActionDebit(state, debit);
  const taunted = settlePaidTaunt(paid, guardianId, targetId, turnOwnerId, g, 'auditory');
  if (!taunted) return undefined;
  return settleCombatConditionGrants(taunted, guardianId, [{ name: 'Shield Raised', durationRounds: 1, expiresAt: 'start', expiresOnId: guardianId }]);
}

// --- Taunting Strike (L2, 1 action; Strike resolved by caller, visual Taunt always applied) ---
export function settleTauntingStrikeTaunt(
  state: readonly Combatant[],
  guardianId: string,
  targetId: string,
  turnOwnerId: string,
  g: Geometry,
): Combatant[] | undefined {
  const guardian = state.find((c) => c.id === guardianId);
  if (!guardian || !ownsGuardian(guardian, GUARDIAN_FEAT_IDS.tauntingStrike, 'Taunting Strike', 2)) return undefined;
  return settlePaidTaunt(state, guardianId, targetId, turnOwnerId, g, 'visual');
}

// --- Armored Courage (L4, 1 action, 1/hour) ---
export function resolveArmoredCourage(
  state: readonly Combatant[],
  guardianId: string,
  clock: AbilityClock,
): Combatant[] | undefined {
  const guardian = state.find((c) => c.id === guardianId);
  if (!guardian || !ownsGuardian(guardian, GUARDIAN_FEAT_IDS.armoredCourage, 'Armored Courage', 4) || !wearingMediumOrHeavy(guardian)) return undefined;
  const cd = exclusiveScopedEffect(guardian.sourceScopedEffects ?? [], guardianId, ARMORED_COURAGE_COOLDOWN);
  if (cd) {
    if (cd.duration.kind === 'elapsed' && clock.nowSeconds !== undefined && clock.nowSeconds >= cd.duration.expiresAtSeconds) {
      // Cooldown elapsed
    } else if (cd.duration.kind === 'encounter' && cd.duration.encounterId !== clock.encounterId) {
      // New encounter fallback when no wall clock is tracked
    } else {
      return undefined;
    }
  }
  const debit = planCombatActionDebit(state, guardianId, 1);
  if (!debit) return undefined;
  const duration =
    clock.nowSeconds !== undefined
      ? ({ kind: 'elapsed', expiresAtSeconds: clock.nowSeconds + 3600 } as const)
      : ({ kind: 'encounter', encounterId: clock.encounterId } as const);
  return applyCombatActionDebit(state, debit).map((c) => {
    if (c.id !== guardianId) return c;
    const withHp = grantCombatTemporaryHp(c, c.level, 'Armored Courage', true, undefined, undefined, {
      kind: 'turns',
      actorId: c.id,
      boundary: 'start',
      remaining: 10,
    });
    const frightened = getConditionValue(withHp, 'Frightened');
    const conditions = frightened > 0 ? reduceLiveCondition(withHp.conditions, 'Frightened', 1) : withHp.conditions;
    return {
      ...withHp,
      conditions,
      sourceScopedEffects: replaceExclusiveScopedEffect(withHp.sourceScopedEffects ?? [], c.id, ARMORED_COURAGE_COOLDOWN, {
        targetId: c.id,
        option: 'used',
        duration,
      }),
    };
  });
}

// --- Not So Fast! (L4, reaction; requires Hampering Stance) ---
export type NotSoFastOutcome = { disrupted: boolean; speedPenaltyFt: number };
export function notSoFastOutcome(actor: Combatant, degree: DegreeOfSuccess): NotSoFastOutcome | undefined {
  if (!ownsGuardian(actor, GUARDIAN_FEAT_IDS.notSoFast, 'Not So Fast!', 4) || !isHamperingStanceActive(actor)) return undefined;
  if (degree === 'criticalSuccess') return { disrupted: true, speedPenaltyFt: 0 };
  if (degree === 'success') return { disrupted: false, speedPenaltyFt: 10 };
  if (degree === 'failure') return { disrupted: false, speedPenaltyFt: 5 };
  return { disrupted: false, speedPenaltyFt: 0 };
}

// --- Proud Nail (L4, 1 action) ---
/** Extra weapon damage dice when hitting the Guardian's taunted enemy while it is Off-Guard from violating Taunt. */
export function proudNailExtraDice(guardian: Combatant, target: Combatant): number {
  if (!ownsGuardian(guardian, GUARDIAN_FEAT_IDS.proudNail, 'Proud Nail', 4)) return 0;
  if (tauntedEnemy(guardian) !== target.id || !hasCondition(target, 'Off-Guard')) return 0;
  return guardian.level >= 18 ? 3 : guardian.level >= 10 ? 2 : 1;
}

// --- Shielded Attrition (L4, 1 action) ---
export function resolveShieldedAttrition(
  state: readonly Combatant[],
  guardianId: string,
  threateningEnemyIds: readonly string[],
): Combatant[] | undefined {
  const guardian = state.find((c) => c.id === guardianId);
  if (!guardian || !ownsGuardian(guardian, GUARDIAN_FEAT_IDS.shieldedAttrition, 'Shielded Attrition', 4)) return undefined;
  if (shieldIssues(state, guardianId).some((i) => i.code !== 'already-raised')) return undefined;
  const debit = planCombatActionDebit(state, guardianId, 1);
  if (!debit) return undefined;
  let next = settleCombatConditionGrants(applyCombatActionDebit(state, debit), guardianId, [
    { name: 'Shield Raised', durationRounds: 1, expiresAt: 'start', expiresOnId: guardianId },
  ]);
  next = next.map((c) => {
    if (!threateningEnemyIds.includes(c.id) || c.side === guardian.side) return c;
    return {
      ...c,
      sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, SHIELDED_ATTRITION_SOURCE, {
        targetId: guardianId,
        option: 'no-move-reaction-vs-allies',
        duration: { kind: 'turns', actorId: guardianId, boundary: 'start', remaining: 1 },
      }),
    };
  });
  return next;
}

export function blockedFromAllyMoveReactions(enemy: Combatant): boolean {
  return !!exclusiveScopedEffect(enemy.sourceScopedEffects ?? [], enemy.id, SHIELDED_ATTRITION_SOURCE);
}
