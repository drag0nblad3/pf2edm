import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,RuleSource,StateChange} from '../core/contracts';
import {applyMidTurnStun} from '../resolution/resources';
import type {ConditionEffect} from '../effects/conditions';
import {liveQuickenedActions,tickConditionDurations} from '../combat/conditionState';
import {advanceSummonSustain} from './combatSustain';
import {expireHymnTurnGrants} from './bardHymn';
import type {SizeGeometry} from '../combat/sizeEffects';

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

/** Initiative still crosses defeated caster slots. Advance their source-owned
 * start/end duration clocks without granting actions, rolling recovery or
 * healing an inactive participant. Companion clocks follow the primary slot. */
export function advanceInactiveTurnDurations(state:Combatant[],ownerId:string,sizeGeometry?:SizeGeometry):Combatant[]{
 const owner=state.find(c=>c.id===ownerId);
 if(!owner||!owner.defeated||owner.masterCombatantId)return state;
 const ids=[ownerId,...state.filter(c=>c.masterCombatantId===ownerId).map(c=>c.id)];
 let next=tickConditionDurations(state,ids,'start',sizeGeometry).combatants.map(c=>advanceSummonSustain(c,ownerId,'start'));
 next=expireHymnTurnGrants(next,ids);
 return tickConditionDurations(next,ids,'end',sizeGeometry).combatants.map(c=>advanceSummonSustain(c,ownerId,'end'));
}
