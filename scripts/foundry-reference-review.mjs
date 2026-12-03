// Review-only identity adjudication. Do not mutate the old resolver's status
// or elevate a unique display name to an exact upstream UUID.
import {createHash} from 'node:crypto';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const str=x=>typeof x==='string'&&x.trim().length>0;
export function referenceEvidence(edge,archive,sourceId){
 const target=edge.targetId&&archive.docs.get(edge.targetId);
 const source=archive.docs.get(sourceId);
 if(!target||!source||!['exact-source','name-review'].includes(edge.status))return null;
 const sourceFingerprint=archive.documentFingerprints?.get(sourceId);
 const targetFingerprint=archive.documentFingerprints?.get(target.id);
 // Full archive fingerprints are mandatory for a portable approval, not
 // inferred from names or from an incomplete fixture's metadata.
 if(!sourceFingerprint||!targetFingerprint)return null;
 const evidence={revision:archive.manifest.revision,edgeId:edge.id,sourceId,sourceFingerprint,
  reference:edge.reference,targetId:target.id,targetFingerprint,originalStatus:edge.status};
 return {...evidence,fingerprint:hash(evidence)};
}
export function makeReferenceReviewer(archive,approvalDocument=null){
 const approved=new Map(),used=new Set();
 if(approvalDocument!==null){
  if(approvalDocument?.schemaVersion!==1||approvalDocument.revision!==archive.manifest.revision||
     !Array.isArray(approvalDocument.approvals))throw Error('Invalid reference approval revision or schema');
  for(const a of approvalDocument.approvals){
   if(!str(a?.edgeId)||!str(a.fingerprint)||!str(a.targetId)||!str(a.reviewEvidence)||approved.has(a.edgeId))
    throw Error('Invalid or duplicate reference approval');
   approved.set(a.edgeId,a);
  }
 }
 function review(edge,sourceId){
  const evidence=referenceEvidence(edge,archive,sourceId),a=approved.get(edge.id);
  if(a){
   if(edge.status!=='name-review'||!evidence||a.targetId!==evidence.targetId||a.fingerprint!==evidence.fingerprint)
    throw Error('Stale or invalid reference approval: '+edge.id);
   used.add(edge.id);
  }
  const disposition=edge.status==='exact-source'?'exact-id':a?'reviewed-name':edge.status==='name-review'?'unique-name-candidate':'unresolved';
  return {...edge,identity:{disposition,...(evidence?{evidence}:{}),...(a?{reviewEvidence:a.reviewEvidence}:{})}};
 }
 function finish(){
  const unused=[...approved.keys()].filter(id=>!used.has(id)).sort(cmp);
  if(unused.length)throw Error('Unknown reference approvals: '+unused.join(', '));
 }
 return {review,finish};
}
// A unique candidate may be structurally lowered as a REVIEW operation.
// Only exact IDs or approved pinned names can enter a reviewed identity graph.
export const reviewTarget=e=>typeof e?.targetId==='string'&&['exact-source','name-review'].includes(e.status);
export const pinnedTarget=e=>e.status==='exact-source'||e.identity?.disposition==='reviewed-name';
