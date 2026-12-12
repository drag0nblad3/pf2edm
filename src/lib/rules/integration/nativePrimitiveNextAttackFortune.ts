import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {addOrUpdateCondition} from '../combat/conditionState';

const type='primitive.native-next-attack-fortune';
const keys=['recipient','grant','expires','immunityRounds'];
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid fortune evidence');return v;};
/** Grants whose use is already read and consumed by the shared attack paths:
 * the Strike check (fortune, circumstance penalties, concealed/hidden flat
 * check; strikeChanges consumes it) and the native spell attack leaf. A new row
 * needs its own consumption path first. */
const native:Readonly<Record<string,{immunity:ConditionInstance['name']}>>={
 'Sure Strike':{immunity:'Sure Strike Immunity'},
};
export interface NativeNextAttackFortuneReview {readonly ordinaryNextAttackFortune:true}
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
function input(d:unknown){
 if(!exact(d,keys)||d.recipient!=='self'||typeof d.grant!=='string'||!Object.hasOwn(native,d.grant)||d.expires!=='origin-turn-end'||
   !Number.isSafeInteger(d.immunityRounds)||Number(d.immunityRounds)<=0)return;
 return {grant:d.grant as ConditionInstance['name'],immunity:native[d.grant].immunity,immunityRounds:Number(d.immunityRounds)};
}
/** Self-only fortune on the caster's next attack roll this turn. The grant
 * expires at the end of the caster's turn; the caster becomes temporarily
 * immune at once, and an immune caster cannot cast it. */
export function nativePrimitiveNextAttackFortune(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible):{contract:PrimitiveNativeContract<Combatant[],NativeNextAttackFortuneReview>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],action:ActionDefinition,data:unknown,originId:string,targetId:string){
  const i=input(data),origin=state.find(a=>a.id===originId);
  if(!i||!origin||originId!==targetId||new Set(state.map(a=>a.id)).size!==state.length||!eligible(state,originId,targetId,action.source))throw Error('Invalid fortune recipient');
  if(origin.defeated)throw Error('Defeated creatures cannot gain the fortune');
  if(origin.conditions.some(c=>c.name===i.immunity))throw Error('The caster is temporarily immune');
  const granted=addOrUpdateCondition(addOrUpdateCondition(origin.conditions,{name:i.grant,durationRounds:1,expiresOnId:originId,expiresAt:'end'}),{name:i.immunity,durationRounds:i.immunityRounds});
  return state.map(a=>a.id===originId?{...a,conditions:granted}:a);
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||v.targetId!==context.actorId||!context.targetIds.includes(v.targetId))throw Error('Invalid fortune invocation');
  settle(state,action,v.effect.data,context.actorId,v.targetId);
  return {instance,originId:context.actorId};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-fortune-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,originId}=invoke(state,v);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':fortune',type,entityId:originId,source:v.action.definition.source,
    data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId}}]};
  }
 },bind(op,_review,authority){
  if(!authority?.ordinaryNextAttackFortune||op.scope!=='target'||!input(op.data))return {ok:false,reason:'Next-attack fortune requires the caster and a native consumption path'};
  return {ok:true,data:op.data};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||change.entityId!==d.originId)throw Error('Invalid fortune receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.originId])+':fortune')throw Error('Unbound fortune receipt');
  return settle(state,action,effect.data,String(d.originId),String(d.originId));
 }};
}
