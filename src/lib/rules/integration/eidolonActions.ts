import { SIZES, shrinkSizes } from './eidolonSizes';
import type { Combatant } from '../../../types/pf2e';
import { cannotAct, hasCondition, unseenStateFor } from '../combat/conditionState';
import { canPlaceFootprint, creatureDistanceFt, footprintFits, footprintsOverlap,isNear} from '../combat/gridGeometry';
import { EIDOLON_TETHER_FT, MELD_INTO_EIDOLON, REACTIVE_DISMISSAL, SWARM_EIDOLON, isDispersedSwarm, isDismissing, isMeldedSummoner, markDismissing, withinTether } from '../combat/eidolonTether';
import { getPf2eDistanceFt3D, getTileElevationFt } from '../../combatEngine';
import { applyNonTraversalPlacement } from '../combat/legacyBoardMovement';
import { checkCreatureLine } from '../combat/visibility';
import { exclusiveScopedEffect, hasScopedEffect, refreshScopedEffect } from '../effects/sourceScopedEffects';
import { acquiredClassFeat } from '../../playerClassFeatOwnership';
import { combatReactionEligible, spendCombatReaction } from './combatReactionDebit';
import type { StrikeGeometry } from './atomicStrike';
import { safeMoveOptions } from './delegatedTacticMovement';
import { sharedEffectiveMaxHp } from './dyingState';
import { projectGroundMove } from './groundMovement';
import { validateSpellPoint } from './spellTargeting';
import { isEidolonBoost, ownsEidolonFeature } from './eidolonFeatures';
import { abilityResourceIssue, rollAbilityRecharge, spendAbilityResource } from './abilityResources';
import { EIDOLON_BREATH_FREQUENCY } from './eidolonBreathChoice';
import { resolveSpellDC } from './spellChecks';
import { basicSaveMultiplier, scaleDamage } from '../resolution/damage';
import { applyCombatDamage } from './combatDamage';
import { resolveCombatSkillCheck, resolveRolledEffectSave, resolveWillDefenseDC } from '../combat/statistics';
import { answerAtOnce } from './manipulateReactionDriver';
import { checkedDie, randomFromRoll, resolveCheck, type DieRoller } from '../resolution/checks';
import { ownedSkillDegree } from '../imports/ownedCheckRules';
import { temporaryMutagenRolledDegree } from './temporaryMutagenSkills';
import { explicitConditionImmunity, explicitEffectTraitImmunities } from './creatureImmunity';
import { settleCombatConditionGrants } from './combatConditionGrants';
import { spendCheckMisfortune } from '../combat/attackMisfortune';

export const ACT_TOGETHER = 'actions:2KV87ponbWXgGIhZ';
export const MANIFEST_EIDOLON = 'actions:n5vwBnLSlIXL9ptp';
export const UNMANIFEST_EIDOLON = MANIFEST_EIDOLON + ':dismiss';
export const DEFEND_SUMMONER = 'feats:xlparPCGhkgjdhx2';
export const TANDEM_MOVEMENT = 'feats:qmx8QwVepqI9FqiD';
export const SHRINK_DOWN = 'feats:RonS3ZJs4poFTckH';
export const SHRINK_DISMISS = SHRINK_DOWN + ':dismiss';
export const GLIDER_FORM = 'feats:Bj0GvPgyPiC2kDH1';
export { MELD_INTO_EIDOLON, SWARM_EIDOLON, isMeldedSummoner, isDispersedSwarm };
export const SWARM_FORM = SWARM_EIDOLON + ':swarm-form';
export const HAUNTING_VISAGE = 'actions:4oHjLO6qMfxIchRB';
export const SWARMING_ASSAULT = 'actions:Wukpm200zHDuS85V';

type Size = (typeof SIZES)[number];
/** What lets go of an eidolon whose body is no longer there. */
const BODY_BOUND = new Set(['Prone', 'Grabbed', 'Restrained', 'Immobilized', 'Unconscious', 'Dying', 'Hidden', 'Undetected']);

