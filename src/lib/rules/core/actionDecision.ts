import type {EventResolution,Json,ReactionDecision,RuleEvent} from './contracts';
import {equalJson,isJson,isNonemptyString} from './predicates';

export interface ActionOption<T extends Json=Json> {
 readonly key:string;
 readonly label:string;
 readonly value:T;
 readonly targetId?:string;
}
export interface ActionDecision<T extends Json=Json> {
 readonly event:RuleEvent;
 readonly actorId:string;
 readonly purpose:string;
 readonly options:readonly ActionOption<T>[];
}
/** A source-owned decision, not a new action or reaction. Reuse the root's
 * payment, private state, random tape and continuation receipt. Every option
 * must be reconstructed by the executing owner on resume. To make a decision
 * optional, offer an explicit no-effect option. */
export function openActionDecision<T extends Json>(d:ActionDecision<T>):Extract<EventResolution,{status:'pending'}>{
 const {event,actorId,purpose,options}=d;
 if(!isNonemptyString(event.id)||!isNonemptyString(event.transactionId)||!isNonemptyString(actorId)||!isNonemptyString(purpose)||
    !Array.isArray(options)||!options.length||options.length>128||new Set(options.map(o=>o.key)).size!==options.length||
    options.some(o=>!isNonemptyString(o.key)||!isNonemptyString(o.label)||!isJson(o.value)||o.targetId!==undefined&&!isNonemptyString(o.targetId)))throw Error('Invalid action decision');
 const windowId=JSON.stringify([event.transactionId,event.id,actorId,purpose]);
 return {status:'pending',windowId,choices:options.map(o=>({id:JSON.stringify([windowId,o.key]),reactorId:actorId,eventId:event.id,actionId:purpose,decisionLabel:o.label,...(o.targetId===undefined?{}:{decisionTargetId:o.targetId})})),
  continuation:{kind:'action-decision-v1',windowId,options:options.map(o=>({key:o.key,value:o.value,...(o.targetId===undefined?{}:{targetId:o.targetId})}))}};
}
export function resolveActionDecision<T extends Json>(d:ActionDecision<T>,saved:Json,response:ReactionDecision):T{
 const offer=openActionDecision(d);
 if(response.transactionId!==d.event.transactionId||response.windowId!==offer.windowId||!equalJson(saved,offer.continuation))throw Error('Stale action decision');
 const index=offer.choices.findIndex(c=>c.id===response.choiceId);
 if(index<0)throw Error('Action decision requires an offered choice');
 return d.options[index].value;
}

/** Headless policy: decline reactions, choose a legal required option. */
export function defaultHeadlessDecision(pending:{readonly request:{readonly id:string};readonly windowId:string;readonly choices:readonly import('./contracts').ReactionChoice[]},index:number):ReactionDecision{
 const option=pending.choices.find(c=>c.decisionLabel!==undefined);
 return {id:JSON.stringify([pending.request.id,pending.windowId,'headless',index]),transactionId:pending.request.id,windowId:pending.windowId,choiceId:option?.id??null};
}
