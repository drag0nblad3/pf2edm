import {compilePrimitiveSteps} from './primitiveCompositionCompiler.mjs';
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const digest=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const text=v=>typeof v==='string'&&v.length>0;
const degrees=['criticalFailure','failure','success','criticalSuccess'];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const reference=c=>({index:c.index,start:c.start,end:c.end,clauseKey:c.clauseKey,sourceLayer:c.sourceLayer});
const unscoped=s=>record(s)&&s.section===null&&s.heightened===null&&s.list===null&&Array.isArray(s.unresolved)&&!s.unresolved.length;
/** Bind explicitly reviewed neighboring source segments to one check. The
 * independent review must pin both identity and complete clause bodies.
 * This is a component, never an approval of all source/rank/dependency lanes.
 * No inferred default branch, no cross-layer joins, no duplicate check roll. */
export function compileReviewedOutcomeComponent(row,review){
 const reject=(reason)=>({ok:false,reason});
 if(!record(row)||!record(review)||review.approval!=='explicit-check-and-outcomes'||!text(review.rowId)||!digest(review.sourceFingerprint)||
  row.id!==review.rowId||row.sourceFingerprint!==review.sourceFingerprint||row.compositionReview?.executable!==false||
  row.compositionReview?.verified!==false||!Array.isArray(row.prose)||!Array.isArray(row.compositionReview.layers)||
  !text(review.layerKey)||!Number.isSafeInteger(review.checkSegment)||review.checkSegment<0||review.outcomeSegment!==review.checkSegment+1)
  return reject('Missing independent source/check/outcome review');
 const layers=row.compositionReview.layers.filter(l=>l.key===review.layerKey&&l.sourceLayer==='base'&&l.localizationKey===null);
 if(layers.length!==1||!Array.isArray(layers[0].segments))return reject('Unsupported source layer');
 const check=layers[0].segments[review.checkSegment],outcomes=layers[0].segments[review.outcomeSegment];
 if(!unscoped(check)||!unscoped(outcomes)||check.kind!=='ordinary'||outcomes.kind!=='outcomes'||outcomes.separatorBefore===true||check.clauses?.length!==1||
  !record(outcomes.branches)||Object.keys(outcomes.branches).length!==4||!degrees.every(d=>Array.isArray(outcomes.branches[d])&&outcomes.branches[d].length))
  return reject('Incomplete or ambiguous check/outcome blocks');
 // Check source offsets and exact bodies against the base prose inventory
 // and against the independent reviewed record. Candidate plan cannot be
 // used as its own approval evidence.
 function pin(c,expected,degree){
  if(!record(c)||!record(expected)||!same(reference(c),expected.ref)||!digest(c.clauseKey)||c.sourceLayer!=='base'||!Number.isSafeInteger(c.index)||
   !Number.isSafeInteger(c.start)||!Number.isSafeInteger(c.end)||c.start<0||c.end<=c.start||!Array.isArray(c.steps)||!same(c.steps,expected.steps))return false;
  // reviewComposition index may be offset by other lanes; require the exact
  // unique base clause by span and key, not an index into a different array.
  const matches=row.prose.filter(p=>p.clauseKey===c.clauseKey&&p.start===c.start&&p.end===c.end);
  return matches.length===1&&matches[0].status==='candidate'&&matches[0].scope?.degree===degree&&matches[0].scope.heightened===null&&
   matches[0].scope.section===null&&matches[0].scope.list===undefined&&
   (matches[0].scope.sourceLayer===undefined||matches[0].scope.sourceLayer==='base')&&
   matches[0].raw===expected.raw&&same(matches[0].steps,c.steps)&&!matches[0].partial;
 }
 const producer=check.clauses[0];
 if(!pin(producer,review.check,null)||producer.steps.length!==1||producer.steps[0].primitive!=='check.roll'||
  producer.steps[0].input?.kind!=='save'||producer.steps[0].input?.basic!==false||
  !['recipient','each-recipient'].includes(producer.steps[0].input?.actor))return reject('Expected one reviewed explicit non-basic recipient save');
 if(!record(review.outcomes)||Object.keys(review.outcomes).length!==4)return reject('Incomplete reviewed outcomes');
 const branches={};let last=producer.end;
 const order=degrees.flatMap(degree=>outcomes.branches[degree].map((clause,index)=>({clause,index,degree}))).sort((a,b)=>a.clause.start-b.clause.start);
 for(const {clause,index,degree} of order){
  if(clause.start<last||!Array.isArray(review.outcomes[degree])||review.outcomes[degree].length!==outcomes.branches[degree].length||
   !pin(clause,review.outcomes[degree][index],degree))return reject('Outcome evidence differs from reviewed source');
  last=clause.end;
 }
 for(const degree of degrees)branches[degree]=outcomes.branches[degree].flatMap(c=>c.steps);
 const steps=[...producer.steps,{primitive:'composition.branch',input:{on:'recipient-save-degree',branches}}];
 const plan=compilePrimitiveSteps(steps,{namespace:'reviewed-outcomes'});
 return {ok:plan.status==='compiled-unbound',steps,plan,provenance:{rowId:review.rowId,sourceFingerprint:review.sourceFingerprint,layerKey:review.layerKey,checkSegment:review.checkSegment,outcomeSegment:review.outcomeSegment}};
}
