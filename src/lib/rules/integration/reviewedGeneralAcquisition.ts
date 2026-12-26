import type { CharacterBuilderDraft } from '../../pf2eBuilderData';
import { buildCharacterSheetFromDraft } from '../../pf2eBuilderData';
import { exactGeneralFeat } from '../../generalFeatSlots';
import type { NativeBuilderLandSpeedObservation } from './reviewedDerivedSpeed';
import { applyReviewedFeatAcquisitions, featSelectionKey, type ReviewedFeatAcquisition, type ReviewedFeatSource } from './persistedFeatSources';

/** Trusted creation boundary. Independent reviewed source catalog is an
 * explicit input, not a saved character property or raw compiler report.
 * Native builder performs the actual slot assignment and materialization.
 * No new rule execution or provider selection occurs here. */
export function buildReviewedGeneralCharacter(draft:CharacterBuilderDraft, reviewed:readonly ReviewedFeatSource[], onLandSpeed?:(observation:NativeBuilderLandSpeedObservation)=>void,identity?:{id:string;createdAt:string}){
 const sheet=buildCharacterSheetFromDraft(draft,onLandSpeed,undefined,identity);
 const picks=draft.reviewedGeneralChoices??[], accepted=sheet.generalFeatSourceChoices??[];
 const fail=(reason:string)=>({ok:false as const,reason});
 if(picks.length!==accepted.length)return fail('invalid-or-conflicting-general-slot');
 const approvals:ReviewedFeatAcquisition[]=[];
 for(const choice of accepted){
   const source=exactGeneralFeat(choice.documentId);
   if(!source||source.revision!==choice.revision)return fail('unknown-exact-source');
   const matches=reviewed.filter(r=>r.documentId===choice.documentId);
   if(matches.length!==1||matches[0].revision!==choice.revision||!/^[a-f0-9]{64}$/.test(matches[0].fingerprint))return fail('missing-or-stale-independent-review');
   const feats=sheet.feats.filter(f=>f.name===source.name&&f.category==='General'&&f.slot===choice.slotLabel&&f.sourceBook===source.sourceBook);
   if(feats.length!==1)return fail('missing-or-ambiguous-materialized-selection');
   const feat=feats[0];
   approvals.push({...matches[0],ownerId:sheet.id,acquisitionId:JSON.stringify([sheet.id,'general-slot',choice.slotLabel,source.documentId]),selectionKey:featSelectionKey(feat)});
 }
 const result=applyReviewedFeatAcquisitions(sheet,approvals);
 return result.ok?{ok:true as const,sheet:result.sheet,approvals}:fail('acquisition-review-rejected');
}
