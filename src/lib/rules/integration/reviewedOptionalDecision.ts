import type {ActionRequest,EventResolution,Json,ReactionDecision,RuleEvent} from '../core/contracts';
import {equalJson,isJson,isNonemptyString} from '../core/predicates';
import {selectReviewedEvent,type EventBindingAuthority,type ReviewedEventBinding} from './reviewedEventBinding';

/** Optional lifecycle actions are choices inside the existing root resolver,
 * not independently payable actions or reactions. The reviewed operation
 * ID identifies the offered branch; never route it to the reaction executor.
 * The UI/checkpoint owner must explicitly admit this continuation family. */
export interface ReviewedOptionalDecision {
 readonly binding:ReviewedEventBinding;
 readonly operationId:string;
 readonly decisionActorId:string;
}
type Pending=Extract<EventResolution,{status:'pending'}>;
type DecisionPlan={status:'no-match'}|{status:'pending';window:Pending;consumptionKey:string};
const id=isNonemptyString;

/** The event is an independently bound native event of this root request.
 * Construct the offer deterministically from current authoritative state.
 * No effect or die is resolved until the root's resume port accepts it. */
export function planReviewedOptionalDecision(review:ReviewedOptionalDecision,request:ActionRequest,event:RuleEvent,authority:EventBindingAuthority):DecisionPlan{
 if(!review||!request||!event||![request.id,review.operationId,review.decisionActorId].every(id)||event.transactionId!==request.id||
  event.actionId!==request.actionId||event.actorId!==request.actorId||
  review.decisionActorId!==review.binding.recipientId)throw Error('Invalid optional decision binding');
 const trigger=review.binding.trigger;
 if(trigger.kind!=='turn'||trigger.optional!==true)throw Error('Only reviewed optional turn events supported');
 const selection=selectReviewedEvent(review.binding,event,authority);
 if(selection.status==='unresolved')throw Error(selection.reason);
 if(selection.status==='no-match')return {status:'no-match'};
 if(!selection.optional)throw Error('Expected optional event');
 const windowId=JSON.stringify([request.id,event.id,selection.key,'optional-effect',review.operationId]);
 const choiceId=JSON.stringify([windowId,'accept']);
 const continuation:Json={kind:'reviewed-optional-effect-v1',transactionId:request.id,eventId:event.id,
  groupId:review.binding.groupId,sourceId:review.binding.sourceId,subscriptionId:review.binding.subscriptionId,
  originId:review.binding.originId,recipientId:review.binding.recipientId,operationId:review.operationId,
  decisionActorId:review.decisionActorId,consumptionKey:selection.key};
 return {status:'pending',consumptionKey:selection.key,window:{status:'pending',windowId,continuation,
  choices:[{id:choiceId,reactorId:review.decisionActorId,eventId:event.id,actionId:review.operationId}]}};
}
/** Reconstruct the exact offer from independent authority on the private
 * working state. Neither serialized continuation nor client choice defines
 * the operation, recipient, or source. Decline consumes the occurrence too;
 * the root must record that in the same transaction as any accepted effect. */
export function resolveReviewedOptionalDecision(review:ReviewedOptionalDecision,request:ActionRequest,event:RuleEvent,authority:EventBindingAuthority,continuation:Json,decision:ReactionDecision):{accepted:boolean;consumptionKey:string}{
 const plan=planReviewedOptionalDecision(review,request,event,authority);
 if(plan.status!=='pending'||!isJson(continuation)||!equalJson(continuation,plan.window.continuation)||
  !id(decision?.id)||decision.transactionId!==request.id||decision.windowId!==plan.window.windowId||
  decision.choiceId!==null&&decision.choiceId!==plan.window.choices[0].id)throw Error('Invalid or stale optional effect decision');
 return {accepted:decision.choiceId!==null,consumptionKey:plan.consumptionKey};
}
