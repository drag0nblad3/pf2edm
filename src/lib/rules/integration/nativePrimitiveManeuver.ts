import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json} from '../core/contracts';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isNonemptyString,isRecord} from '../core/predicates';
import {maneuverConditions} from '../combat/athleticsManeuvers';
import {settleCombatConditionGrants} from './combatConditionGrants';

export const NATIVE_MANEUVER_CHANGE='primitive.native-maneuver';
const maneuvers=['trip','shove','disarm'] as const,degrees=['success','criticalSuccess','criticalFailure'] as const;
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string)=>boolean;
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid maneuver evidence');return v;};
function policy(d:unknown){
 if(!exact(d,['recipient','maneuver','degree'])||d.recipient!=='recipient')return;
 const maneuver=maneuvers.find(m=>m===d.maneuver),degree=degrees.find(x=>x===d.degree);
 return maneuver&&degree?{maneuver,degree}:undefined;
}
/** What a maneuver made with a spell attack roll leaves on its target and its caster,
 * graded by the attack. Its movement and damage are separate leaves. */
export function nativePrimitiveManeuver(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible):{contract:PrimitiveNativeContract<Combatant[],object>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],originId:string,targetId:string,applicationId:string,p:NonNullable<ReturnType<typeof policy>>):Combatant[]{
  const origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId);
  if(!origin||!target||originId===targetId||!target.defeated&&!eligible(state,originId,targetId))throw Error('Ineligible maneuver target');
  const left=maneuverConditions(p.maneuver,p.degree,originId,targetId),application={sourceId:originId,applicationId};
  const struck=target.defeated||!left.target.length?[...state]:settleCombatConditionGrants(state,targetId,left.target,application);
  return left.self.length?settleCombatConditionGrants(struck,originId,left.self,application):struck;
 }
 return {contract:{fanout:'independent',handler:{type:NATIVE_MANEUVER_CHANGE,targetScoped:true,
  validate(state,v){try{
   const registered=lookup(v.action.definition.id),p=policy(v.effect.data);
   if(!p||!registered||!equalJson(json(registered),json(v.action.definition))||!v.targetId||!v.action.context.targetIds.includes(v.targetId))throw Error('Unbound maneuver invocation');
   settle(state,v.action.context.actorId,v.targetId,v.occurrenceId,p);return [];
  }catch(e){return [{code:'primitive-maneuver-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(_state,v){
   const instance=v.action.context.instance;
   if(!instance||!v.targetId)throw Error('Unbound maneuver invocation');
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':maneuver',type:NATIVE_MANEUVER_CHANGE,entityId:v.targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId:v.action.context.actorId}}]};
  }
 },bind(op,review){
  return review.action.source.kind==='spell'&&op.scope==='target'&&op.when&&policy(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Graded spell maneuver required'};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==NATIVE_MANEUVER_CHANGE||!exact(d,['actionId','effectId','transactionId','originId'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString))throw Error('Invalid maneuver receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===NATIVE_MANEUVER_CHANGE),p=policy(effect?.data),applicationId=JSON.stringify([d.transactionId,d.effectId,change.entityId]);
  if(!action||!p||!equalJson(json(action.source),json(change.source))||change.id!==applicationId+':maneuver')throw Error('Unbound maneuver receipt');
  return settle(state,String(d.originId),change.entityId,applicationId,p);
 }};
}
