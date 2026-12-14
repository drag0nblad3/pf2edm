import {rebuildConstruct} from './campaigns/constructMaintenance';
import {ownedPrototype} from './rules/integration/constructCompanion';
import {campaignElapsedSeconds} from './campaigns/campaignElapsedTime';
import {repairCheck} from './rules/exploration/repairFeats';
import {ownedToolkit,toolkitCheckModifier} from './equipmentToolkits';
import {getLevelDC} from './pf2eRules';
import {canParticipate} from './campaigns/challengeChecks';
import {nightlyRestHp,nightlyConditionReduction} from './restTracking';
import {settleNightlyVitality} from './rules/integration/sessionVitality';
import {recoverOwnedCompanion} from './pf2eCompanions';
import {refreshDailyResources} from './dailyResources';
import {refreshSlots} from './spellcasting';
import {recordChapterDowntimeRecovery} from './campaigns/chapterRecovery';
import {recordDowntimeGameTime} from './campaigns/campaignElapsedTime';
import type { CampaignState, CharacterSheet, DowntimeActivityRecord } from '../types/pf2e';

export const DOWNTIME_PROJECTS = ['Research', 'Crafting', 'Retraining', 'Learn a Spell', 'Faction service', 'Personal goal', 'Recovery', 'Reconstruct Construct', 'Bargain Hunt', 'Invent Formula', 'Reconfigure Innovation'] as const;
export type DowntimeProject = typeof DOWNTIME_PROJECTS[number];

export function getDowntimeBudget(campaign: CampaignState, pc?: CharacterSheet) {
  const sessionNumber = Math.max(0, ...campaign.completedSessions.map(record => record.sessionNumber));
  const total = sessionNumber ? campaign.sessions.find(s => s.sessionNumber === sessionNumber)?.downtimeDays ?? 8 : 0;
  const used = !pc ? 0 : pc.downtimeUsage?.sessionNumber === sessionNumber ? pc.downtimeUsage.days
    : pc.downtimeCompletedSession === sessionNumber ? total : 0;
  const spent=Math.min(total,Math.max(0,used));
  return { sessionNumber, total, used:spent, remaining:total-spent };
}

/** Explicit recovery uses existing nightly recovery primitives, not arbitrary
 * condition removal, full healing, or unreviewed crafting/retraining grants.
 * Unstable zero-HP characters need treatment before ordinary downtime rest. */
export function recoverDuringDowntime(pc:CharacterSheet,days:number):CharacterSheet{
 if(!Number.isSafeInteger(days)||days<1||days>14||pc.currentHp<=0||(pc.persistentConditions??[]).some(c=>c.name==='Dying'||c.name==='Unconscious'||c.name==='Petrified'))return pc;
 let current=pc;
 for(let day=0;day<days;day++){
  const recovered=settleNightlyVitality(current,current.currentHp,current.persistentConditions??[],nightlyRestHp(current),nightlyConditionReduction(current));
  current={...current,currentHp:recovered.hp,persistentConditions:recovered.conditions};
 }
 return {...current,companions:current.companions?.map(c=>recoverOwnedCompanion(c,current.level,days)),focusPointsCurrent:current.focusPointsMax,spellcasters:current.spellcasters.map(refreshSlots),daily:refreshDailyResources(current,current.daily)};
}

