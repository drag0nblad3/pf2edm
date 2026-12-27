import type { Combatant } from '../../../types/pf2e';
import { hasCondition } from './conditionState';
import { creatureDistanceFt } from './gridGeometry';
import { hasScopedEffect, refreshScopedEffect } from '../effects/sourceScopedEffects';

/** Manifest Eidolon: an eidolon stays this close to its summoner. */
export const EIDOLON_TETHER_FT = 100;
/** Whether an eidolon could willingly end a move here. */
export function withinTether(actor: Combatant, at: { x: number; y: number; zFt?: number }, state: readonly Combatant[]): boolean {
  if (actor.companionKind !== 'eidolon' || hasCondition(actor, 'Unfettered')) return true;
  const summoner = state.find((c) => c.id === actor.masterCombatantId);
  return !summoner || creatureDistanceFt(summoner, { ...actor, ...at }) <= EIDOLON_TETHER_FT;
}

export const REACTIVE_DISMISSAL = 'feats:3EtlXNK4vc44R3Gm';
export const MELD_INTO_EIDOLON = 'feats:s97nKj9Uye1KXr7A';
export const SWARM_EIDOLON = 'class-features:RyHp6642poxvehjy';
const key = (c: Combatant) => ({ ownerId: c.id, targetId: c.id, sourceId: REACTIVE_DISMISSAL, option: 'dismissing' });
/** The eidolon takes this one blow, lessened, and is gone. */
export const isDismissing = (c: Combatant): boolean => c.companionKind === 'eidolon' && hasScopedEffect(c.sourceScopedEffects ?? [], key(c));
export const markDismissing = (c: Combatant): Combatant => ({ ...c, sourceScopedEffects: refreshScopedEffect(c.sourceScopedEffects ?? [], key(c), { kind: 'until-removed' }) });
/** Whether this summoner is currently melded into their eidolon. */
export const isMeldedSummoner = (c: Pick<Combatant, 'id' | 'sourceScopedEffects'>): boolean =>
  c.sourceScopedEffects?.some((e) => e.ownerId === c.id && e.sourceId === MELD_INTO_EIDOLON && e.option === 'melded') === true;
/** Whether this Swarm Eidolon is currently in its Dispersed Form. */
export const isDispersedSwarm = (c: Pick<Combatant, 'id' | 'sourceScopedEffects'>): boolean =>
  c.sourceScopedEffects?.some((e) => e.ownerId === c.id && e.sourceId === SWARM_EIDOLON && e.option.startsWith('dispersed:')) === true;
