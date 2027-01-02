import type {Combatant,ConditionInstance,ConditionName} from '../../../types/pf2e';
import {isRecord} from '../core/predicates';
import {CANNOT_DROP_WEAPON} from './compiledEffects';

/** What Command can order. Each order is a condition waiting for the target's
 * next turn: value 1 takes that turn's first action, value 3 all of them. */
const orders={
 approach:{name:'Compelled Approach',label:'Approach you'},
 flee:{name:'Compelled Flight',label:'Run away'},
 release:{name:'Compelled Release',label:'Release what it is holding'},
 prone:{name:'Compelled Prone',label:'Drop prone'},
 wait:{name:'Compelled Wait',label:'Stand in place'},
} as const satisfies Record<string,{name:ConditionName;label:string}>;
type Order=keyof typeof orders;
const isOrder=(key:string):key is Order=>Object.hasOwn(orders,key);
export const COMMAND_CHOICES=Object.entries(orders).map(([key,o])=>({key,sourceLabel:o.label}));
const names:ReadonlySet<string>=new Set(Object.values(orders).map(o=>o.name));
export const isCommandedCondition=(name:string)=>names.has(name);
export const commandedConditionId=(name:string)=>'native:'+name.toLowerCase().replace(' ','-');
/** Orders whose turn has not come yet, which still carry their value. */
export const awaitsCommand=(actor:Pick<Combatant,'conditions'>)=>actor.conditions.some(c=>names.has(c.name)&&c.value!==undefined);

/** Puts the caster's order into a program written for "stand in place". */
export function lowerCommandOrder(steps:unknown,key:string|undefined):unknown[]|undefined{
 if(!Array.isArray(steps)||key!==undefined&&!isOrder(key))return;
 const name=orders[(key??'wait') as Order].name;
 const lower=(value:unknown):unknown=>Array.isArray(value)?value.map(lower):!isRecord(value)?value:
  value.name==='Compelled Wait'?{...value,name,conditionId:commandedConditionId(name)}:Object.fromEntries(Object.entries(value).map(([k,v])=>[k,lower(v)]));
 return steps.map(lower);
}

/** The turn a commanded creature starts, given the actions it regained. An
 * order to move stays with it until it has moved, or until the turn ends. */
export function startCommandedTurn(actor:Combatant,regular:number,quickened:boolean):{conditions:ConditionInstance[];actionsRemaining:number;quickenedAction:boolean}{
 let lost=0;
 const conditions=actor.conditions.flatMap((c):ConditionInstance[]=>{
  if(!names.has(c.name))return [c];
  if(!c.sourceId||!c.applicationId)return [];
  const all=(c.value??1)>=3,own={sourceId:c.sourceId,applicationId:c.applicationId};
  if(c.name==='Compelled Flight'||c.name==='Compelled Approach'){
   const name=c.name==='Compelled Flight'?'Fleeing' as const:c.name;
   return [{name,...own,...(all?{durationRounds:1,expiresOnId:actor.id,expiresAt:'end' as const}:{firstActionWindow:{phase:'active' as const,condition:name}})}];
  }
  lost=Math.max(lost,all?3:1);
  if(c.name==='Compelled Prone')return actor.conditions.some(k=>k.name==='Prone')?[]:[{name:'Prone',...own}];
  if(c.name==='Compelled Release'){
   const locked=actor.compiledEffects?.modifiers.some(m=>m.recipientId===actor.id&&m.member.selectors.includes(CANNOT_DROP_WEAPON));
   return !locked&&actor.weapons.some(w=>!w.traits.some(t=>t.trim().toLowerCase()==='unarmed'))?[{name:'Disarmed',value:2,...own}]:[];
  }
  return [];
 });
 return {conditions,actionsRemaining:lost>=3?0:Math.max(0,regular-lost),quickenedAction:lost<3&&quickened};
}
