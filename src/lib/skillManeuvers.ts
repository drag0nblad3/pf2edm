import type { Combatant, ConditionInstance, WeaponAttack } from '../types/pf2e';

export type AthleticsManeuver = 'trip' | 'shove' | 'grapple' | 'disarm';
const sizes = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'];
export function combatantSizeIndex(c: Combatant): number {
  const size = c.size?.toLowerCase() ?? c.traits?.map(t => t.toLowerCase()).find(t => sizes.includes(t));
  return size ? sizes.indexOf(size) : -1;
}
export function hasSkillFeat(c: Combatant, name: string): boolean {
  const normalized = name.trim().toLowerCase();
  return (c.feats ?? []).some(f => f.name.trim().toLowerCase() === normalized);
}
export function ownGrapple(conditions: ConditionInstance[], sourceId: string): boolean {
  return conditions.some(c => (c.name === 'Grabbed' || c.name === 'Restrained') && c.sourceId === sourceId);
}
export function clearOwnGrapple(conditions: ConditionInstance[], sourceId: string): ConditionInstance[] {
  return conditions.filter(c => !((c.name === 'Grabbed' || c.name === 'Restrained') && c.sourceId === sourceId));
}
export function maneuverEligibility(actor: Combatant, target: Combatant, kind: AthleticsManeuver, distance: number): { error?: string; weapon?: WeaponAttack } {
  if (kind === 'disarm' && actor.skillRanks?.athletics !== undefined && actor.skillRanks.athletics < 2) {
    return { error: 'Disarm requires trained Athletics.' };
  }
  const actorSize = combatantSizeIndex(actor), targetSize = combatantSizeIndex(target);
  const titan = hasSkillFeat(actor, 'Titan Wrestler');
  const maxDifference = titan ? (actor.skillRanks?.athletics === 8 ? 3 : 2) : 1;
  if (actorSize >= 0 && targetSize >= 0 && targetSize - actorSize > maxDifference) {
    return { error: 'Target is too large for this maneuver.' };
  }
  const weapon = actor.weapons.find(w => !w.isRanged && w.traits.some(t => t.trim().toLowerCase() === kind) && distance <= w.reachFt);
  if (weapon) return { weapon };
  // Unknown hand state is not a reason to reject older saves. Natural reach is
  // deliberately independent of unrelated reach weapons.
  const naturalReach = actorSize === 0 ? 0 : 5;
  if (distance > naturalReach) return { error: 'Target is outside your natural reach; use a weapon with the matching maneuver trait.' };
  if (actor.freeHands === 0 && !(kind === 'grapple' && ownGrapple(target.conditions, actor.id))) {
    return { error: 'This maneuver needs a free hand or a weapon with its trait.' };
  }
  return {};
}
/** A check takes the highest circumstance bonus and worst circumstance penalty. */
export function netCircumstance(...modifiers: number[]): number {
  return Math.max(0, ...modifiers) + Math.min(0, ...modifiers);
}
export function demoralizeLanguagePenalty(actor: Combatant, target: Combatant): number {
  // Automatically use the visual option when the target can see the actor.
  if (hasSkillFeat(actor, 'Intimidating Glare') && !target.conditions.some(c => c.name === 'Blinded')) return 0;
  if (target.languages === undefined || actor.languages === undefined) return 0;
  const spoken = actor.languages.map(l => l.trim().toLowerCase());
  return target.languages.some(l => spoken.includes(l.trim().toLowerCase())) ? 0 : -4;
}
