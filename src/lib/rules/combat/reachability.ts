import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import { combatActionRestrictions } from '../integration/combatConditionProjection';
import { adjustedSpeed } from '../effects/movement';
import { panacheSpeedBonus } from '../../playerRules';
import { hasCondition, getConditionValue } from './conditionState';
import { tileKey, getTileElevationFt } from './gridGeometry';
import { isWall } from './visibility';

// Reachability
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
  customSpeedFt?: number
): Map<string, ReachableCell> {
  // Use the same inherited movement permission as the transactional planner.
  if(combatActionRestrictions(actor,{id:mode,traits:['move']}).length)return new Map();

  const isFlying = mode === 'fly' || hasCondition(actor, 'Flying');
  // Encumbered: -10 ft Speed (minimum 5 ft).
  const baseSpeed = customSpeedFt ?? actor.speedFt;
  const speed = adjustedSpeed(baseSpeed, (actor.side==='pc'&&hasCondition(actor,'Panache')?panacheSpeedBonus(actor.level):0)
    - (hasCondition(actor,'Encumbered')?10:0) - getConditionValue(actor,'Chilling Spray'));
  if(speed===0)return new Map();
  // Blinded: all normal terrain is difficult terrain.
  const blind = hasCondition(actor, 'Blinded');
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

  const bestCost = new Map<string, number>();
  const passedEnemy = new Map<string, string | undefined>();
  const maxDropMap = new Map<string, number>();
  const paths = new Map<string, readonly string[]>();
  const startKey = tileKey(actor.x, actor.y);
  bestCost.set(startKey, 0);

  const queue: Array<{ x: number; y: number; cost: number; diagCount: number; enemyPassed?: string; path:readonly string[]; dropFt:number }> = [
    { x: actor.x, y: actor.y, cost: 0, diagCount: 0, path:[startKey], dropFt:0 },
  ];

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const curr = queue.shift()!;
    const currElev = getTileElevationFt(curr.x, curr.y, tileMap);

    for (const [dx, dy] of dirs) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      if (nx < 0 || ny < 0 || nx >= encounter.gridWidth || ny >= encounter.gridHeight) continue;
      if (isWall(nx, ny, tileMap)) continue;

      const nk = tileKey(nx, ny);
      const enemyIdAtNext = occupiedByEnemy.get(nk);
      if (enemyIdAtNext && mode !== 'tumble') continue;

      const tile = tileMap.get(nk);
      const nextElev = tile?.elevationFt ?? 0;
      const deltaZ = nextElev - currElev;

      // Elevation check (2.5-ft granular rules!)
      if (!isFlying && mode !== 'climb') {
        if (deltaZ > 5) continue; // > 5 ft requires Climb or Fly!
      }
      if (mode === 'step' && deltaZ !== 0) continue; // Cannot Step up an elevation ledge!

      const isDiag = dx !== 0 && dy !== 0;
      const nextDiagCount = isDiag ? curr.diagCount + 1 : curr.diagCount;
      let moveCost = isDiag && nextDiagCount % 2 === 0 ? 10 : 5;

      if (!isFlying) {
        if (tile?.terrain === 'greater_difficult') {
          if (mode === 'step') continue;
          moveCost += 10;
        } else if (tile?.terrain === 'difficult' || tile?.terrain === 'water' || blind) {
          if (mode === 'step') continue;
          moveCost += 5;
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

      const prevBest = bestCost.get(nk);
      if (prevBest === undefined || nextCost < prevBest) {
        bestCost.set(nk, nextCost);
        const carryEnemy = curr.enemyPassed ?? enemyIdAtNext;
        passedEnemy.set(nk, carryEnemy);
        const dropFt=Math.max(curr.dropFt,!isFlying&&deltaZ<=-5?Math.abs(deltaZ):0);
        const path=[...curr.path,nk];
        if(dropFt)maxDropMap.set(nk,dropFt);else maxDropMap.delete(nk);
        paths.set(nk,path);
        queue.push({ x: nx, y: ny, cost: nextCost, diagCount: nextDiagCount, enemyPassed: carryEnemy,path,dropFt });
      }
    }
  }

  // Cannot END movement on an occupied square or starting square
  const result = new Map<string, ReachableCell>();
  for (const [k, cost] of bestCost.entries()) {
    if (k === startKey) continue;
    if (occupiedByAlly.has(k) || occupiedByEnemy.has(k)) continue;
    const ep = passedEnemy.get(k);
    if (mode === 'tumble' && !ep) continue; // Tumble Through highlights destinations that actually cross an enemy!
    result.set(k, { cost, passedEnemyId: ep, dropFt: maxDropMap.get(k),path:paths.get(k)! });
  }
  return result;
}

// Forced Movement
/** Existing straight-line forced displacement, stopped by walls or occupied cells. */
export function planForcedMoveAway(state:readonly Combatant[],targetId:string,fromX:number,fromY:number,squares:number,tiles:Map<string,GridTile>,bounds?:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>){
 const target=state.find(c=>c.id===targetId);
 if(!target||squares<=0)return;
 const dx=Math.sign(target.x-fromX),dy=Math.sign(target.y-fromY);
 if(!dx&&!dy)return;
 let x=target.x,y=target.y;
 for(let step=1;step<=squares;step++){
  const nx=target.x+dx*step,ny=target.y+dy*step;
  if((bounds&&(nx<0||ny<0||nx>=bounds.gridWidth||ny>=bounds.gridHeight))||isWall(nx,ny,tiles)||state.some(c=>!c.defeated&&c.id!==target.id&&c.x===nx&&c.y===ny))break;
  x=nx;y=ny;
 }
 if(x===target.x&&y===target.y)return;
 return {target,x,y,zFt:getTileElevationFt(x,y,tiles)};
}

export function applyForcedMove(state:Combatant[],plan:NonNullable<ReturnType<typeof planForcedMoveAway>>){
 return state.map(c=>c.id===plan.target.id?{...c,x:plan.x,y:plan.y,zFt:plan.zFt}:c);
}
