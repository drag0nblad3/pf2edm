import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {addOrUpdateCondition} from '../combat/conditionState';

const type='primitive.native-armed-check-bonus';
const keys=['recipient','grant','value','bonusType','expires','immunityRounds'];
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid armed bonus evidence');return v;};
/** Native one-use bonuses whose arming and consumption already exist in the
 * shared check paths (guidanceBonus/consumeGuidance and the statistics
 * candidate). The value, bonus type and immunity name must match exactly;
 * a new row needs its own consumption path first. */
const native:Readonly<Record<string,{value:number;bonusType:'status';immunity:ConditionInstance['name']}>>={
 Guidance:{value:1,bonusType:'status',immunity:'Guidance Immunity'},
};
export interface NativeArmedCheckBonusReview {readonly ordinaryArmedCheckBonus:true}
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
function input(d:unknown){
 if(!exact(d,keys)||d.recipient!=='recipient'||typeof d.grant!=='string'||!Object.hasOwn(native,d.grant)||d.expires!=='origin-next-turn-start'||
   !Number.isSafeInteger(d.immunityRounds)||Number(d.immunityRounds)<=0)return;
 const row=native[d.grant];
 if(d.value!==row.value||d.bonusType!==row.bonusType)return;
 return {grant:d.grant as ConditionInstance['name'],immunity:row.immunity,immunityRounds:Number(d.immunityRounds)};
}
/** Grant a one-use check bonus the recipient may arm before a roll; it lasts
 * until the start of the origin's next turn. The recipient becomes temporarily
 * immune at once, whether or not the bonus is used, and an immune recipient
 * cannot be chosen. */
export function nativePrimitiveArmedCheckBonus(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible):{contract:PrimitiveNativeContract<Combatant[],NativeArmedCheckBonusReview>;mutate:MutationPort<Combatant[]>}{
 function settle(state:readonly Combatant[],action:ActionDefinition,data:unknown,originId:string,targetId:string){
  const i=input(data),origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId);
  if(!i||!origin||!target||new Set(state.map(a=>a.id)).size!==state.length||!eligible(state,originId,targetId,action.source))throw Error('Invalid armed bonus recipient');
  if(origin.defeated||target.defeated)throw Error('Defeated creatures cannot grant or receive the bonus');
  if(target.conditions.some(c=>c.name===i.immunity))throw Error('The target is temporarily immune');
  const granted=addOrUpdateCondition(addOrUpdateCondition(target.conditions,{name:i.grant,durationRounds:1,expiresOnId:originId,expiresAt:'start'}),{name:i.immunity,durationRounds:i.immunityRounds});
  return state.map(a=>a.id===targetId?{...a,conditions:granted}:a);
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Invalid armed bonus invocation');
  settle(state,action,v.effect.data,context.actorId,v.targetId);
  return {instance,originId:context.actorId,targetId:v.targetId};
 }
 return {contract:{maxPlanOccurrences:1,handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-armed-bonus-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {instance,originId,targetId}=invoke(state,v);
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':armed-bonus',type,entityId:targetId,source:v.action.definition.source,
    data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,originId,targetId}}]};
  }
 },bind(op,_review,authority){
  if(!authority?.ordinaryArmedCheckBonus||op.scope!=='target'||!input(op.data))return {ok:false,reason:'Armed bonus requires one recipient and a native consumption path'};
  return {ok:true,data:op.data};
 }},mutate(state,change){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','targetId'])||![d.actionId,d.effectId,d.transactionId,d.originId,d.targetId].every(isNonemptyString)||change.entityId!==d.targetId)throw Error('Invalid armed bonus receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  if(!action||!effect||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.targetId])+':armed-bonus')throw Error('Unbound armed bonus receipt');
  return settle(state,action,effect.data,String(d.originId),String(d.targetId));
 }};
}
