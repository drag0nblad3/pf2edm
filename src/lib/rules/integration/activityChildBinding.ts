import type {ActionInstance,ActionRequest,Json} from '../core/contracts';
import type {ActionResolver,ChildPreparation,Preparation} from '../core/actionResolver';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';

export interface ReviewedActivityStep {actionId:string;optional?:boolean;damageGroup?:string;binding?:Json;delegatedPayment?:'free'|'reaction'}
export interface ReviewedActivityPlan {id:string;mapTiming:'sequential'|'deferred';steps:readonly ReviewedActivityStep[]}
export interface ReviewedActivityBinding {
 parentActionId:string;
 plan:ReviewedActivityPlan;
 coveredActionCostIds:readonly (readonly string[])[];
}
export interface ActivityChildSelection {targetIds:readonly string[];choices?:ActionRequest['choices'];delegation?:{recipientId:string;grantId:string}}
const id=(x:unknown):x is string=>typeof x==='string'&&x.trim()===x&&x.length>0;
const count=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const json=(x:unknown):Json=>JSON.parse(JSON.stringify(x)) as Json;
const uniqueIds=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(id)&&new Set(v).size===v.length;
const childId=(parentId:string,index:number)=>JSON.stringify([parentId,index]);
/** Bind exactly one started child of a paid parent. The native activity state
 * machine owns progression and MAP. Native authorizeChild must independently
 * validate actual selection and parent payment. No effects or costs executed. */
export function bindReviewedActivityChild(activity:unknown,expectedRevision:number,parent:ActionInstance,review:ReviewedActivityBinding,selection:ActivityChildSelection):ChildPreparation{
 if(!parent||![parent.id,parent.rootId,parent.actorId,parent.actionId].every(id)||parent.actionId!==review?.parentActionId||
   !['ordinary','subordinate'].includes(parent.mode)||parent.mode==='ordinary'&&(parent.id!==parent.rootId||parent.parentId!==undefined)||parent.mode==='subordinate'&&(!id(parent.parentId)||parent.id===parent.rootId||parent.parentId===parent.id))throw Error('Invalid activity parent');
 const plan=review.plan;
 if(!plan||!id(plan.id)||!['sequential','deferred'].includes(plan.mapTiming)||!Array.isArray(plan.steps)||!plan.steps.length||plan.steps.length>16||
   plan.steps.some((s:ReviewedActivityStep)=>!s||!id(s.actionId)||s.optional!==undefined&&typeof s.optional!=='boolean'||s.damageGroup!==undefined&&!id(s.damageGroup)||s.delegatedPayment!==undefined&&!['free','reaction'].includes(s.delegatedPayment))||
   !Array.isArray(review.coveredActionCostIds)||review.coveredActionCostIds.length!==plan.steps.length||review.coveredActionCostIds.some((ids:unknown)=>!uniqueIds(ids))||!isJson(json(plan)))throw Error('Invalid reviewed activity plan');
 if(!isRecord(activity)||!count(expectedRevision)||activity.revision!==expectedRevision||activity.instanceId!==parent.id||activity.active!==true||activity.status!=='running'||
   !count(activity.index)||activity.index>=plan.steps.length||activity.revision!==activity.index*2+1||!count(activity.deferredMap)||
   plan.mapTiming==='sequential'&&activity.deferredMap!==0||!isJson(activity.plan)||!equalJson(activity.plan,json(plan))||
   !Array.isArray(activity.outcomes)||activity.outcomes.length!==activity.index)throw Error('Stale or mismatched active activity');
 for(let i=0;i<activity.index;i++){
   const o:unknown=activity.outcomes[i];
   if(!isRecord(o)||o.instanceId!==childId(parent.id,i)||o.actionId!==plan.steps[i].actionId||!['completed','skipped','disrupted'].includes(String(o.outcome))||o.outcome==='skipped'&&plan.steps[i].optional!==true)throw Error('Invalid activity outcome prefix');
 }
 if(!selection||!uniqueIds(selection.targetIds)||selection.choices!==undefined&&!isJson(selection.choices))throw Error('Invalid child selection');
 const step=plan.steps[activity.index];
 const delegation=selection.delegation;
 if(step.delegatedPayment?(!delegation||!id(delegation.recipientId)||!id(delegation.grantId)||delegation.recipientId===parent.actorId):delegation!==undefined)throw Error('Missing or unexpected delegated child selection');
 const request:ActionRequest={id:childId(parent.id,activity.index),actorId:delegation?.recipientId??parent.actorId,actionId:step.actionId,targetIds:[...selection.targetIds],...(selection.choices===undefined?{}:{choices:structuredClone(selection.choices)})};
 return {parent:structuredClone(parent),mode:step.delegatedPayment==='reaction'?'reaction':'subordinate',request,coveredActionCostIds:[...review.coveredActionCostIds[activity.index]],...(delegation&&step.delegatedPayment?{delegation:{...delegation,payment:step.delegatedPayment}}:{})};
}
export function prepareReviewedActivityChild<S>(resolver:ActionResolver<S>,state:Readonly<S>,activity:unknown,expectedRevision:number,parent:ActionInstance,review:ReviewedActivityBinding,selection:ActivityChildSelection):Preparation{
 try{return resolver.prepareChild(state,bindReviewedActivityChild(activity,expectedRevision,parent,review,selection));}
 catch(e){return {allowed:false,issues:[{code:'invalid-activity-binding',ruleId:review?.parentActionId??'unknown',message:e instanceof Error?e.message:String(e)}],trace:[]};}
}

