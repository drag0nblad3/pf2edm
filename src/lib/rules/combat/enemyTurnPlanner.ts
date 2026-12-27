/**
 * Bounded multi-action 3-action turn planner for sapient enemies.
 *
 * Evaluates ordered 1-, 2-, and 3-action combinations across the enemy's
 * remaining actions using a lightweight virtual projection (position, MAP,
 * actions remaining, shield state, debuff-before-Strike synergy, Step before
 * provoking actions, Stride-into-AoE angle, team hazard avoidance, cover, and
 * extensible third-action hooks).
 *
 * Returns only the FIRST action of the highest-scoring legal sequence so
 * Pathfinder 2e combat can settle one action at a time (preserving reactions,
 * critical hits, Knockdowns, and checkpoint replay), then naturally re-plans
 * on the remaining actions.
 */
import {lensDistanceFt} from './distortionLens';
import type {
  Combatant,
  CombatEncounterData,
  DarknessZone,
  EnemyAbility,
  GridTile,
  MapLightSource,
  WeaponAttack,
} from '../../../types/pf2e';
import type { GroundGeometry } from '../integration/groundMovement';
import { planMonsterSpellTargets } from '../integration/monsterSpellTargeting';
import { canEnemyReload } from '../integration/equipmentActions';
import { hasCondition } from './conditionState';
import { isFlankedBy } from './defensiveGeometry';
import {
  areaAimAcceptable,
  debuffTarget,
  enemyAbilityIssue,
} from './enemyAbilityLimits';
import {
  getEffectiveFactsForEnemy,
  getKnownHazardKeysForEnemy,
  type EnemyBattleMemory,
} from './enemyBattleMemory';
import {
  chooseEnemyOption,
  scoreEnemyTarget,
  type EnemyAIProfile,
  type ScoredChoice,
} from './enemyCognition';
import {
  effectiveTacticalWeights,
  evaluateAbilityTacticalScore,
  evaluateDestinationTacticalDelta,
  evaluateTargetTacticalBonus,
  evaluateWeaponForTarget,
  type TacticalInsight,
  type TacticalWeights,
} from './enemyTacticalAppraisal';
import {
  creatureDistanceFt,
  getTileElevationFt,
  tileKey,
  withinCreatureReach,
} from './gridGeometry';
import { computeReachableCells, enemyMovementCells } from './reachability';
import { meleeReachFt } from './sizeEffects';
import { checkCreatureLine, getTargetVisibilityState } from './visibility';
import { reviewedPackAttack } from '../integration/packAnimals';
import { countAlliesWithMeleeReach } from '../integration/meleeReach';
import type { EnemyDecision } from './enemyAI';

/**
 * Semantic categories for modular third-action / tactical-action hooks.
 * Built-in hooks (`raise-shield`, `step`) execute through universal native
 * actions today. Planned categories (`demoralize`, `feint`, `take-cover`,
 * `hide`, `seek`, `aid`, `trip`, `shove`, `grapple`, `disarm`,
 * `recall-knowledge`, `battle-medicine`) provide typed extension slots that
 * plug straight into the 3-action sequence scorer once their universal native
 * `ActionRequest` builders are finished.
 */
export type EnemyThirdActionKind =
  | 'raise-shield'
  | 'step'
  | 'demoralize'
  | 'feint'
  | 'take-cover'
  | 'hide'
  | 'seek'
  | 'aid'
  | 'trip'
  | 'shove'
  | 'grapple'
  | 'disarm'
  | 'recall-knowledge'
  | 'battle-medicine'
  | 'custom';

export type EnemyThirdActionSequenceRole =
  | 'opener'
  | 'setup'
  | 'finisher'
  | 'defensive'
  | 'reposition';

export interface EnemyThirdActionHookContext {
  /** Virtual actor state at this step in the multi-action plan. */
  actor: Combatant;
  /** Full combatant list reflecting the actor's projected position. */
  virtualCombatants: Combatant[];
  livePcs: Combatant[];
  sortedByDist: Combatant[];
  nearestPc: Combatant;
  allies: Combatant[];
  encounter: CombatEncounterData;
  tileMap: Map<string, GridTile>;
  profile: EnemyAIProfile;
  weights: TacticalWeights;
  round?: number;
  battleMemory?: EnemyBattleMemory;
  nativeGeometry?: GroundGeometry;
  meleeWeapons: WeaponAttack[];
  rangedWeapon?: WeaponAttack;
  hazardsDisabled?: boolean;
  actionsLeft: number;
  attacksMade: number;
  shieldRaised: boolean;
  steppedOrMoved: boolean;
  /** Hook IDs already chosen earlier in this planned sequence. */
  usedHookIds: ReadonlySet<string>;
  /** Target IDs projected to have lowered defenses earlier in this planned sequence. */
  debuffedTargetIds: ReadonlySet<string>;
  /** Hostile currently threatening this actor with a witnessed Reactive Strike. */
  reactionThreat?: Combatant;
  /** Penalty applied to provoking actions while inside reactionThreat's reach. */
  provokePenalty: number;
}

export interface EnemyThirdActionCandidate {
  /** Stable hook identifier (used to avoid repeating non-repeatable hooks in one turn). */
  hookId: string;
  kind: EnemyThirdActionKind;
  role: EnemyThirdActionSequenceRole;
  /** Legal EnemyDecision emitted when this candidate opens the winning sequence. */
  decision: EnemyDecision;
  /** Action cost (typically 1). */
  cost: number;
  /** Tactical utility score before continuation synergy. */
  immediateScore: number;
  /** True if the action carries the Attack trait (advances MAP). */
  isAttack?: boolean;
  /** True if the action provokes Reactive Strike / movement / manipulate reactions. */
  isProvoking?: boolean;
  /** Optional target whose defenses are lowered for subsequent Strikes in this turn (e.g. Demoralize, Feint, Trip). */
  appliesDebuffToId?: string;
  /** Optional custom pre-Strike synergy bonus granted to follow-up Strikes against appliesDebuffToId. */
  preStrikeSynergyBonus?: number;
  /** True if this action raises the actor's shield in virtual projection. */
  raisesShield?: boolean;
  /** Optional projected position if this action repositions the actor. */
  newPos?: { x: number; y: number; zFt: number };
  /** Allow the planner to evaluate this hook more than once in the same turn. */
  repeatable?: boolean;
  /** Optional tactical insight for shared-language combat barks. */
  insight?: TacticalInsight;
}

