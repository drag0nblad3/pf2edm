import type {ActionInstance,Json,Predicate,RuleEvent} from '../core/contracts';
import {equalJson,isJson,isRecord,isNonemptyString,isPredicate} from '../core/predicates';
import {evaluateRuntimePredicate,type RuntimeContext} from '../core/runtimeOwnership';
import {bindPostResolutionEvent} from './postResolutionEvents';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';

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

/** The native snapshot owner supplies explicit recipient-relative boolean
 * facts. Living is not inferred by the absence of the undead trait, and
 * willingness is a selected decision, not a faction or disposition guess.
 * No arbitrary user-provided fact paths or executable predicate DSL. */
const recipientFacts={living:'composition:recipient-living',undead:'composition:recipient-undead',construct:'composition:recipient-construct','undead-trait':'composition:recipient-undead-trait',breathes:'composition:recipient-breathes'} as const;
const willingFact='composition:recipient-willing',selfFact='composition:recipient-self';
const exact=(v:unknown,required:readonly string[],optional:readonly string[]=[]):v is Record<string,unknown>=>isRecord(v)&&required.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>required.includes(k)||optional.includes(k));
export function lowerReviewedRecipientPredicate(raw:unknown):Predicate|undefined{
 let unless=false;
 if(exact(raw,['not'])){unless=true;raw=raw.not;}
 // Recipient identity ("if the target is yourself") is an explicit boolean fact.
 if(exact(raw,['recipient'])&&exact(raw.recipient,['self'])&&raw.recipient.self===true)return unless?{not:{fact:selfFact,equals:true}}:{fact:selfFact,equals:true};
 if(!exact(raw,['recipient'],['negated'])||!exact(raw.recipient,['trait'],['willing'])||
  typeof raw.recipient.trait!=='string'||!Object.hasOwn(recipientFacts,raw.recipient.trait)||
  raw.recipient.willing!==undefined&&raw.recipient.willing!==true||raw.negated!==undefined&&raw.negated!==true||
  raw.negated===true&&raw.recipient.willing===true)return;
 const fact=recipientFacts[raw.recipient.trait as keyof typeof recipientFacts];
 let predicate:Predicate={fact,equals:true};
 if(raw.recipient.willing===true)predicate={all:[predicate,{fact:willingFact,equals:true}]};
 if(raw.negated===true)predicate={not:predicate};
 return unless?{not:predicate}:predicate;
}
/** Existing predicate facts are tri-state; the recipient trait/willingness
 * lowering additionally requires explicitly typed boolean values. */
export function reviewedRecipientFactsComplete(predicate:Predicate,scope:RuntimeContext):boolean{
 if('not'in predicate)return reviewedRecipientFactsComplete(predicate.not,scope);
 if('all'in predicate)return predicate.all.every(p=>reviewedRecipientFactsComplete(p,scope));
 return 'fact'in predicate&&Object.hasOwn(scope.context.facts,predicate.fact)&&typeof scope.context.facts[predicate.fact]==='boolean';
}
export interface ReviewedRecipientBranch {
 readonly sourceId:string;
 readonly sourceFingerprint:string;
 readonly steps:Json;
 readonly predicate:Predicate;
 readonly approval:'reviewed-recipient-branch';
}
/** Bind one independently reviewed conditional component to the existing
 * recipient predicate selector. Both branch bodies must compile before
 * choosing either. This is a read-only handoff, not an executor or a
 * production approval. The root action owns all payment and resolution. */
export function selectReviewedPrimitiveBranch(candidate:{sourceId:string;sourceFingerprint:string;steps:unknown},review:ReviewedRecipientBranch,recipientId:string,scope:RuntimeContext):
 {ok:true;branch:'then'|'else';steps:Json;plan:ReturnType<typeof compilePrimitiveSteps>}|{ok:false;reason:string}{
 const reject=(reason:string)=>({ok:false as const,reason});
 if(!review||review.approval!=='reviewed-recipient-branch'||!isNonemptyString(review.sourceId)||! /^[a-f0-9]{64}$/.test(review.sourceFingerprint)||
  candidate.sourceId!==review.sourceId||scope.context.source.id!==review.sourceId||candidate.sourceFingerprint!==review.sourceFingerprint||
  !isJson(candidate.steps)||!isJson(review.steps)||!equalJson(candidate.steps,review.steps)||!Array.isArray(review.steps)||review.steps.length!==1)return reject('Missing independent branch source review');
 const step=review.steps[0];
 if(!exact(step,['primitive','input'])||step.primitive!=='composition.branch'||!exact(step.input,['when','then'],['otherwise'])||
  !Array.isArray(step.input.then)||!step.input.then.length||step.input.otherwise!==undefined&&!Array.isArray(step.input.otherwise))return reject('Unsupported conditional branch shape');
 const predicate=lowerReviewedRecipientPredicate(step.input.when);
 if(!predicate||!isPredicate(review.predicate)||!isJson(predicate)||!isJson(review.predicate)||!equalJson(predicate,review.predicate))return reject('Unreviewed recipient predicate');
 // Native evaluator distinguishes missing facts. Also require the facts to
 // have the declared boolean type so malformed values cannot be mistaken
 // for known false, especially under negation.
 if(!reviewedRecipientFactsComplete(predicate,scope))return reject('Incomplete recipient facts');
 const then=step.input.then,otherwise=step.input.otherwise??[];
 if(!isJson(then)||!isJson(otherwise))return reject('Invalid branch body');
 const plans=[compilePrimitiveSteps(then),compilePrimitiveSteps(otherwise)];
 // Empty alternative is an explicitly omitted/empty branch; compile
 // returns a no-op plan for it, without creating an effect or rolling.
 if(plans.some((p,index)=>(index===0||Array.isArray(otherwise)&&otherwise.length>0)&&p.status!=='compiled-unbound'||p.schedules.length||p.declarations.length))return reject('Unsupported branch operations');
 const selection=selectRecipientPredicate(predicate,recipientId,scope);
 if(selection.status!=='selected')return reject(selection.reason);
 const index=selection.branch==='then'?0:1;
 return {ok:true,branch:selection.branch,steps:index===0?then:otherwise,plan:plans[index]};
}
