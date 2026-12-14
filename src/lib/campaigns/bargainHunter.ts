import type {CampaignState,CharacterSheet,DowntimeActivityRecord} from '../../types/pf2e';
import {merchantStock,nextMerchantSession} from '../merchantStock';
import {getDowntimeBudget,settleDowntimeActivity} from '../campaignDowntime';
import {merchantCopper,validMerchantPurchaseIds} from './merchantAccounting';
import {canParticipate} from './challengeChecks';
import {incomeSkillData} from './earnIncome';
import {ownsLowLevelSource} from '../rules/exploration/lowLevelSkillFeats';
import {getLevelDC} from '../pf2eRules';
import {earnIncomeDailyGp,resolveEarnIncomeTask} from '../rules/exploration/earnIncome';
import {checkedDie,type DieRoller} from '../rules/resolution/checks';

const source='feats:5nc5ridFBfYpn2Om';
/** Lodge uses its existing character-level job ceiling. No separate GM or
 * bargain-price engine: the ordinary Earn Income table determines savings. */
export function bargainHunterTask(pc:CharacterSheet){
 const data=incomeSkillData(pc,'diplomacy');
 if(!ownsLowLevelSource(pc,source,1,'Skill')||!data?.eligible||data.profRank<2||!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20||!Number.isSafeInteger(data.modifier))return;
 return {taskLevel:pc.level,dc:getLevelDC(pc.level),rank:data.profRank,modifier:data.modifier};
}
export function bargainPurchaseContext(c:CampaignState,actorId:string,offerId:string,days:number){
 if(c.activeSessionId||!c.activePartyIds.includes(actorId)||!Number.isSafeInteger(days)||days<1||c.merchantPurchaseIds!==undefined&&!validMerchantPurchaseIds(c.merchantPurchaseIds))return;
 const pc=c.roster.find(p=>p.id===actorId);
 if(!pc||!canParticipate(pc))return;
 const task=bargainHunterTask(pc),budget=getDowntimeBudget(c,pc);
 if(!task||!budget.sessionNumber||days>budget.remaining)return;
 const session=nextMerchantSession(c),level=Math.max(1,...c.roster.filter(p=>c.activePartyIds.includes(p.id)).map(p=>p.level));
 const offer=merchantStock(c.id,session,level).find(i=>i.id===offerId);
 if(!offer)return;
 const price=merchantCopper(offer.priceGp),balance=merchantCopper(c.treasuryGp??24);
 if(price===undefined||price<=0||balance===undefined||balance+Math.round(earnIncomeDailyGp(task.taskLevel,task.rank,'criticalSuccess')*100)*days<price)return;
 const purchaseId='bargain-buy-'+budget.sessionNumber+'-'+actorId+'-'+budget.used;
 if(purchaseId.length>256||c.merchantPurchaseIds?.includes(purchaseId)||c.downtimeLog?.some(r=>r.id===purchaseId)||c.vaultItems?.some(v=>v.id===purchaseId)||c.roster.some(p=>p.consumables.some(i=>i.id===purchaseId)))return;
 return {pc,task,budget,session,offer,price,balance,purchaseId};
}
export interface BargainPurchasePlan{
 campaignId:string;actorId:string;offerId:string;days:number;expectedUsed:number;sessionNumber:number;merchantSession:number;taskLevel:number;purchaseId:string;natural:number;timestamp:string;
}
export function prepareBargainPurchase(c:CampaignState,actorId:string,offerId:string,days:number,roll:DieRoller,timestamp:string):BargainPurchasePlan|undefined{
 const x=bargainPurchaseContext(c,actorId,offerId,days);if(!x)return;
 return {campaignId:c.id,actorId,offerId,days,expectedUsed:x.budget.used,sessionNumber:x.budget.sessionNumber,merchantSession:x.session,taskLevel:x.task.taskLevel,purchaseId:x.purchaseId,natural:checkedDie(roll,20),timestamp};
}
/** Settlement uses live ownership, stock, budget, price and modifier. A
 * failed hunt with insufficient funds costs time but creates no item. */
export function resolveBargainPurchase(c:CampaignState,plan:BargainPurchasePlan){
 if(plan.campaignId!==c.id||!Number.isSafeInteger(plan.natural)||plan.natural<1||plan.natural>20)return;
 const x=bargainPurchaseContext(c,plan.actorId,plan.offerId,plan.days);
 if(!x||x.budget.used!==plan.expectedUsed||x.budget.sessionNumber!==plan.sessionNumber||x.session!==plan.merchantSession||x.task.taskLevel!==plan.taskLevel||x.purchaseId!==plan.purchaseId)return;
 const {pc,task,budget,price,balance}=x;
 const income=resolveEarnIncomeTask({taskLevel:task.taskLevel,proficiency:task.rank,modifier:task.modifier,dc:task.dc,requestedDays:plan.days,availableDays:budget.remaining},()=>plan.natural);
 const daily=Math.round(income.dailyGp*100);
 const daysSpent=daily>0?Math.min(income.daysSpent,Math.ceil(price/daily)):income.daysSpent;
 const discountCopper=Math.min(price,daily*daysSpent),affordable=balance>=price-discountCopper;
 const entry:DowntimeActivityRecord={id:'hunt-'+budget.sessionNumber+'-'+pc.id+'-'+budget.used,timestamp:plan.timestamp,afterSessionNumber:budget.sessionNumber,characterId:pc.id,characterName:pc.name,activityType:'downtime_project',projectKind:'Bargain Hunt',daysSpent,
  summary:pc.name+' searched for '+x.offer.name+' ('+daysSpent+'d, '+income.total+' vs DC '+task.dc+', '+income.degree+'). Discount: '+discountCopper/100+' gp. '+(affordable?'Purchase arranged.':'Insufficient funds; no item purchased.')};
 const campaign=settleDowntimeActivity(c,entry,budget.used);
 return campaign===c?undefined:{campaign,discountCopper,affordable};
}
