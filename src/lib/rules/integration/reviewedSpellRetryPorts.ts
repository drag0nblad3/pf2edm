import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,EventResolution,Json,ReactionDecision,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import type {ResolverPorts} from '../core/actionResolver';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {dieRollerFromRandom} from '../resolution/checks';
import {planReviewedSpellRetry,settleReviewedSpellRetry,replayReviewedSpellRetry,type ReviewedSpellRetry,type RetryAuthority,type SpellRetryReceipt} from './reviewedSpellRetryComposition';

type Ports=Pick<ResolverPorts<Combatant[]>,'resolvePhased'|'resumeResolution'|'mutate'>;
const type='reviewed.spell-retry';
export const reviewedSpellRetryChangeId=(request:ActionRequest,boundary:RuleEvent,review:ReviewedSpellRetry)=>JSON.stringify([request.id,boundary.id,review.decision.binding.groupId,review.decision.binding.subscriptionId,type]);
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Nonserializable retry evidence');return v;};

/** One bounded root boundary adapter for the native ActionResolver. This
 * is a phased port, not a second resolver or a player-callable retry action.
 * The scheduler must authenticate the boundary and supply the complete
 * pre-boundary authority; the enclosing resolver alone commits it.
 * Multiple subscriptions require the shared dispatcher to order them. */
export function reviewedSpellRetryPorts(request:ActionRequest,boundary:RuleEvent,review:ReviewedSpellRetry,source:RuleSource,authority:(state:readonly Combatant[])=>RetryAuthority):Required<Ports>{
 const b=review.decision.binding;
 const changeId=reviewedSpellRetryChangeId(request,boundary,review);
 const getAuthority=(state:readonly Combatant[])=>{
  const a=authority(state);
  const original=a.originalReceipt.changes.filter(c=>c.id===review.original.changeId);
  if(original.length!==1||source.id!==b.sourceId||!equalJson(json(source),json(original[0].source)))throw Error('Retry source differs from original evidence');
  return a;
 };
 const checkAction=(action:Parameters<Required<Ports>['resolvePhased']>[1])=>{
  const instance=action.context.instance;
  if(!instance||instance.rootId!==request.id||instance.id!==request.id||instance.mode!=='ordinary'||
   action.context.actorId!==request.actorId||action.definition.id!==request.actionId||action.costs.length)
    throw Error('Invalid native retry boundary action');
 };
 const output=(state:readonly Combatant[],continuation:Json,decision:ReactionDecision,result:ReturnType<typeof settleReviewedSpellRetry>):StateChange=>{
  if(!state.some(a=>a.id===b.recipientId))throw Error('Missing retry recipient');
  return {id:changeId,type,entityId:b.recipientId,source,data:{continuation,decision:json(decision),receipt:json(result.receipt)}};
 };
 return {
  resolvePhased(state,action):EventResolution{
   checkAction(action);
   const plan=planReviewedSpellRetry(state,review,request,boundary,getAuthority(state));
   return plan.status==='pending'?{...plan.window,events:[boundary]}:{status:'continue',changes:[],events:[boundary],trace:[]};
  },
  resumeResolution(state,action,continuation,decision,random):EventResolution{
   checkAction(action);
   const result=settleReviewedSpellRetry(state,review,request,boundary,getAuthority(state),continuation,decision,dieRollerFromRandom(random));
   return {status:'continue',changes:[output(state,continuation,decision,result)],events:result.events,trace:[]};
  },
  mutate(state,change){
   if(change.id!==changeId||change.type!==type||change.entityId!==b.recipientId||!equalJson(json(change.source),json(source))||
    !isRecord(change.data)||Object.keys(change.data).length!==3||!isRecord(change.data.decision)||!isRecord(change.data.receipt)||!isJson(change.data.continuation))
     throw Error('Invalid retry mutation identity');
   const decision=change.data.decision as unknown as ReactionDecision;
   const receipt=change.data.receipt as unknown as SpellRetryReceipt;
   const result=replayReviewedSpellRetry(state,review,request,boundary,getAuthority(state),change.data.continuation,decision,receipt);
   // Recompute the entire native change, including the exact result. The
   // resolver already authenticated the pending choice and root transaction.
   if(!equalJson(json(change),json(output(state,change.data.continuation,decision,result))))throw Error('Retry mutation differs from native evidence');
   return result.state;
  }
 };
}
