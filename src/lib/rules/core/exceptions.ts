import type { ExceptionDomain, RuleContext, RuleException, RuleId, RuleIssue, RuleTrace } from './contracts';
import { equalJson, matchesPredicate } from './predicates';

export interface ExceptionResolution {
  readonly winner?: RuleException;
  readonly issues: readonly RuleIssue[];
  readonly trace: readonly RuleTrace[];
}

/** Evaluate for one concrete rule occurrence. Callers must validate replacement values for that rule. */
export function resolveException(domain: ExceptionDomain, ruleId: RuleId, exceptions: readonly RuleException[], context: RuleContext): ExceptionResolution {
  const matching = exceptions.filter(e => e.domain === domain && e.targetRuleId === ruleId && matchesPredicate(e.predicate, context));
  if (!matching.length) return { issues: [], trace: [] };
  const trace: RuleTrace[] = [];
  if (matching.some(e => !Number.isSafeInteger(e.priority))) return {
    issues: [{ code: 'invalid-exception-priority', ruleId, message: 'Exception precedence must be an integer' }], trace,
  };
  matching.sort((a, b) => b.priority - a.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const winner = matching[0];
  const conflict = matching.some(e => e.priority === winner.priority && (
    e.operation.type !== winner.operation.type ||
    (e.operation.type === 'replace' && winner.operation.type === 'replace' && !equalJson(e.operation.value, winner.operation.value))
  ));
  if (conflict) return { issues: [{ code: 'exception-conflict', ruleId, message: 'Equal-priority exceptions disagree' }],
    trace: matching.map(e => ({ phase: 'exception', ruleId: e.id, outcome: 'rejected', detail: 'Conflicting precedence for ' + ruleId, source: e.source })) };
  for (const e of matching) trace.push({ phase: 'exception', ruleId: e.id, outcome: e === winner ? 'applied' : 'suppressed', detail: e === winner ? 'Specific exception for ' + ruleId : 'Lower priority or equivalent exception for ' + ruleId, source: e.source });
  return { winner, issues: [], trace };
}
