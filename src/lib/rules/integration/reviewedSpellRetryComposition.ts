import type {Combatant,DegreeOfSuccess,SpellEntry} from '../../../types/pf2e';
import type {ActionRequest,Json,ReactionDecision,RuleEvent,ActionInstance} from '../core/contracts';
import type {TransactionReceipt} from '../core/transactions';
import {equalJson,isJson,isNonemptyString} from '../core/predicates';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {validateCompiledActionState} from './liveCompiledEffects';
import {resolveSpellSave,validateSpellSaveModifiers,type ScopedSpellCheckAdjustments} from './spellChecks';
import {settleReviewedCompiledExpiry} from './reviewedLifecycleEffects';
import {planReviewedOptionalDecision,resolveReviewedOptionalDecision,type ReviewedOptionalDecision} from './reviewedOptionalDecision';
import {bindOriginalSpellSave,bindReviewedSaveRetry,type OriginalSpellSaveAuthority} from './reviewedSaveRetry';
import type {ReviewedValueScope} from './reviewedPrimitiveValues';
import type {EventBindingAuthority,ReviewedEventBinding} from './reviewedEventBinding';

/** Bounded retry composition: an optional normal spell save, retaining the
 * original DC, then exact application removal on a reviewed degree.
 * No action/reaction cost, damage, reroll or general lifecycle dispatcher.
 * The caller binds the original cast profile and current roll authority
 * independently, and establishes that no additional roll/consumption
 * window (fortune, reactions, etc.) is required for this slice. */
