import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {grantCombatTemporaryHp} from './combatTemporaryHp';

const type='primitive.native-temporary-hp';
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid temporary HP evidence');return v;};
const amount=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
export interface NativeTemporaryHpReview {readonly ordinaryTemporaryHp:true}
type Eligible=(state:readonly Combatant[],originId:string,damageTargetId:string,source:RuleSource)=>boolean;
function policy(v:unknown){
 if(!exact(v,['recipient','rounds'])||v.recipient!=='origin'||typeof v.rounds!=='number'||!Number.isSafeInteger(v.rounds)||v.rounds<1||v.rounds>600)return;
 return {rounds:v.rounds};
}
/** Grant the origin a single pool from a target-scoped damage receipt.
 * The normal registry provides the prior value and outcome gate; no second
 * roll, damage calculation, or per-spell HP storage is introduced. */
export function nativePrimitiveTemporaryHp(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible):{contract:PrimitiveNativeContract<Combatant[],NativeTemporaryHpReview>;mutate:MutationPort<Combatant[]>}{
 function owner(state:readonly Combatant[],action:ActionDefinition,effect:EffectDefinition,originId:string,targetId:string){
  const origin=state.find(a=>a.id===originId);
  const producer=action.effects.find(e=>e.id===effect.read?.effectId);
  if(!origin||origin.defeated||originId===targetId||!state.some(a=>a.id===targetId)||new Set(state.map(a=>a.id)).size!==state.length||
   action.target.min!==1||action.target.max!==1||effect.scope!=='target'||!producer||producer.type!=='primitive.native-damage'||producer.scope!=='target'||
   !['damage','hp-lost','capped-damage'].includes(effect.read?.output??'')||!eligible(state,originId,targetId,action.source)||!policy(effect.data))throw Error('Unbound temporary HP recipient or damage receipt');
  return origin;
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||!v.targetId||context.targetIds.length!==1||context.targetIds[0]!==v.targetId)throw Error('Invalid temporary HP invocation');
  owner(state,action,v.effect,context.actorId,v.targetId);
  return {instance,originId:context.actorId,targetId:v.targetId};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type,targetScoped:true,numericInput:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-temporary-hp-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,originId,targetId}=invoke(state,v);
   if(!amount(v.inputValue))throw Error('Missing native temporary HP amount');
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':temporary-hp',type,entityId:originId,source:v.action.definition.source,
    data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,targetId,amount:v.inputValue}}]};
  }
 },bind(op,review,authority){
  const d=op.data;
  if(!authority?.ordinaryTemporaryHp||review.action.target.min!==1||review.action.target.max!==1||op.scope!=='target'||
   !exact(d,['recipient','rounds','valueOutput','producerId'])||!['damage','hp-lost','capped-damage'].includes(String(d.valueOutput))||!isNonemptyString(d.producerId))return {ok:false,reason:'Temporary HP requires one independently reviewed damage recipient and exact numeric receipt'};
  const data={recipient:d.recipient,rounds:d.rounds};
  return policy(data)?{ok:true,data}:{ok:false,reason:'Invalid temporary HP duration or recipient'};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','targetId','amount'])||![d.actionId,d.effectId,d.transactionId,d.originId,d.targetId].every(isNonemptyString)||!amount(d.amount)||change.entityId!==d.originId)throw Error('Invalid temporary HP receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  const id=JSON.stringify([d.transactionId,d.effectId,d.targetId]);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==id+':temporary-hp')throw Error('Unbound temporary HP receipt');
  const actor=owner(state,action,effect,String(d.originId),String(d.targetId));
  const duration=policy(effect.data)!;
  // Keep the larger existing pool; never stack grants or restore a displaced one.
  const next=grantCombatTemporaryHp(actor,d.amount,id,d.amount>actor.tempHp,undefined,undefined,{kind:'turns',actorId:actor.id,boundary:'start',remaining:duration.rounds});
  return state.map(a=>a.id===actor.id?next:a);
 }};
}
