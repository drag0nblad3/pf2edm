import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {EffectCheckModifier} from '../effects/conditions';
import type {NumericModifier} from '../resolution/modifiers';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {cannotAct} from '../combat/conditionState';
import {curseboundProblem,curseboundValue,raiseCursebound} from '../../oracleClass';
import {combatActionRestrictions} from './combatConditionProjection';
import {dieRollerFromRandom} from '../resolution/checks';

/** Meddling Futures (PC2 oracle L2, free, cursebound). Roll 1d4 for the
 * spirit drawn to you; your next action gains its benefit:
 * 1 Warrior (Strike): +1 status to the attack roll, +2 status damage (+6 at cursebound 3).
 * 2 Adept (Perception or skill check): +1 status (+2 at cursebound 3).
 * 3 Sage (Cast a Spell): status bonus to spell damage equal to the rank (rank + 3).
 * 4 Wanderer (Stride, Fly, Climb, Burrow): +10-foot status bonus to Speed (+20).
 * The guidance is a marker that ends after the next paid action, or at the
 * end of the turn. Its cursebound raise comes first, so "at least cursebound 3"
 * reads the raised value. Not automated yet: the DC 6 flat check for a
 * different action, and Sage's healing bonus. */
export const MEDDLING_FUTURES='feats:y8l4omYxEWH7vihP';
export const MEDDLING_FUTURES_ACTION='feat:meddling-futures';
export const MEDDLING_FUTURES_CHANGE='oracle.meddling-futures';
export const MEDDLING_SPIRIT='Meddling Futures' as const;
const source={id:MEDDLING_FUTURES,kind:'feat' as const,name:'Meddling Futures'};
const traits=['cursebound','divine','oracle'];
export const SPIRITS=['Warrior','Adept','Sage','Wanderer'] as const;
export const meddlingFuturesDefinition:ActionDefinition={
 id:MEDDLING_FUTURES_ACTION,source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[],
 target:{kind:'self',min:0,max:0},effects:[{id:MEDDLING_FUTURES_ACTION+':spirit',type:MEDDLING_FUTURES_CHANGE,data:{}}]
};
export function meddlingFuturesRequest(id:string,actorId:string):ActionRequest{
 return {id,actorId,actionId:MEDDLING_FUTURES_ACTION,targetIds:[]};
}
export function meddlingFuturesIssue(a:Combatant|undefined,turnOwnerId?:string):string|undefined{
 if(!a||a.id!==turnOwnerId||a.masterCombatantId||cannotAct(a)||!acquiredClassFeat(a,'oracle','meddling futures',2))return 'Meddling Futures needs the feat on your turn';
 if(a.conditions.some(c=>c.name===MEDDLING_SPIRIT))return 'A spirit already guides your next action';
 return curseboundProblem(a)??(combatActionRestrictions(a,{id:MEDDLING_FUTURES_ACTION,traits}).length?"You can't use Meddling Futures now":undefined);
}
/** Static check benefits on the marker; the rest are read live. */
function spiritCheckModifiers(spirit:number,boosted:boolean):EffectCheckModifier[]{
 if(spirit===1)return [{kind:'check',selector:'attack',type:'status',value:1}];
 if(spirit===2)return (['perception','skill'] as const).map(selector=>({kind:'check',selector,type:'status',value:boosted?2:1}));
 return [];
}
export function createMeddlingFuturesHandler(turnOwnerId?:string):EffectHandler<Combatant[]>{
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>i.action.definition.id!==MEDDLING_FUTURES_ACTION?'Unbound Meddling Futures':meddlingFuturesIssue(state.find(c=>c.id===i.action.context.actorId),turnOwnerId);
 return {type:MEDDLING_FUTURES_CHANGE,
  validate(state,i){const m=issue(state,i);return m?[{code:'meddling-futures-unavailable',ruleId:MEDDLING_FUTURES_ACTION,message:m}]:[];},
  begin(state,i,random){
   const m=issue(state,i);if(m)throw Error(m);
   const spirit=dieRollerFromRandom(random)(4);
   return {status:'continue',changes:[{id:i.occurrenceId,type:MEDDLING_FUTURES_CHANGE,entityId:i.action.context.actorId,source,data:{spirit}}],
    events:[{id:i.occurrenceId+':spirit',type:'check.after',transactionId:i.action.context.instance!.rootId,actorId:i.action.context.actorId,actionId:MEDDLING_FUTURES_ACTION,targetIds:[],data:{kind:'spirit',natural:spirit,spirit:SPIRITS[spirit-1]}}],trace:[]};
  }};
}
export function applyMeddlingFutures(state:readonly Combatant[],change:StateChange,turnOwnerId?:string):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),spirit=change.data.spirit;
 if(!a||change.source.id!==MEDDLING_FUTURES||typeof spirit!=='number'||![1,2,3,4].includes(spirit)||meddlingFuturesIssue(a,turnOwnerId))throw Error('Invalid Meddling Futures');
 const raised=raiseCursebound(a);
 const marker:ConditionInstance={name:MEDDLING_SPIRIT,value:spirit,sourceId:a.id,applicationId:change.id,firstActionWindow:{phase:'active',condition:MEDDLING_SPIRIT},checkModifiers:spiritCheckModifiers(spirit,curseboundValue(raised)>=3)};
 return state.map(c=>c.id===a.id?{...raised,conditions:[...raised.conditions,marker]}:c);
}
const spiritOf=(a:Pick<Combatant,'conditions'>)=>a.conditions.find(c=>c.name===MEDDLING_SPIRIT&&c.sourceId!==undefined)?.value;
const boosted=(a:Pick<Combatant,'conditions'|'level'>)=>curseboundValue(a)>=3;
/** Warrior: +2 (or +6) status damage on the guided Strike. */
export function meddlingStrikeDamage(a:Pick<Combatant,'conditions'|'level'>):NumericModifier[]{
 return spiritOf(a)===1?[{source:MEDDLING_FUTURES+':warrior',type:'status',value:boosted(a)?6:2}]:[];
}
/** Sage: status bonus to the guided spell's damage equal to its rank (+3). */
export function meddlingSpellDamage(a:Pick<Combatant,'conditions'|'level'>,rank:number):number{
 return spiritOf(a)===3?rank+(boosted(a)?3:0):0;
}
/** Wanderer: +10 (or +20) foot status bonus to Speed for the guided move. */
export function meddlingSpeed(a:Pick<Combatant,'conditions'|'level'>):number{
 return spiritOf(a)===4?(boosted(a)?20:10):0;
}
