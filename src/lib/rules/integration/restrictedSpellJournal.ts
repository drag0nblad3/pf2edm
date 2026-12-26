import type {CharacterSheet} from '../../../types/pf2e';
import type {CharacterBuilderDraft} from '../../pf2eBuilderData';
import catalog from '../../../data/compendium/reviewed-restricted-spell-sources.json';
import inventory from '../../../data/compendium/owned-rule-inventory.json';
import {buildReviewedRestrictedSpellCharacter,buildCombinedReviewedSpellCharacter,expectedReviewedRestrictedSpells,
 type RestrictedSpellApproval,type RestrictedSpellReviewPort,type RestrictedSpellSelection} from './reviewedRestrictedSpellAcquisition';
import type {RestrictedSpellAuthority} from './restrictedSpellAuthority';
import type {ReviewedFeatAcquisition,ReviewedFeatSource} from './persistedFeatSources';
import type {NativeBuilderLandSpeedObservation} from './reviewedDerivedSpeed';

/** Separate campaign-owned record, never a field on a character or blueprint.
 * The offline campaign store is the trust boundary, not a cryptographic log.
 * A missing journal is legacy-compatible only when no candidate is present. */
export interface RestrictedSpellJournal {
 readonly version:1;
 readonly campaignId:string;
 readonly approvals:readonly RestrictedSpellApproval[];
}
export interface RestrictedSpellCampaignState {
 id:string;
 roster:CharacterSheet[];
 restrictedSpellJournal?:RestrictedSpellJournal;
}
type Failure={ok:false;reason:string};
const fail=(reason:string):Failure=>({ok:false,reason});
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown):v is string=>typeof v==='string'&&v.length>0;
function validApproval(v:unknown):v is RestrictedSpellApproval{
 if(!object(v)||!text(v.ownerId)||v.revision!==catalog.revision||
  typeof v.casterIndex!=='number'||!Number.isSafeInteger(v.casterIndex)||v.casterIndex<0)return false;
 const common=['kind','revision','ownerId','classId','featureId','casterIndex'];
 if(v.kind==='curriculum'){
  return Object.keys(v).length===common.length+1&&Object.keys(v).every(k=>common.includes(k)||k==='schoolId')&&
   v.classId===catalog.classes.wizard&&v.featureId===catalog.features.arcaneSchool&&
   catalog.schools.some(s=>s.id===v.schoolId&&s.curriculum!==null);
 }
 if(v.kind==='font'){
  return Object.keys(v).length===common.length+2&&Object.keys(v).every(k=>common.includes(k)||k==='deityId'||k==='choice')&&
   v.classId===catalog.classes.cleric&&v.featureId===catalog.features.divineFont&&
   (v.choice==='heal'||v.choice==='harm')&&inventory.deities.some(d=>d.id===v.deityId&&d.font.some(c=>c===v.choice));
 }
 return false;
}
/** Validate complete roster and journal together. Do not repair or synthesize
 * approvals from profiles; unknown versions and orphan records fail closed. */
export function validateRestrictedSpellCampaign(state:RestrictedSpellCampaignState):
 Failure|{ok:true;journal:RestrictedSpellJournal;authority:RestrictedSpellAuthority}{
 if(!text(state.id)||!Array.isArray(state.roster))return fail('invalid-campaign');
 const raw:unknown=state.restrictedSpellJournal;
 let approvals:readonly RestrictedSpellApproval[]=[];
 if(raw!==undefined){
  if(!object(raw)||raw.version!==1||raw.campaignId!==state.id||!Array.isArray(raw.approvals)||
   Object.keys(raw).length!==3||!raw.approvals.every(validApproval))return fail('invalid-restricted-journal');
  approvals=raw.approvals;
 }
 try{
  const owners=new Set(state.roster.map(s=>s.id));
  if(owners.size!==state.roster.length||approvals.some(a=>!owners.has(a.ownerId))||
   new Set(approvals.map(a=>a.ownerId)).size!==approvals.length)return fail('orphan-or-duplicate-restricted-acquisition');
  if(approvals.some(a=>state.roster.find(s=>s.id===a.ownerId)?.source!=='builder'))return fail('restricted-approval-requires-native-owner');
  const expected=expectedReviewedRestrictedSpells(state.roster,approvals);
  if(!expected.ok)return expected;
  return {ok:true,journal:{version:1,campaignId:state.id,approvals:approvals.map(a=>({...a}))},authority:expected.authority};
 }catch{return fail('malformed-restricted-resource-state');}
}
/** Single pure creation operation: the trusted review callback runs against
 * the native materialized owner; sheet and approval are committed together.
 * Never call from imported sheet data or automatically replay on load. */
