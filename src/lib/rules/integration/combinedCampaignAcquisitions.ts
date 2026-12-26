import type {CampaignState,CharacterSheet} from '../../../types/pf2e';
import type {CharacterBuilderDraft} from '../../pf2eBuilderData';
import {stageCombinedRestrictedRosterMember,validateRestrictedSpellCampaign} from './restrictedSpellJournal';
import {recordGeneralCreation,validCampaignGeneralAcquisitions} from './campaignGeneralAcquisitions';
import {REVIEWED_GENERAL_PILOT_SOURCES} from './reviewedGeneralPilotRegistry';
import type {RestrictedSpellReviewPort,RestrictedSpellSelection} from './reviewedRestrictedSpellAcquisition';
import {equalJson} from '../core/predicates';

type Scope=Pick<CampaignState,'id'|'roster'|'reviewedGeneralAcquisitions'|'restrictedSpellJournal'>;
type Failure={ok:false;reason:string};
const fail=(reason:string):Failure=>({ok:false,reason});
const same=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)));
/** Do not prune existing invalid records as a side effect of creating a
 * restricted owner. The host must explicitly resolve any invalid journal. */
export function validateCombinedCampaignAcquisitions(state:Scope):Failure|{ok:true}{
 const restricted=validateRestrictedSpellCampaign(state);
 if(!restricted.ok)return restricted;
 const raw=state.reviewedGeneralAcquisitions??[];
 if(!Array.isArray(raw)||!same(raw,validCampaignGeneralAcquisitions(state)))return fail('invalid-general-journal');
 return {ok:true};
}
/** Single pure commit candidate using the actual initiative journal validator
 * and code-owned general source catalog. Restricted access approval is a
 * separate port. The host must publish only this success result in one
 * campaign update; no partial roster or journal writes. */
export function createCombinedCampaignCharacter<T extends Scope>(state:T,draft:CharacterBuilderDraft,
 pick:RestrictedSpellSelection,review:RestrictedSpellReviewPort,identity?:{id:string;createdAt:string}):Failure|{ok:true;state:T;character:CharacterSheet}{
 const before=validateCombinedCampaignAcquisitions(state);if(!before.ok)return before;
 const sources=REVIEWED_GENERAL_PILOT_SOURCES.map(({documentId,revision,fingerprint})=>({documentId,revision,fingerprint}));
 const staged=stageCombinedRestrictedRosterMember(state,draft,pick,review,sources,identity);if(!staged.ok)return staged;
 const records=recordGeneralCreation(staged.state,staged.character,staged.generalApprovals);
 const match=records.filter(r=>r.characterId===staged.character.id);
 if(staged.generalApprovals.length?match.length!==1||!same(match[0].approvals,staged.generalApprovals):match.length!==0)
  return fail('combined-general-journal-rejected');
 const next:T={...staged.state,reviewedGeneralAcquisitions:records};
 const checked=validateCombinedCampaignAcquisitions(next);
 return checked.ok?{ok:true,state:next,character:staged.character}:checked;
}
