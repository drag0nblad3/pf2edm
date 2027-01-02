import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,Json,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import type {CompiledEffectDefinition} from '../effects/compiledEffects';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {applyLiveCompiledEffect,liveCompiledEffectIssue} from './liveCompiledEffects';

const type='primitive.native-timed-modifier';
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid timed modifier evidence');return v;};
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export interface NativeTimedModifierReview {ordinaryTimedModifier:true}
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>boolean;
export function timedModifierDefinition(source:RuleSource,effect:EffectDefinition,memberId?:string):CompiledEffectDefinition|undefined{
 const d=effect.data;
 const nextEnd=d.nextOriginEnd===true,nextRecipientEnd=d.nextRecipientEnd===true;
 const relative=Array.isArray(d.selectors)&&d.selectors.length===1&&d.selectors[0]==='attack-other-than-origin';
 const property=!nextEnd&&!nextRecipientEnd&&d.recipient==='recipient'&&d.type==='untyped'&&d.value===1&&d.effectTrait===null&&Array.isArray(d.selectors)&&d.selectors.length===1&&(d.selectors[0]==='vitality-healing-half'&&[1,10].includes(Number(d.rounds))||d.selectors[0]==='reactions-prohibited'&&d.rounds===10);
 const baseSpeed=d.recipient==='origin'&&nextEnd&&d.type==='untyped'&&Array.isArray(d.selectors)&&d.selectors.length===1&&d.selectors[0]==='base-fly-speed'&&typeof d.value==='number'&&d.value>=5&&d.value<=120&&d.value%5===0&&d.effectTrait===null;
 const lockSpeeds=d.lockSpeeds===true;
 if(!exact(d,['recipient','selectors','value','type',nextEnd?'nextOriginEnd':nextRecipientEnd?'nextRecipientEnd':'rounds','effectTrait',...(lockSpeeds?['lockSpeeds']:[])])||lockSpeeds&&!(Array.isArray(d.selectors)&&d.selectors.length===1&&d.selectors[0]==='all-speeds'&&typeof d.value==='number'&&d.value<0&&d.effectTrait===null)||(!baseSpeed&&d.recipient!=='recipient')||!Array.isArray(d.selectors)||!d.selectors.length||!d.selectors.every(x=>typeof x==='string')||nextRecipientEnd&&!relative||relative&&(nextEnd||d.type!=='status'||typeof d.value!=='number'||d.value>=0||d.effectTrait!==null)||!nextEnd&&!nextRecipientEnd&&(typeof d.rounds!=='number'||!Number.isSafeInteger(d.rounds)||d.rounds<1||d.rounds>(Array.isArray(d.selectors)&&d.selectors.length===1&&d.selectors[0]==='land-speed'&&d.type==='status'?4800:600))||typeof d.value!=='number'||!Number.isSafeInteger(d.value)||!d.value||!baseSpeed&&!property&&d.type!=='status'&&d.type!=='circumstance'||d.effectTrait!==null&&typeof d.effectTrait!=='string')return;
 const baseMemberId=memberId??source.id+'/rule:'+effect.id;
 const def:CompiledEffectDefinition={source,duration:nextEnd?{kind:'next-turn-boundary',subject:'origin',boundary:'end'}:nextRecipientEnd?{kind:'next-turn-boundary',subject:'recipient',boundary:'end'}:{kind:'origin-start-or-elapsed',rounds:Number(d.rounds),seconds:Number(d.rounds)*6},members:[{id:baseMemberId,kind:'modifier',selectors:d.selectors as string[],value:d.value,type:d.type as 'status'|'circumstance'|'untyped',predicate:d.effectTrait===null?{all:[]}:{option:'effect:trait:'+d.effectTrait},requiresEffectTraits:d.effectTrait!==null},...(lockSpeeds?[{id:baseMemberId+'/lock-speeds',kind:'modifier' as const,selectors:['speed-modifiers-locked'],value:1,type:'untyped' as const,predicate:{all:[]},requiresEffectTraits:false}]:[])]};
 return liveCompiledEffectIssue(def)?undefined:def;
}
/** One parameterized finite modifier grant. Reuse existing compiled effect
 * ownership, stacking, expiry and checkpoint validation. */
export function nativePrimitiveTimedModifier(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,clock:{encounterId:string;turnOwnerId:string;nowSeconds?:number},finishPaidArea=false,linkedSource?:(action:ActionDefinition,effect:EffectDefinition)=>{source:RuleSource;memberId:string}|undefined):{contract:PrimitiveNativeContract<Combatant[],NativeTimedModifierReview>;mutate:MutationPort<Combatant[]>}{
 function transition(state:readonly Combatant[],action:ActionDefinition,effect:EffectDefinition,originId:string,recipientId:string,applicationId:string,settling=false){
  const linked=linkedSource?.(action,effect);
  const def=timedModifierDefinition(linked?.source??action.source,effect,linked?.memberId);
  if(def&&finishPaidArea&&settling&&state.find(a=>a.id===recipientId)?.defeated)return [...state];
  if(!def||(effect.scope==='action'?originId!==recipientId||effect.data.recipient!=='origin'||!state.some(a=>a.id===originId&&!a.defeated):!eligible(state,originId,recipientId,action.source)))throw Error('Unbound timed modifier recipient');
  return applyLiveCompiledEffect(state,def,{id:applicationId,originId,recipientId,...clock,independentPenalty:finishPaidArea});
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation,settling=false){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id),self=v.effect.scope==='action',targetId=self?context.actorId:v.targetId;
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||!targetId||(self?v.targetId!==undefined||v.effect.data.recipient!=='origin':v.effect.scope!=='target'||v.effect.data.recipient!=='recipient'||!context.targetIds.includes(targetId)))throw Error('Unbound timed modifier invocation');
  transition(state,action,v.effect,context.actorId,targetId,v.occurrenceId,settling);
  return {instance,targetId,originId:context.actorId};
 }
 return {contract:{maxPlanOccurrences:1,fanout:'independent',handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-modifier-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,targetId,originId}=invoke(state,v,true);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':modifier',type,entityId:targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId}}]};
  }
 },bind(op,review,authority){
  const effect={id:op.id,type,data:op.data};
  if((op.scope==='action')!==(op.data.recipient==='origin'))return {ok:false,reason:'Mismatched timed modifier scope'};
  if(!authority.ordinaryTimedModifier||!timedModifierDefinition(review.action.source,effect))return {ok:false,reason:'Unsupported native timed modifier grant'};
  return {ok:true,data:op.data};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(x=>typeof x==='string'&&x.length))throw Error('Invalid modifier receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  const id=JSON.stringify(effect?.scope==='action'?[d.transactionId,d.effectId]:[d.transactionId,d.effectId,change.entityId]);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==id+':modifier')throw Error('Unbound modifier receipt');
  return transition(state,action,effect,String(d.originId),change.entityId,id,true);
 }};
}
