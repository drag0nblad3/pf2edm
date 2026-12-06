import type {ActionDefinition,Json,RuleIssue,RuleSource} from './contracts';
import {equalJson,isJson,isNonemptyString} from './predicates';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from './primitiveNativeBinding';
import {reviewedStandaloneRootIssue,type ReviewedStandaloneRoot} from './reviewedRollProjection';
import type {RuleRegistry} from './ruleRegistry';
import type {ReviewedGrantDocument} from './reviewedGrantInventory';
import {assembleReviewedAcquisitionManifest,type AcquisitionHandoff,type ReviewedGrantManifestApproval} from '../integration/reviewedGrantManifest';
import {reviewRecurringPrimitiveShape,type RecurringPrimitiveTemplate} from '../integration/reviewedRecurringPrimitive';

/** One independently inventoried source, multiple mechanical entry points.
 * Evidence IDs identify source spans/rule occurrences, not effect names.
 * Multiple evidence rows may corroborate ONE entry; no row may be executed
 * twice. The source owner, not the translator, decides that equivalence. */
export interface SourceBundleInventory {
 readonly source:RuleSource;
 readonly revision:string;
 readonly fingerprint:string;
 readonly evidenceIds:readonly string[];
}
type EntryBase={readonly id:string;readonly evidenceIds:readonly string[];readonly evidence:string};
export type ReviewedBundleEntry=
 | (EntryBase&{readonly role:'action';readonly review:PrimitiveActionReview})
 | (EntryBase&{readonly role:'passive';readonly root:ReviewedStandaloneRoot})
 | (EntryBase&{readonly role:'acquisition';readonly approvals:readonly ReviewedGrantManifestApproval[]})
 | (EntryBase&{readonly role:'recurring-healing';readonly template:RecurringPrimitiveTemplate})
 | (EntryBase&{readonly role:'native-owned'|'nonmechanical'});
export interface ReviewedSourceBundle extends SourceBundleInventory {
 readonly inventoryComplete:true;
 readonly reviewId:string;
 readonly entries:readonly ReviewedBundleEntry[];
}
export interface SourceBundleCandidate extends SourceBundleInventory {
 readonly actions:readonly {readonly entryId:string;readonly steps:Json}[];
 readonly acquisitions?:readonly {readonly entryId:string;readonly handoffs:readonly AcquisitionHandoff[]}[];
 readonly recurring?:readonly {readonly entryId:string;readonly steps:Json}[];
}
export type BoundSourceBundle={ok:true;source:RuleSource;actions:readonly ActionDefinition[];passiveRoots:readonly ReviewedStandaloneRoot[];grantCatalog:readonly ReviewedGrantDocument[];recurringTemplates:readonly {entryId:string;template:RecurringPrimitiveTemplate}[]}|{ok:false;issues:readonly RuleIssue[]};
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
const unique=(xs:readonly string[])=>Array.isArray(xs)&&xs.every(isNonemptyString)&&new Set(xs).size===xs.length;
const equalIds=(a:readonly string[],b:readonly string[])=>unique(a)&&unique(b)&&a.length===b.length&&a.every(x=>b.includes(x));
/** Reuse existing native action, passive, acquisition and periodic healing binders. This function has no
 * mutation, acquisition, stat projection or scheduling authority. A passive
 * root is returned to the existing ownership/roll consumer, never emitted as
 * an action effect. The closed grant catalog and recurring templates still
 * require native acquisition/application authority before any activation. */
