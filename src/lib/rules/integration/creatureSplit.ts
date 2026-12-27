import type {Combatant,CombatEncounterData,ConditionInstance,GridTile} from '../../../types/pf2e';
import type {CombatDamageInput,DamageTransition} from './combatDamage';
import {compiledSplits} from '../imports/compiledCreatureStrikes';
import {createSplitCombatant,planSplitCombatant} from './linkedCombatants';

/** "Whenever a string slime would take slashing damage (if it weren't immune)
 * and has at least 10 HP, it splits into two identical slimes with half the
 * original's HP." The damage says when; the board says where. */
const ruleOf=(a:Combatant|undefined)=>a?.side==='enemy'?compiledSplits.get(a.monsterSaveRoot?.parentId??''):undefined;
/** Damage is counted before immunity takes it away. */
export function markSplit(before:readonly Combatant[],input:CombatDamageInput,result:DamageTransition):DamageTransition{
 const old=before.find(c=>c.id===input.targetId),rule=ruleOf(old);
 if(!old||!rule||old.defeated||old.currentHp<rule.minHp||input.extra?.persistentOrigin||input.extra?.persistentRecovery)return result;
 const packets=input.extra?.packets??[{type:input.damageType,amount:input.rawDamage}];
 if(!packets.some(p=>p.amount>0&&rule.types.includes(p.type.toLowerCase())))return result;
 return {...result,state:result.state.map(c=>c.id===old.id&&!c.defeated&&c.currentHp>=2&&!c.conditions.some(k=>k.name==='Splitting')?{...c,conditions:[...c.conditions,{name:'Splitting' as const,sourceId:rule.sourceId}]}:c)};
}
const shared=(c:ConditionInstance)=>!['Grabbed','Restrained','Immobilized'].includes(c.name)&&!c.affliction&&!c.afflictionGrant&&!c.expiresWithCondition&&c.expiresOnId===undefined;
/** The second one takes the nearest free space beside the first. With no room
 * beside it the split does not happen. */
export function settleSplits(state:Combatant[],encounter:CombatEncounterData|undefined,tiles:Map<string,GridTile>|undefined):Combatant[]{
 if(!encounter||!tiles||!state.some(a=>a.conditions?.some(c=>c.name==='Splitting')))return state;
 let next=state;
 for(const {id} of state.filter(a=>a.conditions?.some(c=>c.name==='Splitting'))){
  const a=next.find(c=>c.id===id)!,whole={...a,conditions:a.conditions.filter(c=>c.name!=='Splitting')};
  next=next.map(c=>c.id===id?whole:c);
  const link=!a.defeated&&a.currentHp>=2?planSplitCombatant(next,whole,encounter,tiles):undefined;
  if(!link)continue;
  const half=Math.floor(a.currentHp/2);
  const ids=new Set(next.map(c=>c.id));
  // Two identical slimes: what ails one ails both, but a grip holds only the first.
  next=createSplitCombatant(next.map(c=>c.id===id?{...whole,currentHp:half}:c),link,half,encounter,tiles).map(c=>ids.has(c.id)?c:{...c,conditions:[...c.conditions,...whole.conditions.filter(shared)]});
 }
 return next;
}
