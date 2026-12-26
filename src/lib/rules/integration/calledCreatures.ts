import type {Combatant,CombatEncounterData,CreatureCall,GridTile} from '../../../types/pf2e';
import {cannotAct} from '../combat/conditionState';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {createReinforcement,planReinforcement} from './linkedCombatants';

const CALL_COST=3;
const broken=(object:Combatant)=>object.currentHp<=object.maxHp/2;
/** Drawn from a broken object: slowed 1 for good. */
const slow=(state:readonly Combatant[],id:string,objectId:string)=>
 settleCombatConditionGrants(state,id,[{name:'Slowed',value:1}],{sourceId:objectId,applicationId:'broken:'+objectId});

/** The call this enemy makes instead of acting, if one is due and it can still pay for it. */
export function dueCall(state:readonly Combatant[],encounter:CombatEncounterData,callerId:string|undefined):CreatureCall|undefined{
 const caller=state.find(c=>c.id===callerId);
 if(!caller||caller.side!=='enemy'||caller.defeated||caller.actionsRemaining<CALL_COST||cannotAct(caller))return;
 return encounter.calls?.find(call=>{
  if(call.callerId!==caller.sourceEnemyId)return false;
  const called=state.filter(c=>c.linkedCombatant?.reinforces?.objectiveId===call.id),next=call.creatures[called.length];
  if(!next||next.boundTo&&!state.some(c=>c.sourceEnemyId===next.boundTo&&!c.defeated))return false;
  return !called.length||called.every(c=>c.defeated)||caller.currentHp<call.callerHpBelow;
 });
}
/** Spend the three actions and place the creature, which acts from its next turn. */
export function callCreature(state:readonly Combatant[],encounter:CombatEncounterData,round:number,tiles:Map<string,GridTile>,callerId:string):{state:Combatant[];arrival:Combatant;label:string}|undefined{
 const call=dueCall(state,encounter,callerId),link=call&&planReinforcement(state,encounter,call,round,tiles);
 if(!call||!link)return;
 let next=createReinforcement(state,link,encounter,tiles).map(c=>c.id===callerId?{...c,actionsRemaining:c.actionsRemaining-CALL_COST}:c);
 const id=next[next.length-1].id,object=next.find(c=>c.sourceEnemyId===next[next.length-1].boundTo);
 if(object&&broken(object))next=slow(next,id,object.id);
 return {state:next,arrival:next.find(c=>c.id===id)!,label:call.label};
}
/** Damage to an object reaches the creature that was drawn from it. */
export function settleBoundCreatures(before:readonly Combatant[],after:Combatant[],objectId:string):Combatant[]{
 const was=before.find(c=>c.id===objectId),now=after.find(c=>c.id===objectId);
 if(!was||!now?.sourceEnemyId||was.defeated||now.currentHp>=was.currentHp)return after;
 const bound=after.filter(c=>c.boundTo===now.sourceEnemyId&&!c.defeated);
 if(!bound.length)return after;
 if(now.defeated)return after.map(c=>bound.includes(c)?{...c,currentHp:0,defeated:true,actionsRemaining:0,reactionAvailable:false}:c);
 return broken(now)&&!broken(was)?bound.reduce((state,c)=>slow(state,c.id,now.id),after):after;
}
