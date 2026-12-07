import type { EventResolution,Json,RandomSource,ReactionDecision,RuleEvent,RuleTrace,StateChange } from '../core/contracts';
import { applyChanges,type MutationPort } from '../core/transactions';
import { createActivity,startActivityStep,finishActivityStep,interruptActivity } from '../resolution/activities.mjs';

export type SequentialContinuation={
 activity:ReturnType<typeof createActivity>;
 child?:{id:string;continuation:Json};
};
type Output={changes?:readonly StateChange[];events?:readonly RuleEvent[];trace?:readonly RuleTrace[]};
type ChildPreparation='ready'|'skip'|'interrupt';
export interface SequentialActivityPorts<S,C extends SequentialContinuation>{
 mutate:MutationPort<S>;
 /** Preparation may update the saved child plan, never game state. */
 prepare(state:Readonly<S>,saved:C,index:number):ChildPreparation;
 begin(state:Readonly<S>,saved:C,index:number,id:string,random:RandomSource):EventResolution;
 resume(state:Readonly<S>,saved:C,index:number,id:string,continuation:Json,decision:ReactionDecision,random:RandomSource):EventResolution;
 /** Parent-only effects such as spending Flourish. Never repeated on resume. */
 initialize?(state:Readonly<S>,saved:C):Output;
 /** Optional cleanup of per-child prepared data. */
 finished?(saved:C,index:number):void;
 /** Parent cleanup settles once, on completion or disruption, never on pause. */
 finalize?(state:Readonly<S>,saved:C):Output;
}
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
/** Shared driver for sequential, non-grouped activities. The children own
 * their actual MAP, effects and resource deltas. The activity scheduler owns
 * step identities and optionality. Keep each caller's v1 continuation shape
 * so in-flight checkpoints created by the former individual loops still work. */
export function runSequentialActivity<S,C extends SequentialContinuation>(state:Readonly<S>,saved:C,ports:SequentialActivityPorts<S,C>,random:RandomSource,response?:ReactionDecision):EventResolution{
 if(saved.activity?.status!=='running'||saved.activity.plan?.mapTiming!=='sequential'||!Number.isSafeInteger(saved.activity.index)||saved.activity.index<0||saved.activity.index>=saved.activity.plan.steps.length)throw Error('Invalid sequential activity state');
 let working=structuredClone(state) as S;
 const changes:StateChange[]=[],events:RuleEvent[]=[],trace:RuleTrace[]=[],seen=new Set<string>();
 const append=(r:Output)=>{
   working=applyChanges(working,r.changes??[],ports.mutate,seen);
   changes.push(...r.changes??[]);events.push(...r.events??[]);trace.push(...r.trace??[]);
 };
 const complete=(id:string,outcome:'completed'|'disrupted'|'skipped')=>{
   const index=saved.activity.index;
   saved.activity=finishActivityStep(saved.activity,saved.activity.revision,id,outcome,0,outcome==='disrupted').activity;
   delete saved.child;
   ports.finished?.(saved,index);
 };
 const settle=(r:EventResolution,id:string):EventResolution|undefined=>{
   append(r);
   if(r.status==='pending'){
     saved.child={id,continuation:r.continuation};
     return {...r,changes,events,trace,continuation:json(saved)};
   }
   complete(id,r.status==='disrupted'?'disrupted':'completed');
 };
 if(response){
   if(!saved.activity.active||!saved.child||saved.child.id!==JSON.stringify([saved.activity.instanceId,saved.activity.index]))throw Error('Missing or invalid active subordinate action');
   const {id,continuation}=saved.child;
   const pending=settle(ports.resume(working,saved,saved.activity.index,id,continuation,response,random),id);
   if(pending)return pending;
 }else{
   if(saved.activity.active||saved.child||saved.activity.index!==0||saved.activity.revision!==0)throw Error('Cannot initialize an active or previously started activity');
   if(ports.initialize)append(ports.initialize(working,saved));
 }
 while(saved.activity.status==='running'){
   const index=saved.activity.index,preparation=ports.prepare(working,saved,index);
   if(preparation==='interrupt'){
     saved.activity=interruptActivity(saved.activity,saved.activity.revision).activity;break;
   }
   const started=startActivityStep(saved.activity,saved.activity.revision);saved.activity=started.activity;
   const id=started.child.instanceId;
   if(preparation==='skip'){complete(id,'skipped');continue;}
   const pending=settle(ports.begin(working,saved,index,id,random),id);
   if(pending)return pending;
 }
 if(ports.finalize)append(ports.finalize(working,saved));
 return {status:saved.activity.status==='disrupted'?'disrupted':'continue',changes,events,trace};
}
