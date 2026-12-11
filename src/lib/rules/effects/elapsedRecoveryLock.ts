import type {ConditionInstance} from '../../../types/pf2e';
export const REVIVAL_SOURCE='feats:lleedxE6fTDSK6og';
const validClock=(c:ConditionInstance)=>typeof c.expiresAtSeconds==='number'&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds>=0&&c.durationRounds===undefined&&c.expiresOnId===undefined&&c.expiresAt===undefined;
export function isElapsedRecoveryLocked(c:ConditionInstance){
 return c.recoveryLocked===true&&c.sourceId===REVIVAL_SOURCE&&!!c.applicationId&&['Clumsy','Drained','Enfeebled'].includes(c.name)&&c.value===2&&validClock(c);
}
export function isRevivalImmunity(c:ConditionInstance){
 return c.name==='Resuscitate Immunity'&&c.sourceId===REVIVAL_SOURCE&&!!c.applicationId&&validClock(c);
}
/** Ordinary condition removal/reduction must retain independently timed
 * recovery locks. Only the elapsed duration owner may expire them. */
export function preserveElapsedRecoveryLocks(previous:readonly ConditionInstance[],next:ConditionInstance[]){
 const locks=previous.filter(isElapsedRecoveryLocked);
 if(!locks.length)return next;
 const same=(a:ConditionInstance,b:ConditionInstance)=>a.name===b.name&&a.sourceId===b.sourceId&&a.applicationId===b.applicationId;
 return [...next.filter(c=>!locks.some(k=>same(c,k))),...locks];
}
