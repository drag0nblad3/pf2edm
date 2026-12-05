import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import {hasRangerMonsterHunter,hasRangerMonsterWarden,rangerPreyActive} from '../../playerRules';
import type {NumericModifier} from '../resolution/modifiers';

export type MonsterHunterReward='Monster Hunter'|'Monster Warden';
export function monsterHunterCandidates(actor:Pick<Combatant,'conditions'>,name:MonsterHunterReward,againstId:string|undefined):NumericModifier[]{
 if(!againstId)return [];
 return actor.conditions.some(c=>c.name===name&&c.vsId===againstId)
   ?[{source:name,type:'circumstance',value:name==='Monster Hunter'?1:2}]:[];
}
/** Roll settlement, not preview or a failed visibility flat check, consumes the reward. */
export function consumeMonsterHunterReward(conditions:ConditionInstance[],name:MonsterHunterReward,againstId:string):ConditionInstance[]{
 return conditions.filter(c=>!(c.name===name&&c.vsId===againstId));
}
/** Explicitly chosen recipients only; no global automatic party sharing.
 * Creature identity is encounter-local. Campaign/day persistence is not yet modeled. */
export function grantMonsterHunterRewards(state:readonly Combatant[],hunterId:string,targetId:string,degree:DegreeOfSuccess|undefined,toldIds:readonly string[]):Combatant[]{
 const hunter=state.find(c=>c.id===hunterId),target=state.find(c=>c.id===targetId);
 if(!hunter||!target||hunter.defeated||target.defeated||target.side!=='enemy'||degree!=='criticalSuccess'||
   !hasRangerMonsterHunter(hunter)||!rangerPreyActive(hunter,targetId)||hunter.monsterHunterGrantedIds?.includes(targetId))return [...state];
 const recipients=new Set([hunterId,...toldIds]),warden=hasRangerMonsterWarden(hunter);
 return state.map(c=>{
   if(!recipients.has(c.id)||c.side!==hunter.side||c.defeated)return c;
   const grant=(name:MonsterHunterReward,conditions:ConditionInstance[])=>conditions.some(k=>k.name===name&&k.vsId===targetId)?conditions:[...conditions,{name,vsId:targetId,sourceId:hunterId}];
   const attack=grant('Monster Hunter',c.conditions);
   return {...c,conditions:warden?grant('Monster Warden',attack):attack,...(c.id===hunterId?{monsterHunterGrantedIds:[...(c.monsterHunterGrantedIds??[]),targetId]}:{})};
 });
}
