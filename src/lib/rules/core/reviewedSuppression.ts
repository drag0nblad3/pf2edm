import type {RuleIssue} from './contracts';
import type {StampedRuntimeSource} from './reviewedRollProjection';
import type {ReviewedGrantTarget} from './reviewedGrantInventory';

export interface ReviewedSuppressionEdge{
 readonly relationshipId:string;
 readonly target:ReviewedGrantTarget;
}
export interface ReviewedSuppressionRoot{
 readonly documentId:string;
 readonly revision:string;
 readonly fingerprint:string;
 readonly reviewId:string;
 /** Complete independently reviewed suppressedFeatures relationship inventory,
  * including an explicitly empty list where none exist. */
 readonly relationships:readonly ReviewedSuppressionEdge[];
}
export interface SuppressionProjection{
 readonly sources:readonly StampedRuntimeSource[];
 readonly suppressed:readonly {instanceId:string;by:readonly string[]}[];
 readonly issues:readonly RuleIssue[];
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
/** Narrow acyclic intrinsic-feat suppression. Do not delete saved feats,
 * change acquisition identity, infer a target from a name, or execute
 * a suppressor that has itself been suppressed. Recompute on every call.
 * Nested grant targets and mixed native ownership need separate review. */
export function projectReviewedSuppression(ownerId:string,acquired:readonly StampedRuntimeSource[],
 catalog:readonly ReviewedSuppressionRoot[]):SuppressionProjection{
 const issues:RuleIssue[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 const reject=():SuppressionProjection=>({sources:[],suppressed:[],issues});
 if(!text(ownerId)||catalog.length>4096||acquired.length>4096||new Set(catalog.map(c=>c.documentId)).size!==catalog.length){
  fail('invalid-suppression-inventory',ownerId,'Unique reviewed root inventory required');return reject();
 }
 const roots=new Map(catalog.map(r=>[r.documentId,r]));
 const actors=acquired.filter(s=>s.acquisition.ownerId===ownerId);
 const instances=new Set<string>(),documents=new Set<string>(),active=new Map<string,StampedRuntimeSource>();
 for(const s of actors){
  const a=s.acquisition;
  if(!text(a.instanceId)||instances.has(a.instanceId)||a.kind!=='intrinsic'||!a.documentId.startsWith('feats:')||
    !['active','inactive'].includes(a.activation)||!hash(s.fingerprint)||!text(s.revision)){
   fail('invalid-suppression-source',a.instanceId,'Unique intrinsic feat acquisition required');continue;
  }
  instances.add(a.instanceId);
  if(a.activation==='inactive')continue;
  if(documents.has(a.documentId)){fail('duplicate-suppression-document',a.documentId,'Repeated feat semantics unresolved');continue;}
  documents.add(a.documentId);active.set(a.documentId,s);
 }
 const outgoing=new Map<string,string[]>(),degree=new Map<string,number>();
 for(const id of active.keys())degree.set(id,0);
 for(const [id,s] of active){
  const root=roots.get(id);
  if(!root||root.revision!==s.revision||root.fingerprint!==s.fingerprint||!text(root.reviewId)||
    !Array.isArray(root.relationships)||new Set(root.relationships.map(e=>e.relationshipId)).size!==root.relationships.length||
    new Set(root.relationships.map(e=>e.target.documentId)).size!==root.relationships.length){
   fail('incomplete-suppression-root',id,'Complete pinned suppression relationship review required');continue;
  }
  for(const edge of root.relationships){
   const t=edge.target,targetRoot=roots.get(t.documentId);
   if(!suppressionRelationshipId(edge.relationshipId,id)||edge.relationshipId!==t.referenceId||
    !t.documentId.startsWith('feats:')||!hash(t.fingerprint)||!['exact-id','reviewed-name','upstream-compiled-name'].includes(t.identity)||
    !targetRoot||targetRoot.fingerprint!==t.fingerprint||targetRoot.revision!==root.revision){
    fail('invalid-suppression-target',edge.relationshipId,'Exact independently reviewed suppressed feature reference required');continue;
   }
   const target=active.get(t.documentId);
   if(!target)continue;
   if(target.fingerprint!==t.fingerprint||target.revision!==root.revision){
    fail('stale-suppression-target',edge.relationshipId,'Acquired target stamp differs from reviewed dependency');continue;
   }
   const list=outgoing.get(id)??[];list.push(t.documentId);outgoing.set(id,list);
   degree.set(t.documentId,degree.get(t.documentId)!+1);
  }
 }
 if(issues.length)return reject();
 const pending=[...degree].filter(([,n])=>n===0).map(([id])=>id).sort();
 const suppressed=new Map<string,string[]>();
 let visited=0;
 for(let i=0;i<pending.length;i++){
  const id=pending[i];visited++;
  for(const target of (outgoing.get(id)??[]).sort()){
   if(!suppressed.has(id)){
    const causes=suppressed.get(target)??[];causes.push(active.get(id)!.acquisition.instanceId);suppressed.set(target,causes);
   }
   const n=degree.get(target)!-1;degree.set(target,n);if(n===0)pending.push(target);
  }
 }
 if(visited!==active.size){fail('suppression-cycle',ownerId,'Cyclic suppression requires explicit semantics');return reject();}
 return {issues,sources:actors.map(s=>suppressed.has(s.acquisition.documentId)&&s.acquisition.activation==='active'?
  {...s,acquisition:{...s.acquisition,activation:'inactive'}}:s),
 suppressed:[...suppressed].map(([id,by])=>({instanceId:active.get(id)!.acquisition.instanceId,by:by.sort()})).sort((a,b)=>a.instanceId<b.instanceId?-1:a.instanceId>b.instanceId?1:0)};
}