export function createRestrictedSpellRosterMember<T extends RestrictedSpellCampaignState>(state:T,
 draft:CharacterBuilderDraft,pick:RestrictedSpellSelection,review:RestrictedSpellReviewPort):
 Failure|{ok:true;state:T;character:CharacterSheet}{
 const current=validateRestrictedSpellCampaign(state);if(!current.ok)return current;
 const created=buildReviewedRestrictedSpellCharacter(draft,pick,review);if(!created.ok)return created;
 return commitRestrictedCreation(state,current.journal,created.sheet,created.approval);
}
function commitRestrictedCreation<T extends RestrictedSpellCampaignState>(state:T,journal:RestrictedSpellJournal,
 sheet:CharacterSheet,approval:RestrictedSpellApproval):Failure|{ok:true;state:T;character:CharacterSheet}{
 if(state.roster.some(s=>s.id===sheet.id))return fail('duplicate-owner');
 const next:T={...state,roster:[...state.roster,sheet],
  restrictedSpellJournal:{...journal,approvals:[...journal.approvals,approval]}};
 const checked=validateRestrictedSpellCampaign(next);if(!checked.ok)return checked;
 return {ok:true,state:next,character:sheet};
}
/** Stage both acquisitions for the host's single campaign commit. The caller
 * must validate and record generalApprovals using the initiative journal
 * before publishing the returned state; no shared application wiring here. */
export function stageCombinedRestrictedRosterMember<T extends RestrictedSpellCampaignState>(state:T,
 draft:CharacterBuilderDraft,pick:RestrictedSpellSelection,review:RestrictedSpellReviewPort,reviewedGeneral:readonly ReviewedFeatSource[],identity?:{id:string;createdAt:string}):
 Failure|{ok:true;state:T;character:CharacterSheet;generalApprovals:readonly ReviewedFeatAcquisition[];landSpeedObservation?:NativeBuilderLandSpeedObservation}{
 const current=validateRestrictedSpellCampaign(state);if(!current.ok)return current;
 const created=buildCombinedReviewedSpellCharacter(draft,pick,review,reviewedGeneral,identity);if(!created.ok)return created;
 const staged=commitRestrictedCreation(state,current.journal,created.sheet,created.approval);
 return staged.ok?{...staged,generalApprovals:created.generalApprovals,landSpeedObservation:created.landSpeedObservation}:staged;
}
/** Ordinary edits, level-up and reslices retain the journal; changed school,
 * deity, owner or caster identity requires a new explicit review route.
 * Never use this to authorize a new imported candidate. */
export function replaceRestrictedSpellRosterMember<T extends RestrictedSpellCampaignState>(state:T,updated:CharacterSheet):
 Failure|{ok:true;state:T}{
 const current=validateRestrictedSpellCampaign(state);if(!current.ok)return current;
 if(state.roster.filter(s=>s.id===updated.id).length!==1)return fail('unknown-owner');
 const next:T={...state,roster:state.roster.map(s=>s.id===updated.id?updated:s)};
 const checked=validateRestrictedSpellCampaign(next);
 return checked.ok?{ok:true,state:next}:checked;
}
/** Explicit deletion only. Host remains responsible for party/session
 * references and any active-encounter policy before invoking this operation. */
export function removeRestrictedSpellRosterMember<T extends RestrictedSpellCampaignState>(state:T,ownerId:string):
 Failure|{ok:true;state:T}{
 const current=validateRestrictedSpellCampaign(state);if(!current.ok)return current;
 if(state.roster.filter(s=>s.id===ownerId).length!==1)return fail('unknown-owner');
 const next:T={...state,roster:state.roster.filter(s=>s.id!==ownerId),
  restrictedSpellJournal:{...current.journal,approvals:current.journal.approvals.filter(a=>a.ownerId!==ownerId)}};
 const checked=validateRestrictedSpellCampaign(next);
 return checked.ok?{ok:true,state:next}:checked;
}