/** The one eidolon of this summoner, manifested or not. */
export function eidolonOf(state: readonly Combatant[], summonerId: string): Combatant | undefined {
  const all = state.filter((c) => c.companionKind === 'eidolon' && c.masterCombatantId === summonerId);
  return all.length === 1 ? all[0] : undefined;
}
/** Summoner and manifested eidolon, both able to act: what every tandem action needs. */
export function tandemPair(state: readonly Combatant[], summoner: Combatant): Combatant | string {
  if (isMeldedSummoner(summoner)) return 'You cannot use tandem actions while melded into your eidolon';
  const eidolon = eidolonOf(state, summoner.id);
  if (!eidolon || eidolon.defeated) return 'Your eidolon is not manifested';
  if (cannotAct(summoner) || cannotAct(eidolon)) return 'You and your eidolon must both be able to act';
  return eidolon;
}
const patch = (state: readonly Combatant[], id: string, fn: (c: Combatant) => Combatant) => state.map((c) => (c.id === id ? fn(c) : c));

// ---- Act Together

export function actTogetherModes(state: readonly Combatant[], summoner: Combatant): { key: string; label: string }[] {
  const eidolon = tandemPair(state, summoner);
  return typeof eidolon === 'string' ? [] : [
    { key: 'eidolon', label: `${eidolon.name} takes the single action` },
    { key: 'summoner', label: `${summoner.name} takes the single action` },
  ];
}
/** One of the pair spends the actions; the other takes a single action with them. */
export function actTogether(state: readonly Combatant[], summoner: Combatant, mode: string | undefined): Combatant[] | string {
  const eidolon = tandemPair(state, summoner);
  if (typeof eidolon === 'string') return eidolon;
  if (summoner.actTogetherUsedThisTurn) return 'Act Together is used once per round';
  if (summoner.actionsRemaining < 1) return 'Act Together needs at least one action for the other of you to spend';
  const single = mode === 'summoner' ? summoner.id : eidolon.id;
  return state.map((c) => (c.id !== summoner.id && c.id !== eidolon.id ? c : {
    ...c,
    ...(c.id === summoner.id ? { actTogetherUsedThisTurn: true } : {}),
    ...(c.id === single ? { tandemBonusAction: true } : {}),
  }));
}

// ---- Manifest Eidolon

const dispersedFrom = (c: Combatant): Size | undefined => SIZES.find((s) => 'dispersed:' + s === exclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, SWARM_EIDOLON)?.option);
function condensedForm(c: Combatant): Combatant {
  const size = dispersedFrom(c);
  return size ? { ...c, size, sourceScopedEffects: (c.sourceScopedEffects ?? []).filter((e) => e.sourceId !== SWARM_EIDOLON) } : c;
}
function unmeldSummoner(c: Combatant, at: Pick<Combatant, 'x' | 'y' | 'zFt'>): Combatant {
  return {
    ...c, mergedFamiliar: false, x: at.x, y: at.y, zFt: at.zFt,
    sourceScopedEffects: (c.sourceScopedEffects ?? []).filter((e) => e.sourceId !== MELD_INTO_EIDOLON),
  };
}
/** An eidolon whose body is gone; it keeps its place on the roster so it can be manifested again. */
export function unmanifest(state: readonly Combatant[], eidolonId: string): Combatant[] {
  const eid = state.find((c) => c.id === eidolonId);
  const summoner = eid ? state.find((c) => c.id === eid.masterCombatantId) : undefined;
  const wasMelded = !!summoner && isMeldedSummoner(summoner);
  return state.map((c) => {
    if (c.id === eidolonId) {
      const base = condensedForm(fullSize(c));
      return {
        ...base, defeated: true, actionsRemaining: 0, tandemBonusAction: false, quickenedAction: false,
        conditions: base.conditions.filter((k) => !BODY_BOUND.has(k.name) && (!wasMelded || k.name !== 'Boosted')),
        sourceScopedEffects: (base.sourceScopedEffects ?? []).filter((e) => e.sourceId !== REACTIVE_DISMISSAL && e.sourceId !== GLIDER_FORM),
      };
    }
    if (wasMelded && c.id === summoner!.id && eid) return unmeldSummoner(c, eid);
    return c;
  });
}
const locked = (summoner: Combatant) => hasScopedEffect(summoner.sourceScopedEffects ?? [], { ownerId: summoner.id, targetId: summoner.id, sourceId: REACTIVE_DISMISSAL, option: 'dismissed' });
export function manifestEidolon(state: readonly Combatant[], summoner: Combatant, square: string | undefined, g: StrikeGeometry): Combatant[] | string {
  const eidolon = eidolonOf(state, summoner.id), at = /^(\d+),(\d+)$/.exec(square ?? '');
  if (!eidolon) return 'You have no eidolon';
  if (!eidolon.defeated) return 'Your eidolon is already manifested';
  if (locked(summoner)) return 'Reactive Dismissal keeps you from manifesting your eidolon until after your next turn';
  if (summoner.currentHp <= 0) return 'Your eidolon cannot manifest while you have no Hit Points';
  if (!at) return 'Choose an open space next to you';
  const x = Number(at[1]), y = Number(at[2]), here = { ...eidolon, x, y, zFt: getTileElevationFt(x, y, g.tileMap), defeated: false };
  if (creatureDistanceFt(summoner, here) > 5 || !validateSpellPoint(summoner, here, 5, g.encounter, g.tileMap).ok || !canPlaceFootprint(here, g.encounter, g.tileMap, state)) return 'Choose an open space next to you';
  return patch(state, eidolon.id, () => ({
    ...here, currentHp: Math.min(summoner.currentHp, sharedEffectiveMaxHp(here, summoner)), reactionAvailable: summoner.reactionAvailable,
    attacksThisTurn: summoner.attacksThisTurn, tandemBonusAction: true,
  }));
}

