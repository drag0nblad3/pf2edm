import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {isJson,isRecord,equalJson} from '../core/predicates';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';
import {suspendEnvironmentalHold,type SuspensionBoard} from './environmentalSuspension';
export interface NativeEnvironmentalHoldReview{environmentalHold:{strikeId:string;escapeDC:number}}
type Authorize=(state:readonly Combatant[],origin:string,targetId:string,source:RuleSource)=>SuspensionBoard|undefined;
const type='primitive.native-environmental-hold';
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid restraint evidence');return v;};
const exact=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function policy(v:unknown){
 if(!exact(v,['recipient','strikeId','escapeDC','suspension'])||v.recipient!=='recipient'||typeof v.strikeId!=='string'||typeof v.escapeDC!=='number'||!Number.isSafeInteger(v.escapeDC)||v.escapeDC<=0||v.suspension!=='board-owned')return;
 return {strikeId:v.strikeId,escapeDC:v.escapeDC};
}
export function nativePrimitiveEnvironmentalHold(lookup:(id:string)=>ActionDefinition|undefined,authorize:Authorize):{contract:PrimitiveNativeContract<Combatant[],NativeEnvironmentalHoldReview>;mutate:MutationPort<Combatant[]>}{
 function transition(state:readonly Combatant[],action:ActionDefinition,origin:string,targetId:string,applicationId:string,p:NonNullable<ReturnType<typeof policy>>){
  const target=state.find(a=>a.id===targetId),board=authorize(state,origin,targetId,action.source);
  if(!target||!board||action.source.kind!=='hazard'||state.some(a=>a.id===origin)||!p.strikeId.startsWith(action.source.id+'/item:'))throw Error('Unbound suspension authority');
  if(target.defeated||target.currentHp<=0)return {state:[...state],applied:false,zFt:target.zFt};
  const next=suspendEnvironmentalHold(state,{sourceId:action.source.id,strikeId:p.strikeId,placementId:origin,applicationId,targetId,degree:'success',suspensionAuthorized:true},board);
  if(!next)throw Error('Unsupported suspension placement');
  const moved=next.find(a=>a.id===targetId)!,held=moved.conditions.find(c=>c.sourceId===origin&&c.applicationId===applicationId&&c.name==='Grabbed');
  if(held?.spellDC!==p.escapeDC)throw Error('Suspension Escape DC differs from source');
  return {state:next,applied:true,zFt:moved.zFt};
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const p=policy(v.effect.data),ctx=v.action.context,instance=ctx.instance,action=lookup(v.action.definition.id);
  if(!p||!action||!instance||instance.mode!=='ordinary'||!equalJson(json(action),json(v.action.definition))||v.effect.scope!=='target'||!v.targetId||!ctx.targetIds.includes(v.targetId))throw Error('Invalid hold invocation');
  return {ctx,instance,targetId:v.targetId,result:transition(state,action,ctx.actorId,v.targetId,v.occurrenceId,p)};
 }
 return {contract:{fanout:'independent',maxPlanOccurrences:1,handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'environmental-hold-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){const {ctx,instance,targetId,result}=invoke(state,v);return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':hold',type,entityId:targetId,source:v.action.definition.source,data:{actionId:v.action.definition.id,effectId:v.effect.id,transactionId:instance.rootId,originId:ctx.actorId,applied:result.applied,zFt:result.zFt}}]};}
 },bind(op,review,a){
  const p=policy(op.data),gate=op.when;
  if(!p||!a?.environmentalHold||!equalJson(json(p),json(a.environmentalHold))||review.action.source.kind!=='hazard'||!isRecord(gate)||!Array.isArray(gate.outcomes)||gate.outcomes.length!==1||!['success','criticalSuccess'].includes(String(gate.outcomes[0]))||gate.and!==undefined)return {ok:false,reason:'Exact reviewed Strike-hit restraint required'};
  const plan=compilePrimitiveSteps(review.steps,{namespace:review.action.id});
  const producer=plan.operations.find(o=>o.id===gate.effectId);
  if(producer?.type!=='attack.environmental-strike'||producer.data.strikeId!==p.strikeId||producer.scope!=='target'||producer.when)return {ok:false,reason:'Hold must depend on the exact preceding environmental Strike'};
  return {ok:true,data:op.data};
 }},mutate(state,change:StateChange){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','applied','zFt'])||typeof d.actionId!=='string'||typeof d.effectId!=='string'||typeof d.transactionId!=='string'||typeof d.originId!=='string'||typeof d.applied!=='boolean'||typeof d.zFt!=='number')throw Error('Invalid hold receipt');
  const action=lookup(d.actionId),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type),p=policy(effect?.data),applicationId=JSON.stringify([d.transactionId,d.effectId,change.entityId]);
  if(!action||!effect||!p||!equalJson(json(action.source),json(change.source))||change.id!==applicationId+':hold')throw Error('Unbound hold receipt');
  const r=transition(state,action,d.originId,change.entityId,applicationId,p);
  if(r.applied!==d.applied||r.zFt!==d.zFt)throw Error('Hold receipt differs');
  return r.state;
 }};
}
