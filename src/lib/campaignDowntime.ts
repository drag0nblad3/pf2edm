import {recordDowntimeGameTime} from './campaigns/campaignElapsedTime';
import type { CampaignState, CharacterSheet, DowntimeActivityRecord } from '../types/pf2e';

export const DOWNTIME_PROJECTS = ['Research', 'Crafting', 'Retraining', 'Learn a Spell', 'Faction service', 'Personal goal', 'Recovery'] as const;
export type DowntimeProject = typeof DOWNTIME_PROJECTS[number];

export function getDowntimeBudget(campaign: CampaignState, pc?: CharacterSheet) {
  const sessionNumber = Math.max(0, ...campaign.completedSessions.map(record => record.sessionNumber));
  const total = sessionNumber ? campaign.sessions.find(s => s.sessionNumber === sessionNumber)?.downtimeDays ?? 8 : 0;
  const used = !pc ? 0 : pc.downtimeUsage?.sessionNumber === sessionNumber ? pc.downtimeUsage.days
    : pc.downtimeCompletedSession === sessionNumber ? total : 0;
  const spent=Math.min(total,Math.max(0,used));
  return { sessionNumber, total, used:spent, remaining:total-spent };
}

/** Commit only actual time and earned money, once, against the live campaign window. */
export function settleDowntimeActivity(campaign:CampaignState,record:DowntimeActivityRecord,expectedUsed:number):CampaignState{
 if(record.activityType!=='earn_income'&&record.activityType!=='downtime_project')return campaign;
 const actor=campaign.roster.find(c=>c.id===record.characterId);
 const days=record.daysSpent??0,gold=record.goldDeltaGp??0;
 if(!actor||!Number.isSafeInteger(days)||days<1||!Number.isFinite(gold)||gold<0||
   (record.activityType==='downtime_project'&&gold!==0)||
   (campaign.downtimeLog??[]).some(r=>r.id===record.id))return campaign;
 const budget=getDowntimeBudget(campaign,actor);
 if(!budget.sessionNumber||record.afterSessionNumber!==budget.sessionNumber||budget.used!==expectedUsed||days>budget.remaining)return campaign;
 const used=budget.used+days;
 return {...campaign,treasuryGp:Math.round(((campaign.treasuryGp??24)+gold)*100)/100,
   completedSessions:recordDowntimeGameTime(campaign.completedSessions,budget.sessionNumber,used),
   roster:campaign.roster.map(c=>c.id===actor.id?{...c,downtimeUsage:{sessionNumber:budget.sessionNumber,days:used},downtimeCompletedSession:used===budget.total?budget.sessionNumber:undefined}:c),
   downtimeLog:[record,...(campaign.downtimeLog??[])].slice(0,40)};
}
