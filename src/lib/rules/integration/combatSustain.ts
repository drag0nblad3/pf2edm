import type {Combatant,ConditionInstance,ConditionName} from '../../../types/pf2e';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {advanceTurnSustainClock,conditionSustainClock,writeConditionSustainClock,type TurnSustainClock} from '../effects/durations';
import {settleEffectAction} from '../effects/effectActions';
import {grantSustainedTemporaryHp} from './combatTemporaryHp';
/** Both compiled and native clocks use the same lifecycle authorization. */
export function renewCombatSustainClock(clock:TurnSustainClock,sourceId:string):TurnSustainClock|null{
 const effect={id:'clock',duration:{...clock,kind:'sustained-turn' as const}};
 const result=settleEffectAction([effect],{effectId:effect.id,actorId:sourceId,action:'sustain',outcome:'completed',duringOwnerTurn:true},{effectId:effect.id,ownerId:clock.ownerId});
 if(!result.ok)return null;
 const {kind,...renewed}=result.active[0].duration;
 return renewed;
}

/** Universal action gateway. Special benefits belong to source adapters. */
export function canSustainCombatEffect(actor:Combatant,turnOwnerId:string):boolean{
 return (actor.id===turnOwnerId||actor.companionKind==='eidolon'&&actor.masterCombatantId===turnOwnerId)&&
  !cannotAct(actor)&&!hasCondition(actor,'Confused')&&!hasCondition(actor,'Fleeing')&&!hasCondition(actor,'Raging')&&
  !combatActionRestrictions(actor,{id:'sustain',traits:['concentrate'],relatedToFascination:false}).length;
}
export function planSustainDebit(state:readonly Combatant[],actorId:string,turnOwnerId:string){
 const actor=state.find(c=>c.id===actorId);
 return actor&&canSustainCombatEffect(actor,turnOwnerId)?planCombatActionDebit(state,actorId,1,0,'basic:sustain'):null;
}

export function renewConditionSustain(c:ConditionInstance,sourceId:string):ConditionInstance|null{
 const clock=conditionSustainClock(c);
 if(!clock||clock.remainingEnds!==1)return null;
 const renewed=renewCombatSustainClock(clock,sourceId);
 return renewed?writeConditionSustainClock(c,renewed):null;
}

export interface SustainConditionChoice {
 targetId:string;targetName:string;name:ConditionName;applicationId:string|null;key:string;patronTrigger:boolean;spell:boolean;
}
type SustainPredicate=(c:ConditionInstance)=>boolean;
export const canRenewSustainCondition:SustainPredicate=c=>(!c.sustainBenefit||c.sustainBenefit==='refresh-temporary-hp'&&Number.isSafeInteger(c.value)&&c.value!>0)&&(c.sustainClock!==undefined||c.hexSustainRemaining!==undefined);
const defaultPredicate=canRenewSustainCondition;
export const isSustainedSpellCondition=(c:ConditionInstance):boolean=>c.sustainSourceKind==='spell'||c.hexSustainRemaining!==undefined||c.hymnRoundsRemaining!==undefined;
const selectionKey=(targetId:string,name:ConditionName,applicationId?:string)=>JSON.stringify([targetId,name,applicationId??null]);
const groupedApplication=(c:ConditionInstance):string|undefined=>c.sustainClock&&c.applicationId?c.applicationId:undefined;
const sameSustainApplication=(c:ConditionInstance,sourceId:string,applicationId:string)=>c.sourceId===sourceId&&groupedApplication(c)===applicationId;
/** Exact source + application identity. Anonymous slots are selectable only
 * when unique; same-name independently identified grants are separate choices. */
export function sustainConditionChoices(state:readonly Combatant[],sourceId:string,predicate:SustainPredicate=defaultPredicate):SustainConditionChoice[]{
 const seen=new Set<string>();
 return state.flatMap(target=>{
  if(target.defeated)return [];
  const candidates=target.conditions.filter(c=>predicate(c)&&c.sourceId===sourceId&&renewConditionSustain(c,sourceId)!==null);
  return candidates.filter(c=>candidates.filter(k=>k.name===c.name&&k.applicationId===c.applicationId).length===1).flatMap(c=>{
   const application=groupedApplication(c);
   const key=application?JSON.stringify(['application',sourceId,application]):selectionKey(target.id,c.name,c.applicationId);
   if(seen.has(key))return [];
   seen.add(key);
   const targets=application?state.filter(a=>!a.defeated&&a.conditions.some(k=>sameSustainApplication(k,sourceId,application)&&renewConditionSustain(k,sourceId)!==null)): [target];
   return [{targetId:target.id,targetName:targets.length>1?`${targets.length} targets`:target.name,name:c.name,applicationId:c.applicationId??null,key,patronTrigger:c.sustainPatronTrigger===true||c.hexSustainRemaining!==undefined,spell:isSustainedSpellCondition(c)}];
  });
 });
}
export function selectedSustainCondition(target:Combatant,sourceId:string,name:ConditionName,applicationId?:string|null,predicate:SustainPredicate=defaultPredicate):ConditionInstance|undefined{
 const candidates=target.conditions.filter(c=>predicate(c)&&c.name===name&&c.sourceId===sourceId&&renewConditionSustain(c,sourceId)!==null);
 const matches=applicationId===undefined?candidates:candidates.filter(c=>(c.applicationId??null)===applicationId);
 return matches.length===1?matches[0]:undefined;
}
export function refreshSelectedSustain(target:Combatant,sourceId:string,name:ConditionName,applicationId?:string|null,predicate:SustainPredicate=defaultPredicate):Combatant|null{
 if(target.defeated)return null;
 const selected=selectedSustainCondition(target,sourceId,name,applicationId,predicate);
 if(!selected)return null;
 const renewed=renewConditionSustain(selected,sourceId);
 return renewed?grantSustainedTemporaryHp({...target,conditions:target.conditions.map(c=>c===selected?renewed:c)},renewed):null;
}
/** One paid or free Sustain renews every live duration grant of the selected
 * cast, not one action per recipient or condition. Anonymous legacy slots
 * remain single-recipient. Independent casts never share a renewal. */
