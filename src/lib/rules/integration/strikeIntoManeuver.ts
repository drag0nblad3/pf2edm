import type { Combatant, WeaponAttack } from '../../../types/pf2e';
import type { ActionDefinition, ActionInstance, ActionRequest, EventResolution, Json, RandomSource, ReactionDecision } from '../core/contracts';
import type { EffectHandler, EffectInvocation, EffectRegistry } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { createActivity } from '../resolution/activities.mjs';
import { ownsPublishedFeat } from '../imports/ownedRuleAdmission';
import { cannotAct, hasCondition } from '../combat/conditionState';
import { activityChildInvocation } from './activityChild';
import { SLAM_DOWN } from './ordinaryAthleticsActions';
import { STRIKE, strikePilotIssues, type StrikeGeometry } from './atomicStrike';
import { runSequentialActivity, type SequentialContinuation } from './sequentialActivity';
import { createStrikeWindows } from './strikeWindows';

/** "Make a melee Strike. If it hits and deals damage, you can attempt a maneuver
 * against the same creature." Both attacks count toward the multiple attack
 * penalty, which rises only after both of them. */
export const STRIKE_INTO_MANEUVER_EFFECT = 'activity.strike-into-maneuver';
interface Row { id: string; name: string; maneuver: 'basic:trip' | 'basic:disarm'; verb: string; cost: 1 | 2; traits: readonly string[]; /** A hit is enough, even one that deals no damage. */ onHit?: true }
const ROWS: readonly Row[] = [
  { id: SLAM_DOWN, name: 'Slam Down', maneuver: 'basic:trip', verb: 'Trip', cost: 2, traits: ['fighter', 'flourish'] },
  { id: 'feats:nL82Dzh0QwkNkJDA', name: 'Disarming Assault', maneuver: 'basic:disarm', verb: 'Disarm', cost: 1, traits: ['barbarian', 'flourish', 'rage'], onHit: true },
];
const source = (row: Row) => ({ id: row.id, kind: 'feat' as const, name: row.name });
export const strikeIntoManeuver = (id: string) => ROWS.find((row) => row.id === id);
export const strikeIntoManeuverDefinitions: readonly ActionDefinition[] = ROWS.map((row) => ({
  id: row.id, source: source(row), automation: 'automated', traits: { action: row.traits.map((id) => ({ id })) },
  costs: [{ id: row.id + ':cost', resource: 'actions', amount: row.cost }], target: { min: 1, max: 1, kind: 'creature' },
  effects: [{ id: row.id + ':resolve', type: STRIKE_INTO_MANEUVER_EFFECT, data: {} }],
}));
export const strikeIntoManeuverWeapons = (a: Combatant): WeaponAttack[] => a.weapons.filter((w) => !w.isRanged);
export const strikeIntoManeuverRequest = (id: string, actorId: string, actionId: string, targetId: string, weaponId: string, attempt: boolean): ActionRequest => ({ id, actorId, actionId, targetIds: [targetId], choices: { weaponId, attempt } });

export function strikeIntoManeuverIssue(state: readonly Combatant[], actorId: string, actionId: string, targetId: string, weaponId: string, g?: StrikeGeometry): string | undefined {
  const row = strikeIntoManeuver(actionId), a = state.find((c) => c.id === actorId), w = a?.weapons.find((x) => x.id === weaponId);
  if (!row || !a || a.side !== 'pc' || !ownsPublishedFeat(a, row.id)) return (row?.name ?? 'This feat') + ' is not acquired';
  if (!g || g.turnOwnerId !== a.id || cannotAct(a)) return 'Requires your turn';
  if (a.flourishUsed) return 'Flourish already used this turn';
  if (row.traits.includes('rage') && !hasCondition(a, 'Raging')) return 'You must be raging';
  if (!w || w.isRanged) return row.name + ' is a melee Strike';
  return strikePilotIssues(state, a.id, targetId, w.id, g, 'subordinate', 0, false, STRIKE, true).join('; ') || undefined;
}

