import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,Json,RuleEventType} from '../core/contracts';
import {commitResolution,findReceipt,type RuleSnapshot} from '../core/transactions';
import {isValidDurationEvent,type DurationEvent} from '../effects/durations';
import {dispatchCombatAction,moveRequest} from './basicCombatActions';
import {projectBattlefieldTiles} from './battlefieldObjects';
import type {GroundGeometry} from './groundMovement';
import {settleReviewedAuraBoundary,reviewedAuraCheckClock} from './reviewedAuraBoundary';
import type {ReviewedAuraAuthority} from './reviewedAuraEffects';

/** Both stores must be published by the same encounter owner. Never rebuild
 * authority from saved child modifiers or publish only the movement result. */
export interface ReviewedAuraEncounter {
 snapshot:RuleSnapshot<Combatant[]>;
 authority:ReviewedAuraAuthority;
}
type Result={status:'completed'|'replayed';value:ReviewedAuraEncounter}|{status:'rejected';value:ReviewedAuraEncounter;reason:string};
const reject=(value:ReviewedAuraEncounter,reason:string):Result=>({status:'rejected',value,reason});
const failure=(e:unknown)=>e instanceof Error?e.message:String(e);
const tiles=(v:ReviewedAuraEncounter,g:GroundGeometry)=>projectBattlefieldTiles(g.encounter,v.snapshot.receipts,v.snapshot.state,g.tileMap);
function requireSettled(value:ReviewedAuraEncounter,g:GroundGeometry){
 return reviewedAuraCheckClock(value.snapshot.state,g.encounter,tiles(value,g),value.authority);
}
function replay(value:ReviewedAuraEncounter,request:ActionRequest,expectedRevision:number,g:GroundGeometry):Result|undefined{
 if(value.snapshot.pending)return reject(value,'Another action is pending');
 requireSettled(value,g);
 if(findReceipt(value.snapshot,request))return {status:'replayed',value};
 if(value.snapshot.revision!==expectedRevision)return reject(value,'Stale encounter revision');
}

/** Narrow movement activation: Step has no movement reaction windows and
 * while-inside modifier auras do not modify the reachability calculation.
 * Other paths must integrate membership before each intervening check. */
export function executeReviewedAuraStep(value:ReviewedAuraEncounter,expectedRevision:number,id:string,actorId:string,x:number,y:number,g:GroundGeometry):Result{
 const request=moveRequest(id,actorId,'step',x,y);
 try{
  const old=replay(value,request,expectedRevision,g);if(old)return old;
  if(g.strike?.turnOwnerId!==actorId)return reject(value,'Step requires current turn authority');
  const moved=dispatchCombatAction(value.snapshot,request,expectedRevision,g,{next:()=>{throw Error('Reviewed Step must not roll');}});
  if(moved.route.route!=='resolver'||moved.route.result.status!=='completed')return reject(value,'Native Step not completed');
  const settled=settleReviewedAuraBoundary(moved.snapshot.state,g.encounter,tiles({...value,snapshot:moved.snapshot},g),value.authority);
  return {status:'completed',value:{snapshot:{...moved.snapshot,state:settled.actors},authority:settled.authority}};
 }catch(e){return reject(value,failure(e));}
}

const boundaryType=(event:DurationEvent):RuleEventType=>event.kind==='turn'?(event.boundary==='start'?'turn.start':'turn.end'):event.kind==='time'?'exploration.elapsed':event.kind==='encounter-end'?'encounter.end':'exploration.dailyPreparations';
/** The caller is the real boundary owner and supplies a stable occurrence ID,
 * not an arbitrary player command. The same occurrence cannot tick twice.
 * This settles aura clocks only, not the entire turn or daily preparation. */
export function commitReviewedAuraBoundary(value:ReviewedAuraEncounter,expectedRevision:number,id:string,actorId:string,event:DurationEvent,g:GroundGeometry):Result{
 if(!isValidDurationEvent(event)||!id||!actorId)return reject(value,'Invalid aura boundary');
 if((event.kind==='turn'||event.kind==='daily-preparations')&&event.actorId!==actorId)return reject(value,'Foreign boundary actor');
 const request:ActionRequest={id,actorId,actionId:'boundary:reviewed-aura',targetIds:[],choices:{event:JSON.parse(JSON.stringify(event)) as Json}};
 try{
  const old=replay(value,request,expectedRevision,g);if(old)return old;
  if(!value.snapshot.state.some(a=>a.id===actorId))return reject(value,'Unknown boundary actor');
  const settled=settleReviewedAuraBoundary(value.snapshot.state,g.encounter,tiles(value,g),value.authority,event);
  const result=commitResolution(value.snapshot,settled.actors,request,{changes:[],events:[{id:id+':aura-boundary',transactionId:id,type:boundaryType(event),actorId,actionId:request.actionId,targetIds:[],data:{event:request.choices!.event}}],trace:[]},'completed');
  return {status:'completed',value:{snapshot:result.snapshot,authority:settled.authority}};
 }catch(e){return reject(value,failure(e));}
}
