import type {RuleIssue} from './contracts';
import type {StampedRuntimeSource} from './reviewedRollProjection';
import type {ReviewedGrantTarget,ReviewedGrantInventory,ReviewedGrantedSource} from './reviewedGrantInventory';
import {diffReviewedGrantInventories} from './reviewedGrantTransitions';
import {isRecord} from './predicates';

export interface ReviewedSuppressionEdge{
 readonly relationshipId:string;
 readonly target:ReviewedGrantTarget;
}
export interface ReviewedSuppressionRoot{
 readonly documentId:string;
 readonly revision:string;
 readonly fingerprint:string;
 readonly reviewId:string;
 /** Independent RAW eligibility review for an actual acquired class-feature
  * suppressor, including its category, level, traits and granter scope. */
 readonly sourceEligibility?:'reviewed-class-feature-suppressor';
 /** Complete independently reviewed suppressedFeatures relationship inventory,
  * including an explicitly empty list where none exist. */
 readonly relationships:readonly ReviewedSuppressionEdge[];
}
export interface SuppressionProjection{
 readonly sources:readonly StampedRuntimeSource[];
 readonly suppressed:readonly {instanceId:string;by:readonly string[]}[];
 readonly issues:readonly RuleIssue[];
 /** Present only for combined intrinsic/granted acquisition projection. */
 readonly inventory?:ReviewedGrantInventory;
}
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const hash=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
/** Match B's exact non-rule relationship path, not an arbitrary dependency. */
function suppressionRelationshipId(id:string,documentId:string):boolean{
 const prefix=documentId+'/relationship:';
 if(!id.startsWith(prefix))return false;
 try{
  const path=JSON.parse(id.slice(prefix.length));
  return Array.isArray(path)&&path.length===4&&path[0]==='system'&&path[1]==='subfeatures'&&
   path[2]==='suppressedFeatures'&&Number.isSafeInteger(path[3])&&path[3]>=0&&
   id===prefix+JSON.stringify(path);
 }catch{return false;}
}
const featureId=(id:string)=>/^(feats|class-features|ancestry-features):[A-Za-z0-9_-]+$/.test(id);
const fixedId=(id:string)=>/^(classes|ancestries|heritages):[A-Za-z0-9_-]+$/.test(id);
const actionId=(id:string)=>/^actions:[A-Za-z0-9_-]+$/.test(id);
const sorted=(v:Iterable<string>)=>[...v].sort();
const stampKey=(s:StampedRuntimeSource)=>s.acquisition.documentId;
/** Combined, acyclic activation ordering. Direct suppression and grant
 * ownership dependencies share one topological walk so a suppressed
 * grantor cannot contribute a child or suppress another feature.
 * Independent surviving grant paths preserve the same acquisition.
 * Legacy callers without a grant inventory retain the narrow feat-only
 * contract. In combined mode all feature definitions, even empty
 * suppression rows, need independently complete review.
 *
 * This projects permissions only. Saved feats, native statistics and
 * resource/effect records remain unchanged until their owning consumers
 * reconcile the resulting source states. No oscillating fixed-point rule
 * evaluation: cycles crossing a grant and a suppressor fail closed.
 */
