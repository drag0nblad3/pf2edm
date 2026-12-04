// Rank remaining closure blockers after composition, not the obsolete flat baseline.
// A counterfactual is a structural review opportunity, never a runtime promotion.
import assert from 'node:assert/strict';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=xs=>[...new Set(xs)].sort(cmp);
export function closureGapPriority(records){
 const seen=new Set(),byGap=new Map(),bundles=new Map(),pairs=new Map();
 const complete=[],blocked=[],evidenceOnly=[],unclassified=[];
 const marker='no-compatible-operation', prose='no-structured-rule-evidence';
 const add=(m,k,id)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(id)};
 for(const r of records){
  assert.equal(typeof r.id,'string');assert.ok(r.id.length&&!seen.has(r.id));seen.add(r.id);
  const all=sorted(r.closure.blockers);
  assert.equal(all.length,r.closure.blockers.length);
  assert.deepEqual(r.readiness,{runtimeBound:false,executable:false,verified:false});
  if(!all.length){assert.equal(r.status,'complete-operation-shape-candidate');complete.push(r.id);continue}
  assert.equal(r.status,'blocked-composition');blocked.push(r.id);
  // Never treat missing structured evidence as an engineering gap to erase.
  // No-compatible-operation is only a diagnostic marker, not an unlock.
  if(all.includes(prose)){evidenceOnly.push(r.id);continue}
  const gaps=all.filter(x=>x!==marker);
  if(!gaps.length){unclassified.push(r.id);continue}
  add(bundles,JSON.stringify(gaps),r.id);
  for(const k of gaps){
   if(!byGap.has(k))byGap.set(k,{affected:[],sole:[]});
   const g=byGap.get(k);g.affected.push(r.id);if(gaps.length===1)g.sole.push(r.id);
  }
  if(gaps.length===2)add(pairs,JSON.stringify(gaps),r.id);
 }
 const ranked=[...byGap].map(([capability,g])=>({capability,affectedRoots:g.affected.length,soleObservedGapRoots:g.sole.length,affectedIds:sorted(g.affected),soleIds:sorted(g.sole)})).sort((a,b)=>b.soleObservedGapRoots-a.soleObservedGapRoots||b.affectedRoots-a.affectedRoots||cmp(a.capability,b.capability));
 const exactBundles=[...bundles].map(([k,ids])=>({blockers:JSON.parse(k),roots:ids.length,ids:sorted(ids)})).sort((a,b)=>b.roots-a.roots||cmp(JSON.stringify(a.blockers),JSON.stringify(b.blockers)));
 const bestPairs=[...pairs].map(([k,ids])=>{const blockers=JSON.parse(k),singles=blockers.flatMap(b=>byGap.get(b).sole);return {blockers,exactTwoGapRoots:ids.length,combinedObservedOpportunity:ids.length+singles.length,ids:sorted([...ids,...singles])}}).sort((a,b)=>b.combinedObservedOpportunity-a.combinedObservedOpportunity||cmp(JSON.stringify(a.blockers),JSON.stringify(b.blockers)));
 const classified=exactBundles.flatMap(b=>b.ids);
 assert.equal(new Set([...complete,...evidenceOnly,...unclassified,...classified]).size,seen.size);
 assert.equal(complete.length+evidenceOnly.length+unclassified.length+classified.length,seen.size);
 return {total:seen.size,complete:complete.length,blocked:blocked.length,missingStructuredEvidence:{roots:evidenceOnly.length,ids:sorted(evidenceOnly)},unclassified:{roots:unclassified.length,ids:sorted(unclassified)},technicalReviewRoots:classified.length,ranked,exactBundles,bestPairs,scope:'Post-composition structural counterfactual only. Diagnostic marker removed; source-evidence gaps retained separately. Dependencies, legal acquisition, prose, runtime and verification remain required.'};
}
