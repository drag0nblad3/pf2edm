import type {Combatant,CombatEncounterData,ConsumableItem,GridTile} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {nearestLegalAnchor} from '../combat/gridGeometry';

/** Time Shield Potion: for 2d4 rounds its drinker does not exist. Whoever is out of time counts as out of the
 * fight for every target, area and turn, and what affected them waits, unspent, until they return. */
const SOURCE='equipment:1YROvQsCdq8WFWRj';
export const timeShieldDose=(item:Pick<ConsumableItem,'equipmentSourceId'|'name'>|undefined):boolean=>{
 const s=item?.equipmentSourceId===SOURCE?lookupEquipment(SOURCE):undefined;
 return !!s&&s.n===item!.name&&s.d.includes('you are frozen in time for')&&s.d.includes('The durations of any effects targeting you when you drink the potion are suspended until it wears off.');
};
export function leaveTime(state:readonly Combatant[],id:string,dice:readonly number[]):Combatant[]{
 if(dice.length!==2||!dice.every(n=>Number.isSafeInteger(n)&&n>=1&&n<=4))throw Error('Invalid Time Shield dice');
 return state.map(c=>c.id!==id?c:{...c,defeated:true,actionsRemaining:0,reactionAvailable:false,conditions:[],compiledEffects:undefined,
  outOfTime:{turns:dice[0]+dice[1],conditions:c.conditions,...(c.compiledEffects?{compiledEffects:c.compiledEffects}:{})}});
}
/** Back in the same space, or the nearest free one. */
export function returnToTime(state:readonly Combatant[],id:string,board?:{encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>;tileMap:Map<string,GridTile>}):Combatant[]{
 return state.map(c=>{
  if(c.id!==id||!c.outOfTime)return c;
  const {outOfTime,...rest}=c,back:Combatant={...rest,defeated:false,conditions:[...outOfTime.conditions],...(outOfTime.compiledEffects?{compiledEffects:outOfTime.compiledEffects}:{})};
  const spot=board&&nearestLegalAnchor(back,board.encounter,board.tileMap,state.filter(o=>o.id!==id&&!o.defeated));
  return spot?{...back,x:spot.x,y:spot.y}:back;
 });
}
export const returnEveryone=(state:readonly Combatant[]):Combatant[]=>state.reduce<Combatant[]>((s,c)=>c.outOfTime?returnToTime(s,c.id):s,[...state]);
/** Passing the turn of someone out of time spends one of their rounds; the last one brings them back to take it. */
export function passOutOfTime(state:readonly Combatant[],turnIndex:number,board?:{encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>;tileMap:Map<string,GridTile>}):Combatant[]{
 let next=[...state];
 for(let step=1;step<state.length;step++){
  const c=next[(turnIndex+step)%state.length];
  if(c.masterCombatantId)continue;
  if(!c.defeated)break;
  if(!c.outOfTime)continue;
  if(c.outOfTime.turns<=1){next=returnToTime(next,c.id,board);break;}
  next=next.map(o=>o.id===c.id?{...o,outOfTime:{...c.outOfTime!,turns:c.outOfTime!.turns-1}}:o);
 }
 return next;
}
