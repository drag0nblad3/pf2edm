import type {ActionDefinition,EffectDefinition,Json,RuleIssue} from './contracts';
import type {EffectHandler} from './effectRegistry';
import {EffectRegistry} from './effectRegistry';
import {validateActionDefinition} from './definitionValidation';
import {equalJson,isJson,isNonemptyString,isRecord} from './predicates';
import {compilePrimitiveSteps} from './primitiveCompositionCompiler.mjs';

export interface PrimitiveOperation {
 readonly id:string;
 readonly type:string;
 readonly scope:'action'|'target';
 readonly requirements:readonly string[];
 readonly data:Readonly<Record<string,Json>>;
 readonly when?:unknown;
}
export interface PrimitiveActionReview {
 /** Independently approved source/profile/complete action, not translator metadata. */
 readonly sourceId:string;
 readonly sourceFingerprint:string;
 readonly fullActionReview:'approved';
 readonly steps:Json;
 readonly action:Omit<ActionDefinition,'effects'|'automation'>;
 /** Exact reviewed native cost identity for a fixed activation declaration. */
 readonly activationCostId?:string;
}
export type PrimitiveBindingResult={ok:true;definition:ActionDefinition}|{ok:false;issues:readonly RuleIssue[]};
export interface PrimitiveNativeContract<S,A> {
 readonly handler:EffectHandler<S>;
 /** Only the exact operation is supplied, never the source name or neighboring
  * tree. Return native effect data after binding each requested requirement. */
 bind(operation:PrimitiveOperation,review:PrimitiveActionReview,authority:A):{ok:true;data:Readonly<Record<string,Json>>}|{ok:false;reason:string};
}
function validOperation(v:unknown):v is PrimitiveOperation{
 return isRecord(v)&&isNonemptyString(v.id)&&isNonemptyString(v.type)&&['action','target'].includes(String(v.scope))&&
  Array.isArray(v.requirements)&&v.requirements.every(isNonemptyString)&&new Set(v.requirements).size===v.requirements.length&&isRecord(v.data)&&isJson(v.data);
}
/** One registry couples binding contracts to actual native EffectRegistry
 * handlers. No independent execution engine. This initial backend accepts
 * immediate actions and projects a singleton recipient into the existing
 * root scope. Multi-recipient, gated and scheduled plans remain blocked
 * until the corresponding native backends are connected. */
export class PrimitiveNativeRegistry<S,A>{
 private readonly contracts=new Map<string,PrimitiveNativeContract<S,A>>();
 readonly effects=new EffectRegistry<S>();
 register(operation:string,contract:PrimitiveNativeContract<S,A>){
  if(!isNonemptyString(operation)||this.contracts.has(operation))throw Error('Duplicate primitive binding contract');
  this.effects.register(contract.handler);
  this.contracts.set(operation,contract);
 }
 bind(candidate:{sourceId:string;sourceFingerprint:string;steps:unknown},review:PrimitiveActionReview,authority:A):PrimitiveBindingResult{
  const issues:RuleIssue[]=[];
  const fail=(ruleId:string,code:string,message:string)=>issues.push({ruleId,code,message});
  if(!review||!candidate||review.fullActionReview!=='approved'||!isNonemptyString(review.sourceId)||!(/^[a-f0-9]{64}$/).test(review.sourceFingerprint)||
   candidate.sourceId!==review.sourceId||candidate.sourceFingerprint!==review.sourceFingerprint||
   review.action?.source.id!==review.sourceId||!isJson(candidate.steps)||!isJson(review.steps)||!equalJson(candidate.steps,review.steps))
    return {ok:false,issues:[{ruleId:review?.sourceId??'unknown',code:'source-review-mismatch',message:'Independent complete action review required'}]};
  const plan=compilePrimitiveSteps(review.steps,{namespace:review.action.id});
  for(const i of plan.issues)fail(i.path,i.code,i.message);
  // A fixed activation glyph may corroborate a preexisting reviewed native
  // cost. It is never a second cost or a payment-producing effect.
  if(plan.declarations.length){
   const ds=plan.declarations;
   const entry=ds[0];
   const costs=review.action.costs.filter(c=>c.resource==='actions');
   const declared=entry?.data;
   const fixed=ds.length===1&&entry.type==='activation-cost'&&declared.kind==='actions'&&declared.action===null&&
    Array.isArray(declared.traits)&&declared.traits.every((t:unknown)=>review.action.traits.action?.some(r=>r.id===t))&&
    isNonemptyString(review.activationCostId)&&costs.length===1&&costs[0].id===review.activationCostId&&costs[0].amount===declared.actions;
   if(!fixed)fail(review.action.id,'unbound-declarations','Source/profile declarations require independent binding');
  }else if(review.activationCostId!==undefined)fail(review.action.id,'unexpected-cost-review','No activation declaration to bind');
  if(plan.outcomeMarkers.length)fail(review.action.id,'unsupported-outcome-markers','Native outcome binding not connected');
  if(plan.schedules.length)fail(review.action.id,'unsupported-schedule','Native scheduled binding not connected');
  if(!plan.operations.length)fail(review.action.id,'empty-plan','No immediate operations');
  const effects:EffectDefinition[]=[];
  for(const raw of plan.operations as unknown[]){
   if(!validOperation(raw)){fail(review.action.id,'invalid-operation','Malformed normalized operation');continue;}
   const op=raw;
   if(op.when!==undefined||Object.hasOwn(op.data,'producerId')){fail(op.id,'unsupported-outcome-edge','Native outcome binding not connected');continue;}
   if(op.scope==='target'&&(review.action.target.min!==1||review.action.target.max!==1||op.data.recipient==='each-recipient'||op.data.actor==='each-recipient')){
    fail(op.id,'unsupported-target-scope','Only independently authorized singleton targets are supported');continue;
   }
   const contract=this.contracts.get(op.type);
   if(!contract){fail(op.id,'missing-native-handler','No native binding for '+op.type);continue;}
   const bound=contract.bind(op,review,authority);
   if(bound.ok===false){fail(op.id,'native-binding-rejected',bound.reason);continue;}
   if(!isRecord(bound.data)||!isJson(bound.data)){fail(op.id,'invalid-native-data','Nonserializable native binding');continue;}
   effects.push({id:op.id,type:contract.handler.type,data:bound.data});
  }
  if(issues.length)return {ok:false,issues};
  const definition:ActionDefinition={...review.action,effects,automation:'automated'};
  const validation=validateActionDefinition(definition);
  return validation.length?{ok:false,issues:validation}:{ok:true,definition};
 }
}
