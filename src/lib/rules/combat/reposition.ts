import {settleForcedMovementPath,forcedMovementPermission,type ForceCheck} from './legacyBoardMovement';
import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {canPlaceFootprint,withinCreatureReach,getTileElevationFt,occupiedSquareKeys,tileKey,footprintStepFits} from './gridGeometry';
import {checkCreatureLine} from './visibility';
export interface RepositionPath { x:number;y:number;zFt:number;distanceFt:number;path:readonly {x:number;y:number;zFt:number;cost:number}[] }
/** Reposition stays within the actor's reach during every intermediate step.
 * Forced movement cannot place the target in a hazard or over a drop for this action. */
export function repositionOptions(actor:Combatant,target:Combatant,reachFt:number,maxFt:number,state:readonly Combatant[],encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>):RepositionPath[]{
 if(actor.id===target.id||actor.defeated||target.defeated||target.mountedOnId||target.mountedRiderId||!withinCreatureReach(actor,target,reachFt)||checkCreatureLine(actor,target,tiles,reachFt,true).blocked)return [];
 const origin=tileKey(target.x,target.y),out=new Map<string,RepositionPath>();
 const queue:{x:number;y:number;zFt:number;cost:number;diagonals:number;path:RepositionPath['path']}[]=[{x:target.x,y:target.y,zFt:target.zFt,cost:0,diagonals:0,path:[]}];
 while(queue.length){
  const current=queue.shift()!;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(!dx&&!dy)continue;
   const x=current.x+dx,y=current.y+dy,key=tileKey(x,y),diagonals=current.diagonals+Number(!!dx&&!!dy);
   const cost=current.cost+(dx&&dy&&diagonals%2===0?10:5);
   if(cost>maxFt||key===origin||current.path.some(p=>p.x===x&&p.y===y))continue;
   const next={...target,x,y,zFt:target.zFt};
   if(!canPlaceFootprint(next,encounter,tiles,state)||!withinCreatureReach(actor,next,reachFt)||checkCreatureLine(actor,next,tiles,reachFt,true).blocked)continue;
   const previous=new Set(occupiedSquareKeys({...target,x:current.x,y:current.y}));
   if(occupiedSquareKeys(next).some(k=>{if(previous.has(k))return false;const t=tiles.get(k);return t?.terrain==='hazard'||(t?.elevationFt??0)!==getTileElevationFt(current.x,current.y,tiles);}))continue;
   // Prevent sliding a large footprint diagonally through impassable corners.
   if(!footprintStepFits({...target,x:current.x,y:current.y},next,encounter,tiles))continue;
   const point={x,y,zFt:target.zFt,cost},path=[...current.path,point];
   if(!out.has(key)||out.get(key)!.distanceFt>cost)out.set(key,{x,y,zFt:point.zFt,distanceFt:cost,path});
   queue.push({...point,diagonals,path});
  }
 }
 return [...out.values()].sort((a,b)=>a.distanceFt-b.distanceFt||a.y-b.y||a.x-b.x);
}
export function repositionResult(path:RepositionPath,critical:boolean){
 const max=critical?10:5;
 return [...path.path].reverse().find(p=>p.cost<=max);
}

/** Revalidate the exact selected route against the live state. A lower degree
 * truncates the path at its 5-foot boundary, not at an unrelated destination. */
export function settleRepositionPath(state:readonly Combatant[],actorId:string,targetId:string,reachFt:number,selected:RepositionPath,critical:boolean,encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>,forceCheck?:ForceCheck):Combatant[]{
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!actor||!target||forcedMovementPermission(state,target,forceCheck).status!=='allowed')return [...state];
 const live=repositionOptions(actor,target,reachFt,10,state,encounter,tiles).find(p=>p.x===selected.x&&p.y===selected.y);
 if(!live||JSON.stringify(live.path)!==JSON.stringify(selected.path))return [...state];
 return settleForcedMovementPath(state,targetId,live.path.filter(p=>p.cost<=(critical?10:5)),encounter,tiles);
}
