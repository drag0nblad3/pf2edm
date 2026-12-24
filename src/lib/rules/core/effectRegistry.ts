import type { EffectDefinition, EventResolution, Json, RandomSource, ReactionDecision, RuleEvent, RuleIssue, RuleTrace, StateChange } from './contracts';
import type { PreparedAction, ResolverPorts } from './actionResolver';
import { equalJson, isJson, isRecord, isNonemptyString } from './predicates';
import { effectOutcomeTests, validEffectOutcomeGate } from './definitionValidation';
import { applyChanges, type MutationPort } from './transactions';
import {selectRecipientGroups} from './recipientGroups';

export interface EffectInvocation {
  readonly action: PreparedAction;
  readonly effect: EffectDefinition;
  /** Definition index, not the flattened execution position. */
  readonly index: number;
  /** Present only for target-scoped effects. Root context remains unchanged. */
  readonly targetId?: string;
  /** Zero-based occurrence within a source-reviewed repeated recipient group. */
  readonly targetOccurrence?: number;
  /** Stable namespace for this effect occurrence, independent of display name. */
  readonly occurrenceId: string;
  /** Resolved only by the transaction runner, never request input. */
  readonly inputValue?:number;
  /** Every amount the same producer recorded, by output name. */
  readonly inputValues?:Readonly<Record<string,number>>;
}
/** Completed declared producers return exactly one of their outcomes.
 * Pending/disrupted results cannot manufacture a completed outcome. */
export type RegisteredEffectResolution = EventResolution & {readonly outcome?:string;readonly selectedRecipientIds?:readonly string[]};
export interface EffectHandler<S> {
  readonly type: string;
  readonly outcomes?:readonly string[];
  /** Named nonnegative integer outputs reconstructed from native deltas. */
  readonly numericOutputs?:readonly string[];
  readNumericOutputs?(invocation:EffectInvocation,changes:readonly StateChange[]):Readonly<Record<string,number>>;
  readonly numericInput?:true;
  /** Action-wide selection producer; output is a subset of authoritative root candidates. */
  readonly recipientOutput?:true;
  /** Explicit opt-in: handler must use targetId and occurrenceId for recipient authority. */
  readonly targetScoped?: true;
  /** Explicit receipt and settlement support for repeated target occurrences. */
  readonly repeatedTargetScoped?: true;
  /** Pure preflight: schema, supported variants and required dependencies.
   * Must not roll, consume resources or evaluate future check outcomes. */
  validate(state: Readonly<S>, invocation: EffectInvocation): readonly RuleIssue[];
  /** Pure preflight, optional: the outcomes this producer can still return
   * for this state (a subset of `outcomes`). Effects gated only on outcomes it
   * cannot return are dormant: not preflighted, and never run. */
  possibleOutcomes?(state: Readonly<S>, invocation: EffectInvocation): readonly string[];
  begin(state: Readonly<S>, invocation: EffectInvocation, random: RandomSource): RegisteredEffectResolution;
  resume?(state: Readonly<S>, invocation: EffectInvocation, continuation: Json,
    decision: ReactionDecision, random: RandomSource): RegisteredEffectResolution;
}
type EffectPorts<S> = Pick<ResolverPorts<S>, 'effectSupport' | 'effectOutcomeSupport' | 'resolvePhased' | 'resumeResolution'>;
type OutcomeState={readonly status:'completed'|'skipped';readonly outcome?:string;readonly values?:Readonly<Record<string,number>>;readonly recipients?:readonly string[]};
const outcomeKey=(v:unknown):v is string=>typeof v==='string'&&/^[a-z][a-zA-Z0-9-]*$/.test(v);
const json=(v:unknown):Json=>JSON.parse(JSON.stringify(v)) as Json;
const outcomeEvent=(v:EffectInvocation,result:OutcomeState):RuleEvent=>{
  const {instance,actorId,targetIds,actionId}=v.action.context;
  if(!instance)throw Error('Missing composed effect execution instance');
  return {id:v.occurrenceId+':outcome',type:'effect.outcome',transactionId:instance.rootId,actorId,actionId,targetIds:v.targetId===undefined?[...targetIds]:[v.targetId],instance,
    data:{effectId:v.effect.id,occurrenceId:v.occurrenceId,status:result.status,...(result.outcome===undefined?{}:{outcome:result.outcome}),...(result.values===undefined?{}:{values:result.values}),...(result.recipients===undefined?{}:{recipients:result.recipients}),...(v.targetOccurrence===undefined?{}:{targetOccurrence:v.targetOccurrence})}};
};
export const effectOccurrenceKey=(instanceId:string,effectId:string,targetId?:string,targetOccurrence?:number):string=>
  JSON.stringify(targetId===undefined?[instanceId,effectId]:targetOccurrence===undefined?[instanceId,effectId,targetId]:[instanceId,effectId,targetId,targetOccurrence]);
