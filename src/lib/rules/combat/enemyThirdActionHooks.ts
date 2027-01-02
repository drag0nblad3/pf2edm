/**
 * Live enemy third-action hooks registered into `enemyTurnPlanner.ts`.
 *
 * Every hook emits a legal `EnemyDecision` (`type: 'third-action'`) that routes
 * exclusively through universal native `ActionRequest` builders in
 * `enemyDecisionRequest.ts` (`basic:demoralize`, `basic:feint`,
 * `basic:take-cover`, `basic:hide`, `creature:pack-animal-seek`, `basic:aid`,
 * `basic:trip`, `basic:shove`, `basic:grapple`, `basic:disarm`,
 * `basic:recall-knowledge`, `skill:battle-medicine`).
 *
 * Zero enemy-only executors. Zero sheet-peeking.
 */
import type { Combatant, SkillKey } from '../../../types/pf2e';
import { availableHands } from '../../playerEquipmentRules';
import { levelBasedDC } from '../resolution/levelBasedDC';
import { resolveCombatSkillCheck } from './statistics';
import { enemyUnlistedSkillBase } from './actorAttributes';
import { hasCondition, unseenStateFor } from './conditionState';
import { chooseEnemyOption, type ScoredChoice } from './enemyCognition';
import type { EnemyDecision } from './enemyAI';
import { isOffGuardAgainst } from './defensiveGeometry';
import { athleticsTargetSizeAllowed, targetHasDisarmableWeapon } from './athleticsManeuvers';
import {
  getEffectiveFactsForEnemy,
  getKnownHazardKeysForEnemy,
} from './enemyBattleMemory';
import type { TacticalInsight } from './enemyTacticalAppraisal';
import {
  registerEnemyThirdActionHook,
  type EnemyThirdActionCandidate,
  type EnemyThirdActionHook,
  type EnemyThirdActionHookContext,
} from './enemyTurnPlanner';
import {
  creatureDistanceFt,
  footprintCells,
  tileKey,
  withinCreatureReach,
} from './gridGeometry';
import { settleRadialForcedMovement } from './legacyBoardMovement';
import { meleeReachFt } from './sizeEffects';
import { checkCreatureLine, checkLineAndCover } from './visibility';
import { demoralizeLanguagePenalty, ordinaryDemoralizeTarget } from '../integration/combatDemoralize';
import { combatReactionEligible } from '../integration/combatReactionDebit';
import { previewBattleMedicine } from '../integration/battleMedicinePlan';
import { retortWorth } from '../integration/enemyRetch';
import { ownsNativeBattleMedicine } from '../integration/nativeBattleMedicine';
import { isReviewedGrabWeapon } from '../integration/monsterGrab';
import { ordinaryAthleticsAvailable } from '../integration/ordinaryAthleticsActions';
import {
  bestKnowledgeSkillForActor,
  hasRecalledKnowledgeOnTarget,
  ordinaryDemoralizeAvailable,
  ordinaryFeintAvailable,
  ordinaryHideAvailable,
  ordinaryPrepareAidAvailable,
  ordinaryRecallKnowledgeAvailable,
  ordinaryTakeCoverAvailable,
} from '../integration/ordinaryTacticalActions';
import { packSeekCandidates, packSeekIssue } from '../integration/packAnimalSeek';

function explicitSkillMod(actor: Combatant, skill: SkillKey): number | undefined {
  const raw = actor.skills?.[skill];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  return resolveCombatSkillCheck(actor, skill, [], 'rolled-skill').total;
}

/**
 * How far a creature's skill exceeds even odds (an 11 on the die) against the standard
 * DC of its own level; each point is 5%, and negative means worse than even. A fixed
 * "level + N" shut out nearly every low-level creature, since skills outgrow level.
 */
function skillMargin(actor: Combatant, skill: SkillKey, untrained = false): number | undefined {
  const mod = explicitSkillMod(actor, skill) ??
    (untrained && enemyUnlistedSkillBase(actor, skill) !== undefined ? resolveCombatSkillCheck(actor, skill, [], 'rolled-skill').total : undefined);
  if (mod === undefined) return undefined;
  return mod + 11 - levelBasedDC(Math.max(0, Math.min(25, actor.level)));
}

function competentAt(actor: Combatant, skill: SkillKey): boolean {
  return (skillMargin(actor, skill) ?? -1) >= 0;
}

function bestMeleeReachFt(actor: Combatant): number {
  const melee = actor.weapons.filter((w) => !w.isRanged);
  if (melee.length === 0) return meleeReachFt(actor);
  return Math.max(...melee.map((w) => meleeReachFt(actor, w)));
}

function hasAnyObservedDefenseKnowledge(ctx: EnemyThirdActionHookContext, pc: Combatant): boolean {
  const facts = getEffectiveFactsForEnemy(ctx.battleMemory, ctx.actor.id, pc);
  return (
    Object.keys(facts.saveOutcomes).length > 0 ||
    Object.keys(facts.damageResponses).length > 0
  );
}

type SkillActionContext = Pick<EnemyThirdActionHookContext, 'actor' | 'virtualCombatants' | 'nativeGeometry' | 'tileMap'>;

