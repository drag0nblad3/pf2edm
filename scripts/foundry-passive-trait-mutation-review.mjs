// Native registry vocabulary/capability join; not trait dispatch or binding.
// The caller supplies the actual native registry (no mirrored vocabulary).
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const ordered=xs=>[...new Set(xs)].sort(cmp);
const scopes=new Map([
 ['weapon','weapon'],['armor','item'],['shield','item'],['equipment','item'],['consumable','item'],['treasure','item'],['backpack','item'],
 ['action','action'],['spell','spell'],['effect','effect'],['feat','feat']
]);
export function buildTraitMutationReview(setReview,{normalizeTraits,traitCapabilities,TRAIT_REGISTRY}){
 if(!Array.isArray(setReview?.records)||setReview.summary?.runtimeBound!==0||setReview.summary.executable!==0||setReview.summary.verified!==0||
  typeof normalizeTraits!=='function'||typeof traitCapabilities!=='function'||!(TRAIT_REGISTRY instanceof Map))throw Error('Invalid trait review input');
 const records=[],ids=new Set(),capabilityIndex=new Map();
 for(const r of setReview.records){
  if(ids.has(r.id))throw Error('Duplicate set occurrence '+r.id);ids.add(r.id);
  if(r.shape.property!=='traits')continue; // Other tags are not native traits.
  if(!Array.isArray(r.rootIds)||!r.rootIds.length||new Set(r.rootIds).size!==r.rootIds.length)throw Error('Invalid trait root inventory '+r.id);
  const scope=scopes.get(r.shape.selection.itemType)??null;
  const base={id:r.id,source:r.source,rawFingerprint:r.rawFingerprint,rootIds:r.rootIds,property:'traits',mode:r.shape.mode,
   token:r.shape.value,sourceItemType:r.shape.selection.itemType,scope,selection:r.shape.selection};
  if(r.shape.status!=='literal-item-set-source-review'||!scope){
   records.push({...base,status:'blocked',issues:r.shape.status!=='literal-item-set-source-review'?[...r.shape.issues]:['unmapped-native-trait-scope'],capabilities:[]});continue;
  }
  const set=normalizeTraits([r.shape.value],scope),t=set.inputs[0];
  if(t?.status!=='recognized'||set.conflicts.length){
   records.push({...base,status:'blocked',issues:['registry:'+String(t?.status??'missing-trait')],normalized:t??null,capabilities:[]});continue;
  }
  const definition=TRAIT_REGISTRY.get(t.id);
  if(!definition)throw Error('Missing recognized trait definition '+t.id);
  const capabilities=traitCapabilities(set).map(x=>({...x,transition:r.shape.mode==='add'?'membership-add-review':'membership-remove-review'}));
  // Include capabilities intentionally excluded by source scope, without
  // suggesting that a feat/item tag itself dispatches an effect.
  const excludedDefinitionCapabilities=definition.capabilities.filter(x=>!capabilities.some(c=>c.id===x.id&&c.trait===t.id));
  for(const cap of capabilities){
   const k=JSON.stringify([cap.id,cap.scope,cap.owner,cap.transition]),entry=capabilityIndex.get(k)??{id:cap.id,scope:cap.scope,owner:cap.owner,transition:cap.transition,roots:new Set(),occurrences:new Set()};
   for(const id of r.rootIds)entry.roots.add(id);entry.occurrences.add(r.id);capabilityIndex.set(k,entry);
  }
  records.push({...base,status:'registry-vocabulary-review',normalized:t,category:definition.category,
   impliedTraits:set.active.filter(a=>a.impliedBy).map(a=>({id:a.id,impliedBy:a.impliedBy})),capabilities,excludedDefinitionCapabilities,issues:[],
   requires:['actual-selected-item-and-scope','fresh-native-complete-trait-set','parameter-and-implication-conflict-review','predicate-context-and-lifecycle','explicit-dispatch-phase-handler-binding','native-overlap-and-removal','source-prose-and-independent-verification']});
 }
 records.sort((a,b)=>cmp(a.id,b.id));
 const good=records.filter(r=>r.status==='registry-vocabulary-review');
 const capabilityRequirements=[...capabilityIndex.values()].map(x=>({id:x.id,scope:x.scope,owner:x.owner,transition:x.transition,rootIds:ordered(x.roots),occurrenceIds:ordered(x.occurrences),uniqueRoots:x.roots.size,uniqueOccurrences:x.occurrences.size})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(JSON.stringify(a),JSON.stringify(b)));
 const unresolved=new Map();
 for(const r of records)for(const issue of r.issues){const ids=unresolved.get(issue)??new Set();for(const id of r.rootIds)ids.add(id);unresolved.set(issue,ids);}
 return {revision:setReview.revision,scope:'Native trait vocabulary and scoped capability requirements only; no dispatch, complete root or execution credit',
  records,capabilityRequirements,summary:{traitOccurrences:records.length,recognizedOccurrences:good.length,recognizedAffectedRoots:ordered(good.flatMap(r=>r.rootIds)).length,
   capabilityRequirements:capabilityRequirements.length,classificationOccurrences:good.filter(r=>r.category==='classification').length,
   excludedScopeOccurrences:good.filter(r=>r.excludedDefinitionCapabilities.length).length,
   unresolved:[...unresolved].map(([code,ids])=>({code,uniqueRoots:ids.size})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(a.code,b.code)),runtimeBound:0,executable:0,verified:0}};
}
