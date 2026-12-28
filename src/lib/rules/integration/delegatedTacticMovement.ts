import {answerAtOnce,departureThreats} from './manipulateReactionDriver';
import {dieRollerFromRandom,randomFromRoll,type DieRoller} from '../resolution/checks';
import type {RandomSource,RuleEvent} from '../core/contracts';
import {PASSAGE_OF_LINES,GATHER_TO_ME,GATHER_STRIDE,PINCER_STEP,DEFENSIVE_RETREAT} from './commanderTacticIds';
export {PASSAGE_OF_LINES,GATHER_TO_ME,GATHER_STRIDE,PINCER_STEP,DEFENSIVE_RETREAT} from './commanderTacticIds';
import type {Combatant} from '../../../types/pf2e';
import {computeReachableCells,getTileElevationFt} from '../../combatEngine';
import {canPlaceFootprint,creatureDistanceFt,footprintWidth,footprintStepFits,occupiedSquareKeys} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {planGroundMovement,projectGroundMove,type GroundPlan} from './groundMovement';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import type {StrikeGeometry} from './atomicStrike';
import {applyLegacyMovementPlacement} from '../combat/legacyBoardMovement';
import {cannotAct,reconcileReachBoundConditions} from '../combat/conditionState';
import {combatLightsForState} from './wispAbilities';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {hasMovementTerrain} from './temporaryBattlefieldTerrain';
import {clingingFollowers} from './clingingAttachment';

type Route=Extract<GroundPlan,{route:'resolver'}>;
/** Ordinary delegated ground movement, not a new movement engine. A path that foes threaten is admitted where the caller plays
 * it through `strideAnswered`, and says so (`answered`). Mounted, hidden and consequential paths need the native resumable
 * movement window and are not admitted by this immediate port. */
export function safeDelegatedMove(state:readonly Combatant[],actorId:string,mode:'step'|'stride',x:number,y:number,g:StrikeGeometry,path?:readonly string[],answered=false):Route|undefined{
 const a=state.find(c=>c.id===actorId);
 if(!a||a.defeated||a.mountedOnId||a.mountedRiderId||a.conditions.some(c=>['Hidden','Undetected','Confused','Fleeing','Controlled','Flying'].includes(c.name)))return;
 const plan=planGroundMovement(state,actorId,mode,x,y,{encounter:g.encounter,tileMap:g.tileMap,strike:g},path);
 if(plan.route!=='resolver'||plan.path.length<2)return;
 if(!answered&&!plan.suppressReactions&&plan.path.slice(0,-1).some(key=>{
  const [px,py]=key.split(',').map(Number),point={x:px,y:py,zFt:getTileElevationFt(px,py,g.tileMap)};
  return reactiveStrikeCandidates(a,point,state,'departure',(r,p)=>!checkCreatureLine(r,{...a,...p},g.tileMap).blocked).length>0;
 }))return;
 return plan;
}
/** Dice for a move that foes may answer: recorded as it is played, and handed back when its receipt is. */
export function recordedDice(random:RandomSource):{roll:DieRoller;dice:number[]}{
 const dice:number[]=[],live=dieRollerFromRandom(random);
 return {dice,roll:sides=>{const n=live(sides);dice.push(n);return n;}};
}
export function replayedDice(value:unknown):{roll:DieRoller;done():void}{
 const dice=Array.isArray(value)?[...value] as unknown[]:[];
 return {roll:sides=>{const n=dice.shift();if(typeof n!=='number'||!Number.isSafeInteger(n)||n<1||n>sides)throw Error('Invalid movement die');return n;},done(){if(dice.length)throw Error('Unused movement dice');}};
}
export interface AnsweredMove {state:Combatant[];told:readonly {detail:string;targetId:string}[];/** It went down, or was stopped, on the way. */stopped:boolean}
/** Walks a delegated path. Whoever may answer the creature leaving a square does so there and then; if that stops it, there it stays. */
export function strideAnswered(state:readonly Combatant[],id:string,route:Route,g:StrikeGeometry,roll:DieRoller,parentId:string):AnsweredMove{
 const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g},told:{detail:string;targetId:string}[]=[];
 let working=[...state],from=0;
 const walk=(to:number)=>{
  if(to===from)return;
  const [x,y]=route.path[to].split(',').map(Number),last=to===route.path.length-1;
  working=projectGroundMove(working,id,{...route,x,y,zFt:last?route.zFt:getTileElevationFt(x,y,g.tileMap),path:route.path.slice(from,to+1)},geometry);from=to;
 };
 for(let i=0;i<route.path.length-1&&!route.suppressReactions;i++){
  const [x,y]=route.path[i].split(',').map(Number),there=working.map(c=>c.id===id?{...c,x,y,zFt:getTileElevationFt(x,y,g.tileMap)}:c);
  if(!departureThreats(there,there.find(c=>c.id===id)!,geometry).length)continue;
  walk(i);
  const met=answerAtOnce(working,id,'departure',{id:parentId+':'+i,rootId:parentId},g,randomFromRoll(roll));
  working=met.state;told.push(...met.told.map(detail=>({detail,targetId:id})));
  if(met.stopped)return {state:working,told,stopped:true};
 }
 walk(route.path.length-1);
 return {state:working,told,stopped:false};
}
/** What the log says of foes who answered a move that has no window of its own. */
export const answerEvents=(id:string,rootId:string,actionId:string,told:AnsweredMove['told']):RuleEvent[]=>told.map((t,i)=>({id:id+':answer:'+i,type:'check.after',transactionId:rootId,actorId:t.targetId,actionId,targetIds:[t.targetId],data:{kind:'class-feat',label:'Reaction',detail:t.detail}}));
const strideCells=(state:readonly Combatant[],a:Combatant,g:StrikeGeometry,mode:'stride'|'step'='stride')=>
 [...computeReachableCells(a,g.encounter,g.tileMap,[...state],mode)].map(([key,cell])=>{const [x,y]=key.split(',').map(Number);return {x,y,zFt:getTileElevationFt(x,y,g.tileMap),path:cell.path};});