// ---- Defend Summoner

export function defendSummoner(state: readonly Combatant[], eidolon: Combatant): Combatant[] | string {
  const summoner = state.find((c) => c.id === eidolon.masterCombatantId);
  if (!summoner || eidolon.companionKind !== 'eidolon' || !acquiredClassFeat(summoner, 'summoner', 'defend summoner', 4)) return 'Defend Summoner is not acquired';
  if (summoner.defeated) return 'Your summoner is down';
  return patch(state, eidolon.id, (c) => ({
    ...c,
    sourceScopedEffects: refreshScopedEffect(c.sourceScopedEffects ?? [], { ownerId: c.id, targetId: summoner.id, sourceId: DEFEND_SUMMONER, option: 'active' }, { kind: 'turns', actorId: summoner.id, boundary: 'start', remaining: 1 }),
  }));
}

// ---- Tandem Movement

/** Whether the first of the two Strides, the eidolon's, cannot safely end here. */
export const eidolonMoveIssue = (state: readonly Combatant[], summoner: Combatant, at: { x: number; y: number }, g: StrikeGeometry): boolean => {
  const eidolon = tandemPair(state, summoner);
  return typeof eidolon === 'string' || !safeMoveOptions(state, eidolon.id, g, true).some((p) => p.x === at.x && p.y === at.y);
};
/** Each of the pair Strides to a square of its own, the first named moving first. */
export function tandemMovement(state: readonly Combatant[], summoner: Combatant, mode: string | undefined, g: StrikeGeometry, roll: DieRoller, note: (row: { detail: string; targetId?: string }) => void): Combatant[] | string {
  if (!acquiredClassFeat(summoner, 'summoner', 'tandem movement', 4)) return 'Tandem Movement is not acquired';
  const eidolon = tandemPair(state, summoner), picks = /^(\d+),(\d+);(\d+),(\d+)$/.exec(mode ?? '');
  if (typeof eidolon === 'string') return eidolon;
  if (!picks) return 'Choose where each of you goes';
  const [ex, ey, sx, sy] = picks.slice(1).map(Number);
  let next: Combatant[] = [...state];
  for (const [id, x, y] of [[eidolon.id, ex, ey], [summoner.id, sx, sy]] as const) {
    const route = safeMoveOptions(next, id, g, true).find((p) => p.x === x && p.y === y);
    if (!route) return `${next.find((c) => c.id === id)!.name} cannot safely Stride there`;
    const met = answerAtOnce(next, id, 'departure', { id: TANDEM_MOVEMENT + ':' + id, rootId: TANDEM_MOVEMENT }, g, randomFromRoll(roll));
    next = met.state;
    for (const detail of met.told) note({ detail, targetId: id });
    if (met.stopped) continue;
    next = projectGroundMove(next, id, route, { encounter: g.encounter, tileMap: g.tileMap, strike: g });
  }
  return next;
}

// ---- Shrink Down

