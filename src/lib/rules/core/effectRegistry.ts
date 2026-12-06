import type { EffectDefinition, EventResolution, Json, RandomSource, ReactionDecision, RuleEvent, RuleIssue, RuleTrace, StateChange } from './contracts';
import type { PreparedAction, ResolverPorts } from './actionResolver';
import { equalJson, isJson, isRecord, isNonemptyString } from './predicates';
import { validEffectOutcomeGate } from './definitionValidation';
import { applyChanges, type MutationPort } from './transactions';

export interface EffectInvocation {
  readonly action: PreparedAction;
  readonly effect: EffectDefinition;
  readonly index: number;
  /** Stable namespace for this effect occurrence, independent of display name. */
  readonly occurrenceId: string;
}
/** Completed declared producers return exactly one of their outcomes.
 * Pending/disrupted results cannot manufacture a completed outcome. */
export type RegisteredEffectResolution = EventResolution & {readonly outcome?:string};
export interface EffectHandler<S> {
  readonly type: string;
  readonly outcomes?:readonly string[];
  /** Pure preflight: schema, supported variants and required dependencies.
   * Must not roll, consume resources or evaluate future check outcomes. */
  validate(state: Readonly<S>, invocation: EffectInvocation): readonly RuleIssue[];
  begin(state: Readonly<S>, invocation: EffectInvocation, random: RandomSource): RegisteredEffectResolution;
  resume?(state: Readonly<S>, invocation: EffectInvocation, continuation: Json,
    decision: ReactionDecision, random: RandomSource): RegisteredEffectResolution;
}
type EffectPorts<S> = Pick<ResolverPorts<S>, 'effectSupport' | 'resolvePhased' | 'resumeResolution'>;
type OutcomeState={readonly status:'completed'|'skipped';readonly outcome?:string};
const outcomeKey=(v:unknown):v is string=>typeof v==='string'&&/^[a-z][a-zA-Z0-9-]*$/.test(v);
const json=(v:unknown):Json=>JSON.parse(JSON.stringify(v)) as Json;
const outcomeEvent=(v:EffectInvocation,result:OutcomeState):RuleEvent=>{
  const {instance,actorId,targetIds,actionId}=v.action.context;
  if(!instance)throw Error('Missing composed effect execution instance');
  return {id:v.occurrenceId+':outcome',type:'effect.outcome',transactionId:instance.rootId,actorId,actionId,targetIds:[...targetIds],instance,
    data:{effectId:v.effect.id,occurrenceId:v.occurrenceId,status:result.status,...(result.outcome===undefined?{}:{outcome:result.outcome})}};
};
const gateAllows=(effect:EffectDefinition,outcomes:ReadonlyMap<string,OutcomeState>):boolean=>{
  if(!effect.when)return true;
  const prior=outcomes.get(effect.when.effectId);
  if(!prior)throw Error('Missing required preceding effect outcome');
  return prior.status==='completed'&&prior.outcome!==undefined&&effect.when.outcomes.includes(prior.outcome);
};

export class EffectRegistry<S> {
  private readonly handlers = new Map<string, EffectHandler<S>>();
  register(handler: EffectHandler<S>): void {
    if (!isNonemptyString(handler.type) || this.handlers.has(handler.type)) throw new Error('Invalid or duplicate effect handler: ' + handler.type);
    const outcomes=handler.outcomes;
    if(outcomes!==undefined&&(!Array.isArray(outcomes)||!outcomes.length||outcomes.length>64||
      !Array.from(outcomes).every(outcomeKey)||new Set(outcomes).size!==outcomes.length))throw Error('Invalid effect outcome domain: '+handler.type);
    this.handlers.set(handler.type,{...handler,...(outcomes===undefined?{}:{outcomes:[...outcomes]})});
  }
  private invocation(action: PreparedAction, index: number): EffectInvocation {
    const effect = action.definition.effects[index], instance = action.context.instance;
    if (!effect || !instance) throw new Error('Missing effect or execution instance');
    return { action, effect, index, occurrenceId: JSON.stringify([instance.id, effect.id]) };
  }
  /** Validate every dependency before any effect or payment, including
   * branches not taken at runtime. A producer's declared outcomes are the
   * only legal gate values; display names and client choices cannot drive it. */
  private compositionIssues(action:PreparedAction):RuleIssue[]{
    const issues:RuleIssue[]=[],prior=new Map<string,readonly string[]|undefined>();
    for(const effect of action.definition.effects){
      if(effect.when!==undefined){
        const gate=effect.when,domain=validEffectOutcomeGate(gate)?prior.get(gate.effectId):undefined;
        if(!domain||!gate.outcomes.every(o=>domain.includes(o)))issues.push({code:'invalid-effect-dependency',ruleId:effect.id,source:action.definition.source,message:'Gate requires an earlier registered outcome producer and declared outcome values'});
      }
      prior.set(effect.id,this.handlers.get(effect.type)?.outcomes);
    }
    return issues;
  }
  /** Rebuild prior branch facts from the actual transaction event history,
   * not a second mutable map serialized inside the effect continuation.
   * Validates the prefix and rejects missing, extra or inconsistent events.
   * The enclosing snapshot/checkpoint owner still authenticates the history. */
  private restoreOutcomes(action:PreparedAction,from:number,history:readonly RuleEvent[]):Map<string,OutcomeState>{
    const results=new Map<string,OutcomeState>(),recorded=history.filter(e=>e.type==='effect.outcome');
    let next=0;
    for(let i=0;i<from;i++){
      const invocation=this.invocation(action,i),effect=invocation.effect,handler=this.handlers.get(effect.type);
      if(!handler)throw Error('Effect handler unavailable: '+effect.type);
      if(!handler.outcomes&&!effect.when)continue;
      const allowed=gateAllows(effect,results),event=recorded[next++];
      const outcome=event?.data.outcome;
      if(allowed&&handler.outcomes&&(typeof outcome!=='string'||!handler.outcomes.includes(outcome)))throw Error('Invalid preceding effect outcome');
      const state:OutcomeState=allowed?{status:'completed',...(handler.outcomes?{outcome:outcome as string}:{})}:{status:'skipped'};
      if(!event||!equalJson(json(event),json(outcomeEvent(invocation,state))))throw Error('Malformed preceding effect outcome receipt');
      results.set(effect.id,state);
    }
    if(next!==recorded.length)throw Error('Unexpected effect outcome receipt');
    return results;
  }
  support(state: Readonly<S>, action: PreparedAction): RuleIssue[] {
    const issues: RuleIssue[] = this.compositionIssues(action);
    for (const [index, effect] of action.definition.effects.entries()) {
      const handler = this.handlers.get(effect.type);
      if (!handler) issues.push({ code: 'unsupported-effect', ruleId: effect.id, source: action.definition.source, message: 'No effect handler for ' + effect.type });
      else issues.push(...handler.validate(state, this.invocation(action, index)));
    }
    return issues;
  }

