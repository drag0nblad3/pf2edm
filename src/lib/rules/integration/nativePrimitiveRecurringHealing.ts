import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,Json,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import type {CompiledEffectDefinition} from '../effects/compiledEffects';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {validCompiledRecurringHealing} from '../effects/compiledRecurringHealing';
import {recurringHealingEligible} from './compiledRecurringHealing';
import {persistentPrimitiveApplication} from './persistentPrimitiveApplication';
import {clearBardComposition} from './bardComposition';
import {applyLiveCompiledEffect,liveCompiledEffectIssue} from './liveCompiledEffects';

const type='primitive.native-recurring-healing';
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid recurring healing evidence');return v;};
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export interface NativeRecurringHealingReview {ordinaryRecurringHealing:true;secondaryRecipientId?:string}
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>boolean;
function definition(source:RuleSource,effect:EffectDefinition,composition=false):CompiledEffectDefinition|undefined{
 const d=effect.data;
 const secondary=d.recipient==='secondary'&&typeof d.secondaryRecipientId==='string'&&exact(d,['recipient','amount','eligibility','rounds','sustained','secondaryRecipientId']);
 const sustained=d.sustained===true,temp=d.temporaryHpOnSustain,regen=d.regeneration;
 const regenTypes=exact(regen,['deactivationTypes'])?regen.deactivationTypes:undefined;
 if(!(secondary&&sustained||exact(d,['recipient','amount','eligibility','rounds'])||!sustained&&regenTypes!==undefined&&exact(d,['recipient','amount','eligibility','rounds','regeneration'])||sustained&&(exact(d,['recipient','amount','eligibility','rounds','sustained'])||exact(d,['recipient','amount','eligibility','rounds','sustained','temporaryHpOnSustain'])))||(!secondary&&d.recipient!=='recipient')||typeof d.rounds!=='number'||!Number.isSafeInteger(d.rounds)||d.rounds<1||d.rounds>600)return;
 const member={id:source.id+'/rule:'+effect.id,kind:'recurring-healing',family:regenTypes===undefined?'fast-healing':'regeneration',...(regenTypes===undefined?{}:{deactivationTypes:regenTypes}),amount:d.amount,eligibility:d.eligibility,...(temp===undefined?{}:{temporaryHpOnSustain:temp}),...(composition?{composition:true}:{})};
 if(!validCompiledRecurringHealing(member))return;
 const def:CompiledEffectDefinition={source,duration:regenTypes!==undefined?{kind:'actor-boundary',subject:'origin',boundary:'end',occurrences:d.rounds+1}:sustained?{kind:'sustained',maximumSeconds:d.rounds*6}:{kind:'origin-start-or-elapsed',rounds:d.rounds,seconds:d.rounds*6},members:[member]};
 return liveCompiledEffectIssue(def)?undefined:def;
}
/** One parameterized finite recurring-healing group. Reuse existing compiled effect
 * ownership, stacking, expiry and checkpoint validation. */
export function nativePrimitiveRecurringHealing(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,clock:{encounterId:string;turnOwnerId:string}):{contract:PrimitiveNativeContract<Combatant[],NativeRecurringHealingReview>;mutate:MutationPort<Combatant[]>}{
 function transition(state:readonly Combatant[],action:ActionDefinition,effect:EffectDefinition,originId:string,recipientId:string,applicationId:string,rootId:string){
  const composition=action.traits.action?.some(t=>t.id==='composition')===true;
  const def=definition(action.source,effect,composition);
  if(!def||!eligible(state,originId,recipientId,action.source))throw Error('Unbound recurring healing recipient');
  const actualId=effect.data.recipient==='secondary'?String(effect.data.secondaryRecipientId):recipientId;
  const target=state.find(a=>a.id===actualId),member=def.members[0];
  if(!target||target.defeated||member.kind!=='recurring-healing'||!recurringHealingEligible(target,member.eligibility))throw Error('Invalid recurring healing physiology');
  return applyLiveCompiledEffect(composition?clearBardComposition([...state],originId):state,def,{...persistentPrimitiveApplication(action,rootId,actualId,applicationId),originId,recipientId:actualId,...clock});
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Unbound recurring healing invocation');
  transition(state,action,v.effect,context.actorId,v.targetId,v.occurrenceId,instance.rootId);
  return {instance,targetId:v.targetId,originId:context.actorId};
 }
 return {contract:{maxPlanOccurrences:1,fanout:'independent',handler:{type,targetScoped:true,numericInput:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-recurring-healing-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,targetId,originId}=invoke(state,v);
   const secondary=v.effect.data.recipient==='secondary';
   if(secondary&&(!Number.isSafeInteger(v.inputValue)||Number(v.inputValue)<0))throw Error('Missing native damage receipt');
   if(secondary&&v.inputValue===0)return {status:'continue',events:[],trace:[],changes:[]};
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':recurring-healing',type,entityId:secondary?String(v.effect.data.secondaryRecipientId):targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,...(secondary?{primaryId:targetId,damage:v.inputValue!}:{})}}]};
  }
 },bind(op,review,authority){
  let data=op.data;
  if(data.recipient==='secondary'){
   if(!authority.secondaryRecipientId||!exact(data,['recipient','amount','eligibility','rounds','sustained','valueOutput','producerId'])||data.valueOutput!=='damage'||typeof data.producerId!=='string')return {ok:false,reason:'Unbound damage-conditioned secondary recipient'};
   data={recipient:'secondary',amount:data.amount,eligibility:data.eligibility,rounds:data.rounds,sustained:true,secondaryRecipientId:authority.secondaryRecipientId};
  }
  const effect={id:op.id,type,data};
  if(!authority.ordinaryRecurringHealing||!definition(review.action.source,effect,review.action.traits.action?.some(t=>t.id==='composition')===true))return {ok:false,reason:'Unsupported native recurring healing grant'};
  return {ok:true,data};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!(exact(d,['actionId','effectId','transactionId','originId'])||exact(d,['actionId','effectId','transactionId','originId','primaryId','damage']))||![d.actionId,d.effectId,d.transactionId,d.originId].every(x=>typeof x==='string'&&x.length))throw Error('Invalid recurring healing receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  const secondary=effect?.data.recipient==='secondary';
  if(secondary?typeof d.primaryId!=='string'||!Number.isSafeInteger(d.damage)||Number(d.damage)<=0||effect?.data.secondaryRecipientId!==change.entityId:Object.hasOwn(d,'primaryId'))throw Error('Unbound secondary healing receipt');
  const primaryId=secondary?String(d.primaryId):change.entityId;
  const id=JSON.stringify([d.transactionId,d.effectId,primaryId]);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==id+':recurring-healing')throw Error('Unbound recurring healing receipt');
  return transition(state,action,effect,String(d.originId),primaryId,id,String(d.transactionId));
 }};
}
