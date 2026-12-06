import type { RuleIssue } from '../core/contracts';
import { equalJson, isJson, isRecord } from '../core/predicates';
import type { ReviewedGrantDocument, ReviewedGrantEdge, ReviewedGrantTarget } from '../core/reviewedGrantInventory';
import { bindReviewedProgressionEdges, type ProgressionReviewPacket, type ReviewedProgressionApproval } from './reviewedProgressionGrants';
import { characterSourceRevision } from '../../characterSourceFacts';
import { bindReviewedOwnedChoiceRoot, ownedChoiceRequirements, type CompilerOwnedChoiceRootHandoff, type ReviewedOwnedChoiceRootApproval } from './reviewedOwnedChoiceManifest';

/** Exact review-only output of B's buildGrantHandoff. It intentionally lacks
 * inventoryComplete:true and a reviewId. Runtime never imports the compiler
 * or a whole raw archive; a trusted reviewer supplies the selected manifest. */
export type GrantDraft=Omit<ReviewedGrantDocument,'inventoryComplete'|'reviewId'>;
export interface CompilerGrantHandoff {
 readonly status:'native-grant-shape-review';
 readonly draft:GrantDraft;
 readonly inventoryComplete:false;
 readonly reviewRequired:readonly string[];
 readonly siblingIds:readonly string[];
 readonly otherDependencyIds:readonly string[];
}
/** B's distinct combined root packet. It cannot be accepted as a literal
 * handoff, nor can its structuredEdges independently authorize acquisition. */
export interface CompilerProgressionRootHandoff {
 readonly status:'native-progression-root-shape-review';
 readonly literalDraft:GrantDraft;
 readonly progressionPacket:ProgressionReviewPacket;
 readonly structuredEdges:readonly ReviewedGrantEdge[];
 readonly inventoryComplete:false;
 readonly reviewRequired:readonly string[];
 readonly siblingIds:readonly string[];
 readonly otherDependencyIds:readonly string[];
}
export interface ReviewedGrantManifestApproval {
 readonly documentId:string;
 readonly revision:string;
 readonly fingerprint:string;
 readonly reviewId:string;
 /** Independent reviewed complete normalized payload, not a value copied
  * from an untrusted save or accepted merely because the source hash matches. */
 readonly expectedDraft:GrantDraft;
 readonly reviewedSiblingIds:readonly string[];
 readonly reviewedDependencyIds:readonly string[];
 readonly satisfiedRequirements:readonly string[];
 /** Required exclusively for a structured progression root. */
 readonly progressionApproval?:ReviewedProgressionApproval;
 readonly ownedChoiceApproval?:ReviewedOwnedChoiceRootApproval;
}
export interface ReviewedGrantManifestResult {
 readonly catalog:readonly ReviewedGrantDocument[];
 readonly issues:readonly RuleIssue[];
}
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const MAX=4096;
const requirements=['complete-root-inventory','grant-lifecycle-and-level','source-prose','choice-decision','ownership','native-overlap','dependency-root-review'];
const progressionRequirements=[...requirements,'independent-progression-schedule-approval','combined-grant-root-and-target-review'];
const ownedRequirements=[...requirements,...ownedChoiceRequirements];
export type AcquisitionHandoff=CompilerGrantHandoff|CompilerProgressionRootHandoff|CompilerOwnedChoiceRootHandoff;
const sameList=(a:unknown,b:unknown):boolean=>Array.isArray(a)&&Array.isArray(b)&&a.length<=MAX&&b.length===a.length&&
 Array.from(a).every(text)&&Array.from(b).every(text)&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x));
