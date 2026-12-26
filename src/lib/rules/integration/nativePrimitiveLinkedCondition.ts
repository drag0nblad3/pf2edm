import type {Combatant,ConditionInstance,ConditionName,SaveKey} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {startTurnSustainClock} from '../effects/durations';
import {applyCombatHealing} from './combatHealing';
import {settleCombatHpLoss} from './dyingState';
import {isReviewedAmountFormula} from './reviewedPrimitiveValues';
import {CLASS_STANCES,type ClassStanceName} from '../../earlyClassFeatures';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {actionEffectTargeting,explicitEffectTraitImmunities} from './creatureImmunity';

export const LINKED_CONDITION_CHANGE='primitive.native-linked-condition';
export interface NativeLinkedConditionReview {readonly ordinaryLinkedCondition:true}
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid linked condition evidence');return v;};
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const count=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0;
/** A benefit that ties its recipient to one other creature.
 * 'foe-ward': a status bonus to AC and saves against one chosen enemy (Forbidding Ward).
 * 'pain-link': at the cast and at the start of each of the caster's turns, Hit
 * Points pass from the caster to the recipient (Spirit Link).
 * 'against-origin': penalties that count only against the caster: to attack and
 * damage rolls (Charming Push), or to saves against effects with one trait
 * (Appeal to Authority), which a save at the end of each turn can end. */
interface AgainstOrigin {readonly recipient:'recipient';readonly kind:'against-origin';readonly to:'attacks-and-damage'|'saves';readonly type:'status'|'circumstance';readonly value:number;readonly rounds:number;readonly effectTrait?:string;readonly saveEachTurn?:SaveKey}
const against=(d:unknown):d is AgainstOrigin=>isRecord(d)&&d.kind==='against-origin'&&exact(d,['recipient','kind','to','type','value','rounds',...(d.effectTrait===undefined?[]:['effectTrait']),...(d.saveEachTurn===undefined?[]:['saveEachTurn'])])&&d.recipient==='recipient'&&
 (d.to==='attacks-and-damage'||d.to==='saves')&&(d.type==='status'||d.type==='circumstance')&&Number.isSafeInteger(d.value)&&Number(d.value)<0&&count(d.rounds)&&(d.effectTrait===undefined||isNonemptyString(d.effectTrait))&&(d.saveEachTurn===undefined||['fortitude','reflex','will'].includes(String(d.saveEachTurn)));
type Tie={recipient:'recipient';kind:'foe-ward'|'pain-link';value:number;rounds:number;sustained:boolean};
const tie=(d:unknown):d is Tie=>
 exact(d,['recipient','kind','value','rounds','sustained'])&&d.recipient==='recipient'&&(d.kind==='foe-ward'||d.kind==='pain-link')&&count(d.value)&&count(d.rounds)&&typeof d.sustained==='boolean';
/** 'spell-shield': resistance to damage from spells on top of a stance's own. At its end it goes on while that stance does (Conjurer's Countermeasure). */
type SpellShield={recipient:'recipient';kind:'spell-shield';value:number;whileStance:ClassStanceName};
const shield=(d:unknown):d is SpellShield=>exact(d,['recipient','kind','value','whileStance'])&&d.recipient==='recipient'&&d.kind==='spell-shield'&&count(d.value)&&CLASS_STANCES.some(s=>s===d.whileStance);
/** 'cast-wound': damage each time the recipient Casts a Spell, until a turn of theirs without one (Rend Magic). */
type CastWound={recipient:'recipient';kind:'cast-wound';formula:string;type:string;multiplier:1|2;rounds:number};
const wound=(d:unknown):d is CastWound=>exact(d,['recipient','kind','formula','type','multiplier','rounds'])&&d.recipient==='recipient'&&d.kind==='cast-wound'&&isReviewedAmountFormula(d.formula)&&isNonemptyString(d.type)&&(d.multiplier===1||d.multiplier===2)&&count(d.rounds);
const valid=(d:unknown):d is Tie|AgainstOrigin|SpellShield|CastWound=>tie(d)||against(d)||shield(d)||wound(d);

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
export function nativePrimitiveLinkedCondition(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,turnOwnerId:string,foeId?:string,saveDC?:number):{contract:PrimitiveNativeContract<Combatant[],NativeLinkedConditionReview>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],action:ActionDefinition,data:unknown,originId:string,targetId:string,applicationId:string):Combatant[]{
  const origin=state.find(a=>a.id===originId);
  if(!valid(data)||!origin||origin.defeated||!eligible(state,originId,targetId,action.source))throw Error('Invalid linked recipient');
  if(data.kind==='against-origin'){
   const recipient=state.find(a=>a.id===targetId)!,traits=[...new Set([...(action.traits.action??[]),...(action.traits.spell??[]),...(action.traits.effect??[])].map(t=>t.id))].sort();
   if(data.saveEachTurn&&!saveDC)throw Error('A repeated save needs the spell DC');
   if(recipient.defeated||explicitEffectTraitImmunities(recipient,traits,actionEffectTargeting(action),origin).length)return [...state];
   const each={type:data.type,value:data.value,...(data.effectTrait?{anyEffectTraits:[data.effectTrait]}:{})};
   return settleCombatConditionGrants(state,targetId,[{name:action.source.name as ConditionName,vsId:originId,note:origin.name,durationRounds:data.rounds,expiresOnId:originId,expiresAt:'start',effectTraits:traits,
    checkModifiers:data.to==='saves'?(['save','reflex'] as const).map(selector=>({kind:'check' as const,selector,...each})):[{kind:'check',selector:'attack',...each},{kind:'damage',selector:'attack',...each}],
    ...(data.saveEachTurn?{effectSave:{dc:saveDC!,save:data.saveEachTurn,traits,retryEachEnd:true as const}}:{})}],{sourceId:originId,applicationId});
  }
  if(data.kind==='cast-wound'){
   const recipient=state.find(a=>a.id===targetId)!,traits=[...new Set([...(action.traits.action??[]),...(action.traits.spell??[]),...(action.traits.effect??[])].map(t=>t.id))].sort();
   if(recipient.defeated)return [...state];
   return settleCombatConditionGrants(state,targetId,[{name:action.source.name as ConditionName,note:(data.multiplier===2?'double ':'')+data.formula+' '+data.type+' damage each time it Casts a Spell',durationRounds:data.rounds,expiresOnId:originId,expiresAt:'start',effectTraits:traits,
    castWound:{formula:data.formula,type:data.type,multiplier:data.multiplier}}],{sourceId:originId,applicationId});
  }
  // Until the end of the caster's next turn: the turn it is cast on ends first.
  if(data.kind==='spell-shield'){
   const name=action.source.name as ConditionName;
   return state.map(a=>a.id===targetId?{...a,conditions:[...a.conditions.filter(c=>c.name!==name),{name,sourceId:originId,applicationId,spellShield:{value:data.value,whileStance:data.whileStance},durationRounds:originId===turnOwnerId?2:1,expiresOnId:originId,expiresAt:'end' as const}]}:a);
  }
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
 return {contract:{maxPlanOccurrences:1,fanout:'independent',handler:{type:LINKED_CONDITION_CHANGE,targetScoped:true,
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
