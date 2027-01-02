import { hasScopedEffect, refreshScopedEffect } from '../effects/sourceScopedEffects';
import type { Combatant, ConditionInstance, DegreeOfSuccess, SkillKey } from '../../../types/pf2e';
import type { DieRoller } from '../resolution/checks';
import { evaluateDegreeOfSuccess } from '../../pf2eRules';
import { enterStance } from '../effects/stances';
import { combatReactionEligible } from './combatReactionDebit';
import { cannotAct, hasCondition } from '../combat/conditionState';
import { resolveCombatSkillCheck, resolveRolledEffectSave } from '../combat/statistics';
import { levelBasedDC } from '../resolution/levelBasedDC';

const levelDc = (level: number): number => levelBasedDC(Math.max(0, Math.min(20, Math.round(level))));
import { mentalEffects } from './soothingVials';
import { grantCombatTemporaryHp } from './combatTemporaryHp';
import { settleCombatConditionList } from './combatConditionGrants';
import { withinSpellAura } from '../../playerRules';
import { weaponHeld } from '../../playerEquipmentRules';
import { DEVRIN_STANCE_ACTION_ID, DEVRIN_STANCE_EXPANDED_ACTION_ID } from '../combat/skillAuras';
import { creatureDistanceFt } from '../combat/gridGeometry';

export const MARSHAL_DEDICATION_ID = 'feats:MYzRfNExDYp25rro';
export const INSPIRING_MARSHAL_STANCE_ID = 'feats:bvOsJNeI0ewvQsFa';
export const DREAD_MARSHAL_STANCE_ID = 'feats:R7c4PyTNkZb0yvoT';
export const STRATEGIST_STANCE_ID = 'feats:fJwsZM6WXwP8EStV';
export const DEVRIN_STANCE_ID = 'feats:OqqytsF2RIjB0EPR';
export const STEEL_YOURSELF_ID = 'feats:4Y7wKFogGB0LZ5ZA';
export const SNAP_OUT_OF_IT_MARSHAL_ID = 'feats:zbnL5OP4zVaNFcq8';
export const PUSH_BACK_THE_DEAD_ID = 'feats:BtZJJClWCpc31Ven';

export const INSPIRING_STANCE_ACTION_ID = 'feat:inspiring-marshal-stance';
export const DREAD_STANCE_ACTION_ID = 'feat:dread-marshal-stance';
export const STRATEGIST_STANCE_ACTION_ID = 'feat:strategist-stance';
export const STRATEGIST_STANCE_EXPANDED_ACTION_ID = 'feat:strategist-stance-expanded';

export type MarshalStanceKey = 'inspiring' | 'dread' | 'strategist' | 'devrin';

const STANCE_SPECS: Readonly<Record<MarshalStanceKey, {
  featId: string;
  name: string;
  actionId: string;
  skill: 'diplomacy' | 'intimidation' | 'society' | 'deception';
  dcOffset: number;
  /** The stance a critical success enters, with a 20-foot aura. */
  expanded?: string;
}>> = {
  inspiring: {
    featId: INSPIRING_MARSHAL_STANCE_ID,
    name: 'Inspiring Marshal Stance',
    actionId: INSPIRING_STANCE_ACTION_ID,
    skill: 'diplomacy',
    dcOffset: -2,
  },
  dread: {
    featId: DREAD_MARSHAL_STANCE_ID,
    name: 'Dread Marshal Stance',
    actionId: DREAD_STANCE_ACTION_ID,
    skill: 'intimidation',
    dcOffset: -2,
  },
  strategist: {
    featId: STRATEGIST_STANCE_ID,
    name: 'Strategist Stance',
    actionId: STRATEGIST_STANCE_ACTION_ID,
    skill: 'society',
    dcOffset: 0,
    expanded: STRATEGIST_STANCE_EXPANDED_ACTION_ID,
  },
  devrin: {
    featId: DEVRIN_STANCE_ID,
    name: "Devrin's Cunning Stance",
    actionId: DEVRIN_STANCE_ACTION_ID,
    skill: 'deception',
    dcOffset: 0,
    expanded: DEVRIN_STANCE_EXPANDED_ACTION_ID,
  },
};

const norm = (s: string) => s.trim().toLowerCase();

