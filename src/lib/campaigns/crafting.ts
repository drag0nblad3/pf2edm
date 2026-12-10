import type {CampaignState,CharacterSheet,DowntimeActivityRecord} from '../../types/pf2e';
import {lookupEquipment,searchEquipment,type EquipmentRecord} from '../equipmentCompendium';
import {getDowntimeBudget,settleDowntimeActivity} from '../campaignDowntime';
import {canParticipate} from './challengeChecks';
import {ownedToolkit,toolkitCheckModifier} from '../equipmentToolkits';
import {getLevelDC} from '../pf2eRules';
import {merchantCopper} from './merchantAccounting';
import {resolveCraftTask} from '../rules/exploration/craft';
import type {DieRoller} from '../rules/resolution/checks';

// Individual physical gear only: kits/bundles, consumables, services and
// treasure still need their own acquisition/quantity contracts.
const mundaneTypes=new Set(['weapon','armor','shield','ammo','equipment','backpack']);
const excluded=new Set(['magical','alchemical','arcane','divine','occult','primal','invested','precious','artifact']);
function craftable(item:EquipmentRecord|undefined,pc:CharacterSheet):item is EquipmentRecord{
 const rank=pc.skills?.crafting?.profRank??0;
 return !!item&&item.rm&&['ORC','OGL'].includes(item.license)&&item.ra==='common'&&mundaneTypes.has(item.type)&&item.l===0&&item.l<=pc.level&&
  item.t.every(t=>!excluded.has(t))&&[2,4,6,8].includes(rank)&&
  Number.isSafeInteger(item.pricePer)&&item.pricePer>=1&&item.priceGp!==undefined&&(merchantCopper(item.priceGp)??0)>0;
}
export function craftingChoices(pc:CharacterSheet){
 const seen=new Set<string>();
 return searchEquipment({commonOnly:true,maxLevel:0}).filter(item=>craftable(item,pc)&&!seen.has(item.n)&&!!seen.add(item.n))
   .sort((a,b)=>a.n.localeCompare(b.n));
}
export interface CraftingPlan {campaignId:string;sessionNumber:number;actorId:string;sourceId:string;requestedDays:number;expectedUsed:number;natural:number;timestamp:string}
function context(c:CampaignState,pcId:string,sourceId:string,days:number){
 const pc=c.roster.find(p=>p.id===pcId),item=lookupEquipment(sourceId);
 if(c.activeSessionId||!c.activePartyIds.includes(pcId)||!pc||!canParticipate(pc)||!craftable(item,pc)||!Number.isSafeInteger(days)||days<2)return;
 const budget=getDowntimeBudget(c,pc),priceCopper=merchantCopper(item.priceGp!)!,balance=merchantCopper(c.treasuryGp??24);
 // Lodge workshop access is provided by this campaign downtime activity.
 // Require a full-price reserve so an already rolled success can always finish.
 if(!budget.sessionNumber||days>budget.remaining||balance===undefined||balance<priceCopper)return;
 const task={priceCopper,itemLevel:item.l,actorLevel:pc.level,rank:pc.skills.crafting.profRank,
  modifier:toolkitCheckModifier(pc,'crafting',ownedToolkit([pc],'craft')),dc:getLevelDC(item.l),requestedDays:days};
 if(!Number.isSafeInteger(task.modifier))return;
 return {pc,item,budget,task,balance};
}
export function prepareCraftingProject(c:CampaignState,pcId:string,sourceId:string,days:number,roll:DieRoller,timestamp:string):CraftingPlan|undefined{
 const found=context(c,pcId,sourceId,days);
 if(!found)return;
 const result=resolveCraftTask(found.task,roll);
 return {campaignId:c.id,sessionNumber:found.budget.sessionNumber,actorId:pcId,sourceId,requestedDays:days,expectedUsed:found.budget.used,natural:result.natural,timestamp};
}
export function settleCraftingProject(c:CampaignState,plan:CraftingPlan):CampaignState{
 if(plan.campaignId!==c.id||!Number.isSafeInteger(plan.natural)||plan.natural<1||plan.natural>20)return c;
 const found=context(c,plan.actorId,plan.sourceId,plan.requestedDays);
 if(!found||found.budget.used!==plan.expectedUsed||found.budget.sessionNumber!==plan.sessionNumber)return c;
 const {pc,item,budget,balance}=found;
 const result=resolveCraftTask(found.task,()=>plan.natural);
 const id='craft-'+budget.sessionNumber+'-'+pc.id+'-'+budget.used;
 if(c.vaultItems?.some(v=>v.id===id)||c.downtimeLog?.some(r=>r.id===id))return c;
 const lotName=item.n+(item.pricePer>1?' (lot of '+item.pricePer+')':'');
 const summary=pc.name+' crafted '+lotName+': '+result.total+' vs DC '+result.dc+' ('+result.degree+'). '+(result.completed?'Completed for '+result.costCopper/100+' gp; item assigned in the vault.':'No item completed; '+result.costCopper/100+' gp materials lost.');
 const entry:DowntimeActivityRecord={id,timestamp:plan.timestamp,afterSessionNumber:budget.sessionNumber,characterId:pc.id,characterName:pc.name,
  activityType:'downtime_project',projectKind:'Crafting',daysSpent:result.daysSpent,summary};
 const settled=settleDowntimeActivity(c,entry,budget.used);
 if(settled===c)return c;
 return {...settled,treasuryGp:(balance-result.costCopper)/100,
  vaultItems:result.completed?[...(c.vaultItems??[]),{id,name:lotName,gpValue:item.priceGp!,description:item.d,originSession:budget.sessionNumber,
   assignedToPcId:pc.id,equipmentSourceId:item.id,quantity:item.pricePer,isConsumable:false}]:c.vaultItems,
  downtimeLog:(settled.downtimeLog??[]).map(r=>r.id===id?{...r,goldDeltaGp:-result.costCopper/100}:r)};
}
