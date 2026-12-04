import type { CharacterSheet, FeatSourceLink, ImportedFeat } from '../../../types/pf2e';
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
/** Preserve old structurally valid link hints when no trusted catalog is
 * available at the rebuild boundary. They are NOT acquisition evidence:
 * collectPersistedFeatSources must independently verify each one. Incoming
 * links are always stripped, and changed/ambiguous selections lose hints. */
export function carryFeatSourceHints(previous:readonly ImportedFeat[],incoming:readonly ImportedFeat[]):ImportedFeat[]{
  const ids=previous.flatMap(f=>validLink(f.sourceLink)?[f.sourceLink.acquisitionId]:[]);
  return incoming.map(feat=>{
    const {sourceLink:_untrusted,...plain}=feat;
    const key=featSelectionKey(plain);
    const candidates=previous.filter(f=>featSelectionKey(f)===key);
    if(candidates.length!==1||incoming.filter(f=>featSelectionKey(f)===key).length!==1)return plain;
    const link=candidates[0].sourceLink;
    if(!validLink(link)||link.selectionKey!==key||ids.filter(id=>id===link.acquisitionId).length!==1)return plain;
    return {...plain,sourceLink:{...link}};
  });
}
/** Revalidate hints immediately when trusted acquisition evidence is available. */
export function reconcileFeatSourceLinks(previous:readonly ImportedFeat[],incoming:readonly ImportedFeat[],
  approved:readonly ReviewedFeatAcquisition[],ownerId:string):ImportedFeat[]{
  return carryFeatSourceHints(previous,incoming).map(feat=>{
    if(verified(feat.sourceLink,feat,ownerId,approved))return feat;
    const {sourceLink:_unverified,...plain}=feat;return plain;
  });
}
/** Trusted review service for a completed native builder/import sheet.
 * Every supplied approval must target exactly one existing selection. No
 * selection, level, rule or other native sheet field is modified. */
export function applyReviewedFeatAcquisitions(sheet:CharacterSheet,approved:readonly ReviewedFeatAcquisition[]):
  {readonly ok:true;readonly sheet:CharacterSheet}|{readonly ok:false;readonly issues:readonly RuleIssue[]}{
  const issues:RuleIssue[]=[];
  const fail=(id:string,message:string)=>issues.push({code:'invalid-feat-acquisition-review',ruleId:id,message});
  const ownerReviews=approved.filter(a=>a.ownerId===sheet.id);
  const keys=new Set<string>(),ids=new Set<string>();
  const replacements=new Map<string,ImportedFeat>();
  for(const review of ownerReviews){
    if(!validSource(review)||!text(review.acquisitionId)||!text(review.selectionKey)||keys.has(review.selectionKey)||ids.has(review.acquisitionId)){
      fail(review.documentId,'Duplicate or malformed acquisition review');continue;
    }
    keys.add(review.selectionKey);ids.add(review.acquisitionId);
    const matches=sheet.feats.filter(f=>featSelectionKey(f)===review.selectionKey);
    if(matches.length!==1){fail(review.documentId,'Exact unique completed sheet selection required');continue;}
    const feat=matches[0];
    if(feat.sourceLink&&!verified(feat.sourceLink,feat,sheet.id,[review])){
      fail(review.documentId,'Existing acquisition link conflicts with review');continue;
    }
    replacements.set(review.selectionKey,feat.sourceLink?feat:attachReviewedFeatSource(feat,review.acquisitionId,review));
  }
  if(issues.length)return {ok:false,issues};
  const next={...sheet,feats:sheet.feats.map(f=>replacements.get(featSelectionKey(f))??f)};
  const check=collectPersistedFeatSources(next,ownerReviews);
  return check.issues.length?{ok:false,issues:check.issues}:{ok:true,sheet:next};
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

/** Rules text alone is not evidence of execution. */
export function featAutomationStatus(feat:ImportedFeat):{automated:boolean;label:string}{
 const automated=feat.ruleStatus==='automated'&&feat.combatActionKey!=='custom_active';
 return {automated,label:automated?'Automated':feat.ruleStatus==='custom'?'Not automated · Needs review':'Not automated · Manual adjudication'};
}
