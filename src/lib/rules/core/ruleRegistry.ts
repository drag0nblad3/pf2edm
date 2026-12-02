import type { ActionDefinition, RuleContext, RuleElement, RuleElementHandler, RuleException, RuleIssue, RuleModifier } from './contracts';
import { matchesPredicate } from './predicates';

/** Construct per ruleset/version; duplicate registrations are configuration errors. */
export class RuleRegistry {
  private readonly actions = new Map<string, ActionDefinition>();
  private readonly handlers = new Map<string, RuleElementHandler>();

  registerAction(action: ActionDefinition): void {
    if (!action.id || this.actions.has(action.id)) throw new Error('Invalid or duplicate action: ' + action.id);
    this.actions.set(action.id, structuredClone(action));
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
    modifiers: readonly RuleModifier[]; exceptions: readonly RuleException[]; issues: readonly RuleIssue[];
  } {
    const modifiers: RuleModifier[] = [], exceptions: RuleException[] = [], issues: RuleIssue[] = [];
    const seen = new Set<string>();
    for (const element of elements) {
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
      issues.push(...(result.issues ?? []));
    }
    return { modifiers, exceptions, issues };
  }
}