const shrunkFrom = (c: Combatant): Size | undefined => SIZES.find((s) => 'from:' + s === exclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, SHRINK_DOWN)?.option);
export const isShrunk = (c: Combatant): boolean => !!shrunkFrom(c);
function fullSize(c: Combatant): Combatant {
  const size = shrunkFrom(c);
  return size ? { ...c, size, sourceScopedEffects: c.sourceScopedEffects!.filter((e) => e.sourceId !== SHRINK_DOWN) } : c;
}
export { shrinkSizes };
export function shrinkDown(state: readonly Combatant[], eidolon: Combatant, mode: string | undefined): Combatant[] | string {
  const summoner = state.find((c) => c.id === eidolon.masterCombatantId), size = shrinkSizes(eidolon).find((s) => s.key === mode)?.key as Size | undefined;
  if (!summoner || eidolon.companionKind !== 'eidolon' || !acquiredClassFeat(summoner, 'summoner', 'shrink down', 4)) return 'Shrink Down is not acquired';
  if (!size) return 'Choose a smaller size';
  const from = shrunkFrom(eidolon) ?? eidolon.size ?? 'Medium';
  return patch(state, eidolon.id, (c) => ({
    ...c, size,
    sourceScopedEffects: refreshScopedEffect((c.sourceScopedEffects ?? []).filter((e) => e.sourceId !== SHRINK_DOWN), { ownerId: c.id, targetId: c.id, sourceId: SHRINK_DOWN, option: 'from:' + from }, { kind: 'until-removed' }),
  }));
}
export function endShrink(state: readonly Combatant[], eidolon: Combatant, g: StrikeGeometry): Combatant[] | string {
  if (!isShrunk(eidolon)) return 'Your eidolon is at its normal size';
  const grown = fullSize(eidolon);
  return canPlaceFootprint(grown, g.encounter, g.tileMap, state) ? patch(state, eidolon.id, fullSize) : 'There is no room to grow here';
}

// ---- Reactive Dismissal

/** The summoner who could dismiss this eidolon as it is about to be hurt. The pair has one reaction. */
export function reactiveDismisser(state: readonly Combatant[], eidolon: Combatant): Combatant | undefined {
  const summoner = eidolon.companionKind === 'eidolon' && !eidolon.defeated && !isDismissing(eidolon) ? state.find((c) => c.id === eidolon.masterCombatantId) : undefined;
  return summoner && !summoner.defeated && acquiredClassFeat(summoner, 'summoner', 'reactive dismissal', 4) && eidolon.reactionAvailable && combatReactionEligible(summoner, { id: REACTIVE_DISMISSAL, traits: ['summoner'], reaction: true }) ? summoner : undefined;
}
export const reactiveDismissalReduction = (state: readonly Combatant[], eidolon: Combatant): number => 2 * (reactiveDismisser(state, eidolon)?.level ?? 0);
/** Spend the reaction; the eidolon goes once the lessened blow has landed, and is not back before the summoner's next turn has ended. */
export function payReactiveDismissal(state: readonly Combatant[], eidolonId: string, turnOwnerId: string | undefined): Combatant[] {
  const eidolon = state.find((c) => c.id === eidolonId), summoner = eidolon && reactiveDismisser(state, eidolon);
  if (!summoner) throw Error('Reactive Dismissal unavailable');
  const paid = spendCombatReaction(summoner, { id: REACTIVE_DISMISSAL, traits: ['summoner'], reaction: true });
  return state.map((c) => (c.id === eidolonId ? { ...markDismissing(c), reactionAvailable: false } : c.id !== summoner.id ? c : {
    ...paid,
    sourceScopedEffects: refreshScopedEffect(paid.sourceScopedEffects ?? [], { ownerId: c.id, targetId: c.id, sourceId: REACTIVE_DISMISSAL, option: 'dismissed' }, { kind: 'turns', actorId: c.id, boundary: 'end', remaining: turnOwnerId === c.id ? 2 : 1 }),
  }));
}

// ---- Glider Form

export const hasGlidedThisTurn = (c: Combatant): boolean =>
  hasScopedEffect(c.sourceScopedEffects ?? [], { ownerId: c.id, targetId: c.id, sourceId: GLIDER_FORM, option: 'glided' });

