import {acupunctureImmune,ownsAcupuncturist} from './acupuncture';
import {prepareInvention,settleInvention} from './inventFormula';
import {prepareBargainPurchase,settleBargainMerchantPurchase} from '../campaignMerchantTransactions';
import {planInnovationReconfigure} from './inventorReconfigure';
import {ownedPrototype} from '../rules/integration/constructCompanion';
import {canParticipate} from './challengeChecks';
import {getDowntimeBudget} from '../campaignDowntime';
import {checkedDie} from '../rules/resolution/checks';
import type {DowntimeActivityRecord} from '../../types/pf2e';
import type {CampaignState} from '../../types/pf2e';
import {prepareDowntimeProject,settleDowntimeActivity,type DowntimeProject} from '../campaignDowntime';
import {prepareCraftingProject,settleCraftingProject} from './crafting';
import {prepareLearnSpell,settleLearnSpell} from './learnSpell';
import {prepareSkillRetraining,settleSkillRetraining} from './skillRetraining';
import type {DieRoller} from '../rules/resolution/checks';

/** Capture choice and RNG once; recheck the current campaign budget and ownership
 * on settlement. The generic reservation path cannot silently bypass a native project. */
export function planDowntimeProject(campaign:CampaignState,pcId:string,kind:DowntimeProject,days:number,description:string,roll:DieRoller,timestamp:string):((current:CampaignState)=>CampaignState)|undefined{
 if(kind==='Reconfigure Innovation')return planInnovationReconfigure(campaign,pcId,description,days,roll,timestamp);
 if(kind==='Reconstruct Construct'){
  const pc=campaign.roster.find(p=>p.id===pcId),comp=pc?.companions?.find(c=>c.id===description);
  if(!pc||!comp||campaign.activeSessionId||!canParticipate(pc)||!ownedPrototype(pc,comp)||!comp.constructDestroyed||comp.currentHp!==0||days<1)return;
  const budget=getDowntimeBudget(campaign,pc);
  if(!budget.sessionNumber||budget.remaining<1)return;
  const natural=checkedDie(roll,20);
  const record:DowntimeActivityRecord={id:'rebuild-'+budget.sessionNumber+'-'+pc.id+'-'+budget.used,timestamp,afterSessionNumber:budget.sessionNumber,characterId:pc.id,characterName:pc.name,activityType:'downtime_project',projectKind:kind,daysSpent:1,summary:''};
  return current=>current.id===campaign.id?settleDowntimeActivity(current,record,budget.used,{companionId:comp.id,natural}):current;
 }
 if(kind==='Acupuncture'){
  const pc=campaign.roster.find(p=>p.id===pcId),ally=campaign.roster.find(p=>p.id===description);
  if(!pc||!ally||ally.id===pc.id||campaign.activeSessionId||days<1||!canParticipate(pc)||!canParticipate(ally)||!ownsAcupuncturist(pc))return;
  const budget=getDowntimeBudget(campaign,pc);
  if(!budget.sessionNumber||budget.remaining<1||acupunctureImmune(ally,budget.sessionNumber,Math.max(budget.used+1,getDowntimeBudget(campaign,ally).used)))return;
  const natural=checkedDie(roll,20);
  const record:DowntimeActivityRecord={id:'acupuncture-'+budget.sessionNumber+'-'+pc.id+'-'+budget.used,timestamp,afterSessionNumber:budget.sessionNumber,characterId:pc.id,characterName:pc.name,activityType:'downtime_project',projectKind:kind,daysSpent:1,summary:''};
  return current=>current.id===campaign.id?settleDowntimeActivity(current,record,budget.used,undefined,{allyId:ally.id,natural}):current;
 }
 if(kind==='Bargain Hunt'){
  const plan=prepareBargainPurchase(campaign,pcId,description,days,roll,timestamp);
  return plan?current=>settleBargainMerchantPurchase(current,plan):undefined;
 }
 if(kind==='Learn a Spell'){
  if(days<1)return;
  let sourceId=description,discountDays:number|undefined;
  if(description.startsWith('[')){
   try{const payload:unknown=JSON.parse(description);
    if(!Array.isArray(payload)||payload.length!==2||typeof payload[0]!=='string'||payload[1]!=='shorthand')return;
    sourceId=payload[0];discountDays=days;
   }catch{return;}
  }
  const plan=prepareLearnSpell(campaign,pcId,sourceId,roll,timestamp,discountDays);
  return plan?current=>settleLearnSpell(current,plan):undefined;
 }
 if(kind==='Invent Formula'){
  const plan=prepareInvention(campaign,pcId,description,days,roll,timestamp);
  return plan?current=>settleInvention(current,plan):undefined;
 }
 if(kind==='Crafting'){
  let sourceId=description,quantity=1,helperIds:string[]=[];
  if(description.startsWith('[')){
   try{const payload:unknown=JSON.parse(description);if(!Array.isArray(payload)||![2,3].includes(payload.length)||typeof payload[0]!=='string'||!Number.isSafeInteger(payload[1])||payload.length===3&&(!Array.isArray(payload[2])||payload[2].some((id:unknown)=>typeof id!=='string')))return;[sourceId,quantity]=payload;helperIds=payload[2]??[];}catch{return;}
  }
  const plan=prepareCraftingProject(campaign,pcId,sourceId,days,roll,timestamp,quantity,helperIds);
  return plan?current=>settleCraftingProject(current,plan):undefined;
 }
 if(kind==='Retraining'){
  const plan=prepareSkillRetraining(campaign,pcId,description,days,timestamp);
  return plan?current=>settleSkillRetraining(current,plan):undefined;
 }
 const plan=prepareDowntimeProject(campaign,pcId,kind,days,description);
 return plan?current=>current.id===campaign.id?settleDowntimeActivity(current,plan.entry,plan.expectedUsed):current:undefined;
}
