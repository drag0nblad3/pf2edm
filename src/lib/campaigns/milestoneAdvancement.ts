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