export interface EnemyThirdActionHook {
  /** Stable unique identifier (e.g. 'builtin:raise-shield', 'pending:demoralize'). */
  id: string;
  kind: EnemyThirdActionKind;
  role: EnemyThirdActionSequenceRole;
  /**
   * True only when enemies have a finished universal native execution path for
   * this action. Unimplemented hooks remain registered as documented extension
   * points and are skipped during planning until enabled.
   */
  implemented: boolean;
  /** Minimum cognition tier required to consider this action (defaults to 'baseline_sapient'). */
  minTier?: TacticalWeights['tier'];
  /** Short human-readable note for diagnostics and future native wiring. */
  description?: string;
  /** Optional cheap pre-check before proposing candidates. */
  isEligible?: (ctx: EnemyThirdActionHookContext) => boolean;
  /** Propose 0..N scored candidates at this point in the turn sequence. */
  propose: (ctx: EnemyThirdActionHookContext) => EnemyThirdActionCandidate[];
}

export interface EnemyTurnPlanParams {
  enemy: Combatant;
  allCombatants: Combatant[];
  livePcs: Combatant[];
  allies: Combatant[];
  encounter: CombatEncounterData;
  tileMap: Map<string, GridTile>;
  profile: EnemyAIProfile;
  round?: number;
  lightSources: MapLightSource[];
  darknessZones: DarknessZone[];
  nativeGeometry?: GroundGeometry;
  meleeWeapons: WeaponAttack[];
  rangedWeapon?: WeaponAttack;
  rangedPreferredFt: number;
  rangedMaxRangeFt: number;
  preferredSpacingFt: number;
  battleMemory?: EnemyBattleMemory;
  random: () => number;
  hazardsDisabled?: boolean;
  /** Optional per-call extra third-action hooks (useful for tests or scenario-specific native actions). */
  extraThirdActionHooks?: readonly EnemyThirdActionHook[];
}

interface CandidateStep {
  decision: EnemyDecision;
  cost: number;
  immediateScore: number;
  isAttack: boolean;
  isProvoking: boolean;
  appliesDebuffToId?: string;
  preStrikeSynergyBonus?: number;
  raisesShield?: boolean;
  reloadsWeaponId?: string;
  newPos?: { x: number; y: number; zFt: number };
  usedHookId?: string;
  insight?: TacticalInsight;
}

interface VirtualState {
  actor: Combatant;
  actionsLeft: number;
  attacksMade: number;
  usedAbilityIndices: Set<number>;
  usedHookIds: Set<string>;
  debuffedTargetIds: Set<string>;
  debuffSynergyBonusByTarget: Map<string, number>;
  shieldRaised: boolean;
  rangedLoaded: boolean;
  steppedOrMoved: boolean;
  raisedShieldThisPlan: boolean;
}

const TIER_RANK: Record<TacticalWeights['tier'], number> = {
  mindless: 0,
  instinctive: 1,
  baseline_sapient: 2,
  tactical: 3,
  brilliant: 4,
};

export function canEnemyRaiseShield(enemy: Combatant): boolean {
  return Boolean(
    enemy.shield &&
      enemy.shieldHeld !== false &&
      enemy.shield.currentHp>(enemy.shield.brokenThreshold??Math.floor(enemy.shield.maxHp/2)) &&
      enemy.shield.currentHp > 0 &&
      !hasCondition(enemy, 'Shield Raised'),
  );
}

const raiseShieldHook: EnemyThirdActionHook = {
  id: 'builtin:raise-shield',
  kind: 'raise-shield',
  role: 'defensive',
  implemented: true,
  minTier: 'baseline_sapient',
  description: 'Universal native Raise a Shield (1 action, non-provoking +AC).',
  isEligible: (ctx) => !ctx.shieldRaised && ctx.actionsLeft >= 1 && canEnemyRaiseShield(ctx.actor),
  propose: (ctx) => {
    const threatNearby = ctx.livePcs.some((pc) => {
      const f = getEffectiveFactsForEnemy(ctx.battleMemory, ctx.actor.id, pc);
      return (
        creatureDistanceFt(ctx.actor, pc) <= 15 ||
        f.observedRangedWeapon ||
        f.assumedCaster
      );
    });
    if (!threatNearby) return [];
    const shieldBonus =
      (ctx.actor.shield?.acBonus ?? 2) * 4.8 +
      (isFlankedBy(ctx.actor, ctx.nearestPc, ctx.virtualCombatants) ? 4 : 0);
    return [
      {
        hookId: 'builtin:raise-shield',
        kind: 'raise-shield',
        role: 'defensive',
        decision: { type: 'raise-shield', thirdActionHookId: 'builtin:raise-shield' },
        cost: 1,
        immediateScore: shieldBonus * Math.max(0.7, ctx.weights.reactionCaution),
        isAttack: false,
        isProvoking: false,
        raisesShield: true,
      },
    ];
  },
};

