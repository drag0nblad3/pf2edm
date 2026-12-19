import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionRequest, RuleIssue, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import { dieRollerFromRandom } from '../resolution/checks';
import type { StrikeGeometry } from './atomicStrike';
import { getEffectiveSkill } from '../combat/statistics';
import { creatureDistanceFt } from '../combat/gridGeometry';
import { activeClassStance } from '../../earlyClassFeatures';
import {
  GUARDIAN_FEAT_IDS,
  setBodyguardCharge,
  enterCoveringStance,
  enterHamperingStance,
  resolveShieldingTaunt,
  resolveArmoredCourage,
  resolveShieldedAttrition,
} from './guardianFollowups';
import {
  MAGUS_FEAT_IDS,
  resolveSpellParry,
  resolveRunningRecharge,
  resolveMagusAnalysis,
  settleBurningCascade,
} from './magusFollowups';
import {
  THAUMATURGE_FEAT_IDS,
  resolveDivineDisharmony,
  resolveRootToLife,
  resolveCallImplement,
} from './thaumaturgeFollowups';
import {
  CORE_FINISH_FEAT_SPECS,
  placeSpellProtectionArray,
  resolveViolentUnleash,
  resolveLeadingDance,
  resolveScatterSwarm,
} from './classFeatsL4CoreFinish';
import {
  CORE_REST_FEAT_SPECS,
  resolveBestialSnarling,
} from './classFeatsL4CoreRest';
import {
  INSPIRING_MARSHAL_STANCE_ID,
  DREAD_MARSHAL_STANCE_ID,
  STEEL_YOURSELF_ID,
  SNAP_OUT_OF_IT_MARSHAL_ID,
  PUSH_BACK_THE_DEAD_ID,
  resolveMarshalStance,
  resolveSteelYourself,
  resolveSnapOutOfItMarshal,
  resolvePushBackTheDead,
} from './marshalFollowups';
import {
  NONCORE_MARTIAL_FEAT_SPECS,
  resolveRechargingFlurry,
  plantBannerTempHp,
  resolveBannersInspiration,
} from './classFeatsL4NonCoreMartial';
import {
  THERMAL_NIMBUS_SOURCE,
  enterThermalNimbus,
} from './kineticistAuraJunctions';

import {
  L4_CLASS_FEAT_EFFECT,
  L4_CLASS_FEAT_ACTION_SPECS,
  type L4ActionSpec,
} from './l4ClassFeatActionSpecs';

export { L4_CLASS_FEAT_EFFECT, L4_CLASS_FEAT_ACTION_SPECS, type L4ActionSpec };

const SPEC_BY_ID = new Map(L4_CLASS_FEAT_ACTION_SPECS.map((s) => [s.id, s]));

export const l4ClassFeatActionDefinitions: readonly ActionDefinition[] = L4_CLASS_FEAT_ACTION_SPECS.map((spec) => ({
  id: spec.id,
  source: { id: spec.id, kind: 'feat' as const, name: spec.name },
  automation: 'automated' as const,
  traits: { action: spec.traits.map((id) => ({ id })) },
  costs: [{ id: spec.id + ':cost', resource: 'actions' as const, amount: spec.cost ?? 1 }],
  target: spec.target === 'self' ? { kind: 'self' as const, min: 0, max: 0 } : { kind: 'creature' as const, min: 1, max: 1 },
  effects: [{ id: spec.id + ':effect', type: L4_CLASS_FEAT_EFFECT, data: {} }],
}));

export function l4ClassFeatRequest(
  id: string,
  actorId: string,
  actionId: string,
  targetIds: string[] = [],
  choices?: ActionRequest['choices'],
): ActionRequest {
  return { id, actorId, actionId, targetIds, ...(choices ? { choices } : {}) };
}

/** Run a pure settlement helper while preserving the ActionResolver's already-debited action pool. */
function runPaid(
  state: readonly Combatant[],
  actorId: string,
  fn: (withTempAction: readonly Combatant[]) => Combatant[] | undefined,
  cost: number = 1,
): Combatant[] | undefined {
  const actor = state.find((c) => c.id === actorId);
  if (!actor) return undefined;
  const savedRemaining = actor.actionsRemaining;
  const temp = state.map((c) => (c.id === actorId ? { ...c, actionsRemaining: Math.max(cost, savedRemaining) } : c));
  const settled = fn(temp);
  if (!settled) return undefined;
  return settled.map((c) => (c.id === actorId ? { ...c, actionsRemaining: savedRemaining } : c));
}

