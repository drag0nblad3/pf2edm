import {grantCombatTemporaryHp} from './combatTemporaryHp';
/**
 * Class stances (monk stances, magus Arcane Cascade) as rules-engine actions.
 * Each stance is a registered 1-action stance-trait action; entry goes through
 * the shared stance slot (../effects/stances.ts), so it is mutually exclusive
 * with every other stance (Point Blank, Everstand, ...) and honors the
 * one-round re-entry lockout. Stance benefits are read from stanceState by the
 * helpers in ../../earlyClassFeatures.ts.
 */
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionRequest, RuleIssue, StateChange } from '../core/contracts';
import type { EffectHandler } from '../core/effectRegistry';
import { enterStance } from '../effects/stances';
import { combatActionRestrictions } from './combatConditionProjection';
import {
  CLASS_STANCES, MONK_STANCES, classStanceActionId, classStanceFromActionId, isMonkStance, stanceEntryProblem, inexorableIronTempHp,
  type ClassStanceName,
} from '../../earlyClassFeatures';

export const CLASS_STANCE_EFFECT = 'stance.class';
const sourceFor = (stance: ClassStanceName) => ({
  id: isMonkStance(stance) ? MONK_STANCES[stance].sourceId : 'feats:arcane-cascade',
  kind: 'feat' as const,
  name: stance,
});

export const classStanceActionIds: readonly string[] = CLASS_STANCES.map(classStanceActionId);

export const classStanceDefinitions: readonly ActionDefinition[] = CLASS_STANCES.map(stance => {
  const id = classStanceActionId(stance);
  return {
    id, source: sourceFor(stance), automation: 'automated', traits: { action: [{ id: 'stance' }] },
    costs: [{ id: id + ':action', resource: 'actions', amount: 1 }],
    target: { min: 0, max: 0, kind: 'self' },
    effects: [{ id: id + ':enter', type: CLASS_STANCE_EFFECT, data: { stance } }],
  } as ActionDefinition;
});

export function classStanceRequest(id: string, actorId: string, stance: ClassStanceName): ActionRequest {
  return { id, actorId, actionId: classStanceActionId(stance), targetIds: [] };
}

/** Shared-stance plan plus class requirements (acquired, unarmored monk, on the ground). */
export function classStancePlan(actor: Combatant, stance: ClassStanceName, inEncounter: boolean) {
  const problem = stanceEntryProblem({ ...actor, armored: actor.wearingArmor }, stance)
    ?? (combatActionRestrictions(actor, { id: classStanceActionId(stance), traits: ['stance'] }).length ? `You can't enter ${stance} now.` : undefined);
  const id = classStanceActionId(stance);
  const plan = enterStance(actor.stanceState ?? {}, id, [id], actor.stanceTurnSequence ?? 0, inEncounter, !problem);
  return !plan.ok && problem ? { ok: false as const, reason: problem } : plan;
}

const actorFor = (state: readonly Combatant[], id: string) => state.find(c => c.id === id);

export function createClassStanceHandler(turnOwnerId: string | undefined): EffectHandler<Combatant[]> {
  const issues = (state: readonly Combatant[], actorId: string, stance: ClassStanceName): RuleIssue[] => {
    const actor = actorFor(state, actorId);
    const plan = actor ? classStancePlan(actor, stance, turnOwnerId === actor.id) : undefined;
    return plan?.ok ? [] : [{ code: 'stance-unavailable', ruleId: classStanceActionId(stance), source: sourceFor(stance), message: plan && !plan.ok ? plan.reason : 'Actor unavailable' }];
  };
  const stanceOf = (data: unknown): ClassStanceName => {
    const stance = (data as { stance?: unknown } | undefined)?.stance;
    const found = typeof stance === 'string' ? CLASS_STANCES.find(s => s === stance) : undefined;
    if (!found) throw Error('Unknown class stance');
    return found;
  };
  return {
    type: CLASS_STANCE_EFFECT,
    validate: (state, invocation) => issues(state, invocation.action.context.actorId, stanceOf(invocation.effect.data)),
    begin: (_state, invocation) => {
      const stance = stanceOf(invocation.effect.data);
      return { status: 'continue', changes: [{ id: invocation.occurrenceId, entityId: invocation.action.context.actorId, type: CLASS_STANCE_EFFECT, source: sourceFor(stance), data: { stance } }], events: [], trace: [] };
    },
  } as EffectHandler<Combatant[]>;
}

/** Applies an entered class stance: shared stance slot plus Inexorable Iron temp HP. */
export function applyClassStanceChange(actor: Combatant, change: StateChange): Combatant {
  const stance = classStanceFromActionId(classStanceActionId((change.data as { stance: ClassStanceName }).stance));
  if (!stance) throw Error('Unknown class stance');
  const plan = classStancePlan(actor, stance, true);
  if (!plan.ok) throw Error(plan.reason);
  const entered = { ...actor, stanceState: plan.state };
  return grantCombatTemporaryHp(entered,inexorableIronTempHp(entered),'arcane-cascade:'+entered.id);
}
