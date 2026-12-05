import type { Combatant, CombatEncounterData, ConditionInstance, DegreeOfSuccess, GridTile, WeaponAttack } from '../../../types/pf2e';
import type { ActionDefinition, ActionRequest, EventResolution, Json, RandomSource, ReactionDecision, RuleEvent, RuleIssue, RuleSource, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { addOrUpdateCondition, cannotAct, hasCondition, removeCondition } from '../combat/conditionState';
import { creatureDistanceFt } from '../combat/gridGeometry';
import { computeReachableCells, tileKey, type ReachableCell } from '../combat/reachability';
import { checkCreatureLine } from '../combat/visibility';
import { getTileElevationFt } from '../combat/elevation';
import { resolveCombatSkillCheck, resolveEffectiveSave } from '../combat/statistics';
import { actionDisruption, sensoryConsequences } from '../effects/conditionChecks';
import { dieRollerFromRandom, evaluateCheckDegree, resolveFlatCheck } from '../resolution/checks';
import { combatActionRestrictions, projectCombatConditions } from './combatConditionProjection';
import { explicitConditionImmunity, explicitEffectTraitImmunities } from './creatureImmunity';
import { activityChildInvocation, movementChildFacts } from './activityChild';
import { planGroundMovement, type GroundGeometry, type GroundPlan } from './groundMovement';
import type { StrikeGeometry } from './atomicStrike';
import { consumeGuidance, guidanceBonus } from '../../playerRules';
import { graspingReachWeaponEligible, ownsAncestryFeat } from '../../ancestryFeatEffects';

export const GOBLIN_SONG = 'feat:goblin-song';
export const CATFOLK_DANCE = 'feat:catfolk-dance';
export const GRASPING_REACH = 'feat:grasping-reach';
export const SCAMPER = 'feat:scamper';

const goblinSongSource: RuleSource = { id: 'feats:QZb0Utg0WFPf2Qg0', kind: 'feat', name: 'Goblin Song' };
const catfolkDanceSource: RuleSource = { id: 'feats:Iqv8qj7ym63YjexN', kind: 'feat', name: 'Catfolk Dance' };
const graspingReachSource: RuleSource = { id: 'feats:weYZzyMmlCIC2TZt', kind: 'feat', name: 'Grasping Reach' };
const scamperSource: RuleSource = { id: 'feats:xzpMQ2ZRn9zC23XG', kind: 'feat', name: 'Scamper' };

export const goblinSongDefinition: ActionDefinition = {
  id: GOBLIN_SONG,
  source: goblinSongSource,
  automation: 'automated',
  traits: { action: [{ id: 'auditory' }, { id: 'concentrate' }] },
  costs: [{ id: GOBLIN_SONG + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 8, kind: 'creature' },
  effects: [{ id: GOBLIN_SONG + ':effect', type: GOBLIN_SONG, data: {} }],
};

export const catfolkDanceDefinition: ActionDefinition = {
  id: CATFOLK_DANCE,
  source: catfolkDanceSource,
  automation: 'automated',
  traits: { action: [] },
  costs: [{ id: CATFOLK_DANCE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [{ id: CATFOLK_DANCE + ':effect', type: CATFOLK_DANCE, data: {} }],
};

export const graspingReachDefinition: ActionDefinition = {
  id: GRASPING_REACH,
  source: graspingReachSource,
  automation: 'automated',
  traits: { action: [{ id: 'manipulate' }] },
  costs: [{ id: GRASPING_REACH + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: GRASPING_REACH + ':effect', type: GRASPING_REACH, data: {} }],
};

export const scamperDefinition: ActionDefinition = {
  id: SCAMPER,
  source: scamperSource,
  automation: 'automated',
  traits: { action: [{ id: 'move' }] },
  costs: [{ id: SCAMPER + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: SCAMPER + ':effect', type: SCAMPER, data: {} }],
};

export function goblinSongRequest(id: string, actorId: string, targetIds: readonly string[]): ActionRequest {
  return { id, actorId, actionId: GOBLIN_SONG, targetIds: [...targetIds] };
}
export function catfolkDanceRequest(id: string, actorId: string, targetId: string): ActionRequest {
  return { id, actorId, actionId: CATFOLK_DANCE, targetIds: [targetId] };
}
export function graspingReachRequest(id: string, actorId: string, weaponId: string): ActionRequest {
  return { id, actorId, actionId: GRASPING_REACH, targetIds: [], choices: { weaponId } };
}
export function scamperRequest(id: string, actorId: string, x: number, y: number): ActionRequest {
  return { id, actorId, actionId: SCAMPER, targetIds: [], choices: { x, y } };
}

export const ancestryActionIds = [GOBLIN_SONG, CATFOLK_DANCE, GRASPING_REACH, SCAMPER] as const;

const find = (state: readonly Combatant[], id: string) => state.find((c) => c.id === id);
const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Json;
const isEnemyOf = (actor: Combatant, other: Combatant) => !other.defeated && (actor.side === 'enemy') !== (other.side === 'enemy');

/** Player Core Goblin Song: 1 target (U/T), 2 (Expert), 4 (Master), 8 (Legendary). */
export function goblinSongMaxTargets(actor: Pick<Combatant, 'skillRanks'>): number {
  const rank = actor.skillRanks?.performance ?? 0;
  if (rank >= 8) return 8;
  if (rank >= 6) return 4;
  if (rank >= 4) return 2;
  return 1;
}

function goblinSongIssues(state: readonly Combatant[], actorId: string, targetIds: readonly string[], geometry: StrikeGeometry): string | undefined {
  const actor = find(state, actorId);
  if (!actor || geometry.turnOwnerId !== actor.id || !ownsAncestryFeat(actor, 'goblin', 'Goblin Song'))
    return 'Goblin Song requires an eligible Goblin actor on their own turn';
  if (
    combatActionRestrictions(actor, { id: GOBLIN_SONG, traits: ['auditory', 'concentrate'] }).length ||
    hasCondition(actor, 'Confused') ||
    hasCondition(actor, 'Fleeing') ||
    (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity'))
  ) {
    return 'Actor cannot use Goblin Song right now';
  }
  const unique = [...new Set(targetIds)];
  const limit = goblinSongMaxTargets(actor);
  if (!unique.length || unique.length !== targetIds.length || unique.length > limit)
    return `Goblin Song targets 1 to ${limit} distinct creature${limit === 1 ? '' : 's'}`;
  for (const tid of unique) {
    const target = find(state, tid);
    if (!target || target.id === actor.id || target.defeated) return 'Invalid Goblin Song target';
    if (creatureDistanceFt(actor, target) > 30) return 'Goblin Song target must be within 30 feet';
    if (checkCreatureLine(actor, target, geometry.tileMap).blocked) return 'Goblin Song requires clear line of effect';
    if (actor.goblinSongImmuneByActorId?.includes(target.id)) return `${target.name} is temporarily immune to your Goblin Song`;
  }
  return undefined;
}

export function createGoblinSongHandler(geometry: StrikeGeometry): EffectHandler<Combatant[]> {
  return {
    type: GOBLIN_SONG,
    validate(state, invocation): RuleIssue[] {
      const c = invocation.action.context;
      const issue = goblinSongIssues(state, c.actorId, c.targetIds, geometry);
      return issue ? [{ code: 'goblin-song-unavailable', ruleId: GOBLIN_SONG, message: issue, source: goblinSongSource }] : [];
    },
    begin(state, invocation, random) {
      const c = invocation.action.context;
      const issue = goblinSongIssues(state, c.actorId, c.targetIds, geometry);
      const actor = find(state, c.actorId);
      if (issue || !actor) throw Error(issue ?? 'Goblin Song unavailable');
      const roll = dieRollerFromRandom(random);
      const disruption = actionDisruption(projectCombatConditions(actor), { id: GOBLIN_SONG, traits: ['auditory', 'concentrate'] });
      if (disruption && !resolveFlatCheck(disruption.dc, roll).success) {
        return { status: 'disrupted', changes: [], events: [], trace: [{ phase: 'effect', ruleId: GOBLIN_SONG, outcome: 'skipped', detail: 'Disrupted by Deafened flat check', source: goblinSongSource }] };
      }
      const gBonus = guidanceBonus(actor.conditions);
      const check = resolveCombatSkillCheck(actor, 'performance', gBonus ? [{ source: 'guidance', type: 'status', value: gBonus }] : []);
      const natural = roll(20);
      const total = natural + check.total;
      const changes: StateChange[] = [];
      const events: RuleEvent[] = [];
      if (gBonus > 0) {
        changes.push({ id: invocation.occurrenceId + ':guidance', type: 'ancestry.consume-guidance', entityId: actor.id, source: goblinSongSource, data: {} });
      }
      const immuneTargets: string[] = [];
      for (const tid of c.targetIds) {
        const target = find(state, tid)!;
        const auditoryBlocked =
          sensoryConsequences(projectCombatConditions(target), { visionOnlyPrecise: false, incomingTraits: ['auditory'] }).auditoryImmune ||
          explicitEffectTraitImmunities(target, ['auditory']).length > 0 ||
          target.immunities?.some((i) => i.trim().toLowerCase() === 'auditory');
        const willDc = 10 + resolveEffectiveSave(target, 'will').total;
        const degree: DegreeOfSuccess = evaluateCheckDegree(natural, total, willDc);
        events.push({
          id: `${invocation.occurrenceId}:check:${tid}`,
          type: 'check.after',
          transactionId: c.instance?.rootId ?? invocation.occurrenceId,
          actorId: actor.id,
          actionId: GOBLIN_SONG,
          targetIds: [tid],
          instance: c.instance,
          data: { kind: 'skill', skill: 'performance', natural, total, dc: willDc, degree, auditoryBlocked: Boolean(auditoryBlocked) },
        });
        if (auditoryBlocked) continue;
        if (degree === 'criticalSuccess' || degree === 'success') {
          const durationRounds = degree === 'criticalSuccess' ? 10 : 1;
          const condition: ConditionInstance = { name: 'Goblin Song', value: 1, checkModifiers:[{kind:'check',selector:'perception',type:'status',value:-1},{kind:'check',selector:'save',attribute:'wis',type:'status',value:-1}], sourceId: actor.id, durationRounds, expiresOnId: actor.id, expiresAt: 'start' };
          if (!explicitConditionImmunity(target, condition)) {
            changes.push({ id: `${invocation.occurrenceId}:apply:${tid}`, type: 'ancestry.condition', entityId: tid, source: goblinSongSource, data: { condition: json(condition) } });
            events.push({
              id: `${invocation.occurrenceId}:cond:${tid}`,
              type: 'condition.apply',
              transactionId: c.instance?.rootId ?? invocation.occurrenceId,
              actorId: actor.id,
              actionId: GOBLIN_SONG,
              targetIds: [tid],
              instance: c.instance,
              data: { condition: 'Goblin Song', durationRounds },
            });
          }
        } else if (degree === 'criticalFailure') {
          immuneTargets.push(tid);
        }
      }
      if (immuneTargets.length) {
        changes.push({ id: invocation.occurrenceId + ':immune', type: 'ancestry.goblin-song-immune', entityId: actor.id, source: goblinSongSource, data: { targetIds: immuneTargets } });
      }
      return { status: 'continue', changes, events, trace: [{ phase: 'effect', ruleId: GOBLIN_SONG, outcome: 'applied', detail: `Performance ${total} (${c.targetIds.length} target${c.targetIds.length === 1 ? '' : 's'})`, source: goblinSongSource }] };
    },
  };
}

function catfolkDanceIssues(state: readonly Combatant[], actorId: string, targetId: string | undefined, geometry: StrikeGeometry): string | undefined {
  const actor = find(state, actorId);
  const target = targetId ? find(state, targetId) : undefined;
  if (!actor || geometry.turnOwnerId !== actor.id || !ownsAncestryFeat(actor, 'catfolk', 'Catfolk Dance'))
    return 'Catfolk Dance requires an eligible Catfolk actor on their own turn';
  if (combatActionRestrictions(actor, { id: CATFOLK_DANCE, traits: [] }).length || hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing'))
    return 'Actor cannot use Catfolk Dance right now';
  if (!target || target.id === actor.id || target.defeated) return 'Catfolk Dance requires a living adjacent target';
  if (creatureDistanceFt(actor, target) > 5 || checkCreatureLine(actor, target, geometry.tileMap).blocked)
    return 'Catfolk Dance target must be adjacent with clear line of effect';
  return undefined;
}

export function createCatfolkDanceHandler(geometry: StrikeGeometry): EffectHandler<Combatant[]> {
  return {
    type: CATFOLK_DANCE,
    validate(state, invocation): RuleIssue[] {
      const c = invocation.action.context;
      const issue = catfolkDanceIssues(state, c.actorId, c.targetIds[0], geometry);
      return issue ? [{ code: 'catfolk-dance-unavailable', ruleId: CATFOLK_DANCE, message: issue, source: catfolkDanceSource }] : [];
    },
    begin(state, invocation, random) {
      const c = invocation.action.context;
      const issue = catfolkDanceIssues(state, c.actorId, c.targetIds[0], geometry);
      const actor = find(state, c.actorId);
      const target = find(state, c.targetIds[0]);
      if (issue || !actor || !target) throw Error(issue ?? 'Catfolk Dance unavailable');
      const roll = dieRollerFromRandom(random);
      const gBonus = guidanceBonus(actor.conditions);
      const check = resolveCombatSkillCheck(actor, 'acrobatics', gBonus ? [{ source: 'guidance', type: 'status', value: gBonus }] : []);
      const natural = roll(20);
      const total = natural + check.total;
      const reflexDc = 10 + resolveEffectiveSave(target, 'reflex').total;
      const degree = evaluateCheckDegree(natural, total, reflexDc);
      const changes: StateChange[] = [];
      const events: RuleEvent[] = [{
        id: invocation.occurrenceId + ':check',
        type: 'check.after',
        transactionId: c.instance?.rootId ?? invocation.occurrenceId,
        actorId: actor.id,
        actionId: CATFOLK_DANCE,
        targetIds: [target.id],
        instance: c.instance,
        data: { kind: 'skill', skill: 'acrobatics', natural, total, dc: reflexDc, degree },
      }];
      if (gBonus > 0) {
        changes.push({ id: invocation.occurrenceId + ':guidance', type: 'ancestry.consume-guidance', entityId: actor.id, source: catfolkDanceSource, data: {} });
      }
      if (degree === 'success' || degree === 'criticalSuccess') {
        const dance: ConditionInstance = { name: 'Catfolk Dance', value: 2, checkModifiers:[{kind:'check',selector:'reflex',type:'circumstance',value:-2}], sourceId: actor.id, durationRounds: 1, expiresOnId: actor.id, expiresAt: 'start' };
        if (!explicitConditionImmunity(target, dance)) {
          changes.push({ id: invocation.occurrenceId + ':dance', type: 'ancestry.condition', entityId: target.id, source: catfolkDanceSource, data: { condition: json(dance) } });
          events.push({
            id: invocation.occurrenceId + ':cond:dance',
            type: 'condition.apply',
            transactionId: c.instance?.rootId ?? invocation.occurrenceId,
            actorId: actor.id,
            actionId: CATFOLK_DANCE,
            targetIds: [target.id],
            instance: c.instance,
            data: { condition: 'Catfolk Dance' },
          });
        }
        if (degree === 'criticalSuccess') {
          const offGuard: ConditionInstance = { name: 'Off-Guard', sourceId: actor.id, durationRounds: 1, expiresOnId: actor.id, expiresAt: 'start' };
          if (!explicitConditionImmunity(target, offGuard)) {
            changes.push({ id: invocation.occurrenceId + ':off-guard', type: 'ancestry.condition', entityId: target.id, source: catfolkDanceSource, data: { condition: json(offGuard) } });
            events.push({
              id: invocation.occurrenceId + ':cond:off-guard',
              type: 'condition.apply',
              transactionId: c.instance?.rootId ?? invocation.occurrenceId,
              actorId: actor.id,
              actionId: CATFOLK_DANCE,
              targetIds: [target.id],
              instance: c.instance,
              data: { condition: 'Off-Guard' },
            });
          }
        }
      }
      return { status: 'continue', changes, events, trace: [{ phase: 'effect', ruleId: CATFOLK_DANCE, outcome: 'applied', detail: `Acrobatics ${total} vs Reflex DC ${reflexDc} (${degree})`, source: catfolkDanceSource }] };
    },
  };
}

function graspingReachIssues(state: readonly Combatant[], actorId: string, weaponId: unknown, geometry: StrikeGeometry): { issue?: string; weapon?: WeaponAttack } {
  const actor = find(state, actorId);
  if (!actor || geometry.turnOwnerId !== actor.id || !ownsAncestryFeat(actor, 'leshy', 'Grasping Reach'))
    return { issue: 'Grasping Reach requires an eligible Leshy actor on their own turn' };
  if (combatActionRestrictions(actor, { id: GRASPING_REACH, traits: ['manipulate'] }).length || hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing'))
    return { issue: 'Actor cannot manipulate their grip right now' };
  const weapon = typeof weaponId === 'string' ? actor.weapons.find((w) => w.id === weaponId) : undefined;
  if (!weapon) return { issue: 'Select a valid weapon for Grasping Reach' };
  if (actor.graspingReachWeaponId !== weapon.id && !graspingReachWeaponEligible(actor, weapon))
    return { issue: 'Grasping Reach requires a wielded two-handed melee weapon (d6+) without the reach trait' };
  return { weapon };
}

export function createGraspingReachHandler(geometry: StrikeGeometry): EffectHandler<Combatant[]> {
  return {
    type: GRASPING_REACH,
    validate(state, invocation): RuleIssue[] {
      const c = invocation.action.context;
      const { issue } = graspingReachIssues(state, c.actorId, c.facts['grasping.weaponId'], geometry);
      return issue ? [{ code: 'grasping-reach-unavailable', ruleId: GRASPING_REACH, message: issue, source: graspingReachSource }] : [];
    },
    begin(state, invocation) {
      const c = invocation.action.context;
      const { issue, weapon } = graspingReachIssues(state, c.actorId, c.facts['grasping.weaponId'], geometry);
      const actor = find(state, c.actorId);
      if (issue || !actor || !weapon) throw Error(issue ?? 'Grasping Reach unavailable');
      const nextWeaponId = actor.graspingReachWeaponId === weapon.id ? null : weapon.id;
      return {
        status: 'continue',
        changes: [{ id: invocation.occurrenceId + ':toggle', type: 'ancestry.grasping-reach', entityId: actor.id, source: graspingReachSource, data: { weaponId: nextWeaponId } }],
        events: [],
        trace: [{ phase: 'effect', ruleId: GRASPING_REACH, outcome: 'applied', detail: nextWeaponId ? `Extended ${weapon.name} to 10 ft reach (-1 die step)` : `Returned ${weapon.name} to normal grasp`, source: graspingReachSource }],
      };
    },
  };
}

/** Reachable cells for Kobold Scamper (+5 ft status Speed, must start adjacent to an enemy and end non-adjacent to all enemies). */
export function scamperReachableCells(
  actor: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  state: readonly Combatant[],
): Map<string, ReachableCell> {
  const out = new Map<string, ReachableCell>();
  if (!ownsAncestryFeat(actor, 'kobold', 'Scamper')) return out;
  const enemies = state.filter((c) => isEnemyOf(actor, c));
  if (!enemies.some((e) => creatureDistanceFt(actor, e) <= 5)) return out;
  const boosted: Combatant = { ...actor, conditions: addOrUpdateCondition(actor.conditions, { name: 'Scamper', value: 5 }) };
  const cells = computeReachableCells(boosted, encounter, tileMap, [...state], 'stride');
  for (const [key, cell] of cells.entries()) {
    const [x, y] = key.split(',').map(Number);
    if (x === actor.x && y === actor.y) continue;
    const zFt = getTileElevationFt(x, y, tileMap);
    const dest = { ...actor, x, y, zFt };
    if (enemies.some((e) => creatureDistanceFt(dest, e) <= 5)) continue;
    out.set(key, cell);
  }
  return out;
}

type ResolvedMove = Extract<GroundPlan, { route: 'resolver' }>;
function planScamperMove(state: readonly Combatant[], actorId: string, x: number, y: number, geometry?: GroundGeometry): { issue?: string; move?: ResolvedMove } {
  const actor = find(state, actorId);
  if (!actor || !geometry?.strike || geometry.strike.turnOwnerId !== actor.id || !ownsAncestryFeat(actor, 'kobold', 'Scamper'))
    return { issue: 'Scamper requires an eligible Kobold actor on their own turn' };
  if (!Number.isInteger(x) || !Number.isInteger(y)) return { issue: 'Invalid Scamper destination' };
  const enemies = state.filter((c) => isEnemyOf(actor, c));
  if (!enemies.some((e) => creatureDistanceFt(actor, e) <= 5)) return { issue: 'Scamper requires starting adjacent to an enemy' };
  const dest = { ...actor, x, y, zFt: getTileElevationFt(x, y, geometry.tileMap) };
  if (enemies.some((e) => creatureDistanceFt(dest, e) <= 5)) return { issue: 'Scamper must end in a space not adjacent to any enemy' };
  const boostedState = state.map((c) => (c.id === actor.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Scamper', value: 5 }) } : c));
  const plan = planGroundMovement(boostedState, actor.id, 'stride', x, y, geometry);
  if (plan.route !== 'resolver' || plan.path.length < 2) return { issue: plan.route === 'resolver' ? 'Scamper must move to another square' : plan.reason };
  return { move: plan };
}

type SavedScamper = { kind: 'scamper-v1'; childId: string; move: ResolvedMove; childContinuation: Json };

export function createScamperHandler(
  geometry: GroundGeometry | undefined,
  mutate: MutationPort<Combatant[]>,
  movement: EffectHandler<Combatant[]>,
  stride: ActionDefinition,
): EffectHandler<Combatant[]> {
  const coords = (i: EffectInvocation) => ({ x: Number(i.action.context.facts['scamper.x'] ?? NaN), y: Number(i.action.context.facts['scamper.y'] ?? NaN) });
  const validate = (state: readonly Combatant[], invocation: EffectInvocation): RuleIssue[] => {
    const { x, y } = coords(invocation);
    const { issue } = planScamperMove(state, invocation.action.context.actorId, x, y, geometry);
    return issue ? [{ code: 'scamper-unavailable', ruleId: SCAMPER, message: issue, source: scamperSource }] : [];
  };
  const endChange = (id: string, actorId: string): StateChange => ({ id: id + ':scamper-end', type: 'ancestry.scamper-end', entityId: actorId, source: scamperSource, data: {} });
  return {
    type: SCAMPER,
    validate,
    begin(state, invocation, random): EventResolution {
      const parent = invocation.action.context.instance;
      const { x, y } = coords(invocation);
      const { issue, move } = planScamperMove(state, invocation.action.context.actorId, x, y, geometry);
      if (issue || !move || !parent) throw Error(issue ?? 'Scamper unavailable');
      const start: StateChange = { id: invocation.occurrenceId + ':scamper-start', type: 'ancestry.scamper-start', entityId: parent.actorId, source: scamperSource, data: {} };
      const withScamper = mutate(state, start);
      const childId = invocation.occurrenceId + ':stride';
      const childInv = activityChildInvocation(parent, childId, stride, movementChildFacts(move));
      const res = movement.begin(withScamper, childInv, random);
      if (res.status === 'pending') {
        const saved: SavedScamper = { kind: 'scamper-v1', childId, move, childContinuation: res.continuation };
        return { ...res, changes: [start, ...res.changes], continuation: json(saved) };
      }
      return { ...res, changes: [start, ...res.changes, endChange(invocation.occurrenceId, parent.actorId)] };
    },
    resume(state, invocation, value: Json, decision: ReactionDecision, random: RandomSource): EventResolution {
      const parent = invocation.action.context.instance;
      const saved = value as unknown as SavedScamper;
      if (!parent || saved?.kind !== 'scamper-v1') throw Error('Invalid Scamper continuation');
      const childInv = activityChildInvocation(parent, saved.childId, stride, movementChildFacts(saved.move));
      const res = movement.resume!(state, childInv, saved.childContinuation, decision, random);
      if (res.status === 'pending') {
        return { ...res, continuation: json({ ...saved, childContinuation: res.continuation }) };
      }
      return { ...res, changes: [...res.changes, endChange(invocation.occurrenceId, parent.actorId)] };
    },
  };
}

export function applyAncestryActionChange(state: readonly Combatant[], change: StateChange): Combatant[] {
  const d = change.data;
  if (change.type === 'ancestry.consume-guidance') {
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: consumeGuidance(c.conditions) } : c));
  }
  if (change.type === 'ancestry.condition') {
    const condition = d.condition as unknown as ConditionInstance;
    if (!condition?.name) throw Error('Missing ancestry condition');
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: addOrUpdateCondition(c.conditions, condition, c.hasBravery) } : c));
  }
  if (change.type === 'ancestry.goblin-song-immune') {
    const ids = Array.isArray(d.targetIds) ? d.targetIds.filter((v): v is string => typeof v === 'string') : [];
    return state.map((c) =>
      c.id === change.entityId ? { ...c, goblinSongImmuneByActorId: [...new Set([...(c.goblinSongImmuneByActorId ?? []), ...ids])] } : c,
    );
  }
  if (change.type === 'ancestry.grasping-reach') {
    const actor = find(state, change.entityId);
    if (!actor || !ownsAncestryFeat(actor, 'leshy', 'Grasping Reach')) throw Error('Invalid Grasping Reach actor');
    const weaponId = typeof d.weaponId === 'string' ? d.weaponId : undefined;
    if (weaponId) {
      const weapon = actor.weapons.find((w) => w.id === weaponId);
      if (!weapon || !graspingReachWeaponEligible(actor, weapon)) throw Error('Invalid Grasping Reach weapon');
    }
    return state.map((c) => (c.id === actor.id ? { ...c, graspingReachWeaponId: weaponId } : c));
  }
  if (change.type === 'ancestry.scamper-start') {
    return state.map((c) =>
      c.id === change.entityId ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Scamper', value: 5, durationRounds: 1, expiresOnId: c.id, expiresAt: 'end' }) } : c,
    );
  }
  if (change.type === 'ancestry.scamper-end') {
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: removeCondition(c.conditions, 'Scamper') } : c));
  }
  throw Error('Unknown ancestry action change ' + change.type);
}
