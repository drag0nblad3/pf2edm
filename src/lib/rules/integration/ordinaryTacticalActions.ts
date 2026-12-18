/**
 * Universal native tactical combat actions shared by players and enemies
 * through the common RuleRegistry, EffectRegistry, and ActionResolver:
 * - basic:demoralize (delegates to combatDemoralize.ts)
 * - basic:feint (delegates to feintAttackEffects.ts)
 * - basic:take-cover (delegates to equipmentActionPlan.ts cover legality + Taking Cover)
 * - basic:hide (delegates to combatHide.ts)
 * - basic:aid (Prepare to Aid, consumed by preparedAid.ts + atomicStrike.ts)
 * - basic:recall-knowledge (secret check revealing defenses ONLY on success/crit)
 */
import type { Combatant, DegreeOfSuccess, SaveKey, SkillKey } from '../../../types/pf2e';
import type { ActionDefinition, ActionRequest, RuleEvent, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import { equalJson, isJson } from '../core/predicates';
import type { StrikeGeometry } from './atomicStrike';
import { enemyUnlistedSkillBase } from '../combat/actorAttributes';
import { cannotAct, hasCondition, unseenStateFor } from '../combat/conditionState';
import { creatureDistanceFt, withinCreatureReach } from '../combat/gridGeometry';
import { meleeReachFt } from '../combat/sizeEffects';
import { resolveCombatSkillCheck, resolveTargetedCombatSkillCheck } from '../combat/statistics';
import { checkCreatureLine } from '../combat/visibility';
import { combatActionRestrictions, tacticalSkillAction } from './combatConditionProjection';
import { settleCombatConditionGrants } from './combatConditionGrants';
import {
  ordinaryDemoralizeTarget,
  resolveDemoralizeCheck,
  settleDemoralize,
} from './combatDemoralize';
import { encounterHideShelter, hideObservers, resolveCombatHide } from './combatHide';
import { combatReactionEligible } from './combatReactionDebit';
import { canTakeCoverForCrossbow } from './equipmentActionPlan';
import { recordBasicFeint } from './feintAttackEffects';
import { combatEffectClock } from './reviewedAuraBoundary';
import { hasScopedEffect, refreshScopedEffect } from '../effects/sourceScopedEffects';
import { checkedDie, dieRollerFromRandom, evaluateCheckDegree } from '../resolution/checks';

export const ORDINARY_TACTICAL = 'tactical.ordinary-action';
export const DEMORALIZE = 'basic:demoralize';
export const FEINT = 'basic:feint';
export const TAKE_COVER = 'basic:take-cover';
export const HIDE = 'basic:hide';
export const PREPARE_AID = 'basic:aid';
export const RECALL_KNOWLEDGE = 'basic:recall-knowledge';

export type OrdinaryTacticalKind =
  | 'demoralize'
  | 'feint'
  | 'take-cover'
  | 'hide'
  | 'aid'
  | 'recall-knowledge';

const RECALL_SCOPED_SOURCE = 'native:recall-knowledge';
const KNOWLEDGE_SKILLS: readonly SkillKey[] = ['arcana', 'nature', 'occultism', 'religion', 'society'];

export const ordinaryTacticalDefinitions: ActionDefinition[] = [
  {
    id: DEMORALIZE,
    source: { id: DEMORALIZE, kind: 'basic', name: 'Demoralize' },
    automation: 'automated',
    traits: { action: [{ id: 'concentrate' }, { id: 'emotion' }, { id: 'fear' }, { id: 'mental' }] },
    costs: [{ id: DEMORALIZE + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'creature', min: 1, max: 1 },
    effects: [{ id: DEMORALIZE + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'demoralize' } }],
  },
  {
    id: FEINT,
    source: { id: FEINT, kind: 'basic', name: 'Feint' },
    automation: 'automated',
    traits: { action: [{ id: 'mental' }] },
    costs: [{ id: FEINT + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'creature', min: 1, max: 1 },
    effects: [{ id: FEINT + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'feint' } }],
  },
  {
    id: TAKE_COVER,
    source: { id: TAKE_COVER, kind: 'basic', name: 'Take Cover' },
    automation: 'automated',
    traits: { action: [] },
    costs: [{ id: TAKE_COVER + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'self', min: 0, max: 0 },
    effects: [{ id: TAKE_COVER + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'take-cover' } }],
  },
  {
    id: HIDE,
    source: { id: HIDE, kind: 'basic', name: 'Hide' },
    automation: 'automated',
    traits: { action: [{ id: 'secret' }] },
    costs: [{ id: HIDE + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'self', min: 0, max: 0 },
    effects: [{ id: HIDE + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'hide' } }],
  },
  {
    id: PREPARE_AID,
    source: { id: PREPARE_AID, kind: 'basic', name: 'Aid' },
    automation: 'automated',
    traits: { action: [] },
    costs: [{ id: PREPARE_AID + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'creature', min: 1, max: 1 },
    effects: [{ id: PREPARE_AID + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'aid' } }],
  },
  {
    id: RECALL_KNOWLEDGE,
    source: { id: RECALL_KNOWLEDGE, kind: 'basic', name: 'Recall Knowledge' },
    automation: 'automated',
    traits: { action: [{ id: 'concentrate' }, { id: 'secret' }] },
    costs: [{ id: RECALL_KNOWLEDGE + ':cost', resource: 'actions', amount: 1 }],
    target: { kind: 'creature', min: 1, max: 1 },
    effects: [{ id: RECALL_KNOWLEDGE + ':effect', type: ORDINARY_TACTICAL, data: { kind: 'recall-knowledge' } }],
  },
];

export const ordinaryTacticalIds = ordinaryTacticalDefinitions.map((d) => d.id);

export function demoralizeRequest(id: string, actorId: string, targetId: string): ActionRequest {
  return { id, actorId, actionId: DEMORALIZE, targetIds: [targetId] };
}
export function feintRequest(id: string, actorId: string, targetId: string): ActionRequest {
  return { id, actorId, actionId: FEINT, targetIds: [targetId] };
}
export function takeCoverRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: TAKE_COVER, targetIds: [] };
}
export function hideRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: HIDE, targetIds: [] };
}
export function prepareAidRequest(id: string, actorId: string, allyId: string): ActionRequest {
  return { id, actorId, actionId: PREPARE_AID, targetIds: [allyId] };
}
export function recallKnowledgeRequest(id: string, actorId: string, targetId: string): ActionRequest {
  return { id, actorId, actionId: RECALL_KNOWLEDGE, targetIds: [targetId] };
}

