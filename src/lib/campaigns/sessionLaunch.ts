import type {CampaignState,SessionModule,CharacterSheet} from '../../types/pf2e';
import {campaignRoadmap} from '../../data/campaigns/definitions';
import {usesMilestoneAdvancement} from './milestoneAdvancement';
import {validatePartyForSession} from '../pf2eRules';

export function sessionLaunchIssue(campaign:CampaignState,session:Pick<SessionModule,'id'|'sessionNumber'|'levelRange'>,party:CharacterSheet[]):string|undefined{
 if(campaign.activeSessionId)return campaign.activeSessionId===session.id?undefined:'Resume the active expedition before starting another.';
 if(campaign.completedSessions.some(r=>r.sessionId===session.id||r.sessionNumber===session.sessionNumber))return 'This chapter is already completed. Use a separate campaign save to replay it.';
 if(usesMilestoneAdvancement(campaign)){
  const completed=new Set(campaign.completedSessions.map(r=>r.sessionNumber));
  const numbers=[...new Set([...campaignRoadmap(campaign).flatMap(a=>a.chapters.map(c=>c.sessionNumber)),...campaign.sessions.map(s=>s.sessionNumber)])].sort((a,b)=>a-b);
  if(numbers.find(n=>!completed.has(n))!==session.sessionNumber)return 'Complete the preceding chapter before beginning this one.';
 }
 const check=validatePartyForSession(party,session.levelRange);
 if(!check.valid)return check.reasons.join(' ');
 if(new Set(party.map(p=>p.id)).size!==party.length)return 'The deployed party contains duplicate members.';
}