function demoralizeLegal(ctx: SkillActionContext, pc: Combatant): boolean {
  const strike = ctx.nativeGeometry?.strike;
  return strike
    ? ordinaryDemoralizeAvailable(ctx.virtualCombatants, ctx.actor.id, pc.id, strike)
    : ordinaryDemoralizeTarget(ctx.actor, pc, ctx.tileMap);
}

function feintLegal(ctx: SkillActionContext, pc: Combatant): boolean {
  const strike = ctx.nativeGeometry?.strike;
  const reach = bestMeleeReachFt(ctx.actor);
  return strike
    ? ordinaryFeintAvailable(ctx.virtualCombatants, ctx.actor.id, pc.id, strike)
    : withinCreatureReach(ctx.actor, pc, reach) && !checkCreatureLine(ctx.actor, pc, ctx.tileMap, reach, true).blocked;
}

function grappleLegal(ctx: SkillActionContext, pc: Combatant): boolean {
  const strike = ctx.nativeGeometry?.strike;
  const reach = bestMeleeReachFt(ctx.actor);
  return strike
    ? ordinaryAthleticsAvailable(ctx.virtualCombatants, ctx.actor.id, pc.id, 'grapple', false, strike)
    : withinCreatureReach(ctx.actor, pc, reach) &&
        athleticsTargetSizeAllowed(ctx.actor, pc, 'grapple') &&
        !checkCreatureLine(ctx.actor, pc, ctx.tileMap, reach, true).blocked;
}

const demoralizeHook: EnemyThirdActionHook = {
  id: 'builtin:demoralize',
  kind: 'demoralize',
  role: 'setup',
  implemented: true,
  minTier: 'baseline_sapient',
  description: 'Universal native Intimidation Demoralize (Frightened setup before Strikes or 3rd-action debuff).',
  isEligible: (ctx) => {
    if (ctx.actionsLeft < 1) return false;
    return competentAt(ctx.actor, 'intimidation');
  },
  propose: (ctx) => {
    const margin = skillMargin(ctx.actor, 'intimidation')!;
    const candidates: EnemyThirdActionCandidate[] = [];
    for (const pc of ctx.sortedByDist) {
      if (hasCondition(pc, 'Frightened')) continue;
      if (!demoralizeLegal(ctx, pc)) continue;

      const competenceBonus = Math.min(6, Math.max(0, (margin + demoralizeLanguagePenalty(ctx.virtualCombatants, ctx.actor, pc)) * 1.1));
      const alliesInReach = ctx.allies.filter(
        (ally) => creatureDistanceFt(ally, pc) <= Math.max(10, meleeReachFt(ally)),
      ).length;
      const setupBoost = ctx.attacksMade === 0 && ctx.actionsLeft >= 2 ? 2.8 : 0;
      const thirdActionBoost = ctx.attacksMade >= 2 ? 3.5 : 0;
      const immediateScore =
        (9.5 + competenceBonus + setupBoost + thirdActionBoost + Math.min(4.5, alliesInReach * 2.0)) *
        Math.max(0.75, ctx.weights.allyCoordination);

      candidates.push({
        hookId: 'builtin:demoralize',
        kind: 'demoralize',
        role: 'setup',
        decision: {
          type: 'third-action',
          targetId: pc.id,
          thirdActionHookId: 'builtin:demoralize',
          thirdAction: { kind: 'demoralize' },
        },
        cost: 1,
        immediateScore,
        isAttack: false,
        isProvoking: false,
        appliesDebuffToId: pc.id,
        preStrikeSynergyBonus: 6.5,
      });
    }
    candidates.sort((a, b) => b.immediateScore - a.immediateScore);
    return candidates.slice(0, 1);
  },
};

const feintHook: EnemyThirdActionHook = {
  id: 'builtin:feint',
  kind: 'feint',
  role: 'setup',
  implemented: true,
  minTier: 'tactical',
  description: 'Universal native Deception Feint (off-guard setup before melee Strikes).',
  isEligible: (ctx) => {
    if (ctx.actionsLeft < 2 || ctx.attacksMade > 0 || ctx.meleeWeapons.length === 0) return false;
    return competentAt(ctx.actor, 'deception');
  },
  propose: (ctx) => {
    const margin = skillMargin(ctx.actor, 'deception')!;
    const candidates: EnemyThirdActionCandidate[] = [];
    for (const pc of ctx.sortedByDist) {
      if (isOffGuardAgainst(pc, ctx.actor, ctx.virtualCombatants, true).offGuard) continue;
      if (!feintLegal(ctx, pc)) continue;

      const competenceBonus = Math.min(6, margin * 1.1);
      const immediateScore = (13.5 + competenceBonus) * Math.max(0.85, ctx.weights.allyCoordination);
      candidates.push({
        hookId: 'builtin:feint',
        kind: 'feint',
        role: 'setup',
        decision: {
          type: 'third-action',
          targetId: pc.id,
          thirdActionHookId: 'builtin:feint',
          thirdAction: { kind: 'feint' },
        },
        cost: 1,
        immediateScore,
        isAttack: false,
        isProvoking: false,
        appliesDebuffToId: pc.id,
        preStrikeSynergyBonus: 8.5,
      });
    }
    candidates.sort((a, b) => b.immediateScore - a.immediateScore);
    return candidates.slice(0, 1);
  },
};

