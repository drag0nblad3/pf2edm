import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import { tileKey, getTileElevationFt, canPlaceFootprint, footprintCenter, footprintStepFits, countPathDiagonals, diagonalSteps, occupiedSquareKeys } from './gridGeometry';
import { removeCondition,reconcileReachBoundConditions } from './conditionState';
import { heritageForcedMovementDistance } from '../../ancestryHeritageRules';
import type { SpellForcedMovement } from '../../../types/pf2e';

export function isBoardWallTile(x: number, y: number, encounter: Pick<CombatEncounterData, 'gridWidth' | 'gridHeight'>, tileMap: Map<string, GridTile>): boolean {
  return x < 0 || y < 0 || x >= encounter.gridWidth || y >= encounter.gridHeight || tileMap.get(tileKey(x, y))?.terrain === 'wall';
}

/** Compatibility query for the common radial planner; it never bypasses its restraint or geometry gates. */
export function planLegacyForcedMove(target: Combatant, fromX: number, fromY: number, squares: number, combatants: Combatant[], encounter: CombatEncounterData, tileMap: Map<string, GridTile>) {
    const origin=combatants.find(c=>c.x===fromX&&c.y===fromY&&c.id!==target.id);
    if(!origin)return null;
    const result=settleRadialForcedMovement(combatants,origin.id,target.id,{direction:'away',feet:squares*5},encounter,tileMap);
    const moved=result.state.find(c=>c.id===target.id);
    return result.status==='moved'&&moved?{x:moved.x,y:moved.y,zFt:moved.zFt}:null;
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
export interface ForcedMovementOptions { /** Caller settles the first entered hazard or drop before any further displacement. */ stopAtGroundConsequence?:boolean }
export function settleRadialForcedMovement(
 state:readonly Combatant[],originId:string,targetId:string,movement:SpellForcedMovement,
 encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>,options:ForcedMovementOptions={}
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
  const entered=occupiedSquareKeys(next).filter(k=>!previous.has(k));
  const hazard=entered.some(k=>tiles.get(k)?.terrain==='hazard');
  const nextGround=getTileElevationFt(x,y,tiles);
  const changesElevation=occupiedSquareKeys(next).some(k=>(tiles.get(k)?.elevationFt??0)!==ground);
  if(hazard||changesElevation){
   if(!options.stopAtGroundConsequence||nextGround>ground||occupiedSquareKeys(next).some(k=>(tiles.get(k)?.elevationFt??0)!==nextGround))
    return unchanged('manual','Resolve forced movement through hazard or elevation change');
   current={...next,zFt:nextGround};cost+=stepCost;
   break;
  }
  current=next;cost+=stepCost;if(diagonal)diagonals++;
 }
 if(!cost)return unchanged('blocked','No legal displacement within distance');
 return {state:reconcileReachBoundConditions(applyLegacyMovementPlacement([...state],target,current.x,current.y,current.zFt)),status:'moved',distanceFt:cost};
}