const stepHook: EnemyThirdActionHook = {
  id: 'builtin:step',
  kind: 'step',
  role: 'reposition',
  implemented: true,
  minTier: 'baseline_sapient',
  description: 'Universal native Step (1 action, 5 ft, does not trigger Reactive Strike).',
  isEligible: (ctx) => ctx.actionsLeft >= 1 && !ctx.steppedOrMoved && ctx.actor.speedFt > 0,
  propose: (ctx) => {
    const {
      actor,
      encounter,
      tileMap,
      virtualCombatants,
      battleMemory,
      hazardsDisabled,
      livePcs,
      allies,
      meleeWeapons,
      rangedWeapon,
      nearestPc,
      profile,
      weights,
      round,
      reactionThreat,
    } = ctx;

    const stepReachable = computeReachableCells(actor, encounter, tileMap, virtualCombatants, 'step');
    const knownHazards = getKnownHazardKeysForEnemy(battleMemory, tileMap, hazardsDisabled);
    const currentlyFlanked = livePcs.some((pc) => isFlankedBy(actor, pc, virtualCombatants));
    const currentInCover = tileMap.get(tileKey(actor.x, actor.y))?.terrain === 'cover';
    const meleeWeapon = meleeWeapons[0];
    const currentDestEval = evaluateDestinationTacticalDelta({
      enemy: actor,
      cx: actor.x,
      cy: actor.y,
      cz: actor.zFt,
      nearestPc,
      hostiles: livePcs,
      allies,
      allCombatants: virtualCombatants,
      tileMap,
      profile,
      memory: battleMemory,
      meleeWeapon,
      rangedWeapon,
      round,
      hazardsDisabled,
    });

    const stepOptions: EnemyThirdActionCandidate[] = [];
    for (const [k] of stepReachable.entries()) {
      const [sx, sy] = k.split(',').map(Number);
      if (sx === actor.x && sy === actor.y) continue;
      if (knownHazards.has(k)) continue;
      const sz = getTileElevationFt(sx, sy, tileMap);
      const virtualMoved: Combatant = { ...actor, x: sx, y: sy, zFt: sz };
      const nextCombatants = virtualCombatants.map((c) => (c.id === actor.id ? virtualMoved : c));

      let stepValue = 0;
      let stepInsight: TacticalInsight | undefined;

      // Leaving witnessed Reactive Strike reach safely via Step
      if (reactionThreat && !insideWitnessedReactiveReach(virtualMoved, livePcs, battleMemory)) {
        stepValue += 14 * weights.reactionCaution;
        stepInsight = { kind: 'avoid_reach_reaction', targetId: reactionThreat.id, priority: 18 };
      }

      // Breaking a flank safely
      const flankedAfter = livePcs.some((pc) => isFlankedBy(virtualMoved, pc, nextCombatants));
      if (currentlyFlanked && !flankedAfter) {
        stepValue += 10.5 * Math.max(0.5, weights.reactionCaution);
      }

      // Stepping into a flank with an ally
      if (meleeWeapon) {
        const reach = meleeReachFt(virtualMoved, meleeWeapon);
        const nowFlanking = livePcs.find(
          (pc) =>
            withinCreatureReach(virtualMoved, pc, reach) &&
            isFlankedBy(pc, virtualMoved, nextCombatants) &&
            !isFlankedBy(pc, actor, virtualCombatants),
        );
        if (nowFlanking) {
          stepValue += 7.5 * Math.max(0.5, weights.allyCoordination);
          if (!stepInsight) {
            stepInsight = { kind: 'coordinate_flank', targetId: nowFlanking.id, priority: 10 };
          }
        }
      }

      // Stepping back after attacking (3rd-action kiting to force a melee PC to spend an action closing)
      const nearestThreatReach = Math.max(
        5,
        getEffectiveFactsForEnemy(battleMemory, actor.id, nearestPc).observedReachFt,
      );
      if (
        ctx.attacksMade > 0 &&
        ctx.actionsLeft === 1 &&
        creatureDistanceFt(virtualMoved, nearestPc) > nearestThreatReach &&
        creatureDistanceFt(actor, nearestPc) <= nearestThreatReach
      ) {
        stepValue += 7.2 * weights.reactionCaution;
      }

      // Stepping into adjacent low cover against observed ranged/caster foes
      const destTile = tileMap.get(k);
      if (!currentInCover && destTile?.terrain === 'cover') {
        const rangedThreat = livePcs.some((pc) => {
          const f = getEffectiveFactsForEnemy(battleMemory, actor.id, pc);
          return f.observedRangedWeapon || f.assumedCaster;
        });
        if (rangedThreat) {
          stepValue += 8.5 * weights.reactionCaution;
          if (!stepInsight) stepInsight = { kind: 'use_cover_or_hazard', priority: 9 };
        }
      }

      const destEval = evaluateDestinationTacticalDelta({
        enemy: actor,
        cx: sx,
        cy: sy,
        cz: sz,
        nearestPc,
        hostiles: livePcs,
        allies,
        allCombatants: virtualCombatants,
        tileMap,
        profile,
        memory: battleMemory,
        meleeWeapon,
        rangedWeapon,
        round,
        hazardsDisabled,
      });
      stepValue += (destEval.scoreDelta - currentDestEval.scoreDelta) * 0.35;
      if (!stepInsight && destEval.insight) stepInsight = destEval.insight;

      if (stepValue > 2.5) {
        stepOptions.push({
          hookId: 'builtin:step',
          kind: 'step',
          role: 'reposition',
          decision: {
            type: 'move',
            moveMode: 'step',
            destX: sx,
            destY: sy,
            thirdActionHookId: 'builtin:step',
            ...(stepInsight ? { tacticalInsight: stepInsight } : {}),
          },
          cost: 1,
          immediateScore: stepValue,
          isAttack: false,
          isProvoking: false,
          newPos: { x: sx, y: sy, zFt: sz },
          insight: stepInsight,
        });
      }
    }

    stepOptions.sort((a, b) => b.immediateScore - a.immediateScore);
    return stepOptions.slice(0, 2);
  },
};

function createPendingThirdActionHook(
  kind: Exclude<EnemyThirdActionKind, 'raise-shield' | 'step' | 'custom'>,
  role: EnemyThirdActionSequenceRole,
  minTier: TacticalWeights['tier'],
  description: string,
): EnemyThirdActionHook {
  return {
    id: `pending:${kind}`,
    kind,
    role,
    implemented: false,
    minTier,
    description,
    propose: () => [],
  };
}

/**
 * Planned third-action hooks waiting on finished universal native enemy
 * ActionRequests. Registering an implemented hook with the same ID (or a new
 * ID) via `registerEnemyThirdActionHook` activates it immediately across the
 * multi-action planner without modifying planner internals.
 */
