import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import {isPrototypeConstruct} from './constructCompanion';
import {settleZeroHpDamage,resolveRecovery,healHp,type Vitality} from '../effects/vitality';

/** The companion uses ordinary dying arithmetic, not the ordinary living
 * conditions. Ten minutes is 100 six-second combat rounds. Encounter
 * settlement must preserve these timers before character acquisition is enabled. */
export interface ConstructBreakage {
 sparking:number;
 breakRounds:number[];
}
const initial=():ConstructBreakage=>({sparking:0,breakRounds:[]});
function record(a:Combatant):ConstructBreakage{return a.constructBreakage??initial();}
function asVitality(a:Combatant):Vitality{
 return {hp:a.currentHp,maxHp:a.maxHp,temporaryHp:a.tempHp,dying:record(a).sparking,wounded:0,drained:0,doomed:0,dead:a.defeated};
}
function apply(a:Combatant,v:Vitality,breakRounds:number[]):Combatant{
 const incapacitated=v.hp===0||v.dead;
 return {...a,currentHp:v.hp,defeated:v.dead,constructBreakage:{sparking:v.dead?0:v.dying,breakRounds},
  conditions:a.conditions.filter(c=>!['Dying','Wounded','Unconscious','Doomed','Drained'].includes(c.name)),
  ...(incapacitated?{actionsRemaining:0,quickenedAction:false,reactionAvailable:false}:{})};
}
/** Called with the pre-damage HP and the already mitigated HP result.
 * Damage to an already stable broken construct starts sparking again
 * without counting a new breakdown. */
export function settleConstructZeroHp(a:Combatant,critical:boolean,massive=false):Combatant{
 if(!isPrototypeConstruct(a)||a.defeated)return a;
 const breaks=[...record(a).breakRounds];
 if(a.currentHp>0)breaks.push(100);
 const v=settleZeroHpDamage({...asVitality(a),hp:0},critical,true);
 return apply(a,{...v,dead:massive||breaks.length>2||v.dead},breaks);
}
export function constructSparking(a:Combatant){return isPrototypeConstruct(a)&&!a.defeated&&a.currentHp===0?record(a).sparking:0;}
export function settleConstructRecovery(a:Combatant,degree:DegreeOfSuccess):Combatant{
 if(!constructSparking(a))return a;
 return apply(a,resolveRecovery(asVitality(a),degree),record(a).breakRounds);
}
/** First Aid has its own Crafting check; critical failure increases the
 * sparking stage by one rather than rolling a second recovery check. */
export function stabilizeSparkingVitality(v:Vitality,degree:DegreeOfSuccess):Vitality{
 if(v.dead||v.hp!==0||!v.dying)return v;
 const dying=degree==='criticalSuccess'||degree==='success'?0:degree==='criticalFailure'?v.dying+1:v.dying;
 return {...v,dying,dead:dying>=4};
}
export function settleConstructStabilization(a:Combatant,degree:DegreeOfSuccess):Combatant{
 if(!constructSparking(a))return a;
 return apply(a,stabilizeSparkingVitality(asVitality(a),degree),record(a).breakRounds);
}
export function advanceConstructBreakage(a:Combatant,rounds:number):Combatant{
 if(!isPrototypeConstruct(a)||!a.constructBreakage||!Number.isSafeInteger(rounds)||rounds<0)return a;
 return {...a,constructBreakage:{...a.constructBreakage,breakRounds:a.constructBreakage.breakRounds.map(n=>n-rounds).filter(n=>n>0)}};
}
/** Only an authorized Repair/nonliving restoration caller may use this.
 * A destroyed companion cannot be restored by this transition. */
export function restoreConstructHp(a:Combatant,amount:number):Combatant{
 if(!isPrototypeConstruct(a)||a.defeated||!Number.isSafeInteger(amount)||amount<=0)return a;
 return apply(a,healHp(asVitality(a),amount),record(a).breakRounds);
}
