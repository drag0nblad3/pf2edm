import {executeDirectSaveSpell,previewDirectSaveSpell} from './atomicSpellSave';
import {settleGroupedEffectAction} from '../effects/effectGroups';
import {canSustainCombatEffect,planSustainDebit} from './combatSustain';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {reviewedAuraRadius} from './reviewedAuraMembership';
import {removeReviewedAuraApplication} from './reviewedAuraEffects';
import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,Json,RuleEventType,RandomSource} from '../core/contracts';
import {commitResolution,findReceipt,type RuleSnapshot} from '../core/transactions';
import {isValidDurationEvent,type DurationEvent} from '../effects/durations';
import {dispatchCombatAction,moveRequest,strikeRequest,previewBasicAction} from './basicCombatActions';
import {projectBattlefieldTiles} from './battlefieldObjects';
import type {GroundGeometry} from './groundMovement';
import {settleReviewedAuraBoundary,reviewedAuraCheckClock} from './reviewedAuraBoundary';
import {applyAuraSaveResults,rollAuraSaves,type AuraSaveResult} from './reviewedAuraSaveGate';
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

/** Paid special Sustain/Dismiss for an already authorized application.
 * A growth benefit never resets an independent duration cap. Round and
 * clock must come from the same trusted encounter owner as membership.
 * The narrow adapter only supports completed, uninterrupted actions. */
export function executeReviewedAuraLifecycle(value:ReviewedAuraEncounter,expectedRevision:number,id:string,actorId:string,groupId:string,kind:'sustain'|'dismiss',g:GroundGeometry,random?:RandomSource):Result{
 const request:ActionRequest={id,actorId,actionId:'basic:'+kind,targetIds:[],choices:{groupId}};
 try{
  const old=replay(value,request,expectedRevision,g);if(old)return old;
  const actor=value.snapshot.state.find(a=>a.id===actorId),clock=g.strike,entry=value.authority.applications.find(e=>e.application.groupId===groupId);
  const group=value.authority.groups.find(e=>e.id===groupId);
  if(!actor||!clock||clock.turnOwnerId!==actorId||!Number.isSafeInteger(clock.round)||clock.round<1||clock.nowSeconds!==value.authority.nowSeconds||!entry||!group||group.ownerId!==actorId||actor.masterCombatantId||actor.companionKind||actor.mountedOnId||actor.mountedRiderId||!canSustainCombatEffect(actor,actorId,kind))return reject(value,'Unsupported aura action owner or clock');
  const app=entry.application,d=app.definition,exp=app.expansion,radius=reviewedAuraRadius(app),growth=d.growth;
  if(radius===undefined||kind==='dismiss'&&!d.ownerMayDismiss)return reject(value,'Unreviewed lifecycle action');
  if(exp&&(clock.round<exp.castRound||exp.lastRound!==undefined&&clock.round<exp.lastRound))return reject(value,'Reversed aura round');
  const grow=kind==='sustain'&&!!growth&&!!exp&&clock.round>exp.castRound&&radius<growth.maximumRadiusFt&&(growth.frequency==='each-action'||exp.lastRound!==clock.round);
  const renewal=group.duration.kind==='sustained'?group.duration.remaining===1:group.duration.kind==='sustained-turn'?group.duration.remainingEnds===1:false;
  if(kind==='sustain'&&!grow&&!renewal)return reject(value,'No available Sustain benefit');
  const outcome=settleGroupedEffectAction(value.authority.groups,{effectId:groupId,actorId,action:kind,outcome:'completed',nowSeconds:clock.nowSeconds,duringOwnerTurn:true},{effectId:groupId,ownerId:actorId,specialSustain:grow,dismissActors:d.ownerMayDismiss?[actorId]:undefined});
  if(!outcome.ok)return reject(value,outcome.reason);
  const debit=kind==='sustain'?planSustainDebit(value.snapshot.state,actorId,actorId):planCombatActionDebit(value.snapshot.state,actorId,1,0,'basic:dismiss');
  if(!debit)return reject(value,'Insufficient actions');
  const paid=applyCombatActionDebit(value.snapshot.state,debit),map=tiles(value,g);
  let next:{actors:Combatant[];authority:ReviewedAuraAuthority};
  let saveResults:AuraSaveResult[]|undefined;
  if(kind==='dismiss'){
   const removed=removeReviewedAuraApplication(paid,g.encounter,map,value.authority.groups,app,entry.bindings);
   next=settleReviewedAuraBoundary(removed.actors,g.encounter,map,{...value.authority,groups:removed.groups,applications:value.authority.applications.filter(e=>e!==entry)});
  }else{
   let expanded=grow&&exp?{...app,expansion:{...exp,count:exp.count+1,lastRound:clock.round}}:app;
   if(grow&&app.saveGate){
    if(!random)return reject(value,'Aura expansion requires save randomness');
    saveResults=rollAuraSaves(value.snapshot.state,g.encounter,map,outcome.active,expanded,requireSettled(value,g),random);
    expanded=applyAuraSaveResults(expanded,saveResults);
   }
   next=settleReviewedAuraBoundary(paid,g.encounter,map,{...value.authority,groups:outcome.active,applications:value.authority.applications.map(e=>e===entry?{...e,application:expanded}:e)});
  }
  const source={id:d.occurrence.source.id,kind:d.occurrence.source.kind,name:d.occurrence.source.name};
  const result=commitResolution(value.snapshot,next.actors,request,{changes:[{id:id+':debit',entityId:actorId,type:'effect-action.debit',source,data:{amount:1}},{id:id+':aura',entityId:actorId,type:'aura.lifecycle',source,data:{groupId,kind,radiusFt:kind==='dismiss'?0:Math.min(growth?.maximumRadiusFt??radius,radius+(grow?growth!.expandFt:0)),round:clock.round,...(saveResults?{saveResults:JSON.parse(JSON.stringify(saveResults)) as Json}:{}),...(clock.nowSeconds===undefined?{}:{nowSeconds:clock.nowSeconds})}}],events:[],trace:[]},'completed');
  return {status:'completed',value:{snapshot:result.snapshot,authority:next.authority}};
 }catch(e){return reject(value,failure(e));}
}

