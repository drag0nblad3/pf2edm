// Review-only intrinsic feat suppression inventory for Agent A.
// Retain exact non-rule path IDs, never fabricate GrantItem occurrences.
import {targetShape} from './foundry-grant-handoff.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const feat=d=>d&&!d.parentId&&d.type==='feat'&&d.id.startsWith('feats:');
export function collectSuppressionSource(record){
 if(record.type!=='feat'||!Object.hasOwn(record.system?.subfeatures??{},'suppressedFeatures'))return undefined;
 return {value:record.system.subfeatures.suppressedFeatures};
}
export function buildSuppressionReviewIndex(documents,dependencies,sources){
 const docs=new Map(documents.map(d=>[d.id,d])),byEdge=new Map(dependencies.map(e=>[e.id,e]));
 const ids=new Set(sources.keys()),terminals=new Set();
 for(const e of dependencies.filter(e=>e.kind==='suppressed-feature')){
  ids.add(e.sourceId);if(feat(docs.get(e.targetId)))terminals.add(e.targetId);
 }
 for(const id of terminals)ids.add(id);
 const out=[];
 for(const id of [...ids].sort(cmp)){
  const d=docs.get(id);
  if(!d)throw Error('Missing suppression source: '+id);
  const raw=sources.get(id),value=raw?.value??[];
  const issues=[],relationships=[];
  if(!feat(d)||!hash(d.archiveFingerprint))issues.push({code:'unsupported-suppression-root'});
  if(raw&&!Array.isArray(raw.value))issues.push({code:'malformed-suppression-inventory'});
  const seen=new Set(),consumed=new Set();
  if(Array.isArray(value))for(const [i,reference] of value.entries()){
   const path=['system','subfeatures','suppressedFeatures',i],relationshipId=id+'/relationship:'+JSON.stringify(path);
   const e=byEdge.get(relationshipId);
   const target=feat(d)&&e?.kind==='suppressed-feature'&&e.sourceId===id&&e.reference===reference&&
    JSON.stringify(e.path)===JSON.stringify(path)&&feat(docs.get(e.targetId))?targetShape(e,d,docs):null;
   if(!target){issues.push({relationshipId,code:!feat(d)||e?.targetId&&!feat(docs.get(e.targetId))?'unsupported-suppression-source-scope':'unresolved-suppression-target'});continue;}
   if(target.documentId===id||seen.has(target.documentId))issues.push({relationshipId,code:'self-or-duplicate-suppression-target'});
   seen.add(target.documentId);consumed.add(relationshipId);
   relationships.push({relationshipId,target});
  }
  for(const edgeId of d.dependencyIds){
   if(byEdge.get(edgeId)?.kind==='suppressed-feature'&&!consumed.has(edgeId))issues.push({relationshipId:edgeId,code:'unmatched-suppression-reference'});
  }
  out.push({id,revision:d.revision,fingerprint:d.sourceFingerprint,
   status:issues.length?'blocked':'suppression-shape-review',relationships,issues,
   rawInventory:raw?raw.value:[],inventoryComplete:false,
   reviewRequired:['complete-suppression-inventory','intrinsic-acquisition','acyclic-active-graph','source-prose','native-overlap','suppressed-descendant-semantics']});
 }
 return out;
}
export function buildSuppressionHandoff(doc,entry,binding){
 if(!feat(doc)||!entry||!binding||entry.id!==doc.id||entry.revision!==doc.revision||
  entry.fingerprint!==doc.sourceFingerprint||binding.sourceFingerprint!==doc.sourceFingerprint||!hash(doc.sourceFingerprint)||
  entry.status!=='suppression-shape-review'||entry.issues.length)
  return {status:'blocked',code:'stale-or-blocked-suppression-root'};
 return {status:'native-suppression-shape-review',draft:{documentId:doc.id,revision:doc.revision,fingerprint:doc.sourceFingerprint,
  relationships:entry.relationships},inventoryComplete:false,reviewRequired:entry.reviewRequired};
}
