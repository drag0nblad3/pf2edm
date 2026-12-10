import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {addSpellStatusDamage,scaleSpellDamagePackets,scaleBasicPackets} from '../../spellEffects';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {explicitEffectTraitImmunities} from './creatureImmunity';

const type='primitive.native-damage';
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
const damageTypes=['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality'];
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid damage evidence');return v;};
// The existing reviewed additive grammar rejects silent dice clamping.
const literal=isReviewedAmountFormula;
export interface NativeDamageReview {
 /** Independently reviewed single packet; no shared roll, riders, conditional
  * type selection, or several components that must be mitigated together. */
 readonly ordinaryDamage:true;
 readonly rollPolicy:'individual';
 readonly magical:boolean;
}
export interface NativeDamageAuthority {
 /** Native action provider has checked targeting, immunity, all before-damage
  * reaction windows, shared pools and event observers. */
 readonly ordinarySettlementAuthorized:true;
 readonly turnOwnerId:string;
 readonly spellDamageBonus?:{amount:number;rank:number};
}
type Authorize=(state:readonly Combatant[],origin:Combatant,recipient:Combatant,source:RuleSource)=>NativeDamageAuthority|undefined;
function policy(v:unknown){
 if(!exact(v,['recipient','formula','damageType','magical','degree',...(isRecord(v)&&Object.hasOwn(v,'multiplier')?['multiplier']:[])])||v.recipient!=='recipient'||!literal(v.formula)||
  !damageTypes.includes(String(v.damageType))||typeof v.magical!=='boolean'||
  !(v.degree===null||degrees.includes(v.degree as DegreeOfSuccess))||v.multiplier!==undefined&&(v.multiplier!==2||v.degree!==null))return;
 return {formula:v.formula,damageType:v.damageType as string,magical:v.magical,degree:v.degree as DegreeOfSuccess|null,multiplier:v.multiplier===2?2 as const:1 as const};
}
/** One native damage effect, using the existing roll, IWR, vitality and
 * mitigation settlement. The generic registry expands finite degree inputs
 * into the same outcome gates used by other effects. Independent recipients
 * each settle one packet through the native kernel; shared damage is a
 * separate reviewed batch policy and is not inferred here. */
