import type { Json, Predicate, RuleContext } from './contracts';

export function equalJson(a: Json | undefined, b: Json | undefined): boolean {
  if (a === b) return true;
  if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => equalJson(v, b[i]));
  }
  const left = a as Readonly<Record<string, Json>>, right = b as Readonly<Record<string, Json>>;
  return Object.keys(left).length === Object.keys(right).length &&
    Object.keys(left).every(key => Object.hasOwn(right, key) && equalJson(left[key], right[key]));
}

const domains = new Set(['action', 'weapon', 'spell', 'effect', 'creature']);
export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
export function isNonemptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
export function isJson(value: unknown, depth = 0): value is Json {
  if (depth > 64) return false;
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return Array.from(value).every(v => isJson(v, depth + 1));
  return isRecord(value) && Object.values(value).every(v => isJson(v, depth + 1));
}

/** Validate every branch before evaluation, even branches that would short-circuit.
 * Imported unsupported syntax must not become a permissive true/false under negation.
 */
export function isPredicate(value: unknown, depth = 0): value is Predicate {
  if (depth > 64 || !isRecord(value)) return false;
  const keys = Object.keys(value);
  if (keys.length === 1) {
    if ('all' in value || 'any' in value) {
      const entries = 'all' in value ? value.all : value.any;
      return Array.isArray(entries) && Array.from(entries).every(p => isPredicate(p, depth + 1));
    }
    if ('not' in value) return isPredicate(value.not, depth + 1);
    if ('option' in value) return isNonemptyString(value.option);
    if ('trait' in value) {
      const t = value.trait;
      return isRecord(t) && Object.keys(t).every(k => ['domain', 'id', 'parameter'].includes(k)) &&
        typeof t.domain === 'string' && domains.has(t.domain) && isNonemptyString(t.id) &&
        (!Object.hasOwn(t, 'parameter') || isNonemptyString(t.parameter) || (typeof t.parameter === 'number' && Number.isFinite(t.parameter)));
    }
  }
  return keys.length === 2 && Object.hasOwn(value, 'fact') && Object.hasOwn(value, 'equals') &&
    isNonemptyString(value.fact) && isJson(value.equals);
}
function evaluate(predicate: Predicate, context: RuleContext): boolean {
  if ('all' in predicate) return predicate.all.every(p => evaluate(p, context));
  if ('any' in predicate) return predicate.any.some(p => evaluate(p, context));
  if ('not' in predicate) return !evaluate(predicate.not, context);
  if ('option' in predicate) return context.options.includes(predicate.option);
  if ('trait' in predicate) {
    const { domain, id, parameter } = predicate.trait;
    return (context.traits[domain] ?? []).some(t => t.id === id && (parameter === undefined || t.parameter === parameter));
  }
  return Object.hasOwn(context.facts, predicate.fact) && equalJson(context.facts[predicate.fact], predicate.equals);
}
export function matchesPredicate(predicate: Predicate | undefined, context: RuleContext): boolean {
  if (predicate === undefined) return true;
  if (!isPredicate(predicate)) throw new Error('Malformed or unsupported predicate');
  return evaluate(predicate, context);
}
