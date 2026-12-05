import type { CharacterSheet, FeatRuleChoice, IntrinsicGrantChoiceHint, IntrinsicGrantSlot } from '../../../types/pf2e';
import type { RuleIssue } from '../core/contracts';
import type { StampedRuntimeSource } from '../core/reviewedRollProjection';
import { BUILDER_ANCESTRIES } from '../../../data/characterBuilder/ancestries';
import { BUILDER_CLASSES } from '../../../data/characterBuilder/classes';
import { ancestrySourceFacts, classSourceFacts, characterSourceRevision } from '../../characterSourceFacts';
import { intrinsicSelectionKey, sameReviewedChoice, validChoiceHint, validIntrinsicChoiceHint, type AcquiredChoice } from './reviewedChoiceSelections';
export { intrinsicSelectionKey } from './reviewedChoiceSelections';
export type { IntrinsicGrantSlot } from '../../../types/pf2e';

/** Independent acquisition review for a native selected intrinsic root.
 * The key detects changes to the selected class/subclass/ancestry/heritage.
 * Neither a saved name nor an exact source ID alone authorizes mechanics.
 * No generic flag writes are introduced. */
export interface ReviewedIntrinsicAcquisition {
 readonly ownerId:string;
 readonly slot:IntrinsicGrantSlot;
 readonly selectionKey:string;
 readonly documentId:string;
 readonly revision:string;
 readonly fingerprint:string;
}
export type IntrinsicGrantOwner={
 readonly id:string;readonly sourceCharacterId?:string;readonly level:number;readonly className?:string;
 readonly playerAncestry?:string;readonly playerHeritage?:string;readonly playerSubclass?:string;
};
export type IntrinsicGrantInventory={readonly sources:readonly StampedRuntimeSource[];readonly issues:readonly RuleIssue[]};
const nonempty=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const slots=new Set<IntrinsicGrantSlot>(['class','ancestry','heritage']);
/** Match the independent exact source review to the selected native builder
 * option. A class display lookup is only a cross-check; its candidate ID
 * cannot create a review. Imported/ambiguous/unavailable options remain
 * unresolved instead of picking a default or alias. */
function selectedSourceId(sheet:CharacterSheet,slot:IntrinsicGrantSlot):string|undefined{
 if(slot==='class'){
  if(BUILDER_CLASSES.filter(c=>c.name===sheet.className).length!==1)return undefined;
  const source=classSourceFacts(sheet.className);
  return source?.name===sheet.className?source.id:undefined;
 }
 const options=BUILDER_ANCESTRIES.filter(a=>a.name===sheet.ancestry);
 if(options.length!==1)return undefined;
 const ancestry=options[0];
 if(!ancestry.sourceId||ancestrySourceFacts(sheet.ancestry,ancestry.sourceId)?.id!==ancestry.sourceId)return undefined;
 if(slot==='ancestry')return ancestry.sourceId;
 const heritages=ancestry.heritages.filter(h=>h.name===sheet.heritage);
 return heritages.length===1?heritages[0].sourceId:undefined;
}
/** Recompute fixed intrinsic roots from the authoritative character sheet.
 * Encounter use requires the matching authoritative parent sheet and current
 * native selection snapshot; persisted choice hints live on the sheet.
 * The catalog projector still validates the complete reviewed document
 * inventory and rejects missing root choices. */