/** Commit time, earned money and reviewed recovery once against the live campaign window. */
export function settleDowntimeActivity(campaign:CampaignState,record:DowntimeActivityRecord,expectedUsed:number,reconstruction?:{companionId:string;natural:number}):CampaignState{
 if(record.activityType!=='earn_income'&&record.activityType!=='downtime_project')return campaign;
 if(record.projectKind!==undefined&&!DOWNTIME_PROJECTS.includes(record.projectKind))return campaign;
 const actor=campaign.roster.find(c=>c.id===record.characterId);
 const days=record.daysSpent??0,gold=record.goldDeltaGp??0;
 if(campaign.activeSessionId||!actor||!Number.isSafeInteger(days)||days<1||!Number.isFinite(gold)||gold<0||
   (record.activityType==='earn_income'&&!canParticipate(actor))||
   (record.activityType==='downtime_project'&&gold!==0)||
   (campaign.downtimeLog??[]).some(r=>r.id===record.id))return campaign;
 const budget=getDowntimeBudget(campaign,actor);
 if(!budget.sessionNumber||record.afterSessionNumber!==budget.sessionNumber||budget.used!==expectedUsed||days>budget.remaining)return campaign;
 const used=budget.used+days;
 let recovered=record.activityType==='downtime_project'&&record.projectKind==='Recovery'?recoverDuringDowntime(actor,days):actor;
 if(record.projectKind==='Reconstruct Construct'){
  if(!reconstruction||days!==1||!canParticipate(actor))return campaign;
  const comp=actor.companions?.find(c=>c.id===reconstruction.companionId);
  if(!comp||!ownedPrototype(actor,comp)||!comp.constructDestroyed||comp.currentHp!==0)return campaign;
  const dc=getLevelDC(actor.level)+2;
  const check=repairCheck(actor,dc,false,reconstruction.natural,toolkitCheckModifier(actor,'crafting',ownedToolkit([actor],'craft')));
  if(!check)return campaign;
  const rebuilt=rebuildConstruct(actor,comp,check.degree,campaignElapsedSeconds(campaign));
  if(!rebuilt)return campaign;
  recovered={...actor,companions:actor.companions?.map(c=>c.id===comp.id?rebuilt:c)};
  record={...record,summary:actor.name+' reconstructs '+comp.name+': '+check.total+' vs DC '+dc+' ('+check.degree+'). '+(rebuilt===comp?'Still destroyed; one day spent.':'Rebuilt at full HP.')};
 }else if(reconstruction)return campaign;
 if(record.projectKind==='Recovery'&&recovered===actor)return campaign;
 return {...campaign,treasuryGp:Math.round(((campaign.treasuryGp??24)+gold)*100)/100,
   completedSessions:record.projectKind==='Recovery'?recordChapterDowntimeRecovery(recordDowntimeGameTime(campaign.completedSessions,budget.sessionNumber,used),budget.sessionNumber,actor.id,used):recordDowntimeGameTime(campaign.completedSessions,budget.sessionNumber,used),
   roster:campaign.roster.map(c=>c.id===actor.id?{...recovered,downtimeUsage:{sessionNumber:budget.sessionNumber,days:used},downtimeCompletedSession:used===budget.total?budget.sessionNumber:undefined}:c),
   downtimeLog:[record,...(campaign.downtimeLog??[])].slice(0,40)};
}

/** Prepare one reviewed reservation outside React's state updater. The
 * captured budget guards the commit against stale UI events. */
export function prepareDowntimeProject(campaign:CampaignState,pcId:string,kind:DowntimeProject,days:number,description:string){
 const pc=campaign.roster.find(c=>c.id===pcId);
 if(!pc||campaign.activeSessionId||(kind==='Reconstruct Construct'||kind==='Bargain Hunt'||kind==='Invent Formula'||kind==='Reconfigure Innovation')||!DOWNTIME_PROJECTS.includes(kind)||!Number.isSafeInteger(days)||days<1)return;
 const budget=getDowntimeBudget(campaign,pc);
 if(!budget.sessionNumber||days>budget.remaining||(kind==='Recovery'?recoverDuringDowntime(pc,days)===pc:!description.trim()))return;
 const entry:DowntimeActivityRecord={
  id:'project-'+budget.sessionNumber+'-'+pcId+'-'+budget.used,
  timestamp:new Date().toISOString(),afterSessionNumber:budget.sessionNumber,characterId:pcId,characterName:pc.name,
  activityType:'downtime_project',projectKind:kind,daysSpent:days,
  summary:kind==='Recovery'?pc.name+' rested '+days+'d.':pc.name+' reserved '+days+'d for '+kind+': '+description.trim().slice(0,240)+' (GM adjudication required).'
 };
 return {entry,expectedUsed:budget.used};
}
