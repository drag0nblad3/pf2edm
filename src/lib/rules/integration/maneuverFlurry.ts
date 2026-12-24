import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionInstance, ActionRequest, EventResolution, Json, RandomSource, ReactionDecision } from '../core/contracts';
import type { EffectHandler, EffectInvocation, EffectRegistry } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { createActivity } from '../resolution/activities.mjs';
import { monkFlurryWeaponEligible, weaponReady } from '../../playerRules';
import { stanceStrikeProblem } from '../../earlyClassFeatures';
import { ownsPublishedFeat } from '../imports/ownedRuleAdmission';
import { hasActionGrant } from '../imports/actionGrants';
import { cannotAct } from '../combat/conditionState';
import { withinCreatureReach } from '../combat/gridGeometry';
import { meleeReachFt } from '../combat/sizeEffects';
import { activityChildInvocation } from './activityChild';
import { STRIKE, strikePilotIssues, type StrikeGeometry } from './atomicStrike';
import { runSequentialActivity, type SequentialContinuation } from './sequentialActivity';
import { createStrikeWindows } from './strikeWindows';

/** Flurry of Maneuvers (monk 4): a Flurry of Blows in which a Grapple, Shove or
 * Trip takes the place of one or both Strikes. With both Strikes kept it is the
 * ordinary Flurry, so at most one Strike is made here and no damage is combined. */
export const MANEUVER_FLURRY = 'feats:wz2edbLFnDKDNWWZ';
export const MANEUVER_FLURRY_EFFECT = 'activity.maneuver-flurry';
const source = { id: MANEUVER_FLURRY, kind: 'feat' as const, name: 'Flurry of Maneuvers' };
export const maneuverFlurryDefinition: ActionDefinition = {
  id: MANEUVER_FLURRY, source, automation: 'automated', traits: { action: [{ id: 'monk' }, { id: 'flourish' }] },
  costs: [{ id: MANEUVER_FLURRY + ':cost', resource: 'actions', amount: 1 }], target: { min: 1, max: 2, kind: 'creature' },
  effects: [{ id: MANEUVER_FLURRY + ':resolve', type: MANEUVER_FLURRY_EFFECT, data: {} }],
};
export const FLURRY_MANEUVERS = [{ actionId: 'basic:grapple', label: 'Grapple' }, { actionId: 'basic:shove', label: 'Shove' }, { actionId: 'basic:trip', label: 'Trip' }] as const;
/** One attack of the flurry: a maneuver, or a Strike with this weapon. */
export type FlurryStep = { targetId: string } & ({ maneuver: string } | { weaponId: string });
const isManeuver = (s: FlurryStep): s is FlurryStep & { maneuver: string } => 'maneuver' in s;
export const ownsManeuverFlurry = (a: Combatant) => ownsPublishedFeat(a, MANEUVER_FLURRY) && hasActionGrant(a, 'activity:flurry-of-blows');
export const flurryWeapons = (a: Combatant) => a.weapons.filter((w) => monkFlurryWeaponEligible(a, w) && weaponReady(a, w) && !stanceStrikeProblem(a, w));

export function maneuverFlurryIssue(state: readonly Combatant[], actorId: string, steps: readonly FlurryStep[], g?: StrikeGeometry): string | undefined {
  const a = state.find((c) => c.id === actorId);
  if (!a || a.side !== 'pc' || !ownsManeuverFlurry(a)) return 'Flurry of Maneuvers is not acquired';
  if (!g || g.turnOwnerId !== a.id || cannotAct(a)) return 'Requires your turn';
  if (a.flourishUsed) return 'Flourish already used this turn';
  if (a.finisherUsed) return 'No more attacks after a finisher';
  if (steps.length !== 2) return 'Choose two attacks';
  if (!steps.some(isManeuver)) return 'Replace at least one Strike; with two Strikes use Flurry of Blows';
  for (const s of steps) {
    const t = state.find((c) => c.id === s.targetId);
    if (!t || t.side === a.side || t.defeated) return 'Choose an opponent';
    if (isManeuver(s) ? !FLURRY_MANEUVERS.some((m) => m.actionId === s.maneuver) : !flurryWeapons(a).some((w) => w.id === s.weaponId)) return 'Choose a maneuver or an unarmed attack';
  }
  const first = steps[0];
  if (isManeuver(first)) return withinCreatureReach(a, state.find((c) => c.id === first.targetId)!, meleeReachFt(a)) ? undefined : 'The foe is out of reach';
  return strikePilotIssues(state, a.id, first.targetId, first.weaponId, g, 'subordinate', 0, false, STRIKE, true).join('; ') || undefined;
}
export const maneuverFlurryRequest = (id: string, actorId: string, steps: readonly FlurryStep[]): ActionRequest => ({ id, actorId, actionId: MANEUVER_FLURRY, targetIds: [...new Set(steps.map((s) => s.targetId))], choices: { flurry: steps.map((s) => ({ ...s })) } });