function executeL4Action(
  state: readonly Combatant[],
  actorId: string,
  actionId: string,
  targetId: string | undefined,
  g: StrikeGeometry | undefined,
  roll: (sides: number) => number,
  mode?: string,
): Combatant[] | undefined {
  const turnOwnerId = g?.turnOwnerId ?? actorId;
  const encounterId = g?.encounter.id ?? 'combat';
  const round = g?.round ?? 1;
  switch (actionId) {
    case GUARDIAN_FEAT_IDS.coveringStance:
      return runPaid(state, actorId, (s) => enterCoveringStance(s, actorId));
    case GUARDIAN_FEAT_IDS.hamperingStance:
      return runPaid(state, actorId, (s) => enterHamperingStance(s, actorId));
    case GUARDIAN_FEAT_IDS.shieldingTaunt:
      return g && targetId ? runPaid(state, actorId, (s) => resolveShieldingTaunt(s, actorId, targetId, turnOwnerId, g)) : undefined;
    case GUARDIAN_FEAT_IDS.armoredCourage:
      return runPaid(state, actorId, (s) => resolveArmoredCourage(s, actorId, { encounterId, round, ...(g?.nowSeconds !== undefined ? { nowSeconds: g.nowSeconds } : {}) }));
    case MAGUS_FEAT_IDS.spellParry:
      return runPaid(state, actorId, (s) => resolveSpellParry(s, actorId));
    case MAGUS_FEAT_IDS.runningRecharge:
      return runPaid(state, actorId, (s) => resolveRunningRecharge(s, actorId));
    case MAGUS_FEAT_IDS.magusAnalysis:
      return targetId ? runPaid(state, actorId, (s) => resolveMagusAnalysis(s, actorId, targetId, false)?.state) : undefined;
    case NONCORE_MARTIAL_FEAT_SPECS.rechargingFlurry.id:
      return runPaid(state, actorId, (s) => resolveRechargingFlurry(s, actorId), 2);
    case THAUMATURGE_FEAT_IDS.divineDisharmony:
      return targetId
        ? runPaid(state, actorId, (s) => {
            const actor = s.find((c) => c.id === actorId);
            if (!actor) return undefined;
            const mod = Math.max(getEffectiveSkill(actor, 'deception'), getEffectiveSkill(actor, 'intimidation'));
            return resolveDivineDisharmony(s, actorId, targetId, mod, roll(20))?.state;
          })
        : undefined;
    case THAUMATURGE_FEAT_IDS.rootToLife:
      return targetId ? runPaid(state, actorId, (s) => resolveRootToLife(s, actorId, targetId, 1)?.state) : undefined;
    case CORE_FINISH_FEAT_SPECS.spellProtectionArray.id:
      return targetId ? runPaid(state, actorId, (s) => placeSpellProtectionArray(s, actorId, targetId)) : undefined;
    case CORE_FINISH_FEAT_SPECS.violentUnleash.id:
      return runPaid(state, actorId, (s) => {
        const actor = s.find((c) => c.id === actorId);
        return resolveViolentUnleash(s, actorId, (actor?.psychicPsyche?.activeTurns ?? 0) > 0, roll)?.state;
      });
    case CORE_FINISH_FEAT_SPECS.leadingDance.id:
      return targetId
        ? runPaid(state, actorId, (s) => {
            const actor = s.find((c) => c.id === actorId);
            if (!actor) return undefined;
            return resolveLeadingDance(s, actorId, targetId, getEffectiveSkill(actor, 'performance'), roll(20))?.state;
          })
        : undefined;
    case CORE_REST_FEAT_SPECS.bestialSnarling.id:
      return targetId
        ? runPaid(state, actorId, (s) => {
            const actor = s.find((c) => c.id === actorId);
            if (!actor) return undefined;
            const mod = Math.max(getEffectiveSkill(actor, 'nature'), getEffectiveSkill(actor, 'performance'));
            return resolveBestialSnarling(s, actorId, targetId, mod, roll(20))?.state;
          })
        : undefined;
    case INSPIRING_MARSHAL_STANCE_ID:
    case DREAD_MARSHAL_STANCE_ID: {
      const actor = state.find((c) => c.id === actorId);
      if (!actor) return undefined;
      const res = resolveMarshalStance(actor, actionId === INSPIRING_MARSHAL_STANCE_ID ? 'inspiring' : 'dread', !!g, roll);
      return res.ok ? state.map((c) => (c.id === actorId ? res.actor : c)) : undefined;
    }
    case STEEL_YOURSELF_ID: {
      const actor = state.find((c) => c.id === actorId);
      const ally = targetId ? state.find((c) => c.id === targetId) : undefined;
      if (!actor || !ally) return undefined;
      const res = resolveSteelYourself(actor, ally);
      return res.ok ? state.map((c) => (c.id === ally.id ? res.ally : c)) : undefined;
    }
    case SNAP_OUT_OF_IT_MARSHAL_ID: {
      const actor = state.find((c) => c.id === actorId);
      const ally = targetId ? state.find((c) => c.id === targetId) : undefined;
      if (!actor || !ally) return undefined;
      const res = resolveSnapOutOfItMarshal(actor, ally, undefined, roll);
      return res.ok ? state.map((c) => (c.id === ally.id ? res.ally : c)) : undefined;
    }
    case PUSH_BACK_THE_DEAD_ID: {
      const actor = state.find((c) => c.id === actorId);
      const ally = targetId ? state.find((c) => c.id === targetId) : undefined;
      if (!actor || !ally) return undefined;
      const res = resolvePushBackTheDead(actor, ally);
      return res.ok ? state.map((c) => (c.id === ally.id ? res.ally : c)) : undefined;
    }
    case NONCORE_MARTIAL_FEAT_SPECS.plantBanner.id:
      return runPaid(state, actorId, (s) => plantBannerTempHp(s, actorId));
    case NONCORE_MARTIAL_FEAT_SPECS.bannersInspiration.id:
      return runPaid(state, actorId, (s) => resolveBannersInspiration(s, actorId));
    case THERMAL_NIMBUS_SOURCE: {
      const actor = state.find((c) => c.id === actorId);
      const owns =
        actor?.side === 'pc' &&
        actor.className?.trim().toLowerCase() === 'kineticist' &&
        actor.level >= 4 &&
        actor.kineticAuraActive &&
        actor.feats?.some(
          (f) =>
            f.category === 'Class' &&
            f.level >= 4 &&
            f.level <= actor.level &&
            f.name.trim().toLowerCase() === 'thermal nimbus' &&
            (!f.publishedFeatSourceId || f.publishedFeatSourceId === THERMAL_NIMBUS_SOURCE),
        );
      if (!owns) return undefined;
      return enterThermalNimbus(state, actorId, mode === 'cold' ? 'cold' : 'fire');
    }
    case GUARDIAN_FEAT_IDS.bodyguard: {
      if (!targetId) return undefined;
      return runPaid(state, actorId, (s) => {
        const actor = s.find((c) => c.id === actorId);
        const ally = s.find((c) => c.id === targetId);
        if (!actor || !ally || ally.id === actorId || ally.side !== actor.side) return undefined;
        const next = setBodyguardCharge(s, actorId, targetId);
        const nextActor = next.find((c) => c.id === actorId);
        return nextActor?.sourceScopedEffects !== actor.sourceScopedEffects ? next : undefined;
      });
    }
    case GUARDIAN_FEAT_IDS.shieldedAttrition:
      return runPaid(state, actorId, (s) => {
        const guardian = s.find((c) => c.id === actorId);
        if (!guardian) return undefined;
        const threateningEnemyIds = s
          .filter((e) => !e.defeated && e.side !== guardian.side && creatureDistanceFt(guardian, e) <= 5)
          .map((e) => e.id);
        return resolveShieldedAttrition(s, actorId, threateningEnemyIds);
      });
    case THAUMATURGE_FEAT_IDS.callImplement:
      return runPaid(state, actorId, (s) => resolveCallImplement(s, actorId)?.state);
    case CORE_FINISH_FEAT_SPECS.scatterSwarm.id:
      return targetId
        ? runPaid(state, actorId, (s) => {
            const swarm = s.find((c) => c.id === targetId);
            if (!swarm || swarm.defeated) return undefined;
            const familiarSharesSpace = s.some(
              (f) => f.masterCombatantId === actorId && !f.defeated && f.x === swarm.x && f.y === swarm.y,
            );
            return resolveScatterSwarm(s, actorId, targetId, familiarSharesSpace, roll);
          })
        : undefined;
    case MAGUS_FEAT_IDS.burningCascade: {
      const actor = state.find((c) => c.id === actorId);
      if (!actor || activeClassStance(actor) !== 'Arcane Cascade') return undefined;
      const damageType = mode?.trim() ? mode.trim().toLowerCase() : 'force';
      const settled = settleBurningCascade(state, actorId, damageType, roll);
      return settled.damagePerTarget > 0 ? settled.state : undefined;
    }
    default:
      return undefined;
  }
}

