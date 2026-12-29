import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {startTurnSustainClock} from '../effects/durations';
import {raiseRenewableShield} from '../effects/createdArmor';

export const RENEWABLE_SHIELD='primitive.native-renewable-shield';
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const json=(v:unknown):Json=>{const copy:unknown=JSON.parse(JSON.stringify(v));if(!isJson(copy))throw Error('Invalid shield evidence');return copy;};
function policy(d:unknown){
 if(!exact(d,['recipient','hardness','acBonus','hp','hardnessBonus','bonusTypes','rounds'])||d.recipient!=='recipient'||typeof d.hardness!=='number'||!Number.isSafeInteger(d.hardness)||d.hardness<1||d.hardness>30||d.acBonus!==2||d.hp!==1||d.hardnessBonus!==2||!Array.isArray(d.bonusTypes)||d.bonusTypes.join()!=='piercing,slashing'||d.rounds!==10)return;
 return {hardness:d.hardness,acBonus:d.acBonus,hp:d.hp,hardnessBonus:d.hardnessBonus,bonusTypes:d.bonusTypes as string[],rounds:d.rounds};
}
export function nativePrimitiveRenewableShield(lookup:(id:string)=>ActionDefinition|undefined,eligible:(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean,turnOwnerId:string):{contract:PrimitiveNativeContract<Combatant[],object>;mutate:MutationPort<Combatant[]>}{
 function place(state:readonly Combatant[],action:ActionDefinition,originId:string,targetId:string,applicationId:string,p:NonNullable<ReturnType<typeof policy>>){
  const target=state.find(a=>a.id===targetId);if(!target||target.defeated||targetId!==originId||turnOwnerId!==originId||!eligible(state,originId,targetId,action.source)||target.shield||!(target.freeHands&&target.freeHands>0))throw Error('Renewable shield requires an empty shield slot and a free hand');
  const {rounds,...profile}=p;const grant:ConditionInstance={name:'Renewable Shield',sourceId:originId,applicationId,sustainedSpell:action.source.name,sustainSourceKind:'spell',durationRounds:2,expiresOnId:originId,expiresAt:'end',sustainClock:startTurnSustainClock(originId,rounds),sustainBenefit:'renew-created-shield',renewableShield:{...profile,sourceId:action.source.id,name:action.source.name}};
  return state.map(a=>a.id===targetId?raiseRenewableShield({...a,conditions:[...a.conditions.filter(c=>c.renewableShield?.sourceId!==action.source.id),grant]},grant):a);
 }
 return {contract:{maxPlanOccurrences:1,handler:{type:RENEWABLE_SHIELD,targetScoped:true,validate(state,v){try{
   const action=lookup(v.action.definition.id),p=policy(v.effect.data);
   if(!action||!p||!v.targetId||!v.action.context.targetIds.includes(v.targetId)||!equalJson(json(action),json(v.action.definition)))throw Error('Unbound renewable shield');
   place(state,action,v.action.context.actorId,v.targetId,v.occurrenceId,p);return [];
  }catch(e){return [{code:'renewable-shield-preflight',ruleId:v.effect.id,message:String(e)}];}},begin(_state,v){
   const i=v.action.context.instance;if(!i||!v.targetId)throw Error('Unbound renewable shield');
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':shield',type:RENEWABLE_SHIELD,entityId:v.targetId,source:v.action.definition.source,data:{actionId:i.actionId,effectId:v.effect.id,transactionId:i.rootId,originId:v.action.context.actorId}}]};
  }},bind(op,review){return review.action.source.kind==='spell'&&op.scope==='target'&&policy(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Valid source-owned renewable shield needed'};}},mutate(state,change){
   const d=change.data;if(change.type!==RENEWABLE_SHIELD||!exact(d,['actionId','effectId','transactionId','originId'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString))throw Error('Invalid shield receipt');
   const action=lookup(String(d.actionId)),p=policy(action?.effects.find(e=>e.id===d.effectId&&e.type===RENEWABLE_SHIELD)?.data),id=JSON.stringify([d.transactionId,d.effectId,change.entityId]);
   if(!action||!p||!equalJson(json(action.source),json(change.source))||change.id!==id+':shield')throw Error('Unbound shield receipt');
   return place(state,action,String(d.originId),change.entityId,id,p);
 }};
}
