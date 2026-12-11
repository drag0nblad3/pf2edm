import type {Combatant,SpellForcedMovement} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {settleAuthoredForcedMovement,type AuthoredForcedPath} from '../combat/authoredForcedMovement';

const type='primitive.native-forced-movement';
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid movement evidence');return v;};
export interface NativeForcedMovementReview {ordinaryForcedMovement:true;reviewedEndpoint?:string}
type PathPolicy={pathBinding:'source-reviewed-route';endpoint:string};
type RouteProvider=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource,endpoint:string)=>AuthoredForcedPath|undefined;
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>boolean;
function policy(v:unknown):SpellForcedMovement|PathPolicy|undefined{
 if(exact(v,['recipient','pathBinding','endpoint'])&&v.recipient==='recipient'&&v.pathBinding==='source-reviewed-route'&&typeof v.endpoint==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(v.endpoint))return {pathBinding:v.pathBinding,endpoint:v.endpoint};
 if(!exact(v,['recipient','direction','feet'])||v.recipient!=='recipient'||(v.direction!=='away'&&v.direction!=='toward')||typeof v.feet!=='number'||!Number.isSafeInteger(v.feet)||v.feet<5||v.feet>60||v.feet%5)return;
 return {direction:v.direction,feet:v.feet};
}
/** A single source-reviewed radial displacement. Existing movement geometry,
 * restraint and placement owners settle the path, without spending actions,
 * advancing voluntary movement counters or synthesizing triggers. */
export function nativePrimitiveForcedMovement(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,g:Pick<StrikeGeometry,'encounter'|'tileMap'>,finishPaidArea=false,routeFor?:RouteProvider):{contract:PrimitiveNativeContract<Combatant[],NativeForcedMovementReview>;mutate:MutationPort<Combatant[]>}{
 function transition(state:readonly Combatant[],action:ActionDefinition,originId:string,recipientId:string,movement:SpellForcedMovement|PathPolicy,settling=false){
  const origin=state.find(a=>a.id===originId),recipient=state.find(a=>a.id===recipientId);
  const authored='pathBinding' in movement;
  if(!recipient||originId===recipientId||new Set(state.map(a=>a.id)).size!==state.length||
     (authored?!!origin||action.source.kind!=='hazard'||!routeFor:!origin)||
     (!settling||!finishPaidArea)&&(origin?.defeated||recipient.defeated)||!eligible(state,originId,recipientId,action.source))throw Error('Invalid forced movement recipient');
  if(recipient.defeated)return {state:[...state],distanceFt:0,path:[]};
  const route=authored?routeFor!(state,originId,recipientId,action.source,movement.endpoint):undefined;
  if(authored&&!route)throw Error('Source-owned route unavailable');
  const result=authored?settleAuthoredForcedMovement(state,recipientId,route!,g.encounter,g.tileMap):settleRadialForcedMovement(state,originId,recipientId,movement,g.encounter,g.tileMap);
  if(result.status==='manual'||result.status==='absent')throw Error(result.reason??'Forced movement requires adjudication');
  return {state:result.state,distanceFt:result.distanceFt,path:result.path??[]};
 }
 function invocation(state:readonly Combatant[],v:EffectInvocation,settling=false){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id),movement=policy(v.effect.data);
  if(!movement||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Unbound forced movement invocation');
  return {instance,originId:context.actorId,targetId:v.targetId,result:transition(state,action,context.actorId,v.targetId,movement,settling)};
 }
 return {contract:{fanout:'independent',handler:{type,targetScoped:true,
  validate(state,v){try{invocation(state,v);return [];}catch(e){return [{code:'primitive-movement-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){const {instance,originId,targetId,result}=invocation(state,v,true);return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':move',type,entityId:targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,distanceFt:result.distanceFt,...('pathBinding' in policy(v.effect.data)!?{path:json(result.path)}:{})}}]};}
 },bind(op,_review,authority){
  const movement=policy(op.data);
  if(!authority?.ordinaryForcedMovement||!movement)return {ok:false,reason:'Reviewed forced displacement required'};
  if('pathBinding' in movement&&(!routeFor||_review.action.source.kind!=='hazard'||authority.reviewedEndpoint!==movement.endpoint))return {ok:false,reason:'Independently reviewed environmental route authority required'};
  return {ok:true,data:op.data};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','distanceFt',...(Object.hasOwn(d,'path')?['path']:[])])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||typeof d.distanceFt!=='number'||!Number.isSafeInteger(d.distanceFt)||d.distanceFt<0)throw Error('Invalid movement receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type),movement=policy(effect?.data);
  if(!action||!effect||!movement||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,change.entityId])+':move')throw Error('Unbound movement receipt');
  const result=transition(state,action,String(d.originId),change.entityId,movement,true);
  if(result.distanceFt!==d.distanceFt||('pathBinding' in movement?!equalJson(json(result.path),d.path):Object.hasOwn(d,'path')))throw Error('Forced movement evidence mismatch');
  return result.state;
 }};
}