const PLANNED_THIRD_ACTION_HOOKS: EnemyThirdActionHook[] = [
  createPendingThirdActionHook(
    'demoralize',
    'setup',
    'baseline_sapient',
    'Planned hook: Intimidation Demoralize (Frightened setup before Strikes or 3rd-action debuff).',
  ),
  createPendingThirdActionHook(
    'feint',
    'setup',
    'tactical',
    'Planned hook: Deception Feint (off-guard setup before melee Strikes).',
  ),
  createPendingThirdActionHook(
    'take-cover',
    'defensive',
    'baseline_sapient',
    'Planned hook: Take Cover behind terrain/shield as a defensive 3rd action.',
  ),
  createPendingThirdActionHook(
    'hide',
    'defensive',
    'tactical',
    'Planned hook: Stealth Hide after ranged Strike or while in cover/concealment.',
  ),
  createPendingThirdActionHook(
    'seek',
    'opener',
    'baseline_sapient',
    'Planned hook: Perception Seek against hidden/undetected party members.',
  ),
  createPendingThirdActionHook(
    'aid',
    'finisher',
    'tactical',
    'Planned hook: Prepare to Aid a higher-priority ally attack or maneuver.',
  ),
  createPendingThirdActionHook(
    'trip',
    'setup',
    'baseline_sapient',
    'Planned hook: Athletics Trip to knock a hostile prone before allied/own Strikes.',
  ),
  createPendingThirdActionHook(
    'shove',
    'reposition',
    'baseline_sapient',
    'Planned hook: Athletics Shove to push a hostile into a known team hazard or off elevation.',
  ),
  createPendingThirdActionHook(
    'grapple',
    'setup',
    'baseline_sapient',
    'Planned hook: Athletics Grapple to lock down a mobile skirmisher or caster.',
  ),
  createPendingThirdActionHook(
    'disarm',
    'setup',
    'tactical',
    'Planned hook: Athletics Disarm against a witnessed high-threat weapon user.',
  ),
  createPendingThirdActionHook(
    'recall-knowledge',
    'opener',
    'tactical',
    'Planned hook: Recall Knowledge to learn a party member weakness/save without sheet-peeking.',
  ),
  createPendingThirdActionHook(
    'battle-medicine',
    'finisher',
    'tactical',
    'Planned hook: Battle Medicine on an injured sapient ally.',
  ),
];

let thirdActionHookRegistry: Map<string, EnemyThirdActionHook> | undefined;

function getThirdActionHookRegistry(): Map<string, EnemyThirdActionHook> {
  if (!thirdActionHookRegistry) {
    thirdActionHookRegistry = new Map<string, EnemyThirdActionHook>();
    for (const hook of [raiseShieldHook, stepHook, ...PLANNED_THIRD_ACTION_HOOKS]) {
      thirdActionHookRegistry.set(hook.id, hook);
    }
  }
  return thirdActionHookRegistry;
}

/**
 * Register or replace an enemy third-action hook in the global planner registry.
 * Returns an unregister callback (restoring any previously replaced hook).
 */
export function registerEnemyThirdActionHook(hook: EnemyThirdActionHook): () => void {
  const reg = getThirdActionHookRegistry();
  const previous = reg.get(hook.id);
  const pendingId = `pending:${hook.kind}`;
  const supersededPending =
    hook.implemented && hook.id !== pendingId ? reg.get(pendingId) : undefined;
  if (supersededPending && !supersededPending.implemented) {
    reg.delete(pendingId);
  }
  reg.set(hook.id, hook);
  return () => {
    if (previous) reg.set(hook.id, previous);
    else reg.delete(hook.id);
    if (supersededPending && !supersededPending.implemented) {
      reg.set(pendingId, supersededPending);
    }
  };
}

/**
 * Inspect registered third-action hooks (defaults to all hooks, including
 * unimplemented extension points so tooling and tests can verify coverage).
 */
export function listEnemyThirdActionHooks(options?: {
  includeUnimplemented?: boolean;
}): readonly EnemyThirdActionHook[] {
  const includeUnimplemented = options?.includeUnimplemented ?? true;
  const hooks = [...getThirdActionHookRegistry().values()];
  return includeUnimplemented ? hooks : hooks.filter((h) => h.implemented);
}

function isAgileWeapon(weapon: WeaponAttack): boolean {
  return (weapon.traits ?? []).some((t) => t.toLowerCase() === 'agile');
}

function mapPenaltyMultiplier(attacksMade: number, agile: boolean): number {
  if (attacksMade <= 0) return 1.0;
  if (attacksMade === 1) return agile ? 0.68 : 0.6;
  return agile ? 0.34 : 0.25;
}

function insideWitnessedReactiveReach(
  actor: Combatant,
  hostiles: readonly Combatant[],
  memory: EnemyBattleMemory | undefined,
): Combatant | undefined {
  for (const h of hostiles) {
    const facts = getEffectiveFactsForEnemy(memory, actor.id, h);
    if (
      facts.witnessedReactiveStrike &&
      creatureDistanceFt(actor, h) <= Math.max(5, facts.observedReachFt)
    ) {
      return h;
    }
  }
  return undefined;
}

function collectActiveHooks(
  extraHooks: readonly EnemyThirdActionHook[] | undefined,
): EnemyThirdActionHook[] {
  const reg = getThirdActionHookRegistry();
  if (!extraHooks || extraHooks.length === 0) {
    return [...reg.values()].filter((h) => h.implemented);
  }
  const merged = new Map<string, EnemyThirdActionHook>(reg);
  for (const h of extraHooks) merged.set(h.id, h);
  return [...merged.values()].filter((h) => h.implemented);
}