const takeCoverHook: EnemyThirdActionHook = {
  id: 'builtin:take-cover',
  kind: 'take-cover',
  role: 'defensive',
  implemented: true,
  minTier: 'baseline_sapient',
  description: 'Universal native Take Cover behind terrain/cover as a defensive 3rd action.',
  isEligible: (ctx) => {
    if (ctx.actionsLeft < 1 || hasCondition(ctx.actor, 'Taking Cover')) return false;
    // Defensive finisher: prefer Taking Cover on the last action or after attacking.
    if (ctx.actionsLeft > 1 && ctx.attacksMade < 1) return false;
    const strike = ctx.nativeGeometry?.strike;
    if (strike) return ordinaryTakeCoverAvailable(ctx.virtualCombatants, ctx.actor.id, strike);
    return (
      hasCondition(ctx.actor, 'Prone') ||
      ctx.livePcs.some((pc) => checkLineAndCover(pc.x, pc.y, ctx.actor.x, ctx.actor.y, ctx.tileMap).coverBonus > 0)
    );
  },
  propose: (ctx) => {
    const rangedThreat = ctx.livePcs.some((pc) => {
      const f = getEffectiveFactsForEnemy(ctx.battleMemory, ctx.actor.id, pc);
      return f.observedRangedWeapon || f.assumedCaster;
    });
    const meleeThreat = ctx.livePcs.some((pc) => creatureDistanceFt(ctx.actor, pc) <= 15);
    if (!rangedThreat && !meleeThreat) return [];

    // Cover is worth most to a shooter ending its turn there; a melee fighter has better uses for the action.
    const holdsPosition = Boolean(ctx.rangedWeapon) && ctx.actionsLeft === 1;
    const immediateScore =
      ((holdsPosition ? 14.5 : 9.5) + (rangedThreat ? 4.5 : 0) + (ctx.attacksMade >= 2 ? 2.5 : 0)) *
      Math.max(0.8, ctx.weights.reactionCaution);
    const insight: TacticalInsight = { kind: 'use_cover_or_hazard', priority: 8 };
    return [
      {
        hookId: 'builtin:take-cover',
        kind: 'take-cover',
        role: 'defensive',
        decision: {
          type: 'third-action',
          thirdActionHookId: 'builtin:take-cover',
          thirdAction: { kind: 'take-cover' },
          tacticalInsight: insight,
        },
        cost: 1,
        immediateScore,
        isAttack: false,
        isProvoking: false,
        insight,
      },
    ];
  },
};

const hideHook: EnemyThirdActionHook = {
  id: 'builtin:hide',
  kind: 'hide',
  role: 'defensive',
  implemented: true,
  minTier: 'tactical',
  description: 'Universal native Stealth Hide after ranged Strike or while in cover/concealment.',
  isEligible: (ctx) => {
    if (ctx.actionsLeft < 1) return false;
    if (!competentAt(ctx.actor, 'stealth')) return false;
    // Prefer Hide on final action or after attacking (or opener for ranged skirmishers).
    if (ctx.actionsLeft > 1 && ctx.attacksMade < 1 && !ctx.rangedWeapon) return false;
    const strike = ctx.nativeGeometry?.strike;
    if (strike) return ordinaryHideAvailable(ctx.virtualCombatants, ctx.actor.id, strike);
    return (
      !hasCondition(ctx.actor, 'Hidden') &&
      ctx.livePcs.some((pc) => checkLineAndCover(pc.x, pc.y, ctx.actor.x, ctx.actor.y, ctx.tileMap).coverBonus >= 2)
    );
  },
  propose: (ctx) => {
    const competenceBonus = Math.min(5, skillMargin(ctx.actor, 'stealth')! * 0.9);
    const skirmisherBonus = ctx.rangedWeapon || ctx.actor.tactics === 'ranged_skirmisher' || ctx.actor.tactics === 'melee_flanker' ? 3.2 : 0;
    const finisherBonus = ctx.attacksMade >= 1 || ctx.actionsLeft === 1 ? 2.5 : 0;
    const immediateScore =
      (11.0 + competenceBonus + skirmisherBonus + finisherBonus) *
      Math.max(0.8, ctx.weights.reactionCaution);
    const insight: TacticalInsight = { kind: 'use_cover_or_hazard', priority: 9 };
    return [
      {
        hookId: 'builtin:hide',
        kind: 'hide',
        role: 'defensive',
        decision: {
          type: 'third-action',
          thirdActionHookId: 'builtin:hide',
          thirdAction: { kind: 'hide' },
          tacticalInsight: insight,
        },
        cost: 1,
        immediateScore,
        isAttack: false,
        isProvoking: false,
        insight,
      },
    ];
  },
};