/** A translated activity is admitted only as a complete independently
 * reviewed sequence of native child IDs. The paid parent, live selection,
 * movement, reactions and MAP remain owned by the existing resolver.
 * This adapter does not create a second activity executor. */
export interface ReviewedPrimitiveActivity {
 readonly sourceId:string;
 readonly sourceFingerprint:string;
 readonly steps:Json;
 readonly approval:'reviewed-native-activity';
 readonly binding:ReviewedActivityBinding;
 readonly registeredActions:Readonly<Record<string,string>>;
}
export function bindReviewedPrimitiveActivity(candidate:{sourceId:string;sourceFingerprint:string;steps:unknown},review:ReviewedPrimitiveActivity):{ok:true;binding:ReviewedActivityBinding}|{ok:false;reason:string}{
 const reject=(reason:string)=>({ok:false as const,reason});
 if(!review||review.approval!=='reviewed-native-activity'||!id(review.sourceId)||! /^[a-f0-9]{64}$/.test(review.sourceFingerprint)||candidate.sourceId!==review.sourceId||candidate.sourceFingerprint!==review.sourceFingerprint||!isJson(candidate.steps)||!isJson(review.steps)||!equalJson(candidate.steps,review.steps))return reject('Missing independent activity review');
 const compiled=compilePrimitiveSteps(review.steps);
 if(compiled.status!=='compiled-unbound'||compiled.operations.length||compiled.schedules.length||compiled.outcomeMarkers.length||!compiled.declarations.length||compiled.declarations.length>16||compiled.declarations.some(d=>d.type!=='subordinate-action'))return reject('Unsupported child sequence');
 const binding=review.binding,plan=binding?.plan;
 if(!id(binding?.parentActionId)||!id(plan?.id)||plan.mapTiming!=='sequential'||!Array.isArray(plan.steps)||plan.steps.length!==compiled.declarations.length||!Array.isArray(binding.coveredActionCostIds)||binding.coveredActionCostIds.length!==plan.steps.length||!isRecord(review.registeredActions)||!isJson(binding))return reject('Unsupported native activity plan');
 // No inferred damage groups, extra bindings, alternative MAP, or free
 // child costs. All child cost IDs must be individually approved upstream.
 for(let i=0;i<plan.steps.length;i++){
  const d=compiled.declarations[i].data,s=plan.steps[i],action=d.action;
  if(typeof action!=='string'||!Object.hasOwn(review.registeredActions,action)||!id(review.registeredActions[action])||!s||!id(s.actionId)||s.actionId!==review.registeredActions[action]||s.actionId===binding.parentActionId||Object.keys(s).some(k=>!['actionId','optional'].includes(k))||Boolean(s.optional)!==d.optional||s.optional!==undefined&&typeof s.optional!=='boolean'||!uniqueIds(binding.coveredActionCostIds[i]))return reject('Child sequence differs from reviewed native binding');
 }
 return {ok:true,binding:structuredClone(binding)};
}
