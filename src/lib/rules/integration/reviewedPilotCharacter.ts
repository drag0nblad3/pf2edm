import type { CharacterBuilderDraft } from '../../pf2eBuilderData';
import { buildReviewedGeneralCharacter } from './reviewedGeneralAcquisition';
import { GENERAL_PILOT_SOURCES, INITIATIVE_PILOT_ROOT } from './reviewedGeneralPilotRegistry';
import type { ReviewedInitiativeAuthority } from './reviewedInitiativeReplacement';

/** Candidate trusted creation-to-settlement boundary. This is called only
 * with the live native builder draft, not a loaded sheet. The output authority
 * is an in-memory bundle for the newly constructed character. It must NOT
 * be recreated from persisted sourceLink/choice hints. Production UI and
 * campaign persistence still require independent review before calling it. */
export function buildReviewedPilotCharacter(draft:CharacterBuilderDraft){
 const created=buildReviewedGeneralCharacter(draft,GENERAL_PILOT_SOURCES.map(({documentId,revision,fingerprint})=>({documentId,revision,fingerprint})));
 if(!created.ok)return created;
 const initiativeApprovals=created.approvals.filter(a=>a.documentId===INITIATIVE_PILOT_ROOT.source.id);
 const authority:ReviewedInitiativeAuthority[]=initiativeApprovals.length===1?
  [{characterId:created.sheet.id,approvals:created.approvals,root:INITIATIVE_PILOT_ROOT}]:[];
 return {...created,authority};
}
