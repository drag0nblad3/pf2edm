import type { FeatRuleChoice } from '../../../types/pf2e';
import type { RuleIssue, RuleSource } from './contracts';
import type { RuntimeSource } from './runtimeOwnership';
import type { StampedRuntimeSource } from './reviewedRollProjection';
import type { AcquiredChoice } from '../integration/reviewedChoiceSelections';
import { expandGrantGraph, type GrantSource } from '../imports/grantGraph';

export interface ReviewedGrantTarget {
 readonly documentId:string;
 readonly fingerprint:string;
 /** Exact or independently adjudicated compiler dependency edge, not a name. */
 readonly referenceId:string;
 readonly identity:'exact-id'|'reviewed-name'|'upstream-compiled-name';
}
export interface ReviewedChoiceDefinition {
 readonly occurrenceId:string;
 readonly rawFingerprint:string;
 readonly flag:string;
 readonly alternatives:readonly {value:FeatRuleChoice['value'];target?:ReviewedGrantTarget}[];
}
export interface ReviewedGrantEdge {
 readonly occurrenceId:string;
 readonly rawFingerprint:string;
 readonly minLevel:number;
 /** Only derived, nonduplicate ownership is supported. Explicit manual
  * deletion, detachment, reassignment and copy semantics are not modeled. */
 readonly lifecycle:'derived-cascade-no-duplicates';
 readonly target:ReviewedGrantTarget|{choiceOccurrenceId:string};
}
export interface ReviewedGrantDocument {
 readonly source:RuleSource;
 readonly revision:string;
 readonly fingerprint:string;
 readonly reviewId:string;
 /** Independently reviewed inventory, including non-rule relationships. */
 readonly inventoryComplete:true;
 readonly choices:readonly ReviewedChoiceDefinition[];
 readonly edges:readonly ReviewedGrantEdge[];
}
export interface GrantOwnershipPath {
 readonly acquisitionId:string;
 readonly documents:readonly string[];
}
export interface ReviewedGrantedSource extends StampedRuntimeSource {
 readonly paths:readonly GrantOwnershipPath[];
}
export interface ReviewedGrantInventory {
 readonly grants:readonly ReviewedGrantedSource[];
 readonly issues:readonly RuleIssue[];
}
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const hash=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const unique=(xs:readonly string[])=>xs.every(text)&&new Set(xs).size===xs.length;
const scalar=(v:unknown):v is FeatRuleChoice['value']=>text(v)||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v);
const occurrence=(id:string,doc:string)=>id.startsWith(doc+'/rule:')&&/^(0|[1-9][0-9]*)$/.test(id.slice(doc.length+6));
const validTarget=(t:ReviewedGrantTarget)=>!!t&&text(t.documentId)&&hash(t.fingerprint)&&text(t.referenceId)&&
 ['exact-id','reviewed-name','upstream-compiled-name'].includes(t.identity);
/** Recompute the narrow, reviewed grant projection through the existing native
 * grant graph. Each root is expanded independently so per-acquisition choices
 * cannot leak across duplicate roots. Shared derived targets retain identity
 * until their last path disappears. No mutations, grants to inventory, or
 * activation; unresolved dependencies block the whole projection. */