/** Glide 5 feet down and up to 25 feet forward through the air. */
export function gliderForm(state: readonly Combatant[], eidolon: Combatant, mode: string | undefined, g: StrikeGeometry): Combatant[] | string {
  const summoner = state.find((c) => c.id === eidolon.masterCombatantId);
  if (!summoner || eidolon.companionKind !== 'eidolon' || !acquiredClassFeat(summoner, 'summoner', 'glider form', 1)) return 'Glider Form is not acquired';
  if (eidolon.defeated) return 'Your eidolon is not manifested';
  if (eidolon.mountedOnId || eidolon.mountedRiderId || eidolon.conditions.some((k) => ['Prone', 'Grabbed', 'Restrained', 'Immobilized'].includes(k.name))) return 'Your eidolon cannot glide while restrained or mounted';
  const startGround = getTileElevationFt(eidolon.x, eidolon.y, g.tileMap);
  if (eidolon.zFt <= startGround) return 'Your eidolon must be in the air to glide';
  const at = /^(\d+),(\d+)$/.exec(mode ?? '');
  if (!at) return 'Choose a square within 25 feet to glide to';
  const x = Number(at[1]), y = Number(at[2]);
  if (getPf2eDistanceFt3D(eidolon.x, eidolon.y, 0, x, y, 0) > 25) return 'Glider Form moves up to 25 feet forward';
  const endGround = getTileElevationFt(x, y, g.tileMap);
  const nextZ = Math.max(endGround, eidolon.zFt - 5);
  const dest = { ...eidolon, x, y, zFt: nextZ };
  if (checkCreatureLine(eidolon, dest, g.tileMap, 30).blocked || !canPlaceFootprint(dest, g.encounter, g.tileMap, state)) return 'Your eidolon cannot glide to that space';
  if (!isMeldedSummoner(summoner) && !withinTether(eidolon, dest, state)) return 'That space is beyond your eidolon tether';
  const moved = applyNonTraversalPlacement(state, eidolon.id, { x, y, zFt: nextZ });
  return patch(moved, eidolon.id, (c) => ({
    ...c,
    sourceScopedEffects: nextZ > endGround
      ? refreshScopedEffect(c.sourceScopedEffects ?? [], { ownerId: c.id, targetId: c.id, sourceId: GLIDER_FORM, option: 'glided' }, { kind: 'turns', actorId: summoner.id, boundary: 'end', remaining: 1 })
      : (c.sourceScopedEffects ?? []).filter((e) => e.sourceId !== GLIDER_FORM),
  }));
}

// ---- Meld into Eidolon

/** Combine physical form with your eidolon: you become them (affected by Boost Eidolon) and cannot act separately. */
export function meldIntoEidolon(state: readonly Combatant[], summoner: Combatant, g: StrikeGeometry): Combatant[] | string {
  if (!acquiredClassFeat(summoner, 'summoner', 'meld into eidolon', 1)) return 'Meld into Eidolon is not acquired';
  if (isMeldedSummoner(summoner)) return 'You are already melded into your eidolon';
  const eidolon = eidolonOf(state, summoner.id);
  if (!eidolon) return 'You have no eidolon';
  if (locked(summoner)) return 'Reactive Dismissal keeps you from manifesting your eidolon until after your next turn';
  if (summoner.currentHp <= 0) return 'Your eidolon cannot manifest while you have no Hit Points';
  let dest: Combatant;
  if (eidolon.defeated) {
    const here = { ...eidolon, x: summoner.x, y: summoner.y, zFt: summoner.zFt, defeated: false };
    if (!canPlaceFootprint(here, g.encounter, g.tileMap, state.filter((c) => c.id !== summoner.id))) return 'There is no room for your eidolon here';
    dest = {
      ...here,
      currentHp: Math.min(summoner.currentHp, sharedEffectiveMaxHp(here, summoner)),
      reactionAvailable: summoner.reactionAvailable,
      attacksThisTurn: summoner.attacksThisTurn,
      tandemBonusAction: true,
    };
  } else {
    if (!isNear(summoner, eidolon,5)) return 'Your eidolon must be in an adjacent space to meld into it';
    dest = eidolon;
  }
  const melded = state.map((c) => {
    if (c.id === eidolon.id) return { ...dest, conditions: dest.conditions.filter((k) => !isEidolonBoost(k.name)) };
    if (c.id === summoner.id) {
      return {
        ...c,
        mergedFamiliar: true,
        x: dest.x,
        y: dest.y,
        zFt: dest.zFt,
        sourceScopedEffects: refreshScopedEffect(c.sourceScopedEffects ?? [], { ownerId: c.id, targetId: eidolon.id, sourceId: MELD_INTO_EIDOLON, option: 'melded' }, { kind: 'until-removed' }),
      };
    }
    return c;
  });
  return settleCombatConditionGrants(melded, eidolon.id, [{ name: 'Boosted' }]);
}

