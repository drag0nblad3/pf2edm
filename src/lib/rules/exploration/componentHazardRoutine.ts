import {checkedDie,type DieRoller} from '../resolution/checks';
import {spendAction,componentActionBudget,increaseBoundedMeter} from '../resolution/resources';
import {isNextOwnedRound} from '../combat/initiativeOrder';

/** A reviewed component-driven routine: each active component supplies one
 * action and contributes a fixed amount to a bounded environmental meter.
 * Initiative/actor turns and any effects on creatures belong to the owner. */
export interface ComponentRoutineDefinition {
 readonly placementId:string;
 readonly sourceId:string;
 readonly componentIds:readonly string[];
 readonly meter:{initial:number;maximum:number;perAction:number};
 readonly initiativeModifier:number;
}
export interface ComponentRoutineState {
 readonly placementId:string;
 readonly sourceId:string;
 readonly transactionId:string;
 readonly initiative:number;
 readonly lastRound:number;
 readonly meter:number;
 readonly inactiveComponents:readonly string[];
}
const validInt=(n:number)=>Number.isSafeInteger(n);
function validDefinition(d:ComponentRoutineDefinition){
 return !!d.placementId&&!!d.sourceId&&d.componentIds.length>0&&d.componentIds.length<=16&&
  d.componentIds.every(Boolean)&&new Set(d.componentIds).size===d.componentIds.length&&
  [d.meter.initial,d.meter.maximum,d.meter.perAction,d.initiativeModifier].every(validInt)&&
  d.meter.initial>=0&&d.meter.initial<d.meter.maximum&&d.meter.perAction>0;
}
export function validComponentRoutine(d:ComponentRoutineDefinition,s:ComponentRoutineState){
 return validDefinition(d)&&s.placementId===d.placementId&&s.sourceId===d.sourceId&&!!s.transactionId&&
  validInt(s.initiative)&&s.initiative>=d.initiativeModifier+1&&s.initiative<=d.initiativeModifier+20&&
  validInt(s.lastRound)&&s.lastRound>=0&&validInt(s.meter)&&s.meter>=d.meter.initial&&s.meter<=d.meter.maximum&&
  (s.meter===d.meter.maximum||(s.meter-d.meter.initial)%d.meter.perAction===0)&&
  new Set(s.inactiveComponents).size===s.inactiveComponents.length&&s.inactiveComponents.every(id=>d.componentIds.includes(id));
}
/** Call only after the actual trigger response is settled; do not consume
 * initiative dice on an unconfirmed entry or already active hazard. */
export function startComponentRoutine(d:ComponentRoutineDefinition,transactionId:string,triggerSettled:boolean,roll:DieRoller):ComponentRoutineState|undefined{
 if(!validDefinition(d)||!transactionId||!triggerSettled)return;
 return {placementId:d.placementId,sourceId:d.sourceId,transactionId,initiative:checkedDie(roll,20)+d.initiativeModifier,
  lastRound:0,meter:d.meter.initial,inactiveComponents:[]};
}
export function deactivateRoutineComponent(d:ComponentRoutineDefinition,s:ComponentRoutineState,id:string){
 if(!validComponentRoutine(d,s)||!d.componentIds.includes(id)||s.inactiveComponents.includes(id))return;
 return {...s,inactiveComponents:[...s.inactiveComponents,id]};
}
export interface RoutineTurnAuthority {
 readonly placementId:string;
 readonly transactionId:string;
 readonly round:number;
 readonly turnOwnerId:string;
}
export function componentRoutineStatus(d:ComponentRoutineDefinition,s:ComponentRoutineState){
 if(!validComponentRoutine(d,s))return;
 const budget=componentActionBudget(d.componentIds.map(id=>({id,actions:1})),s.inactiveComponents);
 if(!budget)return;
 const active=budget.active.map(g=>g.id),full=s.meter===d.meter.maximum;
 return {active,full,halted:!budget.pool.regular||full};
}
/** Only the exact initiative turn can run, once per round. A disabled
 * component contributes no actions; stop immediately at meter capacity.
 * Even a halted routine has no implied victory or creature escape. */
export function advanceComponentRoutine(d:ComponentRoutineDefinition,s:ComponentRoutineState,turn:RoutineTurnAuthority){
 const status=componentRoutineStatus(d,s);
 if(!status||turn.placementId!==d.placementId||turn.transactionId!==s.transactionId||
    !isNextOwnedRound(d.placementId,s.lastRound,turn))return;
 let meter=s.meter;
 const budget=componentActionBudget(d.componentIds.map(id=>({id,actions:1})),s.inactiveComponents);
 if(!budget)return;
 let pool={...budget.pool,regular:status.halted?0:budget.pool.regular};
 const steps:{componentId:string;before:number;after:number}[]=[];
 for(const id of status.active){
  if(meter===d.meter.maximum||!pool.regular)break;
  const spent=spendAction(pool,'hazard:component-routine',1);
  if(!spent.ok)return;
  pool=spent.pool;
  const before=meter;
  const advanced=increaseBoundedMeter({current:meter,maximum:d.meter.maximum},d.meter.perAction);
  if(!advanced)return;
  meter=advanced.pool.current;
  steps.push({componentId:id,before,after:meter});
 }
 return {state:{...s,lastRound:turn.round,meter},steps};
}
