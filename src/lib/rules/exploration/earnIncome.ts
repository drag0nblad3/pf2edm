import type {DegreeOfSuccess,ProficiencyRank} from '../../../types/pf2e';
import {resolveCheck,evaluateCheckDegree,applyDegreeAdjustments,type DegreeAdjustment,type DieRoller} from '../resolution/checks';

/**
 * Earn Income table (Player Core Table 4-2): daily earnings in gp for task
 * levels 0-20. Key 21 is the special "20 (critical success)" row.
 * Columns: fail, trained, expert, master, legendary.
 */
const EARN_INCOME_DAILY_GP: Record<
  number,
  { fail: number; T: number; E: number; M: number; L: number }
> = {
  0: { fail: 0.01, T: 0.05, E: 0.05, M: 0.05, L: 0.05 },
  1: { fail: 0.02, T: 0.2, E: 0.2, M: 0.2, L: 0.2 },
  2: { fail: 0.04, T: 0.3, E: 0.3, M: 0.3, L: 0.3 },
  3: { fail: 0.08, T: 0.5, E: 0.5, M: 0.5, L: 0.5 },
  4: { fail: 0.1, T: 0.7, E: 0.8, M: 0.8, L: 0.8 },
  5: { fail: 0.2, T: 0.9, E: 1.0, M: 1.0, L: 1.0 },
  6: { fail: 0.3, T: 1.5, E: 2.0, M: 2.0, L: 2.0 },
  7: { fail: 0.4, T: 2.0, E: 2.5, M: 2.5, L: 2.5 },
  8: { fail: 0.5, T: 2.5, E: 3.0, M: 3.0, L: 3.0 },
  9: { fail: 0.6, T: 3, E: 4, M: 4, L: 4 },
  10: { fail: 0.7, T: 4, E: 5, M: 6, L: 6 },
  11: { fail: 0.8, T: 5, E: 6, M: 8, L: 8 },
  12: { fail: 0.9, T: 6, E: 8, M: 10, L: 10 },
  13: { fail: 1, T: 7, E: 10, M: 15, L: 15 },
  14: { fail: 1.5, T: 8, E: 15, M: 20, L: 20 },
  15: { fail: 2, T: 10, E: 20, M: 28, L: 28 },
  16: { fail: 2.5, T: 13, E: 25, M: 36, L: 40 },
  17: { fail: 3, T: 15, E: 30, M: 45, L: 55 },
  18: { fail: 4, T: 20, E: 45, M: 70, L: 90 },
  19: { fail: 6, T: 30, E: 60, M: 100, L: 130 },
  20: { fail: 8, T: 40, E: 75, M: 150, L: 200 },
  21: { fail: 0, T: 50, E: 90, M: 175, L: 300 },
};

/** Daily gp from the published table. Rank zero has no table column. */
export function earnIncomeDailyGp(taskLevel: number, prof: ProficiencyRank, degree: DegreeOfSuccess): number {
  if (![2,4,6,8].includes(prof)) return 0;
  if(!Number.isSafeInteger(taskLevel)||taskLevel<0||taskLevel>20)throw Error('Invalid Earn Income task level');
  const level=taskLevel;
  const rankKey: 'T' | 'E' | 'M' | 'L' = prof >= 8 ? 'L' : prof >= 6 ? 'M' : prof >= 4 ? 'E' : 'T';
  if (degree === 'criticalSuccess') return EARN_INCOME_DAILY_GP[level + 1][rankKey];
  if (degree === 'success') return EARN_INCOME_DAILY_GP[level][rankKey];
  if (degree === 'failure') return EARN_INCOME_DAILY_GP[level].fail;
  return 0;
}


/** Resolve the GM-assigned job, not a character-level or calendar policy.
 * A single result governs subsequent available days; critical failure ends
 * the job on its first day. A GM can limit failed jobs via availableDays. */
export interface EarnIncomeTask {
 taskLevel:number; proficiency:ProficiencyRank; modifier:number; dc:number;
 requestedDays:number; availableDays:number; fixedTotal?:number;
 /** Caller has established source-owned permission to attempt trained actions. */
 untrainedActionPermission?:true;
 /** Source-owned result modifiers chosen by the action adapter. Multipliers
  * match the unadjusted degree so improved critical failures do not double. */
 degreeAdjustments?:readonly DegreeAdjustment[];
 incomeMultipliers?:readonly {source:string;initialDegree:DegreeOfSuccess;factor:number}[];
}
export function resolveEarnIncomeTask(task:EarnIncomeTask,roll:DieRoller){
 if(!Number.isSafeInteger(task.taskLevel)||task.taskLevel<0||task.taskLevel>20||
    !Number.isSafeInteger(task.requestedDays)||task.requestedDays<1||
    !Number.isSafeInteger(task.availableDays)||task.availableDays<1||
    !Number.isSafeInteger(task.modifier)||!Number.isSafeInteger(task.dc)||
    ![0,2,4,6,8].includes(task.proficiency))throw Error('Invalid Earn Income task');
 if(task.fixedTotal!==undefined&&!Number.isSafeInteger(task.fixedTotal))throw Error('Invalid fixed income check');
 if(task.proficiency===0&&task.untrainedActionPermission!==true)return {natural:null,total:task.modifier,degree:'failure' as const,dailyGp:0,totalGp:0,daysSpent:0,jobEnded:true};
 // PF2EDM alternative: a permitted untrained attempt uses the lowest
 // earnings column, never a trained check modifier or proficiency rank.
 if(task.proficiency===0&&task.fixedTotal!==undefined)throw Error('Untrained income cannot use a fixed proficiency result');
 const check=task.fixedTotal===undefined?resolveCheck({baseModifier:task.modifier,dc:task.dc},roll):{natural:null,total:task.fixedTotal,degree:evaluateCheckDegree(10,task.fixedTotal,task.dc)};
 const degree=applyDegreeAdjustments(check.degree,task.degreeAdjustments).degree;
 const daysSpent=degree==='criticalFailure'?1:Math.min(task.requestedDays,task.availableDays);
 const multipliers=task.incomeMultipliers??[];
 if(multipliers.some(m=>!m.source||!Number.isFinite(m.factor)||m.factor<0))throw Error('Invalid income multiplier');
 const multiplier=Math.max(1,...multipliers.filter(m=>m.initialDegree===check.degree).map(m=>m.factor));
 const dailyGp=earnIncomeDailyGp(task.taskLevel,task.proficiency===0?2:task.proficiency,degree)*multiplier;
 return {natural:check.natural,total:check.total,degree,dailyGp,totalGp:Math.round(dailyGp*100)*daysSpent/100,daysSpent,jobEnded:degree==='criticalFailure'||daysSpent===task.availableDays};
}