const sameDraft=(a:unknown,b:unknown):boolean=>isJson(a)&&isJson(b)&&equalJson(a,b);
const ruleOccurrence=(id:unknown,doc:string):id is string=>text(id)&&id.startsWith(doc+'/rule:')&&/^(0|[1-9][0-9]*)$/.test(id.slice(doc.length+6));
function validDraft(d:GrantDraft):boolean{
 if(!d||!isJson(d)||!isRecord(d)||Object.keys(d).length!==5||Object.keys(d).some(k=>!['source','revision','fingerprint','choices','edges'].includes(k))||!d.source||!text(d.source.id)||!text(d.source.name)||
   !text(d.source.origin)||!d.source.origin.startsWith('foundryvtt/pf2e@'+d.revision+':')||
   !['class','feat','ancestry','basic'].includes(d.source.kind)||d.revision!==characterSourceRevision||!hash(d.fingerprint)||
   !Array.isArray(d.choices)||!Array.isArray(d.edges)||d.choices.length+d.edges.length>MAX)return false;
 const ids=new Set<string>();
 for(const row of [...d.choices,...d.edges]){
  if(!row||!ruleOccurrence(row.occurrenceId,d.source.id)||!hash(row.rawFingerprint)||ids.has(row.occurrenceId))return false;
  ids.add(row.occurrenceId);
 }
 // Compiler B's current handoff is literal-only; typed native filters and
 // structured progression require their distinct reviewed contracts.
 if(d.choices.some(c=>c.catalogFilter!==undefined||!Array.isArray(c.alternatives)||!c.alternatives.length)||
    d.edges.some(e=>e.sourcePath!==undefined))return false;
 return true;
}
function targetsOf(d:GrantDraft):readonly ReviewedGrantTarget[]|undefined{
 const targets:ReviewedGrantTarget[]=[];
 for(const choice of d.choices){
  for(const [i,a] of (choice.alternatives??[]).entries()){
   if(!isRecord(a))return undefined;
   if(a.target!==undefined){
    const t=a.target as unknown as ReviewedGrantTarget;
    const prefix=choice.occurrenceId+'/ref:';
    if(!t||!(t.referenceId===prefix+JSON.stringify(['choices',i])||
       t.referenceId===prefix+JSON.stringify(['choices',i,'value'])))return undefined;
    targets.push(t);
   }
  }
 }
 for(const edge of d.edges){
  const raw:unknown=edge.target;
  if(!isRecord(raw))return undefined;
  const target=edge.target;
  if('choiceOccurrenceId'in target){
   const id=target.choiceOccurrenceId;
   if(Object.keys(target).length!==1||!d.choices.some(c=>c.occurrenceId===id))return undefined;
  }else{
   if(target.referenceId!==(edge.sourcePath?edge.occurrenceId:edge.occurrenceId+'/ref:'+JSON.stringify(['uuid'])))return undefined;
   targets.push(target);
  }
 }
 return targets;
}
/** Bind only a selected, independently reviewed exact closed catalog.
 * Drafts alone never create trusted catalog documents, and catalog assembly
 * never creates acquisitions. Native graph validation and runtime ownership
 * reconciliation still run separately on the authoritative owner.
 */
export function assembleReviewedGrantManifest(handoffs:readonly CompilerGrantHandoff[],approvals:readonly ReviewedGrantManifestApproval[]):ReviewedGrantManifestResult{
 return assembleManifest(handoffs,approvals,false);
}
/** The combined path accepts both literal and explicitly structured roots.
 * The legacy literal-only entry point still rejects structured packets.
 * Normalize the schedule using the independently approved native binder,
 * then compare the entire combined draft to a second complete root review.
 * No synthetic occurrence, silent dependency omission or live activation. */
