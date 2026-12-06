import {equalJson,isJson,isNonemptyString,isRecord} from '../core/predicates';
import type {OriginalSpellSaveAuthority} from './reviewedSaveRetry';
import type {ReviewedSpellRetry} from './reviewedSpellRetryComposition';
import {lowerReviewedTurnTrigger} from './reviewedEventBinding';

const exact=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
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
function oneStep(x:unknown,primitive:string):Record<string,unknown>|undefined{
 return exact(x,['primitive','input'])&&x.primitive===primitive&&isRecord(x.input)?x.input:undefined;
}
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
 if(c.raw!==authority.raw||c.status!=='candidate'||c.kind!=='paragraph'||c.family!=='periodic-save-until-success'||
  c.partial!==undefined||!isRecord(c.scope)||c.scope.degree!==null||c.scope.heightened!==null||c.scope.section!==null||c.scope.list!==undefined||
  c.scope.sourceLayer!==undefined&&c.scope.sourceLayer!=='base'||c.scope.localizationKey!=null||c.scope.rankModes!=null||
  !Array.isArray(c.steps)||c.steps.length!==1)
  return reject('Unsupported retry clause scope');
 const event=oneStep(c.steps[0],'composition.event-trigger');
 if(!event||!exact(event,['event','actor','occurrence','optional','then'])||!Array.isArray(event.then)||event.then.length!==2)
  return reject('Unsupported retry event structure');
 const trigger=lowerReviewedTurnTrigger({event:event.event,actor:event.actor,occurrence:event.occurrence,optional:event.optional});
 if(!trigger||trigger.boundary!==authority.boundary||trigger.subject!=='recipient'||trigger.occurrence!=='each-matching'||!trigger.optional)return reject('Unsupported retry cadence');
 const check=oneStep(event.then[0],'check.roll'),branch=oneStep(event.then[1],'composition.branch');
 if(!check||!exact(check,['kind','statistic','checkBinding','actor'])||check.kind!=='save'||check.actor!=='recipient'||check.checkBinding!=='owning-effect-original-save-review'||
  !authority.original||check.statistic!==null&&check.statistic!==authority.original.statistic||
  !branch||!exact(branch,['on','when','then'])||branch.on!=='retry-save-degree'||!exact(branch.when,['degreeAtLeast'])||branch.when.degreeAtLeast!=='success'||
  !Array.isArray(branch.then)||branch.then.length!==1)
  return reject('Unsupported retry check or outcome branch');
 const end=oneStep(branch.then[0],'effect.duration');
 if(!end||!exact(end,['policy'])||end.policy!=='end-owning-effect')return reject('Unsupported retry expiry');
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
