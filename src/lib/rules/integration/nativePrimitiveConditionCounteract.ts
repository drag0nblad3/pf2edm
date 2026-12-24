import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {dieRollerFromRandom} from '../resolution/checks';
import {selectSpellCounteract,settleSpellCounteract} from './spellEffectCounteract';
import {planConditionCounteract,settleConditionCounteract,type DoseRow} from './conditionCounteractDose';

export const CONDITION_COUNTERACT_CHANGE='primitive.native-condition-counteract';
export interface NativeConditionCounteractReview{ordinaryConditionCounteract?:true}
const json=(x:unknown):Json=>{if(!isJson(x))throw Error('Invalid condition counteract receipt');return x;};
const exact=(x:unknown,keys:string[]):x is Record<string,unknown>=>isRecord(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const valid=(x:unknown):x is {recipient:'recipient';condition:string;suppresses?:true}=>exact(x,['recipient','condition',...(isRecord(x)&&x.suppresses===true?['suppresses']:[])])&&x.recipient==='recipient'&&isNonemptyString(x.condition);
/** Counteract the one effect imposing a chosen condition, through the shared
 * condition counteract plan (same as counteracting elixirs). The caster's
 * statistic and the spell rank come from the binding; no condition with
 * unknown effect rank/DC is ever removed. Nothing to counteract is a no-op. */
export function nativePrimitiveConditionCounteract(lookup:(id:string)=>ActionDefinition|undefined,eligible:(state:readonly Combatant[],originId:string,recipientId:string)=>boolean,rank:number,modifier:(origin:Combatant)=>number|undefined,selectedEffectId?:string):{contract:PrimitiveNativeContract<Combatant[],NativeConditionCounteractReview>;mutate:MutationPort<Combatant[]>}{
 function row(state:readonly Combatant[],originId:string,condition:string):DoseRow{
  const origin=state.find(a=>a.id===originId&&!a.defeated),bonus=origin&&modifier(origin);
  if(typeof bonus!=='number'||!Number.isSafeInteger(bonus)||!Number.isSafeInteger(rank)||rank<1)throw Error('Unbound counteract statistic');
  return {rank,modifier:bonus,conditions:[condition],chosen:true};
 }
 function plan(state:readonly Combatant[],originId:string,targetId:string,condition:string){
  const target=state.find(a=>a.id===targetId);
  if(!target||!eligible(state,originId,targetId))throw Error('Invalid condition counteract scope');
  const r=row(state,originId,condition);
  if(condition==='spell-effect'){const selected=selectSpellCounteract(target,selectedEffectId);if(!selected)throw Error('No eligible spell effect to counteract');return {row:r,target,groups:1,selected};}
  const p=planConditionCounteract(r,target,condition,state);
  if(!p.groups)throw Error(p.issue);
  return {row:r,target,groups:p.groups.length};
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,c=v.action.context,i=c.instance,registered=lookup(action.id);
  if(!i||i.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!c.targetIds.includes(v.targetId)||!valid(v.effect.data))throw Error('Unbound condition counteract invocation');
  return {instance:i,originId:c.actorId,targetId:v.targetId,condition:v.effect.data.condition,...plan(state,c.actorId,v.targetId,v.effect.data.condition)};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type:CONDITION_COUNTERACT_CHANGE,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'condition-counteract-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const {instance,originId,targetId,condition,groups}=invoke(state,v);
   if(!groups)return {status:'continue',changes:[],events:[],trace:[]};
   const roll=dieRollerFromRandom(random),dice=Array.from({length:groups},()=>roll(20));
   return {status:'continue',trace:[],events:[{id:v.occurrenceId+':counteract',type:'check.degree' as const,transactionId:instance.rootId,actorId:originId,actionId:instance.actionId,instance,targetIds:[targetId],data:{kind:'counteract',condition,naturals:dice}}],
    changes:[{id:JSON.stringify([instance.rootId,v.effect.id,targetId])+':counteract',type:CONDITION_COUNTERACT_CHANGE,entityId:targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,dice}}]};
  }
 },bind(op,review,authority){return authority?.ordinaryConditionCounteract===true&&review.action.source.kind==='spell'&&op.scope==='target'&&valid(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Missing reviewed condition counteract authority'};}},
 mutate(state,change){
  const d=change.data;
  if(change.type!==CONDITION_COUNTERACT_CHANGE||!exact(d,['actionId','effectId','transactionId','originId','dice'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||!Array.isArray(d.dice)||!d.dice.every(n=>Number.isSafeInteger(n)))throw Error('Invalid condition counteract receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===CONDITION_COUNTERACT_CHANGE);
  if(!action||!effect||!valid(effect.data)||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,change.entityId])+':counteract')throw Error('Unbound condition counteract receipt');
  const {row:r,target,selected}=plan(state,String(d.originId),change.entityId,effect.data.condition);
  const after=selected&&d.dice.length===1?settleSpellCounteract(target,selected,r.rank,r.modifier,Number(d.dice[0])):settleConditionCounteract(r,target,d.dice as number[],effect.data.condition,state,effect.data.suppresses?String(d.originId):undefined);
  return state.map(a=>a.id===after.id?after:a);
 }};
}