const seekHook: EnemyThirdActionHook = {
  id: 'builtin:seek',
  kind: 'seek',
  role: 'opener',
  implemented: true,
  minTier: 'baseline_sapient',
  description: 'Universal native Perception Seek against hidden/undetected party members.',
  isEligible: (ctx) => {
    if (ctx.actionsLeft < 1) return false;
    const strike = ctx.nativeGeometry?.strike;
    if (strike) {
      return !packSeekIssue(ctx.actor, strike, ctx.virtualCombatants) &&
        packSeekCandidates(ctx.actor, ctx.virtualCombatants, strike).length > 0;
    }
    return ctx.livePcs.some(
      (pc) =>
        creatureDistanceFt(ctx.actor, pc) <= 15 &&
        pc.conditions.some((c) => (c.name === 'Hidden' || c.name === 'Undetected') && c.vsId === ctx.actor.id),
    );
  },
  propose: (ctx) => {
    const strike = ctx.nativeGeometry?.strike;
    const hiddenCount = strike
      ? packSeekCandidates(ctx.actor, ctx.virtualCombatants, strike).length
      : ctx.livePcs.filter(
          (pc) =>
            creatureDistanceFt(ctx.actor, pc) <= 15 &&
            pc.conditions.some((c) => (c.name === 'Hidden' || c.name === 'Undetected') && c.vsId === ctx.actor.id),
        ).length;
    if (hiddenCount <= 0) return [];
    const immediateScore = 18.5 + Math.min(8, hiddenCount * 4);
    return [
      {
        hookId: 'builtin:seek',
        kind: 'seek',
        role: 'opener',
        decision: {
          type: 'third-action',
          thirdActionHookId: 'builtin:seek',
          thirdAction: { kind: 'seek' },
        },
        cost: 1,
        immediateScore,
        isAttack: false,
        isProvoking: false,
      },
    ];
  },
};

const aidHook: EnemyThirdActionHook = {
  id: 'builtin:aid',
  kind: 'aid',
  role: 'finisher',
  implemented: true,
  minTier: 'tactical',
  description: 'Universal native Prepare to Aid a higher-priority ally attack or maneuver.',
  isEligible: (ctx) => {
    if (ctx.actionsLeft !== 1 || ctx.allies.length === 0) return false;
    if (ctx.actor.preparedAidForId || !combatReactionEligible(ctx.actor)) return false;
    // Use Aid as a smart 3rd action after attacking or when out of melee reach.
    const meleeReach = bestMeleeReachFt(ctx.actor);
    const inMelee = ctx.livePcs.some((pc) => withinCreatureReach(ctx.actor, pc, meleeReach));
    return ctx.attacksMade >= 2 || !inMelee;
  },
  propose: (ctx) => {
    const strike = ctx.nativeGeometry?.strike;
    const candidates: EnemyThirdActionCandidate[] = [];
    for (const ally of ctx.allies) {
      if (ally.defeated || ally.currentHp <= 0) continue;
      const legal = strike
        ? ordinaryPrepareAidAvailable(ctx.virtualCombatants, ctx.actor.id, ally.id, strike)
        : creatureDistanceFt(ctx.actor, ally) <= 30;
      if (!legal) continue;

      const allyThreatensPc = ctx.livePcs.some(
        (pc) => creatureDistanceFt(ally, pc) <= Math.max(10, meleeReachFt(ally)),
      );
      if (!allyThreatensPc && ally.level <= ctx.actor.level) continue;

      const hierarchyBonus = ally.level > ctx.actor.level ? 5.0 : 0;
      const threatBonus = allyThreatensPc ? 3.5 : 0;
      const immediateScore = (13.5 + hierarchyBonus + threatBonus) * Math.max(0.85, ctx.weights.allyCoordination);
      candidates.push({
        hookId: 'builtin:aid',
        kind: 'aid',
        role: 'finisher',
        decision: {
          type: 'third-action',
          targetId: ally.id,
          thirdActionHookId: 'builtin:aid',
          thirdAction: { kind: 'aid' },
        },
        cost: 1,
        immediateScore,
        isAttack: false,
        isProvoking: false,
      });
    }
    candidates.sort((a, b) => b.immediateScore - a.immediateScore);
    return candidates.slice(0, 1);
  },
};

const tripHook: EnemyThirdActionHook = {
  id: 'builtin:trip',
  kind: 'trip',
  role: 'setup',
  implemented: true,
  minTier: 'baseline_sapient',
  description: 'Universal native Athletics Trip to knock a hostile prone before allied/own Strikes.',
  isEligible: (ctx) => {
    if (ctx.actionsLeft < 1 || ctx.attacksMade > 0) return false;
    const hasTripWeapon = ctx.meleeWeapons.some((w) => w.traits.some((t) => t.toLowerCase() === 'trip'));
    if (!competentAt(ctx.actor, 'athletics')) return false;
    return hasTripWeapon || availableHands(ctx.actor) >= 1;
  },
  propose: (ctx) => {
    const margin = skillMargin(ctx.actor, 'athletics')!;
    const strike = ctx.nativeGeometry?.strike;
    const reach = bestMeleeReachFt(ctx.actor);
    const hasTripWeapon = ctx.meleeWeapons.some((w) => w.traits.some((t) => t.toLowerCase() === 'trip'));
    const candidates: EnemyThirdActionCandidate[] = [];
    for (const pc of ctx.sortedByDist) {
      if (hasCondition(pc, 'Prone')) continue;
      const legal = strike
        ? ordinaryAthleticsAvailable(ctx.virtualCombatants, ctx.actor.id, pc.id, 'trip', false, strike)
        : withinCreatureReach(ctx.actor, pc, reach) &&
          athleticsTargetSizeAllowed(ctx.actor, pc, 'trip') &&
          !checkCreatureLine(ctx.actor, pc, ctx.tileMap, reach, true).blocked;
      if (!legal) continue;

      const alliesAdjacent = ctx.allies.filter(
        (ally) => creatureDistanceFt(ally, pc) <= Math.max(5, meleeReachFt(ally)),
      ).length;
      // Alone, a Trip spends the turn's best attack for the actor's own benefit only: ask for a trip weapon or better odds.
      if (ctx.actionsLeft < 2 && alliesAdjacent === 0) continue;
      if (alliesAdjacent === 0 && !hasTripWeapon && margin < 3) continue;

      const competenceBonus = Math.min(5, margin * 1.1);
      const immediateScore =
        (11.0 + competenceBonus + Math.min(12, alliesAdjacent * 7)) *
        Math.max(0.8, ctx.weights.allyCoordination);
      candidates.push({
        hookId: 'builtin:trip',
        kind: 'trip',
        role: 'setup',
        decision: {
          type: 'third-action',
          targetId: pc.id,
          thirdActionHookId: 'builtin:trip',
          thirdAction: { kind: 'trip' },
        },
        cost: 1,
        immediateScore,
        isAttack: true,
        isProvoking: false,
        appliesDebuffToId: pc.id,
        preStrikeSynergyBonus: 6.5,
      });
    }
    candidates.sort((a, b) => b.immediateScore - a.immediateScore);
    return candidates.slice(0, 1);
  },
};

