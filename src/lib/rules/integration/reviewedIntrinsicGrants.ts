import type { CharacterSheet } from '../../../types/pf2e';
import type { RuleIssue } from '../core/contracts';
import type { StampedRuntimeSource } from '../core/reviewedRollProjection';
import { BUILDER_ANCESTRIES } from '../../../data/characterBuilder/ancestries';
import { BUILDER_CLASSES } from '../../../data/characterBuilder/classes';
import { ancestrySourceFacts, classSourceFacts, characterSourceRevision } from '../../characterSourceFacts';

/** Independent acquisition review for a native selected intrinsic root.
 * The key detects changes to the selected class/subclass/ancestry/heritage.
 * Neither a saved name nor an exact source ID alone authorizes mechanics.
 * No generic flag writes or new persistence fields are introduced. */
export type IntrinsicGrantSlot='class'|'ancestry'|'heritage';
export interface ReviewedIntrinsicAcquisition {
 readonly ownerId:string;
 readonly slot:IntrinsicGrantSlot;
 readonly selectionKey:string;
 readonly documentId:string;
 readonly revision:string;
 readonly fingerprint:string;
}
export type IntrinsicGrantOwner={readonly id:string;readonly sourceCharacterId?:string;readonly level:number;readonly className?:string};
export type IntrinsicGrantInventory={readonly sources:readonly StampedRuntimeSource[];readonly issues:readonly RuleIssue[]};
const nonempty=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const slots=new Set<IntrinsicGrantSlot>(['class','ancestry','heritage']);
export function intrinsicSelectionKey(sheet:Pick<CharacterSheet,'className'|'subclass'|'ancestry'|'heritage'>,slot:IntrinsicGrantSlot):string{
 switch(slot){
  case 'class':return JSON.stringify([slot,sheet.className,sheet.subclass??null]);
  case 'ancestry':return JSON.stringify([slot,sheet.ancestry]);
  case 'heritage':return JSON.stringify([slot,sheet.ancestry,sheet.heritage]);
 }
}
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
 * Encounter use requires a matching native parent sheet and current level;
 * combatants do not currently persist all ancestry/heritage selection data.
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
    (owner.sourceCharacterId===undefined?owner.id!==sheet.id:owner.sourceCharacterId!==sheet.id)){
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