/** Native ordinary Strike with complete aura authority. No pending window
 * is supported in this slice. Validate before rolling; publish the native
 * receipt and the post-vitality aura graph together at one revision. */
export function executeReviewedAuraStrike(value:ReviewedAuraEncounter,expectedRevision:number,id:string,actorId:string,targetId:string,weaponId:string,g:GroundGeometry,random:RandomSource):Result{
 const request=strikeRequest(id,actorId,targetId,weaponId);
 try{
  const old=replay(value,request,expectedRevision,g);if(old)return old;
  if(!g.strike||g.strike.turnOwnerId!==actorId||g.strike.nowSeconds!==value.authority.nowSeconds)return reject(value,'Missing Strike turn or clock authority');
  const geometry={...g,strike:{...g.strike,reviewedAuras:value.authority,defensiveWindows:false,outcomeWindows:false}};
  const preview=previewBasicAction(value.snapshot,request,geometry);
  if(preview.route!=='resolver'||!preview.result.allowed)return reject(value,'Reviewed Strike unavailable');
  const result=dispatchCombatAction(value.snapshot,request,expectedRevision,geometry,random);
  if(result.route.route!=='resolver'||result.route.result.status!=='completed'||result.snapshot.pending)return reject(value,'Native Strike not completed');
  const settled=settleReviewedAuraBoundary(result.snapshot.state,g.encounter,tiles({...value,snapshot:result.snapshot},g),value.authority);
  return {status:'completed',value:{snapshot:{...result.snapshot,state:settled.actors},authority:settled.authority}};
 }catch(e){return reject(value,failure(e));}
}

/** Direct-save batch uses a single validated pre-effect clock: all recipients
 * save against the same pre-effect aura graph even if earlier settlement
 * defeats its origin. Commit the post-damage graph only after the batch. */
export function executeReviewedAuraSave(value:ReviewedAuraEncounter,expectedRevision:number,request:ActionRequest,g:GroundGeometry,random:RandomSource):Result{
 try{
  const old=replay(value,request,expectedRevision,g);if(old)return old;
  if(!g.strike||g.strike.turnOwnerId!==request.actorId||g.strike.nowSeconds!==value.authority.nowSeconds)return reject(value,'Missing cast turn or clock authority');
  const geometry={...g.strike,tileMap:tiles(value,g),reviewedAuras:value.authority};
  if(!previewDirectSaveSpell(value.snapshot,request,geometry).allowed)return reject(value,'Reviewed direct save unavailable');
  const result=executeDirectSaveSpell(value.snapshot,request,expectedRevision,geometry,random);
  if(result.status!=='completed'&&result.status!=='disrupted')return reject(value,'Native cast not settled');
  const settled=settleReviewedAuraBoundary(result.snapshot.state,g.encounter,tiles({...value,snapshot:result.snapshot},g),value.authority);
  return {status:'completed',value:{snapshot:{...result.snapshot,state:settled.actors},authority:settled.authority}};
 }catch(e){return reject(value,failure(e));}
}
