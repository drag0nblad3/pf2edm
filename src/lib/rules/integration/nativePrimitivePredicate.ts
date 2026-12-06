import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,Json,Predicate,RuleSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {RuntimeContext} from '../core/runtimeOwnership';
import {equalJson,isJson,isPredicate,isRecord} from '../core/predicates';
import {lowerReviewedRecipientPredicate,reviewedRecipientFactsComplete,selectRecipientPredicate} from './reviewedConditionalEffects';

export interface NativePredicateReview {readonly recipientPredicates:true}
type ScopeProvider=(state:readonly Combatant[],originId:string,recipientId:string,actionId:string,source:RuleSource)=>RuntimeContext|undefined;
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid predicate evidence');return v;};
const policy=(v:unknown):Predicate|undefined=>isRecord(v)&&Object.keys(v).length===1&&isPredicate(v.predicate)?v.predicate:undefined;
/** A pure native outcome producer. Use the existing context/tri-state
 * evaluator; no duplicate actor facts, predicate language, RNG, or mutation.
 * All source content using this leaf shares the same mechanism. */
export function nativePrimitivePredicate(lookup:(id:string)=>ActionDefinition|undefined,scopeFor:ScopeProvider):PrimitiveNativeContract<Combatant[],NativePredicateReview>{
 function evaluate(state:readonly Combatant[],v:EffectInvocation){
  const predicate=policy(v.effect.data),context=v.action.context,registered=lookup(v.action.definition.id);
  const recipient=v.targetId;
  if(!predicate||!context.instance||context.instance.mode!=='ordinary'||!registered||
   !equalJson(json(registered),json(v.action.definition))||v.effect.scope!=='target'||!recipient||!context.targetIds.includes(recipient)||
   new Set(state.map(a=>a.id)).size!==state.length||!state.some(a=>a.id===context.actorId)||!state.some(a=>a.id===recipient))
   throw Error('Invalid recipient predicate scope');
  const scope=scopeFor(state,context.actorId,recipient,context.actionId,context.source);
  if(!scope||scope.context.actorId!==context.actorId||scope.context.actionId!==context.actionId||
   !equalJson(json(scope.context.source),json(context.source))||!reviewedRecipientFactsComplete(predicate,scope))
   throw Error('Unbound or incomplete recipient predicate facts');
  const choice=selectRecipientPredicate(predicate,recipient,scope);
  if(choice.status!=='selected')throw Error(choice.reason);
  return choice.branch==='then'?'match':'no-match';
 }
 return {fanout:'independent',handler:{
  type:'primitive.native-predicate',targetScoped:true,outcomes:['match','no-match'],
  validate(state,v){try{evaluate(state,v);return [];}catch(e){return [{code:'primitive-predicate-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){return {status:'continue',outcome:evaluate(state,v),changes:[],events:[],trace:[]};}
 },bind(op,_review,authority){
  const d=op.data;
  if(authority?.recipientPredicates!==true||op.scope!=='target'||Object.keys(d).length!==1||!Object.hasOwn(d,'predicate'))
   return {ok:false,reason:'Missing reviewed recipient predicate authority'};
  const predicate=lowerReviewedRecipientPredicate(d.predicate);
  if(!predicate)return {ok:false,reason:'Unsupported recipient predicate'};
  return {ok:true,data:{predicate:json(predicate)}};
 }};
}
