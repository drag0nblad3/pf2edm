import {freeArchetypeRule,freeArchetypeRestriction,type FreeArchetypeRule} from '../rules/core/campaignArchetypePolicy';
import type {AttributeKey,CampaignState,CharacterSheet,DowntimeActivityRecord} from '../../types/pf2e';
import {campaignLevelReady,usesMilestoneAdvancement,advanceToCampaignMilestone} from './milestoneAdvancement';
import {getIconicPlan} from '../iconicLevelPlans';
import {acquireSavedPlanFreeArchetype} from '../advancementFeatChoices';
import {campaignAllowsDmInterpreted} from './apFramework/registry';
import {listCompendiumFeats,normalizeRulesName,withDmInterpretedChoices} from '../pf2eRulesCompendium';
import {featKind} from '../rulesFilter';
import {withLevelUpRecord} from '../characterBuildRecord';
import {hasRestrictedSpellCandidate} from '../rules/integration/restrictedSpellAuthority';
import {validateRestrictedSpellCampaign} from '../rules/integration/restrictedSpellJournal';
import {applyPf2eLevelUp,previewPf2eLevelUp,planAutomaticPf2eLevelUp,applyPf2eLevelUpDraft,previewPf2eLevelUpDraft,type LevelUpPreview} from './characterAdvancement';
import {levelDraftMatchesActor,saveLevelAdvancementDraft,discardLevelAdvancementDraft,type LevelAdvancementDraft} from './levelAdvancementDraft';

type Failure={ok:false;reason:string};
export type CampaignLevelReview={ok:true;mode:'saved-plan'|'automatic'|'manual';preview:LevelUpPreview;draft?:LevelAdvancementDraft}|Failure;

/** Existing saved plans retain their own authoritative acquisitions. They are
 * not evidence that arbitrary native characters may use heuristic leveling. */
export function hasSavedLevelPlan(pc:CharacterSheet):boolean{
 return !!getIconicPlan(pc)||!!pc.pathbuilderBlueprint&&pc.level+1<=pc.pathbuilderBlueprint.sourceLevel;
}
/** Validate the variant entitlement independently of a saved plan. An import
 * may record an explicit bonus slot, but cannot authorize one itself. */
export function savedPlanVariantIssue(before:CharacterSheet,after:CharacterSheet,freeArchetype:FreeArchetypeRule):string|undefined{
 const required=freeArchetype&&after.level%2===0;
 const old=new Set(before.feats.filter(f=>f.isFreeArchetype).map(f=>f.id));
 const added=after.feats.filter(f=>f.isFreeArchetype&&!old.has(f.id));
 if(added.length!==(required?1:0))return required?'Saved plan must supply exactly one Free Archetype feat at this level':'Saved plan contains an unauthorized Free Archetype acquisition';
 if(!required)return;
 const record=added[0];
 const matches=listCompendiumFeats(f=>!!record.publishedFeatSourceId&&f.sourceId===record.publishedFeatSourceId);
 const source=matches[0];
 if(matches.length!==1||!source||normalizeRulesName(source.n)!==normalizeRulesName(record.name)||
  record.level!==after.level||record.category!=='Archetype'||record.slot?.trim().toLowerCase()!=='free archetype '+after.level||
  source.l>after.level||featKind(source)!=='archetype'||source.t.includes('skill')||source.c==='skill'||
  before.feats.some(f=>f.publishedFeatSourceId===record.publishedFeatSourceId))
  return 'Saved plan Free Archetype slot has an invalid source, level or duplicate acquisition';
 return freeArchetypeRestriction(source.n,freeArchetype);
}
/** Shared saved-plan settlement for Lodge and custom scenario alignment.
 * Existing ordinary saved-plan mechanics retain their compatibility scope. */
