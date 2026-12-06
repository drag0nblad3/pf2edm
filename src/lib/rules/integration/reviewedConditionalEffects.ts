import type {ActionInstance,Predicate,RuleEvent} from '../core/contracts';
import {isNonemptyString,isPredicate} from '../core/predicates';
import {evaluateRuntimePredicate,type RuntimeContext} from '../core/runtimeOwnership';
import {bindPostResolutionEvent} from './postResolutionEvents';

/** Resolve an already reviewed recipient predicate with the native evaluator.
 * This is branch selection only, not a second branch execution engine.
 * A role or creature-trait test must be bound to an authoritative recipient
 * scope; missing facts/trait domains do not become false by default. */
export type RecipientBranchChoice={status:'selected';branch:'then'|'else'}|{status:'unresolved';reason:string};
export function selectRecipientPredicate(predicate:Predicate,recipientId:string,scope:RuntimeContext):RecipientBranchChoice{
 if(!isNonemptyString(recipientId)||!scope.context.targetIds.includes(recipientId)||scope.context.facts['composition:recipient-id']!==recipientId||
   !isPredicate(predicate))return {status:'unresolved',reason:'Unbound recipient or predicate'};
 const result=evaluateRuntimePredicate(predicate,scope);
 return result===undefined?{status:'unresolved',reason:'Incomplete recipient predicate'}:{status:'selected',branch:result?'then':'else'};
}

/** Bind prior applied damage or HP lost using exact native result evidence.
 * Neither base rolled damage nor a nominal damage formula is an HP loss.
 * This intentionally accepts no unverified amount, source lookup, prior
 * transaction, or aggregate across recipients. The owning transaction
 * must independently supply the exact prior event and boundary witness. */
export interface PriorDamageReference {
 readonly eventId:string;
 readonly recipientId:string;
 readonly instance:ActionInstance;
 readonly measure:'damage'|'hp-lost';
}
export type PriorAmountResult={ok:true;value:number}|{ok:false;reason:string};
export function bindPriorDamageAmount(reference:PriorDamageReference,events:readonly RuleEvent[],witness:{beforeHp:number;afterHp:number},transactionId:string):PriorAmountResult{
 const reject=(reason:string):PriorAmountResult=>({ok:false,reason});
 if(!reference||![reference.eventId,reference.recipientId,transactionId].every(isNonemptyString)||
  reference.instance?.rootId!==transactionId||!['damage','hp-lost'].includes(reference.measure))return reject('Invalid prior damage reference');
 const matches=events.filter(e=>e.id===reference.eventId);
 if(matches.length!==1)return reject('Missing or ambiguous prior event');
 const scope=bindPostResolutionEvent(matches[0],{kind:'damage-result',instance:reference.instance,recipientId:reference.recipientId,damageWitness:witness});
 if(!scope||scope.kind!=='damage-result'||scope.transactionId!==transactionId)return reject('Invalid prior damage evidence');
 return {ok:true,value:reference.measure==='damage'?scope.amount:scope.hpLost};
}
