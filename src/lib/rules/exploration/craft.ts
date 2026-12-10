import type {ProficiencyRank} from '../../../types/pf2e';
import {resolveCheck,type DieRoller} from '../resolution/checks';
import {earnIncomeDailyGp} from './earnIncome';

/** Standard common-item Craft with no formula discount. All costs are copper;
 * material purchase and actual item ownership remain campaign transactions. */
export interface CraftTask {
 priceCopper:number;itemLevel:number;actorLevel:number;rank:ProficiencyRank;
 modifier:number;dc:number;requestedDays:number;
}
export function resolveCraftTask(task:CraftTask,roll:DieRoller){
 const {priceCopper,itemLevel,actorLevel,rank,modifier,dc,requestedDays}=task;
 if(!Number.isSafeInteger(priceCopper)||priceCopper<=0||!Number.isSafeInteger(itemLevel)||itemLevel<0||
 !Number.isSafeInteger(actorLevel)||actorLevel<1||actorLevel>20||itemLevel>actorLevel||
 ![2,4,6,8].includes(rank)||itemLevel>=16&&rank<8||itemLevel>=9&&rank<6||
 !Number.isSafeInteger(requestedDays)||requestedDays<2||!Number.isSafeInteger(modifier)||!Number.isSafeInteger(dc)||dc<=0)
  throw Error('Invalid Craft task');
 const check=resolveCheck({baseModifier:modifier,dc},roll);
 const materialCopper=Math.ceil(priceCopper/2);
 const completed=check.degree==='success'||check.degree==='criticalSuccess';
 if(!completed)return {...check,completed,daysSpent:2,costCopper:check.degree==='criticalFailure'?Math.floor(materialCopper/10):0,materialCopper};
 const rateCopper=Math.round(earnIncomeDailyGp(actorLevel,rank,check.degree)*100);
 const remaining=priceCopper-materialCopper;
 const extra=Math.min(requestedDays-2,Math.ceil(remaining/Math.max(1,rateCopper)));
 return {...check,completed,daysSpent:2+extra,costCopper:Math.max(materialCopper,priceCopper-extra*rateCopper),materialCopper};
}
