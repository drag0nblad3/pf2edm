import {campaignAllowsDmInterpreted} from './apFramework/registry';
import {freeArchetypeRule} from '../rules/core/campaignArchetypePolicy';
import type {CampaignState,SessionModule,CharacterSheet} from '../../types/pf2e';
import {campaignRoadmap} from '../../data/campaigns/definitions';
import {usesMilestoneAdvancement,milestoneLevel} from './milestoneAdvancement';
import {validatePartyForSession} from '../pf2eRules';
import {partyDniIssue} from '../dniRechoice';
import {applyPf2eLevelUpDraft,planAutomaticPf2eLevelUp} from './characterAdvancement';
import {hasSavedLevelPlan,settleCampaignLevelUp,settleSavedPlanLevel,restrictedAdvancementIssue} from './campaignLevelUp';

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
 return partyDniIssue(party,campaignAllowsDmInterpreted(campaign.campaignDefinitionId));
}

/** Custom sessions may explicitly align their party to the scenario level.
 * Preserve that existing policy, but never publish a partially built native
 * character or overwrite saved manual choices. Starstone uses earned Lodge
 * advancement instead. A failed multi-level alignment retains the original. */
export function advanceCustomSessionCharacter(
 campaign:CampaignState,
 pc:CharacterSheet,targetLevel:number,
):CharacterSheet{
 if(usesMilestoneAdvancement(campaign)||!Number.isSafeInteger(targetLevel)||
   targetLevel>20||targetLevel<=pc.level||pc.levelAdvancementDraft||restrictedAdvancementIssue(campaign,pc))return pc;
 const freeArchetype=freeArchetypeRule(campaign.variantRules);
 let current=pc;
 while(current.level<targetLevel){
  let next:CharacterSheet;
  if(hasSavedLevelPlan(current)){
   const result=settleSavedPlanLevel(current,freeArchetype);
   if(!result.ok)return pc;
   next=result.character;
  }else{
   const plan=planAutomaticPf2eLevelUp(current,undefined,freeArchetype);
   if(!plan.ok)return pc;
   const result=applyPf2eLevelUpDraft(current,plan.draft,freeArchetype);
   if(!result.ok)return pc;
   next=result.character;
  }
  if(next.level!==current.level+1||restrictedAdvancementIssue(campaign,next))return pc;
  current=next;
 }
 return current;
}

/** Scenario sync is upward-only, limited to the saved plan and never a
 * substitute for an unearned Starstone milestone. Manual drafts stay inert. */
export function canSyncCampaignBlueprint(campaign:CampaignState,pc:CharacterSheet,targetLevel:number):boolean{
 return !campaign.activeSessionId&&!pc.levelAdvancementDraft&&!!pc.pathbuilderBlueprint?.rawBuild&&
  Number.isSafeInteger(targetLevel)&&targetLevel>pc.level&&targetLevel<=20&&
  targetLevel<=pc.pathbuilderBlueprint.sourceLevel&&
  (!usesMilestoneAdvancement(campaign)||targetLevel<=milestoneLevel(campaign))&&!restrictedAdvancementIssue(campaign,pc);
}
export function syncCampaignBlueprintToLevel(campaign:CampaignState,pc:CharacterSheet,targetLevel:number):CharacterSheet{
 if(!canSyncCampaignBlueprint(campaign,pc,targetLevel))return pc;
 let current=pc;
 while(current.level<targetLevel){
  if(usesMilestoneAdvancement(campaign)){
   const result=settleCampaignLevelUp(campaign,current);
   if(!result.ok)return pc;
   current=result.character;
  }else{
   const result=settleSavedPlanLevel(current,freeArchetypeRule(campaign.variantRules));
   if(!result.ok)return pc;
   const next=result.character;
   if(restrictedAdvancementIssue(campaign,next))return pc;
   // Custom scenario alignment historically preserves the campaign XP ledger.
   current={...next,xp:pc.xp,pendingLevelUp:pc.pendingLevelUp};
  }
 }
 return current;
}
