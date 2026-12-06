import type { RuleIssue } from './contracts';
import type { StampedRuntimeSource } from './reviewedRollProjection';
import { isRecord } from './predicates';
import { validGrantPathOccurrence } from './reviewedGrantInventory';

/** Explicit deletion of already materialized native items/acquisitions,
 * NOT a level change or predicate reevaluation of a virtual derived graph.
 * Foundry's pinned GrantItem onDeleteActions.granter applies when the
 * granter is deleted; grantee applies in the reverse direction.
 */
export type GrantDeletionPolicy='cascade'|'detach'|'restrict';
export interface NativeGrantLink {
 readonly granterInstanceId:string;
 readonly granteeInstanceId:string;
 readonly occurrenceId:string;
 readonly rawFingerprint:string;
}
export interface NativeGrantDeletionSnapshot {
 readonly ownerId:string;
 /** Native owner asserts complete currently owned instance and link census. */
 readonly complete:true;
 readonly sources:readonly StampedRuntimeSource[];
 readonly links:readonly NativeGrantLink[];
}
export interface ReviewedGrantDeletionPolicy extends NativeGrantLink {
 readonly ownerId:string;
 readonly revision:string;
 readonly granterDocumentId:string;
 readonly granterFingerprint:string;
 readonly granteeDocumentId:string;
 readonly granteeFingerprint:string;
 readonly reviewId:string;
 readonly onDeleteActions:{readonly granter:GrantDeletionPolicy;readonly grantee:GrantDeletionPolicy};
}
export interface GrantDeletionPlan {
 readonly remove:readonly StampedRuntimeSource[];
 /** Remove this relationship while retaining the surviving endpoint. Its
  * native acquisition identity and resource state must not be recreated. */
 readonly detach:readonly {readonly link:NativeGrantLink;readonly survivorInstanceId:string}[];
 readonly issues:readonly RuleIssue[];
}
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const hash=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const policy=(x:unknown):x is GrantDeletionPolicy=>x==='cascade'||x==='detach'||x==='restrict';
const linkKey=(link:NativeGrantLink)=>JSON.stringify([link.granterInstanceId,link.granteeInstanceId,link.occurrenceId,link.rawFingerprint]);
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const MAX=4096;
function validLink(l:unknown):l is NativeGrantLink{
 return isRecord(l)&&Object.keys(l).length===4&&text(l.granterInstanceId)&&text(l.granteeInstanceId)&&
  l.granterInstanceId!==l.granteeInstanceId&&text(l.occurrenceId)&&hash(l.rawFingerprint);
}
function validStamp(s:StampedRuntimeSource,ownerId:string):boolean{
 const a=s?.acquisition;
 return !!a&&a.ownerId===ownerId&&text(a.instanceId)&&text(a.documentId)&&['intrinsic','equipment','grant'].includes(a.kind)&&
  ['active','inactive'].includes(a.activation)&&text(s.revision)&&hash(s.fingerprint);
}
type BoundLink={link:NativeGrantLink;review:ReviewedGrantDeletionPolicy};
/** Prepare an all-or-nothing plan for a native explicit removal transaction.
 * This deliberately rejects shared/multiple persisted parents and cycles:
 * multi-root virtual grants use reviewedGrantTransitions, which only removes
 * after the last path. No default policy inference; even detach requires
 * a complete independently reviewed native relationship. A cascade closure
 * is computed first, then every restrict edge is checked across its boundary.
 * Unlike partially executed upstream item callbacks, failure returns no
 * deletions or detachments. Caller commits native items, link records and
 * source-owned resource/effect settlement together or not at all.
 */
