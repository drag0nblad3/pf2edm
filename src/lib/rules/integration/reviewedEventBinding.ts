import type {ActionInstance,Predicate,RuleEvent} from '../core/contracts';
import {isRecord,isNonemptyString,isPredicate} from '../core/predicates';
import {evaluateRuntimePredicate,type RuntimeContext} from '../core/runtimeOwnership';
import {durationActivity,type DurationClockContext} from '../effects/durations';
import {validateEffectGroups,type EffectGroup} from '../effects/effectGroups';
import {bindPostResolutionEvent} from './postResolutionEvents';
import type {DegreeOfSuccess} from '../../../types/pf2e';

type Role='origin'|'recipient';
type TurnTrigger={kind:'turn';boundary:'start'|'end';subject:Role;occurrence:'next'|'each-matching';optional:boolean};
export type ReviewedEventTrigger=TurnTrigger|
 {kind:'save-result';degrees:readonly DegreeOfSuccess[]};
const degrees:readonly DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
const role=(x:unknown):x is Role=>x==='origin'||x==='recipient';
const exact=(x:Record<string,unknown>,keys:string[])=>Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));

/** Narrow review bridge for periodic healing and save-retry timing from
 * PR #324. Nested operations remain separate reviewed definitions: never
 * interpret a raw then list, source-binding hint, or arbitrary event name. */
export function lowerReviewedTurnTrigger(value:unknown):TurnTrigger|undefined{
 if(!isRecord(value)||(value.event!=='turn-start'&&value.event!=='turn-end'))return;
 const boundary=value.event==='turn-start'?'start':'end';
 if(exact(value,['event','owner'])&&role(value.owner))return {kind:'turn',boundary,subject:value.owner,occurrence:'each-matching',optional:false};
 if(exact(value,['event','actor','occurrence','optional'])&&role(value.actor)&&
  (value.occurrence==='next'||value.occurrence==='each-matching')&&typeof value.optional==='boolean')
  return {kind:'turn',boundary,subject:value.actor,occurrence:value.occurrence,optional:value.optional};
}

/** A verified source-owned subscription. The native scheduler supplies
 * the exact event for a next-boundary occurrence; this matcher never invents
 * an event ID, increments a turn counter, or keeps a second scheduling queue. */
export interface ReviewedEventBinding {
 readonly subscriptionId:string;
 readonly groupId:string;
 readonly sourceId:string;
 readonly originId:string;
 readonly recipientId:string;
 readonly trigger:ReviewedEventTrigger;
 readonly predicate?:Predicate;
}
export interface EventBindingAuthority {
 readonly groups:readonly EffectGroup[];
 readonly clock:DurationClockContext;
 readonly eventContext:RuntimeContext;
 readonly consumed:ReadonlySet<string>;
 /** Required for one-shot timing; the root boundary owner has established
  * this is the next eligible boundary, not the current actor's turn end. */
 readonly nextEventId?:string;
 /** For a save, bind exactly the trusted native check event/instance that
  * belongs to this application and recipient. Not just the same action ID. */
 readonly save?:{groupId:string;sourceId:string;eventId:string;instance:ActionInstance};
}
export type EventSelection={status:'match';key:string;optional:boolean}|{status:'no-match';reason:string}|{status:'unresolved';reason:string};
const no=(reason:string):EventSelection=>({status:'no-match',reason});
const unknown=(reason:string):EventSelection=>({status:'unresolved',reason});
/** Side-effect-free selection for the existing dispatcher and transaction.
 * Use the pre-boundary authoritative group inventory; caller decides phase
 * ordering, marks consumption atomically, and owns optional choice/resume.
 * No check, reaction, resource use or mutation happens in this helper. */
export function selectReviewedEvent(binding:ReviewedEventBinding,event:RuleEvent,authority:EventBindingAuthority):EventSelection{
 if(!binding||!event||!authority||![binding.subscriptionId,binding.groupId,binding.sourceId,binding.originId,binding.recipientId,event.id,event.transactionId,event.actorId].every(isNonemptyString))return unknown('invalid identity');
 if(validateEffectGroups(authority.groups))return unknown('invalid group inventory');
 const group=authority.groups.find(g=>g.id===binding.groupId);
 if(!group)return no('application absent');
 if(group.ownerId!==binding.originId||group.sourceId!==binding.sourceId||!group.members.some(m=>m.entityId===binding.recipientId))return unknown('application ownership mismatch');
 const active=durationActivity(group.duration,authority.clock);
 if(active===undefined)return unknown('missing clock authority');
 if(!active)return no('expired application');
 const trigger=binding.trigger;
 let optional=false;
 if(trigger?.kind==='turn'){
  if(!role(trigger.subject)||!['start','end'].includes(trigger.boundary)||!['next','each-matching'].includes(trigger.occurrence)||typeof trigger.optional!=='boolean')return unknown('invalid turn trigger');
  const actor=trigger.subject==='origin'?binding.originId:binding.recipientId;
  if(event.type!=='turn.'+trigger.boundary||event.actorId!==actor)return no('different boundary');
  if(trigger.occurrence==='next'){
   if(!isNonemptyString(authority.nextEventId))return unknown('next boundary not bound');
   if(authority.nextEventId!==event.id)return no('different scheduled occurrence');
  }
  optional=trigger.optional;
 }else if(trigger?.kind==='save-result'){
  if(!Array.isArray(trigger.degrees)||!trigger.degrees.length||trigger.degrees.some(d=>!degrees.includes(d))||new Set(trigger.degrees).size!==trigger.degrees.length)return unknown('invalid outcome filter');
  if(event.type!=='check.degree')return no('not a save result');
  const save=authority.save;
  if(!save||save.groupId!==group.id||save.sourceId!==group.sourceId)return unknown('missing application check binding');
  if(save.eventId!==event.id)return no('different check occurrence');
  const scope=bindPostResolutionEvent(event,{kind:'save-result',instance:save.instance,recipientId:binding.recipientId});
  if(!scope||scope.kind!=='save-result')return unknown('invalid native save evidence');
  if(!trigger.degrees.includes(scope.degree))return no('different degree');
 }else return unknown('unsupported event trigger');
 if(binding.predicate!==undefined){
  if(!isPredicate(binding.predicate))return unknown('invalid predicate');
  // The native caller must project this exact event's facts, not stale action facts.
  const context=authority.eventContext;
  if(context.context.facts['event:id']!==event.id)return unknown('predicate event scope mismatch');
  const pass=evaluateRuntimePredicate(binding.predicate,context);
  if(pass===undefined)return unknown('incomplete event predicate');
  if(!pass)return no('predicate false');
 }
 // The persistent subscription key for one-shot timing is intentionally
 // independent of event identity; repeated subscriptions are per occurrence.
 const key=trigger.kind==='turn'&&trigger.occurrence==='next'
  ?JSON.stringify([group.id,binding.subscriptionId,'once'])
  :JSON.stringify([group.id,binding.subscriptionId,event.transactionId,event.id]);
 if(authority.consumed.has(key))return no('occurrence already consumed');
 return {status:'match',key,optional};
}
