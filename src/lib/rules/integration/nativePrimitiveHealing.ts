import {castDivine} from './divineHealing';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {bindReviewedNumericValue,isReviewedAmountFormula,rollReviewedFormula,type ReviewedValueScope} from './reviewedPrimitiveValues';
import {applyCombatHealing} from './combatHealing';
import {vitalityEffectMode,type VitalityPolarity} from '../../spellEffects';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {refreshScopedEffect} from '../effects/sourceScopedEffects';
import {ACCELERATING_TOUCH_SOURCE} from '../combat/l4StatusSpeedModifiers';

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
 /** Independently approved source-instance numeric amount policy. */
 readonly sourceListedAmount?:true;
 readonly sharedHealing?:true;
 /** Optional physiology requirement supplied only by reviewed source authority. */
 readonly healingPolarity?:VitalityPolarity;
}
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>boolean;
export interface NativeHealingValueIdentity {
 readonly rootId:string;readonly action:ActionDefinition;readonly effectId:string;readonly originId:string;readonly recipientId:string;
}
export type NativeHealingValueScope=(state:readonly Combatant[],identity:NativeHealingValueIdentity)=>ReviewedValueScope|undefined;
/** Native handler and mutation replay for one leaf kind. The action owner
 * supplies the registered definition lookup and actual target eligibility.
 * Literal amounts, prior numeric receipts and reviewed instance fact
 * bindings share the same settlement. Typed healing validates physiology on
 * preflight and replay; willingness and targeting remain with the owner. */
