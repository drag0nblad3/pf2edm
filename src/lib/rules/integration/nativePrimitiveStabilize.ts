import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {settleOrdinaryStabilization} from './dyingState';

const type='primitive.native-stabilize';
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid stabilize evidence');return v;};
export interface NativeStabilizeReview {readonly ordinaryStabilize:true}
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
/** The recipient loses Dying through the shared ordinary stabilization
 * transition (Wounded +1, remains Unconscious at 0 HP). Used by any source
 * whose published outcome is "the target loses the dying condition". */
export function nativePrimitiveStabilize(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible):{contract:PrimitiveNativeContract<Combatant[],NativeStabilizeReview>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],action:ActionDefinition,originId:string,targetId:string){
  const target=state.find(a=>a.id===targetId);
  if(!target||!state.some(a=>a.id===originId)||new Set(state.map(a=>a.id)).size!==state.length||!eligible(state,originId,targetId,action.source))throw Error('Invalid stabilize recipient');
  const next=settleOrdinaryStabilization(target);
  if(!next)throw Error('Stabilize requires a dying recipient at 0 HP');
  return next;
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId)||!exact(v.effect.data,['recipient'])||v.effect.data.recipient!=='recipient')throw Error('Invalid stabilize invocation');
  settle(state,action,context.actorId,v.targetId);
  return {instance,originId:context.actorId,targetId:v.targetId};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-stabilize-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,originId,targetId}=invoke(state,v);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':stabilize',type,entityId:targetId,source:v.action.definition.source,
    data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,targetId}}]};
  }
 },bind(op,review,authority){
  if(!authority?.ordinaryStabilize||op.scope!=='target'||!exact(op.data,['recipient'])||op.data.recipient!=='recipient')return {ok:false,reason:'Stabilize requires one reviewed recipient'};
  return {ok:true,data:{recipient:'recipient'}};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','targetId'])||![d.actionId,d.effectId,d.transactionId,d.originId,d.targetId].every(isNonemptyString)||change.entityId!==d.targetId)throw Error('Invalid stabilize receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.targetId])+':stabilize')throw Error('Unbound stabilize receipt');
  const next=settle(state,action,String(d.originId),String(d.targetId));
  return state.map(a=>a.id===next.id?next:a);
 }};
}
