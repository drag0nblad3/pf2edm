import { canAttemptTrainedAction } from './skillProficiency';
import type { Combatant, ConditionInstance, GridTile, WeaponAttack } from '../types/pf2e';

export type AthleticsManeuver = 'trip' | 'shove' | 'grapple' | 'disarm' | 'reposition';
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
  if (kind === 'disarm' && !canAttemptTrainedAction(actor.skillRanks?.athletics,actor.feats)) {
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
  if (actor.freeHands === 0 && !((kind === 'grapple' || kind === 'reposition') && ownGrapple(target.conditions, actor.id))) {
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

/** Physical menace is a situational benefit, not a global modifier. */
export function intimidatingProwessBonus(actor: Combatant, strength: number, physicallyMenacing: boolean): number {
  const rank = actor.skillRanks?.intimidation ?? 0;
  if (!physicallyMenacing || !hasSkillFeat(actor, 'Intimidating Prowess') || strength < 3 || rank < 4) return 0;
  return strength >= 5 && rank >= 6 ? 2 : 1;
}

/** Forced relocation must stay in reach throughout, avoid obstacles and dangerous
 * destinations. This grid implementation conservatively excludes elevation changes.
 */
export function repositionCells(
  mover: Combatant, target: Combatant, distance: number, reach: number,
  width: number, height: number, tiles: Map<string, GridTile>, combatants: Combatant[],
): Map<string, { cost: number }> {
  const key = (x: number, y: number) => `${x},${y}`;
  const blocked = new Set(combatants.filter(c => c.id !== target.id && !c.defeated).map(c => key(c.x,c.y)));
  const distanceFt = (x: number, y: number) => {
    const dx = Math.abs(x - mover.x), dy = Math.abs(y - mover.y);
    return Math.max(dx, dy) * 5 + Math.floor(Math.min(dx,dy)/2)*5;
  };
  const start = key(target.x,target.y);
  const result = new Map<string,{cost:number}>();
  const seen = new Map<string,number>([[start,0]]);
  const queue = [{x:target.x,y:target.y,cost:0,diagonals:0}];
  while(queue.length) {
    const current = queue.shift()!;
    for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++) {
      if(!dx&&!dy)continue;
      const x=current.x+dx,y=current.y+dy,k=key(x,y),t=tiles.get(k);
      if(x<0||y<0||x>=width||y>=height||blocked.has(k)||distanceFt(x,y)>reach||k===start)continue;
      if(t?.terrain==='wall'||t?.terrain==='hazard'||t?.terrain==='water'||(t?.elevationFt??0)!==(tiles.get(start)?.elevationFt??0))continue;
      // Do not squeeze a creature diagonally through a solid corner.
      if(dx&&dy&&(tiles.get(key(current.x+dx,current.y))?.terrain==='wall'||tiles.get(key(current.x,current.y+dy))?.terrain==='wall'))continue;
      const diagonals=current.diagonals+Number(Boolean(dx&&dy));
      const cost=current.cost+(dx&&dy&&diagonals%2===0?10:5);
      if(cost>distance||(seen.get(k)??Infinity)<=cost)continue;
      seen.set(k,cost);result.set(k,{cost});queue.push({x,y,cost,diagonals});
    }
  }
  return result;
}
