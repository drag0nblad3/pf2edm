import type {ActionDefinition,CompiledEntry,CompiledTrigger,ResolutionOutput,ReactionChoice,RuleContext,RuleEvent} from './contracts';
import {validateCompiledEntry} from './compiledEntryValidation';
import type {LifecycleHandler,LifecycleInvocation,LifecycleSubscription} from './lifecycleDispatch';
import {matchesPredicate} from './predicates';

/** One live owner's copy of an entry, such as a mounted item or effect. */
export interface EntryApplication {
  readonly entry: CompiledEntry;
  readonly ownerId: string;
  readonly applicationId: string;
  /** Stable ordering among subscribers to the same event. */
  readonly order: number;
}
export interface EntryTriggerBinding {
  readonly subscription: LifecycleSubscription;
  readonly trigger: CompiledTrigger;
  readonly action: ActionDefinition;
}
export const entryTriggerType = 'entry-trigger';

/** Binds only automatic triggers: they settle after an action. Reaction and
 * free-action triggers need a player choice and stay with reaction windows. An
 * action that is not fully automated never fires by itself. */
export function entryTriggerBindings(application: EntryApplication): EntryTriggerBinding[] {
  return bind(application, false);
}
/** The offered triggers: reactions and free actions, for reaction windows. */
export function entryReactionBindings(application: EntryApplication): EntryTriggerBinding[] {
  return bind(application, true);
}
function bind({entry,ownerId,applicationId,order}: EntryApplication, offered: boolean): EntryTriggerBinding[] {
  const issues = validateCompiledEntry(entry);
  if (issues.length) throw new Error(issues.map(i => i.message).join('; '));
  return entry.triggers.flatMap(trigger => {
    const action = entry.actions.find(a => a.id === trigger.actionId)!;
    if ((trigger.activation !== 'automatic') !== offered || action.automation !== 'automated') return [];
    return [{trigger, action, subscription: {id: JSON.stringify([applicationId, trigger.id]), ownerId, applicationId,
      source: action.source, type: entryTriggerType, events: [trigger.event], order}}];
  });
}

/** The shared dispatcher's handler for bound triggers. The owner supplies the
 * facts for the predicate and settles the action's effects. */
export function entryTriggerHandler<S>(ports: {
  bindings(state: Readonly<S>): readonly EntryTriggerBinding[];
  context(state: Readonly<S>, binding: EntryTriggerBinding, invocation: LifecycleInvocation): RuleContext;
  settle(state: Readonly<S>, binding: EntryTriggerBinding, invocation: LifecycleInvocation): ResolutionOutput;
}): LifecycleHandler<S> {
  return {type: entryTriggerType, settle(state, invocation) {
    const binding = ports.bindings(state).find(b => b.subscription.id === invocation.subscription.id);
    if (!binding) throw new Error('Unbound entry trigger: ' + invocation.subscription.id);
    if (!matchesPredicate(binding.trigger.predicate, ports.context(state, binding, invocation)))
      return {changes: [], events: [], trace: []};
    return ports.settle(state, binding, invocation);
  }};
}

/** Legal offers for one event, in subscription order. The owner decides what
 * can still be paid and settles the chosen action, including its costs. */
export function entryReactionChoices(bindings: readonly EntryTriggerBinding[], event: RuleEvent, ports: {
  context(binding: EntryTriggerBinding, event: RuleEvent): RuleContext;
  affordable(binding: EntryTriggerBinding): boolean;
}): ReactionChoice[] {
  return [...bindings]
    .sort((a, b) => a.subscription.order - b.subscription.order || (a.subscription.id < b.subscription.id ? -1 : 1))
    .filter(b => b.trigger.activation !== 'automatic' && b.trigger.event === event.type && ports.affordable(b) &&
      matchesPredicate(b.trigger.predicate, ports.context(b, event)))
    .map(b => ({id: b.subscription.id, reactorId: b.subscription.ownerId, eventId: event.id, actionId: b.action.id}));
}
