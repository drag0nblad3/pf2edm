import { meleeReachFt } from '../combat/sizeEffects';
import { withinCreatureReach } from '../combat/gridGeometry';
import { checkCreatureLine } from '../combat/visibility';
import type { Combatant, GridTile } from '../../../types/pf2e';
import { cannotAct, checkLineAndCover, getPf2eDistanceFt3D } from '../../combatEngine';
import { combatActionRestrictions } from './combatConditionProjection';
import { weaponReady } from '../../playerRules';

/** Shared encounter predicate, not a damage rule. PC and allied NPCs are
 * one faction; each eligible creature counts only once. Missing geometry
 * cannot establish line of effect and must not grant a conditional bonus. */
export function countAlliesWithMeleeReach(
  owner: Combatant, target: Combatant, combatants: readonly Combatant[],
  tileMap: Map<string, GridTile> | undefined,
): number {
  if (!tileMap) return 0;
  const qualifying = new Set<string>();
  for (const ally of combatants) {
    if (ally.id === owner.id || ally.id === target.id ||
        (ally.side === 'enemy') !== (owner.side === 'enemy') ||
        cannotAct(ally)||combatActionRestrictions(ally,{id:'strike',traits:['attack']}).length) continue;
    if (!ally.weapons.some(w => !w.isRanged && weaponReady(ally, w) && withinCreatureReach(ally,target,meleeReachFt(ally,w)) && !checkCreatureLine(ally,target,tileMap,meleeReachFt(ally,w),true).blocked)) continue;
    qualifying.add(ally.id);
  }
  return qualifying.size;
}
