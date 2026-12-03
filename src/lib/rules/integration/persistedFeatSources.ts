import type { FeatSourceLink, ImportedFeat } from '../../../types/pf2e';
import type { RuleIssue } from '../core/contracts';
import type { RuntimeSource } from '../core/runtimeOwnership';
import type { SourceInventory } from './actorSourceInventory';

/** This list is supplied by the reviewed, pinned compiler catalog, never
 * synthesized from an uploaded save or arbitrary raw review report. */
export interface ReviewedFeatSource {
  readonly documentId:string;
  readonly revision:string;
  readonly fingerprint:string;
}
/** Acquisition evidence is issued by the trusted builder/import review path,
 * not reconstructed from the feat link in a loaded save. */
export interface ReviewedFeatAcquisition extends ReviewedFeatSource {
  readonly ownerId:string;
  readonly acquisitionId:string;
  readonly selectionKey:string;
}
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const hash=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function validSource(s:ReviewedFeatSource):boolean{
  return !!s&&text(s.documentId)&&s.documentId.startsWith('feats:')&&text(s.revision)&&hash(s.fingerprint);
}
/** Exact selection snapshot, not an archive lookup by name. Changing a
 * choice, daily selection, book or slot invalidates the old approval. */
export function featSelectionKey(feat:ImportedFeat):string{
  return JSON.stringify([feat.id,feat.name,feat.category,feat.level,feat.slot??null,feat.extra??null,
    feat.sourceBook??null,feat.dailyChoice??null,feat.isFreeArchetype??false]);
}
function validLink(link:FeatSourceLink|undefined):link is FeatSourceLink{
  return !!link&&validSource(link)&&text(link.acquisitionId)&&text(link.selectionKey);
}
const sameSource=(a:ReviewedFeatSource,b:ReviewedFeatSource)=>a.documentId===b.documentId&&a.revision===b.revision&&a.fingerprint===b.fingerprint;
function verified(link:FeatSourceLink|undefined,feat:ImportedFeat,ownerId:string,approved:readonly ReviewedFeatAcquisition[]):link is FeatSourceLink{
  return validLink(link)&&link.selectionKey===featSelectionKey(feat)&&text(ownerId)&&approved.filter(s=>validSource(s)&&sameSource(s,link)&&
    s.ownerId===ownerId&&s.acquisitionId===link.acquisitionId&&s.selectionKey===link.selectionKey).length===1;
}
/** Called only after a trusted creation/review adapter has established that
 * this exact acquisition corresponds to the approved document. Not an auto
 * lookup, eligibility validator or proof of mechanical completeness. */
export function attachReviewedFeatSource(feat:ImportedFeat,acquisitionId:string,source:ReviewedFeatAcquisition):ImportedFeat{
  if(!text(acquisitionId)||!validSource(source)||!text(source.ownerId)||source.acquisitionId!==acquisitionId||source.selectionKey!==featSelectionKey(feat))throw Error('Invalid reviewed feat source');
  if(feat.sourceLink)throw Error('Existing acquisition link must be explicitly reviewed before replacement');
  return {...feat,sourceLink:{acquisitionId,documentId:source.documentId,revision:source.revision,
    fingerprint:source.fingerprint,selectionKey:featSelectionKey(feat)}};
}
/** Read actual saved feat links, rejecting stale evidence, duplicate durable
 * acquisition IDs and ambiguous selections. Unlinked legacy feats are not
 * silently recognized as archive sources. */
export function collectPersistedFeatSources(owner:{id:string;sourceCharacterId?:string;feats?:readonly ImportedFeat[]},
  approved:readonly ReviewedFeatAcquisition[]):SourceInventory{
  const issues:RuleIssue[]=[],sources:RuntimeSource[]=[];
  const seen=new Set<string>();
  if(!text(owner.id)||!Array.isArray(owner.feats))return {sources,issues:[{code:'unknown-feat-inventory',ruleId:owner.id,message:'Authoritative saved feat inventory required'}]};
  for(const feat of owner.feats){
    if(feat.sourceLink===undefined)continue;
    const link=feat.sourceLink;
    if(!verified(link,feat,owner.sourceCharacterId??owner.id,approved)){
      issues.push({code:'stale-feat-source',ruleId:feat.id,message:'Selection or pinned source evidence changed'});continue;
    }
    if(seen.has(link.acquisitionId)||owner.feats.filter(f=>featSelectionKey(f)===link.selectionKey).length!==1){
      issues.push({code:'ambiguous-feat-source',ruleId:feat.id,message:'Duplicate acquisition or ambiguous saved selection'});continue;
    }
    seen.add(link.acquisitionId);
    sources.push({ownerId:owner.id,instanceId:link.acquisitionId,documentId:link.documentId,kind:'intrinsic',activation:'active'});
  }
  return {sources:issues.length?[]:sources,issues};
}
/** Preserve an exact existing link across a trusted sheet rebuild/re-import.
 * Changed or removed choices lose the link and require review. Do not copy
 * caller-supplied links from an untrusted imported character. */
export function reconcileFeatSourceLinks(previous:readonly ImportedFeat[],incoming:readonly ImportedFeat[],
  approved:readonly ReviewedFeatAcquisition[],ownerId:string):ImportedFeat[]{
  const ids=previous.flatMap(f=>validLink(f.sourceLink)?[f.sourceLink.acquisitionId]:[]);
  return incoming.map(feat=>{
    const {sourceLink:_untrusted,...plain}=feat;
    const key=featSelectionKey(plain);
    const candidates=previous.filter(f=>featSelectionKey(f)===key);
    if(candidates.length!==1||incoming.filter(f=>featSelectionKey(f)===key).length!==1)return plain;
    const link=candidates[0].sourceLink;
    if(!verified(link,plain,ownerId,approved)||ids.filter(id=>id===link.acquisitionId).length!==1)return plain;
    return {...plain,sourceLink:{...link}};
  });
}

/** Connect exact saved acquisitions to the reviewed-root handoff stamp.
 * Neither the source fingerprint nor the acquisition link alone suffices. */
export function collectStampedFeatSources(owner:{id:string;sourceCharacterId?:string;feats?:readonly ImportedFeat[]},
  approved:readonly ReviewedFeatAcquisition[]):{
    sources:readonly import('../core/reviewedRollProjection').StampedRuntimeSource[];
    issues:readonly RuleIssue[];
  }{
  const result=collectPersistedFeatSources(owner,approved);
  if(result.issues.length)return {sources:[],issues:result.issues};
  return {issues:[],sources:result.sources.map(acquisition=>{
    const link=owner.feats!.find(f=>f.sourceLink?.acquisitionId===acquisition.instanceId)!.sourceLink!;
    return {acquisition,revision:link.revision,fingerprint:link.fingerprint};
  })};
}
