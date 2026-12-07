// Review plans, not executable actions. Keep source layers, unknown text,
// branches and alternative bindings distinct. Never concatenate the prose,
// structured rules and spell profiles into a single executable sequence.
import {nestedPrimitiveIds} from './primitive-prose-fragments.mjs';
import {sourceEntryEvidence} from './primitive-entry-evidence.mjs';
const degrees=['criticalSuccess','success','failure','criticalFailure'];
const sorted=x=>[...new Set(x)].sort();
const layerKey=c=>JSON.stringify([c.scope.sourceLayer??'base',c.scope.localizationKey??null,c.scope.rankModes??null,c.scope.layerKind??null,c.scope.layerKey??null]);
const ref=(c,index)=>({index,start:c.start,end:c.end,clauseKey:c.clauseKey,sourceLayer:c.scope.sourceLayer??'base'});
function walk(x,fn){
 if(Array.isArray(x)){x.forEach(v=>walk(v,fn));return;}
 if(!x||typeof x!=='object')return;
 fn(x);Object.values(x).forEach(v=>walk(v,fn));
}
export function reviewComposition(row,clauses,registry){
 const layers=new Map(),gaps=new Set(),needs=new Set(),bindings=new Set();
 let candidateCount=0,unresolvedCount=0,fragmentCount=0,descriptiveCount=0;
 function inspectSteps(steps){
  for(const id of nestedPrimitiveIds(steps)){
   if(!registry.has(id))throw Error('Unregistered nested primitive '+id+' in '+row.id);
   needs.add(id);
  }
  walk(steps,x=>{
   for(const [key,value] of Object.entries(x)){
    if(typeof value==='string'&&(/Binding$/.test(key)||['requires-review','unresolved-glyph','name-review'].includes(value))){
     bindings.add(key+':'+value);
    }
   }
  });
 }
 for(const [index,c] of clauses.entries()){
  // The classifier preserves the original span but positively identified
  // narrative is not a missing mechanical instruction. Do not break the
  // neighboring check/outcome link across a descriptive sentence.
  if(c.status==='descriptive'){descriptiveCount++;continue;}
  const key=layerKey(c);
  if(!layers.has(key))layers.set(key,{key,sourceLayer:c.scope.sourceLayer??'base',localizationKey:c.scope.localizationKey??null,segments:[],current:null,separatorPending:false});
  const layer=layers.get(key);
  if(c.status==='structural'){
   if(c.kind==='separator'){layer.current=null;layer.separatorPending=true;}
   continue;
  }
  // A new outcome block begins after a separator, a different section or
  // heightening heading, or after the preceding block returns to base text.
  const scopeKey=JSON.stringify([c.scope.heightened??null,c.scope.section??null,c.scope.degree?'outcomes':'ordinary',c.scope.list??null]);
  if(layer.current?.scopeKey!==scopeKey){
   layer.current={scopeKey,...(layer.separatorPending?{separatorBefore:true}:{}),section:c.scope.section??null,heightened:c.scope.heightened??null,list:c.scope.list??null,kind:c.scope.degree?'outcomes':'ordinary',clauses:[],branches:{},unresolved:[]};
   layer.segments.push(layer.current);layer.separatorPending=false;
  }
  const segment=layer.current,link=ref(c,index);
  if(c.status==='candidate'){
   candidateCount++;
   inspectSteps(c.steps??[]);
   for(const id of c.requires??[]){if(!registry.has(id))throw Error('Unregistered clause requirement '+id);needs.add(id);}
   const comparison=c.parserComparison?.status;
   if(comparison==='different-operations-review')gaps.add('parser-disagreement-review');
   const candidate={...link,family:c.family,steps:c.steps??[],...(comparison?{parserComparison:comparison}: {}),...(c.directTranslation?.role?{componentRole:c.directTranslation.role,directTranslationId:c.directTranslation.id}:{})};
   if(c.scope.degree){
    if(!degrees.includes(c.scope.degree))throw Error('Invalid outcome degree '+c.scope.degree);
    (segment.branches[c.scope.degree]??=[]).push(candidate);
   }else segment.clauses.push(candidate);
  }else{
   unresolvedCount++;
   const fragments=c.partial?.segments?.filter(s=>s.status==='candidate-fragment')??[];
   fragmentCount+=fragments.length;
   for(const f of fragments)inspectSteps(f.steps??[]);
   segment.unresolved.push({...link,degree:c.scope.degree??null,kind:c.kind,fragmentCount:fragments.length});
  }
 }
 let fourDegreeBlocks=0,incompleteDegreeBlocks=0,sections=0;
 const resultLayers=[...layers.values()].map(l=>{
  for(const s of l.segments){
   sections++;
   if(s.kind==='outcomes'){
    const explicit=degrees.filter(d=>s.branches[d]?.length||s.unresolved.some(x=>x.degree===d));
    s.explicitDegrees=explicit;s.missingDegrees=degrees.filter(d=>!explicit.includes(d));
    s.coveredDegrees=degrees.filter(d=>s.branches[d]?.length&&!s.unresolved.some(x=>x.degree===d));
    if(s.coveredDegrees.length===4)fourDegreeBlocks++;
    else{incompleteDegreeBlocks++;gaps.add('outcome-coverage-review');}
    // No implied default: an omitted critical-success result might be
    // inherited from a basic save or another paragraph, not an empty effect.
    s.checkBinding='source-check-and-role-review';
    gaps.add('outcome-check-binding');
   }
   if(s.list)gaps.add('list-selection-or-order-review');
   if(s.heightened)gaps.add('rank-patch-binding-review');
   if(s.unresolved.length)gaps.add('unresolved-source-span');
  }
  const {current,separatorPending,...out}=l;return out;
 });
 const rules=row.structuredRuleReview??[],profiles=row.profiles??[];
 const ruleCount=rules.filter(r=>r.status!=='disabled').length,ruleLowered=rules.filter(r=>r.status==='lowered').length;
 const supplements=rules.filter(r=>r.supplement);
 const mechanicalSupplements=supplements.filter(r=>r.supplement.coverage!=='presentation-source-declaration');
 const partialSupplements=mechanicalSupplements.filter(r=>r.supplement.coverage==='partial-source-declaration');
 const supplementalRules=supplements.map(r=>({id:r.id??null,index:r.index??null,key:r.key??null,family:r.supplement.family,coverage:r.supplement.coverage,bindings:r.supplement.bindings??[]}));
 for(const r of supplements){
  inspectSteps(r.supplement.steps??[]);
  for(const id of r.supplement.requirements??[]){if(!registry.has(id))throw Error('Unregistered supplemental requirement '+id);needs.add(id);}
  for(const binding of r.supplement.bindings??[])bindings.add('structured-supplement:'+binding);
 }
 if(supplements.length)gaps.add('structured-supplement-binding-review');
 if(partialSupplements.length)gaps.add('structured-supplement-incomplete');
 const profileCandidates=profiles.filter(p=>p.status==='structured-candidate').length;
 if(ruleLowered<ruleCount)gaps.add('structured-rule-review');
 if(profiles.some(p=>p.status==='blocked'))gaps.add('rank-profile-review');
 if(row.variantProseErrors?.length)gaps.add('rank-materialization-review');
 if(row.localizationLinks?.length)gaps.add('localized-instance-binding-review');
 if(bindings.size)gaps.add('explicit-binding-review');
 // Cross-evidence arbitration is essential: these may be duplicate ways
 // of specifying one effect, not separate operations.
 const lanes=[candidateCount>0,ruleLowered>0||mechanicalSupplements.length>0,profileCandidates>0,!!row.strikeSource].filter(Boolean).length;
 if(lanes>1)gaps.add('cross-source-effect-arbitration');
 const represented=candidateCount>0||ruleLowered>0||mechanicalSupplements.length>0||profileCandidates>0||!!row.strikeSource;
 const status=!represented?'no-composition-candidate':unresolvedCount||ruleLowered<ruleCount?'partial-source-review':'represented-source-review';
 return {status,executable:false,verified:false,entryEvidence:sourceEntryEvidence(row,clauses),layers:resultLayers,supplementalRules,coverage:{candidateCount,unresolvedCount,fragmentCount,descriptiveCount,sections,fourDegreeBlocks,incompleteDegreeBlocks,ruleCount,ruleLowered,mechanicalSupplements:mechanicalSupplements.length,partialSupplements:partialSupplements.length,presentationSupplements:supplements.length-mechanicalSupplements.length,profileCandidates},requirements:sorted(needs),bindings:sorted(bindings),gaps:sorted([...gaps,'source-and-runtime-authority-review'])};
}
export function makeCompositionCensus(){
 const statuses={},gaps={},groups=new Map(),entryLanes={};let entryEvidenceRows=0,multiEvidenceRecords=0;let records=0,completeOutcomeBlocks=0,partialOutcomeBlocks=0,mechanicalSupplements=0,partialSupplements=0,presentationSupplements=0;
 return {
  add(row,plan,low){
   const evidence=plan.entryEvidence?.evidence??[];
   entryEvidenceRows+=evidence.length;
   if(new Set(evidence.map(e=>e.lane)).size>1)multiEvidenceRecords++;
   for(const e of evidence)entryLanes[e.lane]=(entryLanes[e.lane]??0)+1;
   records++;statuses[plan.status]=(statuses[plan.status]??0)+1;
   completeOutcomeBlocks+=plan.coverage.fourDegreeBlocks;partialOutcomeBlocks+=plan.coverage.incompleteDegreeBlocks;
   mechanicalSupplements+=plan.coverage.mechanicalSupplements;partialSupplements+=plan.coverage.partialSupplements;presentationSupplements+=plan.coverage.presentationSupplements;
   for(const gap of plan.gaps){
    if(!gaps[gap])gaps[gap]={records:0,groups:new Set(),lowGroups:new Set()};
    const g=gaps[gap];g.records++;g.groups.add(row.reviewKey);if(low)g.lowGroups.add(row.reviewKey);
   }
   if(!groups.has(row.reviewKey))groups.set(row.reviewKey,new Set());
   groups.get(row.reviewKey).add(plan.status);
  },
  finish(){
   const groupStatuses={};
   for(const s of groups.values()){
    const key=s.size===1?[...s][0]:'mixed-instance-review';
    groupStatuses[key]=(groupStatuses[key]??0)+1;
   }
   return {records,statuses,groupStatuses,entryEvidenceRows,multiEvidenceRecords,entryLanes,completeOutcomeBlocks,partialOutcomeBlocks,mechanicalSupplements,partialSupplements,presentationSupplements,gaps:Object.entries(gaps).map(([id,g])=>({id,records:g.records,groups:g.groups.size,lowGroups:g.lowGroups.size})).sort((a,b)=>b.lowGroups-a.lowGroups||b.groups-a.groups||a.id.localeCompare(b.id))};
  }
 };
}
