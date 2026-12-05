import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,RuleSource,StateChange} from '../core/contracts';
import {applyMidTurnStun} from '../resolution/resources';
import type {ConditionEffect} from '../effects/conditions';
import {liveQuickenedActions} from '../combat/conditionState';

const valuedStun=(actor:Combatant)=>Math.max(0,...actor.conditions.filter(c=>c.name==='Stunned').map(c=>c.value??0));
/** Apply the Player Core Spring 2026 action-loss errata only after the root
 * activity completes. An interrupt may not charge again or end its parent early. */
export function settleMidTurnStun(actor:Combatant):Combatant{
 if(actor.defeated||!valuedStun(actor)||actor.conditions.some(c=>c.name==='Stunned'&&c.value===undefined))return actor;
 const effects:ConditionEffect[]=actor.conditions.flatMap((c,i)=>c.name==='Stunned'?[{
   id:String(i),name:'stunned',sourceId:c.sourceId??'unattributed',value:c.value,duration:{kind:'until-removed' as const}
 }]:[]);
 const result=applyMidTurnStun({regular:actor.actionsRemaining,quickened:actor.quickenedAction?1:0,
   quickenedActions:liveQuickenedActions(actor.conditions),reactionAvailable:actor.reactionAvailable},effects);
 const remaining=new Map(result.effects.map(c=>[c.id,c.value]));
 return {...actor,actionsRemaining:result.pool.regular,quickenedAction:result.pool.quickened===1,
   conditions:actor.conditions.flatMap((c,i)=>c.name!=='Stunned'?[c]:remaining.has(String(i))?[{...c,value:remaining.get(String(i))}]:[])};
}
export function planMidTurnStunSettlement(initial:readonly Combatant[],state:readonly Combatant[],turnOwnerId:string|undefined,
 request:ActionRequest,source:RuleSource):StateChange[]{
 const before=initial.find(a=>a.id===turnOwnerId),after=state.find(a=>a.id===turnOwnerId);
 if(!before||!after||after.defeated||valuedStun(after)<=valuedStun(before)||after.conditions.some(c=>c.name==='Stunned'&&c.value===undefined))return [];
 if(after.actionsRemaining<=0&&!after.quickenedAction)return [];
 return [{id:request.id+':midturn-stun',type:'combat.midturn-stun',entityId:after.id,source,data:{}}];
}
export function applyMidTurnStunSettlement(state:readonly Combatant[],change:StateChange):Combatant[]{
 if(change.type!=='combat.midturn-stun'||!state.some(c=>c.id===change.entityId))throw Error('Invalid mid-turn Stunned settlement');
 return state.map(c=>c.id===change.entityId?settleMidTurnStun(c):c);
}
