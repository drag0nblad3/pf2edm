import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleEvent,RuleSource,Json,StateChange,EventResolution} from '../core/contracts';
import type {ResolverPorts} from '../core/actionResolver';
import {EffectRegistry,type EffectInvocation,type RegisteredEffectResolution} from '../core/effectRegistry';
import {equalJson,isJson,isNonemptyString} from '../core/predicates';
import {reviewedSpellRetryPorts,reviewedSpellRetryChangeId} from './reviewedSpellRetryPorts';
import type {ReviewedSpellRetry,RetryAuthority} from './reviewedSpellRetryComposition';
import {settleReviewedRecurringHealing,type ReviewedRecurringHealing} from './reviewedLifecycleEffects';
import type {EventBindingAuthority} from './reviewedEventBinding';
import {validateCompiledActionState} from './liveCompiledEffects';

type Base={readonly id:string;readonly order:number};
export type ReviewedBoundaryEntry=
 | (Base&{readonly kind:'retry';readonly review:ReviewedSpellRetry;readonly source:RuleSource;readonly authority:(state:readonly Combatant[])=>RetryAuthority})
 | (Base&{readonly kind:'recurring-healing';readonly grants:readonly ReviewedRecurringHealing[];readonly authority:(state:readonly Combatant[])=>Omit<EventBindingAuthority,'groups'>});
const type='reviewed.boundary-entry',healingType='reviewed.recurring-healing-batch';
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid boundary evidence');return v;};
const same=(a:unknown,b:unknown)=>equalJson(json(a),json(b));
const noDraw={next:():number=>{throw Error('Boundary preflight must not roll');}};
/** Composition adapter for the EXISTING authenticated native turn boundary.
 * A trusted boundary owner supplies the complete ordered live inventory.
 * One EffectRegistry runner owns sequencing and optional continuations.
 * No separate turn clock, scheduler, command, RNG, or persistence store.
 * A single recurring batch preserves native healing-family arbitration. */