export function projectReviewedGrantInventory(ownerId:string,level:number,roots:readonly StampedRuntimeSource[],
 choices:readonly AcquiredChoice[],catalog:readonly ReviewedGrantDocument[]):ReviewedGrantInventory{
 const issues:RuleIssue[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 const reject=():ReviewedGrantInventory=>({grants:[],issues});
 if(!text(ownerId)||!Number.isSafeInteger(level)||level<1||level>20||
   !unique(catalog.map(d=>d.source.id))||catalog.length>4096){
  fail('invalid-grant-inventory',ownerId,'Exact owner, level and unique reviewed catalog required');return reject();
 }
 const byId=new Map(catalog.map(d=>[d.source.id,d]));
 const acquired=new Map<string,{doc:ReviewedGrantDocument;paths:GrantOwnershipPath[]}>();
 const seen=new Set<string>();
 const activeRoots=roots.filter(r=>r.acquisition.ownerId===ownerId&&r.acquisition.activation==='active');
 if(!unique(activeRoots.map(r=>r.acquisition.documentId))){
  fail('duplicate-root-document',ownerId,'Repeated acquired document semantics need separate review');return reject();
 }
 for(const stamp of roots){
  const a=stamp.acquisition;
  if(a.ownerId!==ownerId)continue;
  if(!text(a.instanceId)||seen.has(a.instanceId)||a.kind!=='intrinsic'||!['active','inactive'].includes(a.activation)){
   fail('invalid-grant-root',a.instanceId,'Invalid, duplicate or unresolved intrinsic acquisition');continue;
  }
  seen.add(a.instanceId);
  if(a.activation==='inactive')continue;
  const root=byId.get(a.documentId);
  if(!root||root.revision!==stamp.revision||root.fingerprint!==stamp.fingerprint){
   fail('stale-grant-root',a.documentId,'Exact acquired document stamp required');continue;
  }
  const rootChoices=choices.filter(c=>c.ownerId===ownerId&&c.acquisitionId===a.instanceId);
  const resolved=new Map<string,ReviewedGrantTarget|undefined>();
  const graph=new Map<string,GrantSource>();
  const queue=[root.source.id];
  for(let i=0;i<queue.length;i++){
   const id=queue[i];if(graph.has(id))continue;
   const doc=byId.get(id);
   if(!doc||doc.revision!==stamp.revision||!hash(doc.fingerprint)||!text(doc.reviewId)||doc.inventoryComplete!==true||
     !text(doc.source.origin)||!text(doc.source.name)||!['class','feat'].includes(doc.source.kind)||
     !Array.isArray(doc.edges)||!Array.isArray(doc.choices)||
     !unique([...doc.edges.map(e=>e.occurrenceId),...doc.choices.map(c=>c.occurrenceId)])||
     !unique(doc.choices.map(c=>c.flag))){
    fail('invalid-grant-document',id,'Complete pinned reviewed grant document required');break;
   }
   if(id!==a.documentId&&doc.choices.length){
    fail('nested-choice-unsupported',id,'Granted source requires its own independently acquired selection');break;
   }
   if(id===a.documentId){
    if(rootChoices.length!==doc.choices.length||!unique(rootChoices.map(c=>c.occurrenceId))){
     fail('incomplete-grant-choices',id,'Every root choice requires one confirmed selection');break;
    }
    for(const choice of doc.choices){
     const selected=rootChoices.find(c=>c.occurrenceId===choice.occurrenceId);
     if(!occurrence(choice.occurrenceId,id)||!hash(choice.rawFingerprint)||!Array.isArray(choice.alternatives)||!choice.alternatives.length||
       choice.alternatives.some((v:ReviewedChoiceDefinition['alternatives'][number])=>!scalar(v.value)||v.target!==undefined&&!validTarget(v.target))||
       new Set(choice.alternatives.map((v:ReviewedChoiceDefinition['alternatives'][number])=>JSON.stringify(v.value))).size!==choice.alternatives.length||
       !selected||selected.documentId!==id||selected.rawFingerprint!==choice.rawFingerprint){
      fail('invalid-grant-choice',choice.occurrenceId,'Exact reviewed choice definition and decision required');continue;
     }
     const match=choice.alternatives.find((v:ReviewedChoiceDefinition['alternatives'][number])=>v.value===selected.value);
     if(!match){fail('invalid-grant-choice-value',choice.occurrenceId,'Selection is not an explicit alternative');continue;}
     resolved.set(choice.occurrenceId,match.target);
    }
   }
   const edges:GrantSource['grants'][number][]=[];
   for(const edge of doc.edges){
    if(!occurrence(edge.occurrenceId,id)||!hash(edge.rawFingerprint)||!Number.isSafeInteger(edge.minLevel)||edge.minLevel<0||
      edge.lifecycle!=='derived-cascade-no-duplicates'||!edge.target){
     fail('unsupported-grant-edge',edge.occurrenceId,'Only reviewed literal, level-gated derived grants supported');continue;
    }
    const target='choiceOccurrenceId'in edge.target?(id===a.documentId?resolved.get(edge.target.choiceOccurrenceId):undefined):edge.target;
    if(!target||!validTarget(target)){
     fail('unbound-grant-target',edge.occurrenceId,'Pinned direct target or selected exact reference required');continue;
    }
    const targetDoc=byId.get(target.documentId);
    if(!targetDoc||targetDoc.fingerprint!==target.fingerprint||targetDoc.revision!==stamp.revision){
     fail('stale-grant-target',edge.occurrenceId,'Target revision or fingerprint mismatch');continue;
    }
    if(level>=edge.minLevel){
     if(edges.some(e=>e.targetId===target.documentId)){
      fail('duplicate-grant-target',edge.occurrenceId,'Multiple same-parent grant occurrences require explicit semantics');continue;
     }
     edges.push({id:edge.occurrenceId,targetId:target.documentId,minLevel:edge.minLevel});
     if(queue.length>=4096){fail('grant-budget',id,'Grant expansion exceeds reviewed bound');break;}
     queue.push(target.documentId);
    }
   }
   graph.set(id,{id,name:doc.source.name,source:doc.source,kind:doc.source.kind==='class'?'class':'feat',grants:edges});
   if(issues.length)break;
  }
  if(issues.length)continue;
  try{
   const expanded=expandGrantGraph(ownerId,[{sourceId:a.documentId,level}],[...graph.values()]);
   issues.push(...expanded.issues);
   for(const grant of expanded.grants){
    if(grant.sourceId===a.documentId)continue;
    if(activeRoots.some(r=>r.acquisition.documentId===grant.sourceId)){
     fail('intrinsic-grant-overlap',grant.sourceId,'Already acquired target requires native overlap review');continue;
    }
    const entry=acquired.get(grant.sourceId)??{doc:byId.get(grant.sourceId)!,paths:[]};
    entry.paths.push(...grant.paths.map(documents=>({acquisitionId:a.instanceId,documents})));
    acquired.set(grant.sourceId,entry);
   }
  }catch(e){fail('grant-expansion-failed',a.documentId,e instanceof Error?e.message:String(e));}
 }
 if(choices.some(c=>c.ownerId===ownerId&&!activeRoots.some(r=>r.acquisition.instanceId===c.acquisitionId&&r.acquisition.documentId===c.documentId)))
  fail('orphan-grant-choice',ownerId,'Choice has no active reviewed acquisition');
 if(issues.length)return reject();
 return {issues,grants:[...acquired].sort(([a],[b])=>a.localeCompare(b)).map(([id,{doc,paths}])=>({
   acquisition:{ownerId,instanceId:JSON.stringify(['reviewed-grant',ownerId,id]),documentId:id,kind:'grant',activation:'active'} as RuntimeSource,
   revision:doc.revision,fingerprint:doc.fingerprint,paths:paths.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))),
 }))};
}