export function projectReviewedSuppression(ownerId:string,acquired:readonly StampedRuntimeSource[],
 catalog:readonly ReviewedSuppressionRoot[],grants?:ReviewedGrantInventory):SuppressionProjection{
 const issues:RuleIssue[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 const reject=():SuppressionProjection=>({sources:[],suppressed:[],issues});
 if(!text(ownerId)||!Array.isArray(catalog)||!Array.isArray(acquired)||catalog.length>4096||acquired.length>4096||
  Array.from(catalog).some(c=>!c||!text(c.documentId))||new Set(catalog.map(c=>c.documentId)).size!==catalog.length||
  Array.from(acquired).some(s=>!s?.acquisition||!text(s.acquisition.ownerId))){
  fail('invalid-suppression-inventory',ownerId,'Unique reviewed root inventory required');return reject();
 }
 if(grants){
  const checked=diffReviewedGrantInventories(ownerId,grants,grants);
  if(checked.issues.length)return {...reject(),issues:checked.issues};
 }
 const reviewed=new Map(catalog.map(r=>[r.documentId,r]));
 const roots=acquired.filter(s=>s.acquisition.ownerId===ownerId);
 const actors=[...roots,...(grants?.grants??[])];
 if(actors.length>4096){fail('suppression-budget',ownerId,'Combined acquisition bound exceeded');return reject();}
 const instances=new Set<string>(),documents=new Set<string>(),active=new Map<string,StampedRuntimeSource>();
 for(const s of actors){
  const a=s.acquisition;
  if(!text(a.documentId)){fail('invalid-suppression-source',ownerId,'Exact source document required');continue;}
  const kindOk=grants?(a.kind==='intrinsic'&&(featureId(a.documentId)||fixedId(a.documentId))||
    a.kind==='grant'&&(featureId(a.documentId)||actionId(a.documentId))):a.kind==='intrinsic'&&a.documentId.startsWith('feats:');
  if(!text(a.instanceId)||instances.has(a.instanceId)||a.ownerId!==ownerId||!kindOk||
    !['active','inactive'].includes(a.activation)||!hash(s.fingerprint)||!text(s.revision)){
   fail('invalid-suppression-source',a.instanceId,'Unique reviewed intrinsic or derived feature acquisition required');continue;
  }
  instances.add(a.instanceId);
  if(a.activation==='inactive')continue;
  if(documents.has(a.documentId)){fail('duplicate-suppression-document',a.documentId,'Repeated feat semantics unresolved');continue;}
  documents.add(a.documentId);active.set(a.documentId,s);
 }
 if(issues.length)return reject();
 const suppresses=new Map<string,string[]>(),deps=new Map<string,Set<string>>(),degree=new Map<string,number>();
 for(const id of active.keys()){degree.set(id,0);deps.set(id,new Set());}
 const orderAfter=(from:string,to:string)=>{
  const list=deps.get(from)!;
  if(!list.has(to)){list.add(to);degree.set(to,degree.get(to)!+1);}
 };
 for(const [id,s] of active){
  if(grants&&!featureId(id))continue;
  const root=reviewed.get(id);
  if(!root||root.revision!==s.revision||root.fingerprint!==s.fingerprint||!text(root.reviewId)||
    !Array.isArray(root.relationships)||root.relationships.length>4096||
    Array.from(root.relationships).some(e=>!isRecord(e)||!isRecord(e.target))||
    new Set((root.relationships as readonly ReviewedSuppressionEdge[]).map(e=>e.relationshipId)).size!==root.relationships.length||
    new Set((root.relationships as readonly ReviewedSuppressionEdge[]).map(e=>e.target.documentId)).size!==root.relationships.length){
   fail('incomplete-suppression-root',id,'Complete pinned suppression relationship review required');continue;
  }
  if(grants&&root.relationships.length&&(root.sourceEligibility!=='reviewed-class-feature-suppressor'||!id.startsWith('class-features:'))){
   fail('unreviewed-suppression-eligibility',id,'Actual acquired class-feature suppressor eligibility must be independently reviewed');continue;
  }
  for(const edge of root.relationships){
   const t=edge.target,targetRoot=reviewed.get(t.documentId);
   if(!text(t.documentId)||!text(edge.relationshipId)||!suppressionRelationshipId(edge.relationshipId,id)||edge.relationshipId!==t.referenceId||
    !(grants?featureId(t.documentId):t.documentId.startsWith('feats:'))||!hash(t.fingerprint)||!['exact-id','reviewed-name','upstream-compiled-name'].includes(t.identity)||
    !targetRoot||!text(targetRoot.reviewId)||targetRoot.fingerprint!==t.fingerprint||targetRoot.revision!==root.revision){
    fail('invalid-suppression-target',edge.relationshipId,'Exact independently reviewed suppressed feature reference required');continue;
   }
   const target=active.get(t.documentId);
   if(!target)continue;
   if(target.fingerprint!==t.fingerprint||target.revision!==root.revision){
    fail('stale-suppression-target',edge.relationshipId,'Acquired target stamp differs from reviewed dependency');continue;
   }
   const list=suppresses.get(id)??[];list.push(t.documentId);suppresses.set(id,list);
   orderAfter(id,t.documentId);
  }
 }
 // A derived path must name a current intrinsic root and each prior
 // acquisition, with exact same-prefix provenance and revision. Do not
 // use a document-only join for a forged or missing intermediate path.
 const byGrant=new Map((grants?.grants??[]).map(g=>[g.acquisition.documentId,g]));
 const rootByInstance=new Map(roots.map(s=>[s.acquisition.instanceId,s]));
 let hops=0;
 const pathKey=(acquisitionId:string,documents:readonly string[],occurrences:readonly string[])=>JSON.stringify([acquisitionId,documents,occurrences]);
 const pathKeys=new Map([...byGrant].map(([id,g])=>[id,new Set(g.paths.map(p=>pathKey(p.acquisitionId,p.documents,p.occurrences)))]));
 for(const [id,g] of byGrant){
  for(const path of g.paths){
   const root=rootByInstance.get(path.acquisitionId);
   if(!root||root.acquisition.activation!=='active'||root.acquisition.documentId!==path.documents[0]||root.revision!==g.revision){
    fail('unbound-suppression-path',id,'Exact active intrinsic grant root required');continue;
   }
   for(let i=1;i<path.documents.length;i++){
    if(++hops>16384){fail('suppression-budget',id,'Grant path hop budget exceeded');return reject();}
    const from=path.documents[i-1],to=path.documents[i],next=byGrant.get(to);
    if(!active.has(from)||!next||next.revision!==g.revision||
      !pathKeys.get(to)?.has(pathKey(path.acquisitionId,path.documents.slice(0,i+1),path.occurrences.slice(0,i)))){
     fail('unbound-suppression-path',id,'Every intermediate acquisition must retain the exact ownership prefix');break;
    }
    orderAfter(from,to);
   }
  }
 }
 if(grants?.rootSelections?.some(r=>{
  const root=rootByInstance.get(r.stamp.acquisition.instanceId);
  return !root||root.acquisition.documentId!==r.stamp.acquisition.documentId||root.revision!==r.stamp.revision||root.fingerprint!==r.stamp.fingerprint;
 }))fail('unbound-suppression-root-selection',ownerId,'Root choices must belong to the same current intrinsic acquisition');
 if(issues.length)return reject();
 const pending=sorted([...degree].filter(([,n])=>n===0).map(([id])=>id));
 const suppressed=new Map<string,string[]>(),enabled=new Set<string>(),retained=new Map<string,ReviewedGrantedSource>();
 let visited=0;
 for(let i=0;i<pending.length;i++){
  const id=pending[i];visited++;
  const grant=byGrant.get(id);
  const paths=grant?.paths.filter(p=>p.documents.slice(0,-1).every(doc=>enabled.has(doc)));
  if(!suppressed.has(id)&&(!grant||paths?.length)){
   enabled.add(id);
   if(grant&&paths)retained.set(id,{...grant,paths});
   for(const target of suppresses.get(id)??[]){
    const causes=suppressed.get(target)??[];causes.push(active.get(id)!.acquisition.instanceId);suppressed.set(target,causes);
   }
  }
  for(const target of sorted(deps.get(id)??[])){
   const n=degree.get(target)!-1;degree.set(target,n);if(n===0)pending.push(target);
  }
 }
 if(visited!==active.size){fail('suppression-cycle',ownerId,'Cyclic suppression or grant-activation dependencies require explicit semantics');return reject();}
 const sources=actors.map(s=>s.acquisition.activation==='active'&&!enabled.has(stampKey(s))?
  {...s,acquisition:{...s.acquisition,activation:'inactive' as const}}:s);
 const causes=[...suppressed].map(([id,by])=>({instanceId:active.get(id)!.acquisition.instanceId,by:sorted(by)})).sort((a,b)=>a.instanceId.localeCompare(b.instanceId));
 const rootSelections=grants?.rootSelections?.filter(r=>enabled.has(r.stamp.acquisition.documentId))??[];
 const inventory=grants?{grants:[...retained.values()].sort((a,b)=>stampKey(a).localeCompare(stampKey(b))),
  ...(rootSelections.length?{rootSelections}:{}),rootSources:sources.filter(s=>s.acquisition.kind==='intrinsic').sort((a,b)=>a.acquisition.instanceId.localeCompare(b.acquisition.instanceId)),
  suppressedSources:sources.filter(s=>s.acquisition.activation==='inactive'&&active.has(stampKey(s))).sort((a,b)=>a.acquisition.instanceId.localeCompare(b.acquisition.instanceId)),issues}:undefined;
 return {issues,sources,suppressed:causes,...(inventory?{inventory}:{})};
}
