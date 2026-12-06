import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {validSpellOutcomeCondition} from './spellSaveOutcomes';

const type='primitive.native-condition';
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid condition evidence');return v;};
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>boolean;
export interface NativeConditionReview {
 /** Authoritative canonical condition catalog, not a map manufactured
  * from the candidate translation. Unique exact names can resolve links. */
 readonly identities:Readonly<Record<string,ConditionInstance['name']>>;
 /** Independently reviewed native recovery semantics; arbitrary elapsed or
  * effect-owned durations and Sickened recovery DC need other bindings. */
 readonly lifetime?:'native-recovery';
 /** Actual bound original save DC, when the action owner has it. */
 readonly recoveryDC?:number;
}
// These conditions have intrinsic recovery in the native engine. Conditions
// such as Off-Guard, Clumsy or Slowed may instead inherit the owning effect's
// lifetime; absent that authority, do not assume they last indefinitely.
const intrinsicRecovery=new Set(['Frightened','Stunned','Prone','Sickened']);
const validDC=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
function policy(v:unknown){
 if(!(exact(v,['recipient','conditionId','name','value'])||exact(v,['recipient','conditionId','name','value','recoveryDC']))||!['origin','recipient'].includes(String(v.recipient))||
  !isNonemptyString(v.conditionId)||!isNonemptyString(v.name)||
  (v.name==='Sickened'?!validDC(v.recoveryDC):Object.hasOwn(v,'recoveryDC'))||
  !(v.value===null||typeof v.value==='number'&&Number.isSafeInteger(v.value)&&v.value>0))return;
 const condition={name:v.name,...(v.value===null?{}:{value:v.value})} as ConditionInstance;
 // Reuse the existing explicit-outcome condition validation, including
 // valued/unvalued rules; do not create a separate condition taxonomy.
 if(!validSpellOutcomeCondition(condition))return;
 return {recipient:v.recipient as 'origin'|'recipient',conditionId:v.conditionId,condition:{...condition,...(v.name==='Sickened'?{spellDC:v.recoveryDC as number}:{})}};
}
export function nativePrimitiveCondition(lookup:(actionId:string)=>ActionDefinition|undefined,eligible:Eligible):{contract:PrimitiveNativeContract<Combatant[],NativeConditionReview>;mutate:MutationPort<Combatant[]>}{
 function target(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource){
  const origin=state.find(a=>a.id===originId),recipient=state.find(a=>a.id===recipientId);
  if(new Set(state.map(a=>a.id)).size!==state.length||!origin||!recipient||origin.defeated||recipient.defeated||
   !eligible(state,originId,recipientId,source))throw Error('Unbound native condition recipient');
  return recipient;
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const data=policy(v.effect.data),context=v.action.context,instance=context.instance;
  const registered=lookup(v.action.definition.id);
  if(!data||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(v.action.definition))||
   data.recipient==='recipient'&&(v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))||data.recipient==='origin'&&(v.effect.scope==='target'||v.targetId!==undefined))throw Error('Invalid condition invocation');
  const recipientId=data.recipient==='origin'?context.actorId:v.targetId!;
  target(state,context.actorId,recipientId,context.source);
  return {data,recipientId,instance};
 }
 function transition(state:readonly Combatant[],action:ActionDefinition,originId:string,recipientId:string,data:NonNullable<ReturnType<typeof policy>>,applicationId:string){
  const recipient=target(state,originId,recipientId,action.source);
  const traits=[...(action.traits.action??[]),...(action.traits.spell??[]),...(action.traits.effect??[])].map(t=>t.id);
  if(explicitEffectTraitImmunities(recipient,traits).length||explicitConditionImmunity(recipient,data.condition))
   return {state:[...state],applied:false};
  const next=settleCombatConditionGrants(state,recipientId,[data.condition],{sourceId:originId,applicationId});
  return {state:next,applied:next.find(a=>a.id===recipientId)!.conditions.some(c=>c.name===data.condition.name&&c.sourceId===originId&&c.applicationId===applicationId)};
 }
 const handler:PrimitiveNativeContract<Combatant[],NativeConditionReview>['handler']={
  type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-condition-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {data,recipientId,instance}=invoke(state,v);
   const applicationId=v.occurrenceId;
   const result=transition(state,v.action.definition,v.action.context.actorId,recipientId,data,applicationId);
   return {status:'continue',events:[],trace:[],changes:[{id:applicationId+':condition',type,entityId:recipientId,source:v.action.definition.source,
    data:{actionId:v.action.definition.id,effectId:v.effect.id,transactionId:instance.rootId,originId:v.action.context.actorId,applied:result.applied}}]};
  }
 };
 return {contract:{
  handler,fanout:'independent',
  bind(op,_review,authority){
   const d=op.data;
   if(!authority||!isNonemptyString(d.conditionId)||!isNonemptyString(d.name)||!Object.hasOwn(authority.identities,d.conditionId)||
    authority.identities[d.conditionId]!==d.name)
    return {ok:false,reason:'Unknown or mismatched canonical condition identity'};
   if(d.referenceStatus==='name-review'){
    const unique=Object.entries(authority.identities).filter(([,name])=>name===d.name);
    if(unique.length!==1||unique[0][0]!==d.conditionId||d.reference!=='Compendium.pf2e.conditionitems.Item.'+d.name)
     return {ok:false,reason:'Ambiguous or mismatched named condition reference'};
   }else if(d.referenceStatus!==undefined&&d.referenceStatus!=='exact-source')
    return {ok:false,reason:'Unknown condition reference'};
   if(d.duration!==undefined&&d.duration!==null)
    return {ok:false,reason:'Explicit condition duration requires native clock binding'};
   if(!intrinsicRecovery.has(d.name)&&authority.lifetime!=='native-recovery')
    return {ok:false,reason:'Condition requires owning effect lifetime'};
   if(d.name==='Sickened'&&!validDC(authority.recoveryDC))
    return {ok:false,reason:'Sickened requires original save DC'};
   const data={recipient:d.recipient,conditionId:d.conditionId,name:d.name,value:d.value,...(d.name==='Sickened'?{recoveryDC:authority.recoveryDC!}:{})};
   if(!policy(data))return {ok:false,reason:'Unsupported native condition or value'};
   return {ok:true,data};
  }
 },mutate(state,change:StateChange){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','applied'])||
   ![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||typeof d.applied!=='boolean')throw Error('Invalid native condition change');
  const action=lookup(d.actionId as string),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type),data=policy(effect?.data);
  const applicationId=JSON.stringify(effect?.scope==='target'?[d.transactionId,d.effectId,change.entityId]:[d.transactionId,d.effectId]);
  if(!action||!effect||!data||!equalJson(json(action.source),json(change.source))||change.id!==applicationId+':condition'||
   data.recipient==='origin'&&d.originId!==change.entityId)throw Error('Unbound condition change identity');
  const result=transition(state,action,d.originId as string,change.entityId,data,applicationId);
  if(result.applied!==d.applied)throw Error('Condition settlement evidence mismatch');
  return result.state;
 }};
}
