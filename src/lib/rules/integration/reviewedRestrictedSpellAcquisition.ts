import {withSplinterFaith} from '../spellcasting/splinterFaith';
import {withCreatedDomainFeats} from '../spellcasting/domainFeats';
import type {CharacterSheet} from '../../../types/pf2e';
import {buildCharacterSheetFromDraft,type CharacterBuilderDraft} from '../../pf2eBuilderData';
import {buildCreationRecordFromDraft,buildInitialLevelHistoryFromDraft} from '../../characterBuildRecord';
import {ensurePreparedSlots} from '../../spellcasting';
import {buildReviewedGeneralCharacter} from './reviewedGeneralAcquisition';
import type {ReviewedFeatSource} from './persistedFeatSources';
import type {NativeBuilderLandSpeedObservation} from './reviewedDerivedSpeed';
import catalog from '../../../data/compendium/reviewed-restricted-spell-sources.json';
import {addReviewedWizardCurriculumBook} from '../spellcasting/wizardSpellbook';
import {installReviewedCurriculum,REVIEWED_CURRICULUM_ADVANCEMENT_MAX_LEVEL} from './curriculumResources';
import {bindReviewedFontChoice,fontChoiceEligible} from './fontChoice';
import {bindNativeClericDomain,bindClericDeitySpells,bindNativeClericDeityBenefits} from './clericDomains';
import {validateRestrictedSpellProfile,type RestrictedSpellAuthority} from './restrictedSpellAuthority';

export type RestrictedSpellSelection=
 | {kind:'curriculum';schoolId:string;revision:string}
 | {kind:'font';deityId:string;choice:'heal'|'harm';revision:string};
export type RestrictedSpellApproval=Readonly<RestrictedSpellSelection & {
 ownerId:string;classId:string;featureId:string;casterIndex:number;
}>;
export type RestrictedSpellReviewPort=(request:RestrictedSpellApproval)=>RestrictedSpellApproval|undefined;
function approvalMatches(a:RestrictedSpellApproval,b:RestrictedSpellApproval):boolean{
 if(a.ownerId!==b.ownerId||a.classId!==b.classId||a.featureId!==b.featureId||
  a.casterIndex!==b.casterIndex||a.revision!==b.revision||a.kind!==b.kind)return false;
 return a.kind==='curriculum'&&b.kind==='curriculum'?a.schoolId===b.schoolId:
  a.kind==='font'&&b.kind==='font'&&a.deityId===b.deityId&&a.choice===b.choice;
}
function expectedRequest(sheet:CharacterSheet,pick:RestrictedSpellSelection):RestrictedSpellApproval|undefined{
 if(pick.revision!==catalog.revision||!Number.isSafeInteger(sheet.level)||sheet.level<1||sheet.level>(pick.kind==='curriculum'?REVIEWED_CURRICULUM_ADVANCEMENT_MAX_LEVEL:5))return;
 if(pick.kind==='curriculum'){
  const school=catalog.schools.find(s=>s.id===pick.schoolId&&s.curriculum!==null);
  if(!school||sheet.className!=='Wizard'||sheet.subclass!==school.name)return;
 }else if(pick.kind==='font'){
  if(sheet.className!=='Cleric'||!['Warpriest','Cloistered Cleric'].includes(sheet.subclass??'')||
   !fontChoiceEligible({ownerId:sheet.id,deityId:pick.deityId,choice:pick.choice,revision:pick.revision}))return;
 }else return;
 const tradition=pick.kind==='curriculum'?'arcane':'divine';
 const matches=sheet.spellcasters.map((s,i)=>({s,i})).filter(({s})=>s.castingType==='prepared'&&s.tradition===tradition);
 if(matches.length!==1||matches[0].s.name!==(pick.kind==='curriculum'?'Wizard (Arcane)':'Cleric (Divine)'))return;
 const exactPick:RestrictedSpellSelection=pick.kind==='curriculum'?{kind:'curriculum',schoolId:pick.schoolId,revision:pick.revision}:
  {kind:'font',deityId:pick.deityId,choice:pick.choice,revision:pick.revision};
 return Object.freeze({...exactPick,ownerId:sheet.id,casterIndex:matches[0].i,
  classId:pick.kind==='curriculum'?catalog.classes.wizard:catalog.classes.cleric,
  featureId:pick.kind==='curriculum'?catalog.features.arcaneSchool:catalog.features.divineFont});
}
/** Native creation boundary. The user must explicitly select the archived
 * source. The builder offers only common deities and schools, so it accepts the
 * player's pick; a future uncommon option needs its own access review here.
 * A recommended school name, a matching source record, or a saved stamp
 * is never sufficient. */
