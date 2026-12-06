import type {Combatant} from '../../../types/pf2e';
import type {RuleEvent} from '../core/contracts';
import {isNonemptyString} from '../core/predicates';
import {removeCompiledEffect} from '../effects/compiledEffects';
import {validateCompiledActionState} from './liveCompiledEffects';
import {selectReviewedEvent,type EventBindingAuthority,type ReviewedEventBinding} from './reviewedEventBinding';
import {settleRecurringHealing,type RecurringHealingGrant} from './combatHealing';

type Authority=Omit<EventBindingAuthority,'groups'>;
export type ReviewedExpiryResult=
 | {status:'no-match';state:readonly Combatant[]}
 | {status:'removed';state:Combatant[];consumptionKey:string;removedOccurrenceIds:readonly string[]};
const id=isNonemptyString;

/** Exact conditional termination for the existing compiled-effect store.
 * Caller supplies native save evidence and review authority. This removes
 * one application, not every effect with the same name or source.
 * Return a private transition only; the root resolver owns replay, mutation
 * receipts and commit. No player-facing Dismiss action or cost is implied. */
export function settleReviewedCompiledExpiry(state:readonly Combatant[],binding:ReviewedEventBinding,event:RuleEvent,authority:Authority):ReviewedExpiryResult{
 const ids=new Set(state.map(a=>a.id));
 if(ids.size!==state.length||!ids.has(binding.originId)||!ids.has(binding.recipientId))throw Error('Invalid expiry actor identity');
 const target=state.find(a=>a.id===binding.recipientId)!;
 if(!target.compiledEffects)return {status:'no-match',state};
 const issue=validateCompiledActionState(target.compiledEffects,target.id,ids);
 if(issue)throw Error(issue);
 // Restrict this adapter to outcome-driven expiration. Duration and
 // ordinary lifecycle actions retain their existing native paths.
 if(binding.trigger.kind!=='save-result')throw Error('Unsupported conditional expiry trigger');
 const selection=selectReviewedEvent(binding,event,{...authority,groups:target.compiledEffects.groups});
 if(selection.status==='unresolved')throw Error(selection.reason);
 if(selection.status==='no-match')return {status:'no-match',state};
 const result=removeCompiledEffect(target.compiledEffects,binding.groupId,binding.originId);
 if(result.cleanup.length!==1||result.cleanup[0].sourceId!==binding.sourceId)throw Error('Invalid exact application cleanup');
 const next=result.state.groups.length?result.state:undefined;
 return {status:'removed',state:state.map(a=>a.id===target.id?{...a,compiledEffects:next}:a),
  consumptionKey:selection.key,removedOccurrenceIds:result.cleanup[0].members.map(m=>m.occurrenceId)};
}

/** Explicit reviewed grants for the existing native recurring-healing family
 * arbitration. Values already bound; this slice handles ordinary fixed
 * healing at the recipient's start of turn, not magical healing, random
 * amounts, regeneration death protection, or optional choices. */
export interface ReviewedRecurringHealing {
 readonly binding:ReviewedEventBinding;
 readonly familyId:string;
 readonly amount:number;
 readonly suppression:'clear'|'suppressed';
}
export interface ReviewedRecurringHealingResult {
 readonly state:Combatant[];
 readonly consumptionKeys:readonly string[];
}
export function settleReviewedRecurringHealing(state:readonly Combatant[],event:RuleEvent,rows:readonly ReviewedRecurringHealing[],authority:EventBindingAuthority):ReviewedRecurringHealingResult{
 if(event.type!=='turn.start')throw Error('Expected native turn start');
 const actorIds=new Set(state.map(a=>a.id));
 if(actorIds.size!==state.length||!actorIds.has(event.actorId))throw Error('Invalid recurring healing actor identity');
 const keys=new Set<string>(),grants:RecurringHealingGrant[]=[];
 let alreadyConsumed=false;
 const unique=new Set<string>();
 for(const row of rows){
  const b=row.binding,t=b.trigger;
  if(!id(row.familyId)||!Number.isSafeInteger(row.amount)||row.amount<=0||!['clear','suppressed'].includes(row.suppression)||
    t.kind!=='turn'||t.subject!=='recipient'||t.boundary!=='start'||t.occurrence!=='each-matching'||t.optional||
    !actorIds.has(b.originId)||!actorIds.has(b.recipientId))throw Error('Unsupported recurring healing declaration');
  const identity=JSON.stringify([b.groupId,b.subscriptionId]);
  if(unique.has(identity))throw Error('Duplicate recurring healing subscription');
  unique.add(identity);
  const selection=selectReviewedEvent(b,event,authority);
  if(selection.status==='unresolved')throw Error(selection.reason);
  if(selection.status==='no-match'){
   if(selection.reason==='occurrence already consumed')alreadyConsumed=true;
   continue;
  }
  if(keys.has(selection.key))throw Error('Duplicate recurring healing occurrence');
  keys.add(selection.key);
  grants.push({recipientId:b.recipientId,sourceId:b.sourceId,familyId:row.familyId,amount:row.amount,suppression:row.suppression});
 }
 // A boundary family is settled once as a complete batch; mixing a replay
 // and fresh grants would allow a second heal from an overlapping family.
 if(alreadyConsumed&&keys.size)throw Error('Partial recurring healing replay');
 return {state:settleRecurringHealing([...state],[event.actorId],grants,authority.clock),consumptionKeys:[...keys]};
}
