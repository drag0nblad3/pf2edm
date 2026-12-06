import type {Json,RuleSource,StateChange,ActionRequest} from '../core/contracts';
import {equalJson} from '../core/predicates';
import {findReceipt,type RuleSnapshot} from '../core/transactions';
import type {EffectGroup} from './effectGroups';
import type {DurationClockContext} from './durations';
import {createTargetOutcomeState,settleTargetOutcomeBoundary,type TargetOutcomeState,type TargetOutcomePolicy,type TargetOutcomeBoundary,type TargetOutcomeResult} from './targetOutcomes';

/** Exact reviewed state transition bound to a native receipt. The caller
 * owns authoritative source review, complete boundary census, historical
 * geometry, check results and clock facts. Saved rows are never evidence of
 * their own legitimacy. No independent save store or event clock. */
export interface TargetOutcomeEvidence {
 readonly request:ActionRequest;
 readonly boundary:TargetOutcomeBoundary;
 readonly results:readonly TargetOutcomeResult[];
 readonly clock?:DurationClockContext;
}
export interface TargetOutcomeAuthority {
 readonly group:EffectGroup;
 readonly source:RuleSource;
 readonly policy:TargetOutcomePolicy;
 readonly activationRequest:ActionRequest;
 readonly activationClock?:DurationClockContext;
 readonly history:readonly TargetOutcomeEvidence[];
}
const json=(v:unknown):Json=>JSON.parse(JSON.stringify(v)) as Json;
const same=(a:unknown,b:unknown)=>equalJson(json(a),json(b));
function markerId(groupId:string,requestId:string,eventId:string){return JSON.stringify([groupId,requestId,eventId,'target-outcome']);}
/** Record the exact transition in the enclosing native transaction. The
 * matching state mutation must still be owned by its registered handler. */
export function targetOutcomeChange(group:EffectGroup,source:RuleSource,policy:TargetOutcomePolicy,evidence:TargetOutcomeEvidence):StateChange{
 if(group.sourceId!==source.id)throw Error('Foreign target outcome source');
 return {id:markerId(group.id,evidence.request.id,evidence.boundary.eventId),entityId:group.ownerId,source,type:'effect.target-outcome',
  data:{groupId:group.id,policyId:policy.ruleId,boundary:json(evidence.boundary),results:json(evidence.results),...(evidence.clock===undefined?{}:{clock:json(evidence.clock)})}};
}
/** Reconstruct from trusted complete evidence and committed receipt history,
 * rejecting omitted/extra transitions, duplicate boundaries and altered
 * state. This initial contract supports fixed elapsed, encounter and
 * explicit-removal lifetimes only; renewing clocks require historical
 * native duration transitions, not guessed previous counters. */
export function deriveTargetOutcomeState<S>(snapshot:RuleSnapshot<S>,authority:TargetOutcomeAuthority,now?:DurationClockContext):TargetOutcomeState{
 const {group,source,policy,activationRequest,activationClock,history}=authority;
 if(!['elapsed','encounter','until-removed'].includes(group.duration.kind)||source.id!==group.sourceId)
  throw Error('Unsupported target outcome authority');
 if(!Number.isSafeInteger(snapshot.revision)||snapshot.revision<0||
   new Set(snapshot.receipts.map(r=>r.request.id)).size!==snapshot.receipts.length||
   new Set(snapshot.receipts.map(r=>r.revision)).size!==snapshot.receipts.length||
   snapshot.receipts.some(r=>!Number.isSafeInteger(r.revision)||r.revision<1||r.revision>snapshot.revision))
  throw Error('Invalid native receipt inventory');
 const activation=findReceipt(snapshot,activationRequest);
 if(!activation||activation.status!=='completed')throw Error('Missing completed target outcome activation');
 // Group activation must also be independently proven by its actual native
 // owner. This function checks only target outcome transitions, not cast debit.
 let state=createTargetOutcomeState(group,policy,activationClock);
 // Validate current liveness using the same duration primitive.
 createTargetOutcomeState(group,policy,now);
 const relevant=snapshot.receipts.flatMap(r=>r.changes.filter(c=>c.type==='effect.target-outcome'&&c.data.groupId===group.id).map(c=>({receipt:r,change:c})))
  .sort((a,b)=>a.receipt.revision-b.receipt.revision);
 if(relevant.length!==history.length||new Set(history.map(h=>h.boundary.eventId)).size!==history.length)
  throw Error('Incomplete or duplicate target outcome history');
 let prior=activation.revision,priorSeconds=activationClock?.nowSeconds;
 for(const [index,h] of history.entries()){
  const receipt=findReceipt(snapshot,h.request),row=relevant[index];
  const time=h.clock?.nowSeconds;
  if((priorSeconds!==undefined&&(time===undefined||time<priorSeconds))||
     (time!==undefined&&now?.nowSeconds!==undefined&&time>now.nowSeconds)||
     (group.duration.kind==='encounter'&&h.clock?.encounterId!==group.duration.encounterId))
    throw Error('Invalid target outcome history clock');
  if(!receipt||receipt.status!=='completed'||receipt.revision<prior||
    (receipt.revision===prior&&index>0&&history[index-1].request.id!==h.request.id)||
    row.receipt.request.id!==h.request.id||!same(row.change,targetOutcomeChange(group,source,policy,h)))
    throw Error('Invalid target outcome receipt');
  if(!receipt.events.some(e=>e.id===h.boundary.eventId&&e.transactionId===receipt.request.id))throw Error('Missing native target outcome boundary');
  const settled=settleTargetOutcomeBoundary(state,group,policy,h.boundary,h.results,h.clock);
  if(settled.plan.replayed)throw Error('Repeated target outcome boundary');
  state=settled.state;prior=receipt.revision;priorSeconds=time??priorSeconds;
 }
 return state;
}
export function requireTargetOutcomeState<S>(snapshot:RuleSnapshot<S>,saved:TargetOutcomeState,authority:TargetOutcomeAuthority,now?:DurationClockContext):void{
 const expected=deriveTargetOutcomeState(snapshot,authority,now);
 if(!same(saved,expected))throw Error('Saved target outcome history differs from authoritative receipts');
}