export function collectReviewedIntrinsicGrantSources(sheet:CharacterSheet,owner:IntrinsicGrantOwner,
 approved:readonly ReviewedIntrinsicAcquisition[]):IntrinsicGrantInventory{
 const issues:RuleIssue[]=[],sources:StampedRuntimeSource[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 const relevant=approved.filter(a=>a.ownerId===sheet.id);
 if(!relevant.length)return {sources,issues};
 if(!nonempty(sheet.id)||!nonempty(owner.id)||!Number.isSafeInteger(sheet.level)||sheet.level<1||sheet.level>20||
    owner.level!==sheet.level||owner.className!==sheet.className||
    (owner.sourceCharacterId===undefined?owner.id!==sheet.id:
     owner.sourceCharacterId!==sheet.id||owner.playerAncestry!==sheet.ancestry||owner.playerHeritage!==sheet.heritage||
     (owner.playerSubclass??null)!==(sheet.subclass??null))){
  fail('invalid-intrinsic-owner',sheet.id,'Authoritative matching character selection and current encounter level required');
  return {sources:[],issues};
 }
 const seen=new Set<IntrinsicGrantSlot>();
 for(const review of relevant){
  if(!slots.has(review.slot)||seen.has(review.slot)||!nonempty(review.documentId)||
    !hash(review.fingerprint)||review.revision!==characterSourceRevision){
   fail('invalid-intrinsic-review',review.documentId,'Duplicate slot, invalid identity or stale source revision');continue;
  }
  seen.add(review.slot);
  const selected=selectedSourceId(sheet,review.slot);
  if(!selected||selected!==review.documentId||review.selectionKey!==intrinsicSelectionKey(sheet,review.slot)){
   fail('stale-intrinsic-selection',review.documentId,'Native selected option no longer matches exact reviewed source');continue;
  }
  sources.push({
   acquisition:{ownerId:owner.id,instanceId:JSON.stringify(['intrinsic-selection',sheet.id,review.slot,review.documentId]),
    documentId:review.documentId,kind:'intrinsic',activation:'active'},
   revision:review.revision,fingerprint:review.fingerprint
  });
 }
 return {sources:issues.length?[]:sources.sort((a,b)=>a.acquisition.instanceId.localeCompare(b.acquisition.instanceId)),issues};
}

/** Independent choice decisions for fixed intrinsic selections. */
export interface ReviewedIntrinsicChoiceDecision extends ReviewedIntrinsicAcquisition, FeatRuleChoice {}
const sameReview=(a:ReviewedIntrinsicAcquisition,b:ReviewedIntrinsicAcquisition)=>a.ownerId===b.ownerId&&a.slot===b.slot&&
 a.selectionKey===b.selectionKey&&a.documentId===b.documentId&&a.revision===b.revision&&a.fingerprint===b.fingerprint;
type ChoiceInventory={readonly choices:readonly AcquiredChoice[];readonly issues:readonly RuleIssue[]};
function validateDecisions(sheet:CharacterSheet,approved:readonly ReviewedIntrinsicAcquisition[],decisions:readonly ReviewedIntrinsicChoiceDecision[]):readonly RuleIssue[]{
 const relevant=decisions.filter(d=>d.ownerId===sheet.id);
 const seen=new Set<string>();
 for(const decision of relevant){
  const key=JSON.stringify([decision.slot,decision.occurrenceId]);
  if(!validChoiceHint(decision,decision.documentId)||seen.has(key)||approved.filter(a=>sameReview(a,decision)).length!==1)
   return [{code:'unbound-intrinsic-choice',ruleId:decision.occurrenceId,message:'Unique independently reviewed intrinsic choice decision required'}];
  seen.add(key);
 }
 return [];
}
/** Compare hints on the authoritative parent sheet to independent decisions;
 * runtime owner IDs are rebased only after native parent identity validation. */
export function collectReviewedIntrinsicChoices(sheet:CharacterSheet,owner:IntrinsicGrantOwner,
 approved:readonly ReviewedIntrinsicAcquisition[],decisions:readonly ReviewedIntrinsicChoiceDecision[]):ChoiceInventory{
 const roots=collectReviewedIntrinsicGrantSources(sheet,owner,approved);
 if(roots.issues.length)return {choices:[],issues:roots.issues};
 const invalid=validateDecisions(sheet,approved,decisions);
 if(invalid.length)return {choices:[],issues:invalid};
 const hints=sheet.intrinsicGrantChoices??[];
 const fail=(id:string,message:string):ChoiceInventory=>({choices:[],issues:[{code:'unresolved-intrinsic-choice',ruleId:id,message}]});
 if(!Array.isArray(hints)||hints.length>3||!Array.from(hints).every(validIntrinsicChoiceHint)||new Set(hints.map(h=>h.slot)).size!==hints.length)
  return fail(sheet.id,'Malformed or duplicate saved intrinsic choice inventory');
 const relevant=approved.filter(a=>a.ownerId===sheet.id);
 if(hints.some(h=>!relevant.some(a=>sameReview(a,h))))
  return fail(sheet.id,'Saved intrinsic choice has no matching independent acquisition');
 const choices:AcquiredChoice[]=[];
 for(const review of relevant){
  const stamp=roots.sources.find(r=>r.acquisition.documentId===review.documentId&&
    r.acquisition.instanceId===JSON.stringify(['intrinsic-selection',sheet.id,review.slot,review.documentId]));
  if(!stamp)return fail(review.documentId,'Exact acquired intrinsic root required');
  const expected=decisions.filter(d=>sameReview(d,review));
  const saved=hints.find(h=>sameReview(h,review))?.choices??[];
  if(saved.length!==expected.length||saved.some(h=>expected.filter(d=>sameReviewedChoice(h,d)).length!==1))
   return fail(review.documentId,'Saved intrinsic choices differ from independently reviewed decisions');
  for(const hint of saved){
   choices.push({ownerId:owner.id,acquisitionId:stamp.acquisition.instanceId,documentId:review.documentId,
    occurrenceId:hint.occurrenceId,rawFingerprint:hint.rawFingerprint,value:hint.value});
  }
 }
 return {choices,issues:[]};
}
/** Prepare hints for an atomic character acquisition transaction. The
 * graph validates actual eligibility and all dependent grants before commit.
 * This helper alone does not authorize mechanics. */
export function applyReviewedIntrinsicChoices(sheet:CharacterSheet,approved:readonly ReviewedIntrinsicAcquisition[],
 decisions:readonly ReviewedIntrinsicChoiceDecision[]):{ok:true;sheet:CharacterSheet}|{ok:false;issues:readonly RuleIssue[]}{
 const roots=collectReviewedIntrinsicGrantSources(sheet,sheet,approved);
 if(roots.issues.length)return {ok:false,issues:roots.issues};
 const invalid=validateDecisions(sheet,approved,decisions);
 if(invalid.length)return {ok:false,issues:invalid};
 const hints:IntrinsicGrantChoiceHint[]=approved.filter(a=>a.ownerId===sheet.id).flatMap(review=>{
  const choices=decisions.filter(d=>sameReview(d,review)).map(({occurrenceId,rawFingerprint,value})=>({occurrenceId,rawFingerprint,value}));
  return choices.length?[{...review,choices}]:[];
 });
 const candidate={...sheet,intrinsicGrantChoices:hints.length?hints:undefined};
 const verified=collectReviewedIntrinsicChoices(candidate,candidate,approved,decisions);
 return verified.issues.length?{ok:false,issues:verified.issues}:{ok:true,sheet:candidate};
}