export function bindReviewedSourceBundle<S,A>(candidate:SourceBundleCandidate,review:ReviewedSourceBundle,
 registry:PrimitiveNativeRegistry<S,A>,authorityFor:(entryId:string)=>A):BoundSourceBundle{
 const issues:RuleIssue[]=[],actions:ActionDefinition[]=[],passiveRoots:ReviewedStandaloneRoot[]=[],grantCatalog:ReviewedGrantDocument[]=[],recurringTemplates:{entryId:string;template:RecurringPrimitiveTemplate}[]=[];
 const fail=(id:string,code:string,message:string)=>issues.push({ruleId:id,code,message});
 const rejected=():BoundSourceBundle=>({ok:false,issues});
 if(!candidate||!review||review.inventoryComplete!==true||!isNonemptyString(review.reviewId)||
  !isNonemptyString(review.source?.id)||!isNonemptyString(review.source.origin)||!isNonemptyString(review.revision)||
  !/^[a-f0-9]{64}$/.test(review.fingerprint)||candidate.revision!==review.revision||
  candidate.fingerprint!==review.fingerprint||!same(candidate.source,review.source)||
  !equalIds(candidate.evidenceIds,review.evidenceIds)||!review.evidenceIds.length||
  !Array.isArray(review.entries)||!review.entries.length||!Array.isArray(candidate.actions)||
  candidate.acquisitions!==undefined&&!Array.isArray(candidate.acquisitions)||candidate.recurring!==undefined&&!Array.isArray(candidate.recurring)){
   fail(review?.source?.id??'source','source-bundle-mismatch','Independent complete source evidence inventory required');return rejected();
 }
 const entries:readonly ReviewedBundleEntry[]=review.entries;
 const assigned=new Set<string>(),ids=new Set<string>();
 const candidateIds=candidate.actions.map(a=>a.entryId);
 const acquisitionRows:NonNullable<SourceBundleCandidate['acquisitions']>=candidate.acquisitions??[];
 const recurringRows:NonNullable<SourceBundleCandidate['recurring']>=candidate.recurring??[];
 const acquisitionIds=acquisitionRows.map(a=>a.entryId),recurringIds=recurringRows.map(a=>a.entryId);
 if(!unique([...candidateIds,...acquisitionIds,...recurringIds])){fail(review.source.id,'duplicate-action-candidate','Unique action evidence required');return rejected();}
 for(const entry of entries){
  if(!entry||!isNonemptyString(entry.id)||ids.has(entry.id)||!isNonemptyString(entry.evidence)||!unique(entry.evidenceIds)||!entry.evidenceIds.length){
   fail(review.source.id,'invalid-source-entry','Malformed or duplicate source entry');continue;
  }
  ids.add(entry.id);
  for(const id of entry.evidenceIds){
   if(!review.evidenceIds.includes(id)||assigned.has(id))fail(entry.id,'overlapping-source-evidence','Evidence must be assigned to exactly one mechanical owner');
   assigned.add(id);
  }
  if(entry.role==='action'){
   const a=entry.review,raw=candidate.actions.find(c=>c.entryId===entry.id);
   if(!a||!raw||!same(a.action?.source,review.source)||a.sourceFingerprint!==review.fingerprint){
    fail(entry.id,'action-source-mismatch','Exact reviewed action and translated steps required');continue;
   }
   const bound=registry.bind({sourceId:review.source.id,sourceFingerprint:review.fingerprint,steps:raw.steps},a,authorityFor(entry.id));
   if(!bound.ok)issues.push(...bound.issues);else actions.push(bound.definition);
  }else if(entry.role==='passive'){
   const r:ReviewedStandaloneRoot=entry.root;
   if(!r||!same(r.source,review.source)||r.revision!==review.revision||r.fingerprint!==review.fingerprint||
     reviewedStandaloneRootIssue(r)||!r.inventory.every(i=>entry.evidenceIds.includes(i.id))){
    fail(entry.id,'passive-source-mismatch','Exact reviewed passive inventory required');continue;
   }
   passiveRoots.push(r);
  }else if(entry.role==='acquisition'){
   const raw=acquisitionRows.find(c=>c.entryId===entry.id);
   if(!raw){fail(entry.id,'missing-acquisition-candidate','Exact closed acquisition handoff required');continue;}
   const bound=assembleReviewedAcquisitionManifest(raw.handoffs,entry.approvals);
   if(bound.issues.length){issues.push(...bound.issues);continue;}
   const root=bound.catalog.find(d=>d.source.id===review.source.id);
   if(!root||!same(root.source,review.source)||root.revision!==review.revision||root.fingerprint!==review.fingerprint||
    ![...root.edges,...root.choices].length||![...root.edges,...root.choices].every(e=>entry.evidenceIds.includes(e.occurrenceId))){
    fail(entry.id,'acquisition-source-mismatch','Exact source and all grant/choice evidence required');continue;
   }
   grantCatalog.push(...bound.catalog);
  }else if(entry.role==='recurring-healing'){
   const raw=recurringRows.find(c=>c.entryId===entry.id),t=entry.template;
   if(!raw||!t||t.sourceId!==review.source.id||t.sourceFingerprint!==review.fingerprint||
     t.approval!=='reviewed-periodic-healing'||!isNonemptyString(t.familyId)||!same(t.steps,raw.steps)){
    fail(entry.id,'recurring-source-mismatch','Exact reviewed periodic source required');continue;
   }
   const shape=reviewRecurringPrimitiveShape(t.steps);
   if(!shape.ok){fail(entry.id,'unsupported-recurring-shape',shape.reason);continue;}
   recurringTemplates.push({entryId:entry.id,template:structuredClone(t)});
  }else if(entry.role!=='native-owned'&&entry.role!=='nonmechanical'){
   fail(entry.id,'unsupported-source-role','Role has no connected authoritative owner');
  }
 }
 if(review.evidenceIds.some(id=>!assigned.has(id)))fail(review.source.id,'unassigned-source-evidence','Every source evidence row needs a reviewed owner');
 if(!equalIds(candidateIds,entries.filter(e=>e.role==='action').map(e=>e.id)))fail(review.source.id,'action-inventory-mismatch','Unexpected or missing action entry');
 if(!equalIds(acquisitionIds,entries.filter(e=>e.role==='acquisition').map(e=>e.id))||acquisitionIds.length>1)fail(review.source.id,'acquisition-inventory-mismatch','One exact closed acquisition entry per source');
 if(!equalIds(recurringIds,entries.filter(e=>e.role==='recurring-healing').map(e=>e.id)))fail(review.source.id,'recurring-inventory-mismatch','Exact periodic template inventory required');
 if(!unique(actions.map(a=>a.id)))fail(review.source.id,'duplicate-action-id','Action IDs must be unique');
 if(passiveRoots.length>1)fail(review.source.id,'duplicate-passive-root','Use one existing standalone passive root per source');
 return issues.length?rejected():{ok:true,source:review.source,actions,passiveRoots,grantCatalog,recurringTemplates};
}
/** Publication is deliberately separate from source binding. The trusted
 * ruleset owner may install a fully bound batch; registry owns atomicity.
 * Per-actor acquisition, cost, target and roll ownership still apply. */
export function registerBoundSourceActions(bundle:BoundSourceBundle,rules:RuleRegistry):void{
 if(!bundle.ok)throw Error('Cannot register an incomplete source bundle');
 rules.registerActions(bundle.actions);
}
