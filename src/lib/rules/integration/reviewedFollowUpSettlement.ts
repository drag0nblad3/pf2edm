import type {Combatant} from '../../../types/pf2e';
import type {Json,RuleEvent,StateChange} from '../core/contracts';
import type {SourceOccurrence} from '../core/runtimeOwnership';
import {sourceOccurrenceId} from '../core/runtimeOwnership';
import type {StampedRuntimeSource} from '../core/reviewedRollProjection';
import {equalJson,isJson} from '../core/predicates';
import {bindPostResolutionEvent,selectReviewedFollowUp,type PostResolutionBinding,type FollowUpTrigger} from './postResolutionEvents';
import {planRecipientEffects,replayRecipientEffects,recipientEffectCompositionIssue,type RecipientEffectStep,type RecipientEffectDie} from './recipientEffectComposition';
import type {DieRoller} from '../resolution/checks';

/** Narrow, reviewed automatic rider: ordinary same-turn origin, no extra
 * cost, no independent check, no reaction or inferred damage. Full root
 * review and overlap authorization remain the caller's responsibility.
 * No saved runtime stamp or raw compiler report grants execution authority. */
export interface ReviewedFollowUpDefinition {
 occurrence:SourceOccurrence;
 fingerprint:string;
 acquisitionId:string;
 actionId:string;
 trigger:FollowUpTrigger;
 recipient:'owner'|'event-recipient';
 steps:readonly Extract<RecipientEffectStep,{kind:'heal'|'compiled-effect'}>[];
 /** Exact approved dependent effect document IDs; not arbitrary grant names. */
 effectSourceIds:readonly string[];
 ownership:'disjoint';
}
export interface FollowUpEvidence {
 event:RuleEvent;
 binding:PostResolutionBinding;
 encounterId:string;
 turnOwnerId:string;
}
export interface FollowUpPorts {
 /** Trusted projection from CURRENT authoritative state. */
 inventory(state:readonly Combatant[]):{sources:readonly StampedRuntimeSource[];issues:readonly unknown[]};
 /** Complete root review, immunity, targeting, native overlap, explicit
  * no-cost/no-check/no-reaction authorization. Unknown must return false. */
 authorize(state:readonly Combatant[],review:ReviewedFollowUpDefinition,evidence:FollowUpEvidence,targetId:string):boolean;
}
const json=(x:unknown):Json=>JSON.parse(JSON.stringify(x)) as Json;
const id=(x:unknown):x is string=>typeof x==='string'&&x.trim()===x&&x.length>0;
const hash=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const uniqueIds=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(id)&&new Set(v).size===v.length;
function bind(state:readonly Combatant[],review:ReviewedFollowUpDefinition,evidence:FollowUpEvidence,ports:FollowUpPorts){
 const scope=bindPostResolutionEvent(evidence.event,evidence.binding);
 if(!scope||scope.instance.mode!=='ordinary'||evidence.turnOwnerId!==scope.instance.actorId||!id(evidence.encounterId))throw Error('Unsupported follow-up timing or scope');
 if(!review||review.ownership!=='disjoint'||!id(review.acquisitionId)||!hash(review.fingerprint)||!['owner','event-recipient'].includes(review.recipient)||
    !uniqueIds(review.effectSourceIds)||!Array.isArray(review.steps)||!review.steps.length)throw Error('Incomplete follow-up review');
 const inventory=ports.inventory(state);
 if(inventory.issues.length)throw Error('Unresolved follow-up source inventory');
 const ownerId=scope.instance.actorId;
 const matches=inventory.sources.filter(s=>s.acquisition.ownerId===ownerId&&s.acquisition.instanceId===review.acquisitionId);
 if(matches.length!==1)throw Error('Missing or ambiguous follow-up acquisition');
 const stamped=matches[0],a=stamped.acquisition;
 if(a.activation!=='active'||a.documentId!==review.occurrence.source.id||stamped.revision!==review.occurrence.revision||stamped.fingerprint!==review.fingerprint)throw Error('Inactive or stale follow-up source');
 const occurrenceId=sourceOccurrenceId(review.occurrence,a);
 const key=selectReviewedFollowUp(scope,{sourceId:a.documentId,occurrenceId,ownerId,ownerRole:'origin',actionId:review.actionId,allowedModes:['ordinary'],trigger:review.trigger},new Set());
 if(!key)return;
 const targetId=review.recipient==='owner'?ownerId:scope.recipientId;
 const effectIds:string[]=[];
 for(const s of review.steps as readonly RecipientEffectStep[]){
   if(!s||!['heal','compiled-effect'].includes(s.kind))throw Error('Unsupported follow-up operation');
   if(s.kind==='compiled-effect')effectIds.push(s.definition.source.id);
 }
 if(new Set(effectIds).size!==effectIds.length||effectIds.length!==review.effectSourceIds.length||effectIds.some(x=>!review.effectSourceIds.includes(x)))throw Error('Unreviewed dependent effect');
 if(ports.authorize(state,review,evidence,targetId)!==true)throw Error('Follow-up authorization unavailable');
 const context={transactionId:key,originId:ownerId,targetId,encounterId:evidence.encounterId,turnOwnerId:evidence.turnOwnerId};
 const issue=recipientEffectCompositionIssue(state,context,review.steps);
 if(issue)throw Error(issue);
 return {key,context,occurrenceId};
}
function makeChange(review:ReviewedFollowUpDefinition,evidence:FollowUpEvidence,b:NonNullable<ReturnType<typeof bind>>,dice:readonly RecipientEffectDie[]):StateChange{
 return {id:b.key,type:'reviewed-follow-up.settle',entityId:b.context.targetId,source:review.occurrence.source,data:{
  eventId:evidence.event.id,occurrenceId:b.occurrenceId,revision:review.occurrence.revision,fingerprint:review.fingerprint,
  rootId:evidence.binding.instance.rootId,encounterId:evidence.encounterId,dice:json(dice)
 }};
}
/** Return one native StateChange. Use its ID in the transaction's existing
 * seen-change set; never publish the private preview or a second receipt. */
export function planReviewedFollowUp(state:readonly Combatant[],review:ReviewedFollowUpDefinition,evidence:FollowUpEvidence,ports:FollowUpPorts,priorChanges:readonly StateChange[],roll:DieRoller){
 const bound=bind(state,review,evidence,ports);
 if(!bound||priorChanges.some(c=>c.id===bound.key))return;
 const preview=planRecipientEffects(state,bound.context,review.steps,roll);
 return {change:makeChange(review,evidence,bound,preview.dice),receipts:preview.receipts};
}
/** The owning ActionResolver mutation port rebinds current source and exact
 * event before replay. Its existing applyChanges rejects duplicate IDs.
 * The reviewed definition and evidence are never reconstructed from delta data. */
export function applyReviewedFollowUpChange(state:readonly Combatant[],review:ReviewedFollowUpDefinition,evidence:FollowUpEvidence,ports:FollowUpPorts,change:StateChange):Combatant[]{
 const bound=bind(state,review,evidence,ports);
 if(!bound||!Array.isArray(change.data.dice)||!isJson(change.data.dice))throw Error('Unbound follow-up change');
 const dice=change.data.dice as unknown as readonly RecipientEffectDie[];
 const expected=makeChange(review,evidence,bound,dice);
 if(!equalJson(json(expected),json(change)))throw Error('Follow-up receipt identity mismatch');
 return replayRecipientEffects(state,bound.context,review.steps,dice).state;
}