// ---- Swarm Eidolon: Swarm Form, Haunting Visage, Swarming Assault

/** Switch between Condensed Form (Medium, Strikes, Haunting Visage) and Dispersed Form (Large, shares space, Swarming Assault). */
export function toggleSwarmForm(state: readonly Combatant[], eidolon: Combatant, g: StrikeGeometry): Combatant[] | string {
  if (!ownsEidolonFeature(eidolon, SWARM_EIDOLON)) return 'Swarm Form belongs to a Swarm Eidolon';
  if (eidolon.defeated) return 'Your eidolon is not manifested';
  if (isDispersedSwarm(eidolon)) {
    const next = condensedForm(eidolon);
    if (!canPlaceFootprint(next, g.encounter, g.tileMap, state)) return 'There is no open space to condense here';
    return patch(state, eidolon.id, () => next);
  }
  const from = (eidolon.size ?? 'Medium') as Size;
  const nextSize = SIZES[Math.min(SIZES.length - 1, Math.max(0, SIZES.indexOf(from)) + 1)];
  const dispersed: Combatant = {
    ...eidolon,
    size: nextSize,
    sourceScopedEffects: refreshScopedEffect((eidolon.sourceScopedEffects ?? []).filter((e) => e.sourceId !== SWARM_EIDOLON), { ownerId: eidolon.id, targetId: eidolon.id, sourceId: SWARM_EIDOLON, option: 'dispersed:' + from }, { kind: 'until-removed' }),
  };
  if (!footprintFits(dispersed, g.encounter, g.tileMap)) return 'There is no room to disperse here';
  return patch(state, eidolon.id, () => dispersed);
}

/** Condensed Swarm Eidolon: visual Demoralize within 15 ft without language penalty; also Off-Guard 1 round on success. */
export function hauntingVisage(state: readonly Combatant[], eidolon: Combatant, targetId: string | undefined, roll: (sides: number) => number, g: StrikeGeometry): Combatant[] | string {
  if (!ownsEidolonFeature(eidolon, SWARM_EIDOLON)) return 'Haunting Visage belongs to a Swarm Eidolon';
  if (eidolon.defeated) return 'Your eidolon is not manifested';
  if (isDispersedSwarm(eidolon)) return 'Haunting Visage requires Condensed Form';
  const target = state.find((c) => c.id === targetId);
  if (!target || target.id === eidolon.id || target.defeated || target.mergedFamiliar || target.currentHp <= 0 || (target.side === 'enemy') === (eidolon.side === 'enemy')) return 'Choose a hostile creature within 15 feet';
  if (creatureDistanceFt(eidolon, target) > 15 || unseenStateFor(target, eidolon) === 'undetected' || checkCreatureLine(eidolon, target, g.tileMap, 15).blocked) return 'Target must be visible within 15 feet';
  if (eidolon.demoralizedTargetIds?.includes(target.id)) return `${target.name} is temporarily immune to your Demoralize`;
  const traits = ['concentrate', 'eidolon', 'emotion', 'fear', 'manipulate', 'mental', 'visual'];
  if (explicitEffectTraitImmunities(target, traits, 'limited', eidolon).length || target.immunities?.some((i) => i.toLowerCase() === 'visual') || hasCondition(target, 'Blinded')) return `${target.name} is immune to Haunting Visage`;
  const raw = resolveCheck({
    baseModifier: resolveCombatSkillCheck(eidolon, 'intimidation', [], 'rolled-skill', 'demoralize', { traits: target.traits }).total,
    dc: resolveWillDefenseDC(target, 'demoralize'),
  }, () => checkedDie(() => roll(20), 20));
  const degree = ownedSkillDegree(eidolon, 'intimidation', 'demoralize', raw.degree, temporaryMutagenRolledDegree(eidolon.conditions, 'intimidation', 'demoralize', raw.degree), target);
  let next = state.map((c) => (c.id === eidolon.id ? spendCheckMisfortune({ ...c, demoralizedTargetIds: [...new Set([...(c.demoralizedTargetIds ?? []), target.id])] }) : c));
  const value = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
  if (!value) return next;
  const grants = [
    ...(!explicitConditionImmunity(target, { name: 'Frightened', value }) ? [{ name: 'Frightened' as const, value }] : []),
    ...(!explicitConditionImmunity(target, { name: 'Off-Guard' }) ? [{ name: 'Off-Guard' as const, durationRounds: 1 }] : []),
  ];
  if (grants.length) next = settleCombatConditionGrants(next, target.id, grants, { sourceId: HAUNTING_VISAGE, applicationId: `${HAUNTING_VISAGE}:${g.round}:${target.id}` });
  return next;
}

