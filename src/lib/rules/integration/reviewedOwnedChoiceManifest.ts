import type { RuleIssue } from '../core/contracts';
import type { ReviewedChoiceDefinition, ReviewedOwnedWeaponFilter } from '../core/reviewedGrantInventory';
import { equalJson,isJson,isPredicate,isRecord } from '../core/predicates';
import type { GrantDraft } from './reviewedGrantManifest';
import { isReviewedOwnedWeaponFilter } from './reviewedOwnedWeaponChoices';

export const ownedChoiceRequirements=['exact-native-weapon-inventory','pending-and-nested-inventory-parity','source-choice-value-parity','choice-consumer-binding'] as const;
type OwnedChoice=ReviewedChoiceDefinition&{readonly catalogFilter:ReviewedOwnedWeaponFilter};
export interface OwnedChoiceOccurrence {
 readonly id:string;readonly key:string;readonly rawFingerprint:string;readonly disabled:boolean;
}
export interface OwnedChoiceDependency {
 readonly id:string;readonly kind:string;readonly targetId:string|null;readonly identity:string|null;
}
/** Exact B buildOwnedWeaponChoiceRootHandoff packet, not an approval. */
export interface CompilerOwnedChoiceRootHandoff {
 readonly status:'native-owned-weapon-root-shape-review';
 readonly literalDraft:GrantDraft;
 readonly queryChoices:readonly OwnedChoice[];
 readonly occurrenceInventory:readonly OwnedChoiceOccurrence[];
 readonly dependencyInventory:readonly OwnedChoiceDependency[];
 readonly siblingIds:readonly string[];
 readonly otherDependencyIds:readonly string[];
 readonly inventoryComplete:false;
 readonly reviewRequired:readonly string[];
}
/** Independent census and native consumer/ownership evidence. The caller
 * must separately review the normalized full root including these choices.
 * A compiler-produced list, hash or saved item choice cannot approve itself.
 */
export interface ReviewedOwnedChoiceRootApproval {
 readonly documentId:string;readonly revision:string;readonly fingerprint:string;
 readonly reviewId:string;
 readonly occurrenceInventory:readonly OwnedChoiceOccurrence[];
 readonly dependencyInventory:readonly OwnedChoiceDependency[];
 readonly choices:readonly OwnedChoice[];
 readonly satisfiedRequirements:readonly string[];
}
const MAX=4096;
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const flag=(v:unknown):v is string=>text(v)&&/^[A-Za-z0-9_-]+$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
const exactKeys=(v:unknown,keys:readonly string[])=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const unique=(v:readonly string[])=>new Set(v).size===v.length;
const sameList=(a:readonly string[],b:readonly string[])=>a.length===b.length&&unique(a)&&unique(b)&&a.every(x=>b.includes(x));
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
const order=<T>(v:readonly T[],key:(v:T)=>string)=>[...v].sort((a,b)=>key(a).localeCompare(key(b)));
function validOccurrence(v:unknown,id:string):v is OwnedChoiceOccurrence{
 if(!isRecord(v)||!exactKeys(v,['id','key','rawFingerprint','disabled'])||!text(v.id)||!text(v.key)||!hash(v.rawFingerprint)||typeof v.disabled!=='boolean')return false;
 const prefix=id+'/rule:';
 return v.id.startsWith(prefix)&&/^(0|[1-9][0-9]*)$/.test(v.id.slice(prefix.length));
}
function validDependency(v:unknown,id:string):v is OwnedChoiceDependency{
 return isRecord(v)&&exactKeys(v,['id','kind','targetId','identity'])&&text(v.id)&&v.id.startsWith(id+'/')&&text(v.kind)&&
  (v.targetId===null||text(v.targetId))&&(v.identity===null||text(v.identity));
}
function validChoice(v:unknown,revision:string):v is OwnedChoice{
 return isRecord(v)&&Object.keys(v).every(k=>['occurrenceId','rawFingerprint','flag','predicate','allowNoSelection','catalogFilter'].includes(k))&&
  text(v.occurrenceId)&&hash(v.rawFingerprint)&&flag(v.flag)&&isPredicate(v.predicate)&&
  (v.allowNoSelection===undefined||v.allowNoSelection===true)&&isReviewedOwnedWeaponFilter(v.catalogFilter)&&
  v.catalogFilter.revision===revision&&v.catalogFilter.attackMode===undefined;
}
type Result={readonly choices:readonly OwnedChoice[];readonly issues:readonly RuleIssue[]};
/** Join B's owned-choice root packet to exact independent census review.
 * All rows (including disabled) and dependencies must agree. Choices only
 * select an existing physical instance; they cannot feed GrantItem targets.
 * No generic owned-item queries, pending-item simulation, feat queries,
 * activation of a sibling consumer or inventory mutation here.
 */