export function nativePrimitiveHealing(lookup:(actionId:string)=>ActionDefinition|undefined,eligible:Eligible,valueScope?:NativeHealingValueScope,formulaBonus?:(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>number,formulaTransform?:(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource,formula:string)=>string,nowSeconds?:number):{contract:PrimitiveNativeContract<Combatant[],NativeHealingReview>;mutate:MutationPort<Combatant[]>}{
 const policy=(v:unknown)=>{
  if(!isRecord(v)||!['origin','recipient'].includes(String(v.recipient))||typeof v.magical!=='boolean')return;
  const polarity=v.healingPolarity;
  if(Object.hasOwn(v,'healingPolarity')&&polarity!=='vitality'&&polarity!=='void')return;
  const preserve=v.recoveryPolicy==='preserve-wounded';
  if(Object.hasOwn(v,'recoveryPolicy')&&(!preserve||!literal(v.formula)))return;
  const keys=['recipient','magical',...(polarity?['healingPolarity']:[]),...(preserve?['recoveryPolicy']:[])];
  const base={recipient:v.recipient as 'origin'|'recipient',magical:v.magical,healingPolarity:polarity as VitalityPolarity|undefined,preserveWoundedOnRecovery:preserve};
  if(exact(v,[...keys,'formula'])&&(literal(v.formula)||v.formula===null))
   return {...base,formula:v.formula,listed:false as const,shared:false as const};
  if(exact(v,[...keys,'valueBinding'])&&v.valueBinding==='source-instance-listed-value')
   return {...base,formula:null,listed:true as const,shared:false as const};
  if(exact(v,[...keys,'valueBinding'])&&v.valueBinding==='prior-shared-roll')return {...base,formula:null,listed:false as const,shared:true as const};
 };
 function listedAmount(state:readonly Combatant[],identity:NativeHealingValueIdentity):number{
  const scope=valueScope?.(state,identity),c=scope?.runtime.context,instance=c?.instance;
  if(!scope||!c||!instance||instance.mode!=='ordinary'||instance.id!==identity.rootId||instance.rootId!==identity.rootId||
   instance.actorId!==identity.originId||instance.actionId!==identity.action.id||
   c.actorId!==identity.originId||c.actionId!==identity.action.id||!c.targetIds.includes(identity.recipientId)||
   !equalJson(json(c.source),json(identity.action.source)))
   throw Error('Unbound native healing instance value scope');
  const result=bindReviewedNumericValue({kind:'binding',name:'source-instance-listed-value'},scope);
  if(!result.ok||!Number.isSafeInteger(result.value)||result.value<0)throw Error('Unbound or invalid native healing amount');
  return result.value;
 }
 function target(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource,polarity?:VitalityPolarity){
  const origin=state.find(a=>a.id===originId),recipient=state.find(a=>a.id===recipientId);
  if(new Set(state.map(a=>a.id)).size!==state.length||!origin||!recipient||origin.defeated||recipient.mergedFamiliar||recipient.immunities?.includes('healing')||recipient.defeated||!eligible(state,originId,recipientId,source))
   throw Error('Unbound native healing recipient');
  if(polarity&&vitalityEffectMode(polarity,recipient,true)!=='heal')throw Error('Recipient physiology incompatible with reviewed healing polarity');
  return recipient;
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const data=policy(v.effect.data),context=v.action.context,instance=context.instance;
  const registered=lookup(v.action.definition.id);
  if(!data||(data.formula===null&&!data.listed)!==!!v.effect.read||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(v.action.definition))||
   data.recipient==='recipient'&&(v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))||data.recipient==='origin'&&(v.effect.scope==='target'||v.targetId!==undefined))throw Error('Invalid healing invocation');
  const recipientId=data.recipient==='origin'?context.actorId:v.targetId!;
  target(state,context.actorId,recipientId,context.source,data.healingPolarity);
  const listed=data.listed?listedAmount(state,{rootId:instance.rootId,action:v.action.definition,effectId:v.effect.id,originId:context.actorId,recipientId}):undefined;
  return {data,recipientId,instance,listed};
 }
 function bonus(state:readonly Combatant[],origin:string,recipient:string,source:RuleSource){
  const n=formulaBonus?.(state,origin,recipient,source)??0;if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid healing bonus');return n;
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
   const {data,recipientId,instance,listed}=invoke(state,v);
   const prior=data.listed?listed:v.inputValue;
   if(data.formula===null&&(typeof prior!=='number'||!Number.isSafeInteger(prior)||prior<0))throw Error('Missing native healing input');
   const rolled=data.formula===null?{total:prior!,dice:[]}:amount(formulaTransform?.(state,v.action.context.actorId,recipientId,v.action.definition.source,data.formula)??data.formula,dieRollerFromRandom(random));
   if(data.formula!==null||data.shared)rolled.total+=bonus(state,v.action.context.actorId,recipientId,v.action.definition.source);
   const result=applyCombatHealing([...state],recipientId,rolled.total,{nowSeconds,divine:castDivine(state.find(a=>a.id===v.action.context.actorId)),magical:data.magical,preserveWoundedOnRecovery:data.preserveWoundedOnRecovery,healingPolarity:data.healingPolarity??(v.action.definition.traits.spell?.some(t=>t.id==='vitality')?'vitality':undefined)});
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':heal',type,entityId:recipientId,source:v.action.definition.source,
    data:{actionId:v.action.definition.id,effectId:v.effect.id,transactionId:instance.rootId,originId:v.action.context.actorId,amount:rolled.total,...(data.shared?{sharedBase:prior!}:{}),dice:json(rolled.dice),restored:result.restored,recoveredFromDying:result.recoveredFromDying}}]};
  }
 };
 return {contract:{
  handler,fanout:'independent',
  bind(op,_review,authority):{ok:true;data:Readonly<Record<string,Json>>}|{ok:false;reason:string}{
   const d=op.data;
   const preserve=d.recoveryPolicy==='preserve-wounded';
   const polarity=authority?.healingPolarity;
   if(polarity!==undefined&&polarity!=='vitality'&&polarity!=='void')return {ok:false,reason:'Invalid reviewed healing polarity'};
   const typed:Record<string,Json>=polarity?{healingPolarity:polarity}:{};
   if(authority?.ordinaryHealing===true&&authority.sharedHealing===true&&authority.rollPolicy==='individual'&&typeof authority.magical==='boolean'&&
    exact(d,['recipient','value','valueOutput','producerId'])&&d.recipient==='recipient'&&exact(d.value,['kind'])&&d.value.kind==='prior-shared-roll'&&d.valueOutput==='rolled-amount'&&isNonemptyString(d.producerId))return {ok:true,data:{recipient:'recipient',valueBinding:'prior-shared-roll',magical:authority.magical,...typed}};
   if(authority?.ordinaryHealing===true&&authority.rollPolicy==='individual'&&typeof authority.magical==='boolean'&&
    exact(d,['recipient','value','valueOutput','producerId'])&&['origin','recipient'].includes(String(d.recipient))&&
    exact(d.value,['kind'])&&((d.value.kind==='prior-damage'&&d.valueOutput==='damage')||(d.value.kind==='prior-hp-lost'&&d.valueOutput==='hp-lost'))&&isNonemptyString(d.producerId))
     return {ok:true,data:{recipient:d.recipient as string,formula:null,magical:authority.magical,...typed}};
   if(authority?.ordinaryHealing===true&&authority.rollPolicy==='individual'&&typeof authority.magical==='boolean'&&authority.sourceListedAmount===true&&valueScope&&
    exact(d,['recipient','value'])&&['origin','recipient'].includes(String(d.recipient))&&exact(d.value,['kind'])&&d.value.kind==='source-instance-listed-value')
     return {ok:true,data:{recipient:d.recipient as string,valueBinding:'source-instance-listed-value',magical:authority.magical,...typed}};
   if(!authority||authority.ordinaryHealing!==true||authority.rollPolicy!=='individual'||typeof authority.magical!=='boolean'||
    !(exact(d,['recipient','value'])||exact(d,['recipient','value','recoveryPolicy'])&&preserve)||!['origin','recipient'].includes(String(d.recipient))||
    !exact(d.value,['kind','formula'])||d.value.kind!=='formula'||!literal(d.value.formula))
     return {ok:false,reason:'Only independently reviewed ordinary literal/formula healing supported'};
   return {ok:true,data:{recipient:d.recipient as string,formula:d.value.formula,magical:authority.magical,...typed,...(preserve?{recoveryPolicy:'preserve-wounded'}:{})}};
  }
 },mutate(state,change:StateChange){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','amount','dice','restored','recoveredFromDying',...(Object.hasOwn(d,'sharedBase')?['sharedBase']:[])])||
   ![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||!Array.isArray(d.dice))throw Error('Invalid native healing change');
  const action=lookup(d.actionId as string),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type),data=policy(effect?.data);
  if(!action||!effect||!data||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify(effect.scope==='target'?[d.transactionId,d.effectId,change.entityId]:[d.transactionId,d.effectId])+':heal'||
   data.recipient==='origin'&&d.originId!==change.entityId)throw Error('Unbound healing change identity');
  target(state,d.originId as string,change.entityId,change.source,data.healingPolarity);
  if(data.shared!==Object.hasOwn(d,'sharedBase')||data.shared&&(typeof d.sharedBase!=='number'||!Number.isSafeInteger(d.sharedBase)||d.sharedBase<0))throw Error('Invalid shared healing evidence');
  const dice=d.dice;
  let index=0;
  if((data.formula===null&&!data.listed)!==!!effect.read||data.formula===null&&(typeof d.amount!=='number'||!Number.isSafeInteger(d.amount)||d.amount<0))throw Error('Invalid native healing input evidence');
  const rolled=data.formula===null?{total:data.listed?listedAmount(state,{rootId:d.transactionId as string,action,effectId:effect.id,originId:d.originId as string,recipientId:change.entityId}):data.shared?d.sharedBase as number:d.amount as number,dice:[]}:amount(formulaTransform?.(state,d.originId as string,change.entityId,change.source,data.formula)??data.formula,sides=>{
   const die=dice[index++];
   if(!exact(die,['sides','value'])||die.sides!==sides||typeof die.value!=='number')throw Error('Invalid healing replay die');
   return die.value;
  });
  if(data.formula!==null||data.shared)rolled.total+=bonus(state,d.originId as string,change.entityId,change.source);
  if(index!==dice.length||rolled.total!==d.amount)throw Error('Healing roll evidence mismatch');
  const result=applyCombatHealing([...state],change.entityId,rolled.total,{nowSeconds,divine:castDivine(state.find(a=>a.id===d.originId)),magical:data.magical,preserveWoundedOnRecovery:data.preserveWoundedOnRecovery,healingPolarity:data.healingPolarity??(action.traits.spell?.some(t=>t.id==='vitality')?'vitality':undefined)});
  if(result.restored!==d.restored||result.recoveredFromDying!==d.recoveredFromDying)throw Error('Healing settlement evidence mismatch');
  const origin=state.find(a=>a.id===d.originId);
  if(change.source.id==='spells:zNN9212H2FGfM7VS'&&result.restored>0&&origin&&acquiredClassFeat(origin,'champion','accelerating touch',4)){
   return result.state.map(c=>c.id!==change.entityId?c:{...c,sourceScopedEffects:refreshScopedEffect((c.sourceScopedEffects??[]).filter(e=>e.sourceId!==ACCELERATING_TOUCH_SOURCE),{ownerId:c.id,targetId:c.id,sourceId:ACCELERATING_TOUCH_SOURCE,option:'active'},{kind:'turns',actorId:c.id,boundary:'end',remaining:1})});
  }
  return result.state;
 }};
}
