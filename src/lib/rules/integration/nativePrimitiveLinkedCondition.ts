import type {Combatant,ConditionInstance,ConditionName} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {startTurnSustainClock} from '../effects/durations';
import {applyCombatHealing} from './combatHealing';
import {settleCombatHpLoss} from './dyingState';

export const LINKED_CONDITION_CHANGE='primitive.native-linked-condition';
export interface NativeLinkedConditionReview {readonly ordinaryLinkedCondition:true}
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid linked condition evidence');return v;};
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const count=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0;
/** A benefit that ties its recipient to one other creature.
 * 'foe-ward': a status bonus to AC and saves against one chosen enemy (Forbidding Ward).
 * 'pain-link': at the cast and at the start of each of the caster's turns, Hit
 * Points pass from the caster to the recipient (Spirit Link). */
const valid=(d:unknown):d is {recipient:'recipient';kind:'foe-ward'|'pain-link';value:number;rounds:number;sustained:boolean}=>
 exact(d,['recipient','kind','value','rounds','sustained'])&&d.recipient==='recipient'&&(d.kind==='foe-ward'||d.kind==='pain-link')&&count(d.value)&&count(d.rounds)&&typeof d.sustained==='boolean';

const isPainLink=(c:ConditionInstance)=>c.painLink===true&&!!c.sourceId;
/** Hit Points move from the caster to the linked creature. It is neither
 * healing magic nor damage, so nothing raises or lowers either side. */
function transfer(state:readonly Combatant[],casterId:string,targetId:string,most:number,turnOwnerId:string):Combatant[]{
 const target=state.find(c=>c.id===targetId),caster=state.find(c=>c.id===casterId);
 if(!target||!caster||caster===target||target.defeated||caster.currentHp<=0)return [...state];
 const healed=applyCombatHealing([...state],targetId,most);
 return healed.restored?settleCombatHpLoss(healed.state,casterId,healed.restored,turnOwnerId).state:healed.state;
}
export const sharesPain=(state:readonly Combatant[],casterId:string)=>state.some(c=>c.conditions.some(k=>isPainLink(k)&&k.sourceId===casterId));
/** The start of a turn: its owner's links pass Hit Points, and end once it has none. */
export function settlePainLinks(state:Combatant[],ownerId:string):Combatant[]{
 if(!sharesPain(state,ownerId))return state;
 let next=state;
 for(const t of state)for(const link of t.conditions)if(isPainLink(link)&&link.sourceId===ownerId)next=transfer(next,ownerId,t.id,link.value??0,ownerId);
 const owner=next.find(c=>c.id===ownerId);
 return owner&&owner.currentHp>0&&!owner.defeated?next:next.map(c=>({...c,conditions:c.conditions.filter(k=>!isPainLink(k)||k.sourceId!==ownerId)}));
}

type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
export function nativePrimitiveLinkedCondition(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,turnOwnerId:string,foeId?:string):{contract:PrimitiveNativeContract<Combatant[],NativeLinkedConditionReview>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],action:ActionDefinition,data:unknown,originId:string,targetId:string,applicationId:string):Combatant[]{
  const origin=state.find(a=>a.id===originId);
  if(!valid(data)||!origin||origin.defeated||!eligible(state,originId,targetId,action.source))throw Error('Invalid linked recipient');
  const foe=data.kind==='foe-ward'?state.find(c=>c.id===foeId&&!c.defeated&&(c.side==='enemy')!==(origin.side==='enemy')):undefined;
  if(data.kind==='foe-ward'&&!foe||data.kind==='pain-link'&&originId===targetId)throw Error('Invalid linked creature');
  const clock=data.sustained?startTurnSustainClock(originId,data.rounds):undefined,bonus={type:'status' as const,value:data.value};
  const condition:ConditionInstance={name:action.source.name as ConditionName,value:data.value,sourceId:originId,applicationId,expiresOnId:originId,dismissibleBy:'source',
   ...(clock?{sustainClock:clock,sustainSourceKind:'spell' as const,durationRounds:clock.remainingEnds,expiresAt:'end' as const}:{durationRounds:data.rounds,expiresAt:'start' as const}),
   ...(foe?{vsId:foe.id,note:foe.name,checkModifiers:[{kind:'dc' as const,selector:'ac' as const,...bonus},{kind:'check' as const,selector:'save' as const,...bonus},{kind:'check' as const,selector:'reflex' as const,...bonus}]}:{painLink:true as const})};
  // A second casting on the same creature by the same caster replaces the first.
  const next=state.map(a=>a.id===targetId?{...a,conditions:[...a.conditions.filter(c=>c.name!==condition.name||c.sourceId!==originId),condition]}:a);
  return foe?next:transfer(next,originId,targetId,data.value,turnOwnerId);
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Invalid linked condition invocation');
  settle(state,action,v.effect.data,context.actorId,v.targetId,instance.rootId);
  return {instance,originId:context.actorId,targetId:v.targetId};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type:LINKED_CONDITION_CHANGE,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-linked-condition-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,originId,targetId}=invoke(state,v);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':linked',type:LINKED_CONDITION_CHANGE,entityId:targetId,source:v.action.definition.source,
    data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,targetId}}]};
  }
 },bind(op,_review,authority){return authority?.ordinaryLinkedCondition&&op.scope==='target'&&valid(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Linked condition requires one recipient'};}},
 mutate(state,change){
  const d=change.data;
  if(change.type!==LINKED_CONDITION_CHANGE||!exact(d,['actionId','effectId','transactionId','originId','targetId'])||!Object.values(d).every(isNonemptyString)||change.entityId!==d.targetId)throw Error('Invalid linked condition receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===LINKED_CONDITION_CHANGE);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.targetId])+':linked')throw Error('Unbound linked condition receipt');
  return settle(state,action,effect.data,String(d.originId),String(d.targetId),String(d.transactionId));
 }};
}
