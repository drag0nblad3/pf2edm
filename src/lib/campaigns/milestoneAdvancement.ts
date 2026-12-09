import {applyPf2eLevelUp,requiresLevelBoostChoices} from './characterAdvancement';
import type { CampaignState, CharacterSheet } from '../../types/pf2e';
import { campaignDefinition, campaignRoadmap, STARSTONE_CAMPAIGN_ID } from '../../data/campaigns/definitions';

export const usesMilestoneAdvancement = (campaign: Pick<CampaignState,'campaignDefinitionId'>) =>
  campaignDefinition(campaign.campaignDefinitionId).id === STARSTONE_CAMPAIGN_ID;

/** The next authored chapter's required level is the milestone. No XP threshold,
 * no downgrade, and no advancement for skipping an uncompleted chapter. */
export function milestoneLevel(campaign: CampaignState, additionalCompleted?: number): number {
  const chapters = campaignRoadmap(campaign).flatMap(act => act.chapters).sort((a,b)=>a.sessionNumber-b.sessionNumber);
  if (!chapters.length) return 1;
  const completed = new Set(campaign.completedSessions.map(record=>record.sessionNumber));
  if (additionalCompleted !== undefined) completed.add(additionalCompleted);
  const next = chapters.find(chapter=>!completed.has(chapter.sessionNumber)) ?? chapters[chapters.length-1];
  return Math.min(20, Math.max(1, next.levelRange.min));
}

export function campaignLevelReady(campaign: CampaignState, pc: CharacterSheet): boolean {
  return pc.level < 20 && (usesMilestoneAdvancement(campaign)
    ? pc.level < milestoneLevel(campaign)
    : Boolean(pc.pendingLevelUp || pc.xp >= 1000));
}

/** Use the normal level-up engine one step at a time. A rejected blueprint
 * cannot spin indefinitely or bypass the earned milestone. Preserve existing
 * injuries across a level upgrade rather than treating it as a full rest. */
export function advanceToCampaignMilestone(campaign:CampaignState,pc:CharacterSheet,requestedLevel:number,advance=applyPf2eLevelUp):CharacterSheet {
 if(!usesMilestoneAdvancement(campaign)||!Number.isSafeInteger(requestedLevel))return pc;
 const cap=Math.min(requestedLevel,milestoneLevel(campaign));
 let current=pc;
 while(current.level<cap){
  if(advance===applyPf2eLevelUp&&requiresLevelBoostChoices(current))break;
  const next=advance(current);
  if(next.level!==current.level+1)break;
  const hp=current.currentHp<=0?0:Math.min(next.maxHp,current.currentHp+Math.max(0,next.maxHp-current.maxHp));
  current={...next,currentHp:hp,persistentConditions:current.persistentConditions,xp:0,pendingLevelUp:next.level<milestoneLevel(campaign)};
 }
 return current;
}