function generateCandidateSteps(
  state: VirtualState,
  params: EnemyTurnPlanParams,
  isRoot: boolean,
  activeHooks: readonly EnemyThirdActionHook[],
): CandidateStep[] {
  const {
    allCombatants,
    livePcs,
    allies,
    encounter,
    tileMap,
    profile,
    round,
    lightSources,
    darknessZones,
    nativeGeometry,
    meleeWeapons,
    rangedWeapon,
    rangedPreferredFt,
    rangedMaxRangeFt,
    preferredSpacingFt,
    battleMemory,
    hazardsDisabled,
  } = params;

  const actor = state.actor;
  const weights = effectiveTacticalWeights(profile, battleMemory, actor.id, round);
  const steps: CandidateStep[] = [];
  const sortedByDist = [...livePcs].sort(
    (a, b) => creatureDistanceFt(actor, a) - creatureDistanceFt(actor, b),
  );
  const nearestPc = sortedByDist[0];
  if (!nearestPc) return steps;

  const reactionThreat = insideWitnessedReactiveReach(actor, livePcs, battleMemory);
  const provokePenalty = reactionThreat ? 26 * weights.reactionCaution : 0;
  const canAttack = state.attacksMade < profile.attackLimit;
  const virtualCombatants = allCombatants.map((c) => (c.id === actor.id ? actor : c));

  // 1. Abilities (spells, AoEs, debuffs) — save-based abilities remain eligible even after a Strike
  if (actor.abilities && actor.abilities.length > 0) {
    const abilityCandidates: CandidateStep[] = [];
    for (let i = 0; i < actor.abilities.length; i++) {
      if (state.usedAbilityIndices.has(i)) continue;
      const ab: EnemyAbility = actor.abilities[i];
      if(nativeGeometry?.nativeSaveAbilityIndices?.includes(i))continue;
      if (typeof ab.actions !== 'number' || ab.actions > state.actionsLeft) continue;

      if (ab.type === 'spell' && ab.spell) {
        if(ab.spell.isInnate&&!ab.spell.isCantrip&&ab.spell.publishedSpellSourceId)continue;
        if (ab.spell.isSpellAttack && !canAttack) continue;
        const plan = planMonsterSpellTargets(actor, ab.spell, virtualCombatants, encounter, tileMap);
        const targetId = plan?.aimTargetId ?? plan?.targets[0]?.id;
        if (plan && !enemyAbilityIssue(actor, ab, i, encounter.id, round ?? 1, targetId)) {
          const scored = evaluateAbilityTacticalScore(actor, ab, plan.targets, allies, profile, battleMemory, round);
          const isProvoking = true; // Manipulate trait on spells typically provokes Reactive Strike
          const mapMult = ab.spell.isSpellAttack ? mapPenaltyMultiplier(state.attacksMade, false) : 1.0;
          abilityCandidates.push({
            decision: {
              type: 'ability',
              abilityIndex: i,
              targetId,
              ...(scored.insight ? { tacticalInsight: scored.insight } : {}),
            },
            cost: ab.actions,
            immediateScore: (14 + scored.score) * mapMult - provokePenalty,
            isAttack: Boolean(ab.spell.isSpellAttack),
            isProvoking,
            insight: scored.insight,
          });
        }
      } else if (ab.type === 'aoe') {
        let bestAoe: CandidateStep | undefined;
        for (const pc of sortedByDist) {
          if (creatureDistanceFt(actor, pc) > (ab.rangeFt ?? 25)) continue;
          if (!areaAimAcceptable(actor, ab, pc, virtualCombatants)) continue;
          if (enemyAbilityIssue(actor, ab, i, encounter.id, round ?? 1, pc.id)) continue;
          const center = ab.areaShape === 'emanation' ? actor : pc;
          const radius = ab.areaRadiusFt ?? 0;
          const caught = radius > 0 ? livePcs.filter((t) => creatureDistanceFt(center, t) <= radius) : [pc];
          const scored = evaluateAbilityTacticalScore(
            actor,
            ab,
            caught.length ? caught : [pc],
            allies,
            profile,
            battleMemory,
            round,
          );
          const cand: CandidateStep = {
            decision: {
              type: 'ability',
              abilityIndex: i,
              targetId: pc.id,
              ...(scored.insight ? { tacticalInsight: scored.insight } : {}),
            },
            cost: ab.actions,
            immediateScore: 15 + scored.score - (ab.areaShape === 'emanation' ? 0 : provokePenalty * 0.4),
            isAttack: false,
            isProvoking: ab.areaShape !== 'emanation',
            insight: scored.insight,
          };
          if (!bestAoe || cand.immediateScore > bestAoe.immediateScore) bestAoe = cand;
        }
        if (bestAoe) abilityCandidates.push(bestAoe);
      } else if (ab.type === 'debuff') {
        let bestDebuff: CandidateStep | undefined;
        for (const pc of sortedByDist) {
          const legal = debuffTarget(
            actor,
            ab,
            i,
            [pc],
            encounter,
            tileMap,
            round ?? 1,
            lightSources,
            darknessZones,
          );
          if (!legal) continue;
          const scored = evaluateAbilityTacticalScore(actor, ab, [legal], allies, profile, battleMemory, round);
          const cand: CandidateStep = {
            decision: {
              type: 'ability',
              abilityIndex: i,
              targetId: legal.id,
              ...(scored.insight ? { tacticalInsight: scored.insight } : {}),
            },
            cost: ab.actions,
            immediateScore: 12 + scored.score,
            isAttack: false,
            isProvoking: false,
            appliesDebuffToId: legal.id,
            preStrikeSynergyBonus: 5.5,
            insight: scored.insight,
          };
          if (!bestDebuff || cand.immediateScore > bestDebuff.immediateScore) bestDebuff = cand;
        }
        if (bestDebuff) abilityCandidates.push(bestDebuff);
      }
    }
    abilityCandidates.sort((a, b) => b.immediateScore - a.immediateScore);
    steps.push(...abilityCandidates.slice(0, 2));
  }

  // 2. Melee Strikes (top 2-3 target-weapon pairings)
  if (canAttack && state.actionsLeft >= 1 && meleeWeapons.length > 0) {
    const pack = reviewedPackAttack(actor);
    const meleeSteps: CandidateStep[] = [];
    for (const pc of sortedByDist) {
      const legalWeapons = byWorthInReach(meleeWeapons.filter(
        (w) =>
          withinCreatureReach(actor, pc, meleeReachFt(actor, w)) &&
          !checkCreatureLine(actor, pc, tileMap).blocked,
      ));
      if (legalWeapons.length === 0) continue;

      const appraisal = evaluateTargetTacticalBonus(
        actor,
        pc,
        allies,
        virtualCombatants,
        profile,
        battleMemory,
        legalWeapons,
        round,
      );
      let bestWeapon = legalWeapons[0];
      let bestWeaponScore = -Infinity;
      let bestWeaponInsight: TacticalInsight | undefined;
      let avoidedInsight: TacticalInsight | undefined;
      for (let wi = 0; wi < legalWeapons.length; wi++) {
        const w = legalWeapons[wi];
        const wEval = evaluateWeaponForTarget(actor, w, pc, profile, battleMemory, round);
        if (
          wEval.insight?.kind === 'avoid_resistance' &&
          (!avoidedInsight || wEval.insight.priority > avoidedInsight.priority)
        ) {
          avoidedInsight = wEval.insight;
        }
        const rankScore = (legalWeapons.length - wi) * 0.5 + wEval.scoreDelta;
        if (rankScore > bestWeaponScore) {
          bestWeaponScore = rankScore;
          bestWeapon = w;
          bestWeaponInsight = wEval.insight;
        }
      }
      const effectiveWeaponInsight =
        bestWeaponInsight ?? (bestWeapon !== legalWeapons[0] ? avoidedInsight : undefined);
      const tacticalInsight =
        effectiveWeaponInsight &&
        (!appraisal.insight || effectiveWeaponInsight.priority > appraisal.insight.priority)
          ? effectiveWeaponInsight
          : appraisal.insight;

      const targetScore = scoreEnemyTarget(profile, {
        distanceFt: creatureDistanceFt(actor, pc),
        flanked: isFlankedBy(pc, actor, virtualCombatants),
        alliesNear: allies.filter((a) => creatureDistanceFt(a, pc) <= 10).length,
        flatCheckDC: getTargetVisibilityState(
          actor,
          pc,
          encounter,
          tileMap,
          lightSources,
          darknessZones,
        ).flatCheckDC,
        attackedThisTurn: Boolean(actor.targetsAttackedThisTurn?.includes(pc.id)) || state.attacksMade > 0,
        abilityBonus: pack ? countAlliesWithMeleeReach(actor, pc, virtualCombatants, tileMap) >= 2 : false,
        tacticalBonus: appraisal.scoreDelta,
      });

      const mapMult = bestWeapon.hazardRoutine ? 1 : mapPenaltyMultiplier(state.attacksMade, isAgileWeapon(bestWeapon));
      const baseDebuffSynergy = state.debuffSynergyBonusByTarget.get(pc.id) ?? 0;
      const debuffSynergy =
        state.debuffedTargetIds.has(pc.id)
          ? Math.max(5.5, baseDebuffSynergy) * Math.max(0.5, weights.saveAndDamageReasoning)
          : 0;
      const strikeValue = (14 + targetScore + bestWeaponScore * 0.65 + debuffSynergy) * mapMult;

      meleeSteps.push({
        decision: {
          type: 'strike',
          targetId: pc.id,
          weapon: bestWeapon,
          ...(tacticalInsight ? { tacticalInsight } : {}),
        },
        cost: 1,
        immediateScore: strikeValue,
        isAttack: true,
        isProvoking: false,
        insight: tacticalInsight,
      });
    }
    meleeSteps.sort((a, b) => b.immediateScore - a.immediateScore);
    steps.push(...meleeSteps.slice(0, isRoot ? 3 : 2));
  }

  // 3. Ranged Strikes & Reload
  if (rangedWeapon) {
    const needsReload = Boolean(rangedWeapon.reload && !state.rangedLoaded);
    if (needsReload) {
      const reloadCost = Math.max(1, rangedWeapon.reload);
      if (
        reloadCost <= state.actionsLeft &&
        canEnemyReload(virtualCombatants, actor, rangedWeapon, nativeGeometry)
      ) {
        steps.push({
          decision: { type: 'reload', weapon: rangedWeapon },
          cost: reloadCost,
          immediateScore: 6 - provokePenalty * 0.85,
          isAttack: false,
          isProvoking: true,
          reloadsWeaponId: rangedWeapon.id,
        });
      }
    } else if (canAttack && state.actionsLeft >= 1) {
      const limitFt =
        actor.tactics === 'ranged_skirmisher' || actor.tactics === 'caster_support'
          ? rangedPreferredFt
          : rangedMaxRangeFt;
      const rangedSteps: CandidateStep[] = [];
      for (const pc of sortedByDist) {
        const d = creatureDistanceFt(actor, pc);
        const shot = d + lensDistanceFt(virtualCombatants, actor, pc);
        if (shot > limitFt || checkCreatureLine(actor, pc, tileMap).blocked) continue;
        const appraisal = evaluateTargetTacticalBonus(
          actor,
          pc,
          allies,
          virtualCombatants,
          profile,
          battleMemory,
          [rangedWeapon],
          round,
        );
        const wEval = evaluateWeaponForTarget(actor, rangedWeapon, pc, profile, battleMemory, round);
        const tacticalInsight =
          wEval.insight && (!appraisal.insight || wEval.insight.priority > appraisal.insight.priority)
            ? wEval.insight
            : appraisal.insight;
        const targetScore = scoreEnemyTarget(profile, {
          distanceFt: d,
          flanked: false,
          alliesNear: allies.filter((a) => creatureDistanceFt(a, pc) <= 10).length,
          flatCheckDC: getTargetVisibilityState(
            actor,
            pc,
            encounter,
            tileMap,
            lightSources,
            darknessZones,
          ).flatCheckDC,
          attackedThisTurn: Boolean(actor.targetsAttackedThisTurn?.includes(pc.id)) || state.attacksMade > 0,
          tacticalBonus: appraisal.scoreDelta,
        });
        const mapMult = rangedWeapon.hazardRoutine ? 1 : mapPenaltyMultiplier(state.attacksMade, isAgileWeapon(rangedWeapon));
        const baseDebuffSynergy = state.debuffSynergyBonusByTarget.get(pc.id) ?? 0;
        const debuffSynergy =
          state.debuffedTargetIds.has(pc.id)
            ? Math.max(5.5, baseDebuffSynergy) * Math.max(0.5, weights.saveAndDamageReasoning)
            : 0;
        const rangePenalty = shot > rangedPreferredFt ? -4 : 0;
        const strikeValue =
          (13.5 + targetScore + wEval.scoreDelta * 0.65 + debuffSynergy + rangePenalty) * mapMult -
          provokePenalty;

        rangedSteps.push({
          decision: {
            type: 'strike',
            targetId: pc.id,
            weapon: rangedWeapon,
            ...(tacticalInsight ? { tacticalInsight } : {}),
          },
          cost: 1,
          immediateScore: strikeValue,
          isAttack: true,
          isProvoking: true,
          insight: tacticalInsight,
        });
      }
      rangedSteps.sort((a, b) => b.immediateScore - a.immediateScore);
      steps.push(...rangedSteps.slice(0, isRoot ? 3 : 2));
    }
  }

  // 4. Modular Third-Action Hooks (built-in Raise a Shield & Step + any registered/custom native third actions)
  if (activeHooks.length > 0 && state.actionsLeft >= 1) {
    const hookCtx: EnemyThirdActionHookContext = {
      actor,
      virtualCombatants,
      livePcs,
      sortedByDist,
      nearestPc,
      allies,
      encounter,
      tileMap,
      profile,
      weights,
      round,
      battleMemory,
      nativeGeometry,
      meleeWeapons,
      rangedWeapon,
      hazardsDisabled,
      actionsLeft: state.actionsLeft,
      attacksMade: state.attacksMade,
      shieldRaised: state.shieldRaised,
      steppedOrMoved: state.steppedOrMoved,
      usedHookIds: state.usedHookIds,
      debuffedTargetIds: state.debuffedTargetIds,
      reactionThreat,
      provokePenalty,
    };

    const actorTierRank = TIER_RANK[weights.tier];
    // Setting up takes at most the first action: with a target in reach, or one
    // Stride away, the rest of the turn has to hold an attack.
    const attackNext =
      state.actionsLeft < 3 &&
      state.attacksMade === 0 &&
      (steps.some((s) => s.decision.type === 'strike') ||
        (state.actionsLeft === 2 &&
          meleeWeapons.length > 0 &&
          creatureDistanceFt(actor, nearestPc) <= meleeReachFt(actor, meleeWeapons[0]) + actor.speedFt));
    for (const hook of activeHooks) {
      const requiredRank = TIER_RANK[hook.minTier ?? 'baseline_sapient'];
      if (actorTierRank < requiredRank) continue;
      if (state.usedHookIds.has(hook.id)) continue;
      if (attackNext && (hook.role === 'setup' || hook.role === 'opener')) continue;
      if (hook.isEligible && !hook.isEligible(hookCtx)) continue;

      const proposed = hook.propose(hookCtx);
      for (const cand of proposed) {
        if (cand.cost <= 0 || cand.cost > state.actionsLeft) continue;
        if (cand.isAttack && !canAttack) continue;
        steps.push({
          decision: cand.decision,
          cost: cand.cost,
          immediateScore: cand.immediateScore,
          isAttack: Boolean(cand.isAttack),
          isProvoking: Boolean(cand.isProvoking),
          appliesDebuffToId: cand.appliesDebuffToId,
          preStrikeSynergyBonus: cand.preStrikeSynergyBonus,
          raisesShield: cand.raisesShield,
          newPos: cand.newPos,
          usedHookId: cand.repeatable ? undefined : cand.hookId,
          insight: cand.insight,
        });
      }
    }
  }

  // 5. Stride / Fly / Swim (1 action, top 2-3 tactical destinations)
  if (state.actionsLeft >= 1 && !state.steppedOrMoved && actor.speedFt > 0) {
    const { flight, reachable, swimDestinations } = enemyMovementCells(
      actor,
      encounter,
      tileMap,
      virtualCombatants,
    );
    const meleeWeapon = meleeWeapons[0];
    const reach = meleeReachFt(actor, meleeWeapon);
    const distNow = creatureDistanceFt(actor, nearestPc);
    const currentDestEval = evaluateDestinationTacticalDelta({
      enemy: actor,
      cx: actor.x,
      cy: actor.y,
      cz: actor.zFt,
      nearestPc,
      hostiles: livePcs,
      allies,
      allCombatants: virtualCombatants,
      tileMap,
      profile,
      memory: battleMemory,
      meleeWeapon,
      rangedWeapon,
      round,
      hazardsDisabled,
    });
    const currentHasLos = !checkCreatureLine(actor, nearestPc, tileMap).blocked;
    const currentBasePos =
      actor.tactics === 'ranged_skirmisher' && rangedWeapon
        ? (currentHasLos ? 40 : -30) + actor.zFt * 2 - Math.abs(distNow - preferredSpacingFt)
        : -distNow + (withinCreatureReach(actor, nearestPc, reach) ? 50 : 0);
    const currentTotalPos = currentBasePos + currentDestEval.scoreDelta;

    const moveOptions: CandidateStep[] = [];
    for (const [k, route] of reachable.entries()) {
      const [cx, cy] = k.split(',').map(Number);
      if (cx === actor.x && cy === actor.y) continue;
      const cz = getTileElevationFt(cx, cy, tileMap);
      const virtualMoved: Combatant = { ...actor, x: cx, y: cy, zFt: cz };
      const d = creatureDistanceFt(virtualMoved, nearestPc);

      let posScore = -d;
      if (actor.tactics === 'ranged_skirmisher' && rangedWeapon) {
        const hasLos = !checkCreatureLine(virtualMoved, nearestPc, tileMap).blocked;
        posScore = (hasLos ? 40 : -30) + cz * 2 - Math.abs(d - preferredSpacingFt);
      } else if (withinCreatureReach(virtualMoved, nearestPc, reach)) {
        posScore += 50;
        if (isFlankedBy(nearestPc, virtualMoved, virtualCombatants)) {
          posScore += Math.round(35 * Math.min(1, profile.tactics / 0.5));
        }
      }

      const routePath = route.path;
      const destEval = evaluateDestinationTacticalDelta({
        enemy: actor,
        cx,
        cy,
        cz,
        nearestPc,
        hostiles: livePcs,
        allies,
        allCombatants: virtualCombatants,
        tileMap,
        profile,
        memory: battleMemory,
        meleeWeapon,
        rangedWeapon,
        round,
        pathKeys: routePath,
        hazardsDisabled,
      });

      const improvement = posScore + destEval.scoreDelta - currentTotalPos;
      if (improvement <= 2 && state.actionsLeft <= 1) continue;

      const strideProvokePen =
        reactionThreat &&
        creatureDistanceFt(actor, reactionThreat) <=
          Math.max(5, getEffectiveFactsForEnemy(battleMemory, actor.id, reactionThreat).observedReachFt)
          ? provokePenalty
          : 0;

      const moveValue = improvement * 0.25 - strideProvokePen;
      moveOptions.push({
        decision: {
          type: flight ? 'fly' : 'move',
          ...(swimDestinations.has(k) ? { moveMode: 'swim' as const } : {}),
          destX: cx,
          destY: cy,
          ...(destEval.insight ? { tacticalInsight: destEval.insight } : {}),
        },
        cost: 1,
        immediateScore: moveValue,
        isAttack: false,
        isProvoking: strideProvokePen > 0,
        newPos: { x: cx, y: cy, zFt: cz },
        insight: destEval.insight,
      });
    }

    moveOptions.sort((a, b) => b.immediateScore - a.immediateScore);
    steps.push(...moveOptions.slice(0, isRoot ? 3 : 1));
  }

  return steps;
}