export function composeReviewedBoundary(request:ActionRequest,boundary:RuleEvent,source:RuleSource,entries:readonly ReviewedBoundaryEntry[]){
 if(![request.id,request.actorId,request.actionId,boundary.id,source.id].every(isNonemptyString)||
  !['turn.start','turn.end'].includes(boundary.type)||boundary.transactionId!==request.id||
  boundary.actorId!==request.actorId||boundary.actionId!==request.actionId||request.targetIds.length||boundary.targetIds.length||
  request.choices&&Object.keys(request.choices).length||!entries.length||entries.length>128)
  throw Error('Invalid reviewed boundary identity');
 const ordered=[...entries].sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
 if(ordered.some(e=>!isNonemptyString(e.id)||!Number.isSafeInteger(e.order))||
  new Set(ordered.map(e=>e.id)).size!==ordered.length||new Set(ordered.map(e=>e.order)).size!==ordered.length||
  ordered.filter(e=>e.kind==='recurring-healing').length>1)throw Error('Invalid reviewed boundary order or duplicate family batch');
 const subscriptions=new Set<string>();
 for(const entry of ordered){
  const bindings=entry.kind==='retry'?[entry.review.decision.binding]:entry.grants.map(g=>g.binding);
  if(!bindings.length)throw Error('Empty reviewed boundary batch');
  for(const b of bindings){
   const trigger=b.trigger,key=JSON.stringify([b.groupId,b.subscriptionId]);
   if(trigger.kind!=='turn'||trigger.boundary!==(boundary.type==='turn.start'?'start':'end')||
    (trigger.subject==='origin'?b.originId:b.recipientId)!==boundary.actorId||subscriptions.has(key))
    throw Error('Incompatible or duplicate boundary subscription');
   subscriptions.add(key);
  }
 }
 const definition:ActionDefinition={id:request.actionId,source,automation:'automated',traits:{},costs:[],target:{kind:'self',min:0,max:0},
  effects:ordered.map(e=>({id:e.id,type,data:{kind:e.kind}}))};
 const registry=new EffectRegistry<Combatant[]>();
 const byEffect=new Map(ordered.map(e=>[e.id,e]));
 const retryPorts=new Map(ordered.flatMap(e=>e.kind==='retry'?[[e.id,reviewedSpellRetryPorts(request,boundary,e.review,e.source,e.authority)] as const]:[]));
 const mutationOwners=new Map(ordered.map(e=>[e.kind==='retry'?reviewedSpellRetryChangeId(request,boundary,e.review):JSON.stringify([request.id,boundary.id,e.id,healingType]),e]));
 if(mutationOwners.size!==ordered.length)throw Error('Duplicate boundary change identity');
 function entry(v:EffectInvocation){
  const e=byEffect.get(v.effect.id);
  if(!e||!same(v.action.definition,definition)||v.action.context.instance?.rootId!==request.id||
   v.action.context.actorId!==request.actorId||v.action.costs.length)throw Error('Unbound boundary entry');
  return e;
 }
 function healing(state:readonly Combatant[],e:Extract<ReviewedBoundaryEntry,{kind:'recurring-healing'}>){
  const actor=state.find(a=>a.id===boundary.actorId),ids=new Set(state.map(a=>a.id));
  if(!actor||ids.size!==state.length||actor.compiledEffects&&validateCompiledActionState(actor.compiledEffects,actor.id,ids))
   throw Error('Invalid native boundary actor or compiled effects');
  const result=settleReviewedRecurringHealing(state,boundary,e.grants,{...e.authority(state),groups:actor.compiledEffects?.groups??[]});
  const change:StateChange={id:JSON.stringify([request.id,boundary.id,e.id,healingType]),type:healingType,entityId:actor.id,source,
   data:{consumptionKeys:json(result.consumptionKeys),hp:json(result.state.map(a=>({id:a.id,currentHp:a.currentHp})))}};
  return {result,change};
 }
 function stripBoundary(result:EventResolution):RegisteredEffectResolution{
  // Each old single-retry port emits the boundary on begin. The root now
  // emits it once via onStart, so retain only child evidence here.
  const events=(result.events??[]).filter(e=>{if(e.id!==boundary.id)return true;if(!same(e,boundary))throw Error('Mismatched boundary event');return false;});
  return result.status==='continue'?{...result,events,outcome:'settled'}:{...result,events};
 }
 registry.register({type,outcomes:['settled'],
  validate(state,v){try{
   const e=entry(v);
   if(e.kind==='retry')retryPorts.get(e.id)!.resolvePhased(state,v.action,noDraw);
   else healing(state,e);
   return [];
  }catch(error){return [{code:'reviewed-boundary-preflight',ruleId:v.effect.id,message:String(error)}];}},
  begin(state,v,random){
   const e=entry(v);
   if(e.kind==='retry')return stripBoundary(retryPorts.get(e.id)!.resolvePhased(state,v.action,random));
   const h=healing(state,e);
   return {status:'continue',outcome:'settled',changes:h.result.consumptionKeys.length?[h.change]:[],events:[],trace:[]};
  },
  resume(state,v,continuation,decision,random){
   const e=entry(v);
   if(e.kind!=='retry')throw Error('Boundary entry cannot resume');
   return stripBoundary(retryPorts.get(e.id)!.resumeResolution(state,v.action,continuation,decision,random));
  }
 });
 const mutate:ResolverPorts<Combatant[]>['mutate']=(state,change)=>{
  const e=mutationOwners.get(change.id);
  if(!e)throw Error('Unknown boundary change');
  if(e.kind==='retry')return retryPorts.get(e.id)!.mutate(state,change);
  const h=healing(state,e);
  if(!h.result.consumptionKeys.length||!same(change,h.change))throw Error('Recurring boundary receipt differs from native settlement');
  return h.result.state;
 };
 const ports={...registry.ports(mutate),mutate,
  onStart:(_state:Readonly<Combatant[]>,action:Parameters<ResolverPorts<Combatant[]>['onStart']>[1]):EventResolution=>{
   if(!same(action.definition,definition)||action.context.instance?.rootId!==request.id)throw Error('Wrong boundary root');
   return {status:'continue',changes:[],events:[boundary],trace:[]};
  }};
 return {definition,ports};
}