export function bindReviewedOwnedChoiceRoot(h:CompilerOwnedChoiceRootHandoff,approval:ReviewedOwnedChoiceRootApproval|undefined):Result{
 const d=h.literalDraft,id=d.source.id;
 const fail=(code:string,message:string):Result=>({choices:[],issues:[{code,ruleId:id,message}]});
 if(!approval||approval.documentId!==id||approval.revision!==d.revision||approval.fingerprint!==d.fingerprint||!text(approval.reviewId)||
   !Array.isArray(approval.satisfiedRequirements)||!sameList(approval.satisfiedRequirements,ownedChoiceRequirements))
  return fail('unreviewed-owned-choice-root','Independent exact native ownership and consumer review required');
 if(!Array.isArray(h.occurrenceInventory)||h.occurrenceInventory.length>MAX||
   !Array.isArray(h.dependencyInventory)||h.dependencyInventory.length>MAX||
   !Array.isArray(h.queryChoices)||!h.queryChoices.length||h.queryChoices.length+d.choices.length+d.edges.length>MAX)
  return fail('incomplete-owned-choice-census','Bounded complete source census and nonempty query inventory required');
 const occurrences:readonly OwnedChoiceOccurrence[]=h.occurrenceInventory;
 const dependencies:readonly OwnedChoiceDependency[]=h.dependencyInventory;
 const choices:readonly OwnedChoice[]=h.queryChoices;
 if(!Array.from(occurrences).every(r=>validOccurrence(r,id))||!unique(occurrences.map(r=>r.id))||
   !Array.from(dependencies).every(r=>validDependency(r,id))||!unique(dependencies.map(r=>r.id))||
   !Array.from(choices).every(r=>validChoice(r,d.revision))||!unique(choices.map(r=>r.occurrenceId)))
  return fail('invalid-owned-choice-census','Malformed or duplicate exact source occurrence, dependency or query');
 const occurrenceIds=new Set(occurrences.map(r=>r.id));
 for(let i=0;i<occurrences.length;i++)if(!occurrenceIds.has(id+'/rule:'+i))
  return fail('incomplete-owned-choice-census','Every original indexed rule row must be represented, including disabled rows');
 const orderedOccurrences=order(occurrences,r=>r.id),orderedDependencies=order(dependencies,r=>r.id),orderedChoices=order(choices,r=>r.occurrenceId);
 if(!Array.isArray(approval.occurrenceInventory)||!Array.isArray(approval.dependencyInventory)||!Array.isArray(approval.choices)||
   approval.occurrenceInventory.length!==occurrences.length||approval.dependencyInventory.length!==dependencies.length||approval.choices.length!==choices.length||
   !Array.from(approval.occurrenceInventory).every(r=>validOccurrence(r,id))||
   !Array.from(approval.dependencyInventory).every(r=>validDependency(r,id))||
   !Array.from(approval.choices).every(r=>validChoice(r,d.revision))||
   !same(orderedOccurrences,order(approval.occurrenceInventory,r=>r.id))||
   !same(orderedDependencies,order(approval.dependencyInventory,r=>r.id))||
   !same(orderedChoices,order(approval.choices,r=>r.occurrenceId)))
  return fail('stale-owned-choice-review','Independent occurrence, dependency or normalized choice review differs');
 const byOccurrence=new Map(occurrences.map(r=>[r.id,r]));
 const allChoices=[...d.choices,...choices];
 const handled=[...allChoices.map(c=>({id:c.occurrenceId,rawFingerprint:c.rawFingerprint,key:'ChoiceSet'})),
  ...d.edges.map(e=>({id:e.occurrenceId,rawFingerprint:e.rawFingerprint,key:'GrantItem'}))];
 if(!unique(handled.map(r=>r.id))||!unique(allChoices.map(c=>c.flag))||handled.some(r=>{
  const source=byOccurrence.get(r.id);return !source||source.disabled||source.key!==r.key||source.rawFingerprint!==r.rawFingerprint;
 }))
  return fail('invalid-owned-choice-census','Acquisition rows must match unique active original occurrences and flags');
 const active=occurrences.filter(r=>!r.disabled);
 if(!sameList(handled.map(r=>r.id),active.filter(r=>r.key==='ChoiceSet'||r.key==='GrantItem').map(r=>r.id))||
   !sameList(h.siblingIds,active.filter(r=>r.key!=='ChoiceSet'&&r.key!=='GrantItem').map(r=>r.id)))
  return fail('incomplete-owned-choice-census','Every active source row must be an approved acquisition or explicit sibling');
 const queryIds=new Set(choices.map(c=>c.occurrenceId));
 if(d.edges.some(e=>'choiceOccurrenceId'in e.target&&queryIds.has(e.target.choiceOccurrenceId))||
   dependencies.some(e=>choices.some(c=>e.id.startsWith(c.occurrenceId+'/'))))
  return fail('owned-choice-cannot-grant-item','Owned weapon selection cannot become a grant target or raw UUID dependency');
 // All explicitly consumed literal dependencies must match the compiler
 // census. Other dependencies remain reviewed, not silently consumed.
 const consumed=new Set<string>();
 const byDependency=new Map(dependencies.map(r=>[r.id,r]));
 const matches=(target:{referenceId:string;documentId:string;identity:string},kind:string)=>{
  const row=byDependency.get(target.referenceId);
  if(!row||row.kind!==kind||row.targetId!==target.documentId||row.identity!==target.identity)return false;
  consumed.add(row.id);return true;
 };
 for(const c of d.choices)for(const a of c.alternatives??[])if(a.target&&!matches(a.target,'choice'))
  return fail('invalid-owned-choice-dependency','Exact literal choice dependency required');
 for(const edge of d.edges){
  if('documentId'in edge.target){
   if(!matches(edge.target,'grant'))return fail('invalid-owned-choice-dependency','Exact literal grant dependency required');
  }else{
   const ref=edge.occurrenceId+'/ref:'+JSON.stringify(['uuid']);
   if(byDependency.has(ref))consumed.add(ref);
  }
 }
 if(!sameList(h.otherDependencyIds,dependencies.filter(r=>!consumed.has(r.id)).map(r=>r.id))||
   dependencies.some(r=>r.kind.includes('progression')||r.id.startsWith(id+'/relationship:')))
  return fail('incomplete-owned-choice-dependencies','Complete residual dependency census required; progression and non-rule relationships need separate contracts');
 return {choices:JSON.parse(JSON.stringify(orderedChoices)) as OwnedChoice[],issues:[]};
}
