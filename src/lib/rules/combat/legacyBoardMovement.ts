import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import { tileKey, getTileElevationFt, canPlaceFootprint, footprintCenter, footprintStepFits, countPathDiagonals, diagonalSteps, occupiedSquareKeys } from './gridGeometry';
import { removeCondition,reconcileReachBoundConditions } from './conditionState';
import { heritageForcedMovementDistance } from '../../ancestryHeritageRules';
import type { SpellForcedMovement } from '../../../types/pf2e';

export function isBoardWallTile(x: number, y: number, encounter: Pick<CombatEncounterData, 'gridWidth' | 'gridHeight'>, tileMap: Map<string, GridTile>): boolean {
  return x < 0 || y < 0 || x >= encounter.gridWidth || y >= encounter.gridHeight || tileMap.get(tileKey(x, y))?.terrain === 'wall';
}

/** Forced movement validates the entire destination footprint. */
export function planLegacyForcedMove(target: Combatant, fromX: number, fromY: number, squares: number, combatants: Combatant[], encounter: CombatEncounterData, tileMap: Map<string, GridTile>) {
    if (squares <= 0) return null;
    const t = target;
    const from=footprintCenter(combatants.find(c=>c.x===fromX&&c.y===fromY&&c.id!==target.id)??{x:fromX,y:fromY});
    const to=footprintCenter(t);
    const dx = Math.sign(to.x-from.x);
    const dy = Math.sign(to.y-from.y);
    if (!dx && !dy) return null;
    let destX = t.x;
    let destY = t.y;
    for (let step = 1; step <= squares; step++) {
      const nx = t.x + dx * step;
      const ny = t.y + dy * step;
      if(!footprintStepFits({...t,x:destX,y:destY},{...t,x:nx,y:ny},encounter,tileMap)||!canPlaceFootprint({...t,x:nx,y:ny},encounter,tileMap,combatants))break;
      destX = nx;
      destY = ny;
    }
    if (destX === t.x && destY === t.y) return null;
    return { x: destX, y: destY, zFt: getTileElevationFt(destX, destY, tileMap) };
}

/** Apply a legacy movement placement, including riders and released grapples. */
export function applyLegacyMovementPlacement(combatants: Combatant[], activeCombatant: Combatant, x: number, y: number, nextZ: number, voluntaryPath?:readonly string[]): Combatant[] {
  const riderId = activeCombatant.mountedRiderId;
  return combatants.map((c) => {
        if (c.id === activeCombatant.id || (riderId && c.id === riderId)) {
          // Moving ends Take Cover.
          return { ...c, x, y, zFt: nextZ, ...(c.id===activeCombatant.id&&voluntaryPath?{diagonalStepsThisTurn:diagonalSteps(c)+countPathDiagonals(voluntaryPath)}:{}), conditions: removeCondition(c.conditions, 'Taking Cover') };
        }
        // A grappler that moves away releases its hold (Grabbed/Restrained end).
        if (c.conditions.some((k) => (k.name === 'Grabbed' || k.name === 'Restrained') && k.sourceId === activeCombatant.id)) {
          return {
            ...c,
            conditions: c.conditions.filter(
              (k) => !((k.name === 'Grabbed' || k.name === 'Restrained') && k.sourceId === activeCombatant.id)
            ),
          };
        }
        return c;
  });
}

/** Shared reviewed displacement on level ground. Geometry/occupancy uses the
 * existing footprint engine; no movement actions, MAP, reaction windows, or
 * voluntary diagonal counters are spent. Hazard/fall/restraint resolution is
 * explicitly handed to the GM until those existing adapters are unified. */
export type ForcedMovementResult={state:Combatant[];status:'moved'|'blocked'|'manual'|'absent';distanceFt:number;reason?:string};
export function settleRadialForcedMovement(
 state:readonly Combatant[],originId:string,targetId:string,movement:SpellForcedMovement,
 encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>
):ForcedMovementResult{
 const unchanged=(status:ForcedMovementResult['status'],reason?:string):ForcedMovementResult=>({state:[...state],status,distanceFt:0,...(reason?{reason}:{})});
 const origin=state.find(c=>c.id===originId),target=state.find(c=>c.id===targetId);
 if(!origin||!target||origin.id===target.id||target.defeated)return unchanged('absent');
 if(!['away','toward'].includes(movement.direction)||!Number.isSafeInteger(movement.feet)||movement.feet<=0||movement.feet>60||movement.feet%5!==0)return unchanged('manual','Unsupported displacement');
 if(target.mountedOnId||target.mountedRiderId||target.companionKind==='eidolon'||target.conditions.some(c=>['Grabbed','Restrained','Immobilized','Flying','Climbing'].includes(c.name)))
  return unchanged('manual','Resolve restraint, mounted/linked or non-ground movement');
 const start=footprintCenter(target),from=footprintCenter(origin);
 const dx=start.x-from.x,dy=start.y-from.y,dominant=Math.max(Math.abs(dx),Math.abs(dy));
 if(!dominant)return unchanged('manual','Overlapping origin requires a direction ruling');
 const budget=heritageForcedMovementDistance(target,movement.feet),sign=movement.direction==='away'?1:-1;
 let current=target,cost=0,diagonals=0;
 const ground=getTileElevationFt(target.x,target.y,tiles);
 if(Math.abs(target.zFt-ground)>0.001||occupiedSquareKeys(target).some(k=>(tiles.get(k)?.elevationFt??0)!==ground))
  return unchanged('manual','Resolve elevation or unsupported footprint');
 for(let step=1;step<=Math.ceil(budget/5);step++){
  const x=target.x+sign*Math.sign(dx)*Math.round(Math.abs(dx)*step/dominant);
  const y=target.y+sign*Math.sign(dy)*Math.round(Math.abs(dy)*step/dominant);
  const diagonal=x!==current.x&&y!==current.y;
  const stepCost=diagonal&&diagonals%2===1?10:5;
  if(cost+stepCost>budget)break;
  const next={...current,x,y};
  if(movement.direction==='toward'){
   const nextCenter=footprintCenter(next),currentCenter=footprintCenter(current);
   if(Math.hypot(nextCenter.x-from.x,nextCenter.y-from.y)>=Math.hypot(currentCenter.x-from.x,currentCenter.y-from.y))break;
  }
  if(!footprintStepFits(current,next,encounter,tiles)||!canPlaceFootprint(next,encounter,tiles,state))break;
  const previous=new Set(occupiedSquareKeys(current));
  if(occupiedSquareKeys(next).some(k=>!previous.has(k)&&(tiles.get(k)?.terrain==='hazard'||(tiles.get(k)?.elevationFt??0)!==ground)))
   return unchanged('manual','Resolve forced movement through hazard or elevation change');
  current=next;cost+=stepCost;if(diagonal)diagonals++;
 }
 if(!cost)return unchanged('blocked','No legal displacement within distance');
 return {state:reconcileReachBoundConditions(applyLegacyMovementPlacement([...state],target,current.x,current.y,ground)),status:'moved',distanceFt:cost};
}
