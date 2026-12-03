import type {ActionInstance,RuleEvent} from '../core/contracts';
import type {DegreeOfSuccess} from '../../../types/pf2e';
import {equalJson,isJson} from '../core/predicates';

/** Only trusted native emitters bind these scopes. Root events without an
 * instance are admissible only for a separately known ordinary root action.
 * Never infer check kind or child ownership from a display name. */
export interface PostResolutionBinding {
 instance:ActionInstance;
 recipientId:string;
 kind:'attack-result'|'save-result'|'damage-result';
 /** Damage must be witnessed at its actual settlement boundary, not across
  * a whole activity, or after additional healing or damage. */
 damageWitness?:{beforeHp:number;afterHp:number};
}
export type PostResolutionScope={
 eventId:string;transactionId:string;instance:ActionInstance;recipientId:string;
}&({kind:'attack-result'|'save-result';degree:DegreeOfSuccess}|{kind:'damage-result';amount:number;hpLost:number});
const id=(v:unknown):v is string=>typeof v==='string'&&v.trim()===v&&v.length>0;
const amount=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const degrees:readonly DegreeOfSuccess[]=['criticalSuccess','success','failure','criticalFailure'];
const degree=(v:unknown):v is DegreeOfSuccess=>degrees.includes(v as DegreeOfSuccess);
export function bindPostResolutionEvent(event:RuleEvent,binding:PostResolutionBinding):PostResolutionScope|undefined{
 const i=binding?.instance;
 if(!event||!i||![event.id,i.id,i.rootId,i.actionId,i.actorId,binding.recipientId].every(id)||
   !['ordinary','subordinate','reaction'].includes(i.mode)||
   i.mode==='ordinary'&&(i.id!==i.rootId||i.parentId!==undefined)||
   i.mode!=='ordinary'&&(!id(i.parentId)||i.id===i.parentId||i.id===i.rootId)||
   event.transactionId!==i.rootId||event.actorId!==i.actorId||event.actionId!==i.actionId||
   (event.instance?(!isJson(event.instance)||!isJson(i)||!equalJson(event.instance,i)):i.mode!=='ordinary')||
   !Array.isArray(event.targetIds)||event.targetIds.length!==1||event.targetIds[0]!==binding.recipientId||!event.data)return;
 const base={eventId:event.id,transactionId:i.rootId,instance:structuredClone(i),recipientId:binding.recipientId};
 if(binding.kind==='attack-result'&&event.type==='check.after'&&event.data.kind==='attack'&&degree(event.data.degree))
   return {...base,kind:binding.kind,degree:event.data.degree};
 if(binding.kind==='save-result'&&event.type==='check.degree'&&event.data.subjectId===binding.recipientId&&degree(event.data.degree))
   return {...base,kind:binding.kind,degree:event.data.degree};
 if(binding.kind==='damage-result'&&event.type==='damage.after'){
   const w=binding.damageWitness;
   if(!w||!amount(w.beforeHp)||!amount(w.afterHp)||w.afterHp>w.beforeHp||!amount(event.data.amount)||!amount(event.data.hpLost))return;
   const hpLost=w.beforeHp-w.afterHp;
   if(hpLost!==event.data.hpLost||hpLost>event.data.amount)return;
   return {...base,kind:binding.kind,amount:event.data.amount,hpLost};
 }
}
/** Reviewed occurrence selection, not a reaction offer or effect executor.
 * Source ownership/activation must already be independently established by
 * the acquisition adapter. The enclosing transaction consumes the returned
 * key exactly once; it owns ordering, legal reaction windows and mutation. */
export type FollowUpTrigger=
 | {kind:'attack-result'|'save-result';degrees:readonly DegreeOfSuccess[]}
 | {kind:'damage-result';minimum:number;measure:'damage'|'hp-lost'};
export interface ReviewedFollowUp {
 sourceId:string;
 occurrenceId:string;
 ownerId:string;
 ownerRole:'origin'|'recipient';
 actionId:string;
 allowedModes:readonly ActionInstance['mode'][];
 trigger:FollowUpTrigger;
}
export function selectReviewedFollowUp(scope:PostResolutionScope,rule:ReviewedFollowUp,consumed:ReadonlySet<string>):string|undefined{
 if(!scope||!rule||![rule.sourceId,rule.occurrenceId,rule.ownerId,rule.actionId].every(id)||
   rule.actionId!==scope.instance.actionId||!Array.isArray(rule.allowedModes)||!rule.allowedModes.length||
   new Set(rule.allowedModes).size!==rule.allowedModes.length||rule.allowedModes.some(m=>!['ordinary','subordinate','reaction'].includes(m))||!rule.allowedModes.includes(scope.instance.mode)||
   !['origin','recipient'].includes(rule.ownerRole)||rule.ownerId!==(rule.ownerRole==='origin'?scope.instance.actorId:scope.recipientId)||rule.trigger?.kind!==scope.kind)return;
 const trigger=rule.trigger;
 if(trigger.kind==='damage-result'){
   if(scope.kind!=='damage-result'||!amount(trigger.minimum)||trigger.minimum===0||!['damage','hp-lost'].includes(trigger.measure)||(trigger.measure==='damage'?scope.amount:scope.hpLost)<trigger.minimum)return;
 }else{
   if(scope.kind==='damage-result'||!Array.isArray(trigger.degrees)||!trigger.degrees.length||trigger.degrees.some(d=>!degree(d))||new Set(trigger.degrees).size!==trigger.degrees.length||!trigger.degrees.includes(scope.degree))return;
 }
 const key=JSON.stringify([scope.transactionId,scope.eventId,rule.ownerId,rule.sourceId,rule.occurrenceId]);
 return consumed.has(key)?undefined:key;
}