const occurrenceKey=effectOccurrenceKey;
function repeatedGroup(action:PreparedAction,effect:EffectDefinition){
 return effect.recipientGroup!==undefined&&action.definition.target.groups?.some(g=>g.key===effect.recipientGroup&&g.repeat===true)===true;
}
function dependencyOccurrence(v:EffectInvocation,producer:EffectDefinition|undefined,targetId?:string){
 if(!producer)throw Error('Missing preceding effect definition');
 return occurrenceKey(v.action.context.instance!.id,producer.id,targetId,repeatedGroup(v.action,producer)?v.targetOccurrence:undefined);
}
const gateAllows=(invocation:EffectInvocation,outcomes:ReadonlyMap<string,OutcomeState>):boolean=>{
  const {effect,action,targetId}=invocation;
  if(effect.selectedBy){
    const selected=outcomes.get(occurrenceKey(action.context.instance!.id,effect.selectedBy));
    if(!selected)throw Error('Missing preceding recipient selection');
    if(selected.status!=='completed'||!selected.recipients?.includes(targetId!))return false;
  }
  if(!effect.when)return true;
  return effectOutcomeTests(effect.when).every(test=>{
    const dependency=action.definition.effects.find(e=>e.id===test.effectId);
    const prior=outcomes.get(dependencyOccurrence(invocation,dependency,dependency?.scope==='target'?targetId:undefined));
    if(!prior)throw Error('Missing required preceding effect outcome');
    return prior.status==='completed'&&prior.outcome!==undefined&&test.outcomes.includes(prior.outcome);
  });
};

/** Only the exact prior native occurrence may supply an input. A single
 * target can feed one action-wide consumer; no implicit multi-target sum. */
