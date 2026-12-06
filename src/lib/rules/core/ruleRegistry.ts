import type { ActionDefinition, RuleContext, RuleElement, RuleElementHandler, RuleException, RuleIssue, RuleModifier, RuleRequirement } from './contracts';
import { matchesPredicate } from './predicates';
import { validateActionDefinition, validElement, validModifier } from './definitionValidation';

/** Production stat elements return ordinary typed candidates; the owning
 * statistic still decides its base, stacking and applicability. No state writes. */
const invalid = (element: RuleElement, message: string) => ({
  issues: [{ code: 'invalid-element-data', ruleId: element.id, source: element.source, message }],
});
const flatModifier: RuleElementHandler = {
  type: 'FlatModifier',
  collect(element) {
    const { selector, type, value } = element.data;
    const candidate = { id: element.id, source: element.source, selector, type, value };
    if (Object.keys(element.data).some(k => !['selector', 'type', 'value'].includes(k)) ||
        !validModifier(candidate) || !Number.isSafeInteger(value))
      return invalid(element, 'Expected one literal typed statistic modifier');
    return { modifiers: [candidate as RuleModifier] };
  },
};
const ephemeralOffGuard: RuleElementHandler = {
  type: 'EphemeralEffect',
  collect(element, context) {
    // Only this bounded target-local condition is supported. It is a
    // check-time contribution, not a persistent condition or an actor mutation.
    if (element.data.condition !== 'off-guard' || element.data.selector !== 'ac' ||
        Object.keys(element.data).length !== 2 || context.targetIds.length !== 1 ||
        context.targetIds[0] === context.actorId)
      return invalid(element, 'Expected a target-local off-guard AC contribution');
    return { modifiers: [{ id: element.id, source: element.source, selector: 'ac',
      type: 'circumstance', value: -2 }] };
  },
};

/** Construct per ruleset/version; duplicate registrations are configuration errors. */
export class RuleRegistry {
  private readonly actions = new Map<string, ActionDefinition>();
  private readonly handlers = new Map<string, RuleElementHandler>();

  constructor() {
    this.registerElement(flatModifier);
    this.registerElement(ephemeralOffGuard);
  }

  registerAction(action: ActionDefinition): void {
    this.registerActions([action]);
  }
  /** A reviewed source may expose multiple actions. Validate and clone the
   * complete batch before publishing any of them. */
  registerActions(actions: readonly ActionDefinition[]): void {
    const staged = new Map<string, ActionDefinition>();
    for (const action of actions) {
      const issues = validateActionDefinition(action);
      if (issues.length) throw new Error(issues.map(i => i.message).join('; '));
      if (this.actions.has(action.id) || staged.has(action.id)) throw new Error('Duplicate action: ' + action.id);
      staged.set(action.id, structuredClone(action));
    }
    for (const [id, action] of staged) this.actions.set(id, action);
  }
  action(id: string): ActionDefinition | undefined {
    const action = this.actions.get(id);
    return action && structuredClone(action);
  }
  registerElement(handler: RuleElementHandler): void {
    if (!handler.type || this.handlers.has(handler.type)) throw new Error('Invalid or duplicate rule element handler: ' + handler.type);
    this.handlers.set(handler.type, handler);
  }
  collect(elements: readonly RuleElement[], context: RuleContext): {
    modifiers: readonly RuleModifier[]; exceptions: readonly RuleException[]; requirements: readonly RuleRequirement[]; issues: readonly RuleIssue[];
  } {
    const modifiers: RuleModifier[] = [], exceptions: RuleException[] = [], issues: RuleIssue[] = [], requirements: RuleRequirement[] = [];
    const seen = new Set<string>();
    for (const element of elements) {
      if (!validElement(element)) {
        issues.push({ code: 'invalid-element', ruleId: element?.id ?? 'unknown-element', message: 'Malformed rule element' });
        continue;
      }
      if (seen.has(element.id)) {
        issues.push({ code: 'duplicate-element', ruleId: element.id, message: 'Rule element supplied more than once', source: element.source });
        continue;
      }
      seen.add(element.id);
      const handler = this.handlers.get(element.type);
      if (!handler) {
        issues.push({ code: 'unsupported-element', ruleId: element.id, message: 'No handler for ' + element.type, source: element.source });
        continue;
      }
      if (!matchesPredicate(element.predicate, context)) continue;
      const result = handler.collect(element, context);
      modifiers.push(...(result.modifiers ?? []));
      exceptions.push(...(result.exceptions ?? []));
      requirements.push(...(result.requirements ?? []));
      issues.push(...(result.issues ?? []));
    }
    return { modifiers, exceptions, requirements, issues };
  }
}
