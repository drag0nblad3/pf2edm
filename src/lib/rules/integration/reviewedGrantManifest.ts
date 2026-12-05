import type { RuleIssue } from '../core/contracts';
import { equalJson, isJson, isRecord } from '../core/predicates';
import type { ReviewedGrantDocument, ReviewedGrantTarget } from '../core/reviewedGrantInventory';
import { characterSourceRevision } from '../../characterSourceFacts';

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
}
export interface ReviewedGrantManifestResult {
 readonly catalog:readonly ReviewedGrantDocument[];
 readonly issues:readonly RuleIssue[];
}
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const MAX=4096;
const requirements=['complete-root-inventory','grant-lifecycle-and-level','source-prose','choice-decision','ownership','native-overlap','dependency-root-review'];
const sameList=(a:unknown,b:unknown):boolean=>Array.isArray(a)&&Array.isArray(b)&&a.length<=MAX&&b.length===a.length&&
 Array.from(a).every(text)&&Array.from(b).every(text)&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x));
const sameDraft=(a:unknown,b:unknown):boolean=>isJson(a)&&isJson(b)&&equalJson(a,b);
const ruleOccurrence=(id:unknown,doc:string):id is string=>text(id)&&id.startsWith(doc+'/rule:')&&/^(0|[1-9][0-9]*)$/.test(id.slice(doc.length+6));
function validDraft(d:GrantDraft):boolean{
 if(!d||!isJson(d)||!isRecord(d)||Object.keys(d).length!==5||!d.source||!text(d.source.id)||!text(d.source.name)||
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
  for(const a of choice.alternatives??[]){
   if(!isRecord(a))return undefined;
   if(a.target!==undefined)targets.push(a.target as unknown as ReviewedGrantTarget);
  }
 }
 for(const edge of d.edges){
  if(!isRecord(edge.target))return undefined;
  if('choiceOccurrenceId'in edge.target){
   if(Object.keys(edge.target).length!==1||!d.choices.some(c=>c.occurrenceId===edge.target.choiceOccurrenceId))return undefined;
  }else targets.push(edge.target);
 }
 return targets;
}
/** Bind only a selected, independently reviewed exact closed catalog.
 * Drafts alone never create trusted catalog documents, and catalog assembly
 * never creates acquisitions. Native graph validation and runtime ownership
 * reconciliation still run separately on the authoritative owner.
 */
export function assembleReviewedGrantManifest(handoffs:readonly CompilerGrantHandoff[],approvals:readonly ReviewedGrantManifestApproval[]):ReviewedGrantManifestResult{
 const fail=(code:string,ruleId:string,message:string):ReviewedGrantManifestResult=>({catalog:[],issues:[{code,ruleId,message}]});
 if(!Array.isArray(handoffs)||!Array.isArray(approvals)||handoffs.length>MAX||handoffs.length!==approvals.length)
  return fail('incomplete-grant-manifest','manifest','Every selected compiler draft needs independent review');
 const approved=new Map<string,ReviewedGrantManifestApproval>();
 for(const a of approvals){
  if(!a||!text(a.documentId)||approved.has(a.documentId)||!text(a.reviewId)||!hash(a.fingerprint)||a.revision!==characterSourceRevision||
    !sameList(a.satisfiedRequirements,requirements))
   return fail('unreviewed-grant-manifest','manifest','Unique exact independent complete review required');
  approved.set(a.documentId,a);
 }
 const catalog=new Map<string,ReviewedGrantDocument>();
 for(const h of handoffs){
  const d=h?.draft,id=d?.source?.id??'manifest';
  if(!h||h.status!=='native-grant-shape-review'||h.inventoryComplete!==false||!validDraft(d)||catalog.has(id)||
    !sameList(h.reviewRequired,requirements))
   return fail('invalid-grant-handoff',id,'Expected exact pinned unapproved literal compiler handoff');
  const a=approved.get(id);
  if(!a||a.revision!==d.revision||a.fingerprint!==d.fingerprint||!sameDraft(a.expectedDraft,d)||
    !sameList(h.siblingIds,a.reviewedSiblingIds)||!sameList(h.otherDependencyIds,a.reviewedDependencyIds)||
    h.siblingIds.some(s=>!ruleOccurrence(s,id)||[...d.edges,...d.choices].some(r=>r.occurrenceId===s))||
    h.otherDependencyIds.some(s=>!s.startsWith(id+'/')))
   return fail('stale-grant-manifest-review',id,'Normalized operations or reviewed sibling/dependency inventory differs');
  catalog.set(id,{...d,reviewId:a.reviewId,inventoryComplete:true});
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
