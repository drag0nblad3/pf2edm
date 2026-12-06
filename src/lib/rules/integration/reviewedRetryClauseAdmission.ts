import {equalJson,isJson,isNonemptyString,isRecord} from '../core/predicates';
import type {OriginalSpellSaveAuthority} from './reviewedSaveRetry';
import type {ReviewedSpellRetry} from './reviewedSpellRetryComposition';
import {lowerReviewedTurnTrigger} from './reviewedEventBinding';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';
import {validEffectOutcomeGate} from '../core/definitionValidation';

const digest=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
type CastProfile=Pick<ReviewedSpellRetry,'spell'|'originalCasterLevel'>;
/** A source-reviewed clause admission, NOT proof that the entire spell is
 * automated. The release/acquisition owner must independently pin the row,
 * raw clause and approved semantics, resolve competing structured evidence,
 * and authorize the original application. Runtime values do not come from
 * the review-only database. */
export interface ReviewedRetryClauseAuthority extends CastProfile {
 readonly rowId:string;
 readonly sourceFingerprint:string;
 readonly clauseKey:string;
 readonly start:number;
 readonly end:number;
 readonly raw:string;
 readonly original:OriginalSpellSaveAuthority;
 readonly operationId:string;
 readonly retrySubscriptionId:string;
 readonly expirySubscriptionId:string;
 readonly crossSourceReview:'approved';
 /** Independently reviewed timing, not taken from the candidate. */
 readonly boundary:'start'|'end';
}
export type RetryClauseAdmission={ok:true;review:ReviewedSpellRetry;provenance:{rowId:string;sourceFingerprint:string;clauseKey:string;start:number;end:number}}|{ok:false;reason:string};
/** Match the exact periodic-save-until-success grammar emitted by
 * primitive-prose-save-events.mjs. No fragment, rank overlay, list choice,
 * initial save branch, arbitrary nested operation or implicit success policy.
 * A partial record is allowed only as a reviewed component, not a complete
 * executable action. Unrelated clauses remain outside this admission. */