export function planReviewedGrantDeletions(snapshot:NativeGrantDeletionSnapshot,
 reviews:readonly ReviewedGrantDeletionPolicy[],requested:readonly string[]):GrantDeletionPlan{
 const issues:RuleIssue[]=[];
 const fail=(code:string,ruleId:string,message:string):GrantDeletionPlan=>{
  issues.push({code,ruleId,message});return {remove:[],detach:[],issues};
 };
 const owner=snapshot?.ownerId;
 if(!text(owner)||snapshot.complete!==true||!Array.isArray(snapshot.sources)||snapshot.sources.length>MAX||
    !Array.isArray(snapshot.links)||snapshot.links.length>MAX||!Array.isArray(reviews)||reviews.length!==snapshot.links.length||
    !Array.isArray(requested)||!requested.length||requested.length>MAX)
  return fail('incomplete-grant-deletion-inventory',owner??'unknown','Complete native owned instances and independently reviewed links required');
 const sources=new Map<string,StampedRuntimeSource>();
 for(const stamp of snapshot.sources){
  if(!validStamp(stamp,owner)||sources.has(stamp.acquisition.instanceId))
   return fail('invalid-grant-deletion-source',owner,'Unique owner-bound current native acquisition required');
  sources.set(stamp.acquisition.instanceId,stamp);
 }
 if(Array.from(requested).some(id=>!text(id)||!sources.has(id))||new Set(requested).size!==requested.length)
  return fail('invalid-grant-deletion-request',owner,'Requested instances must be exact unique current native acquisitions');
 const byReview=new Map<string,ReviewedGrantDeletionPolicy>();
 for(const review of reviews){
  if(!review||!text(review.granterInstanceId)||!text(review.granteeInstanceId)||!text(review.occurrenceId)||!hash(review.rawFingerprint)||
     byReview.has(linkKey(review))||review.ownerId!==owner||!text(review.reviewId)||
     !isRecord(review.onDeleteActions)||Object.keys(review.onDeleteActions).length!==2||
     !policy(review.onDeleteActions.granter)||!policy(review.onDeleteActions.grantee))
   return fail('invalid-grant-deletion-policy',owner,'Unique independent explicit bidirectional policy required');
  byReview.set(linkKey(review),review);
 }
 const parent=new Map<string,string>();
 const outgoing=new Map<string,BoundLink[]>(),incoming=new Map<string,BoundLink>();
 const bound:BoundLink[]=[];
 const occurrences=new Set<string>();
 for(const link of snapshot.links){
  if(!validLink(link))return fail('invalid-grant-deletion-link',owner,'Malformed native grant relationship');
  const granter=sources.get(link.granterInstanceId),grantee=sources.get(link.granteeInstanceId),review=byReview.get(linkKey(link));
  const key=JSON.stringify([link.granterInstanceId,link.occurrenceId]);
  if(!granter||!grantee||granter.revision!==grantee.revision||
    !validGrantPathOccurrence(link.occurrenceId,granter.acquisition.documentId)||occurrences.has(key)||parent.has(link.granteeInstanceId))
   return fail('ambiguous-grant-deletion-link',link.occurrenceId,'Unique native one-parent ownership and exact source path required');
  if(!review||review.revision!==granter.revision||review.granterDocumentId!==granter.acquisition.documentId||
     review.granterFingerprint!==granter.fingerprint||review.granteeDocumentId!==grantee.acquisition.documentId||
     review.granteeFingerprint!==grantee.fingerprint)
   return fail('stale-grant-deletion-policy',link.occurrenceId,'Reviewed source, target and revision must match native link');
  occurrences.add(key);parent.set(link.granteeInstanceId,link.granterInstanceId);
  const row={link,review};bound.push(row);incoming.set(link.granteeInstanceId,row);
  const list=outgoing.get(link.granterInstanceId)??[];list.push(row);outgoing.set(link.granterInstanceId,list);
 }
 // Forest validation is linear; no unbounded recursion.
 const ready=[...sources.keys()].filter(id=>!parent.has(id));
 for(let i=0;i<ready.length;i++)for(const row of outgoing.get(ready[i])??[])ready.push(row.link.granteeInstanceId);
 if(ready.length!==sources.size)return fail('grant-deletion-cycle',owner,'Cyclic native grant links need separate lifecycle review');
 const remove=new Set(requested),queue=[...requested];
 const enqueue=(id:string)=>{if(!remove.has(id)){remove.add(id);queue.push(id);}};
 for(let i=0;i<queue.length;i++){
  const id=queue[i],up=incoming.get(id);
  if(up?.review.onDeleteActions.grantee==='cascade')enqueue(up.link.granterInstanceId);
  for(const row of outgoing.get(id)??[])if(row.review.onDeleteActions.granter==='cascade')enqueue(row.link.granteeInstanceId);
 }
 const detach:GrantDeletionPlan['detach'][number][]=[];
 for(const {link,review} of bound){
  const from=remove.has(link.granterInstanceId),to=remove.has(link.granteeInstanceId);
  if(from===to)continue;
  const action=from?review.onDeleteActions.granter:review.onDeleteActions.grantee;
  if(action==='restrict')return fail('grant-deletion-restricted',link.occurrenceId,'A surviving linked acquisition restricts this deletion batch');
  if(action!=='detach')return fail('incomplete-grant-deletion-closure',link.occurrenceId,'Cascade closure did not settle');
  detach.push({link,survivorInstanceId:from?link.granteeInstanceId:link.granterInstanceId});
 }
 return {remove:[...remove].sort(cmp).map(id=>sources.get(id)!),detach:detach.sort((a,b)=>cmp(linkKey(a.link),linkKey(b.link))),issues};
}