const shoveHook: EnemyThirdActionHook = {
  id: 'builtin:shove',
  kind: 'shove',
  role: 'reposition',
  implemented: true,
  minTier: 'baseline_sapient',
  description: 'Universal native Athletics Shove to push a hostile into a known team hazard or away from fragile allies.',
  isEligible: (ctx) => {
    if (ctx.actionsLeft < 1 || ctx.attacksMade > 1) return false;
    if (!competentAt(ctx.actor, 'athletics')) return false;
    const hasShoveWeapon = ctx.meleeWeapons.some((w) => w.traits.some((t) => t.toLowerCase() === 'shove'));
    return hasShoveWeapon || availableHands(ctx.actor) >= 1;
  },
  propose: (ctx) => {
    const strike = ctx.nativeGeometry?.strike;
    const reach = bestMeleeReachFt(ctx.actor);
    const knownHazards = getKnownHazardKeysForEnemy(ctx.battleMemory, ctx.tileMap, ctx.hazardsDisabled);
    const candidates: EnemyThirdActionCandidate[] = [];

    for (const pc of ctx.sortedByDist) {
      const legal = strike
        ? ordinaryAthleticsAvailable(ctx.virtualCombatants, ctx.actor.id, pc.id, 'shove', false, strike)
        : withinCreatureReach(ctx.actor, pc, reach) &&
          athleticsTargetSizeAllowed(ctx.actor, pc, 'shove') &&
          !checkCreatureLine(ctx.actor, pc, ctx.tileMap, reach, true).blocked;
      if (!legal) continue;

      // Check whether a 5 ft or 10 ft Shove pushes the target into a known team hazard or off somewhere high.
      let landsInHazard = false;
      for (const feet of [5, 10] as const) {
        const sim = settleRadialForcedMovement(
          ctx.virtualCombatants,
          ctx.actor.id,
          pc.id,
          { direction: 'away', feet },
          ctx.encounter,
          ctx.tileMap,
          { stopAtGroundConsequence: true },
        );
        if (sim.status !== 'moved') continue;
        const pushed = sim.state.find((c) => c.id === pc.id);
        if (pushed && footprintCells(pushed).some((cell) => knownHazards.has(tileKey(cell.x, cell.y))) || pushed && pushed.lastFall !== pc.lastFall && pushed.lastFall!.damage > 0) {
          landsInHazard = true;
          break;
        }
      }

      const protectsFragileAlly = ctx.allies.some(
        (ally) =>
          (ally.tactics === 'caster_support' || ally.tactics === 'ranged_skirmisher') &&
          creatureDistanceFt(ally, pc) <= 5,
      );

      if (!landsInHazard && (!protectsFragileAlly || ctx.attacksMade > 0)) continue;

      const immediateScore = landsInHazard
        ? (34.0 + (ctx.attacksMade === 0 ? 6.0 : 0)) * Math.max(0.9, ctx.weights.areaDiscipline)
        : 12.0 * Math.max(0.8, ctx.weights.allyCoordination);
      const insight: TacticalInsight | undefined = landsInHazard
        ? { kind: 'use_cover_or_hazard', priority: 10 }
        : undefined;

      candidates.push({
        hookId: 'builtin:shove',
        kind: 'shove',
        role: 'reposition',
        decision: {
          type: 'third-action',
          targetId: pc.id,
          thirdActionHookId: 'builtin:shove',
          thirdAction: { kind: 'shove' },
          ...(insight ? { tacticalInsight: insight } : {}),
        },
        cost: 1,
        immediateScore,
        isAttack: true,
        isProvoking: false,
        insight,
      });
    }
    candidates.sort((a, b) => b.immediateScore - a.immediateScore);
    return candidates.slice(0, 1);
  },
};

