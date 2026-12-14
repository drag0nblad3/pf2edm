import type {Combatant} from '../../../types/pf2e';
import {roundCooldownReady,roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
/** Shared encounter/campaign cooldown for actions with a six-second aligned
 * period. Persist the deadline through the existing daily-resource settlement. */
export function timedActionReady(actor:Combatant,key:string,clock:AbilityClock,seconds:number):boolean{
 if(!Number.isSafeInteger(seconds)||seconds<=0||seconds%6||roundUseIssue(actor,key,clock)||!roundCooldownReady(actor,key,clock.round,seconds/6))return false;
 const ready=actor.daily?.actionReadyAt?.[key];
 if(clock.nowSeconds===undefined)return ready===undefined;
 return Number.isSafeInteger(clock.nowSeconds)&&clock.nowSeconds>=0&&Number.isSafeInteger(clock.nowSeconds+seconds)&&
  (ready===undefined||Number.isSafeInteger(ready)&&ready>=0&&clock.nowSeconds>=ready);
}
export function spendTimedAction(actor:Combatant,key:string,clock:AbilityClock,seconds:number):Combatant{
 if(!timedActionReady(actor,key,clock,seconds))throw Error('Timed action unavailable');
 const spent=spendRoundUse(actor,key,clock);
 return clock.nowSeconds===undefined?spent:{...spent,daily:{...spent.daily,actionReadyAt:{...spent.daily?.actionReadyAt,[key]:clock.nowSeconds+seconds}}};
}