export function buildReviewedRestrictedSpellCharacter(draft:CharacterBuilderDraft,pick:RestrictedSpellSelection,
 review:RestrictedSpellReviewPort,identity?:{id:string;createdAt:string}){
 // Do not bypass explicitly selected general feats in the standalone route.
 if(draft.reviewedGeneralChoices?.length)return {ok:false as const,reason:'combined-general-acquisition-required'};
 return bindNewRestrictedSpellCharacter(buildCharacterSheetFromDraft(draft,undefined,undefined,identity),draft,pick,review);
}
function bindNewRestrictedSpellCharacter(sheet:CharacterSheet,draft:CharacterBuilderDraft,pick:RestrictedSpellSelection,
 review:RestrictedSpellReviewPort){
 const fail=(reason:string)=>({ok:false as const,reason});
 if(sheet.source!=='builder'||draft.className!==sheet.className||draft.subclassName!==sheet.subclass||
  draft.level!==sheet.level||sheet.level>(pick.kind==='curriculum'?REVIEWED_CURRICULUM_ADVANCEMENT_MAX_LEVEL:5))return fail('invalid-materialized-draft');
 const request=expectedRequest(sheet,pick);
 if(!request)return fail('invalid-explicit-restricted-choice');
 // Starting weapons were opened for this deity; a different Font cannot keep them.
 if(request.kind==='font'&&draft.clericDeityId&&draft.clericDeityId!==request.deityId)return fail('cleric-deity-mismatch');
 const approval=review(request);
 if(!approval||!approvalMatches(request,approval))return fail('missing-or-mismatched-independent-approval');
 let sc=ensurePreparedSlots(sheet.spellcasters[request.casterIndex]);
 // School spellbook grants belong to the independently approved acquisition,
 // never to an unapproved preview or an imported school-name hint.
 if(request.kind==='curriculum'){
  const book=[...sc.spells];
  for(let rank=1;rank<=Math.min(9,Math.ceil(sheet.level/2));rank++){
   const count=rank===1?2:1;
   const additions=addReviewedWizardCurriculumBook(book,request.schoolId,rank,count,sheet.level);
   if(additions.length!==count&&rank<=4)return fail('missing-reviewed-curriculum-spellbook-grant');
   book.push(...additions);
  }
  sc={...sc,spells:book};
 }
 const bound=request.kind==='curriculum'?
  installReviewedCurriculum(sc,sheet.level,{schoolId:request.schoolId,revision:request.revision,ownerId:sheet.id},sheet.id,()=>true):
  bindReviewedFontChoice(sc,sheet.level,sheet.id,{deityId:request.deityId,choice:request.choice,revision:request.revision,ownerId:sheet.id},()=>true);
 if(!bound||!validateRestrictedSpellProfile(bound,sheet.level,sheet.id))return fail('invalid-native-resource-profile');
 const withGrants=request.kind==='font'?bindClericDeitySpells(bound,sheet.level):bound;
 if(!withGrants)return fail('invalid-cleric-deity-spell-grant');
 const materialized={...sheet,spellcasters:sheet.spellcasters.map((s,i)=>i===request.casterIndex?withGrants:s)};
 const withDeity=request.kind==='font'?bindNativeClericDeityBenefits(materialized,request.deityId,draft.clericSanctification):materialized;
 if(!withDeity)return fail('invalid-cleric-deity-benefits');
 const withDomain=request.kind==='font'?bindNativeClericDomain(withSplinterFaith(withDeity,request.deityId,draft.dedicationChoices?.['Splinter Faith']?.option),request.deityId,draft.clericDomain):withDeity;
 if(!withDomain)return fail('invalid-cleric-domain-selection');
 const completed=request.kind==='font'?withCreatedDomainFeats(withDomain,draft.dedicationChoices):withDomain;
 const recorded={...completed,creationRecord:buildCreationRecordFromDraft(draft,completed),levelHistory:buildInitialLevelHistoryFromDraft(draft,completed)};
 return {ok:true as const,sheet:recorded,approval:{...request}};
}
/** Compose the two native creation adapters without materializing a second
 * character or accepting an externally supplied sheet. Both independent
 * approvals refer to the exact same generated owner. The host must persist
 * both journals atomically, or discard this result. */
