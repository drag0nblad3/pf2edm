import type {Combatant,GridTile} from '../../../types/pf2e';
import {settleCombatConditionList} from './combatConditionGrants';
import {aquaticBreathRequired} from './aquaticBreath';
import {resolveRolledEffectSave} from '../combat/statistics';
import {applyIncapacitation,type DieRoller} from '../resolution/checks';

/** Reconcile only grants owned by live sources, and schedule the original
 * source's end-turn release when an air-breathing recipient enters water. */
export function reconcileApproachGrants(state:Combatant[],tiles?:Map<string,GridTile>):Combatant[]{
 if(!state.some(c=>c.conditions.some(g=>g.compelledApproach)))return state;
 return state.map(a=>{
  if(!a.conditions.some(g=>g.compelledApproach))return a;
  const conditions=a.conditions.flatMap(g=>{
   if(!g.compelledApproach)return [g];
   if(!state.some(s=>s.id===g.sourceId&&!s.defeated))return [];
   if(g.compelledApproach.avoidWater&&tiles&&aquaticBreathRequired(a,tiles))return [{...g,durationRounds:1,expiresOnId:g.sourceId,expiresAt:'end' as const}];
   return [g];
  });
  return conditions.length===a.conditions.length&&conditions.every((g,i)=>g===a.conditions[i])?a:settleCombatConditionList(a,conditions);
 });
}

/** Critical approach compulsion permits a repeat of the originating save
 * after the source attacks or suffocation starts. No fabricated DC. */
export function recoverApproachGrants(state:Combatant[],recipientId:string,roll:DieRoller,onSave:(natural:number,total:number,dc:number,degree:string)=>void):Combatant[]{
 return state.map(a=>{
  if(a.id!==recipientId||a.defeated)return a;
  const conditions=a.conditions.flatMap(g=>{
   const p=g.compelledApproach,save=g.effectSave,source=state.find(c=>c.id===g.sourceId&&!c.defeated);
   if(!p||p.avoidWater||!save||!source||!p.retryPending&&a.aquaticBreath?.remaining!==0)return [g];
   const natural=roll(20),check=resolveRolledEffectSave(a,save.save,natural,save.dc,save.traits,[],source.traits,{magical:true});
   const degree=applyIncapacitation({source:{kind:'non-spell',generatingLevel:source.level},targetLevel:a.level,checkRole:'target-resisting',traits:save.traits},check.degree).degree;
   onSave(natural,check.rollTotal,save.dc,degree);
   if(degree==='success'||degree==='criticalSuccess')return [];
   return [{...g,compelledApproach:{avoidWater:false}}];
  });
  return conditions.length===a.conditions.length&&conditions.every((g,i)=>g===a.conditions[i])?a:settleCombatConditionList(a,conditions);
 });
}
