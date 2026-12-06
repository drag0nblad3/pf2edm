// Evidence-preserving cross-clause compilation. No approval, invented
// defaults, inferred save statistic, or production registration.
import {compilePrimitiveSteps} from './primitiveCompositionCompiler.mjs';
const degrees=['criticalFailure','failure','success','criticalSuccess'];
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const op=(primitive,input)=>({primitive,input});
const unscoped=s=>s&&[null,'Effect','Saving Throw'].includes(s.section)&&s.heightened===null&&s.list===null;
const clausesOf=s=>[...(s.clauses??[]),...Object.values(s.branches??{}).flat()];
const explicitCheck=s=>s?.primitive==='check.roll'&&s.input?.kind==='save'&&['fortitude','reflex','will'].includes(s.input.statistic)&&['recipient','each-recipient'].includes(s.input.actor)&&!s.input.optional&&!s.input.checkBinding;
function allChecks(steps){
 const result=[];
 function visit(value){if(!value||typeof value!=='object')return;if(value.primitive==='check.roll')result.push(value);Object.values(value).forEach(visit);}
 visit(steps);return result;
}
function structuredSave(row){
 // Exact spell metadata is an evidence lane, not an executable action.
 // Embedded sources retain their own identity; never substitute a root's
 // profile or claim root approval from an embedded candidate.
 if(row.type!=='spell')return;
 const matches=(row.operations??[]).filter(o=>o.primitive==='check.roll'&&o.evidence==='system.defense.save');
 if(matches.length!==1)return;
 const d=matches[0].input;
 if(!record(d)||!['fortitude','reflex','will'].includes(d.statistic)||typeof d.basic!=='boolean'||Object.keys(d).some(k=>!['statistic','basic'].includes(k)))return;
 return {step:op('check.roll',{kind:'save',statistic:d.statistic,actor:'recipient',basic:d.basic,dcBinding:'requires-review'}),evidence:matches[0],sourceScope:row.parentId===null?'root':'embedded'};
}
/** Base-layer components only. One explicit complete check may own an
 * adjacent outcome block; otherwise exact structured save metadata may
 * supply a candidate owner for a single unambiguous block. Missing degrees
 * remain missing, even on a basic save. Do not use a partial candidate as
 * a complete action or conflate its review with a root spell profile. */
export function compileOutcomeCandidates(row){
 const result=[];
 const structured=structuredSave(row);
 for(const layer of row.compositionReview?.layers??[]){
  if(layer.sourceLayer!=='base'||layer.localizationKey!==null)continue;
  const segments=layer.segments??[],blocks=segments.filter(s=>s.kind==='outcomes');
  const checkCount=segments.flatMap(s=>clausesOf(s).flatMap(c=>allChecks(c.steps))).length;
  for(let index=0;index<segments.length;index++){
   const s=segments[index];if(s.kind!=='outcomes')continue;
   const entry={rowId:row.id,sourceFingerprint:row.sourceFingerprint,layerKey:layer.key,segment:index,executable:false,verified:false};
   const reject=reason=>result.push({...entry,status:'unlinked',reason});
   if(!unscoped(s)){reject(s.heightened?'rank-scope':s.list?'list-scope':'section-scope');continue;}
   const declared=degrees.filter(d=>s.branches?.[d]?.length||(s.unresolved??[]).some(c=>c.degree===d));
   if(!declared.length||Object.keys(s.branches??{}).some(d=>!degrees.includes(d))){reject('missing-or-invalid-outcomes');continue;}
   // Keep only entire resolved degrees. An unresolved sibling degree
   // cannot invalidate independent syntax, and cannot become an empty
   // branch. Unknown text within a degree still blocks that whole degree.
   const unresolvedDegrees=declared.filter(d=>(s.unresolved??[]).some(c=>c.degree===d)||!s.branches?.[d]?.length||s.branches[d].some(c=>c.parserComparison==='different-operations-review'||!c.steps?.length));
   if((s.unresolved??[]).some(c=>!degrees.includes(c.degree))){reject('unscoped-unresolved-outcome-span');continue;}
   const present=declared.filter(d=>!unresolvedDegrees.includes(d));
   if(!present.length){reject('unresolved-outcome-span');continue;}
   const branches=Object.fromEntries(present.map(d=>[d,s.branches[d].flatMap(c=>c.steps)]));
   const prev=segments[index-1],prior=prev?.clauses?.length===1?prev.clauses[0]:undefined;
   const direct=s.separatorBefore!==true&&prev?.kind==='ordinary'&&unscoped(prev)&&!prev.unresolved?.length&&prior?.steps?.length===1&&explicitCheck(prior.steps[0])&&prior.parserComparison!=='different-operations-review';
   let owner;
   if(direct){
    const step=prior.steps[0];
    if(structured&&(structured.step.input.statistic!==step.input.statistic||structured.step.input.basic!==(step.input.basic??false))){reject('structured-prose-save-conflict');continue;}
    owner={kind:'explicit-adjacent',step,clause:prior};
   }else if(structured&&blocks.length===1&&checkCount===0){
    // Formatting separators are not mechanical owners; an independently
    // declared structured save can still supply this candidate's owner.
    // No unreviewed cross-separator prose check is treated as adjacent.
    owner={kind:'structured-source-save',...structured};
   }else{reject('ambiguous-or-missing-check-owner');continue;}
   // A partial outcome block has no invented complementary branch.
   const full=present.length===4;
   const steps=[owner.step,...(full?[op('composition.branch',{on:'recipient-save-degree',branches})]:present.map(d=>op('composition.branch',{on:'recipient-save-degree',when:{degree:d},then:branches[d]})))];
   const plan=compilePrimitiveSteps(steps,{namespace:'outcome-component'});
   // Preserve exact source links, including packet declarations. No packet
   // values are inferred from a multiplier or its corresponding degree.
   const packetEvidence=(row.operations??[]).filter(o=>o.primitive==='damage.combat-application'&&/^system\.damage\.[^.]+$/.test(o.evidence??''));
   const used=present.flatMap(d=>s.branches[d]);
   result.push({...entry,status:plan.status==='compiled-unbound'?'compiled-unbound':'compile-blocked',owner,steps,plan,full,missingDegrees:degrees.filter(d=>!declared.includes(d)),unresolvedDegrees,separatorBefore:s.separatorBefore===true,otherUnresolvedSpans:segments.filter(x=>x!==s).reduce((n,x)=>n+(x.unresolved?.length??0),0),clauseCount:used.length,clauses:used.map(c=>({clauseKey:c.clauseKey,start:c.start,end:c.end,index:c.index})),packetEvidence});
  }
 }
 return result;
}