function isOppositeSide(a: Combatant, b: Combatant): boolean {
  return (a.side === 'enemy') !== (b.side === 'enemy');
}

function bestMeleeReachFt(actor: Combatant): number {
  const melee = actor.weapons.filter((w) => !w.isRanged);
  if (melee.length === 0) return meleeReachFt(actor);
  return Math.max(...melee.map((w) => meleeReachFt(actor, w)));
}

export function bestKnowledgeSkillForActor(actor: Combatant): { skill: SkillKey; modifier: number } | undefined {
  if (!actor.skills) return undefined;
  let best: { skill: SkillKey; modifier: number } | undefined;
  for (const skill of KNOWLEDGE_SKILLS) {
    const raw = actor.skills[skill];
    const hasSkill = Number.isFinite(raw) || enemyUnlistedSkillBase(actor, skill) !== undefined;
    if (!hasSkill) continue;
    const mod = resolveCombatSkillCheck(actor, skill, [], 'rolled-skill').total;
    if (!Number.isFinite(mod)) continue;
    if (!best || mod > best.modifier) best = { skill, modifier: mod };
  }
  return best;
}

export function hasRecalledKnowledgeOnTarget(actor: Combatant, targetId: string): boolean {
  return hasScopedEffect(actor.sourceScopedEffects ?? [], {
    ownerId: actor.id,
    targetId,
    sourceId: RECALL_SCOPED_SOURCE,
    option: 'attempted',
  });
}

