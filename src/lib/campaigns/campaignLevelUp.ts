import type {AttributeKey,CampaignState,CharacterSheet,DowntimeActivityRecord} from '../../types/pf2e';
import {campaignLevelReady,usesMilestoneAdvancement,advanceToCampaignMilestone} from './milestoneAdvancement';
import {getIconicPlan} from '../iconicLevelPlans';
import {applyPf2eLevelUp,previewPf2eLevelUp,planAutomaticPf2eLevelUp,applyPf2eLevelUpDraft,previewPf2eLevelUpDraft,type LevelUpPreview} from './characterAdvancement';
import {levelDraftMatchesActor,saveLevelAdvancementDraft,discardLevelAdvancementDraft,type LevelAdvancementDraft} from './levelAdvancementDraft';

type Failure={ok:false;reason:string};
export type CampaignLevelReview={ok:true;mode:'saved-plan'|'automatic'|'manual';preview:LevelUpPreview;draft?:LevelAdvancementDraft}|Failure;

/** Existing saved plans retain their own authoritative acquisitions. They are
 * not evidence that arbitrary native characters may use heuristic leveling. */
export function hasSavedLevelPlan(pc:CharacterSheet):boolean{
 return !!getIconicPlan(pc)||!!pc.pathbuilderBlueprint&&pc.level+1<=pc.pathbuilderBlueprint.sourceLevel;
}
function campaignIssue(campaign:CampaignState,pc:CharacterSheet):string|undefined{
 if(campaign.activeSessionId)return 'Finish the active expedition before advancing.';
 if(!campaignLevelReady(campaign,pc))return 'This character has not earned another level.';
 // The current ordinary draft has no independent Free Archetype entitlement.
 if(campaign.variantRules?.freeArchetype&&(pc.level+1)%2===0&&!hasSavedLevelPlan(pc))
  return 'Free Archetype advancement requires an additional validated feat choice.';
}
function validatedPreview(pc:CharacterSheet,draft:LevelAdvancementDraft,mode:'manual'|'automatic'):CampaignLevelReview{
 if(!levelDraftMatchesActor(pc,draft))return {ok:false,reason:'Stale advancement draft; review this level again.'};
 const preview=previewPf2eLevelUpDraft(pc,draft);
 return preview.toLevel===pc.level+1?{ok:true,mode,preview,draft}:{ok:false,reason:preview.proficiencyNote};
}

/** Review is inert. Custom characters never receive the legacy partial
 * advancement merely because a complete automatic selection is unavailable. */
export function reviewCampaignLevelUp(campaign:CampaignState,pc:CharacterSheet,boosts?:readonly AttributeKey[],draft?:LevelAdvancementDraft):CampaignLevelReview{
 const issue=campaignIssue(campaign,pc);
 if(issue)return {ok:false,reason:issue};
 if(draft)return validatedPreview(pc,draft,'manual');
 if(pc.levelAdvancementDraft)return validatedPreview(pc,pc.levelAdvancementDraft,'manual');
 if(hasSavedLevelPlan(pc)){
  const preview=previewPf2eLevelUp(pc,boosts);
  return preview.toLevel===pc.level+1?{ok:true,mode:'saved-plan',preview}:{ok:false,reason:preview.proficiencyNote};
 }
 const automatic=planAutomaticPf2eLevelUp(pc,boosts);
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
  if(!review.draft)return applyPf2eLevelUp(current,boosts);
  const settled=applyPf2eLevelUpDraft(current,review.draft);
  if(!settled.ok){failure=settled.reason;return current;}
  return settled.character;
 };
 const next=usesMilestoneAdvancement(campaign)?advanceToCampaignMilestone(campaign,pc,pc.level+1,advance):advance(pc);
 return next.level===pc.level+1?{ok:true,character:next}:{ok:false,reason:failure??'Advancement was not settled.'};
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
