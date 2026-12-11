import type {ConditionInstance,ConditionName} from '../../../types/pf2e';
import {isElapsedRecoveryLocked} from './elapsedRecoveryLock';
import {counteract,counteractRank,validCounteractTarget} from './counteract';
import {evaluateCheckDegree} from '../resolution/checks';

export const treatmentNames=['Clumsy','Enfeebled','Sickened'] as const;
export const holisticTreatmentNames=['Frightened','Stupefied','Stunned'] as const;
export type PreparedConditionTreatment={condition:ConditionName;natural:number;total:number;rank:number};
export function treatableCondition(c:ConditionInstance){
 return [...treatmentNames,...holisticTreatmentNames].some(name=>name===c.name)&&
   !!c.sourceId&&!!c.applicationId&&Number.isSafeInteger(c.value)&&c.value!>0&&
   validCounteractTarget(c.counteractTarget)&&counteractRank(c.counteractTarget)<=10&&
   !isElapsedRecoveryLocked(c)&&!c.affliction&&!c.afflictionGrant&&!c.vsId&&!c.sustainClock&&!c.expiresWithCondition&&
   c.holdingReachFt===undefined&&!c.endsOutsideSourceHandReach&&
   !(c.name==='Stunned'&&c.durationRounds!==undefined);
}
/** Evaluate the stored check against the actual incoming source, not a
 * guessed DC or a new roll. Ordinary and prepared treatments share outcomes. */
export function conditionTreatmentOutcome(c:ConditionInstance,natural:number,total:number,rank:number){
 if(!treatableCondition(c)||!Number.isSafeInteger(natural)||natural<1||natural>20||
   !Number.isSafeInteger(total)||!Number.isSafeInteger(rank)||rank<1||rank>10)throw Error('Unbound condition treatment');
 const dc=c.counteractTarget!.dc,degree=evaluateCheckDegree(natural,total,dc);
 const check=counteract(rank,c.counteractTarget!,degree);
 const delta=degree==='criticalFailure'?1:!check.counteracted?0:degree==='criticalSuccess'?-2:degree==='success'?-1:0;
 return {total,degree,delta,remaining:Math.max(0,c.value!+delta)};
}
/** One prepared attempt is consumed by the next supported matching grant.
 * The elapsed-condition engine expires the marker; no wall-clock or new dice. */
export function applyPreparedConditionTreatment(conditions:ConditionInstance[],incoming:ConditionInstance){
 if(!treatableCondition(incoming))return {conditions,incoming};
 const marker=conditions.find(c=>c.name==='Preventative Treatment'&&c.preparedConditionTreatment?.condition===incoming.name);
 if(!marker)return {conditions,incoming};
 const p=marker.preparedConditionTreatment!;
 const result=conditionTreatmentOutcome(incoming,p.natural,p.total,p.rank);
 return {conditions:conditions.filter(c=>c!==marker),incoming:{...incoming,value:result.remaining}};
}