export function applyL4ClassFeatChange(state: readonly Combatant[], change: StateChange, g: StrikeGeometry | undefined): Combatant[] {
  const { actionId, targetId, dice, mode } = change.data;
  if (change.type !== L4_CLASS_FEAT_EFFECT || typeof actionId !== 'string' || !SPEC_BY_ID.has(actionId)) {
    throw Error('Invalid L4 class feat action receipt');
  }
  const tape = Array.isArray(dice) ? [...dice] : [];
  const roll = (sides: number) => {
    const v = tape.shift();
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > sides) throw Error('Invalid replayed L4 die');
    return v;
  };
  const next = executeL4Action(
    state,
    change.entityId,
    actionId,
    typeof targetId === 'string' ? targetId : undefined,
    g,
    roll,
    typeof mode === 'string' ? mode : undefined,
  );
  if (!next) throw Error('L4 class feat action unavailable');
  if (tape.length) throw Error('Unused L4 class feat dice');
  return next;
}

export function createL4ClassFeatHandler(g: StrikeGeometry | undefined): EffectHandler<Combatant[]> {
  const validate = (state: readonly Combatant[], i: EffectInvocation): RuleIssue[] => {
    const ctx = i.action.context;
    const spec = SPEC_BY_ID.get(ctx.actionId);
    if (!spec) return [{ code: 'unknown-l4-action', ruleId: ctx.actionId, message: 'Unknown L4 class feat action', source: i.action.definition.source }];
    const actor = state.find((c) => c.id === ctx.actorId);
    if (!actor || actor.defeated) return [{ code: 'missing-actor', ruleId: spec.id, message: 'Actor unavailable', source: i.action.definition.source }];
    if (spec.target === 'creature' && ctx.targetIds.length !== 1) return [{ code: 'bad-target', ruleId: spec.id, message: 'Requires one target', source: i.action.definition.source }];
    const mode = typeof ctx.facts['l4.mode'] === 'string' ? (ctx.facts['l4.mode'] as string) : undefined;
    const probe = executeL4Action(state, ctx.actorId, spec.id, ctx.targetIds[0], g, () => 1, mode);
    return probe ? [] : [{ code: 'l4-action-unavailable', ruleId: spec.id, message: `${spec.name} requirements not met`, source: i.action.definition.source }];
  };
  return {
    type: L4_CLASS_FEAT_EFFECT,
    validate,
    begin(state, i, random) {
      const issues = validate(state, i);
      if (issues.length) throw Error(issues[0].message);
      const ctx = i.action.context;
      const spec = SPEC_BY_ID.get(ctx.actionId)!;
      const mode = typeof ctx.facts['l4.mode'] === 'string' ? (ctx.facts['l4.mode'] as string) : undefined;
      const roller = dieRollerFromRandom(random);
      const dice: number[] = [];
      const recordingRoll = (sides: number) => {
        const v = roller(sides);
        dice.push(v);
        return v;
      };
      executeL4Action(state, ctx.actorId, spec.id, ctx.targetIds[0], g, recordingRoll, mode);
      return {
        status: 'continue',
        changes: [
          {
            id: i.occurrenceId,
            type: L4_CLASS_FEAT_EFFECT,
            source: { id: spec.id, kind: 'feat', name: spec.name },
            entityId: ctx.actorId,
            data: { actionId: spec.id, ...(ctx.targetIds[0] ? { targetId: ctx.targetIds[0] } : {}), ...(mode ? { mode } : {}), dice },
          },
        ],
        events: [],
        trace: [],
      };
    },
  };
}
