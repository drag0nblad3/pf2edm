// Review-only action contexts. This is not a live action dispatcher or a
// source of acquisition evidence. The four routes below are the existing
// native resolveContextualFeatCheck callers, not inferred Foundry actions.
import assert from 'node:assert/strict';
import {buildNativeHandoff} from '../../scripts/foundry-native-handoff.mjs';
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
export const actionRoutes=Object.freeze({
 climb:['athletics'],
 'tumble-through':['acrobatics'],
 escape:['acrobatics','athletics','attack'],
 aid:[...skills,'attack']
});
const actions=Object.keys(actionRoutes).sort(),actionOptions=actions.map(a=>'action:'+a);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function actionScopeEvidence(action,selector){
 if(!Object.hasOwn(actionRoutes,action)||!actionRoutes[action].includes(selector))return null;
 return {actionId:'reviewed-check:'+action,selector,knownOptions:actionOptions,activeOptions:['action:'+action]};
}
function actionBinding(doc,row,action,selector){
 const scope=actionScopeEvidence(action,selector);
 if(!scope)return null;
 const rawSelectors=Array.isArray(row.raw.selector)?row.raw.selector:[row.raw.selector];
 // Native contextual checks use these exact selectors. Only map the generic
 // check domain in this explicit action scope. Do not generalize to all rolls.
 const map=new Map([...skills,'attack'].map(s=>[s,[s]]));
 map.set('attack-roll',['attack']);map.set('skill-check',skills);
 map.set('check',[selector]);
 if(!rawSelectors.every(s=>map.has(s)))return null;
 const current=selector==='attack'?['check','attack','attack-roll']:['check','skill-check',selector];
 if(!rawSelectors.some(s=>current.includes(s)))return null;
 // A generic check may only become the trusted concrete roll selector.
 return {sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,selectors:map,rollSelector:selector,options:new Map(actionOptions.map(o=>[o,o])),numericFacts:new Map(),contextualFacts:new Map([['@actor.level','self:level']])};
}
export function compileActionReviewBatch(archive,report){
 assert.equal(archive.manifest.revision,report.revision);
 const docs=new Map(report.documents.map(d=>[d.id,d])),rows=new Map(report.occurrences.map(r=>[r.id,r]));
 const output=[],gaps=[],unsupportedActions=new Map();
 const note=(option,id)=>{const set=unsupportedActions.get(option)??new Set();set.add(id);unsupportedActions.set(option,set);};
 let inspected=0;
 for(const {meta,record} of archive.rules){
  if(meta.pack!=='feats'||meta.type!=='feat'||meta.parentId!==null||!Number.isSafeInteger(meta.level)||meta.level<0||meta.level>5||record.system.actionType?.value!=='passive')continue;
  const doc=docs.get(meta.id);assert.ok(doc);
  for(const [index,raw] of record.system.rules.entries()){
   if(raw.key!=='FlatModifier'||raw.ignored===true)continue;
   const row=rows.get(meta.id+'/rule:'+index);assert.ok(row);
   const options=row.syntax?.predicate?.requiredOptions??[];
   const actionPredicates=options.filter(o=>typeof o==='string'&&o.startsWith('action:'));
   if(!actionPredicates.length)continue;
   inspected++;
   for(const o of actionPredicates)if(!actionOptions.includes(o))note(o,meta.id);
   let accepted=0;const issues=new Set();
   for(const action of actions)for(const selector of actionRoutes[action]){
    if(!actionPredicates.some(o=>actionOptions.includes(o)))continue;
    const binding=actionBinding(doc,row,action,selector);
    if(!binding){issues.add('selector-or-action-not-in-provider');continue;}
    const h=buildNativeHandoff(doc,row,report.revision,binding);
    if(h.status!=='native-shape-review'){issues.add(h.code);continue;}
    // Retain all reviewed action contexts, even when predicate false; native
    // projector decides applicability. This explicitly tests exclusion.
    output.push({id:row.id+'@'+action+'@'+selector,sourceId:meta.id,occurrenceId:row.id,sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,level:meta.level,action,selector,scope:actionScopeEvidence(action,selector),handoff:h,activation:'none',acquisitionReviewRequired:true,baselineReviewRequired:true});
    accepted++;
   }
   if(!accepted)gaps.push({id:row.id,sourceId:meta.id,requiredActions:actionPredicates.sort(cmp),issues:[...issues].sort(cmp)});
  }
 }
 output.sort((a,b)=>cmp(a.id,b.id));assert.equal(new Set(output.map(x=>x.id)).size,output.length);
 return {schemaVersion:1,revision:report.revision,scope:'controlled direct action contexts; no live action binding or content activation',summary:{inspected,reviewOccurrences:new Set(output.map(x=>x.occurrenceId)).size,reviewSources:new Set(output.map(x=>x.sourceId)).size,actionSelectorBindings:output.length,blockedOccurrences:gaps.length,unsupportedActions:[...unsupportedActions].map(([option,set])=>({option,sources:set.size})).sort((a,b)=>b.sources-a.sources||cmp(a.option,b.option))},bindings:output,gaps};
}