function withInput(v:EffectInvocation,results:ReadonlyMap<string,OutcomeState>):EffectInvocation{
 const read=v.effect.read;if(!read)return v;
 const producer=v.action.definition.effects.find(e=>e.id===read.effectId)!;
 const target=producer.scope==='target'?(v.targetId??v.action.context.targetIds[0]):undefined;
 const prior=results.get(dependencyOccurrence(v,producer,target));
 const value=prior?.values?.[read.output];
 if(prior?.status!=='completed'||typeof value!=='number'||!Number.isSafeInteger(value)||value<0)throw Error('Missing prior native numeric output');
 return {...v,inputValue:value,inputValues:prior.values};
}
function recipientOutput<S>(handler:EffectHandler<S>,v:EffectInvocation,value:unknown):readonly string[]|undefined{
 if(!handler.recipientOutput){if(value!==undefined)throw Error('Unexpected recipient output');return;}
 if(v.effect.scope==='target'||!Array.isArray(value)||!value.every(id=>isNonemptyString(id)&&v.action.context.targetIds.includes(id))||new Set(value).size!==value.length)throw Error('Invalid native recipient output');
 const {min,max}=v.effect.data;
 if(typeof min!=='number'||typeof max!=='number'||value.length<min||value.length>max)throw Error('Invalid selection cardinality');
 return [...value];
}
function readsFrom(v:EffectInvocation){return v.action.definition.effects.some(e=>e.read?.effectId===v.effect.id);}
function numericOutputs<S>(handler:EffectHandler<S>,v:EffectInvocation,changes:readonly StateChange[]){
 if(!readsFrom(v))return undefined;
 const names=handler.numericOutputs,values=handler.readNumericOutputs?.(v,changes);
 if(!names||!isRecord(values)||Object.keys(values).length!==names.length||
  !names.every(k=>Object.hasOwn(values,k)&&typeof values[k]==='number'&&Number.isSafeInteger(values[k])&&values[k]>=0))throw Error('Invalid native numeric output');
 return values;
}
export class EffectRegistry<S> {
  private readonly handlers = new Map<string, EffectHandler<S>>();
  private readonly domains = new Map<string,readonly string[]>();
  register(handler: EffectHandler<S>): void {
    if (!isNonemptyString(handler.type) || this.handlers.has(handler.type)) throw new Error('Invalid or duplicate effect handler: ' + handler.type);
    const outcomes=handler.outcomes;
    if(outcomes!==undefined&&(!Array.isArray(outcomes)||!outcomes.length||outcomes.length>64||
      !Array.from(outcomes).every(outcomeKey)||new Set(outcomes).size!==outcomes.length))throw Error('Invalid effect outcome domain: '+handler.type);
    if(handler.numericOutputs!==undefined&&(!Array.isArray(handler.numericOutputs)||!handler.numericOutputs.length||
      handler.numericOutputs.length>32||!handler.numericOutputs.every(outcomeKey)||new Set(handler.numericOutputs).size!==handler.numericOutputs.length||!handler.readNumericOutputs))
      throw Error('Invalid numeric output contract: '+handler.type);
    this.handlers.set(handler.type,handler);
    if(outcomes!==undefined)this.domains.set(handler.type,[...outcomes]);
  }
  private schedule(action: PreparedAction,history:readonly RuleEvent[]=[]): EffectInvocation[] {
    const instance=action.context.instance;
    if(!instance)throw Error('Missing effect execution instance');
    return action.definition.effects.flatMap((effect,index)=>{
      let targets:readonly (string|undefined)[]=effect.scope==='target'?(effect.recipientGroup===undefined?action.context.targetIds:action.context.recipientGroups?.[effect.recipientGroup]??[]):[undefined];
      // Prior selection receipts preserve declared order without changing
      // root identity or introducing a new recipient. Unselected slots are
      // retained after selected slots so skipped outcomes stay replayable.
      if(effect.selectedBy){
        const receipt=history.find(e=>e.type==='effect.outcome'&&e.data.effectId===effect.selectedBy&&e.data.status==='completed');
        const ids=receipt?.data.recipients;
        if(Array.isArray(ids)&&ids.every(id=>isNonemptyString(id)&&action.context.targetIds.includes(id))&&new Set(ids).size===ids.length){
          const ordered=ids.filter((id):id is string=>isNonemptyString(id)&&targets.includes(id));
          targets=[...ordered,...targets.filter(id=>id===undefined||!ordered.includes(id))];
        }
      }
      const repeat=repeatedGroup(action,effect);
      return targets.map((targetId,ordinal)=>({action,effect,index,...(targetId===undefined?{}:{targetId}),...(repeat?{targetOccurrence:ordinal}:{}),
        occurrenceId:occurrenceKey(instance.id,effect.id,targetId,repeat?ordinal:undefined)}));
    });
  }
  /** Validate every dependency before any effect or payment, including
   * branches not taken at runtime. A producer's declared outcomes are the
   * only legal gate values; display names and client choices cannot drive it. */
  private compositionIssues(action:PreparedAction):RuleIssue[]{
    const issues:RuleIssue[]=[],prior=new Map<string,{domain:readonly string[]|undefined;target:boolean;group?:string;selectedBy?:string;recipientOutput?:true}>();
    const targets=action.context.targetIds;
    const declarations=action.definition.target.groups,groups=action.context.recipientGroups;
    if(declarations||groups){
      const candidates=targets.map(id=>({id}));
      const bound=declarations&&groups&&Object.keys(groups).length===declarations.length&&declarations.every(d=>Object.hasOwn(groups,d.key)&&Array.isArray(groups[d.key]))?
        selectRecipientGroups(declarations.map(d=>({key:d.key,candidates,ids:groups[d.key],policy:{min:d.min,max:d.max,repeat:d.repeat}})),action.definition.target.groupOverlap!):undefined;
      if(!bound?.ok||new Set(bound.groups.flatMap(g=>g.targets.map(t=>t.id))).size!==targets.length)
        issues.push({code:'invalid-recipient-groups',ruleId:action.definition.id,message:'Named groups must bind the authoritative root roster with declared cardinality and overlap'});
    }
    if(action.definition.effects.some(e=>e.scope==='target')&&(!targets.length&&!(action.definition.target.kind==='area'&&action.definition.target.min===0&&action.definition.effects.some(e=>e.scope==='action'&&e.type==='primitive.native-terrain'))||!targets.every(isNonemptyString)||new Set(targets).size!==targets.length))
      issues.push({code:'invalid-effect-targets',ruleId:action.definition.id,message:'Target composition requires a nonempty unique authoritative target list'});
    for(const effect of action.definition.effects){
      const target=effect.scope==='target';
      if(effect.recipientGroup!==undefined&&(!target||!declarations?.some(d=>d.key===effect.recipientGroup)))issues.push({code:'invalid-effect-group',ruleId:effect.id,message:'Effect recipient group is not declared'});
      if(repeatedGroup(action,effect)&&(!this.handlers.get(effect.type)?.repeatedTargetScoped||effect.selectedBy!==undefined))issues.push({code:'unsupported-repeat-target',ruleId:effect.id,message:'Repeated group needs an explicitly occurrence-safe native handler; dynamic subsets are distinct'});
      if(effect.selectedBy!==undefined&&(!target||!prior.get(effect.selectedBy)?.recipientOutput))issues.push({code:'invalid-recipient-selection',ruleId:effect.id,message:'Target leaf requires an earlier native recipient selection'});
      if(this.handlers.get(effect.type)?.recipientOutput&&target)issues.push({code:'invalid-recipient-producer',ruleId:effect.id,message:'Recipient selection must be action-wide'});
      if(target&&this.handlers.get(effect.type)?.targetScoped!==true)
        issues.push({code:'unsupported-effect-scope',ruleId:effect.id,message:'Handler has not declared target-scope support'});
      if(effect.when!==undefined){
        const gate=effect.when;
        if(!validEffectOutcomeGate(gate)||!effectOutcomeTests(gate).every(test=>{
          const producer=prior.get(test.effectId);
          return !!producer?.domain&&(target||!producer.target)&&(!producer.target||producer.group===undefined||producer.group===effect.recipientGroup)&&test.outcomes.every(o=>producer.domain!.includes(o));
        }))
          issues.push({code:'invalid-effect-dependency',ruleId:effect.id,source:action.definition.source,message:'Gate requires an earlier compatible outcome producer and declared values'});
      }
      if(effect.read!==undefined){
        const read=effect.read,producer=action.definition.effects.find(e=>e.id===read.effectId),p=prior.get(read.effectId);
        const singleton=action.definition.target.min===1&&action.definition.target.max===1&&targets.length===1;
        const guard=producer?.when?effectOutcomeTests(producer.when):[];
        const consumer=effect.when?effectOutcomeTests(effect.when):[];
        if(!p||!producer||!this.handlers.get(effect.type)?.numericInput||
           !this.handlers.get(producer.type)?.numericOutputs?.includes(read.output)||
           p.target&&!target&&!singleton||p.group!==undefined&&p.group!==effect.recipientGroup||p.selectedBy!==undefined&&p.selectedBy!==effect.selectedBy||
           !guard.every(g=>consumer.some(c=>c.effectId===g.effectId&&c.outcomes.every(o=>g.outcomes.includes(o)))))
          issues.push({code:'invalid-effect-value-dependency',ruleId:effect.id,message:'Numeric input needs an earlier compatible native producer, scope and reachable gate'});
      }
      prior.set(effect.id,{domain:this.domains.get(effect.type),target,group:effect.recipientGroup,selectedBy:effect.selectedBy,recipientOutput:this.handlers.get(effect.type)?.recipientOutput});
    }
    return issues;
  }
  /** Rebuild prior branch facts from the actual transaction event history,
   * not a second mutable map serialized inside the effect continuation.
   * Validates the prefix and rejects missing, extra or inconsistent events.
   * The enclosing snapshot/checkpoint owner still authenticates the history. */
  private restoreOutcomes(schedule:readonly EffectInvocation[],from:number,history:readonly RuleEvent[],priorChanges:readonly StateChange[]):Map<string,OutcomeState>{
    const results=new Map<string,OutcomeState>(),recorded=history.filter(e=>e.type==='effect.outcome');
    let next=0;
    for(let i=0;i<from;i++){
      const invocation=schedule[i],effect=invocation.effect,handler=this.handlers.get(effect.type);
      if(!handler)throw Error('Effect handler unavailable: '+effect.type);
      const domain=this.domains.get(effect.type);
      if(!domain&&!handler.recipientOutput&&!effect.when&&!effect.read&&!readsFrom(invocation)&&invocation.targetId===undefined)continue;
      const allowed=gateAllows(invocation,results),event=recorded[next++];
      const outcome=event?.data.outcome;
      if(allowed&&domain&&(typeof outcome!=='string'||!domain.includes(outcome)))throw Error('Invalid preceding effect outcome');
      if(allowed)withInput(invocation,results);
      const values=allowed?numericOutputs(handler,invocation,priorChanges):undefined;
      const recipients=allowed?recipientOutput(handler,invocation,event?.data.recipients):undefined;
      const state:OutcomeState=allowed?{status:'completed',...(domain?{outcome:outcome as string}:{}),...(values?{values}:{}),...(recipients?{recipients}:{})}:{status:'skipped'};
      if(!event||!equalJson(json(event),json(outcomeEvent(invocation,state))))throw Error('Malformed preceding effect outcome receipt');
      results.set(invocation.occurrenceId,state);
    }
    if(next!==recorded.length)throw Error('Unexpected effect outcome receipt');
    return results;
  }
  support(state: Readonly<S>, action: PreparedAction): RuleIssue[] {
    const issues: RuleIssue[] = this.compositionIssues(action);
    if(issues.length)return issues;
    // Producer outcomes still possible at preflight; dormant occurrences map to [].
    const possible=new Map<string,readonly string[]>();
    const key=(effectId:string,targetId?:string)=>JSON.stringify([effectId,targetId??null]);
    for (const invocation of this.schedule(action)) {
      const {effect}=invocation,handler=this.handlers.get(effect.type);
      const dormant=!!effect.when&&effectOutcomeTests(effect.when).some(test=>{
        const dependency=action.definition.effects.find(e=>e.id===test.effectId);
        const known=possible.get(key(test.effectId,dependency?.scope==='target'?invocation.targetId:undefined));
        return known!==undefined&&!known.some(o=>test.outcomes.includes(o));
      });
      const own=key(effect.id,effect.scope==='target'?invocation.targetId:undefined);
      if(dormant){possible.set(own,[]);continue;}
      if (!handler) issues.push({ code: 'unsupported-effect', ruleId: effect.id, source: action.definition.source, message: 'No effect handler for ' + effect.type });
      else {
        issues.push(...handler.validate(state, invocation));
        if(handler.possibleOutcomes){
          const domain=this.domains.get(effect.type)??[],out=handler.possibleOutcomes(state,invocation);
          if(!out.every(o=>domain.includes(o)))throw Error('Possible outcomes outside the domain: '+effect.type);
          possible.set(own,[...out]);
        }
      }
    }
    return issues;
  }

