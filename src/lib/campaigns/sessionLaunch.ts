import type {CampaignState,SessionModule,CharacterSheet} from '../../types/pf2e';
import {campaignRoadmap} from '../../data/campaigns/definitions';
import {usesMilestoneAdvancement} from './milestoneAdvancement';
import {validatePartyForSession} from '../pf2eRules';
import {partyDniIssue} from '../dniRechoice';

/** Chapter launch never settles a Starstone level-up. Only an explicit advancement
 * transaction may change a character. Custom campaigns retain legacy launch sync. */
export function partyForSessionLaunch(campaign:Pick<CampaignState,'campaignDefinitionId'>,party:readonly CharacterSheet[],legacyAdvance:(pc:CharacterSheet)=>CharacterSheet):CharacterSheet[]{
 return usesMilestoneAdvancement(campaign)?[...party]:party.map(legacyAdvance);
}

export function sessionLaunchIssue(campaign:CampaignState,session:Pick<SessionModule,'id'|'sessionNumber'|'levelRange'>,party:CharacterSheet[]):string|undefined{
 if(campaign.activeSessionId)return campaign.activeSessionId===session.id?undefined:'Resume the active expedition before starting another.';
 if(campaign.completedSessions.some(r=>r.sessionId===session.id||r.sessionNumber===session.sessionNumber))return 'This chapter is already completed. Use a separate campaign save to replay it.';
 if(usesMilestoneAdvancement(campaign)){
  const completed=new Set(campaign.completedSessions.map(r=>r.sessionNumber));
  const numbers=[...new Set([...campaignRoadmap(campaign).flatMap(a=>a.chapters.map(c=>c.sessionNumber)),...campaign.sessions.map(s=>s.sessionNumber)])].sort((a,b)=>a-b);
  const next=numbers.find(n=>!completed.has(n));
  if(next===undefined)return 'This campaign is complete. Start a separate playthrough to replay it.';
  if(next!==session.sessionNumber)return 'Complete the preceding chapter before beginning this one.';
  const pending=party.filter(pc=>pc.level<session.levelRange.min);
  if(pending.length)return 'Complete the required level-up in the Lodge before beginning this chapter: '+pending.map(pc=>pc.name).join(', ')+'.';
 }
 const check=validatePartyForSession(party,session.levelRange);
 if(!check.valid)return check.reasons.join(' ');
 if(new Set(party.map(p=>p.id)).size!==party.length)return 'The deployed party contains duplicate members.';
 return partyDniIssue(party);
}
