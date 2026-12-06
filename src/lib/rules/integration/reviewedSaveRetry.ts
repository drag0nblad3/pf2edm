import type {ActionInstance,RuleEvent} from '../core/contracts';
import type {TransactionReceipt} from '../core/transactions';
import {isNonemptyString} from '../core/predicates';
import {bindPostResolutionEvent} from './postResolutionEvents';
import {bindReviewedSaveRequest,type SaveStatistic,type ReviewedValueScope} from './reviewedPrimitiveValues';

/** The original application identity, effect source and save statistic are
 * independently reviewed, not recovered from a display name or current DC.
 * This bounded adapter uses the native atomic spell save-outcome change as
 * DC evidence. Other check families need their own typed evidence adapter. */
export interface OriginalSpellSaveAuthority {
 readonly applicationId:string;
 readonly sourceId:string;
 readonly instance:ActionInstance;
 readonly recipientId:string;
 readonly statistic:SaveStatistic;
 readonly eventId:string;
 readonly changeId:string;
}
export type OriginalSaveBinding={ok:true;applicationId:string;sourceId:string;recipientId:string;originId:string;statistic:SaveStatistic;dc:number}|{ok:false;reason:string};
const id=isNonemptyString;
export function bindOriginalSpellSave(receipt:TransactionReceipt,authority:OriginalSpellSaveAuthority):OriginalSaveBinding{
 const reject=(reason:string):OriginalSaveBinding=>({ok:false,reason});
 if(!receipt||receipt.status!=='completed'||!authority||
  ![authority.applicationId,authority.sourceId,authority.recipientId,authority.eventId,authority.changeId].every(id)||
  !['fortitude','reflex','will'].includes(authority.statistic)||authority.instance?.rootId!==receipt.request.id||
  authority.instance.actorId!==receipt.request.actorId||authority.instance.actionId!==receipt.request.actionId||
  !receipt.request.targetIds.includes(authority.recipientId))return reject('Unbound original save');
 const events=receipt.events.filter(e=>e.id===authority.eventId);
 const changes=receipt.changes.filter(c=>c.id===authority.changeId);
 if(events.length!==1||changes.length!==1)return reject('Missing or duplicate original save evidence');
 const scope=bindPostResolutionEvent(events[0],{instance:authority.instance,recipientId:authority.recipientId,kind:'save-result'});
 const change=changes[0];
 if(!scope||scope.kind!=='save-result'||change.type!=='spell.save-outcome'||change.entityId!==authority.recipientId||change.source.id!==authority.sourceId||
  change.data.degree!==scope.degree||typeof change.data.dc!=='number'||!Number.isSafeInteger(change.data.dc))return reject('Original save receipt mismatch');
 return {ok:true,applicationId:authority.applicationId,sourceId:authority.sourceId,recipientId:authority.recipientId,originId:authority.instance.actorId,statistic:authority.statistic,dc:change.data.dc};
}
/** Bind a new native roll scope for a retry. Its DC comes from the original
 * save; its target statistic/modifiers come from the current roll owner.
 * No die, resource cost, action, damage or effect removal is performed here. */
export function bindReviewedSaveRetry(original:OriginalSaveBinding,application:{id:string;sourceId:string;originId:string;recipientId:string},scope:ReviewedValueScope){
 if(!original.ok||original.applicationId!==application.id||original.sourceId!==application.sourceId||original.originId!==application.originId||
  original.recipientId!==application.recipientId||scope.runtime.context.roll?.opposingId!==application.originId)
  return {ok:false as const,reason:'Retry differs from original application'};
 return bindReviewedSaveRequest({statistic:original.statistic,dc:{kind:'literal',value:original.dc},basic:false,actor:'recipient'},scope,application.recipientId);
}