export function refreshSustainApplication(state:readonly Combatant[],sourceId:string,targetId:string,name:ConditionName,applicationId?:string|null,predicate:SustainPredicate=defaultPredicate):Combatant[]|null{
 const target=state.find(c=>c.id===targetId);
 const selected=target&&!target.defeated?selectedSustainCondition(target,sourceId,name,applicationId,predicate):undefined;
 if(!target||!selected)return null;
 const application=groupedApplication(selected);
 if(!application)return state.map(c=>c.id===targetId?refreshSelectedSustain(c,sourceId,name,applicationId,predicate)??c:c);
 const valid=state.filter(c=>!c.defeated).every(c=>c.conditions.filter(k=>sameSustainApplication(k,sourceId,application)).every(k=>predicate(k)&&!!conditionSustainClock(k)));
 if(!valid)return null;
 return state.map(c=>{
  if(c.defeated)return c;
  const refreshed:ConditionInstance[]=[];
  const conditions=c.conditions.map(k=>{
   if(!sameSustainApplication(k,sourceId,application))return k;
   const next=renewConditionSustain(k,sourceId);
   if(next)refreshed.push(next);
   return next??k;
  });
  return refreshed.length?refreshed.reduce(grantSustainedTemporaryHp,{...c,conditions}):c;
 });
}
export function planSustainCondition(state:readonly Combatant[],sourceId:string,turnOwnerId:string,targetId:string,name:ConditionName,applicationId?:string|null):Combatant[]|null{
 const debit=planSustainDebit(state,sourceId,turnOwnerId);
 if(!debit)return null;
 return refreshSustainApplication(applyCombatActionDebit(state,debit),sourceId,targetId,name,applicationId);
}

/** Summon special benefit: grant two minion actions once per owner turn.
 * The same independent cap and renewal window drive its lifetime. */
export function summonSustainReady(target:Combatant,sourceId:string):boolean{
 const clock=target.summonSustain;
 return target.isSummoned===true&&!target.defeated&&target.masterCombatantId===sourceId&&!target.commandedThisTurn&&
  !!clock&&clock.remainingEnds===1&&renewCombatSustainClock(clock,sourceId)!==null;
}
export function renewSummonSustain(target:Combatant,sourceId:string):Combatant|null{
 if(!summonSustainReady(target,sourceId))return null;
 const clock=renewCombatSustainClock(target.summonSustain!,sourceId)!;
 return {...target,summonSustain:clock,sustainedThisTurn:true,commandedThisTurn:true,actionsRemaining:2,reactionAvailable:false};
}
export function planSustainSummon(state:readonly Combatant[],sourceId:string,turnOwnerId:string,targetId:string):Combatant[]|null{
 const target=state.find(c=>c.id===targetId),debit=planSustainDebit(state,sourceId,turnOwnerId);
 if(!target||!debit||!summonSustainReady(target,sourceId))return null;
 return applyCombatActionDebit(state,debit).map(c=>c.id===targetId?renewSummonSustain(c,sourceId)??c:c);
}
export function advanceSummonSustain(target:Combatant,ownerId:string,phase:'start'|'end'='end'):Combatant{
 if(!target.isSummoned||target.defeated||target.masterCombatantId!==ownerId)return target;
 const clock=target.summonSustain;
 const remaining=clock&&clock.ownerId===ownerId?advanceTurnSustainClock(clock,{kind:'turn',actorId:ownerId,boundary:phase}):null;
 return remaining?{...target,summonSustain:remaining,sustainedThisTurn:remaining.remainingEnds===2}:
  {...target,summonSustain:undefined,sustainedThisTurn:false,currentHp:0,defeated:true,actionsRemaining:0,quickenedAction:false,reactionAvailable:false};
}
