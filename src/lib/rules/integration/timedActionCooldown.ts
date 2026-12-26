import type {DailyResources} from '../../../types/pf2e';
import type {Combatant} from '../../../types/pf2e';
import {roundCooldownReady,roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
/** Shared encounter/campaign cooldown for actions with a six-second aligned
 * period. Persist the deadline through the existing daily-resource settlement. */
export function timedActionReady(actor:Combatant,key:string,clock:AbilityClock,seconds:number):boolean{
 if(!Number.isSafeInteger(seconds)||seconds<=0||seconds%6||roundUseIssue(actor,key,clock)||!roundCooldownReady(actor,key,clock.round,seconds/6))return false;
 return absoluteActionReady(actor.daily,key,clock.nowSeconds,seconds,clock.nowSeconds===undefined);
}
export function spendTimedAction(actor:Combatant,key:string,clock:AbilityClock,seconds:number):Combatant{
 if(!timedActionReady(actor,key,clock,seconds))throw Error('Timed action unavailable');
 const spent=spendRoundUse(actor,key,clock);
 return clock.nowSeconds===undefined?spent:{...spent,daily:spendAbsoluteAction(spent.daily,key,clock.nowSeconds,seconds)};
}

/** Cooldowns under this prefix outlast a night's rest (dailyResources.ts). */
export const OUTLASTS_REST='month:';
/** Campaign activities and encounters share one absolute deadline. Missing
 * campaign time never grants an extra use to the exploration caller. */
export function absoluteActionReady(daily:DailyResources|undefined,key:string,now:number|undefined,seconds:number,standalone=false):boolean{
 if(!Number.isSafeInteger(seconds)||seconds<=0||!key)return false;
 const ready=daily?.actionReadyAt?.[key];
 if(now===undefined)return standalone&&ready===undefined;
 return Number.isSafeInteger(now)&&now>=0&&Number.isSafeInteger(now+seconds)&&(ready===undefined||Number.isSafeInteger(ready)&&ready>=0&&now>=ready);
}
export function spendAbsoluteAction(daily:DailyResources|undefined,key:string,now:number,seconds:number):DailyResources{
 if(!absoluteActionReady(daily,key,now,seconds))throw Error('Timed action unavailable');
 return {...daily,actionReadyAt:{...daily?.actionReadyAt,[key]:now+seconds}};
}
