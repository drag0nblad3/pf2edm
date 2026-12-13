import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {validEffectOutcomeGate,effectOutcomeTests} from '../core/definitionValidation';
import {grantLodgedProjectile,WINTER_BOLT_SOURCE} from './lodgedProjectile';

export const NATIVE_LODGED_PROJECTILE_CHANGE='primitive.native-lodged-projectile';
export interface NativeLodgedProjectileReview {castRank:number}
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>boolean;
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid lodged projectile evidence');return v;};
const rankValid=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=1&&v<=10;
const hit=(v:unknown):v is 'success'|'criticalSuccess'=>v==='success'||v==='criticalSuccess';
function policy(d:unknown){
 if(!exact(d,['recipient','degree','castRank'])||d.recipient!=='recipient'||!hit(d.degree)||!rankValid(d.castRank))return;
 return {degree:d.degree,castRank:d.castRank};
}
export function nativePrimitiveLodgedProjectile(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible):{contract:PrimitiveNativeContract<Combatant[],NativeLodgedProjectileReview>;mutate:MutationPort<Combatant[]>}{
 function transition(state:readonly Combatant[],action:ActionDefinition,originId:string,targetId:string,applicationId:string,p:NonNullable<ReturnType<typeof policy>>){
  const recipient=state.find(a=>a.id===targetId),origin=state.find(a=>a.id===originId);
  if(action.source.id!==WINTER_BOLT_SOURCE||action.source.kind!=='spell'||!origin||!recipient||originId===targetId||new Set(state.map(a=>a.id)).size!==state.length)throw Error('Unbound lodged projectile recipient');
  if(recipient.defeated)return {state:[...state],applied:false};
  if(!eligible(state,originId,targetId,action.source))throw Error('Ineligible lodged projectile recipient');
  const next=grantLodgedProjectile(state,{sourceId:action.source.id,originId,recipientId:targetId,applicationId,...p});
  if(!next)throw Error('Invalid lodged projectile grant');
  return {state:next,applied:next.find(a=>a.id===targetId)!.conditions.some(c=>c.name==='Lodged Projectile'&&c.applicationId===applicationId&&c.sourceId===originId)};
 }
 function invocation(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id),p=policy(v.effect.data);
  if(!p||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Unbound lodged projectile invocation');
  return {instance,originId:context.actorId,targetId:v.targetId,result:transition(state,action,context.actorId,v.targetId,v.occurrenceId,p)};
 }
 return {contract:{fanout:'independent',maxPlanOccurrences:1,handler:{type:NATIVE_LODGED_PROJECTILE_CHANGE,targetScoped:true,
  validate(state,v){try{invocation(state,v);return [];}catch(e){return [{code:'primitive-projectile-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,originId,targetId,result}=invocation(state,v);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':lodge',type:NATIVE_LODGED_PROJECTILE_CHANGE,entityId:targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,applied:result.applied}}]};
  }
 },bind(op,review,authority){
  const d=op.data,when=op.when;
  if(review.sourceId!==WINTER_BOLT_SOURCE||review.action.source.id!==WINTER_BOLT_SOURCE||review.action.source.kind!=='spell'||op.scope!=='target'||!exact(d,['recipient','degree','trigger','removal'])||d.recipient!=='recipient'||!hit(d.degree)||d.trigger!=='recipient-next-turn-end'||d.removal!=='paid-interact'||!rankValid(authority.castRank)||!validEffectOutcomeGate(when)||!effectOutcomeTests(when).some(t=>t.outcomes.length===1&&t.outcomes[0]===d.degree))return {ok:false,reason:'Requires reviewed Winter Bolt hit and actual cast rank'};
  return {ok:true,data:{recipient:'recipient',degree:d.degree,castRank:authority.castRank}};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==NATIVE_LODGED_PROJECTILE_CHANGE||!exact(d,['actionId','effectId','transactionId','originId','applied'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||typeof d.applied!=='boolean')throw Error('Invalid lodged projectile receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===NATIVE_LODGED_PROJECTILE_CHANGE),p=policy(effect?.data),applicationId=JSON.stringify([d.transactionId,d.effectId,change.entityId]);
  if(!action||!effect||!p||!equalJson(json(action.source),json(change.source))||change.id!==applicationId+':lodge')throw Error('Unbound lodged projectile receipt');
  const result=transition(state,action,String(d.originId),change.entityId,applicationId,p);
  if(result.applied!==d.applied)throw Error('Lodged projectile receipt mismatch');
  return result.state;
 }};
}
