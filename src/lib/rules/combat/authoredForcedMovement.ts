import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {canPlaceFootprint,footprintStepFits,occupiedSquareKeys} from './gridGeometry';
import {forcedMovementPermission,settleForcedMovementPath,type ForcedMovementPoint,type ForcedMovementResult} from './legacyBoardMovement';
import {heritageForcedMovementDistance} from '../../ancestryHeritageRules';

/** Trusted board owner provides the ordered route to a source-reviewed
 * endpoint, not a chosen teleport destination. Flat drawn slopes/chutes only:
 * a real elevation change or an unresolved second hazard needs its own owner. */
export interface AuthoredForcedPath{
 points:readonly {x:number;y:number;zFt:number}[];
 resolvedHazardCells:readonly string[];
}
export function settleAuthoredForcedMovement(state:readonly Combatant[],targetId:string,route:AuthoredForcedPath,
 encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>):ForcedMovementResult{
 const unchanged=(status:ForcedMovementResult['status'],reason?:string):ForcedMovementResult=>({state:[...state],status,distanceFt:0,...(reason?{reason}:{})});
 const target=state.find(a=>a.id===targetId);
 if(!target||target.defeated)return unchanged('absent');
 if(new Set(state.map(a=>a.id)).size!==state.length||!Array.isArray(route.points)||route.points.length>128||
    !Array.isArray(route.resolvedHazardCells)||new Set(route.resolvedHazardCells).size!==route.resolvedHazardCells.length)
  return unchanged('manual','Invalid authored route');
 const permission=forcedMovementPermission(state,target);
 if(permission.status!=='allowed')return unchanged(permission.status,permission.reason);
 if(target.conditions.some(c=>c.name==='Petrified')||!Number.isFinite(target.zFt))return unchanged('manual','Unsupported target placement');
 const cleared=new Set(route.resolvedHazardCells),visited=new Set([target.x+','+target.y]);
 let previous=target,cost=0,diagonals=0;
 const requested:ForcedMovementPoint[]=[];
 for(const p of route.points){
  const dx=p.x-previous.x,dy=p.y-previous.y,key=p.x+','+p.y;
  if(!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||p.zFt!==target.zFt||Math.abs(dx)>1||Math.abs(dy)>1||!dx&&!dy||visited.has(key))
   return unchanged('manual','Expected contiguous level route');
  const next={...target,...p},prior=new Set(occupiedSquareKeys(previous));
  if(occupiedSquareKeys(next).some(k=>(tiles.get(k)?.elevationFt??0)!==target.zFt||!prior.has(k)&&tiles.get(k)?.terrain==='hazard'&&!cleared.has(k)))
   return unchanged('manual','Unsettled elevation or hazard consequence');
  const diagonal=!!dx&&!!dy;
  cost+=diagonal&&diagonals%2===1?10:5;if(diagonal)diagonals++;
  requested.push({...p,cost});visited.add(key);previous=next;
 }
 const budget=heritageForcedMovementDistance(target,cost),path:ForcedMovementPoint[]=[];
 previous=target;
 for(const p of requested){
  const next={...previous,...p};
  if(p.cost>budget||!footprintStepFits(previous,next,encounter,tiles)||!canPlaceFootprint(next,encounter,tiles,state))break;
  path.push(p);previous=next;
 }
 if(!path.length)return unchanged('blocked','No legal displacement');
 const moved=settleForcedMovementPath(state,targetId,path,encounter,tiles);
 return {state:moved,status:'moved',distanceFt:path[path.length-1].cost,path};
}
