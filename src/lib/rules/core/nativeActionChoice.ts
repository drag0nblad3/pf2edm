import type {Json,RuleEvent} from './contracts';
import type {EffectInvocation} from './effectRegistry';
import type {PrimitiveNativeContract} from './primitiveNativeBinding';
import {openActionDecision,resolveActionDecision} from './actionDecision';
import {isRecord} from './predicates';

export const ACTION_CHOICE_OUTCOMES=Array.from({length:16},(_,i)=>'option-'+(i+1));
function readOptions(data:unknown){
 if(!isRecord(data)||Object.keys(data).length!==1||!Array.isArray(data.options)||data.options.length<2||data.options.length>16)return;
 const options=data.options;
 if(!options.every((o,i)=>isRecord(o)&&Object.keys(o).length===2&&o.key===ACTION_CHOICE_OUTCOMES[i]&&typeof o.label==='string'&&o.label.trim().length>0&&o.label.length<=160))return;
 return options.map(o=>({key:String(o.key),label:String(o.label),value:String(o.key)}));
}
function decision(v:EffectInvocation){
 const options=readOptions(v.effect.data),instance=v.action.context.instance;
 if(!options||!instance||(v.effect.scope==='target'?v.action.context.targetIds.length!==1||!v.targetId||v.targetId!==v.action.context.targetIds[0]:v.effect.scope!=='action'||v.targetId!==undefined))throw Error('Unbound action choice');
 const event:RuleEvent={id:v.occurrenceId+':choice',type:'action.choice',transactionId:instance.rootId,actorId:instance.actorId,actionId:instance.actionId,targetIds:v.targetId?[v.targetId]:v.action.context.targetIds,instance,data:{effectId:v.effect.id}};
 return {event,actorId:instance.actorId,purpose:'choice:primitive',options};
}
/** A reviewed finite choice is an outcome producer in the existing effect
 * registry. It has no mutation or cost of its own; subsequent gated leaves
 * retain their ordinary native owners. Every option is explicitly named by
 * the independently reviewed source program. */
export function nativeActionChoice<S,A>():PrimitiveNativeContract<S,A>{
 return {handler:{type:'primitive.action-choice',targetScoped:true,outcomes:ACTION_CHOICE_OUTCOMES,
  validate(_s,v){try{decision(v);return [];}catch(e){return [{code:'invalid-action-choice',ruleId:v.effect.id,message:String(e)}];}},
  begin(_s,v){const d=decision(v);return {...openActionDecision(d),events:[d.event]};},
  resume(_s,v,continuation,response){return {status:'continue',outcome:resolveActionDecision(decision(v),continuation,response),changes:[],events:[],trace:[]};}
 },bind(op,review){return review.fullActionReview==='approved'&&(op.scope==='action'||op.scope==='target'&&review.action.target.min===1&&review.action.target.max===1)&&readOptions(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Reviewed finite action choice required'};}};
}