/** Everywhere this creature could Stride without a reaction interrupting it. */
export const safeMoveOptions=(state:readonly Combatant[],id:string,g:StrikeGeometry,answered=false):Route[]=>{
 const a=state.find(c=>c.id===id);
 return a&&!a.defeated?strideCells(state,a,g).flatMap(p=>safeDelegatedMove(state,id,'stride',p.x,p.y,g,p.path,answered)??[]):[];
};
/** Everywhere an ally could go when another creature's action has them spend a reaction to Stride (or Step). */
export function grantedMoveOptions(state:readonly Combatant[],recipientId:string,g:StrikeGeometry,mode:'stride'|'step'='stride'):Route[]{
 const a=state.find(c=>c.id===recipientId);
 if(!a||a.defeated||!combatReactionEligible(a,{id:'basic:'+mode,traits:['move']}))return [];
 return strideCells(state,a,g,mode).flatMap(p=>safeDelegatedMove(state,recipientId,mode,p.x,p.y,g,p.path,true)??[]);
}
export function projectGrantedMove(state:readonly Combatant[],recipientId:string,x:number,y:number,g:StrikeGeometry,mode:'stride'|'step'='stride'):Combatant[]|undefined{
 const route=grantedMoveOptions(state,recipientId,g,mode).find(p=>p.x===x&&p.y===y);
 return route&&projectGroundMove(state.map(a=>a.id===recipientId?spendCombatReaction(a,{id:'basic:'+mode,traits:['move']}):a),recipientId,route,{encounter:g.encounter,tileMap:g.tileMap,strike:g});
}
/** The same, played: foes on the way answer it. */
export function playGrantedMove(state:readonly Combatant[],recipientId:string,x:number,y:number,g:StrikeGeometry,mode:'stride'|'step',roll:DieRoller,parentId:string):AnsweredMove|undefined{
 const route=grantedMoveOptions(state,recipientId,g,mode).find(p=>p.x===x&&p.y===y);
 return route&&strideAnswered(state.map(a=>a.id===recipientId?spendCombatReaction(a,{id:'basic:'+mode,traits:['move']}):a),recipientId,route,g,roll,parentId);
}
export function gatherStrideOptions(state:readonly Combatant[],commanderId:string,recipientId:string,g:StrikeGeometry):Route[]{
 const commander=state.find(c=>c.id===commanderId),a=state.find(c=>c.id===recipientId);
 if(!commander||!a||a.defeated)return [];
 const reachable=strideCells(state,a,g);
 const distance=(p:{x:number;y:number;zFt:number})=>commander.id===a.id?0:creatureDistanceFt(commander,{...a,...p});
 // Do not replace "as close as possible" with merely "closer". Calculate
 // the minimum across all reachable endpoints, including unsupported routes.
 const best=Math.min(creatureDistanceFt(commander,a),...reachable.map(distance));
 return reachable.filter(p=>distance(p)<=30||best>30&&distance(p)===best).flatMap(p=>{
  const plan=safeDelegatedMove(state,recipientId,'stride',p.x,p.y,g,p.path,true);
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


/** Atomic exchange of two willing adjacent equal-footprint allies. Both endpoints
 * must fit in the final occupancy state; do not resolve temporary overlaps,
 * unsafe terrain or linked tokens by teleporting. To swap is no move action, so no foe answers it.
 * Unequal footprints, offset large bodies and consequential paths require a fuller route. */
export function projectAdjacentSwap(state:readonly Combatant[],firstId:string,secondId:string,g:StrikeGeometry):Combatant[]|undefined{
 const a=state.find(c=>c.id===firstId),b=state.find(c=>c.id===secondId);
 if(!a||!b||a.id===b.id||a.side==='enemy'||b.side==='enemy'||creatureDistanceFt(a,b)!==5||a.zFt!==b.zFt||a.x===b.x&&a.y===b.y||
  footprintWidth(a)!==footprintWidth(b)||footprintWidth(a)>1&&a.x!==b.x&&a.y!==b.y||hasMovementTerrain(state)||[a,b].some(c=>c.defeated||cannotAct(c)||c.masterCombatantId||c.mountedOnId||c.mountedRiderId||c.companionKind||clingingFollowers(c,state).length||c.speedFt<=0||
   c.conditions.some(k=>['Grabbed','Restrained','Immobilized','Hidden','Undetected','Confused','Fleeing','Controlled','Flying','Climbing','Swimming'].includes(k.name))))return;
 if(checkCreatureLine(a,b,g.tileMap,5,true).blocked)return;
 const z=a.zFt??0;
 const safeTerrain=(c:Combatant)=>!occupiedSquareKeys(c).some(key=>{
  const tile=g.tileMap.get(key);
  return (tile?.elevationFt??0)!==z||tile?.terrain!==undefined&&!['normal','open','floor','empty'].includes(tile.terrain);
 });
 const swappedA={...a,x:b.x,y:b.y},swappedB={...b,x:a.x,y:a.y};
 const others=state.filter(c=>c.id!==a.id&&c.id!==b.id);
 if(!canPlaceFootprint(swappedA,g.encounter,g.tileMap,[...others,swappedB])||!canPlaceFootprint(swappedB,g.encounter,g.tileMap,[...others,swappedA]))return;
 for(const [mover,dest] of [[a,swappedA],[b,swappedB]] as const){
  const dx=Math.sign(dest.x-mover.x),dy=Math.sign(dest.y-mover.y);
  const steps=Math.max(Math.abs(dest.x-mover.x),Math.abs(dest.y-mover.y));
  if(!safeTerrain(mover)||mover.speedFt<steps*5)return;
  let prev=mover;
  for(let i=1;i<=steps;i++){
   const next={...mover,x:mover.x+dx*i,y:mover.y+dy*i};
   if(!footprintStepFits(prev,next,g.encounter,g.tileMap)||!safeTerrain(next)||!canPlaceFootprint(next,g.encounter,g.tileMap,others))return;
   prev=next;
  }
 }
 const first=applyLegacyMovementPlacement([...state],a,b.x,b.y,z);
 return reconcileReachBoundConditions(applyLegacyMovementPlacement(first,b,a.x,a.y,z));
}