function advanceVirtualState(state: VirtualState, step: CandidateStep): VirtualState {
  const nextActor: Combatant = step.newPos
    ? { ...state.actor, x: step.newPos.x, y: step.newPos.y, zFt: step.newPos.zFt }
    : state.actor;
  const nextUsed = new Set(state.usedAbilityIndices);
  if (step.decision.type === 'ability' && step.decision.abilityIndex !== undefined) {
    nextUsed.add(step.decision.abilityIndex);
  }
  const nextUsedHooks = new Set(state.usedHookIds);
  if (step.usedHookId) nextUsedHooks.add(step.usedHookId);

  const nextDebuffed = new Set(state.debuffedTargetIds);
  const nextSynergy = new Map(state.debuffSynergyBonusByTarget);
  if (step.appliesDebuffToId) {
    nextDebuffed.add(step.appliesDebuffToId);
    const prevBonus = nextSynergy.get(step.appliesDebuffToId) ?? 0;
    const addedBonus = step.preStrikeSynergyBonus ?? 5.5;
    nextSynergy.set(step.appliesDebuffToId, Math.max(prevBonus, addedBonus));
  }

  return {
    actor: nextActor,
    actionsLeft: state.actionsLeft - step.cost,
    attacksMade: state.attacksMade + (step.isAttack ? 1 : 0),
    usedAbilityIndices: nextUsed,
    usedHookIds: nextUsedHooks,
    debuffedTargetIds: nextDebuffed,
    debuffSynergyBonusByTarget: nextSynergy,
    shieldRaised: state.shieldRaised || Boolean(step.raisesShield),
    rangedLoaded: state.rangedLoaded || Boolean(step.reloadsWeaponId),
    steppedOrMoved: state.steppedOrMoved || Boolean(step.newPos),
    raisedShieldThisPlan: state.raisedShieldThisPlan || Boolean(step.raisesShield),
  };
}

