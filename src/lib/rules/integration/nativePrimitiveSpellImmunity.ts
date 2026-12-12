import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {grantTemporaryImmunityFromTemplate} from '../effects/temporaryImmunity';

const type='primitive.native-immunity-window';
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid immunity evidence');return v;};
export interface NativeSpellImmunityReview {readonly ordinarySpellImmunity?:true}
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
function rounds(data:unknown):number|undefined{
 if(!exact(data,['recipient','sourceBinding','duration','outcomePolicy'])||data.recipient!=='recipient'||data.sourceBinding!=='owning-spell'||data.outcomePolicy!=='all-degrees'||!exact(data.duration,['value','unit'])||typeof data.duration.value!=='number'||!Number.isSafeInteger(data.duration.value)||data.duration.value<=0)return;
 const count=data.duration.unit==='minute'?data.duration.value*10:data.duration.unit==='round'?data.duration.value:data.duration.unit==='hour'?data.duration.value*600:0;
 return Number.isSafeInteger(count)&&count>0&&count<=600?count:undefined;
}
/** Source-bound all-degree immunity after an ordinary resolved save.
 * The cast owns payment and eligibility; the protected creature owns the
 * immunity record. Re-exposure must not refresh its lifetime. */
export function nativePrimitiveSpellImmunity(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,clock:{encounterId:string;turnOwnerId:string}):{contract:PrimitiveNativeContract<Combatant[],NativeSpellImmunityReview>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],action:ActionDefinition,data:unknown,originId:string,targetId:string){
  const count=rounds(data),origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId);
  if(!count||action.source.kind!=='spell'||!origin||!target||origin.defeated||target.defeated||new Set(state.map(a=>a.id)).size!==state.length||!eligible(state,originId,targetId,action.source))throw Error('Invalid immunity recipient');
  const sourceScopedEffects=grantTemporaryImmunityFromTemplate(target.sourceScopedEffects??[],{sourceId:action.source.id,scope:'all-casters'},{kind:'actor-boundary',subject:'origin',boundary:'start',occurrences:count},{originId,recipientId:targetId,clock:{kind:'combat',encounterId:clock.encounterId,turnOwnerId:clock.turnOwnerId,phase:'during-turn',turnCapOnly:true}});
  return state.map(a=>a.id===targetId?{...a,sourceScopedEffects}:a);
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Invalid immunity invocation');
  settle(state,action,v.effect.data,context.actorId,v.targetId);
  return {instance,originId:context.actorId,targetId:v.targetId};
 }
 return {contract:{maxPlanOccurrences:1,fanout:'independent',handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-immunity-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,originId,targetId}=invoke(state,v);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':immunity',type,entityId:targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId}}]};
  }
 },bind(op,review,authority){
  if(authority.ordinarySpellImmunity!==true||review.action.source.kind!=='spell'||op.scope!=='target'||!rounds(op.data))return {ok:false,reason:'Missing reviewed all-degree spell immunity'};
  return {ok:true,data:op.data};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString))throw Error('Invalid immunity receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,change.entityId])+':immunity')throw Error('Unbound immunity receipt');
  return settle(state,action,effect.data,String(d.originId),change.entityId);
 }};
}
