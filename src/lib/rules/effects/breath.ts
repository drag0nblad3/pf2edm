import {checkedDie,resolveCheck,type DieRoller, type CheckInput} from '../resolution/checks';

/** Player Core, Aquatic Combat: Drowning and Suffocating. Breath is its
 * own source-scoped lifecycle, not ordinary Dying or automatic HP loss.
 * See https://pf2orc.d20pfsrd.com/rules/home/player-rules/playing-the-game/#Drowning_and_Suffocating
 *
 * The native encounter owner establishes the need to breathe, submersion,
 * breathing grants, actual action/critical/speech events, and save modifiers.
 * This pure kernel returns explicit effects for that owner to commit. */
export interface BreathState {
 readonly actorId:string;
 readonly sourceId:string;
 readonly remaining:number;
 readonly checks:number;
 readonly lastTurn:number;
 readonly airLossEvents:readonly string[];
 /** Source grants are usable once per uninterrupted breath. */
 readonly capacitySources?:readonly string[];
 readonly dead:boolean;
}
export type BreathEffect=
 | {kind:'suffocation-unconscious';sourceId:string}
 | {kind:'suffocation-damage';amount:number}
 | {kind:'suffocation-death'}
 | {kind:'remove-suffocation-unconscious';sourceId:string;remainUnconsciousAtZeroHp:true};
const integer=(n:number)=>Number.isSafeInteger(n);
function valid(s:BreathState){
 return !!s.actorId&&!!s.sourceId&&integer(s.remaining)&&s.remaining>=0&&integer(s.checks)&&s.checks>=0&&
  integer(s.lastTurn)&&s.lastTurn>=0&&(!s.checks||s.remaining===0)&&(!s.dead||s.remaining===0)&&
  new Set(s.airLossEvents).size===s.airLossEvents.length&&s.airLossEvents.every(Boolean)&&
  (!s.capacitySources||new Set(s.capacitySources).size===s.capacitySources.length&&s.capacitySources.every(Boolean));
}
export function startHoldingBreath(actorId:string,sourceId:string,constitutionModifier:number,lastCompletedTurn:number,mustHoldBreath:boolean,capacity?:number){
 if(!actorId||!sourceId||!integer(constitutionModifier)||!integer(lastCompletedTurn)||lastCompletedTurn<0||!mustHoldBreath)return;
 const base=Math.max(0,5+constitutionModifier);
 if(capacity!==undefined&&(!integer(capacity)||capacity<base||capacity>3000))return;
 const remaining=capacity??base;
 const state:BreathState={actorId,sourceId,remaining,checks:0,lastTurn:lastCompletedTurn,airLossEvents:[],dead:false};
 const effects:BreathEffect[]=remaining===0?[{kind:'suffocation-unconscious',sourceId}]:[];
 return {state,effects};
}
/** Extend one live breath once per source. Switching an effect off and on
 * cannot refill air or recover a suffocating creature. */
export function extendBreathCapacity(s:BreathState,actorId:string,sourceId:string,capacity:number):BreathState{
 if(!valid(s)||s.dead||s.remaining===0||s.actorId!==actorId||!sourceId||
    !integer(capacity)||capacity<0||capacity>3000||s.capacitySources?.includes(sourceId))return s;
 return {...s,remaining:Math.max(s.remaining,capacity),capacitySources:[...(s.capacitySources??[]),sourceId]};
}
function loseAir(s:BreathState,amount:number){
 const remaining=Math.max(0,s.remaining-amount);
 const effects:BreathEffect[]=s.remaining>0&&remaining===0?[{kind:'suffocation-unconscious',sourceId:s.sourceId}]:[];
 return {state:{...s,remaining},effects};
}
/** A real critical hit, critically failed damaging save or speech event
 * immediately spends air. Distinct event IDs prevent duplicate expenditure. */
export function settleBreathLoss(s:BreathState,actorId:string,eventId:string,event:'critical-hit'|'critical-damaging-save'|'speech'){
 if(!valid(s)||s.dead||actorId!==s.actorId||!eventId||s.airLossEvents.includes(eventId)||!['critical-hit','critical-damaging-save','speech'].includes(event))return;
 const next=loseAir(s,event==='speech'?s.remaining:1);
 return {...next,state:{...next.state,airLossEvents:[...s.airLossEvents,eventId]}};
}
export interface BreathTurnFacts {
 readonly actorId:string;
 /** This creature's sequential turn index, not the hazard's round. */
 readonly turn:number;
 readonly attackedOrCast:boolean;
 readonly mustHoldBreath:true;
 /** Native Fortitude save base and scoped modifier candidates. */
 readonly fortitude:Omit<CheckInput,'dc'>;
}
/** An actor who enters suffocation during this end-turn boundary receives
 * its first save at the next end-turn boundary. If it was already
 * suffocating before the boundary, it saves now. No free rerolls. */
export function endBreathTurn(s:BreathState,facts:BreathTurnFacts,roll:DieRoller){
 if(!valid(s)||s.dead||facts.actorId!==s.actorId||facts.mustHoldBreath!==true||
    facts.turn!==s.lastTurn+1||typeof facts.attackedOrCast!=='boolean')return;
 if(s.remaining>0){
  const next=loseAir(s,facts.attackedOrCast?2:1);
  return {...next,state:{...next.state,lastTurn:facts.turn},check:undefined};
 }
 const dc=20+5*s.checks;
 if(!integer(dc)||!integer(s.checks+1))return;
 const check=resolveCheck({...facts.fortitude,dc},roll);
 const effects:BreathEffect[]=[];
 if(check.degree==='criticalFailure')effects.push({kind:'suffocation-death'});
 else if(check.degree==='failure'){
  let amount=0;
  for(let i=0;i<=s.checks;i++)amount+=checkedDie(roll,10);
  effects.push({kind:'suffocation-damage',amount});
 }
 return {state:{...s,lastTurn:facts.turn,checks:s.checks+1,dead:check.degree==='criticalFailure'},effects,check};
}
/** Recover only this source's unconscious effect. Other unconscious or
 * zero-HP causes stay in the vitality owner's state; death is irreversible. */
export function restoreBreathing(s:BreathState,actorId:string,airAccessRestored:boolean){
 if(!valid(s)||s.dead||actorId!==s.actorId||!airAccessRestored)return;
 const effects:BreathEffect[]=s.remaining===0?[{kind:'remove-suffocation-unconscious',sourceId:s.sourceId,remainUnconsciousAtZeroHp:true}]:[];
 return {state:undefined,effects};
}
