import type {ProficiencyRank} from '../../../types/pf2e';
import {resolveCheck,type DieRoller,type DegreeAdjustment} from '../resolution/checks';
import {earnIncomeDailyGp} from './earnIncome';

/** Standard common-item Craft with optional source-authorized formula setup. All costs are copper;
 * material purchase and actual item ownership remain campaign transactions. */
export interface CraftTask {
 priceCopper:number;itemLevel:number;actorLevel:number;rank:ProficiencyRank;
 modifier:number;dc:number;requestedDays:number;setupDays?:1|2;
 /** Daily material reduction earned by participating helpers. */
 helperDailyCopper?:number;
 degreeAdjustments?:readonly DegreeAdjustment[];
 /** Days of cost reduction that take no time. */
 savedDays?:number;
}
export function resolveCraftTask(task:CraftTask,roll:DieRoller){
 const {priceCopper,itemLevel,actorLevel,rank,modifier,dc,requestedDays}=task;
 const setup=task.setupDays??2,helperRate=task.helperDailyCopper??0;
 if(!Number.isSafeInteger(priceCopper)||priceCopper<=0||!Number.isSafeInteger(itemLevel)||itemLevel<0||
 !Number.isSafeInteger(actorLevel)||actorLevel<1||actorLevel>20||itemLevel>actorLevel||
 ![2,4,6,8].includes(rank)||itemLevel>=16&&rank<8||itemLevel>=9&&rank<6||
 ![1,2].includes(setup)||!Number.isSafeInteger(requestedDays)||requestedDays<setup||!Number.isSafeInteger(modifier)||!Number.isSafeInteger(dc)||dc<=0||!Number.isSafeInteger(helperRate)||helperRate<0)
  throw Error('Invalid Craft task');
 const check=resolveCheck({baseModifier:modifier,dc,degreeAdjustments:task.degreeAdjustments},roll);
 const materialCopper=Math.ceil(priceCopper/2);
 const completed=check.degree==='success'||check.degree==='criticalSuccess';
 if(!completed)return {...check,completed,daysSpent:setup,costCopper:check.degree==='criticalFailure'?Math.floor(materialCopper/10):0,materialCopper};
 const rateCopper=Math.round(earnIncomeDailyGp(actorLevel,rank,check.degree)*100)+helperRate;
 const saved=(task.savedDays??0)*rateCopper,remaining=Math.max(0,priceCopper-materialCopper-saved);
 const extra=Math.min(requestedDays-setup,Math.ceil(remaining/Math.max(1,rateCopper)));
 return {...check,completed,daysSpent:setup+extra,costCopper:Math.max(materialCopper,priceCopper-saved-extra*rateCopper),materialCopper};
}
