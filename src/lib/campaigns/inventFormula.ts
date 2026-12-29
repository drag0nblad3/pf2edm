import {ancestryDowntimeModifiers} from '../ancestryCombatPassives';
import {acupunctureModifiers} from './acupuncture';
import type {CampaignState,CharacterSheet,DowntimeActivityRecord} from '../../types/pf2e';
import {formulaBookCapacity,formulaChoices} from './formulas';
import {lookupEquipment} from '../equipmentCompendium';
import {getDowntimeBudget,settleDowntimeActivity} from '../campaignDowntime';
import {canParticipate} from './challengeChecks';
import {ownedToolkit,toolkitCheckModifier} from '../equipmentToolkits';
import {getLevelDC} from '../pf2eRules';
import {merchantCopper} from './merchantAccounting';
import {ownsLowLevelSource} from '../rules/exploration/lowLevelSkillFeats';
import {resolveCraftTask} from '../rules/exploration/craft';
import {checkedDie,type DieRoller} from '../rules/resolution/checks';

const inventor='feats:XR95taODq1sq82Du';
function researchRank(pc:CharacterSheet){
 const rank=pc.skills?.crafting?.profRank;
 return (rank===4||rank===6||rank===8)&&ownsLowLevelSource(pc,inventor,2,'Skill')?rank:undefined;
}
/** Formula research shares the normal common-formula catalog, requires the
 * appropriate crafting permissions and never creates the physical item. */
export function inventionChoices(pc:CharacterSheet){
 const rank=researchRank(pc);
 if(!rank||!canParticipate(pc)||(pc.knownFormulas?.length??0)>=formulaBookCapacity(pc))return [];
 return formulaChoices(pc,pc.level).filter(offer=>{
  const item=lookupEquipment(offer.sourceId);
  if(!item||offer.level>pc.level||offer.level>=16&&rank<8||offer.level>=9&&rank<6)return false;
  if(item.t.includes('alchemical')&&!ownsLowLevelSource(pc,'feats:is3Oz9wt11lNq62K',1,'Skill'))return false;
  if(item.t.some(t=>['magical','arcane','divine','occult','primal'].includes(t))&&!ownsLowLevelSource(pc,'feats:xWY5omyIcILNR7y1',2,'Skill'))return false;
  return true;
 });
}
export interface InventionPlan {campaignId:string;actorId:string;sourceId:string;requestedDays:number;expectedUsed:number;sessionNumber:number;natural:number;timestamp:string}
function context(c:CampaignState,actorId:string,sourceId:string,days:number){
 if(c.activeSessionId||!c.activePartyIds.includes(actorId)||!Number.isSafeInteger(days)||days<2)return;
 const pc=c.roster.find(p=>p.id===actorId);if(!pc)return;
 const offer=inventionChoices(pc).find(o=>o.sourceId===sourceId),rank=researchRank(pc),budget=getDowntimeBudget(c,pc),balance=merchantCopper(c.treasuryGp??24);
 if(!offer||!rank||!budget.sessionNumber||days>budget.remaining||balance===undefined||balance<offer.priceCopper)return;
 const modifier=toolkitCheckModifier(pc,'crafting',ownedToolkit([pc],'craft'),[...acupunctureModifiers(pc),...ancestryDowntimeModifiers(pc)]);
 if(!Number.isSafeInteger(modifier))return;
 const task={priceCopper:offer.priceCopper,itemLevel:offer.level,actorLevel:pc.level,rank,modifier,dc:getLevelDC(offer.level),requestedDays:days,setupDays:2 as const};
 return {pc,offer,budget,balance,task};
}
export function prepareInvention(c:CampaignState,actorId:string,sourceId:string,days:number,roll:DieRoller,timestamp:string):InventionPlan|undefined{
 const x=context(c,actorId,sourceId,days);if(!x)return;
 return {campaignId:c.id,actorId,sourceId,requestedDays:days,expectedUsed:x.budget.used,sessionNumber:x.budget.sessionNumber,natural:checkedDie(roll,20),timestamp};
}
export function settleInvention(c:CampaignState,plan:InventionPlan):CampaignState{
 if(plan.campaignId!==c.id||!Number.isSafeInteger(plan.natural)||plan.natural<1||plan.natural>20)return c;
 const x=context(c,plan.actorId,plan.sourceId,plan.requestedDays);
 if(!x||x.budget.used!==plan.expectedUsed||x.budget.sessionNumber!==plan.sessionNumber)return c;
 const {pc,offer,budget,balance,task}=x;
 const result=resolveCraftTask(task,()=>plan.natural);
 const id='invent-'+budget.sessionNumber+'-'+pc.id+'-'+budget.used;
 const entry:DowntimeActivityRecord={id,timestamp:plan.timestamp,afterSessionNumber:budget.sessionNumber,characterId:pc.id,characterName:pc.name,activityType:'downtime_project',projectKind:'Invent Formula',daysSpent:result.daysSpent,
 summary:pc.name+' researched the '+offer.name+' formula: '+result.total+' vs DC '+task.dc+' ('+result.degree+'). '+(result.completed?'Formula recorded for '+result.costCopper/100+' gp.':'No formula completed; '+result.costCopper/100+' gp materials lost.')};
 const settled=settleDowntimeActivity(c,entry,budget.used);if(settled===c)return c;
 return {...settled,treasuryGp:(balance-result.costCopper)/100,
 roster:settled.roster.map(p=>p.id===pc.id&&result.completed?{...p,knownFormulas:[...(p.knownFormulas??[]),offer.sourceId]}:p),
 downtimeLog:(settled.downtimeLog??[]).map(r=>r.id===id?{...r,goldDeltaGp:-result.costCopper/100}:r)};
}
