import type {Json} from '../core/contracts';
import {equalJson,isJson,isNonemptyString,isRecord} from '../core/predicates';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';
import {lowerReviewedTurnTrigger} from './reviewedEventBinding';
import {bindReviewedNumericValue,bindReviewedFormula,type ReviewedValueScope} from './reviewedPrimitiveValues';
import type {ReviewedRecurringHealing} from './reviewedLifecycleEffects';

export interface RecurringPrimitiveTemplate {
 readonly sourceId:string;
 readonly sourceFingerprint:string;
 readonly steps:Json;
 readonly approval:'reviewed-periodic-healing';
 readonly familyId:string;
}
export interface RecurringPrimitiveReview extends RecurringPrimitiveTemplate {
 readonly originId:string;
 readonly recipientId:string;
 readonly groupId:string;
 readonly subscriptionId:string;
 readonly amount:number;
 readonly suppression:'clear'|'suppressed';
}
/** Adapter only: reviewed fixed or instance-listed healing goes to the
 * existing event matcher and native family settlement. No second event
 * queue, timer, or recurring HP mutation. Source/instance ownership and
 * complete boundary inventory remain the native caller's responsibility. */
export function bindReviewedRecurringPrimitive(candidate:{sourceId:string;sourceFingerprint:string;steps:unknown},review:RecurringPrimitiveReview,values:ReviewedValueScope):{ok:true;grant:ReviewedRecurringHealing}|{ok:false;reason:string}{
 const reject=(reason:string)=>({ok:false as const,reason});
 if(!review||review.approval!=='reviewed-periodic-healing'||!review.sourceFingerprint.match(/^[a-f0-9]{64}$/)||
  candidate.sourceId!==review.sourceId||candidate.sourceFingerprint!==review.sourceFingerprint||
  !isJson(candidate.steps)||!isJson(review.steps)||!equalJson(candidate.steps,review.steps)||
  ![review.sourceId,review.originId,review.recipientId,review.groupId,review.subscriptionId,review.familyId].every(isNonemptyString)||
  !Number.isSafeInteger(review.amount)||review.amount<=0||!['clear','suppressed'].includes(review.suppression))return reject('Missing independent recurring source review');
 const shape=reviewRecurringPrimitiveShape(review.steps);
 if(!shape.ok)return shape;
 const {trigger,value:v,recipient}=shape;
 if(recipient==='origin'&&review.originId!==review.recipientId)return reject('Origin-self healing requires same recipient');
 let amount:number;
 if(v.kind==='formula'){
  // No dice or dynamic formula evaluated in this fixed healing adapter.
  const terms=bindReviewedFormula(v.formula);
  if(!terms||terms.some(t=>t.kind!=='flat'))return reject('Periodic random healing requires a native roll transaction');
  amount=terms.reduce((sum,t)=>sum+(t.kind==='flat'?t.value:0),0);
 }else if(v.kind==='source-instance-listed-value'){
  const context=values.runtime.context;
  if(context.source.id!==review.sourceId||context.actorId!==review.originId||!context.targetIds.includes(review.recipientId)||
   context.facts['application:id']!==review.groupId)return reject('Unbound healing instance value');
  const bound=bindReviewedNumericValue({kind:'binding',name:'source-instance-listed-value'},values);
  if(!bound.ok)return reject(bound.reason);
  amount=bound.value;
 }else return reject('Unsupported periodic healing value');
 if(amount!==review.amount||!Number.isSafeInteger(amount)||amount<=0)return reject('Periodic amount differs from reviewed source');
 // Origin-self healing has the same recipient identity; normalize the
 // trigger to the existing native recurring-healing interface.
 return {ok:true,grant:{binding:{groupId:review.groupId,sourceId:review.sourceId,originId:review.originId,recipientId:review.recipientId,subscriptionId:review.subscriptionId,trigger:{...trigger,subject:'recipient'}},familyId:review.familyId,amount,suppression:review.suppression}};
}

/** Static source review uses the same lowering as instance binding. No actor,
 * group, runtime clock or listed amount is synthesized at source admission. */
export function reviewRecurringPrimitiveShape(steps:Json){
 const reject=(reason:string)=>({ok:false as const,reason});
 const plan=compilePrimitiveSteps(steps);
 if(plan.status!=='compiled-unbound'||plan.operations.length||plan.declarations.length||plan.outcomeMarkers.length||plan.schedules.length!==1)return reject('Unsupported periodic composition');
 const s=plan.schedules[0];
 if(s.operations.length!==1)return reject('Expected one periodic healing operation');
 const o=s.operations[0],d=o.data;
 const trigger=lowerReviewedTurnTrigger({event:s.event,actor:s.actor,occurrence:s.occurrence,optional:s.optional});
 if(!trigger||trigger.boundary!=='start'||trigger.occurrence!=='each-matching'||trigger.optional||o.type!=='vitality.healing'||o.when||
  !['origin','recipient'].includes(d.recipient)||d.recipient!==trigger.subject||
  d.recipient==='origin'&&o.scope!=='action'||
  d.recipient==='recipient'&&o.scope!=='target'||!isRecord(d.value))return reject('Unsupported native healing boundary or recipient');
 const v=d.value;
 if(v.kind==='formula'){
  const terms=bindReviewedFormula(v.formula);
  if(!terms||terms.some(t=>t.kind!=='flat')||terms.reduce((sum,t)=>sum+(t.kind==='flat'?t.value:0),0)<=0)return reject('Unsupported fixed periodic amount');
 }else if(v.kind!=='source-instance-listed-value')return reject('Unsupported periodic healing value');
 return {ok:true as const,trigger,value:v,recipient:d.recipient};
}
