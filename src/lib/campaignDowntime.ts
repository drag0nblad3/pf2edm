import type { CampaignState, CharacterSheet } from '../types/pf2e';

export const DOWNTIME_PROJECTS = ['Research', 'Crafting', 'Retraining', 'Learn a Spell', 'Faction service', 'Personal goal', 'Recovery'] as const;
export type DowntimeProject = typeof DOWNTIME_PROJECTS[number];

export function getDowntimeBudget(campaign: CampaignState, pc?: CharacterSheet) {
  const sessionNumber = Math.max(0, ...campaign.completedSessions.map(record => record.sessionNumber));
  const total = sessionNumber ? campaign.sessions.find(s => s.sessionNumber === sessionNumber)?.downtimeDays ?? 8 : 0;
  const used = !pc ? 0 : pc.downtimeUsage?.sessionNumber === sessionNumber ? pc.downtimeUsage.days
    : pc.downtimeCompletedSession === sessionNumber ? total : 0;
  return { sessionNumber, total, used: Math.min(total, Math.max(0, used)), remaining: Math.max(0, total - used) };
}