export function nativePrimitiveDamage(lookup:(actionId:string)=>ActionDefinition|undefined,authorize:Authorize):{contract:PrimitiveNativeContract<Combatant[],NativeDamageReview>;mutate:MutationPort<Combatant[]>}{
 function target(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource){
  const origin=state.find(a=>a.id===originId),recipient=state.find(a=>a.id===recipientId);
  if(new Set(state.map(a=>a.id)).size!==state.length||!origin||!recipient||origin.defeated||recipient.defeated||
   recipient.masterCombatantId||recipient.companionKind||recipient.regenerationState||state.some(a=>a.masterCombatantId===recipientId))
   throw Error('Unbound or unsupported native damage recipient');
  const a=authorize(state,origin,recipient,source);
  if(!a||a.ordinarySettlementAuthorized!==true||!state.some(x=>x.id===a.turnOwnerId))throw Error('Missing native damage authority');
  return a;
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const data=policy(v.effect.data),context=v.action.context,instance=context.instance,registered=lookup(v.action.definition.id);
  if(!data||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(v.action.definition))||
   v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))
   throw Error('Invalid native damage invocation');
  target(state,context.actorId,v.targetId,context.source);
  return {data,recipientId:v.targetId,instance};
 }
 function settle(state:readonly Combatant[],action:ActionDefinition,originId:string,recipientId:string,data:NonNullable<ReturnType<typeof policy>>,roll:DieRoller){
  const authority=target(state,originId,recipientId,action.source);
  const traits=[...(action.traits.action??[]),...(action.traits.spell??[]),...(action.traits.effect??[])].map(t=>t.id);
  const recipient=state.find(a=>a.id===recipientId)!;
  if(data.damageType==='vitality'&&!recipient.voidHealing&&!recipient.traits?.includes('undead'))throw Error('Native vitality damage requires an undead or void-healing recipient');
  const dice:{sides:number;value:number}[]=[];
  const recorded:DieRoller=sides=>{const value=checkedDie(roll,sides);dice.push({sides,value});return value;};
  if(data.degree==='criticalSuccess'||explicitEffectTraitImmunities(recipient,traits).length)return {state:[...state],raw:0,scaled:0,damage:0,hpDamage:0,dice};
  const raw=rollReviewedFormula(data.formula,recorded);
  if(!Number.isSafeInteger(raw)||raw<0)throw Error('Invalid rolled damage');
  const origin=state.find(a=>a.id===originId)!;
  const bonus=authority.spellDamageBonus;
  const base=bonus?addSpellStatusDamage([{amount:raw,type:data.damageType}],bonus.amount,origin,bonus.rank):[{amount:raw,type:data.damageType}];
  const packets=data.degree===null?scaleSpellDamagePackets(base,data.multiplier):scaleBasicPackets(base,data.degree);
  const scaled=packets.reduce((sum,p)=>sum+p.amount,0);
  const result=settleSaveOutcome(state,{packets,conditions:[],persistent:[]},{
   originId,targetId:recipientId,turnOwnerId:authority.turnOwnerId,fallbackDamageType:data.damageType,
   criticalDamage:data.degree==='criticalFailure'||data.multiplier===2,nonlethal:traits.includes('nonlethal'),magical:data.magical,spell:action.source.kind==='spell',
   damageSource:{magical:data.magical,ghostTouch:false}},recorded);
  return {...result,raw,scaled,dice};
 }
 return {contract:{
  maxPlanOccurrences:1,fanout:'independent',degreeInput:{producerType:'check.save',outcomes:degrees},
  handler:{type,targetScoped:true,
   numericOutputs:['damage','hp-lost'],
   readNumericOutputs(v,changes){
    const matches=changes.filter(c=>c.id===v.occurrenceId+':damage'&&c.type===type&&c.entityId===v.targetId&&c.source.id===v.action.definition.source.id);
    const d=matches[0]?.data;
    if(matches.length!==1||!d||d.effectId!==v.effect.id||typeof d.damage!=='number'||typeof d.hpDamage!=='number')throw Error('Missing exact native damage settlement');
    return {damage:d.damage,'hp-lost':d.hpDamage};
   },
   validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-damage-preflight',ruleId:v.effect.id,message:String(e)}];}},
   begin(state,v,random){
    const {data,recipientId,instance}=invoke(state,v);
    const r=settle(state,v.action.definition,v.action.context.actorId,recipientId,data,dieRollerFromRandom(random));
    const id=v.occurrenceId+':damage';
    return {status:'continue',trace:[],events:r.scaled?[{id:id+':event',type:'damage.after',transactionId:instance.rootId,actorId:v.action.context.actorId,actionId:instance.actionId,instance,targetIds:[recipientId],data:{amount:r.damage,hpLost:r.hpDamage,damageType:data.damageType}}]:[],
     changes:[{id,type,entityId:recipientId,source:v.action.definition.source,data:{actionId:v.action.definition.id,effectId:v.effect.id,transactionId:instance.rootId,originId:v.action.context.actorId,raw:r.raw,scaled:r.scaled,damage:r.damage,hpDamage:r.hpDamage,dice:json(r.dice)}}]};
   }},
  bind(op,review,authority,prior){
   const d=op.data;
   if(!authority||authority.ordinaryDamage!==true||authority.rollPolicy!=='individual'||typeof authority.magical!=='boolean'||
    (review.action.target.min!==1||review.action.target.max!==1)&&review.targetFanout!=='independent'||op.scope!=='target'||d.recipient!=='recipient'||
    !literal(d.formula)||!damageTypes.includes(String(d.type)))return {ok:false,reason:'Only independently reviewed individual ordinary damage packets supported'};
   if(prior?(!exact(d,['recipient','formula','type','scale','producerId'])||d.scale!=='basic-save-degree'||d.producerId!==prior.producer.id||prior.producer.data.basic!==true||!degrees.includes(prior.outcome as DegreeOfSuccess)):
    !exact(d,['recipient','formula','type',...(Object.hasOwn(d,'multiplier')?['multiplier']:[])])||d.multiplier!==undefined&&d.multiplier!==2)return {ok:false,reason:'Unsupported damage scale or packet binding'};
   const data={recipient:'recipient',formula:d.formula,damageType:d.type,magical:authority.magical,degree:prior?prior.outcome:null,...(d.multiplier===2?{multiplier:2}:{})};
   if(!policy(data))return {ok:false,reason:'Invalid native damage policy'};
   return {ok:true,data};
  }
 },mutate(state,change:StateChange){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','raw','scaled','damage','hpDamage','dice'])||
   ![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||!Array.isArray(d.dice))throw Error('Invalid native damage change');
  const action=lookup(d.actionId as string),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type),data=policy(effect?.data);
  if(!action||!effect||!data||!equalJson(json(action.source),json(change.source))||
   change.id!==JSON.stringify([d.transactionId,d.effectId,change.entityId])+':damage')throw Error('Unbound damage change identity');
  const dice=d.dice;let index=0;
  const r=settle(state,action,d.originId as string,change.entityId,data,sides=>{
   const die=dice[index++];if(!exact(die,['sides','value'])||die.sides!==sides||typeof die.value!=='number')throw Error('Invalid damage replay die');return die.value;
  });
  if(index!==dice.length||r.raw!==d.raw||r.scaled!==d.scaled||r.damage!==d.damage||r.hpDamage!==d.hpDamage)throw Error('Damage settlement evidence mismatch');
  return r.state;
 }};
}