export function settleSavedPlanLevel(pc:CharacterSheet,freeArchetype:FreeArchetypeRule,boosts?:readonly AttributeKey[]):
 {ok:true;character:CharacterSheet;preview:LevelUpPreview}|Failure{
 const preview=previewPf2eLevelUp(pc,boosts);
 if(preview.toLevel!==pc.level+1)return {ok:false,reason:preview.proficiencyNote};
 let character=applyPf2eLevelUp(pc,boosts);
 if(character.level!==preview.toLevel)return {ok:false,reason:'Saved plan advancement failed'};
 let openSlot=false;
 if(freeArchetype&&character.level%2===0&&getIconicPlan(pc)){
  const bonus=acquireSavedPlanFreeArchetype(character,freeArchetype);
  if(!bonus.ok)return bonus;
  openSlot=!bonus.acquired.length;
  character=withLevelUpRecord(pc,bonus.character,'iconic-plan',[...preview.highlights,...bonus.highlights],bonus.character.maxHp-pc.maxHp);
  preview.highlights=[...preview.highlights,...bonus.highlights];
  preview.proficiencyNote=preview.highlights.join(' · ');
  preview.hpGain=character.maxHp-pc.maxHp;preview.newMaxHp=character.maxHp;
 }
 const issue=savedPlanVariantIssue(pc,character,!openSlot&&freeArchetype);
 return issue?{ok:false,reason:issue}:{ok:true,character,preview};
}
/** A restricted caster may advance only against the separately retained
 * campaign approval. Validate the proposed roster without minting approval,
 * changing its owner, or discarding a journal entry. */
export function restrictedAdvancementIssue(campaign:CampaignState,pc:CharacterSheet):string|undefined{
 const prior=campaign.roster.find(c=>c.id===pc.id);
 if(!pc.spellcasters.some(hasRestrictedSpellCandidate)&&
    !prior?.spellcasters.some(hasRestrictedSpellCandidate)&&
    !campaign.restrictedSpellJournal?.approvals.some(a=>a.ownerId===pc.id))return;
 if(campaign.roster.filter(c=>c.id===pc.id).length!==1)return 'Restricted spell advancement requires an existing campaign owner';
 const result=validateRestrictedSpellCampaign({...campaign,roster:campaign.roster.map(c=>c.id===pc.id?pc:c)});
 if(!result.ok)return 'Restricted spell advancement: '+result.reason;
}
function campaignIssue(campaign:CampaignState,pc:CharacterSheet):string|undefined{
 if(campaign.activeSessionId)return 'Finish the active expedition before advancing.';
 if(!campaignLevelReady(campaign,pc))return 'This character has not earned another level.';
 return restrictedAdvancementIssue(campaign,pc);
}
function validatedPreview(pc:CharacterSheet,draft:LevelAdvancementDraft,mode:'manual'|'automatic',freeArchetype:FreeArchetypeRule):CampaignLevelReview{
 if(!levelDraftMatchesActor(pc,draft))return {ok:false,reason:'Stale advancement draft; review this level again.'};
 const preview=previewPf2eLevelUpDraft(pc,draft,freeArchetype);
 return preview.toLevel===pc.level+1?{ok:true,mode,preview,draft}:{ok:false,reason:preview.proficiencyNote};
}

/** Review is inert. Custom characters never receive the legacy partial
 * advancement merely because a complete automatic selection is unavailable. */
export function reviewCampaignLevelUp(campaign:CampaignState,pc:CharacterSheet,boosts?:readonly AttributeKey[],draft?:LevelAdvancementDraft):CampaignLevelReview{
 const issue=campaignIssue(campaign,pc);
 if(issue)return {ok:false,reason:issue};
 const freeArchetype=freeArchetypeRule(campaign.variantRules);
 if(draft)return withDmInterpretedChoices(campaignAllowsDmInterpreted(campaign.campaignDefinitionId),()=>validatedPreview(pc,draft,'manual',freeArchetype));
 if(pc.levelAdvancementDraft)return withDmInterpretedChoices(campaignAllowsDmInterpreted(campaign.campaignDefinitionId),()=>validatedPreview(pc,pc.levelAdvancementDraft!,'manual',freeArchetype));
 if(hasSavedLevelPlan(pc)){
  const result=settleSavedPlanLevel(pc,freeArchetype,boosts);
  return result.ok?{ok:true,mode:'saved-plan',preview:result.preview}:result;
 }
 const automatic=planAutomaticPf2eLevelUp(pc,boosts,freeArchetype);
 return automatic.ok?{ok:true,mode:'automatic',draft:automatic.draft,preview:automatic.preview}:automatic;
}

