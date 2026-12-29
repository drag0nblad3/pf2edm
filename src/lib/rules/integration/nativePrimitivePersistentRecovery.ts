import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import {persistentDamageType,persistentRecoveryDC,quenchingAutomaticAssistedRecovery,removePersistentDamageType,strongestPersistentConditions} from './persistentDamage';
import {roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {ASSISTED_RECOVERY} from './skillFeatIds';

export const NATIVE_PERSISTENT_RECOVERY='primitive.native-assisted-persistent-recovery';
const keys=['recipient','damageType'];
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid recovery evidence');return v;};
const damageTypes=new Set(['acid','fire']);
const policy=(d:unknown)=>exact(d,keys)&&d.recipient==='recipient'&&typeof d.damageType==='string'&&damageTypes.has(d.damageType)?d.damageType:undefined;
export interface NativePersistentRecoveryReview {readonly ordinaryAssistedPersistentRecovery:true}
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
/** A spell supplies the assistance itself; no separate action or second damage tick.
 * Use the existing per-round assisted recovery limit, damage-type selection,
 * equipment/heritage DC and automatic recovery policies. */
export function nativePrimitivePersistentRecovery(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,clock:AbilityClock):{contract:PrimitiveNativeContract<Combatant[],NativePersistentRecoveryReview>;mutate:MutationPort<Combatant[]>}{
 function inspect(state:readonly Combatant[],action:ActionDefinition,data:unknown,originId:string,targetId:string){
  const target=state.find(a=>a.id===targetId),type=policy(data);
  if(!target||!type||target.defeated||!state.some(a=>a.id===originId&&!a.defeated)||new Set(state.map(a=>a.id)).size!==state.length||!eligible(state,originId,targetId,action.source))throw Error('Invalid persistent recovery recipient');
  const active=strongestPersistentConditions(target.conditions).some(c=>persistentDamageType(c)===type)&&!roundUseIssue(target,ASSISTED_RECOVERY,clock);
  return {target,type,active,automatic:active&&quenchingAutomaticAssistedRecovery(target,type),dc:persistentRecoveryDC(target,type,true)};
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,c=v.action.context,instance=c.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!c.targetIds.includes(v.targetId))throw Error('Invalid persistent recovery invocation');
  return {instance,originId:c.actorId,targetId:v.targetId,...inspect(state,action,v.effect.data,c.actorId,v.targetId)};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type:NATIVE_PERSISTENT_RECOVERY,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-persistent-recovery-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const p=invoke(state,v),natural=p.active&&!p.automatic?checkedDie(dieRollerFromRandom(random),20):null;
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':recovery',type:NATIVE_PERSISTENT_RECOVERY,entityId:p.targetId,source:v.action.definition.source,
    data:{actionId:p.instance.actionId,effectId:v.effect.id,transactionId:p.instance.rootId,originId:p.originId,targetId:p.targetId,natural}}]};
  }
 },bind(op,review,authority){
  if(!authority?.ordinaryAssistedPersistentRecovery||review.action.source.kind!=='spell'||op.scope!=='target'||!policy(op.data))return {ok:false,reason:'Assisted recovery requires a reviewed spell recipient'};
  return {ok:true,data:op.data};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==NATIVE_PERSISTENT_RECOVERY||!exact(d,['actionId','effectId','transactionId','originId','targetId','natural'])||![d.actionId,d.effectId,d.transactionId,d.originId,d.targetId].every(isNonemptyString)||change.entityId!==d.targetId)throw Error('Invalid recovery receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===NATIVE_PERSISTENT_RECOVERY);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.targetId])+':recovery')throw Error('Unbound recovery receipt');
  const p=inspect(state,action,effect.data,String(d.originId),String(d.targetId));
  if(!p.active||p.automatic){if(d.natural!==null)throw Error('Unexpected recovery roll');if(!p.active)return [...state];}
  else if(typeof d.natural!=='number'||!Number.isSafeInteger(d.natural)||d.natural<1||d.natural>20)throw Error('Missing recovery roll');
  const helped=spendRoundUse(p.target,ASSISTED_RECOVERY,clock);
  const next=p.automatic||typeof d.natural==='number'&&d.natural>=p.dc?{...helped,conditions:removePersistentDamageType(helped.conditions,p.type)}:helped;
  return state.map(a=>a.id===next.id?next:a);
 }};
}
