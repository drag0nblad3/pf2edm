import type { RuleIssue } from './contracts';
import type { ReviewedGrantInventory, ReviewedGrantedSource } from './reviewedGrantInventory';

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
 readonly issues:readonly RuleIssue[];
}
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const unique=(v:readonly string[])=>v.every(text)&&new Set(v).size===v.length;
const key=(g:ReviewedGrantedSource)=>g.acquisition.instanceId;
const pathKey=(p:ReviewedGrantedSource['paths'][number])=>JSON.stringify([p.acquisitionId,p.documents,p.occurrences]);
const pathsKey=(g:ReviewedGrantedSource)=>JSON.stringify(g.paths.map(pathKey).sort());
const selectionsKey=(g:ReviewedGrantedSource)=>JSON.stringify((g.choiceSelections??[]).map(c=>[c.occurrenceId,c.rawFingerprint,c.flag,c.value]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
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
   const prefix=p.documents[i]+'/rule:';
   if(!p.occurrences[i].startsWith(prefix)||!/^(0|[1-9][0-9]*)$/.test(p.occurrences[i].slice(prefix.length)))return false;
  }
 }
 if(!unique(g.paths.map(pathKey)))return false;
 if(g.choiceSelections!==undefined){
  if(!Array.isArray(g.choiceSelections)||Array.from(g.choiceSelections).some(c=>!c||typeof c!=='object')||!unique(g.choiceSelections.map(c=>c.flag))||!unique(g.choiceSelections.map(c=>c.occurrenceId)))return false;
  for(const c of g.choiceSelections){
   const prefix=a.documentId+'/rule:';
   if(!c.occurrenceId.startsWith(prefix)||!/^(0|[1-9][0-9]*)$/.test(c.occurrenceId.slice(prefix.length))||!hash(c.rawFingerprint)||
     !(text(c.value)||typeof c.value==='boolean'||typeof c.value==='number'&&Number.isFinite(c.value)))return false;
  }
 }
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
 for(const inventory of [before,after]){
  if(!Array.isArray(inventory.grants)||inventory.grants.some(g=>!validGrant(ownerId,g))||!unique(inventory.grants.map(key))){
   issues.push({code:'invalid-grant-transition',ruleId:ownerId,message:'Unique exact owner and occurrence-path provenance required'});return empty();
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
  if(selectionsKey(old)!==selectionsKey(current)){
   rebind.push({before:old,after:current,reason:'choice-changed'});continue;
  }
  retained.push({before:old,after:current,ownershipChanged:pathsKey(old)!==pathsKey(current)});
 }
 return {activated,deactivated,retained,rebind,issues};
}
