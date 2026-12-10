import type {CampaignState} from '../../types/pf2e';
import {prepareDowntimeProject,settleDowntimeActivity,type DowntimeProject} from '../campaignDowntime';
import {prepareCraftingProject,settleCraftingProject} from './crafting';
import {prepareLearnSpell,settleLearnSpell} from './learnSpell';
import {prepareSkillRetraining,settleSkillRetraining} from './skillRetraining';
import type {DieRoller} from '../rules/resolution/checks';

/** Capture choice and RNG once; recheck the current campaign budget and ownership
 * on settlement. The generic reservation path cannot silently bypass a native project. */
export function planDowntimeProject(campaign:CampaignState,pcId:string,kind:DowntimeProject,days:number,description:string,roll:DieRoller,timestamp:string):((current:CampaignState)=>CampaignState)|undefined{
 if(kind==='Learn a Spell'){
  if(days<1)return;
  const plan=prepareLearnSpell(campaign,pcId,description,roll,timestamp);
  return plan?current=>settleLearnSpell(current,plan):undefined;
 }
 if(kind==='Crafting'){
  const plan=prepareCraftingProject(campaign,pcId,description,days,roll,timestamp);
  return plan?current=>settleCraftingProject(current,plan):undefined;
 }
 if(kind==='Retraining'){
  const plan=prepareSkillRetraining(campaign,pcId,description,days,timestamp);
  return plan?current=>settleSkillRetraining(current,plan):undefined;
 }
 const plan=prepareDowntimeProject(campaign,pcId,kind,days,description);
 return plan?current=>current.id===campaign.id?settleDowntimeActivity(current,plan.entry,plan.expectedUsed):current:undefined;
}
