import type {ActionRequest,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {commitResolution,findReceipt,validateRevision,type RuleSnapshot} from '../core/transactions';
import {dieRollerFromRandom} from '../resolution/checks';
import {reserveSimpleHazardTrigger,restoreSimpleHazardState} from './hazardState';
import {resolveHazardSaveEffect,type HazardArea} from './hazardSaveEffects';
import type {HazardSettlementState} from './hazardSettlement';
import type {HazardBoard} from './hazardBoardGeometry';
import {bindPublishedAreaHazard,publishedAreaEntry,publishedAreaRecipients,type AreaHazardPlacement} from './publishedAreaHazard';

/** Same one-use state as other simple hazards. The board owner must publish
 * this reservation together with the triggering step and lock further
 * movement until the matching settlement is committed. */
export function reservePublishedAreaEntry(snapshot:RuleSnapshot<HazardSettlementState>,placement:AreaHazardPlacement,board:HazardBoard,expectedRevision:number,
 entry:{actorId:string;from:{x:number;y:number;zFt:number};transactionId:string;stepAuthorized:true}){
 if(snapshot.pending||snapshot.revision!==expectedRevision||entry.stepAuthorized!==true||snapshot.receipts.some(r=>r.request.id===entry.transactionId))return;
 const bound=publishedAreaEntry(board,snapshot.state.combatants,placement,entry.actorId,entry.from);
 const state=restoreSimpleHazardState(placement,snapshot.state.hazard),area=publishedAreaRecipients(board,snapshot.state.combatants,placement);
 if(!bound||!state||!area||!area.recipients.some(r=>r.actorId===entry.actorId))return;
 const reserved=reserveSimpleHazardTrigger(placement,state,entry.actorId,entry.transactionId,true);
 if(!reserved)return;
 validateRevision(snapshot.revision);
 return {...snapshot,revision:snapshot.revision+1,state:{...snapshot.state,hazard:reserved}};
}
/** Resolve only a previously reserved source-backed entry. One shared
 * damage roll per type, independent saves, native damage/condition grants.
 * Receipt uses board actor IDs, not campaign roster aliases. */
export function settlePublishedAreaEntry(snapshot:RuleSnapshot<HazardSettlementState>,placement:AreaHazardPlacement,board:HazardBoard,expectedRevision:number,random:RandomSource,chooseReaction?:HazardArea['chooseReaction']){
 const bound=bindPublishedAreaHazard(placement,board),state=restoreSimpleHazardState(placement,snapshot.state.hazard);
 if(!bound||!state||state.phase!=='spent'&&state.phase!=='trigger-pending')return;
 const choices={sourceId:placement.sourceId,triggerCell:placement.triggerCell,effectCell:placement.effectCell,boardId:board.encounter.id};
 if(state.phase==='spent'){
  const receipt=snapshot.receipts.find(r=>r.request.id===state.transactionId);
  if(!receipt||receipt.status!=='completed'||receipt.request.targetIds[0]!==state.targetId)return;
  const request:ActionRequest={id:state.transactionId,actorId:placement.placementId,actionId:bound.triggerId,targetIds:receipt.request.targetIds,choices};
  const prior=findReceipt(snapshot,request);
  return prior?{snapshot,receipt:prior}:undefined;
 }
 if(snapshot.pending||snapshot.revision!==expectedRevision||snapshot.receipts.some(r=>r.request.id===state.transactionId))return;
 const actors=snapshot.state.combatants,area=publishedAreaRecipients(board,actors,placement);
 if(!area||!area.recipients.some(r=>r.actorId===state.targetId))return;
 const request:ActionRequest={id:state.transactionId,actorId:placement.placementId,actionId:bound.triggerId,targetIds:[state.targetId,...area.recipients.filter(r=>r.actorId!==state.targetId).map(r=>r.actorId)],choices};
 const draws:number[]=[];
 // The pending transition records a critical Thievery disable failure.
 // Pass only that actor into the shared immediate hazard defense owner.
 const result=resolveHazardSaveEffect(bound.profile,actors,chooseReaction?{...area,chooseReaction}:area,request.id,dieRollerFromRandom({next:()=>{const n=random.next();draws.push(n);return n;}}),state.failedThieveryDisable===true?state.targetId:undefined);
 if(!result)return;
 const base={transactionId:request.id,actorId:request.actorId,actionId:request.actionId};
 const source:RuleSource={id:bound.triggerId,kind:'hazard',name:'Published area hazard',origin:placement.sourceId};
 const events:RuleEvent[]=[],changes:StateChange[]=[];
 for(const row of result.outcomes){
  const scope={...base,targetIds:[row.actorId]};
  events.push({...scope,id:request.id+':check:'+row.actorId,type:'check.degree',data:{degree:row.degree,dc:bound.profile.dc,statistic:bound.profile.save}});
  if(row.degree!=='immune')events.push({...scope,id:request.id+':damage:'+row.actorId,type:'damage.after',data:{amount:row.amount,hpLost:row.hpLost,damageTypes:[bound.profile.damageType,...(bound.profile.extraPackets??[]).map(p=>p.type)]}});
  changes.push({id:request.id+':settlement:'+row.actorId,type:'hazard.area-save.settlement',entityId:row.actorId,source,data:{degree:row.degree,amount:row.amount,hpLost:row.hpLost,rolled:result.base}});
 }
 events.push({...base,id:request.id+':spent',targetIds:request.targetIds,type:'action.completed',data:{placementId:placement.placementId,sourceId:placement.sourceId}});
 return commitResolution(snapshot,{hazard:{placementId:state.placementId,sourceId:state.sourceId,targetId:state.targetId,transactionId:state.transactionId,phase:'spent'},combatants:result.state},request,{events,changes,trace:[]},'completed',[],draws);
}