const grappleHook: EnemyThirdActionHook = {
  id: 'builtin:grapple',
  kind: 'grapple',
  role: 'setup',
  implemented: true,
  minTier: 'baseline_sapient',
  description: 'Universal native Athletics Grapple to lock down a mobile skirmisher, healer, or caster.',
  isEligible: (ctx) => {
    if (ctx.actionsLeft < 1 || ctx.attacksMade > 0) return false;
    const hasGrappleWeapon = ctx.meleeWeapons.some((w) => w.traits.some((t) => t.toLowerCase() === 'grapple'));
    if (!competentAt(ctx.actor, 'athletics')) return false;
    return hasGrappleWeapon || availableHands(ctx.actor) >= 1;
  },
  propose: (ctx) => {
    const margin = skillMargin(ctx.actor, 'athletics')!;
    const candidates: EnemyThirdActionCandidate[] = [];

    for (const pc of ctx.sortedByDist) {
      if (hasCondition(pc, 'Grabbed') || hasCondition(pc, 'Restrained')) continue;
      const facts = getEffectiveFactsForEnemy(ctx.battleMemory, ctx.actor.id, pc);
      const isPriorityLockdown =
        facts.witnessedHealer || facts.assumedCaster || facts.observedRangedWeapon;
      if (!isPriorityLockdown) continue;

      if (!grappleLegal(ctx, pc)) continue;

      const competenceBonus = Math.min(4.5, margin);
      const immediateScore =
        (16.5 + competenceBonus + (facts.witnessedHealer ? 4.0 : facts.assumedCaster ? 2.5 : 1.0)) *
        Math.max(0.8, ctx.weights.allyCoordination);
      candidates.push({
        hookId: 'builtin:grapple',
        kind: 'grapple',
        role: 'setup',
        decision: {
          type: 'third-action',
          targetId: pc.id,
          thirdActionHookId: 'builtin:grapple',
          thirdAction: { kind: 'grapple' },
        },
        cost: 1,
        immediateScore,
        isAttack: true,
        isProvoking: false,
        appliesDebuffToId: pc.id,
        preStrikeSynergyBonus: 5.5,
      });
    }
    candidates.sort((a, b) => b.immediateScore - a.immediateScore);
    return candidates.slice(0, 1);
  },
};

const disarmHook: EnemyThirdActionHook = {
  id: 'builtin:disarm',
  kind: 'disarm',
  role: 'setup',
  implemented: true,
  minTier: 'tactical',
  description: 'Universal native Athletics Disarm against a witnessed high-threat weapon user.',
  isEligible: (ctx) => {
    if (ctx.actionsLeft < 1 || ctx.attacksMade > 0) return false;
    if (!competentAt(ctx.actor, 'athletics')) return false;
    const hasDisarmWeapon = ctx.meleeWeapons.some((w) => w.traits.some((t) => t.toLowerCase() === 'disarm'));
    return hasDisarmWeapon || availableHands(ctx.actor) >= 1;
  },
  propose: (ctx) => {
    const margin = skillMargin(ctx.actor, 'athletics')!;
    const strike = ctx.nativeGeometry?.strike;
    const reach = bestMeleeReachFt(ctx.actor);
    const candidates: EnemyThirdActionCandidate[] = [];

    for (const pc of ctx.sortedByDist) {
      if (hasCondition(pc, 'Disarmed') || !targetHasDisarmableWeapon(pc)) continue;
      const facts = getEffectiveFactsForEnemy(ctx.battleMemory, ctx.actor.id, pc);
      const hasDisarmWeapon = ctx.meleeWeapons.some((w) => w.traits.some((t) => t.toLowerCase() === 'disarm'));
      if (!facts.witnessedReactiveStrike && !hasDisarmWeapon) continue;

      const legal = strike
        ? ordinaryAthleticsAvailable(ctx.virtualCombatants, ctx.actor.id, pc.id, 'disarm', false, strike)
        : withinCreatureReach(ctx.actor, pc, reach) &&
          !checkCreatureLine(ctx.actor, pc, ctx.tileMap, reach, true).blocked;
      if (!legal) continue;

      const competenceBonus = Math.min(5, margin);
      const immediateScore =
        (13.0 + competenceBonus + (facts.witnessedReactiveStrike ? 5.0 : 0) + (hasDisarmWeapon ? 2.5 : 0)) *
        Math.max(0.85, ctx.weights.allyCoordination);
      candidates.push({
        hookId: 'builtin:disarm',
        kind: 'disarm',
        role: 'setup',
        decision: {
          type: 'third-action',
          targetId: pc.id,
          thirdActionHookId: 'builtin:disarm',
          thirdAction: { kind: 'disarm' },
        },
        cost: 1,
        immediateScore,
        isAttack: true,
        isProvoking: false,
      });
    }
    candidates.sort((a, b) => b.immediateScore - a.immediateScore);
    return candidates.slice(0, 1);
  },
};

