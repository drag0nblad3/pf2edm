import type { EffectDefinition, EventResolution, Json, RandomSource, ReactionDecision, RuleEvent, RuleIssue, RuleTrace, StateChange } from './contracts';
import type { PreparedAction, ResolverPorts } from './actionResolver';
import { isJson, isRecord, isNonemptyString } from './predicates';
import { applyChanges, type MutationPort } from './transactions';

export interface EffectInvocation {
  readonly action: PreparedAction;
  readonly effect: EffectDefinition;
  readonly index: number;
  /** Stable namespace for this effect occurrence, independent of display name. */
  readonly occurrenceId: string;
}
export interface EffectHandler<S> {
  readonly type: string;
  /** Pure preflight: schema, supported variants and required dependencies.
   * Must not roll, consume resources or evaluate future check outcomes. */
  validate(state: Readonly<S>, invocation: EffectInvocation): readonly RuleIssue[];
  begin(state: Readonly<S>, invocation: EffectInvocation, random: RandomSource): EventResolution;
  resume?(state: Readonly<S>, invocation: EffectInvocation, continuation: Json,
    decision: ReactionDecision, random: RandomSource): EventResolution;
}
type EffectPorts<S> = Pick<ResolverPorts<S>, 'effectSupport' | 'resolvePhased' | 'resumeResolution'>;

export class EffectRegistry<S> {
  private readonly handlers = new Map<string, EffectHandler<S>>();
  register(handler: EffectHandler<S>): void {
    if (!isNonemptyString(handler.type) || this.handlers.has(handler.type)) throw new Error('Invalid or duplicate effect handler: ' + handler.type);
    this.handlers.set(handler.type, handler);
  }
  private invocation(action: PreparedAction, index: number): EffectInvocation {
    const effect = action.definition.effects[index], instance = action.context.instance;
    if (!effect || !instance) throw new Error('Missing effect or execution instance');
    return { action, effect, index, occurrenceId: JSON.stringify([instance.id, effect.id]) };
  }
  support(state: Readonly<S>, action: PreparedAction): RuleIssue[] {
    const issues: RuleIssue[] = [];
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
      from: number, response?: { continuation: Json; decision: ReactionDecision }): EventResolution => {
      let working = structuredClone(state) as S;
      const changes: StateChange[] = [], events: RuleEvent[] = [], trace: RuleTrace[] = [];
      const seen = new Set<string>();
      for (let index = from; index < action.definition.effects.length; index++) {
        const invocation = this.invocation(action, index);
        const handler = this.handlers.get(invocation.effect.type);
        if (!handler) throw new Error('Effect handler unavailable: ' + invocation.effect.type);
        const result = index === from && response
          ? (() => {
            if (!handler.resume) throw new Error('Effect continuation handler unavailable');
            return handler.resume(working, invocation, response.continuation, response.decision, random);
          })()
          : handler.begin(working, invocation, random);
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
      resumeResolution: (state, action, continuation, decision, random) => {
        if (!isRecord(continuation) || continuation.kind !== 'registered-effects-v1' ||
            typeof continuation.index !== 'number' || !Number.isSafeInteger(continuation.index) ||
            continuation.index < 0 || !isJson(continuation.inner)) throw new Error('Malformed effect continuation');
        const invocation = this.invocation(action, continuation.index);
        if (continuation.effectId !== invocation.effect.id || continuation.occurrenceId !== invocation.occurrenceId) throw new Error('Effect continuation identity mismatch');
        return run(state, action, random, continuation.index, { continuation: continuation.inner, decision });
      },
    };
  }
}