type Saved = SequentialContinuation & { kind: 'strike-into-maneuver-v1'; weaponId: string; attempt: boolean; map: number; vitality: number };
export function createStrikeIntoManeuverHandler(g: StrikeGeometry | undefined, mutate: MutationPort<Combatant[]>, lookup: (id: string) => ActionDefinition | undefined, ports: () => ReturnType<EffectRegistry<Combatant[]>['ports']>): EffectHandler<Combatant[]> {
  const windows = g ? createStrikeWindows(g) : undefined;
  const rowOf = (i: EffectInvocation) => strikeIntoManeuver(i.action.definition.id)!;
  const weaponOf = (i: EffectInvocation) => String(i.action.context.facts['activity.weaponId'] ?? '');
  const program = (row: Row) => ({ id: row.id, mapTiming: 'sequential' as const, steps: [{ actionId: STRIKE, optional: true }, { actionId: row.maneuver, optional: true }] });
  const vitality = (c?: Combatant) => (c ? c.currentHp + c.tempHp : 0);
  const issue = (state: readonly Combatant[], i: EffectInvocation) => strikeIntoManeuverIssue(state, i.action.context.actorId, i.action.definition.id, i.action.context.targetIds[0], weaponOf(i), g);
  const child = (i: EffectInvocation, id: string) => {
    const c = activityChildInvocation(i.action.context.instance!, id, lookup(rowOf(i).maneuver)!, { 'athletics.assured': false });
    return { ...c.action, context: { ...c.action.context, targetIds: [i.action.context.targetIds[0]] } };
  };
  function run(state: readonly Combatant[], i: EffectInvocation, saved: Saved, random: RandomSource, response?: ReactionDecision): EventResolution {
    const parent = i.action.context.instance!, effects = ports(), targetId = i.action.context.targetIds[0];
    if (!g || !windows || saved.activity.instanceId !== parent.id || saved.weaponId !== weaponOf(i) || JSON.stringify(saved.activity.plan) !== JSON.stringify(program(rowOf(i)))) throw Error('Invalid ' + rowOf(i).name + ' continuation');
    return runSequentialActivity<Combatant[], Saved>(state as Combatant[], saved, {
      mutate,
      initialize: () => ({ changes: [{ id: parent.id + ':flourish', entityId: parent.actorId, type: 'strike.flourish', source: source(rowOf(i)), data: {} }] }),
      prepare(working, _saved, index) {
        const target = working.find((c) => c.id === targetId);
        if (!target || target.defeated) return 'skip';
        if (!index) return strikePilotIssues(working, parent.actorId, targetId, saved.weaponId, g, 'subordinate', 0, false, STRIKE, true).length ? 'skip' : 'ready';
        const blow = working.find((c) => c.id === parent.actorId)?.lastActionStrike;
        const landed = rowOf(i).onHit ? blow?.hit === true && blow.targetId === targetId : vitality(target) < saved.vitality;
        return !saved.attempt || !landed || effects.effectSupport!(working as Combatant[], child(i, JSON.stringify([parent.id, 1]))).length ? 'skip' : 'ready';
      },
      begin(working, _saved, index, id, rng) {
        if (index) return effects.resolvePhased!(working as Combatant[], child(i, id), rng);
        const instance: ActionInstance = { id, rootId: parent.rootId, parentId: parent.id, actorId: parent.actorId, actionId: STRIKE, mode: 'subordinate' };
        return windows.begin(working, i.action, { instance, targetId, weaponId: saved.weaponId, activity: { map: saved.map, deferMap: false, penalty: 0, collectDamage: false } }, rng);
      },
      resume(working, _saved, index, id, continuation: Json, decision, rng) {
        return index ? effects.resumeResolution!(working as Combatant[], child(i, id), continuation, decision, rng) : windows.resume(working, i.action, continuation, decision, rng);
      },
    }, random, response);
  }
  return { type: STRIKE_INTO_MANEUVER_EFFECT,
    validate: (state, i) => { const reason = issue(state, i); return reason ? [{ code: 'strike-into-maneuver-unavailable', ruleId: i.action.definition.id, message: reason, source: i.action.definition.source }] : []; },
    begin(state, i, random) {
      const reason = issue(state, i), a = state.find((c) => c.id === i.action.context.actorId);
      if (reason || !a) throw Error(reason ?? 'Missing actor');
      return run(state, i, { kind: 'strike-into-maneuver-v1', activity: createActivity(program(rowOf(i)), i.action.context.instance!.id), weaponId: weaponOf(i),
        attempt: i.action.context.facts['activity.attempt'] !== false, map: a.attacksThisTurn, vitality: vitality(state.find((c) => c.id === i.action.context.targetIds[0])) }, random);
    },
    resume(state, i, value, decision, random) {
      const saved = structuredClone(value) as unknown as Saved;
      if (saved?.kind !== 'strike-into-maneuver-v1') throw Error('Invalid Strike continuation');
      return run(state, i, saved, random, decision);
    } };
}
