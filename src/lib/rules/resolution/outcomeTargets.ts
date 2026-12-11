import {checkedDie,type DieRoller} from './checks';
export interface OutcomeTargetHistory {readonly lastEligible:readonly string[];readonly excluded:readonly string[]}
const idsValid=(ids:readonly string[])=>ids.every(id=>typeof id==='string'&&id.length>0)&&new Set(ids).size===ids.length;
export function validOutcomeTargetHistory(history:OutcomeTargetHistory){
 return idsValid(history.lastEligible)&&idsValid(history.excluded)&&history.lastEligible.every(id=>!history.excluded.includes(id));
}
/** Keep previous-batch eligibility separate from durable exclusion. Excluded
 * actors may still receive effects; exclusion is only from this selection. */
export function settleOutcomeTargets(history:OutcomeTargetHistory,outcomes:readonly {actorId:string;degree:string}[],policy:{eligible:readonly string[];exclude:readonly string[]}){
 if(!validOutcomeTargetHistory(history)||!idsValid(outcomes.map(o=>o.actorId))||
    !idsValid(policy.eligible)||!idsValid(policy.exclude)||policy.eligible.some(d=>policy.exclude.includes(d)))return;
 const excluded=[...new Set([...history.excluded,...outcomes.filter(o=>policy.exclude.includes(o.degree)).map(o=>o.actorId)])];
 const lastEligible=outcomes.filter(o=>policy.eligible.includes(o.degree)&&!excluded.includes(o.actorId)).map(o=>o.actorId);
 return {lastEligible,excluded};
}
/** No roll for a single eligible recipient; no living/creature-status
 * assumptions. The source's caller owns existence and geometry admission. */
export function selectOutcomeTarget(history:OutcomeTargetHistory,roll:DieRoller){
 if(!validOutcomeTargetHistory(history)||!history.lastEligible.length)return;
 return history.lastEligible.length===1?history.lastEligible[0]:history.lastEligible[checkedDie(roll,history.lastEligible.length)-1];
}
