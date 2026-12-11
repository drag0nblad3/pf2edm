import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import type {StrikeGeometry} from './atomicStrike';
import {planRayLightCounteract,settleRayLightCounteract} from './lightCounteract';

export const LIGHT_COUNTERACT_CHANGE='primitive.native-light-counteract';
export interface NativeLightCounteractReview{ordinaryLightCounteract?:true}
const json=(x:unknown):Json=>{if(!isJson(x))throw Error('Invalid light counteract receipt');return x;};
const exact=(x:unknown,keys:string[]):x is Record<string,unknown>=>isRecord(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const valid=(x:unknown)=>exact(x,['geometry'])&&x.geometry==='ray';
export function nativePrimitiveLightCounteract(lookup:(id:string)=>ActionDefinition|undefined,g:Pick<StrikeGeometry,'lightSources'|'tileMap'>,rank:number,modifier:(origin:Combatant)=>number|undefined):{contract:PrimitiveNativeContract<Combatant[],NativeLightCounteractReview>;mutate:MutationPort<Combatant[]>}{
 function plan(state:readonly Combatant[],originId:string,targetId:string){
  const origin=state.find(a=>a.id===originId&&!a.defeated),target=state.find(a=>a.id===targetId);
  if(!origin||!target||originId===targetId||new Set(state.map(a=>a.id)).size!==state.length)throw Error('Invalid light counteract scope');
  const bonus=modifier(origin);
  if(typeof bonus!=='number'||!Number.isSafeInteger(bonus))throw Error('Unbound counteract statistic');
  return {targets:planRayLightCounteract(state,origin,target,g.lightSources,g.tileMap),bonus};
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,c=v.action.context,i=c.instance,registered=lookup(action.id);
  if(!i||i.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!c.targetIds.includes(v.targetId)||!valid(v.effect.data))throw Error('Unbound light counteract invocation');
  return {instance:i,originId:c.actorId,targetId:v.targetId,...plan(state,c.actorId,v.targetId)};
 }
 return {contract:{maxPlanOccurrences:1,independentOfEmptyOutcome:true,handler:{type:LIGHT_COUNTERACT_CHANGE,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'light-counteract-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const {instance,originId,targetId,targets,bonus}=invoke(state,v);
   const result=settleRayLightCounteract(state,targets,rank,bonus,dieRollerFromRandom(random));
   return {status:'continue',trace:[],events:result.outcomes.map((o,i)=>({id:v.occurrenceId+':counteract:'+i,type:'check.degree' as const,transactionId:instance.rootId,actorId:originId,actionId:instance.actionId,instance,targetIds:[o.bearerId],data:{kind:'counteract',...o}})),changes:result.outcomes.length?[{id:v.occurrenceId+':counteract',type:LIGHT_COUNTERACT_CHANGE,entityId:targetId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,outcomes:json(result.outcomes)}}]:[]};
  }
 },bind(op,review,authority){return authority?.ordinaryLightCounteract===true&&review.action.source.kind==='spell'&&op.scope==='target'&&valid(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Missing reviewed light counteract authority'};}},
 mutate(state,change){
  const d=change.data;
  if(change.type!==LIGHT_COUNTERACT_CHANGE||!exact(d,['actionId','effectId','transactionId','originId','outcomes'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||!Array.isArray(d.outcomes)||!d.outcomes.length)throw Error('Invalid light counteract receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===LIGHT_COUNTERACT_CHANGE);
  if(!action||!effect||!valid(effect.data)||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,change.entityId])+':counteract')throw Error('Unbound counteract receipt identity');
  const {targets,bonus}=plan(state,String(d.originId),change.entityId);const tape=d.outcomes;let i=0;
  const die:DieRoller=sides=>{const record=tape[i++];if(!isRecord(record)||typeof record.natural!=='number')throw Error('Missing counteract die');return checkedDie(()=>record.natural as number,sides);};
  const result=settleRayLightCounteract(state,targets,rank,bonus,die);
  if(i!==tape.length||!equalJson(json(result.outcomes),d.outcomes))throw Error('Counteract evidence mismatch');
  return result.state;
 }};
}
