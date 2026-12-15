import {isRecord} from '../rules/core/predicates';

/** A caster-declared push direction for programs whose forced movement is
 * "in a direction of your choice" (Acid Grip). The choice is declared with the
 * cast, like any other program choice; the save degree still decides the
 * distance. "away" is the ordinary radial push from the caster. */
export const FORCED_DIRECTION_CHOICES:readonly {key:string;sourceLabel:string;vector?:readonly [number,number];none?:true}[]=[
 {key:'push-away',sourceLabel:'Push away from you'},
 {key:'push-n',sourceLabel:'Push north',vector:[0,-1]},
 {key:'push-ne',sourceLabel:'Push northeast',vector:[1,-1]},
 {key:'push-e',sourceLabel:'Push east',vector:[1,0]},
 {key:'push-se',sourceLabel:'Push southeast',vector:[1,1]},
 {key:'push-s',sourceLabel:'Push south',vector:[0,1]},
 {key:'push-sw',sourceLabel:'Push southwest',vector:[-1,1]},
 {key:'push-w',sourceLabel:'Push west',vector:[-1,0]},
 {key:'push-nw',sourceLabel:'Push northwest',vector:[-1,-1]},
 {key:'no-push',sourceLabel:'Do not move it',none:true},
];
export const DEFAULT_FORCED_DIRECTION='push-away';

/** Replace every unlowered `direction: 'chosen'` leaf with the declared
 * direction, or drop it for "no push". Returns undefined for an unknown key
 * so an unlowered choice can never reach the runtime. */
export function lowerChosenDirection(steps:unknown,key:string|undefined):unknown[]|undefined{
 const choice=FORCED_DIRECTION_CHOICES.find(c=>c.key===key);
 if(!choice||!Array.isArray(steps))return;
 const lower=(list:unknown[]):unknown[]=>list.flatMap(step=>{
  if(!isRecord(step))return [step];
  if(step.primitive==='movement.forced'&&isRecord(step.input)&&step.input.direction==='chosen'){
   if(choice.none)return [];
   return [{...step,input:{recipient:step.input.recipient,direction:'away',feet:step.input.feet,...(choice.vector?{vector:[...choice.vector]}:{})}}];
  }
  if(step.primitive==='composition.branch'&&isRecord(step.input)){
   const input=step.input;
   return [{...step,input:{...input,...(Array.isArray(input.then)?{then:lower(input.then)}:{}),...(isRecord(input.branches)?{branches:Object.fromEntries(Object.entries(input.branches).map(([d,b])=>[d,Array.isArray(b)?lower(b):b]))}:{})}}];
  }
  return [step];
 });
 return lower(steps);
}
