import type {Combatant} from '../../../types/pf2e';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {EventResolution,Json,RuleEvent} from '../core/contracts';
import type {MutationPort} from '../core/transactions';
import {strikePilotIssues} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';
import {createManipulateReactionDriver,STATIONARY_MOVE_WINDOW,stationaryMoveThreats} from './manipulateReactionDriver';
import {nativeRegenerationIssue,staticRegenerationAuthorityKey} from './nativeRegenerationAuthority';

export const STATIONARY_MOVE_EFFECT='action.stationary-move-window';
const kind='stationary-move-window-v1';

/** The last effect of a move action that stays in its square. The move has
 * already happened, so its reactions can hurt the mover but never disrupt it.
 * Without encounter authority or a reactor it opens nothing. */
export function createStationaryMoveHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const driver=createManipulateReactionDriver(geometry,mutate);
 const authority=staticRegenerationAuthorityKey(geometry?.strike?.regeneration);
 const wrap=(invocation:EffectInvocation,resolution:EventResolution,opened?:RuleEvent):EventResolution=>{
  const result={...resolution,events:[...(opened?[opened]:[]),...resolution.events??[]]} as EventResolution;
  if(result.status!=='pending')return {...result,status:'continue'};
  return {...result,continuation:JSON.parse(JSON.stringify({kind,occurrenceId:invocation.occurrenceId,inner:result.continuation,...(authority?{authority}:{})})) as Json};
 };
 return {type:STATIONARY_MOVE_EFFECT,
  validate:()=>[],
  begin(state,invocation,random){
   const {context}=invocation.action,mover=state.find(c=>c.id===context.actorId),g=geometry?.strike;
   if(!g||!mover||!context.instance)return {status:'continue',changes:[],events:[],trace:[]};
   const threats=stationaryMoveThreats(state,mover,geometry);
   // Nobody to react: the receipt stays what it always was, so older saved
   // fights still replay.
   if(!threats.length)return {status:'continue',changes:[],events:[],trace:[]};
   // Named so the board can still settle a Strike the resolver cannot run.
   const unsettled=threats.filter(({reactor,weapon})=>strikePilotIssues(state,reactor.id,mover.id,weapon.id,g,'reaction',0).length).map(t=>t.reactor.id);
   const opened:RuleEvent={id:invocation.occurrenceId+':completed',type:'action.completed',transactionId:context.instance.rootId,actorId:mover.id,actionId:context.actionId,targetIds:[],instance:context.instance,
    data:{window:STATIONARY_MOVE_WINDOW,unsettledReactorIds:[...new Set(unsettled)]}};
   return wrap(invocation,driver.open(state,invocation.action,opened,random).resolution as EventResolution,opened);
  },
  resume(state,invocation,value,decision,random){
   const saved=value as unknown as {kind:string;occurrenceId:string;inner:Json;authority?:string};
   if(saved?.kind!==kind||saved.occurrenceId!==invocation.occurrenceId||saved.authority!==authority)throw Error('Invalid stationary move continuation');
   const issue=nativeRegenerationIssue(state,geometry?.encounter.id,geometry?.strike?.regeneration);
   if(issue)throw Error(issue);
   return wrap(invocation,driver.resume(state,invocation.action,saved.inner,decision,random).resolution as EventResolution);
  }};
}
/** Reactors whose stationary-move Strike the resolver did not own. Undefined
 * means it opened no window: no reactor, or no encounter authority. */
export function unsettledStationaryReactors(events:readonly RuleEvent[]):readonly string[]|undefined{
 const opened=events.find(e=>e.type==='action.completed'&&e.data.window===STATIONARY_MOVE_WINDOW);
 return opened&&opened.data.unsettledReactorIds as readonly string[];
}
