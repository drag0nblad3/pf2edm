// Reuse the shared pinned-source reviewer. In the upstream build contract,
// LINK_PATTERNS.uuid remaps literal inline names in serialized source; rule
// fields are converted by convertUUIDs. Never approve display text or a
// source-origin pointer just because a name happens to match.
import {makeReferenceReviewer} from './foundry-reference-review.mjs';
export function makePrimitiveReferenceBinding(archive){
 const reviewer=makeReferenceReviewer(archive);
 return {
  bind(sourceId,refs){
   return refs.map(ref=>{
    if(ref.disabled||ref.status!=='name-review'||ref.kind==='source-origin'||!ref.upstreamNameField)return ref;
    const id=sourceId+'/primitive-ref:'+JSON.stringify(ref.path);
    const reviewed=reviewer.review({...ref,id},sourceId);
    // The evidence binds source and target fingerprints, not effect semantics.
    return {...ref,identity:reviewed.identity};
   });
  },
  finish(){reviewer.finish();}
 };
}
