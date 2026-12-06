import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {applyCombatHealing} from './combatHealing';

const type='primitive.native-healing';
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid healing evidence');return v;};
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
// The existing reviewed additive grammar rejects silent dice clamping.
const literal=isReviewedAmountFormula;
export interface NativeHealingReview{
 readonly magical:boolean;
 readonly rollPolicy:'individual';
 /** This policy must come from reviewed source/target authority, not UI input. */
 readonly ordinaryHealing:true;
}
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>boolean;
/** Native handler and mutation replay for one leaf kind. The action owner
 * supplies the registered definition lookup and actual target eligibility.
 * Supports literal amounts and dice only; vitality/void choice, recurring
 * stacking, linked-target fanout and source-listed values remain blocked. */
export function nativePrimitiveHealing(lookup:(actionId:string)=>ActionDefinition|undefined,eligible:Eligible):{contract:PrimitiveNativeContract<Combatant[],NativeHealingReview>;mutate:MutationPort<Combatant[]>}{
 const policy=(v:unknown)=>exact(v,['recipient','formula','magical'])&&['origin','recipient'].includes(String(v.recipient))&&(literal(v.formula)||v.formula===null)&&typeof v.magical==='boolean'?{recipient:v.recipient as 'origin'|'recipient',formula:v.formula,magical:v.magical}:undefined;
 function target(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource){
  const origin=state.find(a=>a.id===originId),recipient=state.find(a=>a.id===recipientId);
  if(new Set(state.map(a=>a.id)).size!==state.length||!origin||!recipient||origin.defeated||recipient.defeated||!eligible(state,originId,recipientId,source))
   throw Error('Unbound native healing recipient');
  return recipient;
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const data=policy(v.effect.data),context=v.action.context,instance=context.instance;
  const registered=lookup(v.action.definition.id);
  if(!data||(data.formula===null)!==!!v.effect.read||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(v.action.definition))||
   data.recipient==='recipient'&&(v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))||data.recipient==='origin'&&(v.effect.scope==='target'||v.targetId!==undefined))throw Error('Invalid healing invocation');
  const recipientId=data.recipient==='origin'?context.actorId:v.targetId!;
  target(state,context.actorId,recipientId,context.source);
  return {data,recipientId,instance};
 }
 function amount(formula:string,roll:DieRoller){
  const dice:{sides:number;value:number}[]=[];
  const total=rollReviewedFormula(formula,sides=>{const value=checkedDie(roll,sides);dice.push({sides,value});return value;});
  return {total,dice};
 }
 const handler:PrimitiveNativeContract<Combatant[],NativeHealingReview>['handler']={
  type,targetScoped:true,numericInput:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-healing-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const {data,recipientId,instance}=invoke(state,v);
   const prior=v.inputValue;
   if(data.formula===null&&(typeof prior!=='number'||!Number.isSafeInteger(prior)||prior<0))throw Error('Missing native healing input');
   const rolled=data.formula===null?{total:prior!,dice:[]}:amount(data.formula,dieRollerFromRandom(random));
   const result=applyCombatHealing([...state],recipientId,rolled.total,{magical:data.magical});
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':heal',type,entityId:recipientId,source:v.action.definition.source,
    data:{actionId:v.action.definition.id,effectId:v.effect.id,transactionId:instance.rootId,originId:v.action.context.actorId,amount:rolled.total,dice:json(rolled.dice),restored:result.restored,recoveredFromDying:result.recoveredFromDying}}]};
  }
 };
 return {contract:{
  handler,fanout:'independent',
  bind(op,_review,authority){
   const d=op.data;
   if(authority?.ordinaryHealing===true&&authority.rollPolicy==='individual'&&typeof authority.magical==='boolean'&&
    exact(d,['recipient','value','valueOutput','producerId'])&&['origin','recipient'].includes(String(d.recipient))&&
    exact(d.value,['kind'])&&((d.value.kind==='prior-damage'&&d.valueOutput==='damage')||(d.value.kind==='prior-hp-lost'&&d.valueOutput==='hp-lost'))&&isNonemptyString(d.producerId))
     return {ok:true,data:{recipient:d.recipient as string,formula:null,magical:authority.magical}};
   if(!authority||authority.ordinaryHealing!==true||authority.rollPolicy!=='individual'||typeof authority.magical!=='boolean'||
    !exact(d,['recipient','value'])||!['origin','recipient'].includes(String(d.recipient))||
    !exact(d.value,['kind','formula'])||d.value.kind!=='formula'||!literal(d.value.formula))
     return {ok:false,reason:'Only independently reviewed ordinary literal/formula healing supported'};
   return {ok:true,data:{recipient:d.recipient as string,formula:d.value.formula,magical:authority.magical}};
  }
 },mutate(state,change:StateChange){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','amount','dice','restored','recoveredFromDying'])||
   ![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||!Array.isArray(d.dice))throw Error('Invalid native healing change');
  const action=lookup(d.actionId as string),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type),data=policy(effect?.data);
  if(!action||!effect||!data||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify(effect.scope==='target'?[d.transactionId,d.effectId,change.entityId]:[d.transactionId,d.effectId])+':heal'||
   data.recipient==='origin'&&d.originId!==change.entityId)throw Error('Unbound healing change identity');
  target(state,d.originId as string,change.entityId,change.source);
  const dice=d.dice;
  let index=0;
  if((data.formula===null)!==!!effect.read||data.formula===null&&(typeof d.amount!=='number'||!Number.isSafeInteger(d.amount)||d.amount<0))throw Error('Invalid native healing input evidence');
  const rolled=data.formula===null?{total:d.amount as number,dice:[]}:amount(data.formula,sides=>{
   const die=dice[index++];
   if(!exact(die,['sides','value'])||die.sides!==sides||typeof die.value!=='number')throw Error('Invalid healing replay die');
   return die.value;
  });
  if(index!==dice.length||rolled.total!==d.amount)throw Error('Healing roll evidence mismatch');
  const result=applyCombatHealing([...state],change.entityId,rolled.total,{magical:data.magical});
  if(result.restored!==d.restored||result.recoveredFromDying!==d.recoveredFromDying)throw Error('Healing settlement evidence mismatch');
  return result.state;
 }};
}