type Saved = SequentialContinuation & { kind: 'maneuver-flurry-v1'; steps: FlurryStep[] };
function readSteps(i: EffectInvocation): FlurryStep[] {
  const value = i.action.context.facts['activity.flurry'], targets = i.action.context.targetIds;
  if (!Array.isArray(value)) return [];
  return value.flatMap((v): FlurryStep[] => {
    if (!v || typeof v !== 'object' || Array.isArray(v) || typeof v.targetId !== 'string' || !targets.includes(v.targetId)) return [];
    return typeof v.maneuver === 'string' ? [{ targetId: v.targetId, maneuver: v.maneuver }] : typeof v.weaponId === 'string' ? [{ targetId: v.targetId, weaponId: v.weaponId }] : [];
  });
}
export function createManeuverFlurryHandler(g: StrikeGeometry | undefined, mutate: MutationPort<Combatant[]>, lookup: (id: string) => ActionDefinition | undefined, ports: () => ReturnType<EffectRegistry<Combatant[]>['ports']>): EffectHandler<Combatant[]> {
  const windows = g ? createStrikeWindows(g) : undefined;
  const program = (steps: readonly FlurryStep[]) => ({ id: MANEUVER_FLURRY, mapTiming: 'sequential' as const, steps: steps.map((s) => ({ actionId: isManeuver(s) ? s.maneuver : STRIKE, optional: true })) });
  const child = (i: EffectInvocation, id: string, s: FlurryStep & { maneuver: string }) => {
    const c = activityChildInvocation(i.action.context.instance!, id, lookup(s.maneuver)!, { 'athletics.assured': false });
    return { ...c.action, context: { ...c.action.context, targetIds: [s.targetId] } };
  };
  function issue(state: readonly Combatant[], i: EffectInvocation): string | undefined {
    const steps = readSteps(i), first = steps[0], bad = maneuverFlurryIssue(state, i.action.context.actorId, steps, g);
    if (bad || !first || !isManeuver(first)) return bad;
    return ports().effectSupport!(state as Combatant[], child(i, JSON.stringify([i.action.context.instance?.id ?? MANEUVER_FLURRY, 0]), first)).length ? 'That maneuver is not possible: check reach, size, height and a free hand' : undefined;
  }
  function run(state: readonly Combatant[], i: EffectInvocation, saved: Saved, random: RandomSource, response?: ReactionDecision): EventResolution {
    const parent = i.action.context.instance!, effects = ports();
    if (!g || !windows || saved.activity.instanceId !== parent.id || JSON.stringify(saved.steps) !== JSON.stringify(readSteps(i)) || JSON.stringify(saved.activity.plan) !== JSON.stringify(program(saved.steps))) throw Error('Invalid flurry continuation');
    return runSequentialActivity<Combatant[], Saved>(state as Combatant[], saved, {
      mutate,
      initialize: () => ({ changes: [{ id: parent.id + ':flourish', entityId: parent.actorId, type: 'strike.flourish', source, data: {} }] }),
      prepare(working, _saved, index) {
        const s = saved.steps[index], target = working.find((c) => c.id === s.targetId);
        if (!target || target.defeated) return 'skip';
        if (isManeuver(s)) return effects.effectSupport!(working as Combatant[], child(i, JSON.stringify([parent.id, index]), s)).length ? 'skip' : 'ready';
        return strikePilotIssues(working, parent.actorId, s.targetId, s.weaponId, g, 'subordinate', 0, false, STRIKE, true).length ? 'skip' : 'ready';
      },
      begin(working, _saved, index, id, rng) {
        const s = saved.steps[index];
        if (isManeuver(s)) return effects.resolvePhased!(working as Combatant[], child(i, id, s), rng);
        const instance: ActionInstance = { id, rootId: parent.rootId, parentId: parent.id, actorId: parent.actorId, actionId: STRIKE, mode: 'subordinate' };
        return windows.begin(working, i.action, { instance, targetId: s.targetId, weaponId: s.weaponId, activity: { map: working.find((c) => c.id === parent.actorId)!.attacksThisTurn, deferMap: false, penalty: 0, collectDamage: false } }, rng);
      },
      resume(working, _saved, index, id, continuation: Json, decision, rng) {
        const s = saved.steps[index];
        return isManeuver(s) ? effects.resumeResolution!(working as Combatant[], child(i, id, s), continuation, decision, rng) : windows.resume(working, i.action, continuation, decision, rng);
      },
    }, random, response);
  }
  return { type: MANEUVER_FLURRY_EFFECT,
    validate: (state, i) => { const reason = issue(state, i); return reason ? [{ code: 'maneuver-flurry-unavailable', ruleId: MANEUVER_FLURRY, message: reason, source }] : []; },
    begin(state, i, random) {
      const reason = issue(state, i), steps = readSteps(i);
      if (reason) throw Error(reason);
      return run(state, i, { kind: 'maneuver-flurry-v1', activity: createActivity(program(steps), i.action.context.instance!.id), steps }, random);
    },
    resume(state, i, value, decision, random) {
      const saved = structuredClone(value) as unknown as Saved;
      if (saved?.kind !== 'maneuver-flurry-v1') throw Error('Invalid flurry continuation');
      return run(state, i, saved, random, decision);
    } };
}
