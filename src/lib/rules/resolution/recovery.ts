import { evaluateDegreeOfSuccess, getLevelDC, rollFormula } from '../../pf2eRules';
import type { DieRoller } from './checks';
export function resolveMedicineRecovery(mod:number,tier:{dc:number;bonus:number},roll:DieRoller){
 const nat=roll(20),degree=evaluateDegreeOfSuccess(nat,nat+mod,tier.dc);
 const hp=degree==='criticalSuccess'?rollFormula('4d8',roll).total+tier.bonus:degree==='success'?rollFormula('2d8',roll).total+tier.bonus:degree==='criticalFailure'?-rollFormula('1d8',roll).total:0;
 return {nat,degree,hp};
}
export function resolveRepair(mod:number,rank:number,roll:DieRoller,itemLevel=0){
 const dc=getLevelDC(itemLevel),nat=roll(20),degree=evaluateDegreeOfSuccess(nat,nat+mod,dc),steps=rank/2;
 const delta=degree==='criticalSuccess'?10+10*steps:degree==='success'?5+5*steps:degree==='criticalFailure'?-rollFormula('2d6',roll).total:0;
 return {dc,nat,degree,delta};
}
