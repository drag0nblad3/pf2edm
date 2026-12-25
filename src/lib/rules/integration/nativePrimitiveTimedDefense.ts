import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,Json,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import type {CompiledEffectDefinition} from '../effects/compiledEffects';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {validCompiledDefense} from '../effects/compiledDamageDefenses';
import {persistentPrimitiveApplication} from './persistentPrimitiveApplication';
import {applyLiveCompiledEffect,liveCompiledEffectIssue} from './liveCompiledEffects';

const type='primitive.native-timed-defense';
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid timed defense evidence');return v;};
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export interface NativeTimedDefenseReview {ordinaryTimedDefense:true}
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>boolean;
export function timedDefenseDefinition(source:RuleSource,effect:EffectDefinition):CompiledEffectDefinition|undefined{
 const d=effect.data;
 const nextRecipientStart=d.nextRecipientStart===true,nextOriginEnd=d.nextOriginEnd===true,sustained=d.sustained===true;
 const timeKeys=nextRecipientStart?['nextRecipientStart']:nextOriginEnd?['nextOriginEnd']:sustained?['rounds','sustained']:['rounds'];
 if(!exact(d,['recipient','defenses',...timeKeys])||d.recipient!=='recipient'||!Array.isArray(d.defenses)||!d.defenses.length||d.defenses.length>8||!nextRecipientStart&&!nextOriginEnd&&(typeof d.rounds!=='number'||!Number.isSafeInteger(d.rounds)||d.rounds<1||d.rounds>600))return;
 const members=d.defenses.map((row,i)=>isRecord(row)&&exact(row,['defense','damageType','value',...(Object.hasOwn(row,'exceptMaterials')?['exceptMaterials']:[])])?{...row,id:source.id+'/rule:'+effect.id+':'+i,kind:'damage-defense'}:null);
 if(!members.every(validCompiledDefense)||new Set(members.map(m=>m.defense+':'+m.damageType)).size!==members.length)return;
 const def:CompiledEffectDefinition={source,duration:nextRecipientStart?{kind:'next-turn-boundary',subject:'recipient',boundary:'start'}:nextOriginEnd?{kind:'next-turn-boundary',subject:'origin',boundary:'end'}:sustained?{kind:'sustained',maximumSeconds:Number(d.rounds)*6}:{kind:'origin-start-or-elapsed',rounds:Number(d.rounds),seconds:Number(d.rounds)*6},members};
 return liveCompiledEffectIssue(def)?undefined:def;
}
/** One parameterized finite damage-defense group. Reuse existing compiled effect
 * ownership, stacking, expiry and checkpoint validation. */
export function nativePrimitiveTimedDefense(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,clock:{encounterId:string;turnOwnerId:string;nowSeconds?:number},finishPaidArea=false):{contract:PrimitiveNativeContract<Combatant[],NativeTimedDefenseReview>;mutate:MutationPort<Combatant[]>}{
 function transition(state:readonly Combatant[],action:ActionDefinition,effect:EffectDefinition,originId:string,recipientId:string,applicationId:string,rootId:string,settling=false){
  const def=timedDefenseDefinition(action.source,effect);
  if(def&&finishPaidArea&&settling&&state.find(a=>a.id===recipientId)?.defeated)return [...state];
  if(!def||!eligible(state,originId,recipientId,action.source))throw Error('Unbound timed defense recipient');
  return applyLiveCompiledEffect(state,def,{...persistentPrimitiveApplication(action,rootId,recipientId,applicationId),originId,recipientId,...clock,independentPenalty:finishPaidArea,allowDefeatedOrigin:finishPaidArea&&settling});
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation,settling=false){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Unbound timed defense invocation');
  transition(state,action,v.effect,context.actorId,v.targetId,v.occurrenceId,instance.rootId,settling);
  return {instance,targetId:v.targetId,originId:context.actorId};
 }
 return {contract:{maxPlanOccurrences:1,fanout:'independent',handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-defense-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,targetId,originId}=invoke(state,v,true);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':defense',type,entityId:targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId}}]};
  }
 },bind(op,review,authority){
  const effect={id:op.id,type,data:op.data};
  if(!authority.ordinaryTimedDefense||!timedDefenseDefinition(review.action.source,effect))return {ok:false,reason:'Unsupported native timed defense grant'};
  return {ok:true,data:op.data};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(x=>typeof x==='string'&&x.length))throw Error('Invalid defense receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  const id=JSON.stringify([d.transactionId,d.effectId,change.entityId]);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==id+':defense')throw Error('Unbound defense receipt');
  return transition(state,action,effect,String(d.originId),change.entityId,id,String(d.transactionId),true);
 }};
}
