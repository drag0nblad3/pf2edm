// Exact literal RollOption producer census and predicate demand join.
// Archive presence is not an active producer, domain match, or truth value.
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const literal=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
const ordered=x=>[...new Set(x)].sort(cmp);
const simpleFields=new Set(['key','option','domain','toggleable','predicate','ignored','label','value']);
export function reviewOptionDependencies(sourceIds,occurrences,{verify,closures=[]}){
 const scope=new Set(sourceIds),demands=[],required=new Set(),producerIndex=new Map(),producerRows=[];
 const summary={activeLiteralProducers:0,dynamicOrMalformedProducers:0,disabledProducers:0,otherPotentialProducerOccurrences:0};
 const closureByDoc=new Map();
 for(const c of closures)for(const id of c.documentIds){
  const set=closureByDoc.get(id)??new Set();set.add(c.rootId);closureByDoc.set(id,set);
 }
 for(const row of occurrences){
  const r=row.raw;
  if(!scope.has(row.sourceId)||r?.ignored===true||!Object.hasOwn(r??{},'predicate'))continue;
  verify(row);
  const p=row.syntax?.predicate;
  const options=p?.status==='syntax-only'?ordered(p.requiredOptions??[]):[];
  const numericDomains=p?.status==='syntax-only'?ordered(p.requiredNumericDomains??[]):[];
  for(const option of options)required.add(option);
  demands.push({sourceId:row.sourceId,occurrenceId:row.id,rawFingerprint:row.rawFingerprint,index:row.index,family:row.key,
   predicate:p??{status:'blocked',code:'missing-predicate-syntax'},options,numericDomains});
 }
 for(const row of occurrences){
  const r=row.raw;
  if(r?.key!=='RollOption'){
   if(r?.ignored!==true&&(r?.key==='ChoiceSet'&&Object.hasOwn(r,'rollOption')||r?.key==='ActiveEffectLike'&&typeof r.path==='string'&&r.path.includes('rollOptions')))summary.otherPotentialProducerOccurrences++;
   continue;
  }
  if(r.ignored===true){summary.disabledProducers++;continue;}
  if(!literal(r.option)||r.ignored!==undefined&&r.ignored!==false){summary.dynamicOrMalformedProducers++;continue;}
  summary.activeLiteralProducers++;
  if(!required.has(r.option))continue;
  const source=verify(row),issues=[];
  if(!Object.keys(r).every(k=>simpleFields.has(k)))issues.push('extended-option-fields');
  if(r.domain===undefined)issues.push('domain-default-review');
  else if(!literal(r.domain))issues.push('dynamic-or-invalid-domain');
  if(r.toggleable!==undefined&&typeof r.toggleable!=='boolean'||r.value!==undefined&&typeof r.value!=='boolean')issues.push('unsupported-option-state');
  if(r.toggleable===true)issues.push('explicit-toggle-state-required');
  if(r.value===false)issues.push('false-initial-value');
  if(r.predicate!==undefined&&(!Array.isArray(r.predicate)||r.predicate.length))issues.push('producer-predicate-required');
  if(row.reviewOperation?.status!=='lowered-review')issues.push('producer-operation-not-lowered');
  const producer={source,occurrenceId:row.id,index:row.index,rawFingerprint:row.rawFingerprint,option:r.option,domain:r.domain??null,
   raw:r,issues,status:issues.length?'producer-context-review':'literal-producer-shape-review'};
  producerRows.push(producer);
  const list=producerIndex.get(r.option)??[];list.push(producer);producerIndex.set(r.option,list);
 }
 const consumers=demands.sort((a,b)=>cmp(a.occurrenceId,b.occurrenceId)).map(d=>{
  const ownRoots=closureByDoc.get(d.sourceId)??new Set();
  const requirements=d.options.map(option=>{
   const matches=(producerIndex.get(option)??[]).map(p=>{
    const sharedClosureRoots=ordered([...(closureByDoc.get(p.source.id)??[])].filter(id=>ownRoots.has(id)));
    const relation=p.occurrenceId===d.occurrenceId?'self-producer':p.source.id===d.sourceId?p.index<d.index?'same-source-earlier':'same-source-later':sharedClosureRoots.length?'shared-literal-closure':'other-archive-source';
    return {occurrenceId:p.occurrenceId,relation,sharedClosureRoots};
   }).sort((a,b)=>cmp(a.occurrenceId,b.occurrenceId));
   return {option,status:matches.length?'literal-producer-candidates':'no-literal-producer-observed',matches};
  });
  return {...d,requirements,status:d.predicate.status!=='syntax-only'?'predicate-syntax-blocked':requirements.some(x=>!x.matches.length)||d.numericDomains.length?'context-requirements-unresolved':'context-review-required',inventoryComplete:false};
 });
 const optionRequirements=consumers.flatMap(c=>c.requirements);
 return {consumers,producers:producerRows.sort((a,b)=>cmp(a.occurrenceId,b.occurrenceId)),inventoryComplete:false,
  requires:['authoritative-owner-and-source-lifetime','native-option-producer-inventory','domain-and-phase','selection-and-toggle-state','numeric-fact-provider','absence-and-negation-semantics','independent-verification'],
  summary:{...summary,consumers:consumers.length,syntaxBlocked:consumers.filter(c=>c.status==='predicate-syntax-blocked').length,distinctOptions:required.size,
   matchingProducers:producerRows.length,optionRequirements:optionRequirements.length,matchedRequirements:optionRequirements.filter(r=>r.matches.length).length,
   unmatchedRequirements:optionRequirements.filter(r=>!r.matches.length).length,numericRequirements:consumers.reduce((n,c)=>n+c.numericDomains.length,0),runtimeBound:0,executable:0,verified:0}};
}
