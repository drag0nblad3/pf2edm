import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {illuminationCondition,illuminationGrant,LIGHT_SOURCE} from './illumination';

const type='primitive.native-illumination';
const keys=['recipient','brightRadiusFt','dimRadiusFt','magical','lifetime','maxActivePerOrigin'];
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid illumination evidence');return v;};
export interface NativeIlluminationReview {readonly ordinaryIllumination:true;readonly castRank:number;readonly recoveryDC?:number}
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
interface Input {brightRadiusFt:number;dimRadiusFt:number;maxActivePerOrigin:number;counteract?:{rank:number;dc:number}}
function input(d:unknown,bound=false):Input|undefined{
 if(!exact(d,bound?[...keys,'counteract']:keys)||d.recipient!=='recipient'||d.magical!==true||d.lifetime!=='until-daily-preparations'||
   ![d.brightRadiusFt,d.dimRadiusFt,d.maxActivePerOrigin].every(n=>Number.isSafeInteger(n)&&Number(n)>0))return;
 const result:Input={brightRadiusFt:Number(d.brightRadiusFt),dimRadiusFt:Number(d.dimRadiusFt),maxActivePerOrigin:Number(d.maxActivePerOrigin)};
 if(!bound)return result;
 const proof=d.counteract;
 if(!exact(proof,['rank','dc'])||typeof proof.rank!=='number'||!Number.isSafeInteger(proof.rank)||proof.rank<1||proof.rank>10||typeof proof.dc!=='number'||!Number.isSafeInteger(proof.dc)||proof.dc<=0||result.brightRadiusFt!==(proof.rank>=4?60:20)||result.dimRadiusFt!==2*result.brightRadiusFt)return;
 return {...result,counteract:{rank:proof.rank,dc:proof.dc}};
}
/** Recasting onto the same bearer reuses this identity and replaces that emitter. */
export const illuminationApplicationId=(originId:string,bearerId:string,sourceId:string)=>JSON.stringify([originId,bearerId,sourceId]);
/** Attach a source-owned magical light emitter to a willing creature. The
 * emitter is the shared Illumination grant (illumination.ts): lighting is
 * projected from the bearer's live position, and persistence and the daily
 * preparation lifecycle are owned there. Radii, lifetime and the per-origin
 * cap are reviewed source data, not code. An unattached, free-floating
 * emitter has no bearer and is not expressible by this leaf. */
export function nativePrimitiveIllumination(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible):{contract:PrimitiveNativeContract<Combatant[],NativeIlluminationReview>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],action:ActionDefinition,data:unknown,originId:string,targetId:string){
  const i=input(data,true),origin=state.find(a=>a.id===originId),bearer=state.find(a=>a.id===targetId);
  if(!i||!origin||!bearer||new Set(state.map(a=>a.id)).size!==state.length||!eligible(state,originId,targetId,action.source))throw Error('Invalid illumination recipient');
  if(bearer.defeated||bearer.side!==origin.side)throw Error('The light attaches only to a willing allied creature');
  const applicationId=illuminationApplicationId(originId,targetId,action.source.id);
  const owned=state.flatMap(a=>a.conditions.filter(c=>{const g=illuminationGrant(c);return g?.sourceId===action.source.id&&g.ownerId===originId&&c.applicationId!==applicationId;}));
  if(owned.length>=i.maxActivePerOrigin)throw Error('The caster already has the maximum number of these lights active');
  const condition=illuminationCondition({sourceId:action.source.id,ownerId:originId,brightRadiusFt:i.brightRadiusFt,dimRadiusFt:i.dimRadiusFt,magical:true,untilDailyPreparations:true,counteract:i.counteract},applicationId);
  return state.map(a=>{
   const kept=a.conditions.filter(c=>c.applicationId!==applicationId);
   return a.id===targetId?{...a,conditions:[...kept,condition]}:kept.length===a.conditions.length?a:{...a,conditions:kept};
  });
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Invalid illumination invocation');
  settle(state,action,v.effect.data,context.actorId,v.targetId);
  return {instance,originId:context.actorId,targetId:v.targetId};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-illumination-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,originId,targetId}=invoke(state,v);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':illumination',type,entityId:targetId,source:v.action.definition.source,
    data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,targetId}}]};
  }
 },bind(op,review,authority){
  if(!authority?.ordinaryIllumination||review.action.source.id!==LIGHT_SOURCE||op.scope!=='target'||!input(op.data))return {ok:false,reason:'Illumination requires one reviewed recipient and reviewed radii'};
  // Bind original cast evidence from the authoritative spell transaction, never from raw source steps or the later bearer.
  const rank=authority.castRank,dc=authority.recoveryDC;
  if(typeof dc!=='number'||!Number.isSafeInteger(dc)||dc<=0)return {ok:false,reason:'Illumination requires the original spell DC'};
  const data={...op.data,counteract:{rank,dc}};
  return input(data,true)?{ok:true,data}:{ok:false,reason:'Invalid original Light cast profile'};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','targetId'])||![d.actionId,d.effectId,d.transactionId,d.originId,d.targetId].every(isNonemptyString)||change.entityId!==d.targetId)throw Error('Invalid illumination receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.targetId])+':illumination')throw Error('Unbound illumination receipt');
  return settle(state,action,effect.data,String(d.originId),String(d.targetId));
 }};
}
