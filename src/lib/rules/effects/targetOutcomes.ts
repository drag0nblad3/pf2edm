import {validEffectGroup,type EffectGroup} from './effectGroups';
import {durationActivity,type DurationClockContext} from './durations';

/** Generic, source-owned per-target outcomes. The policy is reviewed data,
 * not a new check, timer, geometry provider, resource owner or transaction.
 * The owning effect supplies the complete eligible roster and native event.
 * Outcome values come from its registered check/effect primitives. */
export type TargetAttemptPolicy='never'|'unresolved'|'nonterminal';
export interface TargetOutcomePolicy {
 readonly ruleId:string;
 readonly outcomes:readonly string[];
 readonly terminal:readonly string[];
 readonly applies:readonly string[];
 readonly onEntry:TargetAttemptPolicy;
 readonly onRetry:TargetAttemptPolicy;
 readonly retainOutside:boolean;
}
export interface TargetOutcomeRecord {
 readonly targetId:string;
 readonly eligible:boolean;
 readonly attempts:number;
 readonly last?:{readonly eventId:string;readonly outcome:string};
}
export interface TargetOutcomeBoundary {
 readonly eventId:string;
 readonly trigger:'entry'|'retry'|'observe';
 /** Complete authoritative set, not a player-supplied shortlist. */
 readonly eligibleIds:readonly string[];
}
export interface TargetOutcomeState {
 readonly groupId:string;
 readonly ownerId:string;
 readonly sourceId:string;
 readonly policyKey:string;
 readonly records:readonly TargetOutcomeRecord[];
 readonly lastBoundary?:TargetOutcomeBoundary;
}
export interface TargetOutcomePlan {
 readonly attempts:readonly string[];
 readonly entered:readonly string[];
 readonly exited:readonly string[];
 readonly replayed:boolean;
}
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const unique=(x:unknown):x is readonly string[]=>Array.isArray(x)&&Array.from(x).every(text)&&new Set(x).size===x.length;
const sorted=(x:readonly string[])=>[...x].sort();
const equalSet=(a:readonly string[],b:readonly string[])=>JSON.stringify(sorted(a))===JSON.stringify(sorted(b));
const modes=['never','unresolved','nonterminal'];
function policyKey(p:TargetOutcomePolicy):string{
 if(!p||!text(p.ruleId)||!unique(p.outcomes)||!p.outcomes.length||p.outcomes.length>64||!unique(p.terminal)||!unique(p.applies)||
   [...p.terminal,...p.applies].some(o=>!p.outcomes.includes(o))||!modes.includes(p.onEntry)||!modes.includes(p.onRetry)||typeof p.retainOutside!=='boolean')
  throw Error('Invalid target outcome policy');
 return JSON.stringify([p.ruleId,sorted(p.outcomes),sorted(p.terminal),sorted(p.applies),p.onEntry,p.onRetry,p.retainOutside]);
}
function validBoundary(b:TargetOutcomeBoundary):boolean{
 return !!b&&text(b.eventId)&&['entry','retry','observe'].includes(b.trigger)&&unique(b.eligibleIds);
}
function requireGroup(group:EffectGroup,clock?:DurationClockContext){
 if(!validEffectGroup(group)||durationActivity(group.duration,clock)!==true)throw Error('Missing active effect group or authoritative clock');
}
function validateState(state:TargetOutcomeState,group:EffectGroup,policy:TargetOutcomePolicy,clock?:DurationClockContext){
 requireGroup(group,clock);
 if(!state||state.groupId!==group.id||state.ownerId!==group.ownerId||state.sourceId!==group.sourceId||state.policyKey!==policyKey(policy)||
   !Array.isArray(state.records)||!unique(state.records.map(r=>r?.targetId))||
   state.records.some(r=>typeof r.eligible!=='boolean'||!Number.isSafeInteger(r.attempts)||r.attempts<0||
     (!policy.retainOutside&&!r.eligible)||(r.attempts===0?r.last!==undefined:!r.last||!text(r.last.eventId)||!policy.outcomes.includes(r.last.outcome))))
  throw Error('Invalid target outcome state or ownership');
 if(state.lastBoundary===undefined?state.records.length!==0:!validBoundary(state.lastBoundary)||
  !equalSet(state.records.filter(r=>r.eligible).map(r=>r.targetId),state.lastBoundary.eligibleIds))
  throw Error('Invalid target outcome boundary state');
}
export function createTargetOutcomeState(group:EffectGroup,policy:TargetOutcomePolicy,clock?:DurationClockContext):TargetOutcomeState{
 requireGroup(group,clock);
 return {groupId:group.id,ownerId:group.ownerId,sourceId:group.sourceId,policyKey:policyKey(policy),records:[]};
}
function applies(r:TargetOutcomeRecord,p:TargetOutcomePolicy){return r.eligible&&r.last!==undefined&&p.applies.includes(r.last.outcome);}
function shouldAttempt(r:TargetOutcomeRecord|undefined,mode:TargetAttemptPolicy,p:TargetOutcomePolicy):boolean{
 if(mode==='never')return false;
 if(!r?.last)return true;
 return mode==='nonterminal'&&!p.terminal.includes(r.last.outcome);
}
/** No dice or state changes. Entry attempts apply only to newly eligible
 * targets; an explicit retry may revisit any eligible nonterminal target.
 * Observe updates membership without granting a free roll. Replaying the
 * latest boundary is idempotent; older replay is owned by the native receipt
 * envelope, not a second event clock maintained here. */