const recallKnowledgeHook: EnemyThirdActionHook = {
  id: 'builtin:recall-knowledge',
  kind: 'recall-knowledge',
  role: 'opener',
  implemented: true,
  minTier: 'tactical',
  description: 'Universal native Recall Knowledge to learn a party member weakness/save without sheet-peeking.',
  isEligible: (ctx) => {
    if (ctx.actionsLeft < 1) return false;
    const best = bestKnowledgeSkillForActor(ctx.actor);
    if (!best) return false;
    // Require an explicit knowledge skill on the creature statblock.
    if (ctx.actor.skills?.[best.skill] === undefined) return false;
    return best.modifier >= Math.max(6, ctx.actor.level + 5);
  },
  propose: (ctx) => {
    const strike = ctx.nativeGeometry?.strike;
    const hasSaveOrElementalAbilities = (ctx.actor.abilities ?? []).some(
      (ab) => Boolean(ab.saveType || (ab.damageType && !['slashing', 'piercing', 'bludgeoning'].includes(ab.damageType.toLowerCase()))),
    );
    // Open with Recall Knowledge when the actor has save/elemental abilities, or use it as a smart 3rd action.
    if (!hasSaveOrElementalAbilities && ctx.attacksMade < 2 && ctx.actionsLeft > 1) return [];

    const candidates: EnemyThirdActionCandidate[] = [];
    for (const pc of ctx.sortedByDist) {
      if (hasRecalledKnowledgeOnTarget(ctx.actor, pc.id)) continue;
      if (hasAnyObservedDefenseKnowledge(ctx, pc)) continue;
      const legal = strike
        ? ordinaryRecallKnowledgeAvailable(ctx.virtualCombatants, ctx.actor.id, pc.id, strike)
        : !checkCreatureLine(ctx.actor, pc, ctx.tileMap).blocked;
      if (!legal) continue;

      const immediateScore =
        (hasSaveOrElementalAbilities && ctx.attacksMade === 0 ? 15.5 : 12.2) *
        Math.max(0.85, ctx.weights.saveAndDamageReasoning);
      candidates.push({
        hookId: 'builtin:recall-knowledge',
        kind: 'recall-knowledge',
        role: 'opener',
        decision: {
          type: 'third-action',
          targetId: pc.id,
          thirdActionHookId: 'builtin:recall-knowledge',
          thirdAction: { kind: 'recall-knowledge' },
        },
        cost: 1,
        immediateScore,
        isAttack: false,
        isProvoking: false,
      });
    }
    candidates.sort((a, b) => b.immediateScore - a.immediateScore);
    return candidates.slice(0, 1);
  },
};

const battleMedicineHook: EnemyThirdActionHook = {
  id: 'builtin:battle-medicine',
  kind: 'battle-medicine',
  role: 'finisher',
  implemented: true,
  minTier: 'tactical',
  description: 'Universal native Battle Medicine on an adjacent injured sapient ally or self.',
  isEligible: (ctx) => ctx.actionsLeft >= 1 && ownsNativeBattleMedicine(ctx.actor),
  propose: (ctx) => {
    const strike = ctx.nativeGeometry?.strike;
    const round = ctx.round ?? strike?.round ?? 1;
    const medicineMod = explicitSkillMod(ctx.actor, 'medicine') ?? ctx.actor.skills?.medicine ?? 0;
    const patients: Combatant[] = [...ctx.allies, ctx.actor];
    const candidates: EnemyThirdActionCandidate[] = [];

    for (const patient of patients) {
      if (patient.defeated || patient.currentHp <= 0 || patient.maxHp <= 0) continue;
      const hpRatio = patient.currentHp / patient.maxHp;
      if (hpRatio > 0.72) continue;

      const preview = previewBattleMedicine(ctx.actor, patient, ctx.tileMap, round, strike?.nowSeconds);
      if (!preview.ok || preview.tiers.length === 0) continue;

      // Pick highest legal DC where average roll (10 + mod) meets DC, fallback to lowest tier.
      const chosenTier =
        [...preview.tiers].reverse().find((t) => medicineMod + 10 >= t.dc) ?? preview.tiers[0];
      const leaderBonus = patient.level > ctx.actor.level ? 4.5 : 0;
      const immediateScore =
        (19.0 + (1 - hpRatio) * 18.0 + leaderBonus) * Math.max(0.8, ctx.weights.allyCoordination);

      candidates.push({
        hookId: 'builtin:battle-medicine',
        kind: 'battle-medicine',
        role: 'finisher',
        decision: {
          type: 'third-action',
          targetId: patient.id,
          thirdActionHookId: 'builtin:battle-medicine',
          thirdAction: { kind: 'battle-medicine', params: { dc: chosenTier.dc } },
        },
        cost: 1,
        immediateScore,
        isAttack: false,
        isProvoking: true,
      });
    }
    candidates.sort((a, b) => b.immediateScore - a.immediateScore);
    return candidates.slice(0, 1);
  },
};

/** An animal acts on instinct, not calculation: a one-in-four threat display or feint is worth a try. */
const ANIMAL_BLUFF_MARGIN = -5;

/**
 * Threat displays, feints, grapples and hiding for animals, which do not use the sapient turn
 * planner. Returns nothing when the animal simply attacks or closes in, its likeliest
 * choice; better odds make a skill action more frequent. Demoralize counts the penalty
 * for sharing no language, and an unlisted skill is rolled untrained. A Strike always
 * remains affordable after a setup, and an animal whose Strikes Grab does not Grapple.
 */
