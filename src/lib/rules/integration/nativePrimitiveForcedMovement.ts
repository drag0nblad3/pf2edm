import {mayTouchForced,settleForcedTerrainContacts} from './forcedTerrainContacts';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import type {Combatant,SpellForcedMovement} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource,RuleEvent} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {waterFootprint} from '../combat/waterMovement';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {settleAuthoredForcedMovement,type AuthoredForcedPath} from '../combat/authoredForcedMovement';

const type='primitive.native-forced-movement';
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid movement evidence');return v;};
export interface NativeForcedMovementReview {ordinaryForcedMovement:true;reviewedEndpoint?:string}
type RadialPolicy=SpellForcedMovement&{vector?:readonly [number,number]};
type PathPolicy={pathBinding:'source-reviewed-route';endpoint:string};
type RouteProvider=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource,endpoint:string)=>AuthoredForcedPath|undefined;
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>boolean;
function policy(v:unknown):RadialPolicy|PathPolicy|undefined{
 if(exact(v,['recipient','pathBinding','endpoint'])&&v.recipient==='recipient'&&v.pathBinding==='source-reviewed-route'&&typeof v.endpoint==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(v.endpoint))return {pathBinding:v.pathBinding,endpoint:v.endpoint};
 // A caster-chosen grid direction is one of the eight unit steps, pushed away along it.
 const vector=isRecord(v)&&Array.isArray(v.vector)&&v.vector.length===2&&v.vector.every(x=>x===-1||x===0||x===1)&&(v.vector[0]!==0||v.vector[1]!==0)?[v.vector[0] as number,v.vector[1] as number] as const:undefined;
 if(!exact(v,['recipient','direction','feet',...(isRecord(v)&&Object.hasOwn(v,'vector')?['vector']:[]),...(isRecord(v)&&Object.hasOwn(v,'center')?['center']:[]),...(isRecord(v)&&Object.hasOwn(v,'waterFeet')?['waterFeet']:[])])||Object.hasOwn(v,'waterFeet')&&(v.direction!=='away'||typeof v.waterFeet!=='number'||!Number.isSafeInteger(v.waterFeet)||v.waterFeet>60||v.waterFeet%5!==0||!(v.waterFeet>Number(v.feet)))||isRecord(v)&&Object.hasOwn(v,'vector')&&(!vector||v.direction!=='away')||v.recipient!=='recipient'||(v.direction!=='away'&&v.direction!=='toward')||typeof v.feet!=='number'||!Number.isSafeInteger(v.feet)||v.feet<5||v.feet>60||v.feet%5||Object.hasOwn(v,'center')&&(v.center!==true||v.direction!=='toward'))return;
 return {direction:v.direction,feet:v.feet,...(vector?{vector}:{}),...(v.center?{center:true as const}:{}),...(typeof v.waterFeet==='number'?{waterFeet:v.waterFeet}:{})};
}
/** A single source-reviewed radial displacement. Existing movement geometry,
 * restraint and placement owners settle the path, without spending actions,
 * advancing voluntary movement counters or synthesizing triggers. */