export function planTargetOutcomeBoundary(state:TargetOutcomeState,group:EffectGroup,policy:TargetOutcomePolicy,boundary:TargetOutcomeBoundary,clock?:DurationClockContext):TargetOutcomePlan{
 validateState(state,group,policy,clock);
 if(!validBoundary(boundary))throw Error('Invalid target outcome boundary');
 const prior=state.lastBoundary;
 if(prior?.eventId===boundary.eventId){
  if(prior.trigger!==boundary.trigger||!equalSet(prior.eligibleIds,boundary.eligibleIds))throw Error('Reused boundary ID with different input');
  return {attempts:[],entered:[],exited:[],replayed:true};
 }
 const records=new Map(state.records.map(r=>[r.targetId,r])),eligible=new Set(boundary.eligibleIds);
 const entered=boundary.eligibleIds.filter(id=>!records.get(id)?.eligible);
 const exited=state.records.filter(r=>r.eligible&&!eligible.has(r.targetId)).map(r=>r.targetId);
 const candidates=boundary.trigger==='entry'?entered:boundary.trigger==='retry'?boundary.eligibleIds:[];
 const mode=boundary.trigger==='entry'?policy.onEntry:boundary.trigger==='retry'?policy.onRetry:'never';
 return {attempts:candidates.filter(id=>shouldAttempt(records.get(id),mode,policy)),entered,exited,replayed:false};
}
export interface TargetOutcomeResult {readonly targetId:string;readonly outcome:string}
/** Settle only the exact planned outcome set. Unknown/missing/duplicate
 * outcomes are errors, never defaults. Effect-group membership deltas
 * are intents; the existing group/compiled-effect owner installs or
 * removes exact child occurrences in the same native transaction.
 * This state has no independent persistence authority: callers must bind
 * it to trusted policy, group, source and native receipts at restoration. */
export function settleTargetOutcomeBoundary(state:TargetOutcomeState,group:EffectGroup,policy:TargetOutcomePolicy,boundary:TargetOutcomeBoundary,results:readonly TargetOutcomeResult[],clock?:DurationClockContext){
 const plan=planTargetOutcomeBoundary(state,group,policy,boundary,clock);
 if(!Array.isArray(results)||!unique(results.map(r=>r?.targetId))||results.some(r=>!policy.outcomes.includes(r.outcome))||
   !equalSet(results.map(r=>r.targetId),plan.attempts))throw Error('Outcome results do not match planned attempts');
 const before=state.records.filter(r=>applies(r,policy)).map(r=>r.targetId);
 if(plan.replayed)return {state,desired:before,apply:[] as string[],remove:[] as string[],plan};
 const old=new Map(state.records.map(r=>[r.targetId,r])),outcomes=new Map(results.map(r=>[r.targetId,r.outcome]));
 const eligible=new Set(boundary.eligibleIds);
 const records:TargetOutcomeRecord[]=boundary.eligibleIds.map(id=>{
  const prev=old.get(id),outcome=outcomes.get(id);
  if(outcome===undefined)return prev?{...prev,eligible:true}:{targetId:id,eligible:true,attempts:0};
  const attempts=(prev?.attempts??0)+1;
  if(!Number.isSafeInteger(attempts))throw Error('Target outcome attempt count overflow');
  return {targetId:id,eligible:true,attempts,last:{eventId:boundary.eventId,outcome}};
 });
 if(policy.retainOutside)records.push(...state.records.filter(r=>!eligible.has(r.targetId)).map(r=>({...r,eligible:false})));
 const next:TargetOutcomeState={...state,records,lastBoundary:{...boundary,eligibleIds:[...boundary.eligibleIds]}};
 validateState(next,group,policy,clock);
 const desired=records.filter(r=>applies(r,policy)).map(r=>r.targetId),previous=new Set(before),active=new Set(desired);
 return {state:next,desired,apply:desired.filter(id=>!previous.has(id)),remove:before.filter(id=>!active.has(id)),plan};
}
