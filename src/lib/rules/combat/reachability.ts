import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import {reviewedRuggedTravel} from '../integration/npcCreatureProfiles';
import { combatActionRestrictions } from '../integration/combatConditionProjection';
import { adjustedSpeed } from '../effects/movement';
import { panacheSpeedBonus } from '../../playerRules';
import { hasCondition, getConditionValue } from './conditionState';
import { tileKey, getTileElevationFt } from './gridGeometry';
import { isWall } from './visibility';
import { hasReviewedWispImmunity } from '../integration/wispSpellImmunity';

/** Exact pinned Monster Core actor KgJq51AeYrENo3Db has land Speed 0
 * and fly Speed 50. Only acquired, source-verified actors receive it. */
export function reviewedFlySpeed(actor:Combatant):number|undefined{
  return hasReviewedWispImmunity(actor)?50:undefined;
}
/** This first flight slice uses the board's existing tile-elevation model.
 * Restrict it to horizontal moves at ground elevation; no invented ascent,
 * hover, falling, or vertical occupancy semantics. */
export function reviewedHorizontalFlightCells(actor:Combatant,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,state:readonly Combatant[]):Map<string,ReachableCell>{
  const speed=reviewedFlySpeed(actor);
  if(speed===undefined||actor.zFt!==getTileElevationFt(actor.x,actor.y,tileMap)||
    actor.mountedOnId||actor.mountedRiderId||['Flying','Blinded','Confused','Fleeing','Controlled'].some(n=>actor.conditions.some(c=>c.name===n)))return new Map();
  return computeReachableCells(actor,encounter,tileMap,[...state],'fly',speed,true);
}

/**
 * Dijkstra reachability supporting:
 * - 2.5-ft granular elevation deltas!
 *   - 0 < deltaZ <= 2.5 ft = Difficult Terrain (+5 ft extra)
 *   - 2.5 < deltaZ <= 5 ft = Greater Difficult Terrain (+10 ft extra)
 *   - deltaZ > 5 ft = impassable on normal Stride (allowed in 'climb' or 'fly' mode)
 * - Step (5 ft only, no difficult terrain, no upward elevation step)
 * - Tumble Through (allows passing through enemy squares to end in an open square behind them)
 * - Flying ignores ground difficult terrain & elevation step penalties
 */