/** Revalidate the exact reviewed choices on the current campaign/actor.
 * No automatic fallback when a draft, authorization or source is stale. */
export function settleCampaignLevelUp(campaign:CampaignState,pc:CharacterSheet,boosts?:readonly AttributeKey[],draft?:LevelAdvancementDraft):
 {ok:true;character:CharacterSheet}|Failure{
 const review=reviewCampaignLevelUp(campaign,pc,boosts,draft);
 if(!review.ok)return review;
 let failure:string|undefined;
 const advance=(current:CharacterSheet)=>{
  if(!review.draft){
   const result=settleSavedPlanLevel(current,freeArchetypeRule(campaign.variantRules),boosts);
   if(!result.ok){failure=result.reason;return current;}
   return result.character;
  }
  const settled=withDmInterpretedChoices(review.mode==='manual'&&campaignAllowsDmInterpreted(campaign.campaignDefinitionId),()=>applyPf2eLevelUpDraft(current,review.draft!,freeArchetypeRule(campaign.variantRules)));
  if(!settled.ok){failure=settled.reason;return current;}
  return settled.character;
 };
 const next=usesMilestoneAdvancement(campaign)?advanceToCampaignMilestone(campaign,pc,pc.level+1,advance):advance(pc);
 if(next.level!==pc.level+1)return {ok:false,reason:failure??'Advancement was not settled.'};
 const restrictedIssue=restrictedAdvancementIssue(campaign,next);
 return restrictedIssue?{ok:false,reason:restrictedIssue}:{ok:true,character:next};
}

/** Pure campaign reducers keep UI callbacks thin and use current roster state. */
export function persistCampaignLevelDraft(campaign:CampaignState,pcId:string,draft?:LevelAdvancementDraft):CampaignState{
 if(campaign.activeSessionId)return campaign;
 const pc=campaign.roster.find(c=>c.id===pcId);
 if(!pc||!campaignLevelReady(campaign,pc)||draft&&hasSavedLevelPlan(pc))return campaign;
 const next=draft?saveLevelAdvancementDraft(pc,draft):discardLevelAdvancementDraft(pc);
 return next===pc?campaign:{...campaign,roster:campaign.roster.map(c=>c.id===pcId?next:c)};
}
export function commitCampaignLevelUp(campaign:CampaignState,pcId:string,boosts:readonly AttributeKey[]|undefined,draft:LevelAdvancementDraft|undefined,timestamp:string):CampaignState{
 const pc=campaign.roster.find(c=>c.id===pcId);
 if(!pc)return campaign;
 const result=settleCampaignLevelUp(campaign,pc,boosts,draft);
 if(!result.ok)return campaign;
 const upgraded=result.character;
 const entry:DowntimeActivityRecord={id:'dt-lvl-'+pcId+'-'+upgraded.level+'-'+timestamp,timestamp,afterSessionNumber:campaign.completedSessions.length,
  characterId:upgraded.id,characterName:upgraded.name,activityType:'level_up',
  summary:`${upgraded.name} advanced to Level ${upgraded.level} (Max HP ${upgraded.maxHp}, AC ${upgraded.ac}).`};
 return {...campaign,roster:campaign.roster.map(c=>c.id===pcId?upgraded:c),downtimeLog:[entry,...(campaign.downtimeLog??[])].slice(0,40)};
}
