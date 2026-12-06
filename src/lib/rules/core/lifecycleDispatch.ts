import type {ActionRequest,RuleEvent,RuleSource,ResolutionOutput,StateChange} from './contracts';
import {isNonemptyString,isJson} from './predicates';
import {applyChanges,validateEvents,type MutationPort} from './transactions';

/** A subscription is an independently bound, live occurrence, not source
 * catalog metadata. The owner supplies a complete authoritative inventory.
 * Only deterministic post-resolution settlement is supported here:
 * interrupting reactions continue to use the existing reaction windows. */
export interface LifecycleSubscription {
 readonly id:string;
 readonly ownerId:string;
 readonly source:RuleSource;
 readonly applicationId:string;
 readonly type:string;
 readonly events:readonly RuleEvent['type'][];
 /** Explicit stable ordering, never incidental map or actor order. */
 readonly order:number;
}
export interface LifecycleInvocation {
 readonly subscription:LifecycleSubscription;
 readonly event:RuleEvent;
 readonly occurrenceId:string;
}
export interface LifecycleHandler<S> {
 readonly type:string;
 /** Called only for an authoritative live occurrence in this phase. */
 settle(state:Readonly<S>,invocation:LifecycleInvocation):ResolutionOutput;
}
const text=isNonemptyString;
function requireSubscription(s:LifecycleSubscription){
 if(!s||![s.id,s.ownerId,s.applicationId,s.source?.id,s.source?.name,s.type].every(text)||
   !Number.isSafeInteger(s.order)||!Array.isArray(s.events)||!s.events.length||!s.events.every(text)||new Set(s.events).size!==s.events.length)
  throw Error('Malformed lifecycle subscription');
}
const order=(a:LifecycleSubscription,b:LifecycleSubscription)=>a.order-b.order||(a.id<b.id?-1:a.id>b.id?1:0);
/** Native post-resolution subscriber dispatcher. No public command, resource
 * payment, RNG or commit path. All changes are returned to the root resolver.
 * Input events are already settled on the private action state. Newly emitted
 * events are receipt evidence, not recursively executed in this initial slice.
 * Handlers must not depend on an earlier transient position in this phase;
 * movement reactions / before-roll mechanics still belong to their windows. */
export class LifecycleDispatch<S>{
 private readonly handlers=new Map<string,LifecycleHandler<S>>();
 register(handler:LifecycleHandler<S>){
  if(!text(handler.type)||this.handlers.has(handler.type))throw Error('Invalid or duplicate lifecycle handler');
  this.handlers.set(handler.type,handler);
 }
 ports(mutate:MutationPort<S>,subscriptions:(state:Readonly<S>)=>readonly LifecycleSubscription[]){
  return (state:Readonly<S>,request:ActionRequest,history:Readonly<ResolutionOutput>):ResolutionOutput=>{
   validateEvents(request,history);
   let working=structuredClone(state) as S;
   const changes:StateChange[]=[],events:RuleEvent[]=[],trace:ResolutionOutput['trace'][number][]=[];
   const seen=new Set(history.changes.map(c=>c.id));
   const existingEvents=new Set(history.events.map(e=>e.id));
   const input=history.events;
   const inventory=()=>{
    const live=[...subscriptions(working)];
    for(const s of live){requireSubscription(s);if(!this.handlers.has(s.type))throw Error('Unsupported lifecycle handler: '+s.type);}
    if(new Set(live.map(s=>s.id)).size!==live.length)throw Error('Duplicate lifecycle subscription');
    return live.sort(order);
   };
   // Validate the entire initial inventory even if no event matches.
   const initial=inventory();
   // Snapshot occurrence identity at start: effects created by a subscriber
   // are not granted retroactive access to this already-settled event batch.
   const known=new Map(initial.map(s=>[s.id,JSON.stringify(s)]));
   for(const event of input){
    const eligible=inventory().filter(s=>known.has(s.id)&&s.events.includes(event.type));
    for(const candidate of eligible){
     const live=inventory().find(s=>s.id===candidate.id);
     if(!live)continue;
     if(JSON.stringify(live)!==known.get(live.id))throw Error('Lifecycle subscription changed during settlement');
     const invocation={subscription:live,event,occurrenceId:JSON.stringify([request.id,event.id,live.id,live.applicationId])};
     const result=this.handlers.get(live.type)!.settle(structuredClone(working),structuredClone(invocation));
     if(!result||!isJson(result)||!Array.isArray(result.changes)||!Array.isArray(result.events)||!Array.isArray(result.trace))throw Error('Invalid lifecycle output');
     // Every change/event is owned by the precise invocation; no independent
     // effect transaction or reuse of an unrelated receipt ID.
     for(const c of result.changes)if(!c.id.startsWith(invocation.occurrenceId+':')||c.source.id!==live.source.id)throw Error('Invalid lifecycle change ownership');
     for(const e of result.events){
      if(!e.id.startsWith(invocation.occurrenceId+':')||e.transactionId!==request.id||e.parentEventId!==event.id||existingEvents.has(e.id))throw Error('Invalid lifecycle event ownership');
      existingEvents.add(e.id);
     }
     working=applyChanges(working,result.changes,mutate,seen);
     changes.push(...result.changes);events.push(...result.events);trace.push(...result.trace);
    }
   }
   // Unknown newly created handlers must still fail closed.
   inventory();
   return {changes,events,trace};
  };
 }
}
