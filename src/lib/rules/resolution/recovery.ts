import { evaluateDegreeOfSuccess, getLevelDC, rollFormula } from '../../pf2eRules';
import type { DieRoller } from './checks';
import type { CharacterSheet, ConditionInstance, DailyResources } from '../../../types/pf2e';
import { nightlyRestHp } from '../../restTracking';
import { regainVials } from '../../dailyResources';
import { addOrUpdateCondition, removeCondition } from '../combat/conditionState';

// Recovery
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

// Medicine Tiers
/** Shared proficiency thresholds for Treat Wounds and Battle Medicine. */
export function medicineChoices(rank:number){return [{dc:15,bonus:0,rank:2},{dc:20,bonus:10,rank:4},{dc:30,bonus:30,rank:6},{dc:40,bonus:50,rank:8}].filter(t=>rank>=t.rank);}

// Exploration Recovery
type PartyConditions=Record<string,ConditionInstance[]>;
export function fatigueParty(party:readonly Pick<CharacterSheet,'id'>[],conditions:PartyConditions):PartyConditions{
 return Object.fromEntries(party.map(p=>[p.id,addOrUpdateCondition(conditions[p.id]??[],{name:'Fatigued'})]));
}
export function planParallelRecovery(party:readonly CharacterSheet[],focus:Record<string,number>,daily:Record<string,DailyResources>,hp:Record<string,number>,conditions:PartyConditions,busyPcId?:string){
 const available=party.filter(p=>p.id!==busyPcId);
 const refocus=available.filter(p=>p.focusPointsMax>0&&(focus[p.id]??p.focusPointsMax)<p.focusPointsMax);
 const vialers=available.filter(p=>{const v=daily[p.id]?.vials;return v&&v.current<v.max;});
 const healed=available.filter(p=>(hp[p.id]??p.maxHp)>=p.maxHp&&(conditions[p.id]??[]).some(c=>c.name==='Wounded'));
 return {refocus,vialers,healed,notes:[...(refocus.length?[refocus.map(p=>p.name).join(', ')+' Refocus (+1 Focus)']:[]),...(vialers.length?[vialers.map(p=>p.name).join(', ')+' gather 2 vials']:[]),...(healed.length?[healed.map(p=>p.name).join(', ')+' clear Wounded']:[])]};
}
export function applyRefocus(party:readonly CharacterSheet[],focus:Record<string,number>){
 const next={...focus};for(const p of party)next[p.id]=Math.min(p.focusPointsMax,(next[p.id]??p.focusPointsMax)+1);return next;
}
export function applyGatherVials(party:readonly CharacterSheet[],daily:Record<string,DailyResources>){
 const next={...daily};for(const p of party)next[p.id]=regainVials(next[p.id])??next[p.id];return next;
}
export function clearPartyWounded(party:readonly Pick<CharacterSheet,'id'>[],conditions:PartyConditions){
 const next={...conditions};for(const p of party)next[p.id]=removeCondition(next[p.id]??[],'Wounded');return next;
}
export function planNightRecovery(party:readonly CharacterSheet[],hp:Record<string,number>){
 const next={...hp},summary:string[]=[];
 for(const p of party){const cur=hp[p.id]??p.maxHp,gain=Math.max(0,Math.min(p.maxHp-cur,nightlyRestHp(p)));next[p.id]=cur+gain;if(gain>0)summary.push(`${p.name} regains ${gain} HP (${next[p.id]}/${p.maxHp}).`);}
 return {hp:next,summary};
}
export function applyNightConditions(party:readonly CharacterSheet[],conditions:PartyConditions,restedHp:Record<string,number>):PartyConditions{
 return Object.fromEntries(party.map(p=>[p.id,(conditions[p.id]??[]).filter(c=>c.name!=='Fatigued'&&!(c.name==='Wounded'&&(restedHp[p.id]??p.maxHp)>=p.maxHp)).map(c=>c.name==='Doomed'||c.name==='Drained'?{...c,value:(c.value??1)-1}:c).filter(c=>!((c.name==='Doomed'||c.name==='Drained')&&(c.value??0)<=0))]));
}