/** Check that a combatant owns Marshal Dedication plus a level-4 follow-up.
 * Accepts exact published source IDs when present; falls back to unambiguous
 * name matching only when the source ID is absent (older sheets/imports). */
export function ownsMarshalFollowup(
  actor: Pick<Combatant, 'side' | 'defeated' | 'level' | 'feats'>,
  featId: string,
  featName: string,
): boolean {
  if (actor.side !== 'pc' || actor.defeated) return false;
  const feats = actor.feats ?? [];
  const hasRoot = feats.some((f) =>
    f.publishedFeatSourceId === MARSHAL_DEDICATION_ID ||
    (!f.publishedFeatSourceId && norm(f.name) === 'marshal dedication'));
  if (!hasRoot) return false;
  return feats.some((f) =>
    f.publishedFeatSourceId === featId ||
    (!f.publishedFeatSourceId && norm(f.name) === norm(featName)));
}

/** Marshal's aura radius: 15 ft normally, or 20 ft after a critical success to enter a stance that widens it. */
export function marshalAuraRadiusFt(actor: Pick<Combatant, 'stanceState'>): number {
  return Object.values(STANCE_SPECS).some((s) => s.expanded && s.expanded === actor.stanceState?.active?.id) ? 20 : 15;
}

/** Strategist Stance: once per turn, learning about an enemy leaves it off-guard to the next attack by the marshal or an ally in the aura. */
export function strategistOffGuard(state: Combatant[], actorId: string, targetId: string): Combatant[] {
  const actor = state.find((c) => c.id === actorId), active = actor?.stanceState?.active?.id;
  const target = state.find((c) => c.id === targetId);
  if (!actor || actor.defeated || !target || target.defeated || target.side === actor.side || (active !== STRATEGIST_STANCE_ACTION_ID && active !== STRATEGIST_STANCE_EXPANDED_ACTION_ID) || !ownsMarshalFollowup(actor, STRATEGIST_STANCE_ID, 'Strategist Stance')) return state;
  const scope = { ownerId: actor.id, targetId: actor.id, sourceId: STRATEGIST_STANCE_ID, option: 'recalled' };
  if (hasScopedEffect(actor.sourceScopedEffects ?? [], scope)) return state;
  return state.map((c) => c.id === actor.id
    ? { ...c, sourceScopedEffects: refreshScopedEffect(c.sourceScopedEffects ?? [], scope, { kind: 'turns', actorId: actor.id, boundary: 'end', remaining: 1 }) }
    : c.id === target.id
      ? { ...c, conditions: [...c.conditions.filter((k) => k.name !== 'Strategist Stance'), { name: 'Strategist Stance', sourceId: actor.id, nextAttack: { offGuard: true, alliesOf: actor.side, withinFt: marshalAuraRadiusFt(actor) } }] }
      : c);
}

/** Know Your Enemy (marshal 8): in Strategist Stance, allies in the aura who are trained in the skill of the marshal's
 * Recall Knowledge check can Aid it as a reaction without preparing. */
export const hasStrategistStance = (c: Pick<Combatant, 'stanceState'>) => [STRATEGIST_STANCE_ACTION_ID, STRATEGIST_STANCE_EXPANDED_ACTION_ID].includes(c.stanceState?.active?.id ?? '');
export const KNOW_YOUR_ENEMY_ID = 'feats:tlqz29fgp45bjSg6';
export const recallOptionSkill = (optionId: string) => /^skill:([a-z]+)$/.exec(optionId)?.[1] as SkillKey | undefined;
export function knowYourEnemyAiders(state: readonly Combatant[], marshal: Combatant, optionId: string, blocked: (a: Combatant, b: Combatant) => boolean): Combatant[] {
  const skill = recallOptionSkill(optionId);
  if (!skill || marshal.level < 8 || !hasStrategistStance(marshal) || !ownsMarshalFollowup(marshal, KNOW_YOUR_ENEMY_ID, 'Know Your Enemy')) return [];
  return state.filter((c) => c.side === 'pc' && allyInMarshalAura(marshal, c, blocked(marshal, c)) && (c.skillRanks?.[skill] ?? 0) >= 2 && combatReactionEligible(c) && !cannotAct(c) && !hasCondition(c, 'Confused'));
}