export function admitReviewedRetryClause(row:unknown,authority:ReviewedRetryClauseAuthority):RetryClauseAdmission{
 const reject=(reason:string):RetryClauseAdmission=>({ok:false,reason});
 if(!authority||!['start','end'].includes(authority.boundary)||authority.crossSourceReview!=='approved'||!digest(authority.sourceFingerprint)||!digest(authority.clauseKey)||
  ![authority.rowId,authority.raw,authority.operationId,authority.retrySubscriptionId,authority.expirySubscriptionId].every(isNonemptyString)||
  authority.retrySubscriptionId===authority.expirySubscriptionId||!Number.isSafeInteger(authority.start)||!Number.isSafeInteger(authority.end)||
  authority.start<0||authority.end<=authority.start||authority.end-authority.start!==authority.raw.length)
  return reject('Missing reviewed clause authority');
 if(!isRecord(row)||row.id!==authority.rowId||row.sourceFingerprint!==authority.sourceFingerprint||!Array.isArray(row.prose)||
  !isRecord(row.compositionReview)||row.compositionReview.executable!==false||row.compositionReview.verified!==false)
  return reject('Translation row differs from pinned review');
 const matches=row.prose.filter(c=>isRecord(c)&&c.clauseKey===authority.clauseKey&&c.start===authority.start&&c.end===authority.end);
 if(matches.length!==1)return reject('Missing or ambiguous base clause');
 const c=matches[0];
 if(c.raw!==authority.raw||c.status!=='candidate'||c.kind!=='paragraph'||(isRecord(c.parserComparison)&&c.parserComparison.status==='different-operations-review')||
  c.partial!==undefined||!isRecord(c.scope)||c.scope.degree!==null||c.scope.heightened!==null||c.scope.section!==null||c.scope.list!==undefined||
  c.scope.sourceLayer!==undefined&&c.scope.sourceLayer!=='base'||c.scope.localizationKey!=null||c.scope.rankModes!=null||
  !Array.isArray(c.steps)||!isJson(c.steps))
  return reject('Unsupported retry clause scope');
 // The shared compiler owns syntax and normalization. Admit equivalent
 // semantic or legacy spellings by their exact bounded native composition,
 // not their translator family label or incidental optional:false fields.
 const plan=compilePrimitiveSteps(c.steps,{namespace:authority.operationId});
 if(plan.status!=='compiled-unbound'||plan.operations.length||plan.declarations.length||plan.outcomeMarkers.length||plan.schedules.length!==1)
  return reject('Unsupported retry composition');
 const schedule=plan.schedules[0];
 if(schedule.operations.length!==2)return reject('Unsupported retry event structure');
 const trigger=lowerReviewedTurnTrigger({event:schedule.event,actor:schedule.actor,occurrence:schedule.occurrence,optional:schedule.optional});
 if(!trigger||trigger.boundary!==authority.boundary||trigger.subject!=='recipient'||trigger.occurrence!=='each-matching'||!trigger.optional)return reject('Unsupported retry cadence');
 const [check,expiry]=schedule.operations;
 if(check.type!=='check.save'||check.scope!=='target'||check.when||check.data.actor!=='recipient'||check.data.basic!==false||
  check.data.dc?.kind!=='original-save'||!authority.original||check.data.statistic!==null&&check.data.statistic!==authority.original.statistic||
  expiry.type!=='effect.remove-owning'||expiry.scope!=='target'||Object.keys(expiry.data).length||
  !validEffectOutcomeGate(expiry.when)||expiry.when.effectId!==check.id||
  expiry.when.outcomes.length!==2||!expiry.when.outcomes.includes('success')||!expiry.when.outcomes.includes('criticalSuccess'))
  return reject('Unsupported retry check or expiry outcome');
 const original=authority.original;
 if(![original.applicationId,original.sourceId,original.recipientId,original.instance?.actorId].every(isNonemptyString)||
  authority.spell.id!==original.sourceId||authority.spell.saveType!==original.statistic||!['fortitude','reflex','will'].includes(original.statistic))
  return reject('Original application or spell profile mismatch');
 // The selected base clause must also appear unchanged in its composition
 // review plan. Do not accept a forged clause added only to the prose lane.
 const layers=row.compositionReview.layers;
 if(!Array.isArray(layers))return reject('Missing composition review layers');
 const refs=layers.flatMap(l=>isRecord(l)&&l.sourceLayer==='base'&&Array.isArray(l.segments)?l.segments:[])
  .flatMap(s=>isRecord(s)&&s.kind==='ordinary'&&s.heightened===null&&s.section===null&&s.list===null&&Array.isArray(s.clauses)?s.clauses:[])
  .filter(r=>isRecord(r)&&r.clauseKey===authority.clauseKey&&r.start===authority.start&&r.end===authority.end&&r.sourceLayer==='base');
 if(refs.length!==1||refs[0].family!==c.family||!isJson(refs[0].steps)||!isJson(c.steps)||!equalJson(refs[0].steps,c.steps))
  return reject('Composition plan differs from selected clause');
 return {ok:true,provenance:{rowId:authority.rowId,sourceFingerprint:authority.sourceFingerprint,clauseKey:authority.clauseKey,start:authority.start,end:authority.end},
  review:{decision:{operationId:authority.operationId,decisionActorId:original.recipientId,binding:{groupId:original.applicationId,sourceId:original.sourceId,
   subscriptionId:authority.retrySubscriptionId,originId:original.instance.actorId,recipientId:original.recipientId,trigger}},
   expirySubscriptionId:authority.expirySubscriptionId,expiryDegrees:['success','criticalSuccess'],original,spell:authority.spell,originalCasterLevel:authority.originalCasterLevel}};
}