  /** Pure runner. Apply changes only on a private clone to let the next handler
   * observe the result. The root resolver applies returned deltas authoritatively.
   * Handlers own actual PF2e mechanics and intra-effect timing. */
  ports(mutate: MutationPort<S>): EffectPorts<S> {
    const run = (state: Readonly<S>, action: PreparedAction, random: RandomSource,
      from: number, response?: { continuation: Json; decision: ReactionDecision }, history:readonly RuleEvent[]=[]): EventResolution => {
      const invalid=this.compositionIssues(action);if(invalid.length)throw Error(invalid.map(i=>i.message).join('; '));
      const outcomes=this.restoreOutcomes(action,from,history);
      let working = structuredClone(state) as S;
      const changes: StateChange[] = [], events: RuleEvent[] = [], trace: RuleTrace[] = [];
      const seen = new Set<string>();
      for (let index = from; index < action.definition.effects.length; index++) {
        const invocation = this.invocation(action, index);
        const handler = this.handlers.get(invocation.effect.type);
        if (!handler) throw new Error('Effect handler unavailable: ' + invocation.effect.type);
        if(!gateAllows(invocation.effect,outcomes)){
          if(index===from&&response)throw Error('Cannot resume a skipped effect');
          const skipped:OutcomeState={status:'skipped'};
          outcomes.set(invocation.effect.id,skipped);events.push(outcomeEvent(invocation,skipped));
          continue;
        }
        const result = index === from && response
          ? (() => {
            if (!handler.resume) throw new Error('Effect continuation handler unavailable');
            return handler.resume(working, invocation, response.continuation, response.decision, random);
          })()
          : handler.begin(working, invocation, random);
        if(result.events?.some(e=>e.type==='effect.outcome'))throw Error('Effect outcome events are registry-owned');
        if(result.status==='continue'){
          if(handler.outcomes?(typeof result.outcome!=='string'||!handler.outcomes.includes(result.outcome)):result.outcome!==undefined)
            throw Error('Effect result outside declared outcome domain: '+invocation.effect.type);
          if(handler.outcomes||invocation.effect.when){
            const completed:OutcomeState={status:'completed',...(result.outcome===undefined?{}:{outcome:result.outcome})};
            outcomes.set(invocation.effect.id,completed);
            // Append after native events; the branch result describes their settled effect.
            const event=outcomeEvent(invocation,completed);
            const delta=result.changes??[];
            working=applyChanges(working,delta,mutate,seen);
            changes.push(...delta);events.push(...(result.events??[]),event);trace.push(...(result.trace??[]));
            continue;
          }
        }else if(result.outcome!==undefined)throw Error('Unfinished effect cannot publish an outcome');
        const delta = result.changes ?? [];
        working = applyChanges(working, delta, mutate, seen);
        changes.push(...delta); events.push(...(result.events ?? [])); trace.push(...(result.trace ?? []));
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
      resolvePhased: (state, action, random) => run(state, action, random, 0),
      resumeResolution: (state, action, continuation, decision, random, history) => {
        if (!isRecord(continuation) || continuation.kind !== 'registered-effects-v1' ||
            typeof continuation.index !== 'number' || !Number.isSafeInteger(continuation.index) ||
            continuation.index < 0 || !isJson(continuation.inner)) throw new Error('Malformed effect continuation');
        const invocation = this.invocation(action, continuation.index);
        if (continuation.effectId !== invocation.effect.id || continuation.occurrenceId !== invocation.occurrenceId) throw new Error('Effect continuation identity mismatch');
        return run(state, action, random, continuation.index, { continuation: continuation.inner, decision },history?.events??[]);
      },
    };
  }
}
