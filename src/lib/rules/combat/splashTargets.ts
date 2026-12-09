import type {DegreeOfSuccess} from '../../../types/pf2e';
import {creatureDistanceFt,type Footprint} from '../combat/gridGeometry';

type SplashActor=Footprint&{id:string;defeated?:boolean};
/** Geometry and degree only; callers own source authorization, damage
 * typing, line of effect, reaction windows and atomic damage settlement.
 * Splash is centered on the original target, not the thrower. A failure
 * still splashes; a critical failure does not. The thrower is not immune.
 * The primary target receives its splash with the direct damage event. */
export function splashRecipients<T extends SplashActor>(
 actors:readonly T[], target:T, degree:DegreeOfSuccess, primaryOnly:boolean
):T[]{
 if(degree==='criticalFailure'||target.defeated)return [];
 const seen=new Set([target.id]),result=[target];
 if(primaryOnly)return result;
 for(const actor of actors){
  if(actor.defeated||seen.has(actor.id)||creatureDistanceFt(actor,target)>5)continue;
  seen.add(actor.id);
  result.push(actor);
 }
 return result;
}