export function chooseAnimalSkillAction(
  ctx: SkillActionContext & Pick<EnemyThirdActionHookContext, 'sortedByDist' | 'meleeWeapons'>,
  random?: () => number,
): EnemyDecision | undefined {
  const { actor, sortedByDist } = ctx;
  const traits = actor.traits?.map((t) => t.toLowerCase()) ?? [];
  if (!traits.includes('animal') || traits.includes('swarm')) return undefined;
  const opening = actor.attacksThisTurn === 0 && actor.actionsRemaining >= 2;
  const lastBite = actor.attacksThisTurn >= 2;
  const strike = ctx.nativeGeometry?.strike;
  const reach = bestMeleeReachFt(actor);
  const preyInReach = sortedByDist.some((pc) => withinCreatureReach(actor, pc, reach));
  // Lie in wait with a last action, or strike from hiding at prey already in reach.
  const hiding = preyInReach ? lastBite || (opening && actor.actionsRemaining >= 3) : actor.actionsRemaining === 1;
  if (!opening && !lastBite && !hiding) return undefined;

  const choices: ScoredChoice<EnemyDecision | undefined>[] = [{ value: undefined, score: 3 }];
  const offer = (kind: 'demoralize' | 'feint' | 'grapple' | 'hide', margin: number, minimum: number, targets?: Combatant[]) => {
    if (margin < minimum || targets?.length === 0) return;
    choices.push({
      value: { type: 'third-action', ...(targets ? { targetId: targets[0].id } : {}), thirdActionHookId: `builtin:${kind}`, thirdAction: { kind } },
      score: Math.min(3, 1 + margin * 0.4),
    });
  };

  // Growl before closing in, or in place of the worst bite.
  const fear = skillMargin(actor, 'intimidation', true);
  const cowed = sortedByDist.some((pc) => actor.demoralizedTargetIds?.includes(pc.id) && hasCondition(pc, 'Frightened'));
  if (fear !== undefined && !cowed && (lastBite || actor.actionsRemaining >= 3)) {
    for (const pc of sortedByDist) {
      if (hasCondition(pc, 'Frightened') || !demoralizeLegal(ctx, pc)) continue;
      offer('demoralize', fear + demoralizeLanguagePenalty(ctx.virtualCombatants, actor, pc), ANIMAL_BLUFF_MARGIN, [pc]);
      break;
    }
  }
  if (opening && ctx.meleeWeapons.length > 0) {
    const bluff = skillMargin(actor, 'deception', true);
    if (bluff !== undefined && bluff >= ANIMAL_BLUFF_MARGIN) {
      offer('feint', bluff, ANIMAL_BLUFF_MARGIN, sortedByDist.filter((pc) =>
        !isOffGuardAgainst(pc, actor, ctx.virtualCombatants, true).offGuard && feintLegal(ctx, pc)));
    }
    if (competentAt(actor, 'athletics') && availableHands(actor) >= 1 && !ctx.meleeWeapons.some((w) => isReviewedGrabWeapon(w.id)) &&
      !sortedByDist.some((pc) => (hasCondition(pc, 'Grabbed') || hasCondition(pc, 'Restrained')) && grappleLegal(ctx, pc))) {
      offer('grapple', skillMargin(actor, 'athletics')!, 0, sortedByDist.filter((pc) => grappleLegal(ctx, pc)));
    }
  }
  if (hiding && strike && competentAt(actor, 'stealth') && sortedByDist.some((pc) => !unseenStateFor(actor, pc)) &&
    ordinaryHideAvailable(ctx.virtualCombatants, actor.id, strike)) {
    offer('hide', skillMargin(actor, 'stealth')!, 0);
  }
  return choices.length > 1 ? chooseEnemyOption(choices, 4.5, random) : undefined;
}

const retortHook: EnemyThirdActionHook = {
  id: 'builtin:retort',
  kind: 'retort',
  role: 'defensive',
  implemented: true,
  minTier: 'baseline_sapient',
  description: 'Answers a Bon Mot to end its penalty.',
  isEligible: (ctx) => ctx.actionsLeft >= 1 && retortWorth(ctx.actor) > 0,
  propose: (ctx) => [{
    hookId: 'builtin:retort',
    kind: 'retort',
    role: 'defensive',
    decision: { type: 'third-action', thirdActionHookId: 'builtin:retort', thirdAction: { kind: 'retort' } },
    cost: 1,
    immediateScore: 7 + 1.5 * retortWorth(ctx.actor) + (ctx.attacksMade >= 2 ? 3.5 : 0),
    isAttack: false,
    isProvoking: false,
  }],
};

export const BUILTIN_TACTICAL_THIRD_ACTION_HOOKS: readonly EnemyThirdActionHook[] = [
  demoralizeHook,
  feintHook,
  takeCoverHook,
  hideHook,
  seekHook,
  aidHook,
  tripHook,
  shoveHook,
  grappleHook,
  disarmHook,
  recallKnowledgeHook,
  battleMedicineHook,
  retortHook,
];

let registered = false;

/**
 * Idempotently register all 10 live universal third-action hooks into the
 * `enemyTurnPlanner.ts` registry (superseding the `pending:*` placeholders).
 */
export function ensureEnemyThirdActionHooksRegistered(): void {
  if (registered) return;
  registered = true;
  for (const hook of BUILTIN_TACTICAL_THIRD_ACTION_HOOKS) {
    registerEnemyThirdActionHook(hook);
  }
}

// Auto-register on module load so importing `enemyAI.ts` activates all hooks immediately.
ensureEnemyThirdActionHooksRegistered();
