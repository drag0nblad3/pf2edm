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

// Independently implemented from the pinned upstream pack build contract:
// build/lib/compendium-pack.ts constructor, convertUUIDs, convertUUID.
// Only complete Item packs qualify. Source references are observed in
// compiler-recognized raw rule/progression fields, not inferred from labels.
// Do not change the legacy resolver's result or certify mechanics.
const UPSTREAM_BUILD_REV='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
function buildIdentityIndex(archive){
 const packs=new Map();
 if(archive.manifest.upstream!=='foundryvtt/pf2e'||archive.manifest.revision!==UPSTREAM_BUILD_REV||
    !Array.isArray(archive.manifest.packs)||archive.integrityVerified!==true)return packs;
 for(const p of archive.manifest.packs){
  if(p.type!=='Item'||p.exclusions!==0||p.rejects?.count!==0||p.inputFiles!==p.rootDocuments||
     p.source?.count!==p.rootDocuments||archive.collections.get(p.collection)!==p.pack)continue;
  packs.set(p.collection,p.pack);
 }
 return packs;
}
function upstreamIdentity(edge,archive,evidence,packs){
 if(edge.status!=='name-review'||!evidence||!edge.upstreamNameField)return null;
 const match=/^Compendium\.(pf2e\.[^.]+)\.Item\.(.+)$/.exec(edge.reference);
 if(!match)return null;
 const [,collection,name]=match,pack=packs.get(collection),target=archive.docs.get(edge.targetId);
 if(!pack||!target||target.parentId||target.pack!==pack||target.name!==name||
    !/^[A-Za-z0-9]{16}$/.test(target.sourceId)||target.id!==pack+':'+target.sourceId)return null;
 const matches=archive.nameIndex.get(JSON.stringify([pack,name]))??[];
 if(matches.length!==1||matches[0].id!==target.id)return null;
 // A literal name equal to a different root's ID would be ambiguous with
 // the legacy resolver's ID-first policy. Do not resolve such collisions.
 const collision=archive.docs.get(pack+':'+name);
 if(collision&&collision.id!==target.id)return null;
 return {method:'pinned-foundry-pack-name-to-id',upstreamRevision:UPSTREAM_BUILD_REV,
  upstreamFile:'build/lib/compendium-pack.ts',compiledUuid:'Compendium.'+collection+'.Item.'+target.sourceId,
  evidenceFingerprint:evidence.fingerprint};
}

export function makeReferenceReviewer(archive,approvalDocument=null){
 const approved=new Map(),used=new Set(),packs=buildIdentityIndex(archive);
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
  const upstream=upstreamIdentity(edge,archive,evidence,packs);
  const disposition=edge.status==='exact-source'?'exact-id':a?'reviewed-name':upstream?'upstream-compiled-name':edge.status==='name-review'?'unique-name-candidate':'unresolved';
  return {...edge,identity:{disposition,...(evidence?{evidence}:{}),...(a?{reviewEvidence:a.reviewEvidence}:{}),...(upstream?{upstream}:{})}};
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
export const pinnedTarget=e=>e.status==='exact-source'||['reviewed-name','upstream-compiled-name'].includes(e.identity?.disposition);
