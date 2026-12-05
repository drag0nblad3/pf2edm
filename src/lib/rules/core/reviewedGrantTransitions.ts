import type { RuleIssue } from './contracts';
import type { StampedRuntimeSource } from './reviewedRollProjection';
import { validGrantPathOccurrence, type ReviewedGrantInventory, type ReviewedGrantedSource, type ReviewedGrantSelection, type ReviewedRootSelections } from './reviewedGrantInventory';

/** Pure acquisition delta for a caller holding the previous and next trusted
 * graph projections. This is not an effect clock, a physical item deletion
 * transaction or authorization to activate a compiler candidate.
 *
 * Consumers must settle removed/replaced source-owned state atomically with
 * their native transaction. A path-only change must NOT reapply mechanics or
 * remove a resource still owned by another path.
 */
export interface ReviewedGrantTransition {
 readonly activated:readonly ReviewedGrantedSource[];
 readonly deactivated:readonly ReviewedGrantedSource[];
 readonly retained:readonly {before:ReviewedGrantedSource;after:ReviewedGrantedSource;ownershipChanged:boolean}[];
 readonly rebind:readonly {before:ReviewedGrantedSource;after:ReviewedGrantedSource;reason:'definition-changed'|'choice-changed'}[];
 /** Changes to validated intrinsic flags, including choices that grant no
  * item. This is not a request to remove the root itself. */
 readonly rootChoiceChanges?:readonly {before?:ReviewedRootSelections;after?:ReviewedRootSelections;reason:'selection-added'|'selection-removed'|'selection-changed'|'definition-changed'}[];
 /** Explicit intrinsic activation transitions from complete suppression
  * snapshots. Suppression does not delete or re-acquire a native item. */
 readonly rootActivationChanges?:readonly {before?:StampedRuntimeSource;after?:StampedRuntimeSource;reason:'acquired'|'removed'|'suppressed'|'restored'|'definition-changed'}[];
 readonly issues:readonly RuleIssue[];
}
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const unique=(v:readonly string[])=>v.every(text)&&new Set(v).size===v.length;
const key=(g:ReviewedGrantedSource)=>g.acquisition.instanceId;
const pathKey=(p:ReviewedGrantedSource['paths'][number])=>JSON.stringify([p.acquisitionId,p.documents,p.occurrences]);
const pathsKey=(g:ReviewedGrantedSource)=>JSON.stringify(g.paths.map(pathKey).sort());
const selectionsKey=(selections:readonly ReviewedGrantSelection[])=>JSON.stringify(selections.map(c=>[c.occurrenceId,c.rawFingerprint,c.flag,c.value]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
function validSelections(documentId:string,selections:readonly ReviewedGrantSelection[]):boolean{
 if(!Array.isArray(selections)||selections.length>4096||Array.from(selections).some(c=>!c||typeof c!=='object')||
    !unique(selections.map(c=>c.flag))||!unique(selections.map(c=>c.occurrenceId)))return false;
 const prefix=documentId+'/rule:';
 return selections.every(c=>c.occurrenceId.startsWith(prefix)&&/^(0|[1-9][0-9]*)$/.test(c.occurrenceId.slice(prefix.length))&&hash(c.rawFingerprint)&&
  (text(c.value)||typeof c.value==='boolean'||typeof c.value==='number'&&Number.isFinite(c.value)));
}
const rootKey=(r:ReviewedRootSelections)=>r.stamp.acquisition.instanceId;
const stampKey=(s:StampedRuntimeSource)=>s.acquisition.instanceId;
function validIntrinsicStamp(ownerId:string,s:StampedRuntimeSource):boolean{
 const a=s?.acquisition;
 return !!a&&a.ownerId===ownerId&&a.kind==='intrinsic'&&['active','inactive'].includes(a.activation)&&
  text(a.instanceId)&&text(a.documentId)&&text(s.revision)&&hash(s.fingerprint);
}
const sameStamp=(a:StampedRuntimeSource,b:StampedRuntimeSource)=>a.acquisition.documentId===b.acquisition.documentId&&
 a.revision===b.revision&&a.fingerprint===b.fingerprint;
function validRootSnapshot(ownerId:string,inventory:ReviewedGrantInventory):boolean{
 const roots=inventory.rootSources;
 if(!roots)return inventory.suppressedSources===undefined;
 if(!Array.isArray(roots)||roots.length>4096||Array.from(roots).some(s=>!validIntrinsicStamp(ownerId,s))||
    !unique(roots.map(stampKey))||!unique(roots.map(s=>s.acquisition.documentId)))return false;
 const index=new Map(roots.map(s=>[stampKey(s),s]));
 const grantIds=new Set(inventory.grants.map(key));
 if(roots.some(r=>grantIds.has(stampKey(r))))return false;
 const suppressed=inventory.suppressedSources;
 if(!Array.isArray(suppressed)||suppressed.length>4096||Array.from(suppressed).some(s=>!s?.acquisition)||
   !unique(suppressed.map(stampKey)))return false;
 for(const s of suppressed){
  const a=s.acquisition;
  if(a.ownerId!==ownerId||a.activation!=='inactive'||!text(a.documentId)||!text(a.instanceId)||!text(s.revision)||!hash(s.fingerprint))return false;
  if(a.kind==='intrinsic'){
   const root=index.get(a.instanceId);
   if(!root||root.acquisition.activation!=='inactive'||!sameStamp(root,s))return false;
  }else if(a.kind!=='grant'||a.instanceId!==JSON.stringify(['reviewed-grant',ownerId,a.documentId])||grantIds.has(a.instanceId))return false;
 }
 for(const row of inventory.rootSelections??[]){
  const root=index.get(rootKey(row));
  if(!root||root.acquisition.activation!=='active'||!sameStamp(root,row.stamp))return false;
 }
 return true;
}
function validRoot(ownerId:string,root:ReviewedRootSelections):boolean{
 const stamp=root?.stamp,a=stamp?.acquisition;
 return !!a&&a.ownerId===ownerId&&a.kind==='intrinsic'&&a.activation==='active'&&text(a.instanceId)&&text(a.documentId)&&
  text(stamp.revision)&&hash(stamp.fingerprint)&&validSelections(a.documentId,root.selections)&&root.selections.length>0;
}
function validGrant(ownerId:string,g:ReviewedGrantedSource):boolean{
 const a=g?.acquisition;
 if(!a||a.ownerId!==ownerId||a.kind!=='grant'||a.activation!=='active'||!text(a.documentId)||
   a.instanceId!==JSON.stringify(['reviewed-grant',ownerId,a.documentId])||
   !text(g.revision)||!hash(g.fingerprint)||!Array.isArray(g.paths)||!g.paths.length||g.paths.length>4096)return false;
 for(const p of g.paths){
  if(!p||!text(p.acquisitionId)||!Array.isArray(p.documents)||!Array.isArray(p.occurrences)||
    p.documents.length<2||!unique(p.documents)||p.documents[p.documents.length-1]!==a.documentId||
    p.occurrences.length!==p.documents.length-1||!unique(p.occurrences))return false;
  for(let i=0;i<p.occurrences.length;i++){
   if(!validGrantPathOccurrence(p.occurrences[i],p.documents[i]))return false;
  }
 }
 if(!unique(g.paths.map(pathKey)))return false;
 if(g.choiceSelections!==undefined&&!validSelections(a.documentId,g.choiceSelections))return false;
 return true;
}
export function diffReviewedGrantInventories(ownerId:string,before:ReviewedGrantInventory,after:ReviewedGrantInventory):ReviewedGrantTransition{
 const issues:RuleIssue[]=[];
 const empty=():ReviewedGrantTransition=>({activated:[],deactivated:[],retained:[],rebind:[],issues});
 if(!text(ownerId)){
  issues.push({code:'invalid-grant-transition',ruleId:ownerId,message:'Exact transition owner required'});return empty();
 }
 if(before.issues.length||after.issues.length){
  issues.push(...before.issues,...after.issues);
  issues.push({code:'unresolved-grant-transition',ruleId:ownerId,message:'Cannot settle source changes from a blocked projection'});return empty();
 }
 if((before.rootSources===undefined)!==(after.rootSources===undefined)){
  issues.push({code:'incomplete-root-activation-transition',ruleId:ownerId,message:'Both snapshots must have matching complete root activation scope'});return empty();
 }
 for(const inventory of [before,after]){
  if(!Array.isArray(inventory.grants)||inventory.grants.some(g=>!validGrant(ownerId,g))||!unique(inventory.grants.map(key))){
   issues.push({code:'invalid-grant-transition',ruleId:ownerId,message:'Unique exact owner and occurrence-path provenance required'});return empty();
  }
  const roots=inventory.rootSelections??[];
  if(!Array.isArray(roots)||roots.length>4096||Array.from(roots).some(r=>!validRoot(ownerId,r))||
    !unique(roots.map(rootKey))||roots.some(r=>inventory.grants.some(g=>key(g)===rootKey(r)))){
   issues.push({code:'invalid-root-choice-transition',ruleId:ownerId,message:'Exact unique active intrinsic choice provenance required'});return empty();
  }
  if(!validRootSnapshot(ownerId,inventory)){
   issues.push({code:'invalid-root-activation-transition',ruleId:ownerId,message:'Complete exact intrinsic activation inventory required'});return empty();
  }
 }
 const previous=new Map(before.grants.map(g=>[key(g),g])),next=new Map(after.grants.map(g=>[key(g),g]));
 const activated:ReviewedGrantedSource[]=[],deactivated:ReviewedGrantedSource[]=[];
 const retained:ReviewedGrantTransition['retained'][number][]=[],rebind:ReviewedGrantTransition['rebind'][number][]=[];
 for(const id of [...new Set([...previous.keys(),...next.keys()])].sort()){
  const old=previous.get(id),current=next.get(id);
  if(!old&&current){activated.push(current);continue;}
  if(old&&!current){deactivated.push(old);continue;}
  if(!old||!current)continue;
  if(old.revision!==current.revision||old.fingerprint!==current.fingerprint){
   rebind.push({before:old,after:current,reason:'definition-changed'});continue;
  }
  if(selectionsKey(old.choiceSelections??[])!==selectionsKey(current.choiceSelections??[])){
   rebind.push({before:old,after:current,reason:'choice-changed'});continue;
  }
  retained.push({before:old,after:current,ownershipChanged:pathsKey(old)!==pathsKey(current)});
 }
 const previousRoots=new Map((before.rootSelections??[]).map(r=>[rootKey(r),r]));
 const nextRoots=new Map((after.rootSelections??[]).map(r=>[rootKey(r),r]));
 const rootChoiceChanges:NonNullable<ReviewedGrantTransition['rootChoiceChanges']>[number][]=[];
 for(const id of [...new Set([...previousRoots.keys(),...nextRoots.keys()])].sort()){
  const old=previousRoots.get(id),current=nextRoots.get(id);
  if(!old&&current){rootChoiceChanges.push({after:current,reason:'selection-added'});continue;}
  if(old&&!current){rootChoiceChanges.push({before:old,reason:'selection-removed'});continue;}
  if(!old||!current)continue;
  if(old.stamp.acquisition.documentId!==current.stamp.acquisition.documentId||
    old.stamp.revision!==current.stamp.revision||old.stamp.fingerprint!==current.stamp.fingerprint){
   rootChoiceChanges.push({before:old,after:current,reason:'definition-changed'});continue;
  }
  if(selectionsKey(old.selections)!==selectionsKey(current.selections))
   rootChoiceChanges.push({before:old,after:current,reason:'selection-changed'});
 }
 const previousActivation=new Map((before.rootSources??[]).map(s=>[stampKey(s),s]));
 const nextActivation=new Map((after.rootSources??[]).map(s=>[stampKey(s),s]));
 const rootActivationChanges:NonNullable<ReviewedGrantTransition['rootActivationChanges']>[number][]=[];
 for(const id of [...new Set([...previousActivation.keys(),...nextActivation.keys()])].sort()){
  const old=previousActivation.get(id),current=nextActivation.get(id);
  if(!old&&current){rootActivationChanges.push({after:current,reason:'acquired'});continue;}
  if(old&&!current){rootActivationChanges.push({before:old,reason:'removed'});continue;}
  if(!old||!current)continue;
  if(!sameStamp(old,current)){
   rootActivationChanges.push({before:old,after:current,reason:'definition-changed'});continue;
  }
  if(old.acquisition.activation!==current.acquisition.activation)
   rootActivationChanges.push({before:old,after:current,reason:current.acquisition.activation==='inactive'?'suppressed':'restored'});
 }
 return {activated,deactivated,retained,rebind,...(rootChoiceChanges.length?{rootChoiceChanges}:{}),
  ...(rootActivationChanges.length?{rootActivationChanges}:{}),issues};
}
