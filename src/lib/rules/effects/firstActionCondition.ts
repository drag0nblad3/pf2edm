import type {ConditionInstance,ConditionName,Combatant} from '../../../types/pf2e';
import type {RuleEvent} from '../core/contracts';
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
