import {interiorLine} from '../effects/internalContainment';
import type {DegreeOfSuccess,GridTile} from '../../../types/pf2e';
import {verticalDistanceFt,creatureDistanceFt,footprintCells,getPf2eDistanceFt3D,type Footprint} from '../combat/gridGeometry';
import {checkLineAndCover,isWall} from './visibility';

type SplashActor=Footprint&{id:string;defeated?:boolean};
/** Geometry and degree only; callers own source authorization, damage
 * typing, reaction windows and atomic damage settlement.
 * Splash is centered on the original target, not the thrower. A failure
 * still splashes; a critical failure does not. The thrower is not immune.
 * The primary target receives its splash with the direct damage event. */
export function splashRecipients<T extends SplashActor>(
 actors:readonly T[], target:T, degree:DegreeOfSuccess, primaryOnly:boolean, tiles?:Map<string,GridTile>, radiusFt=5
):T[]{
 if(degree==='criticalFailure'||target.defeated||target.burrowDepthFt)return [];
 // Whoever is in a raised wall's square is over it, not in it.
 const open=(p:{x:number;y:number})=>!tiles||!isWall(p.x,p.y,tiles)||!!tiles.get(p.x+','+p.y)?.raisedWall;
 const seen=new Set([target.id]),result=[target];
 if(primaryOnly)return result;
 for(const actor of actors){
  if(actor.defeated||actor.burrowDepthFt||seen.has(actor.id)||interiorLine(target,actor)===false||creatureDistanceFt(actor,target)>radiusFt)continue;
  if(tiles&&!footprintCells(target).some(from=>open(from)&&footprintCells(actor).some(to=>
    getPf2eDistanceFt3D(from.x,from.y,0,to.x,to.y,verticalDistanceFt(target,actor))<=radiusFt&&
    open(to)&&!checkLineAndCover(from.x,from.y,to.x,to.y,tiles).blocked)))continue;
  seen.add(actor.id);
  result.push(actor);
 }
 return result;
}
