import {isRecord} from '../rules/core/predicates';

/** A caster-declared push direction for programs whose forced movement is
 * "in a direction of your choice" (Acid Grip). The choice is declared with the
 * cast, like any other program choice; the save degree still decides the
 * distance. "away" is the ordinary radial push from the caster. */
const DIRECTIONS:readonly {id:string;label:string;vector?:readonly [number,number]}[]=[
 {id:'away',label:'away from you'},
 {id:'n',label:'north',vector:[0,-1]},
 {id:'ne',label:'northeast',vector:[1,-1]},
 {id:'e',label:'east',vector:[1,0]},
 {id:'se',label:'southeast',vector:[1,1]},
 {id:'s',label:'south',vector:[0,1]},
 {id:'sw',label:'southwest',vector:[-1,1]},
 {id:'w',label:'west',vector:[-1,0]},
 {id:'nw',label:'northwest',vector:[-1,-1]},
];
/** "Up to" distances: the full distance the save allows, or at most 5, 10 or 15 feet. */
const CAPS=[undefined,5,10,15] as const;
export const FORCED_DIRECTION_CHOICES:readonly {key:string;sourceLabel:string;vector?:readonly [number,number];capFt?:number;none?:true}[]=[
 ...DIRECTIONS.flatMap(d=>CAPS.map(cap=>({key:'push-'+d.id+(cap?'-'+cap:''),sourceLabel:'Push '+d.label+(cap?', up to '+cap+' ft':', full distance'),...(d.vector?{vector:d.vector}:{}),...(cap?{capFt:cap}:{})}))),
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
   const upTo=(feet:unknown)=>typeof feet==='number'&&choice.capFt!==undefined?Math.min(feet,choice.capFt):feet;
   const feet=upTo(step.input.feet),waterFeet=upTo(step.input.waterFeet);
   return [{...step,input:{recipient:step.input.recipient,direction:'away',feet,...(choice.vector?{vector:[...choice.vector]}:{}),...(waterFeet===undefined||waterFeet===feet?{}:{waterFeet})}}];
  }
  if(step.primitive==='composition.branch'&&isRecord(step.input)){
   const input=step.input,then=Array.isArray(input.then)?lower(input.then):undefined;
   // A result that only moves its creature has nothing left for "no push".
   if(then&&!then.length)return [];
   return [{...step,input:{...input,...(then?{then}:{}),...(isRecord(input.branches)?{branches:Object.fromEntries(Object.entries(input.branches).map(([d,b])=>[d,Array.isArray(b)?lower(b):b]))}:{})}}];
  }
  return [step];
 });
 return lower(steps);
}