function deriveRecallReveal(
  target: Combatant,
  degree: DegreeOfSuccess,
): {
  revealedWeakSave?: SaveKey;
  revealedDamageType?: string;
  revealedDamageResponse?: 'weak' | 'resisted' | 'immune';
} {
  if (degree !== 'success' && degree !== 'criticalSuccess') return {};
  const saves: Array<{ key: SaveKey; val: number }> = ([
    { key: 'fortitude', val: target.saves.fortitude },
    { key: 'reflex', val: target.saves.reflex },
    { key: 'will', val: target.saves.will },
  ] as Array<{ key: SaveKey; val: number }>).sort((a, b) => a.val - b.val);
  const weakSave = saves[0]?.key;

  let dmgType: string | undefined;
  let dmgResponse: 'weak' | 'resisted' | 'immune' | undefined;
  const firstWeak = target.weaknesses?.[0];
  const firstImmune = target.immunities?.[0];
  const firstResist = target.resistances?.[0];
  if (firstWeak?.type) {
    dmgType = firstWeak.type.toLowerCase();
    dmgResponse = 'weak';
  } else if (firstImmune) {
    dmgType = firstImmune.toLowerCase();
    dmgResponse = 'immune';
  } else if (firstResist?.type) {
    dmgType = firstResist.type.toLowerCase();
    dmgResponse = 'resisted';
  }

  if (degree === 'criticalSuccess') {
    return {
      ...(weakSave ? { revealedWeakSave: weakSave } : {}),
      ...(dmgType && dmgResponse ? { revealedDamageType: dmgType, revealedDamageResponse: dmgResponse } : {}),
    };
  }
  // Standard success reveals one actionable fact (weakness/immunity if notable, else weakest save).
  if (dmgType && dmgResponse === 'weak') {
    return { revealedDamageType: dmgType, revealedDamageResponse: dmgResponse };
  }
  if (weakSave) return { revealedWeakSave: weakSave };
  if (dmgType && dmgResponse) {
    return { revealedDamageType: dmgType, revealedDamageResponse: dmgResponse };
  }
  return {};
}

function commonActorReady(actor: Combatant | undefined, g: StrikeGeometry | undefined): actor is Combatant {
  return Boolean(
    actor &&
      g &&
      !g.legacyDynamicStrike &&
      !g.regeneration?.grants.length &&
      g.turnOwnerId === actor.id &&
      !actor.defeated &&
      actor.currentHp > 0 &&
      !cannotAct(actor) &&
      !hasCondition(actor, 'Confused') &&
      !hasCondition(actor, 'Fleeing'),
  );
}

export function ordinaryDemoralizeAvailable(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  g?: StrikeGeometry,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!commonActorReady(actor, g) || !target) return false;
  return ordinaryDemoralizeTarget(actor, target, g!.tileMap);
}

export function ordinaryFeintAvailable(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  g?: StrikeGeometry,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!commonActorReady(actor, g) || !target || target.defeated || target.currentHp <= 0) return false;
  if (!isOppositeSide(actor, target)) return false;
  if (combatActionRestrictions(actor, tacticalSkillAction('feint')).length) return false;
  if (!Number.isFinite(actor.skills?.deception) && enemyUnlistedSkillBase(actor, 'deception') === undefined) return false;
  if (!Number.isFinite(target.perception)) return false;
  if (unseenStateFor(target, actor) === 'undetected') return false;
  const reach = bestMeleeReachFt(actor);
  return withinCreatureReach(actor, target, reach) && !checkCreatureLine(actor, target, g!.tileMap, reach, true).blocked;
}