/** Active Marshal stance aura condition projected onto the Marshal and allies in range. */
export function marshalStanceAuraCondition(
  source: Combatant,
): ConditionInstance | undefined {
  const activeId = source.stanceState?.active?.id;
  if (activeId === INSPIRING_STANCE_ACTION_ID) {
    return { name: 'Inspiring Marshal Aura', sourceId: source.id };
  }
  if (activeId === DREAD_STANCE_ACTION_ID) {
    // The marshal's wielded weapon sets the bonus the aura gives everyone in it.
    const dice = Math.max(1, ...source.weapons.filter((w) => weaponHeld(source, w)).map((w) => w.damageDice ?? 1));
    return { name: 'Dread Marshal Aura', value: dice, sourceId: source.id };
  }
  if (activeId === STRATEGIST_STANCE_ACTION_ID || activeId === STRATEGIST_STANCE_EXPANDED_ACTION_ID) {
    return { name: 'Strategist Marshal Aura', sourceId: source.id };
  }
  if (activeId === DEVRIN_STANCE_ACTION_ID || activeId === DEVRIN_STANCE_EXPANDED_ACTION_ID) {
    return { name: 'Devrin Marshal Aura', sourceId: source.id };
  }
  return undefined;
}

function isLockedOut(actor: Pick<Combatant, 'conditions'>, actionId: string): boolean {
  return actor.conditions.some(
    (c) => c.name === 'Marshal Stance Lockout' &&
      c.sourceId === actionId &&
      (c.durationRounds === undefined || c.durationRounds > 0),
  );
}

/** Enter one of the marshal's stances.
 * Reuses `enterStance` for mutual exclusion and the 1-round stance lockout, and
 * adds a 10-round lockout condition on critical failure. */
export function resolveMarshalStance(
  actor: Combatant,
  stance: MarshalStanceKey,
  inEncounter: boolean,
  roll: DieRoller,
  warfareLoreModifier?: number,
): { ok: true; actor: Combatant; degree: DegreeOfSuccess; dc: number; total: number; detail: string } | { ok: false; reason: string } {
  const spec = STANCE_SPECS[stance];
  if (!ownsMarshalFollowup(actor, spec.featId, spec.name)) {
    return { ok: false, reason: `${spec.name} is not owned` };
  }
  if (isLockedOut(actor, spec.actionId)) {
    return { ok: false, reason: `${spec.name} is locked out for 1 minute after a critical failure` };
  }
  if (stance === 'strategist') {
    const hasSociety = (actor.skillRanks?.society ?? 0) >= 2;
    if (!hasSociety && warfareLoreModifier === undefined) {
      return { ok: false, reason: 'Strategist Stance requires being trained in Society or Warfare Lore' };
    }
  } else if ((actor.skillRanks?.[spec.skill] ?? 0) < 2) {
    return { ok: false, reason: `${spec.name} requires being trained in ${spec.skill}` };
  }

  // One stance action a round, whether or not the check succeeds.
  const sequence = actor.stanceTurnSequence ?? 0, ready = enterStance(actor.stanceState ?? {}, spec.actionId, [spec.actionId], sequence, inEncounter, true);
  if (!ready.ok) return { ok: false, reason: ready.reason };
  const spent = { ...actor, stanceState: { ...actor.stanceState, lastEnteredTurn: sequence } };

  const dc = levelDc(actor.level) + spec.dcOffset;
  const natural = roll(20);
  let total: number;
  if (stance === 'strategist' && warfareLoreModifier !== undefined) {
    const societyMod = (actor.skillRanks?.society ?? 0) >= 2
      ? resolveCombatSkillCheck(actor, 'society').total
      : Number.NEGATIVE_INFINITY;
    total = natural + Math.max(societyMod, warfareLoreModifier);
  } else {
    total = natural + resolveCombatSkillCheck(actor, spec.skill).total;
  }

  const degree = evaluateDegreeOfSuccess(natural, total, dc);
  if (degree === 'criticalFailure') {
    const lockout: ConditionInstance = {
      name: 'Marshal Stance Lockout',
      sourceId: spec.actionId,
      durationRounds: 10,
    };
    const nextConditions = settleCombatConditionList(spent, [...actor.conditions, lockout]);
    return {
      ok: true,
      actor: nextConditions,
      degree,
      dc,
      total,
      detail: `${spec.name}: ${total} vs DC ${dc} (Critical Failure — cannot retry for 1 minute).`,
    };
  }
  if (degree === 'failure') {
    return {
      ok: true,
      actor: spent,
      degree,
      dc,
      total,
      detail: `${spec.name}: ${total} vs DC ${dc} (Failure — stance not entered).`,
    };
  }

  const activeId = degree === 'criticalSuccess' && spec.expanded ? spec.expanded : spec.actionId;
  const plan = enterStance(actor.stanceState ?? {}, activeId, [activeId], actor.stanceTurnSequence ?? 0, inEncounter, true);
  if (!plan.ok) return { ok: false, reason: plan.reason };

  const auraNote = activeId === spec.expanded ? ' (20-foot aura)' : '';
  return {
    ok: true,
    actor: { ...actor, stanceState: plan.state },
    degree,
    dc,
    total,
    detail: `${spec.name}: ${total} vs DC ${dc} (${degree}) — entered stance${auraNote}.`,
  };
}

