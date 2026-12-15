import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import type {AttackWard} from './attackWard';

const type='primitive.native-attack-ward';
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid ward evidence');return v;};
export interface NativeAttackWardReview {readonly ordinaryAttackWard:true;readonly castRank:number}
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
function input(raw:unknown){
 const d=isRecord(raw)&&Object.hasOwn(raw,'rank')?Object.fromEntries(Object.entries(raw).filter(([k])=>k!=='rank')):raw;
 if(!exact(d,['recipient','save','durationRounds'])||d.recipient!=='recipient'||d.save!=='will'||!Number.isSafeInteger(d.durationRounds)||Number(d.durationRounds)<1||Number(d.durationRounds)>100)return;
 return {save:'will' as const,durationRounds:Number(d.durationRounds)};
}
/** Ward one creature: attackers must save against the caster's spell DC
 * (attackWard.ts owns the save, turn memory and hostile-action ending).
 * A new ward from the same caster replaces the old one. */
export function nativePrimitiveAttackWard(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,dc:(state:readonly Combatant[],originId:string)=>number|undefined):{contract:PrimitiveNativeContract<Combatant[],NativeAttackWardReview>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],action:ActionDefinition,data:unknown,originId:string,targetId:string,applicationId:string,rank:number){
  const i=input(data),origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId),wardDC=dc(state,originId);
  if(!i||!origin||!target||origin.defeated||target.defeated||new Set(state.map(a=>a.id)).size!==state.length||!eligible(state,originId,targetId,action.source))throw Error('Invalid ward recipient');
  if(!Number.isSafeInteger(wardDC)||wardDC!<=0)throw Error('Ward DC unavailable');
  const ward:AttackWard={save:i.save,dc:wardDC!,rank,traits:(action.traits.spell??[]).map(t=>t.id),casterId:originId,casterLevel:origin.level,barred:[]};
  const condition:ConditionInstance={name:'Sanctuary',sourceId:originId,applicationId,attackWard:ward,durationRounds:i.durationRounds,expiresOnId:originId,expiresAt:'start'};
  // Same-name spell effects don't stack: the newest ward replaces older ones.
  return state.map(a=>a.id===targetId?{...a,conditions:[...a.conditions.filter(c=>!c.attackWard),condition]}:a);
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation,rank:number){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Invalid ward invocation');
  settle(state,action,v.effect.data,context.actorId,v.targetId,instance.rootId,rank);
  return {instance,originId:context.actorId,targetId:v.targetId};
 }
 const rankOf=(d:unknown)=>isRecord(d)&&Number.isSafeInteger(d.rank)?Number(d.rank):NaN;
 return {contract:{maxPlanOccurrences:1,handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v,rankOf(v.effect.data));return [];}catch(e){return [{code:'primitive-attack-ward-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,originId,targetId}=invoke(state,v,rankOf(v.effect.data));
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':attack-ward',type,entityId:targetId,source:v.action.definition.source,
    data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,targetId}}]};
  }
 },bind(op,_review,authority){
  const i=input(op.data);
  if(!authority?.ordinaryAttackWard||op.scope!=='target'||!i||!Number.isSafeInteger(authority.castRank))return {ok:false,reason:'Attack ward requires one recipient and a spell DC'};
  return {ok:true,data:{...i,recipient:'recipient',rank:authority.castRank}};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','targetId'])||![d.actionId,d.effectId,d.transactionId,d.originId,d.targetId].every(isNonemptyString)||change.entityId!==d.targetId)throw Error('Invalid ward receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.targetId])+':attack-ward')throw Error('Unbound ward receipt');
  return settle(state,action,effect.data,String(d.originId),String(d.targetId),String(d.transactionId),rankOf(effect.data));
 }};
}
