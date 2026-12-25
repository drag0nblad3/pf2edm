import type { Combatant } from '../../../types/pf2e';
import { cannotAct, hasCondition } from '../combat/conditionState';
import { canPlaceFootprint, creatureDistanceFt } from '../combat/gridGeometry';
import { EIDOLON_TETHER_FT, REACTIVE_DISMISSAL, isDismissing, markDismissing } from '../combat/eidolonTether';
import { getTileElevationFt } from '../../combatEngine';
import { exclusiveScopedEffect, hasScopedEffect, refreshScopedEffect } from '../effects/sourceScopedEffects';
import { acquiredClassFeat } from '../../playerClassFeatOwnership';
import { combatReactionEligible, spendCombatReaction } from './combatReactionDebit';
import type { StrikeGeometry } from './atomicStrike';
import { safeMoveOptions } from './delegatedTacticMovement';
import { sharedEffectiveMaxHp } from './dyingState';
import { projectGroundMove } from './groundMovement';
import { validateSpellPoint } from './spellTargeting';

export const ACT_TOGETHER = 'actions:2KV87ponbWXgGIhZ';
export const MANIFEST_EIDOLON = 'actions:n5vwBnLSlIXL9ptp';
export const UNMANIFEST_EIDOLON = MANIFEST_EIDOLON + ':dismiss';
export const DEFEND_SUMMONER = 'feats:xlparPCGhkgjdhx2';
export const TANDEM_MOVEMENT = 'feats:qmx8QwVepqI9FqiD';
export const SHRINK_DOWN = 'feats:RonS3ZJs4poFTckH';
export const SHRINK_DISMISS = SHRINK_DOWN + ':dismiss';

const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'] as const;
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

/** An eidolon whose body is gone; it keeps its place on the roster so it can be manifested again. */
export function unmanifest(state: readonly Combatant[], eidolonId: string): Combatant[] {
  return patch(state, eidolonId, (c) => ({
    ...fullSize(c), defeated: true, actionsRemaining: 0, tandemBonusAction: false, quickenedAction: false,
    conditions: c.conditions.filter((k) => !BODY_BOUND.has(k.name)),
    sourceScopedEffects: (fullSize(c).sourceScopedEffects ?? []).filter((e) => e.sourceId !== REACTIVE_DISMISSAL),
  }));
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
  return typeof eidolon === 'string' || !safeMoveOptions(state, eidolon.id, g).some((p) => p.x === at.x && p.y === at.y);
};
/** Each of the pair Strides to a square of its own, the first named moving first. */
export function tandemMovement(state: readonly Combatant[], summoner: Combatant, mode: string | undefined, g: StrikeGeometry): Combatant[] | string {
  if (!acquiredClassFeat(summoner, 'summoner', 'tandem movement', 4)) return 'Tandem Movement is not acquired';
  const eidolon = tandemPair(state, summoner), picks = /^(\d+),(\d+);(\d+),(\d+)$/.exec(mode ?? '');
  if (typeof eidolon === 'string') return eidolon;
  if (!picks) return 'Choose where each of you goes';
  const [ex, ey, sx, sy] = picks.slice(1).map(Number);
  let next: Combatant[] = [...state];
  for (const [id, x, y] of [[eidolon.id, ex, ey], [summoner.id, sx, sy]] as const) {
    const route = safeMoveOptions(next, id, g).find((p) => p.x === x && p.y === y);
    if (!route) return `${next.find((c) => c.id === id)!.name} cannot safely Stride there`;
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
export function shrinkSizes(eidolon: Combatant): { key: string; label: string }[] {
  return SIZES.slice(1, Math.max(1, SIZES.indexOf(eidolon.size ?? 'Medium'))).map((s) => ({ key: s, label: s }));
}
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

/** An eidolon forced past its tether, or left behind, loses its body; so does one its summoner dismissed. */
export function reconcileTether(state: Combatant[]): Combatant[] {
  for (const c of state) {
    if (c.companionKind !== 'eidolon') continue;
    if (c.defeated && isDismissing(c)) return unmanifest(state, c.id);
    if (c.defeated || hasCondition(c, 'Unfettered')) continue;
    const summoner = state.find((s) => s.id === c.masterCombatantId);
    if (summoner && creatureDistanceFt(summoner, c) > EIDOLON_TETHER_FT) return unmanifest(state, c.id);
  }
  return state;
}