function allyInMarshalAura(
  marshal: Combatant,
  ally: Combatant,
  lineBlocked = false,
): boolean {
  if (marshal.id === ally.id || ally.side !== 'pc' || ally.defeated) return false;
  return withinSpellAura(marshalAuraRadiusFt(marshal), creatureDistanceFt(marshal, ally), lineBlocked);
}

/** Steel Yourself! (feats:4Y7wKFogGB0LZ5ZA): grant an ally in your Marshal's
 * aura Cha temp HP and a +2 circumstance bonus to Fortitude saves until the
 * start of your next turn. */
export function resolveSteelYourself(
  marshal: Combatant,
  ally: Combatant,
  lineBlocked = false,
): { ok: true; ally: Combatant; tempHp: number; detail: string } | { ok: false; reason: string } {
  if (!ownsMarshalFollowup(marshal, STEEL_YOURSELF_ID, 'Steel Yourself!')) {
    return { ok: false, reason: 'Steel Yourself! is not owned' };
  }
  if (hasCondition(ally, 'Deafened')) return { ok: false, reason: `${ally.name} cannot hear you` };
  if (!allyInMarshalAura(marshal, ally, lineBlocked)) {
    return { ok: false, reason: 'Target must be an ally within your Marshal aura' };
  }
  const tempHp = Math.max(0, marshal.playerAttributes?.cha ?? 0);
  const withTemp = tempHp > 0 ? grantCombatTemporaryHp(ally, tempHp, 'Steel Yourself!', undefined, undefined, marshal.id) : ally;
  const filtered = withTemp.conditions.filter((c) => c.name !== 'Steel Yourself!');
  const next = settleCombatConditionList(withTemp, [
    ...filtered,
    { name: 'Steel Yourself!', sourceId: marshal.id, durationRounds: 1, expiresAt: 'start', expiresOnId: marshal.id },
  ]);
  return {
    ok: true,
    ally: next,
    tempHp,
    detail: `Steel Yourself!: ${ally.name} gains ${tempHp} temporary HP and +2 circumstance to Fortitude saves.`,
  };
}

/** Snap Out of It! (Marshal) (feats:zbnL5OP4zVaNFcq8): an ally in your aura
 * affected by a mental effect (≤ 1 minute) gets an immediate Will save (+1 circ)
 * to end it, and becomes immune to Snap Out of It! for 10 minutes. */
