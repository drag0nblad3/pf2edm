import type {ConditionInstance,ConditionName,Combatant} from '../../../types/pf2e';
import type {ActionRequest,RuleSource,StateChange,RuleEvent} from '../core/contracts';
/** Source-owned condition beginning at the recipient's next turn, ending
 * after its first paid action or at that turn's end if no action is used. */
export function deferredFirstActionCondition(condition:ConditionName):ConditionInstance{
 return {name:'Deferred Condition',firstActionWindow:{phase:'pending',condition}};
}
export function advanceFirstActionCondition(c:ConditionInstance,phase:'start'|'end'):ConditionInstance|undefined{
 const window=c.firstActionWindow;
 if(!window)return c;
 if(phase==='start'&&window.phase==='pending'&&c.name==='Deferred Condition')
  return {...c,name:window.condition,firstActionWindow:{...window,phase:'active'}};
 if(phase==='end'&&window.phase==='active')return;
 return c;
}
/** Action owner supplies a settled root event and actual cost. Free actions,
 * reactions, previews, rejected attempts and child events cannot consume it. */
export function settleFirstActionConditions(state:readonly Combatant[],event:RuleEvent,cost:0|1|2|3|'reaction'){
 if(!['action.completed','action.disrupted'].includes(event.type)||event.instance?.mode==='subordinate'||event.instance?.mode==='reaction'||
   typeof cost!=='number'||cost<1)return [...state];
 return state.map(a=>a.id!==event.actorId||!a.conditions.some(c=>c.firstActionWindow?.phase==='active')?a:
  {...a,conditions:a.conditions.filter(c=>c.firstActionWindow?.phase!=='active')});
}

export const FIRST_ACTION_EXPIRY='condition.first-action-expiry';
export function planFirstActionExpiry(initial:readonly Combatant[],state:readonly Combatant[],request:ActionRequest,source:RuleSource,cost:number):StateChange[]{
 if(!Number.isSafeInteger(cost)||cost<1)return [];
 const before=initial.find(a=>a.id===request.actorId),after=state.find(a=>a.id===request.actorId);
 if(!before||!after)return [];
 const keys=before.conditions.filter(c=>c.firstActionWindow?.phase==='active'&&c.sourceId&&c.applicationId)
  .map(c=>JSON.stringify([c.sourceId,c.applicationId,c.name]));
 if(!keys.length||!after.conditions.some(c=>c.firstActionWindow?.phase==='active'&&keys.includes(JSON.stringify([c.sourceId,c.applicationId,c.name]))))return [];
 return [{id:request.id+':first-action-expiry',type:FIRST_ACTION_EXPIRY,entityId:after.id,source,data:{keys}}];
}
export function applyFirstActionExpiry(state:readonly Combatant[],change:StateChange):Combatant[]{
 const keys=change.data.keys;
 if(change.type!==FIRST_ACTION_EXPIRY||!Array.isArray(keys)||keys.some(k=>typeof k!=='string')||!state.some(a=>a.id===change.entityId))throw Error('Invalid first-action expiry');
 return state.map(a=>a.id===change.entityId?{...a,conditions:a.conditions.filter(c=>c.firstActionWindow?.phase!=='active'||!keys.includes(JSON.stringify([c.sourceId,c.applicationId,c.name])))}:a);
}
