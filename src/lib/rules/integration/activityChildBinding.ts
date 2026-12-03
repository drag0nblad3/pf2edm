import type {ActionInstance,ActionRequest,Json} from '../core/contracts';
import type {ActionResolver,ChildPreparation,Preparation} from '../core/actionResolver';
import {equalJson,isJson,isRecord} from '../core/predicates';

export interface ReviewedActivityStep {actionId:string;optional?:boolean;damageGroup?:string;binding?:Json}
export interface ReviewedActivityPlan {id:string;mapTiming:'sequential'|'deferred';steps:readonly ReviewedActivityStep[]}
export interface ReviewedActivityBinding {
 parentActionId:string;
 plan:ReviewedActivityPlan;
 coveredActionCostIds:readonly (readonly string[])[];
}
export interface ActivityChildSelection {targetIds:readonly string[];choices?:ActionRequest['choices']}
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
   plan.steps.some((s:ReviewedActivityStep)=>!s||!id(s.actionId)||s.optional!==undefined&&typeof s.optional!=='boolean'||s.damageGroup!==undefined&&!id(s.damageGroup))||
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
 const request:ActionRequest={id:childId(parent.id,activity.index),actorId:parent.actorId,actionId:step.actionId,targetIds:[...selection.targetIds],...(selection.choices===undefined?{}:{choices:structuredClone(selection.choices)})};
 return {parent:structuredClone(parent),mode:'subordinate',request,coveredActionCostIds:[...review.coveredActionCostIds[activity.index]]};
}
export function prepareReviewedActivityChild<S>(resolver:ActionResolver<S>,state:Readonly<S>,activity:unknown,expectedRevision:number,parent:ActionInstance,review:ReviewedActivityBinding,selection:ActivityChildSelection):Preparation{
 try{return resolver.prepareChild(state,bindReviewedActivityChild(activity,expectedRevision,parent,review,selection));}
 catch(e){return {allowed:false,issues:[{code:'invalid-activity-binding',ruleId:review?.parentActionId??'unknown',message:e instanceof Error?e.message:String(e)}],trace:[]};}
}
