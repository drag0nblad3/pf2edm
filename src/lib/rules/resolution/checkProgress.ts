import type {DegreeOfSuccess} from '../../../types/pf2e';

/** A bounded objective with an explicit contribution for each degree.
 * The action owner supplies the actual settled check, pays its costs and
 * publishes progress atomically. No extra dice, event or objective store. */
export type CheckProgressPolicy=Readonly<Record<DegreeOfSuccess,number>>;
export interface CheckProgress {required:number;completed:number}
export const multiSuccessCheckProgress:CheckProgressPolicy={criticalFailure:0,failure:0,success:1,criticalSuccess:2};
export function settleCheckProgress(objective:CheckProgress,degree:DegreeOfSuccess,policy:CheckProgressPolicy){
 const {required,completed}=objective;
 if(!Number.isSafeInteger(required)||required<1||!Number.isSafeInteger(completed)||completed<0||completed>required||
    !['criticalFailure','failure','success','criticalSuccess'].includes(degree)||
    !['criticalFailure','failure','success','criticalSuccess'].every(k=>Number.isSafeInteger(policy[k as DegreeOfSuccess])&&policy[k as DegreeOfSuccess]>=0))return;
 const gained=Math.min(required-completed,policy[degree]);
 return {required,completed:completed+gained,gained,finished:completed+gained===required};
}
