import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource} from '../core/contracts';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {rollReviewedFormula,isReviewedAmountFormula} from './reviewedPrimitiveValues';
import type {DieRoller} from '../resolution/checks';

export const ACTION_OBLIGATION='primitive.native-action-obligation';
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const json=(v:unknown):Json=>{const copy:unknown=JSON.parse(JSON.stringify(v));if(!isJson(copy))throw Error('Invalid obligation evidence');return copy;};
type Policy=NonNullable<ConditionInstance['actionObligation']>;
function policy(d:unknown){
 if(!exact(d,['recipient','actions','formula','damageType','nonlethal','rounds'])||d.recipient!=='recipient'||!Array.isArray(d.actions)||d.actions.join()!=='stride,fly,swim'||!isReviewedAmountFormula(d.formula)||d.damageType!=='mental'||d.nonlethal!==true||typeof d.rounds!=='number'||!Number.isSafeInteger(d.rounds)||d.rounds<1||d.rounds>4)return;
 return {actions:d.actions as string[],formula:String(d.formula),damageType:'mental' as const,nonlethal:true as const,rounds:d.rounds};
}
export function nativePrimitiveActionObligation(lookup:(id:string)=>ActionDefinition|undefined,eligible:(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean):{contract:PrimitiveNativeContract<Combatant[],object>;mutate:MutationPort<Combatant[]>}{
 function place(state:readonly Combatant[],action:ActionDefinition,originId:string,targetId:string,applicationId:string,p:NonNullable<ReturnType<typeof policy>>){
  const target=state.find(a=>a.id===targetId);if(!target||target.defeated||!eligible(state,originId,targetId,action.source))throw Error('Invalid obligation recipient');
  if(explicitEffectTraitImmunities(target,action.traits.spell?.map(t=>t.id)??action.traits.action?.map(t=>t.id)??[]).length)return [...state];
  const {rounds,...mechanics}=p;
  const grant:ConditionInstance={name:'Action Obligation',sourceId:originId,applicationId,durationRounds:rounds,expiresAt:'end',expiresOnId:targetId,actionObligation:{...mechanics,sourceId:action.source.id,label:action.source.name,fulfilled:false}};
  return state.map(a=>a.id===targetId?{...a,conditions:[...a.conditions.filter(c=>c.actionObligation?.sourceId!==action.source.id),grant]}:a);
 }
 return {contract:{maxPlanOccurrences:1,fanout:'independent',handler:{type:ACTION_OBLIGATION,targetScoped:true,validate(state,v){try{
   const action=lookup(v.action.definition.id),p=policy(v.effect.data);
   if(!action||!p||!v.targetId||!v.action.context.targetIds.includes(v.targetId)||!equalJson(json(action),json(v.action.definition)))throw Error('Unbound obligation');
   place(state,action,v.action.context.actorId,v.targetId,v.occurrenceId,p);return [];
  }catch(e){return [{code:'obligation-preflight',ruleId:v.effect.id,message:String(e)}];}},begin(_state,v){
   const i=v.action.context.instance;if(!i||!v.targetId)throw Error('Unbound obligation');
   return {status:'continue',events:[],trace:[],changes:[{id:v.occurrenceId+':obligation',type:ACTION_OBLIGATION,entityId:v.targetId,source:v.action.definition.source,data:{actionId:i.actionId,effectId:v.effect.id,transactionId:i.rootId,originId:v.action.context.actorId}}]};
  }},bind(op,review){return review.action.source.kind==='spell'&&op.scope==='target'&&policy(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Valid source-owned activity requirement needed'};}},mutate(state,change){
   const d=change.data;if(change.type!==ACTION_OBLIGATION||!exact(d,['actionId','effectId','transactionId','originId'])||![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString))throw Error('Invalid obligation receipt');
   const action=lookup(String(d.actionId)),p=policy(action?.effects.find(e=>e.id===d.effectId&&e.type===ACTION_OBLIGATION)?.data),id=JSON.stringify([d.transactionId,d.effectId,change.entityId]);
   if(!action||!p||!equalJson(json(action.source),json(change.source))||change.id!==id+':obligation')throw Error('Unbound obligation receipt');
   return place(state,action,String(d.originId),change.entityId,id,p);
 }};
}
/** Called only by successful activity receipts, not arbitrary placement. */
export function satisfyActionObligations(actor:Combatant,mode:unknown):Combatant{
 if(typeof mode!=='string'||!actor.conditions.some(c=>c.actionObligation?.actions.includes(mode)))return actor;
 return {...actor,conditions:actor.conditions.map(c=>c.actionObligation?.actions.includes(mode)?{...c,actionObligation:{...c.actionObligation,fulfilled:true}}:c)};
}
export function actionObligationTicks(actor:Combatant,roll:DieRoller):{policy:Policy;amount:number;originId?:string}[]{
 return actor.conditions.flatMap(c=>c.actionObligation&&!c.actionObligation.fulfilled?[{policy:c.actionObligation,amount:rollReviewedFormula(c.actionObligation.formula,roll),originId:c.sourceId}]:[]);
}
export function resetActionObligations(actor:Combatant):Combatant{
 if(!actor.conditions.some(c=>c.actionObligation?.fulfilled))return actor;
 return {...actor,conditions:actor.conditions.map(c=>c.actionObligation?.fulfilled?{...c,actionObligation:{...c.actionObligation,fulfilled:false}}:c)};
}
