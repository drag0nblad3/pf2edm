import type {CampaignState,SessionModule,CharacterSheet} from '../../types/pf2e';
import {campaignRoadmap} from '../../data/campaigns/definitions';
import {usesMilestoneAdvancement} from './milestoneAdvancement';
import {validatePartyForSession} from '../pf2eRules';
import {applyPf2eLevelUp,applyPf2eLevelUpDraft,planAutomaticPf2eLevelUp} from './characterAdvancement';
import {hasSavedLevelPlan} from './campaignLevelUp';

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
}

/** Custom sessions may explicitly align their party to the scenario level.
 * Preserve that existing policy, but never publish a partially built native
 * character or overwrite saved manual choices. Starstone uses earned Lodge
 * advancement instead. A failed multi-level alignment retains the original. */
export function advanceCustomSessionCharacter(
 campaign:Pick<CampaignState,'campaignDefinitionId'|'variantRules'>,
 pc:CharacterSheet,targetLevel:number,
):CharacterSheet{
 if(usesMilestoneAdvancement(campaign)||!Number.isSafeInteger(targetLevel)||
   targetLevel>20||targetLevel<=pc.level||pc.levelAdvancementDraft)return pc;
 const freeArchetype=!!campaign.variantRules?.freeArchetype;
 let current=pc;
 while(current.level<targetLevel){
  let next:CharacterSheet;
  if(hasSavedLevelPlan(current)){
   next=applyPf2eLevelUp(current);
  }else{
   const plan=planAutomaticPf2eLevelUp(current,undefined,freeArchetype);
   if(!plan.ok)return pc;
   const result=applyPf2eLevelUpDraft(current,plan.draft,freeArchetype);
   if(!result.ok)return pc;
   next=result.character;
  }
  if(next.level!==current.level+1)return pc;
  current=next;
 }
 return current;
}
