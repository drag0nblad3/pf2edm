import type {Combatant,ConditionInstance,DegreeOfSuccess,DailyResources} from '../../../types/pf2e';
import {hasRangerMonsterHunter,hasRangerMonsterWarden,rangerPreyActive} from '../../playerRules';
import type {NumericModifier} from '../resolution/modifiers';

export type MonsterHunterReward='Monster Hunter'|'Monster Warden';
export function monsterHunterCandidates(actor:Pick<Combatant,'conditions'>,name:MonsterHunterReward,againstId:string|undefined):NumericModifier[]{
 if(!againstId)return [];
 return actor.conditions.some(c=>c.name===name&&c.vsId===againstId)
   ?[{source:name,type:'circumstance',value:name==='Monster Hunter'?1:2}]:[];
}
/** Modifiers to the next saving throw against one creature: Monster Warden and
 * Predictable!. Both are spent by that save (consumeNextSaveModifiers). */
export function nextSaveModifiers(actor:Pick<Combatant,'conditions'>,againstId:string|undefined):NumericModifier[]{
 return [...monsterHunterCandidates(actor,'Monster Warden',againstId),
  ...actor.conditions.flatMap((c):NumericModifier[]=>againstId&&c.vsId===againstId&&c.nextSaveModifier?[{source:c.name,type:'circumstance',value:c.nextSaveModifier}]:[])];
}
export function consumeNextSaveModifiers(conditions:ConditionInstance[],againstId:string):ConditionInstance[]{
 return consumeMonsterHunterReward(conditions,'Monster Warden',againstId).map(c=>c.vsId===againstId&&c.nextSaveModifier?{...c,nextSaveModifier:undefined}:c);
}
/** Roll settlement, not preview or a failed visibility flat check, consumes the reward. */
export function consumeMonsterHunterReward(conditions:ConditionInstance[],name:MonsterHunterReward,againstId:string):ConditionInstance[]{
 return conditions.filter(c=>!(c.name===name&&c.vsId===againstId));
}
/** A stable key identifies an individual, never an entire monster type.
 * Legacy/checkpoint-only creatures retain the encounter-local fallback. */
export function monsterHunterCreatureKey(target:Combatant):string|undefined{
 return target.monsterHunterCreatureKey?.trim()||undefined;
}
export function alreadyGrantedMonsterHunter(hunter:Combatant,target:Combatant):boolean{
 const key=monsterHunterCreatureKey(target);
 return !!hunter.monsterHunterGrantedIds?.includes(target.id)||!!key&&!!hunter.daily?.monsterHunterDailyGrants?.includes(key);
}
export function canTellMonsterHunter(hunter:Combatant,ally:Combatant):boolean{
 if(ally.id===hunter.id)return !hunter.defeated;
 if(ally.side!==hunter.side||ally.defeated||ally.conditions.some(c=>['Deafened','Unconscious'].includes(c.name)))return false;
 // Explicit selection adjudicates actual communication. Reject known
 // incompatible languages, but do not infer unknown companion languages.
 if(hunter.languages?.length&&ally.languages?.length&&!hunter.languages.some(l=>ally.languages!.some(a=>a.toLowerCase()===l.toLowerCase())))return false;
 return true;
}
/** Explicitly chosen recipients only; no global automatic party sharing. */
export function grantMonsterHunterRewards(state:readonly Combatant[],hunterId:string,targetId:string,degree:DegreeOfSuccess|undefined,toldIds:readonly string[]):Combatant[]{
 const hunter=state.find(c=>c.id===hunterId),target=state.find(c=>c.id===targetId);
 if(!hunter||!target||hunter.defeated||target.defeated||target.side!=='enemy'||degree!=='criticalSuccess'||
   !hasRangerMonsterHunter(hunter)||!rangerPreyActive(hunter,targetId)||alreadyGrantedMonsterHunter(hunter,target))return [...state];
 const recipients=new Set([hunterId,...toldIds]),warden=hasRangerMonsterWarden(hunter);
 return state.map(c=>{
   if(!recipients.has(c.id)||!canTellMonsterHunter(hunter,c))return c;
   const grant=(name:MonsterHunterReward,conditions:ConditionInstance[])=>conditions.some(k=>k.name===name&&k.vsId===targetId)?conditions:[...conditions,{name,vsId:targetId,sourceId:hunterId}];
   const attack=grant('Monster Hunter',c.conditions);
   return {...c,conditions:warden?grant('Monster Warden',attack):attack,...(c.id===hunterId?{monsterHunterGrantedIds:[...(c.monsterHunterGrantedIds??[]),targetId],...(monsterHunterCreatureKey(target)?{daily:{...c.daily,monsterHunterDailyGrants:[...new Set([...(c.daily?.monsterHunterDailyGrants??[]),monsterHunterCreatureKey(target)!])]}}:{})}:{})};
 });
}

/** Materialize only a uniquely identified living individual. Unmatched
 * pending rewards remain in the daily state until that creature reappears. */
export function restoreMonsterHunterRewards(state:readonly Combatant[]):Combatant[]{
 return state.map(c=>{
  if(c.side!=='pc'||c.defeated||!c.daily?.monsterHunterPending?.length)return c;
  let conditions=c.conditions;
  for(const pending of c.daily.monsterHunterPending){
   const matches=state.filter(t=>t.side==='enemy'&&!t.defeated&&monsterHunterCreatureKey(t)===pending.creatureKey);
   if(matches.length!==1)continue;
   const id=matches[0].id;
   for(const [name,active] of [['Monster Hunter',pending.attack],['Monster Warden',pending.defense]] as const){
    if(active&&!conditions.some(k=>k.name===name&&k.vsId===id))conditions=[...conditions,{name,vsId:id}];
   }
  }
  return conditions===c.conditions?c:{...c,conditions};
 });
}
/** Settlement rebuilds pending rewards from live conditions, so consumed
 * attack/defense bonuses cannot reappear when the next encounter begins. */
export function settleMonsterHunterDaily(actor:Combatant,state:readonly Combatant[]):DailyResources|undefined{
 const pending=new Map((actor.daily?.monsterHunterPending??[]).map(p=>[p.creatureKey,p]));
 for(const target of state.filter(t=>t.side==='enemy')){
  const key=monsterHunterCreatureKey(target);
  if(!key)continue;
  if(state.filter(t=>t.side==='enemy'&&monsterHunterCreatureKey(t)===key).length!==1)continue;
  pending.delete(key);
  if(target.defeated||actor.defeated)continue;
  const attack=actor.conditions.some(c=>c.name==='Monster Hunter'&&c.vsId===target.id);
  const defense=actor.conditions.some(c=>c.name==='Monster Warden'&&c.vsId===target.id);
  if(attack||defense)pending.set(key,{creatureKey:key,attack,defense});
 }
 if(!actor.daily&&!pending.size)return;
 return {...actor.daily,monsterHunterPending:[...pending.values()]};
}