/** Dispersed Swarm Eidolon: (ceil(level/2))d6 piercing or slashing area damage to creatures in its space, basic Reflex vs spell DC, 1d4 round recharge. */
export function swarmingAssault(state: readonly Combatant[], eidolon: Combatant, mode: string | undefined, roll: (sides: number) => number, g: StrikeGeometry): Combatant[] | string {
  if (!ownsEidolonFeature(eidolon, SWARM_EIDOLON)) return 'Swarming Assault belongs to a Swarm Eidolon';
  if (eidolon.defeated) return 'Your eidolon is not manifested';
  if (!isDispersedSwarm(eidolon)) return 'Swarming Assault requires Dispersed Form';
  if (mode !== 'piercing' && mode !== 'slashing') return 'Choose piercing or slashing damage';
  const summoner = state.find((c) => c.id === eidolon.masterCombatantId);
  if (!summoner) return 'No bonded summoner found';
  const clock = { encounterId: g.encounter.id, round: g.round };
  const cooldown = abilityResourceIssue(eidolon.abilityResources, eidolon.id, SWARMING_ASSAULT, EIDOLON_BREATH_FREQUENCY, clock);
  if (cooldown) return cooldown;
  const caster = summoner.spellcasters?.find((s) => s.castingSource === 'class' || /summoner/i.test(s.name)) ?? summoner.spellcasters?.[0];
  const dc = caster && Number.isSafeInteger(caster.spellDC) ? resolveSpellDC(summoner, caster.spellDC, caster.ability).total : 0;
  if (!Number.isSafeInteger(dc) || dc < 1) return 'No spell DC available';
  const targets = state.filter((c) => c.id !== eidolon.id && !c.defeated && !c.mergedFamiliar && footprintsOverlap(eidolon, c));
  if (!targets.length) return "No creatures occupy your eidolon's space";
  const dice = Math.ceil(eidolon.level / 2);
  let raw = 0;
  for (let i = 0; i < dice; i++) raw += roll(6);
  let next: Combatant[] = [...state];
  for (const target of targets) {
    const save = resolveRolledEffectSave(target, 'reflex', roll(20), dc, ['eidolon', 'area'], [], eidolon.traits, { damaging: true, allCombatants: state });
    const amount = scaleDamage(raw, basicSaveMultiplier(save.degree, target, 'reflex'));
    if (amount > 0) next = applyCombatDamage(next, { targetId: target.id, rawDamage: amount, damageType: mode, isCrit: false }, g.turnOwnerId, roll).state;
  }
  const delay = rollAbilityRecharge(EIDOLON_BREATH_FREQUENCY, () => roll(4));
  const resources = spendAbilityResource(eidolon.abilityResources, eidolon.id, SWARMING_ASSAULT, EIDOLON_BREATH_FREQUENCY, clock, delay);
  return patch(next, eidolon.id, (c) => ({ ...c, abilityResources: resources }));
}

/** An eidolon forced past its tether, or left behind, loses its body; so does one its summoner dismissed. */
export function reconcileTether(state: Combatant[]): Combatant[] {
  let next = state;
  for (const c of next) {
    if (c.companionKind !== 'eidolon') continue;
    const summoner = next.find((s) => s.id === c.masterCombatantId);
    if (summoner && isMeldedSummoner(summoner)) {
      if (c.defeated) {
        next = unmanifest(next, c.id);
      } else if (summoner.x !== c.x || summoner.y !== c.y || summoner.zFt !== c.zFt) {
        next = patch(next, summoner.id, (s) => ({ ...s, x: c.x, y: c.y, zFt: c.zFt }));
      }
      continue;
    }
    if (c.defeated && isDismissing(c)) return unmanifest(next, c.id);
    if (c.defeated || hasCondition(c, 'Unfettered')) continue;
    if (summoner && creatureDistanceFt(summoner, c) > EIDOLON_TETHER_FT) return unmanifest(next, c.id);
  }
  return next;
}