export function nativePrimitiveForcedMovement(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,g:Pick<StrikeGeometry,'encounter'|'tileMap'>&Partial<Pick<StrikeGeometry,'turnOwnerId'|'nowSeconds'>>,finishPaidArea=false,routeFor?:RouteProvider,center?:{x:number;y:number}):{contract:PrimitiveNativeContract<Combatant[],NativeForcedMovementReview>;mutate:MutationPort<Combatant[]>}{
 function transition(state:readonly Combatant[],action:ActionDefinition,originId:string,recipientId:string,movement:RadialPolicy|PathPolicy,settling=false,roll?:DieRoller){
  const origin=state.find(a=>a.id===originId),recipient=state.find(a=>a.id===recipientId);
  const authored='pathBinding' in movement;
  if(!recipient||originId===recipientId&&!('center' in movement)||new Set(state.map(a=>a.id)).size!==state.length||
     (authored?!!origin||action.source.kind!=='hazard'||!routeFor:!origin)||
     (!settling||!finishPaidArea)&&origin?.defeated||!settling&&recipient.defeated)throw Error('Invalid forced movement recipient');
  // An earlier leaf of the same settled transaction (such as critical damage)
  // may have defeated the recipient; there is then nothing left to displace.
  if(recipient.defeated)return {state:[...state],distanceFt:0,path:[],hits:[]};
  if(!eligible(state,originId,recipientId,action.source))throw Error('Invalid forced movement recipient');
  const route=authored?routeFor!(state,originId,recipientId,action.source,movement.endpoint):undefined;
  if(authored&&!route)throw Error('Source-owned route unavailable');
  const radial=(m:RadialPolicy,feet:number,waterOnly=false)=>settleRadialForcedMovement(state,originId,recipientId,{direction:m.direction,feet,...(m.center?{center:true as const}:{})},g.encounter,g.tileMap,{...(m.vector?{vector:m.vector}:{}),...(m.center&&center?{center}:{}),...(waterOnly?{waterOnly}:{})});
  // In the water it goes farther, as far as the water does; over ground, the ordinary distance.
  const swept=!authored&&movement.waterFeet!==undefined&&waterFootprint(recipient,g.tileMap)?radial(movement,movement.waterFeet,true):undefined;
  const plain=authored?settleAuthoredForcedMovement(state,recipientId,route!,g.encounter,g.tileMap):radial(movement,movement.feet);
  const result=swept?.status==='moved'&&(plain.status!=='moved'||swept.distanceFt>plain.distanceFt)?swept:plain;
  if(result.status==='manual'||result.status==='absent')throw Error(result.reason??'Forced movement requires adjudication');
  const path=result.path??[];
  return mayTouchForced(state)?settleForcedTerrainContacts(('startState' in result&&result.startState)||state,recipientId,path,g,roll):{state:result.state,distanceFt:result.distanceFt,path,hits:[]};
 }
 function invocation(state:readonly Combatant[],v:EffectInvocation,settling=false,roll?:DieRoller){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id),movement=policy(v.effect.data);
  if(!movement||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Unbound forced movement invocation');
  return {instance,originId:context.actorId,targetId:v.targetId,result:transition(state,action,context.actorId,v.targetId,movement,settling,roll)};
 }
 return {contract:{fanout:'independent',handler:{type,targetScoped:true,
  validate(state,v){try{invocation(state,v);return [];}catch(e){return [{code:'primitive-movement-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const dice:{sides:number;value:number}[]=[];
   const {instance,originId,targetId,result}=invocation(state,v,true,sides=>{const value=checkedDie(dieRollerFromRandom(random),sides);dice.push({sides,value});return value;});
   const evidence:Record<string,Json>=result.hits.length?{terrain:{path:json(result.path),dice:json(dice),hits:json(result.hits)}}:{};
   const events:RuleEvent[]=[];
   for(const [i,hit] of result.hits.entries()){
    const event={transactionId:instance.rootId,actorId:originId,actionId:instance.actionId,instance,targetIds:[hit.recipientId??targetId]};
    if(hit.check)events.push({...event,id:v.occurrenceId+':terrain-save:'+i,type:'check.degree',data:{...hit.check,grantId:hit.grantId}});
    events.push({...event,id:v.occurrenceId+':terrain-damage:'+i,type:'damage.after',data:{amount:hit.amount,hpLost:hit.hpLost,damageType:hit.damageType,grantId:hit.grantId}});
   }
   return {status:'continue',events,trace:[],changes:[{id:v.occurrenceId+':move',type,entityId:targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,distanceFt:result.distanceFt,...('pathBinding' in policy(v.effect.data)!?{path:json(result.path)}:{}),...evidence}}]};
  }
 },bind(op,_review,authority){
  const movement=policy(op.data);
  if(!authority?.ordinaryForcedMovement||!movement)return {ok:false,reason:'Reviewed forced displacement required'};
  if('center' in movement&&!center)return {ok:false,reason:'The center of the placed area is required'};
  if('pathBinding' in movement&&(!routeFor||_review.action.source.kind!=='hazard'||authority.reviewedEndpoint!==movement.endpoint))return {ok:false,reason:'Independently reviewed environmental route authority required'};
  return {ok:true,data:op.data};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','distanceFt',...(Object.hasOwn(d,'path')?['path']:[]),...(Object.hasOwn(d,'terrain')?['terrain']:[])])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||typeof d.distanceFt!=='number'||!Number.isSafeInteger(d.distanceFt)||d.distanceFt<0)throw Error('Invalid movement receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type),movement=policy(effect?.data);
  if(!action||!effect||!movement||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,change.entityId])+':move')throw Error('Unbound movement receipt');
  const evidence=d.terrain;
  if(evidence!==undefined&&(!exact(evidence,['path','dice','hits'])||!Array.isArray(evidence.dice)))throw Error('Invalid forced terrain evidence');
  const dice=isRecord(evidence)&&Array.isArray(evidence.dice)?evidence.dice:[];let i=0;
  const result=transition(state,action,String(d.originId),change.entityId,movement,true,sides=>{const die=dice[i++];if(!exact(die,['sides','value'])||die.sides!==sides||typeof die.value!=='number')throw Error('Invalid forced terrain replay die');return checkedDie(()=>die.value as number,sides);});
  if(i!==dice.length||(result.hits.length>0)!==(evidence!==undefined)||evidence!==undefined&&!equalJson(json({path:result.path,dice,hits:result.hits}),evidence))throw Error('Forced terrain receipt mismatch');
  if(result.distanceFt!==d.distanceFt||('pathBinding' in movement?!equalJson(json(result.path),d.path):Object.hasOwn(d,'path')))throw Error('Forced movement evidence mismatch');
  return result.state;
 }};
}