export function ordinaryTakeCoverAvailable(
  state: readonly Combatant[],
  actorId: string,
  g?: StrikeGeometry,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  if (!commonActorReady(actor, g)) return false;
  if (hasCondition(actor, 'Taking Cover')) return false;
  if (combatActionRestrictions(actor, tacticalSkillAction('take_cover')).length) return false;
  return canTakeCoverForCrossbow(state, actor, { encounter: g!.encounter, tileMap: g!.tileMap });
}

export function ordinaryHideAvailable(
  state: readonly Combatant[],
  actorId: string,
  g?: StrikeGeometry,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  if (!commonActorReady(actor, g)) return false;
  if (!Number.isFinite(actor.skills?.stealth) && enemyUnlistedSkillBase(actor, 'stealth') === undefined) return false;
  return hideObservers(state, actor, encounterHideShelter(state, actor, g!)).length > 0;
}

export function ordinaryPrepareAidAvailable(
  state: readonly Combatant[],
  actorId: string,
  allyId: string,
  g?: StrikeGeometry,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  const ally = state.find((c) => c.id === allyId);
  if (!commonActorReady(actor, g) || !ally || ally.id === actor.id) return false;
  if (actor.side !== ally.side || ally.defeated || ally.currentHp <= 0) return false;
  if (actor.preparedAidForId || !combatReactionEligible(actor)) return false;
  if (combatActionRestrictions(actor, tacticalSkillAction('aid')).length) return false;
  return creatureDistanceFt(actor, ally) <= 30 && !checkCreatureLine(actor, ally, g!.tileMap, 30).blocked;
}