function bestContinuationScore(
  state: VirtualState,
  params: EnemyTurnPlanParams,
  depthRemaining: number,
  activeHooks: readonly EnemyThirdActionHook[],
): number {
  if (state.actionsLeft <= 0 || depthRemaining <= 0) return 0;
  const nextSteps = generateCandidateSteps(state, params, false, activeHooks);
  let best = 0; // Ending turn with unused actions has 0 continuation value
  for (const step of nextSteps) {
    const nextState = advanceVirtualState(state, step);
    const total =
      step.immediateScore +
      bestContinuationScore(nextState, params, depthRemaining - 1, activeHooks);
    if (total > best) best = total;
  }
  return best;
}

/** Best first among Strikes that all reach the target: once it is in reach,
 * extra reach is worth nothing, so damage breaks a tie on the attack bonus. */
export function byWorthInReach(weapons: WeaponAttack[]): WeaponAttack[] {
  const average = (w: WeaponAttack) => (w.damageDice * (w.damageDie + 1)) / 2 + w.damageBonus;
  return [...weapons].sort((a, b) => b.attackBonus - a.attackBonus || average(b) - average(a));
}

/**
 * Evaluate ordered 1-, 2-, and 3-action turn plans for a sapient enemy and
 * return the first legal action of the best plan.
 */