export function buildCombinedReviewedSpellCharacter(draft:CharacterBuilderDraft,pick:RestrictedSpellSelection,
 review:RestrictedSpellReviewPort,reviewedGeneral:readonly ReviewedFeatSource[],identity?:{id:string;createdAt:string}){
 let landSpeedObservation:NativeBuilderLandSpeedObservation|undefined;
 const general=buildReviewedGeneralCharacter(draft,reviewedGeneral,o=>{landSpeedObservation=o;},identity);
 if(!general.ok)return {ok:false as const,reason:'general:'+general.reason};
 const restricted=bindNewRestrictedSpellCharacter(general.sheet,draft,pick,review);
 if(!restricted.ok)return restricted;
 return {...restricted,generalApprovals:general.approvals,landSpeedObservation};
}
/** Construct checkpoint expectations from separately retained approvals and
 * current campaign sheets. Not a journal or a way to approve saved hints.
 * The caller must supply only independently authorized records. */
export function expectedReviewedRestrictedSpells(party:readonly CharacterSheet[],approvals:readonly RestrictedSpellApproval[]):
 {ok:true;authority:RestrictedSpellAuthority}|{ok:false;reason:string}{
 const fail=()=>({ok:false as const,reason:'missing-ambiguous-or-stale-restricted-acquisition'});
 const result=new Map<string,ReadonlyMap<number,Readonly<CharacterSheet['spellcasters'][number]>>>();
 const ids=new Set<string>();
 for(const sheet of party){
  if(ids.has(sheet.id))return fail();ids.add(sheet.id);
  const approved=approvals.filter(a=>a.ownerId===sheet.id);
  const candidates=sheet.spellcasters.map((sc,i)=>({sc,i})).filter(({sc})=>sc.curriculum||sc.fontAcquisition||
    Object.values(sc.preparedSlots??{}).some(l=>l.some(s=>s.curriculum)));
  if(approved.length!==candidates.length||approved.length>1)return fail();
  if(!approved.length)continue;
  const {sc,i}=candidates[0],a=approved[0];
  const pick:RestrictedSpellSelection|undefined=sc.curriculum?
   {kind:'curriculum',schoolId:sc.curriculum.schoolId,revision:sc.curriculum.revision}:
   sc.fontAcquisition?{kind:'font',deityId:sc.fontAcquisition.deityId,choice:sc.fontAcquisition.choice,revision:sc.fontAcquisition.revision}:undefined;
  const expected=pick&&expectedRequest(sheet,pick);
  if(!expected||expected.casterIndex!==i||!approvalMatches(expected,a)||
   !validateRestrictedSpellProfile(sc,sheet.level,sheet.id))return fail();
  // Copy the initial preparation state, not mutable references into the sheet.
  result.set('comb-pc-'+sheet.id,new Map([[i,JSON.parse(JSON.stringify(sc))]]));
 }
 return {ok:true,authority:result};
}