export function ordinaryRecallKnowledgeAvailable(
  state: readonly Combatant[],
  actorId: string,
  targetId: string,
  g?: StrikeGeometry,
): boolean {
  const actor = state.find((c) => c.id === actorId);
  const target = state.find((c) => c.id === targetId);
  if (!commonActorReady(actor, g) || !target || target.defeated || target.currentHp <= 0) return false;
  if (!isOppositeSide(actor, target)) return false;
  if (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity')) return false;
  if (combatActionRestrictions(actor, { id: RECALL_KNOWLEDGE, traits: ['concentrate', 'secret'] }).length) return false;
  if (hasRecalledKnowledgeOnTarget(actor, target.id)) return false;
  if (unseenStateFor(target, actor) === 'undetected') return false;
  if (checkCreatureLine(actor, target, g!.tileMap).blocked) return false;
  return Boolean(bestKnowledgeSkillForActor(actor));
}

export function applyOrdinaryTacticalChange(
  state: readonly Combatant[],
  change: StateChange,
  g?: StrikeGeometry,
): Combatant[] {
  const data = change.data;
  const kind = data.kind as OrdinaryTacticalKind;
  const definition = ordinaryTacticalDefinitions.find((d) => d.id === 'basic:' + kind);
  if (
    !definition ||
    !g ||
    !isJson(change.source) ||
    !isJson(definition.source) ||
    !equalJson(change.source, definition.source)
  ) {
    throw Error('Invalid tactical action change');
  }
  const actor = state.find((c) => c.id === change.entityId);
  if (!actor) throw Error('Missing tactical action actor');

  switch (kind) {
    case 'demoralize': {
      const targetId = typeof data.targetId === 'string' ? data.targetId : undefined;
      const natural = data.natural;
      if (!targetId || typeof natural !== 'number' || !Number.isInteger(natural) || natural < 1 || natural > 20) {
        throw Error('Invalid Demoralize receipt');
      }
      if (!ordinaryDemoralizeAvailable(state, actor.id, targetId, g)) {
        throw Error('Demoralize eligibility changed');
      }
      return settleDemoralize(state, actor.id, targetId, natural, change.id).state;
    }
    case 'feint': {
      const targetId = typeof data.targetId === 'string' ? data.targetId : undefined;
      const natural = data.natural;
      if (!targetId || typeof natural !== 'number' || !Number.isInteger(natural) || natural < 1 || natural > 20) {
        throw Error('Invalid Feint receipt');
      }
      if (!ordinaryFeintAvailable(state, actor.id, targetId, g)) {
        throw Error('Feint eligibility changed');
      }
      const target = state.find((c) => c.id === targetId)!;
      const mod = resolveTargetedCombatSkillCheck(actor, 'deception', target, 'basic:feint', [], combatEffectClock(state, g)).total;
      const dc = 10 + target.perception;
      const degree = evaluateCheckDegree(natural, natural + mod, dc);
      if (degree !== data.degree || dc !== data.dc || natural + mod !== data.total) {
        throw Error('Feint check evidence mismatch');
      }
      return state.map((c) => (c.id === actor.id ? recordBasicFeint(c, target.id, degree) : c));
    }
    case 'take-cover': {
      if (!ordinaryTakeCoverAvailable(state, actor.id, g)) {
        throw Error('Take Cover eligibility changed');
      }
      return settleCombatConditionGrants(state, actor.id, [{ name: 'Taking Cover' }], {
        sourceId: actor.id,
        applicationId: change.id,
      });
    }
    case 'hide': {
      const natural = data.natural;
      if (typeof natural !== 'number' || !Number.isInteger(natural) || natural < 1 || natural > 20) {
        throw Error('Invalid Hide receipt');
      }
      if (!ordinaryHideAvailable(state, actor.id, g)) {
        throw Error('Hide eligibility changed');
      }
      const result = resolveCombatHide(
        state,
        actor,
        encounterHideShelter(state, actor, g),
        natural,
        undefined,
        combatEffectClock(state, g),
      );
      return state.map((c) => (c.id === actor.id ? { ...c, conditions: result.conditions } : c));
    }
    case 'aid': {
      const targetId = typeof data.targetId === 'string' ? data.targetId : undefined;
      if (!targetId || !ordinaryPrepareAidAvailable(state, actor.id, targetId, g)) {
        throw Error('Aid eligibility changed');
      }
      return state.map((c) => (c.id === actor.id ? { ...c, preparedAidForId: targetId } : c));
    }
    case 'recall-knowledge': {
      const targetId = typeof data.targetId === 'string' ? data.targetId : undefined;
      const natural = data.natural;
      if (!targetId || typeof natural !== 'number' || !Number.isInteger(natural) || natural < 1 || natural > 20) {
        throw Error('Invalid Recall Knowledge receipt');
      }
      if (!ordinaryRecallKnowledgeAvailable(state, actor.id, targetId, g)) {
        throw Error('Recall Knowledge eligibility changed');
      }
      const target = state.find((c) => c.id === targetId)!;
      const best = bestKnowledgeSkillForActor(actor);
      if (!best) throw Error('Missing Recall Knowledge skill');
      const dc = 14 + Math.max(0, target.level);
      const degree = evaluateCheckDegree(natural, natural + best.modifier, dc);
      if (degree !== data.degree || dc !== data.dc) {
        throw Error('Recall Knowledge replay mismatch');
      }
      return state.map((c) =>
        c.id === actor.id
          ? {
              ...c,
              sourceScopedEffects: refreshScopedEffect(
                c.sourceScopedEffects ?? [],
                { ownerId: c.id, targetId, sourceId: RECALL_SCOPED_SOURCE, option: 'attempted' },
                { kind: 'turns', actorId: c.id, boundary: 'end', remaining: 10 },
              ),
            }
          : c,
      );
    }
  }
}

export function createOrdinaryTacticalHandler(g: StrikeGeometry): EffectHandler<Combatant[]> {
  function read(state: readonly Combatant[], i: EffectInvocation) {
    const c = i.action.context;
    const d = ordinaryTacticalDefinitions.find((def) => def.id === c.actionId);
    if (
      !d ||
      !isJson(d) ||
      !isJson(i.action.definition) ||
      !equalJson(d, i.action.definition) ||
      !isJson(i.effect) ||
      !isJson(d.effects[0]) ||
      !equalJson(i.effect, d.effects[0]) ||
      !c.instance
    ) {
      return undefined;
    }
    const kind = d.effects[0].data.kind as OrdinaryTacticalKind;
    const targetId = c.targetIds[0];
    const ok =
      kind === 'demoralize'
        ? Boolean(targetId && ordinaryDemoralizeAvailable(state, c.actorId, targetId, g))
        : kind === 'feint'
          ? Boolean(targetId && ordinaryFeintAvailable(state, c.actorId, targetId, g))
          : kind === 'take-cover'
            ? ordinaryTakeCoverAvailable(state, c.actorId, g)
            : kind === 'hide'
              ? ordinaryHideAvailable(state, c.actorId, g)
              : kind === 'aid'
                ? Boolean(targetId && ordinaryPrepareAidAvailable(state, c.actorId, targetId, g))
                : Boolean(targetId && ordinaryRecallKnowledgeAvailable(state, c.actorId, targetId, g));
    if (!ok) return undefined;
    const actor = state.find((u) => u.id === c.actorId)!;
    const target = targetId ? state.find((u) => u.id === targetId) : undefined;
    return { c, d, kind, actor, target };
  }

  return {
    type: ORDINARY_TACTICAL,
    validate(state, i) {
      return read(state, i)
        ? []
        : [{ code: 'ordinary-tactical-unavailable', ruleId: i.effect.id, message: 'Tactical action or target unavailable' }];
    },
    begin(state, i, random) {
      const plan = read(state, i);
      if (!plan) throw Error('Unavailable tactical action');
      const { c, d, kind, actor, target } = plan;
      const roll = dieRollerFromRandom(random);
      const source = d.source;

      if (kind === 'demoralize' && target) {
        const natural = checkedDie(roll, 20);
        const check = resolveDemoralizeCheck(state, actor, target, () => natural);
        const frightened = check.degree === 'criticalSuccess' ? 2 : check.degree === 'success' ? 1 : 0;
        const event: RuleEvent = {
          id: i.occurrenceId + ':check',
          transactionId: c.instance!.rootId,
          actorId: actor.id,
          actionId: d.id,
          targetIds: [target.id],
          instance: c.instance,
          type: 'check.degree',
          data: {
            kind: 'demoralize',
            skill: 'intimidation',
            natural,
            total: check.total,
            dc: check.dc,
            degree: check.degree,
            frightened,
          },
        };
        return {
          status: 'continue',
          changes: [{ id: i.occurrenceId + ':settle', type: ORDINARY_TACTICAL, entityId: actor.id, source, data: { kind, targetId: target.id, natural } }],
          events: [event],
          trace: [{ phase: 'effect', ruleId: d.id, outcome: 'applied', detail: `Demoralize ${check.total} vs Will DC ${check.dc} (${check.degree})`, source }],
        };
      }

      if (kind === 'feint' && target) {
        const natural = checkedDie(roll, 20);
        const mod = resolveTargetedCombatSkillCheck(actor, 'deception', target, 'basic:feint', [], combatEffectClock(state, g)).total;
        const dc = 10 + target.perception;
        const total = natural + mod;
        const degree = evaluateCheckDegree(natural, total, dc);
        const event: RuleEvent = {
          id: i.occurrenceId + ':check',
          transactionId: c.instance!.rootId,
          actorId: actor.id,
          actionId: d.id,
          targetIds: [target.id],
          instance: c.instance,
          type: 'check.degree',
          data: { kind: 'feint', skill: 'deception', natural, total, dc, degree },
        };
        return {
          status: 'continue',
          changes: [{ id: i.occurrenceId + ':settle', type: ORDINARY_TACTICAL, entityId: actor.id, source, data: { kind, targetId: target.id, natural, total, dc, degree } }],
          events: [event],
          trace: [{ phase: 'effect', ruleId: d.id, outcome: 'applied', detail: `Feint ${total} vs Perception DC ${dc} (${degree})`, source }],
        };
      }

      if (kind === 'take-cover') {
        const event: RuleEvent = {
          id: i.occurrenceId + ':cover',
          transactionId: c.instance!.rootId,
          actorId: actor.id,
          actionId: d.id,
          targetIds: [],
          instance: c.instance,
          type: 'condition.apply',
          data: { kind: 'take-cover', condition: 'Taking Cover' },
        };
        return {
          status: 'continue',
          changes: [{ id: i.occurrenceId + ':settle', type: ORDINARY_TACTICAL, entityId: actor.id, source, data: { kind } }],
          events: [event],
          trace: [{ phase: 'effect', ruleId: d.id, outcome: 'applied', detail: 'Taking Cover (+2/+4 AC)', source }],
        };
      }

      if (kind === 'hide') {
        const natural = checkedDie(roll, 20);
        const result = resolveCombatHide(
          state,
          actor,
          encounterHideShelter(state, actor, g),
          natural,
          undefined,
          combatEffectClock(state, g),
        );
        const event: RuleEvent = {
          id: i.occurrenceId + ':hide',
          transactionId: c.instance!.rootId,
          actorId: actor.id,
          actionId: d.id,
          targetIds: [],
          instance: c.instance,
          type: 'check.after',
          data: { kind: 'hide', secret: true, hiddenFrom: result.hiddenFrom, observerCount: result.checks.length },
        };
        return {
          status: 'continue',
          changes: [{ id: i.occurrenceId + ':settle', type: ORDINARY_TACTICAL, entityId: actor.id, source, data: { kind, natural } }],
          events: [event],
          trace: [{ phase: 'effect', ruleId: d.id, outcome: 'applied', detail: `Hide (secret) hidden from ${result.hiddenFrom}/${result.checks.length} observers`, source }],
        };
      }

      if (kind === 'aid' && target) {
        const event: RuleEvent = {
          id: i.occurrenceId + ':aid',
          transactionId: c.instance!.rootId,
          actorId: actor.id,
          actionId: d.id,
          targetIds: [target.id],
          instance: c.instance,
          type: 'action.choice',
          data: { kind: 'prepare-aid', allyId: target.id, allyName: target.name },
        };
        return {
          status: 'continue',
          changes: [{ id: i.occurrenceId + ':settle', type: ORDINARY_TACTICAL, entityId: actor.id, source, data: { kind, targetId: target.id } }],
          events: [event],
          trace: [{ phase: 'effect', ruleId: d.id, outcome: 'applied', detail: `Prepared to Aid ${target.name}`, source }],
        };
      }

      // recall-knowledge
      if (!target) throw Error('Missing Recall Knowledge target');
      const best = bestKnowledgeSkillForActor(actor)!;
      const natural = checkedDie(roll, 20);
      const dc = 14 + Math.max(0, target.level);
      const total = natural + best.modifier;
      const degree = evaluateCheckDegree(natural, total, dc);
      const reveal = deriveRecallReveal(target, degree);
      const event: RuleEvent = {
        id: i.occurrenceId + ':recall',
        transactionId: c.instance!.rootId,
        actorId: actor.id,
        actionId: d.id,
        targetIds: [target.id],
        instance: c.instance,
        type: 'check.degree',
        data: {
          kind: 'recall-knowledge',
          skill: best.skill,
          secret: true,
          degree,
          dc,
          ...(reveal.revealedWeakSave ? { revealedWeakSave: reveal.revealedWeakSave } : {}),
          ...(reveal.revealedDamageType ? { revealedDamageType: reveal.revealedDamageType } : {}),
          ...(reveal.revealedDamageResponse ? { revealedDamageResponse: reveal.revealedDamageResponse } : {}),
        },
      };
      return {
        status: 'continue',
        changes: [{ id: i.occurrenceId + ':settle', type: ORDINARY_TACTICAL, entityId: actor.id, source, data: { kind, targetId: target.id, natural, dc, degree } }],
        events: [event],
        trace: [{ phase: 'effect', ruleId: d.id, outcome: 'applied', detail: `Recall Knowledge (${best.skill}) ${degree}`, source }],
      };
    },
  };
}