export function assembleReviewedAcquisitionManifest(
 handoffs:readonly AcquisitionHandoff[],
 approvals:readonly ReviewedGrantManifestApproval[]):ReviewedGrantManifestResult{
 return assembleManifest(handoffs,approvals,true);
}
function assembleManifest(handoffs:readonly AcquisitionHandoff[],
 approvals:readonly ReviewedGrantManifestApproval[],allowCombined:boolean):ReviewedGrantManifestResult{
 const fail=(code:string,ruleId:string,message:string):ReviewedGrantManifestResult=>({catalog:[],issues:[{code,ruleId,message}]});
 if(!Array.isArray(handoffs)||!Array.isArray(approvals)||handoffs.length>MAX||handoffs.length!==approvals.length)
  return fail('incomplete-grant-manifest','manifest','Every selected compiler draft needs independent review');
 const approved=new Map<string,ReviewedGrantManifestApproval>();
 for(const a of approvals){
  if(!a||!text(a.documentId)||approved.has(a.documentId)||!text(a.reviewId)||!hash(a.fingerprint)||a.revision!==characterSourceRevision||
    !(sameList(a.satisfiedRequirements,requirements)||allowCombined&&(sameList(a.satisfiedRequirements,progressionRequirements)||sameList(a.satisfiedRequirements,ownedRequirements))))
   return fail('unreviewed-grant-manifest','manifest','Unique exact independent complete review required');
  approved.set(a.documentId,a);
 }
 const catalog=new Map<string,ReviewedGrantDocument>();
 for(const h of handoffs as readonly AcquisitionHandoff[]){
  const structured=h?.status==='native-progression-root-shape-review';
  const owned=h?.status==='native-owned-weapon-root-shape-review';
  const literal=structured||owned?h.literalDraft:h?.draft,id=literal?.source?.id??'manifest';
  if(!h||h.inventoryComplete!==false||!validDraft(literal)||catalog.has(id)||
     (structured||owned?!allowCombined:h.status!=='native-grant-shape-review'))
   return fail('invalid-grant-handoff',id,'Expected exact pinned unapproved compiler handoff in the supported scope');
  if(!targetsOf(literal))return fail('invalid-grant-handoff-target',id,'Malformed literal or same-item choice reference');
  const required=structured?progressionRequirements:owned?ownedRequirements:requirements;
  const a=approved.get(id);
  if(!a||a.revision!==literal.revision||a.fingerprint!==literal.fingerprint||
     !sameList(h.reviewRequired,required)||!sameList(a.satisfiedRequirements,required)||
     !sameList(h.siblingIds,a.reviewedSiblingIds)||!sameList(h.otherDependencyIds,a.reviewedDependencyIds)||
     h.siblingIds.some(s=>!ruleOccurrence(s,id)||[...literal.edges,...literal.choices].some(r=>r.occurrenceId===s))||
     h.otherDependencyIds.some(s=>!s.startsWith(id+'/')))
   return fail('stale-grant-manifest-review',id,'Reviewed sibling, dependency or requirement inventory differs');
  let d=literal;
  if(structured){
   if(a.ownedChoiceApproval!==undefined)return fail('mixed-acquisition-approval',id,'Owned query approval requires its distinct complete root packet');
   const packet=h.progressionPacket,proof=a.progressionApproval;
   if(!proof||!packet||packet.id!==id||packet.revision!==literal.revision||packet.fingerprint!==literal.fingerprint||
      !Array.isArray(h.structuredEdges)||!h.structuredEdges.length||h.structuredEdges.length>MAX)
    return fail('unreviewed-progression-manifest',id,'Exact independent complete progression approval required');
   const bound=bindReviewedProgressionEdges(literal.source,packet,proof);
   if(bound.issues.length)return {catalog:[],issues:bound.issues};
   const ordered=(edges:readonly ReviewedGrantEdge[])=>[...edges].sort((a,b)=>a.occurrenceId.localeCompare(b.occurrenceId));
   if(h.structuredEdges.some(e=>!e||!text(e.occurrenceId))||!sameDraft(ordered(h.structuredEdges),ordered(bound.edges))||
     bound.edges.some(e=>!h.otherDependencyIds.includes(e.occurrenceId))||
     h.otherDependencyIds.some(dep=>dep.startsWith(id+'/progression:')&&!bound.edges.some(e=>e.occurrenceId===dep))||
     literal.edges.length+literal.choices.length+bound.edges.length>MAX)
    return fail('incomplete-progression-manifest',id,'Exact structured edges and complete progression dependency inventory required');
   const targets=new Set(bound.edges.flatMap(e=>'documentId'in e.target?[e.target.documentId]:[]));
   if(targets.size!==bound.edges.length||literal.edges.some(e=>{
     const t=e.target;
     return 'documentId'in t?targets.has(t.documentId):
      literal.choices.find(c=>c.occurrenceId===t.choiceOccurrenceId)?.alternatives?.some(x=>x.target&&targets.has(x.target.documentId));
   }))return fail('duplicate-progression-manifest-target',id,'Possible overlapping literal and progression grants require explicit semantics');
   d={...literal,edges:[...literal.edges,...ordered(bound.edges)]};
  }else if(owned){
   if(a.progressionApproval!==undefined)return fail('mixed-acquisition-approval',id,'Progression approval requires its distinct complete root packet');
   const bound=bindReviewedOwnedChoiceRoot(h,a.ownedChoiceApproval);
   if(bound.issues.length)return {catalog:[],issues:bound.issues};
   d={...literal,choices:[...literal.choices,...bound.choices]};
  }else if(a.progressionApproval!==undefined||a.ownedChoiceApproval!==undefined){
   return fail('mixed-acquisition-approval',id,'Specialized approval cannot be attached to a literal-only root');
  }
  if(!sameDraft(a.expectedDraft,d))
   return fail('stale-grant-manifest-review',id,'Complete normalized operations differ from independently reviewed root');
  const copy=JSON.parse(JSON.stringify(d)) as GrantDraft;
  catalog.set(id,{...copy,reviewId:a.reviewId,inventoryComplete:true});
 }
 for(const d of catalog.values()){
  const targets=targetsOf(d);
  if(!targets)return fail('invalid-grant-handoff-target',d.source.id,'Unresolved literal or same-item choice reference');
  for(const t of targets){
   if(!t||!isRecord(t)||Object.keys(t).length!==4||!text(t.documentId)||!hash(t.fingerprint)||!text(t.referenceId)||
     !t.referenceId.startsWith(d.source.id+'/')||!['exact-id','reviewed-name','upstream-compiled-name'].includes(t.identity))
    return fail('invalid-grant-handoff-target',d.source.id,'Exact reviewed target reference required');
   const target=catalog.get(t.documentId);
   if(!target||target.fingerprint!==t.fingerprint||target.revision!==d.revision)
    return fail('unclosed-grant-manifest',t.documentId,'All potential targets require their own exact independent root review');
  }
 }
 return {catalog:[...catalog.values()].sort((a,b)=>a.source.id.localeCompare(b.source.id)),issues:[]};
}