export function planEnemyTurnAction(params: EnemyTurnPlanParams): EnemyDecision | undefined {
  const { enemy, profile, rangedWeapon, random, extraThirdActionHooks } = params;
  if (profile.sentience !== 'sapient' || enemy.actionsRemaining <= 0) return undefined;

  const activeHooks = collectActiveHooks(extraThirdActionHooks);
  // Baseline sapient looks 1 step ahead (2-action combos); tactical/brilliant look across all 3 actions.
  const maxExtraDepth = profile.intelligenceMod >= 2 ? 2 : 1;

  const initialState: VirtualState = {
    actor: enemy,
    actionsLeft: enemy.actionsRemaining,
    attacksMade: enemy.attacksThisTurn,
    usedAbilityIndices: new Set<number>(),
    usedHookIds: new Set<string>(),
    // A target frightened earlier this turn is what the setup was for.
    debuffedTargetIds: new Set(params.livePcs.filter((pc) => hasCondition(pc, 'Frightened')).map((pc) => pc.id)),
    debuffSynergyBonusByTarget: new Map<string, number>(),
    shieldRaised: hasCondition(enemy, 'Shield Raised'),
    rangedLoaded: rangedWeapon ? rangedWeapon.loaded !== false : true,
    steppedOrMoved: false,
    raisedShieldThisPlan: false,
  };

  const rootSteps = generateCandidateSteps(initialState, params, true, activeHooks);
  if (rootSteps.length === 0) return undefined;

  const scoredPlans: ScoredChoice<EnemyDecision>[] = [];
  for (const step of rootSteps) {
    const nextState = advanceVirtualState(initialState, step);
    const totalScore =
      step.immediateScore +
      bestContinuationScore(
        nextState,
        params,
        Math.min(maxExtraDepth, nextState.actionsLeft),
        activeHooks,
      );
    if (totalScore > 0.5) {
      scoredPlans.push({ value: step.decision, score: totalScore });
    }
  }

  if (scoredPlans.length === 0) return undefined;
  return chooseEnemyOption(scoredPlans, profile.variety, random);
}