  /** Pure runner. Apply changes only on a private clone to let the next handler
   * observe the result. The root resolver applies returned deltas authoritatively.
   * Handlers own actual PF2e mechanics and intra-effect timing. */
  ports(mutate: MutationPort<S>): EffectPorts<S> {
    const run = (state: Readonly<S>, action: PreparedAction, random: RandomSource,
      from: number, response?: { continuation: Json; decision: ReactionDecision }, history:readonly RuleEvent[]=[],priorChanges:readonly StateChange[]=[]): EventResolution => {
      const invalid=this.compositionIssues(action);if(invalid.length)throw Error(invalid.map(i=>i.message).join('; '));
      let schedule=this.schedule(action,history);
      const outcomes=this.restoreOutcomes(schedule,from,history,priorChanges);
      let working = structuredClone(state) as S;
      const changes: StateChange[] = [], events: RuleEvent[] = [], trace: RuleTrace[] = [];
      const seen = new Set<string>();
      for (let index = from; index < schedule.length; index++) {
        const invocation = schedule[index];
        const handler = this.handlers.get(invocation.effect.type);
        if (!handler) throw new Error('Effect handler unavailable: ' + invocation.effect.type);
        if(!gateAllows(invocation,outcomes)){
          if(index===from&&response)throw Error('Cannot resume a skipped effect');
          const skipped:OutcomeState={status:'skipped'};
          outcomes.set(invocation.occurrenceId,skipped);events.push(outcomeEvent(invocation,skipped));
          continue;
        }
        const input=withInput(invocation,outcomes);
        const result = index === from && response
          ? (() => {
            if (!handler.resume) throw new Error('Effect continuation handler unavailable');
            return handler.resume(working, input, response.continuation, response.decision, random);
          })()
          : handler.begin(working, input, random);
        if(result.events?.some(e=>e.type==='effect.outcome'))throw Error('Effect outcome events are registry-owned');
        const domain=this.domains.get(invocation.effect.type);
        let branchEvent:RuleEvent|undefined;
        if(result.status==='continue'){
          if(domain?(typeof result.outcome!=='string'||!domain.includes(result.outcome)):result.outcome!==undefined)
            throw Error('Effect result outside declared outcome domain: '+invocation.effect.type);
          const recipients=recipientOutput(handler,invocation,result.selectedRecipientIds);
          if(domain||handler.recipientOutput||invocation.effect.when||invocation.effect.read||readsFrom(invocation)||invocation.targetId!==undefined){
            const values=numericOutputs(handler,invocation,[...priorChanges,...changes,...(result.changes??[])]);
            const completed:OutcomeState={status:'completed',...(result.outcome===undefined?{}:{outcome:result.outcome}),...(values?{values}:{}),...(recipients?{recipients}:{})};
            outcomes.set(invocation.occurrenceId,completed);
            branchEvent=outcomeEvent(invocation,completed);
          }
        }else if(result.outcome!==undefined||result.selectedRecipientIds!==undefined)throw Error('Unfinished effect cannot publish an outcome');
        const delta=result.changes??[];
        working=applyChanges(working,delta,mutate,seen);
        changes.push(...delta);events.push(...(result.events??[]));trace.push(...(result.trace??[]));
        if(branchEvent)events.push(branchEvent);
        if(result.status==='continue'&&handler.recipientOutput)schedule=this.schedule(action,[...history,...events]);
        if (result.status === 'disrupted') return { status: 'disrupted', changes, events, trace };
        if (result.status === 'pending') {
          if (!handler.resume || !result.windowId || !isJson(result.continuation)) throw new Error('Effect cannot suspend without a resumable JSON continuation and window ID');
          return { ...result, changes, events, trace, continuation: {
            kind: 'registered-effects-v1', index, effectId: invocation.effect.id,
            occurrenceId: invocation.occurrenceId, inner: result.continuation,
          } };
        }
      }
      return { status: 'continue', changes, events, trace };
    };
    return {
      effectSupport: (state, action) => this.support(state, action),
      effectOutcomeSupport: action=>this.compositionIssues(action),
      resolvePhased: (state, action, random) => run(state, action, random, 0),
      resumeResolution: (state, action, continuation, decision, random, history) => {
        if (!isRecord(continuation) || continuation.kind !== 'registered-effects-v1' ||
            typeof continuation.index !== 'number' || !Number.isSafeInteger(continuation.index) ||
            continuation.index < 0 || !isJson(continuation.inner)) throw new Error('Malformed effect continuation');
        const invocation = this.schedule(action,history?.events??[])[continuation.index];
        if(!invocation)throw Error('Effect continuation position out of range');
        if (continuation.effectId !== invocation.effect.id || continuation.occurrenceId !== invocation.occurrenceId) throw new Error('Effect continuation identity mismatch');
        return run(state, action, random, continuation.index, { continuation: continuation.inner, decision },history?.events??[],history?.changes??[]);
      },
    };
  }
}
