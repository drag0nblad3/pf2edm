import type {Combatant,GridTile,CombatEncounterData} from '../../../types/pf2e';
import {isWall} from './visibility';
import {getTileElevationFt} from './gridGeometry';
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