export interface ReviewedSpellRetry {
 readonly decision:ReviewedOptionalDecision;
 readonly expirySubscriptionId:string;
 readonly expiryDegrees:readonly DegreeOfSuccess[];
 readonly original:OriginalSpellSaveAuthority;
 readonly spell:Pick<SpellEntry,'id'|'rank'|'isCantrip'|'isFocus'|'traits'|'saveModifiers'|'saveType'>;
 readonly originalCasterLevel:number;
}
export interface RetryAuthority {
 readonly originalReceipt:TransactionReceipt;
 readonly event:Omit<EventBindingAuthority,'groups'>;
 readonly rollScope:ReviewedValueScope;
 readonly normalRollAuthorized:boolean;
 readonly adjustments?:Pick<ScopedSpellCheckAdjustments,'modifierAdjustments'|'degreeAdjustments'>;
}
const degrees:readonly DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
function prepare(state:readonly Combatant[],review:ReviewedSpellRetry,request:ActionRequest,boundary:RuleEvent,authority:RetryAuthority){
 const b=review.decision.binding;
 const ids=new Set(state.map(a=>a.id));
 const recipient=state.find(a=>a.id===b.recipientId),origin=state.find(a=>a.id===b.originId);
 if(ids.size!==state.length||!recipient||!origin||recipient.defeated||
  recipient.masterCombatantId||recipient.companionKind||origin.masterCombatantId||origin.companionKind||
  state.some(a=>a.compiledEffects?.groups.some(g=>g.auraParent)))throw Error('Unsupported retry participants or effect inventory');
 if(!recipient.compiledEffects)return {status:'no-match' as const};
 const issue=validateCompiledActionState(recipient.compiledEffects,recipient.id,ids);
 if(issue)throw Error(issue);
 const groups=recipient.compiledEffects.groups;
 const offer=planReviewedOptionalDecision(review.decision,request,boundary,{...authority.event,groups});
 if(offer.status==='no-match')return {status:'no-match' as const};
 if(!authority.normalRollAuthorized||!isNonemptyString(review.expirySubscriptionId)||review.expirySubscriptionId===b.subscriptionId||
  !Array.isArray(review.expiryDegrees)||!review.expiryDegrees.length||new Set(review.expiryDegrees).size!==review.expiryDegrees.length||
  review.expiryDegrees.some(d=>!degrees.includes(d)))throw Error('Unsupported retry roll or outcome policy');
 const original=bindOriginalSpellSave(authority.originalReceipt,review.original);
 const bound=bindReviewedSaveRetry(original,{id:b.groupId,sourceId:b.sourceId,originId:b.originId,recipientId:b.recipientId},authority.rollScope);
 const runtime=authority.rollScope.runtime.context;
 if(!bound.ok||runtime.actorId!==request.actorId||runtime.actionId!==request.actionId||runtime.source.id!==b.sourceId||
  review.spell.id!==b.sourceId||review.spell.saveType!==bound.statistic||!Array.isArray(review.spell.traits)||
  !Number.isSafeInteger(review.originalCasterLevel)||review.originalCasterLevel<1||review.originalCasterLevel>30||
  !Number.isSafeInteger(review.spell.rank)||review.spell.rank<0||review.spell.rank>10||
  !Number.isSafeInteger(recipient.saves?.[bound.statistic])||validateSpellSaveModifiers(review.spell))
  throw Error('Invalid original cast or current retry scope');
 return {status:'ready' as const,offer,bound,recipient,origin,groups};
}
export function planReviewedSpellRetry(state:readonly Combatant[],review:ReviewedSpellRetry,request:ActionRequest,boundary:RuleEvent,authority:RetryAuthority){
 const prepared=prepare(state,review,request,boundary,authority);
 return prepared.status==='no-match'?prepared:prepared.offer;
}
export interface SpellRetryReceipt {
 readonly consumptionKey:string;
 readonly accepted:boolean;
 readonly natural:number|null;
 readonly degree:DegreeOfSuccess|null;
 readonly dc:number;
 readonly statistic:'fortitude'|'reflex'|'will';
 readonly removedOccurrenceIds:readonly string[];
}
function settle(state:readonly Combatant[],review:ReviewedSpellRetry,request:ActionRequest,boundary:RuleEvent,authority:RetryAuthority,continuation:Json,decision:ReactionDecision,roll:DieRoller){
 const prepared=prepare(state,review,request,boundary,authority);
 if(prepared.status!=='ready')throw Error('Retry no longer eligible');
 const choice=resolveReviewedOptionalDecision(review.decision,request,boundary,{...authority.event,groups:prepared.groups},continuation,decision);
 const base={consumptionKey:choice.consumptionKey,accepted:choice.accepted,dc:prepared.bound.dc,statistic:prepared.bound.statistic};
 if(!choice.accepted)return {state:[...state],events:[] as RuleEvent[],receipt:{...base,natural:null,degree:null,removedOccurrenceIds:[]} as SpellRetryReceipt};
 const natural=checkedDie(roll,20);
 const check=resolveSpellSave({id:prepared.origin.id,level:review.originalCasterLevel},prepared.recipient,review.spell,prepared.bound.statistic,natural,prepared.bound.dc,[],{...authority.adjustments,effectClock:authority.event.clock});
 if(check.issues?.length||!Number.isSafeInteger(check.rollTotal))throw Error('Unresolved native retry check');
 const b=review.decision.binding;
 const instance:ActionInstance={id:request.id,rootId:request.id,actorId:request.actorId,actionId:request.actionId,mode:'ordinary'};
 const resultEvent:RuleEvent={id:JSON.stringify([request.id,boundary.id,choice.consumptionKey,'save']),type:'check.degree',transactionId:request.id,actorId:request.actorId,actionId:request.actionId,instance,targetIds:[b.recipientId],parentEventId:boundary.id,data:{subjectId:b.recipientId,degree:check.degree,natural,dc:prepared.bound.dc,statistic:prepared.bound.statistic,total:check.rollTotal}};
 const expiry:ReviewedEventBinding={...b,subscriptionId:review.expirySubscriptionId,trigger:{kind:'save-result',degrees:review.expiryDegrees}};
 // The turn predicate was evaluated on the boundary; it is not a
 // predicate over this new check event.
 delete (expiry as {predicate?:unknown}).predicate;
 const removed=settleReviewedCompiledExpiry(state,expiry,resultEvent,{...authority.event,save:{groupId:b.groupId,sourceId:b.sourceId,eventId:resultEvent.id,instance}});
 return {state:[...removed.state],events:[resultEvent],receipt:{...base,natural,degree:check.degree,removedOccurrenceIds:removed.status==='removed'?removed.removedOccurrenceIds:[]} as SpellRetryReceipt};
}
/** Private transition; the root resolver persists the receipt and
 * consumption together. A declined decision consumes no dice. */
export const settleReviewedSpellRetry=settle;
/** Native mutation replays the one recorded natural, not an arbitrary
 * claimed degree or replacement state. Caller verifies the decision and
 * historical authority using the native envelope. */
export function replayReviewedSpellRetry(state:readonly Combatant[],review:ReviewedSpellRetry,request:ActionRequest,boundary:RuleEvent,authority:RetryAuthority,continuation:Json,decision:ReactionDecision,receipt:SpellRetryReceipt){
 let draws=0;
 const result=settle(state,review,request,boundary,authority,continuation,decision,sides=>{
  if(sides!==20||++draws!==1||receipt.natural===null)throw Error('Invalid retry die evidence');
  return receipt.natural;
 });
 if(!isJson(receipt)||!isJson(result.receipt)||!equalJson(receipt,result.receipt))throw Error('Retry receipt differs from native settlement');
 return result;
}
