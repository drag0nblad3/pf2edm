import type { CharacterBuilderDraft } from '../../pf2eBuilderData';
import { buildReviewedGeneralCharacter } from './reviewedGeneralAcquisition';
import { REVIEWED_GENERAL_PILOT_SOURCES, INITIATIVE_PILOT_ROOT, FLEET_PILOT_ROOT } from './reviewedGeneralPilotRegistry';
import { planReviewedDerivedSpeed, type NativeBuilderLandSpeedObservation } from './reviewedDerivedSpeed';
import type { ReviewedInitiativeAuthority } from './reviewedInitiativeReplacement';

/** Candidate trusted creation-to-settlement boundary. This is called only
 * with the live native builder draft, not a loaded sheet. The output authority
 * is an in-memory bundle for the newly constructed character. It must NOT
 * be recreated from persisted sourceLink/choice hints. Production UI and
 * campaign persistence still require independent review before calling it. */
export function buildReviewedPilotCharacter(draft:CharacterBuilderDraft,identity?:{id:string;createdAt:string}){
 let observation:NativeBuilderLandSpeedObservation|undefined;
 const created=buildReviewedGeneralCharacter(draft,REVIEWED_GENERAL_PILOT_SOURCES.map(({documentId,revision,fingerprint})=>({documentId,revision,fingerprint})),o=>{observation=o;},identity);
 if(!created.ok)return created;
 const initiativeApprovals=created.approvals.filter(a=>a.documentId===INITIATIVE_PILOT_ROOT.source.id);
 const authority:ReviewedInitiativeAuthority[]=initiativeApprovals.length===1?
  [{characterId:created.sheet.id,approvals:created.approvals,root:INITIATIVE_PILOT_ROOT}]:[];
 // Compare, never replace or mutate the established builder Speed here.
 const fleetShadow=created.approvals.some(a=>a.documentId===FLEET_PILOT_ROOT.source.id)?
  planReviewedDerivedSpeed(created.sheet,observation,created.approvals,FLEET_PILOT_ROOT):undefined;
 return {...created,authority,fleetShadow};
}