export function resolveSnapOutOfItMarshal(
  marshal: Combatant,
  ally: Combatant,
  effectKeyChoice: string | undefined,
  roll: DieRoller,
  lineBlocked = false,
): { ok: true; ally: Combatant; degree: DegreeOfSuccess; ended: boolean; detail: string } | { ok: false; reason: string } {
  if (!ownsMarshalFollowup(marshal, SNAP_OUT_OF_IT_MARSHAL_ID, 'Snap Out of It! (Marshal)')) {
    return { ok: false, reason: 'Snap Out of It! (Marshal) is not owned' };
  }
  if (hasCondition(ally, 'Deafened')) return { ok: false, reason: `${ally.name} cannot hear you` };
  if (!allyInMarshalAura(marshal, ally, lineBlocked)) {
    return { ok: false, reason: 'Target must be an ally within your Marshal aura' };
  }
  if (hasCondition(ally, 'Snap Out of It Immunity')) {
    return { ok: false, reason: `${ally.name} is temporarily immune to Snap Out of It!` };
  }
  const eligible = mentalEffects(ally).filter((e) =>
    e.origin.save === 'will' &&
    e.conditions.every((c) => c.durationRounds === undefined || c.durationRounds <= 10));
  const effect = eligible.find((e) => e.key === effectKeyChoice);
  if (!effect) {
    return { ok: false, reason: 'No eligible mental Will-save effect (duration ≤ 1 minute) on target ally' };
  }

  const natural = roll(20);
  const save = resolveRolledEffectSave(
    ally,
    'will',
    natural,
    effect.origin.dc,
    effect.origin.traits,
    [{ source: 'Snap Out of It! (Marshal)', type: 'circumstance', value: 1 }],
  );
  const ended = save.degree === 'success' || save.degree === 'criticalSuccess';
  const remaining = ended ? ally.conditions.filter((c) => !effect.conditions.includes(c)) : ally.conditions;
  const next = settleCombatConditionList(ally, [
    ...remaining,
    { name: 'Snap Out of It Immunity', sourceId: marshal.id, durationRounds: 100 },
  ]);
  return {
    ok: true,
    ally: next,
    degree: save.degree,
    ended,
    detail: `Snap Out of It!: ${ally.name} Will ${save.rollTotal} vs DC ${effect.origin.dc}${ended ? `, ends ${effect.label.replace(/ \(DC \d+\)$/, '')}` : ', effect remains'} (immune 10 minutes).`,
  };
}

/** Push Back the Dead! (feats:BtZJJClWCpc31Ven): ally in aura gains +2 circ to
 * saves vs undead effects and resistance to undead Strikes equal to floor(Cha/2). */
export function resolvePushBackTheDead(
  marshal: Combatant,
  ally: Combatant,
  lineBlocked = false,
): { ok: true; ally: Combatant; resistance: number; detail: string } | { ok: false; reason: string } {
  if (!ownsMarshalFollowup(marshal, PUSH_BACK_THE_DEAD_ID, 'Push Back the Dead!')) {
    return { ok: false, reason: 'Push Back the Dead! is not owned' };
  }
  if (hasCondition(ally, 'Deafened')) return { ok: false, reason: `${ally.name} cannot hear you` };
  if (!allyInMarshalAura(marshal, ally, lineBlocked)) {
    return { ok: false, reason: 'Target must be an ally within your Marshal aura' };
  }
  const resistance = Math.floor(Math.max(0, marshal.playerAttributes?.cha ?? 0) / 2);
  const filtered = ally.conditions.filter((c) => c.name !== 'Push Back the Dead!');
  const next = settleCombatConditionList(ally, [
    ...filtered,
    { name: 'Push Back the Dead!', value: resistance, sourceId: marshal.id },
  ]);
  return {
    ok: true,
    ally: next,
    resistance,
    detail: `Push Back the Dead!: ${ally.name} gains +2 circumstance vs undead effects and resistance ${resistance} to undead Strikes.`,
  };
}

export { marshalSaveModifiers } from './combatConditionModifiers';

/** Resistance to Strikes made by undead creatures from Push Back the Dead!. */
export function marshalUndeadStrikeResistance(
  target: Pick<Combatant, 'conditions'>,
  attackerTraits?: readonly string[],
): number {
  const isUndead = attackerTraits?.some((t) => t.trim().toLowerCase() === 'undead') ?? false;
  if (!isUndead) return 0;
  const cond = target.conditions.find((c) => c.name === 'Push Back the Dead!');
  return cond ? Math.max(0, cond.value ?? 0) : 0;
}

/** Apply Frightened 1 when an attacker in Dread Marshal Aura critically hits with a Strike. */
export function applyDreadMarshalCritFrightened(
  attacker: Pick<Combatant, 'conditions'>,
  target: Combatant,
): Combatant {
  if (!hasCondition(attacker as Combatant, 'Dread Marshal Aura')) return target;
  const existing = target.conditions.find((c) => c.name === 'Frightened');
  if ((existing?.value ?? 0) >= 1) return target;
  return settleCombatConditionList(target, [
    ...target.conditions.filter((c) => c.name !== 'Frightened'),
    { name: 'Frightened', value: 1, sourceId: 'dread-marshal-stance' },
  ]);
}