export interface ReachableCell { cost:number; passedEnemyId?:string; dropFt?:number; path:readonly string[] }
export function computeReachableCells(
  actor: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  allCombatants: Combatant[],
  mode: 'stride' | 'step' | 'tumble' | 'climb' | 'fly' = 'stride',
  customSpeedFt?: number,
  horizontalFlightOnly=false
): Map<string, ReachableCell> {
  // Use the same inherited movement permission as the transactional planner.
  if(combatActionRestrictions(actor,{id:mode,traits:['move']}).length)return new Map();

  // The reviewed fly-only creature cannot use a compact snapshot's
  // fallback land Speed for an ordinary movement action.
  if(reviewedFlySpeed(actor)!==undefined&&mode!=='fly')return new Map();
  const isFlying = mode === 'fly' || hasCondition(actor, 'Flying');
  // Encumbered: -10 ft Speed (minimum 5 ft).
  const baseSpeed = customSpeedFt ?? actor.speedFt;
  const speed = adjustedSpeed(baseSpeed, Math.max(actor.side==='pc'&&hasCondition(actor,'Panache')?panacheSpeedBonus(actor.level):0,hasCondition(actor,'Bosun Command Speed')?10:0)
    - (hasCondition(actor,'Encumbered')?10:0) - getConditionValue(actor,'Chilling Spray'));
  if(speed===0)return new Map();
  // Blinded: all normal terrain is difficult terrain.
  const blind = hasCondition(actor, 'Blinded');
  const rugged=reviewedRuggedTravel(actor)&&!blind&&!isFlying&&(mode==='stride'||mode==='step');
  const maxCost =
    mode === 'step'
      ? 5
      : mode === 'climb'
      ? Math.max(5, Math.floor(speed / 2 / 5) * 5)
      : speed;

  const occupiedByEnemy = new Map<string, string>();
  const occupiedByAlly = new Set<string>();

  for (const c of allCombatants) {
    if (c.id === actor.id || c.defeated) continue;
    const k = tileKey(c.x, c.y);
    if ((c.side === 'enemy') !== (actor.side === 'enemy')) {
      occupiedByEnemy.set(k, c.id);
    } else {
      occupiedByAlly.add(k);
    }
  }

  // A square is not the full search state: the next diagonal's price
  // depends on parity, and Tumble Through requires a crossed enemy.
  // Keep distinct state costs until projecting the final destination map.
  const bestCost = new Map<string, number>();
  const result = new Map<string, ReachableCell>();
  const startKey = tileKey(actor.x, actor.y);
  const stateKey = (key:string,diagCount:number,enemyPassed?:string,ruggedUsed=false) =>
    JSON.stringify([key,diagCount%2,enemyPassed??null,ruggedUsed]);
  bestCost.set(stateKey(startKey,0), 0);

  const queue: Array<{ x: number; y: number; cost: number; diagCount: number; enemyPassed?: string; path:readonly string[]; dropFt:number; ruggedUsed:boolean }> = [
    { x: actor.x, y: actor.y, cost: 0, diagCount: 0, path:[startKey], dropFt:0,ruggedUsed:false },
  ];

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const curr = queue.shift()!;
    const currentKey = tileKey(curr.x,curr.y);
    if(curr.cost!==bestCost.get(stateKey(currentKey,curr.diagCount,curr.enemyPassed,curr.ruggedUsed)))continue;
    if(currentKey!==startKey&&!occupiedByAlly.has(currentKey)&&!occupiedByEnemy.has(currentKey)&&
       (mode!=='tumble'||curr.enemyPassed)){
      const previous=result.get(currentKey);
      if(!previous||curr.cost<previous.cost)result.set(currentKey,{
        cost:curr.cost,passedEnemyId:curr.enemyPassed,dropFt:curr.dropFt||undefined,path:curr.path
      });
    }
    const currElev = getTileElevationFt(curr.x, curr.y, tileMap);

    for (const [dx, dy] of dirs) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      if (nx < 0 || ny < 0 || nx >= encounter.gridWidth || ny >= encounter.gridHeight) continue;
      if (isWall(nx, ny, tileMap)) continue;

      const nk = tileKey(nx, ny);
      const enemyIdAtNext = occupiedByEnemy.get(nk);
      if (enemyIdAtNext && mode !== 'tumble') continue;
      // One Tumble Through action permits crossing one enemy, not an
      // unchecked chain of enemy spaces. The board resolves one opposed check.
      if(enemyIdAtNext&&curr.enemyPassed&&curr.enemyPassed!==enemyIdAtNext)continue;

      const tile = tileMap.get(nk);
      const nextElev = tile?.elevationFt ?? 0;
      const deltaZ = nextElev - currElev;
      if(horizontalFlightOnly&&(mode!=='fly'||nextElev!==actor.zFt||tile?.terrain==='hazard'))continue;

      // Elevation check (2.5-ft granular rules!)
      if (!isFlying && mode !== 'climb') {
        if (deltaZ > 5) continue; // > 5 ft requires Climb or Fly!
      }
      if (mode === 'step' && deltaZ !== 0) continue; // Cannot Step up an elevation ledge!

      const isDiag = dx !== 0 && dy !== 0;
      const nextDiagCount = isDiag ? curr.diagCount + 1 : curr.diagCount;
      let moveCost = isDiag && nextDiagCount % 2 === 0 ? 10 : 5;

      let ruggedUsed=curr.ruggedUsed;
      if (!isFlying) {
        if (tile?.terrain === 'greater_difficult') {
          if (mode === 'step') continue;
          moveCost += 10;
        } else if (tile?.terrain === 'difficult' || tile?.terrain === 'water' || blind) {
          if(rugged&&!ruggedUsed&&tile?.terrain==='difficult'){ruggedUsed=true;}
          else {if (mode === 'step') continue;moveCost += 5;}
        } else if (enemyIdAtNext && mode === 'tumble') {
          // Tumble Through: the enemy's space is difficult terrain.
          moveCost += 5;
        }

        // Granular 2.5-ft elevation movement costs!
        if (deltaZ > 2.5 && deltaZ <= 5) {
          moveCost += 10; // +5 ft step-up = Greater Difficult Terrain
        } else if (deltaZ > 0 && deltaZ <= 2.5) {
          moveCost += 5; // +2.5 ft step-up = Difficult Terrain
        }
      }

      const nextCost = curr.cost + moveCost;
      if (nextCost > maxCost) continue;

      const carryEnemy = curr.enemyPassed ?? enemyIdAtNext;
      const nextKey=stateKey(nk,nextDiagCount,carryEnemy,ruggedUsed);
      const prevBest = bestCost.get(nextKey);
      if (prevBest === undefined || nextCost < prevBest) {
        bestCost.set(nextKey, nextCost);
        const dropFt=Math.max(curr.dropFt,!isFlying&&deltaZ<=-5?Math.abs(deltaZ):0);
        const path=[...curr.path,nk];
        queue.push({ x: nx, y: ny, cost: nextCost, diagCount: nextDiagCount, enemyPassed: carryEnemy,path,dropFt,ruggedUsed });
      }
    }
  }

  return result;
}
