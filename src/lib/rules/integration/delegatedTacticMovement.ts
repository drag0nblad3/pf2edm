import type {Combatant} from '../../../types/pf2e';
import {computeReachableCells,getTileElevationFt} from '../../combatEngine';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {planGroundMovement,projectGroundMove,type GroundPlan} from './groundMovement';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import type {StrikeGeometry} from './atomicStrike';
import {combatLightsForState} from './wispAbilities';

export const GATHER_TO_ME='actions:URxnrN8ji84AoVup';
export const GATHER_STRIDE='basic:stride';
export const PINCER_STEP='basic:step';
export const DEFENSIVE_RETREAT='actions:UJi0VYnhVSdnl9II';
type Route=Extract<GroundPlan,{route:'resolver'}>;
/** Ordinary safe delegated ground movement, not a new movement engine.
 * Threatened, mounted, hidden and consequential paths need the native
 * resumable movement window and are not admitted by this immediate port. */
export function safeDelegatedMove(state:readonly Combatant[],actorId:string,mode:'step'|'stride',x:number,y:number,g:StrikeGeometry,path?:readonly string[]):Route|undefined{
 const a=state.find(c=>c.id===actorId);
 if(!a||a.defeated||a.mountedOnId||a.mountedRiderId||a.conditions.some(c=>['Hidden','Undetected','Confused','Fleeing','Controlled','Flying'].includes(c.name)))return;
 const plan=planGroundMovement(state,actorId,mode,x,y,{encounter:g.encounter,tileMap:g.tileMap,strike:g},path);
 if(plan.route!=='resolver'||plan.path.length<2)return;
 if(!plan.suppressReactions&&plan.path.slice(0,-1).some(key=>{
  const [px,py]=key.split(',').map(Number),point={x:px,y:py,zFt:getTileElevationFt(px,py,g.tileMap)};
  return reactiveStrikeCandidates(a,point,state,'departure',(r,p)=>!checkCreatureLine(r,{...a,...p},g.tileMap).blocked).length>0;
 }))return;
 return plan;
}
export function gatherStrideOptions(state:readonly Combatant[],commanderId:string,recipientId:string,g:StrikeGeometry):Route[]{
 const commander=state.find(c=>c.id===commanderId),a=state.find(c=>c.id===recipientId);
 if(!commander||!a||a.defeated)return [];
 const cells=computeReachableCells(a,g.encounter,g.tileMap,[...state],'stride');
 const reachable=[...cells].map(([key,cell])=>{const [x,y]=key.split(',').map(Number);return {x,y,zFt:getTileElevationFt(x,y,g.tileMap),path:cell.path};});
 const distance=(p:{x:number;y:number;zFt:number})=>commander.id===a.id?0:creatureDistanceFt(commander,{...a,...p});
 // Do not replace "as close as possible" with merely "closer". Calculate
 // the minimum across all reachable endpoints, including unsupported routes.
 const best=Math.min(creatureDistanceFt(commander,a),...reachable.map(distance));
 return reachable.filter(p=>distance(p)<=30||best>30&&distance(p)===best).flatMap(p=>{
  const plan=safeDelegatedMove(state,recipientId,'stride',p.x,p.y,g,p.path);
  return plan?[plan]:[];
 });
}
export function projectGatherStride(state:readonly Combatant[],commanderId:string,recipientId:string,x:number,y:number,g:StrikeGeometry){
 const route=gatherStrideOptions(state,commanderId,recipientId,g).find(p=>p.x===x&&p.y===y);
 return route?projectGroundMove(state,recipientId,route,{encounter:g.encounter,tileMap:g.tileMap,strike:g}):undefined;
}

export function pincerStepOptions(state:readonly Combatant[],recipientId:string,g:StrikeGeometry):Route[]{
 const a=state.find(c=>c.id===recipientId);if(!a)return [];
 return [...computeReachableCells(a,g.encounter,g.tileMap,[...state],'step')].flatMap(([key,cell])=>{
  const [x,y]=key.split(',').map(Number),plan=safeDelegatedMove(state,recipientId,'step',x,y,g,cell.path);
  return plan?[plan]:[];
 });
}
export function projectPincerStep(state:readonly Combatant[],recipientId:string,x:number,y:number,g:StrikeGeometry){
 const route=safeDelegatedMove(state,recipientId,'step',x,y,g);
 return route?projectGroundMove(state,recipientId,route,{encounter:g.encounter,tileMap:g.tileMap,strike:g}):undefined;
}

// Conservative ordinary retreat: every Step increases separation from at
// least one observed hostile and never decreases separation from another.
// Surrounded/safety exceptions require explicit adjudication.
type RetreatRoute={x:number;y:number;steps:readonly Route[]};
export function defensiveRetreatOptions(state:readonly Combatant[],recipientId:string,g:StrikeGeometry):RetreatRoute[]{
 const actor=state.find(c=>c.id===recipientId);
 if(!actor)return [];
 const foes=state.filter(c=>c.side==='enemy'&&!c.defeated);
 if(!foes.length)return [];
 const result=new Map<string,RetreatRoute>();
 const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 function walk(working:Combatant[],steps:readonly Route[]){
  if(steps.length===3)return;
  const a=working.find(c=>c.id===recipientId)!;
  const lights=combatLightsForState(g.lightSources,working);
  const observed=foes.filter(c=>!checkCreatureLine(a,c,g.tileMap).blocked&&getTargetVisibilityState(a,c,g.encounter,g.tileMap,lights,g.darknessZones).state==='observed');
  if(!observed.length)return;
  for(const p of pincerStepOptions(working,recipientId,g)){
   const destination={...a,x:p.x,y:p.y,zFt:p.zFt};
   if(!observed.some(e=>creatureDistanceFt(a,e)<creatureDistanceFt(destination,e))||
    observed.some(e=>creatureDistanceFt(a,e)>creatureDistanceFt(destination,e)))continue;
   const next=[...steps,p],key=p.x+','+p.y,prior=result.get(key);
   if(!prior||prior.steps.length>next.length)result.set(key,{x:p.x,y:p.y,steps:next});
   if(next.length<3)walk(projectGroundMove(working,recipientId,p,geometry),next);
  }
 }
 walk([...state],[]);
 return [...result.values()];
}
export function projectDefensiveRetreat(state:readonly Combatant[],recipientId:string,x:number,y:number,g:StrikeGeometry){
 const route=defensiveRetreatOptions(state,recipientId,g).find(p=>p.x===x&&p.y===y);
 return route?.steps.reduce((working,p)=>projectGroundMove(working,recipientId,p,{encounter:g.encounter,tileMap:g.tileMap,strike:g}),[...state]);
}
