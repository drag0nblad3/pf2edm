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

export function matchesPredicate(predicate: Predicate | undefined, context: RuleContext): boolean {
  if (!predicate) return true;
  if ('all' in predicate) return predicate.all.every(p => matchesPredicate(p, context));
  if ('any' in predicate) return predicate.any.some(p => matchesPredicate(p, context));
  if ('not' in predicate) return !matchesPredicate(predicate.not, context);
  if ('option' in predicate) return context.options.includes(predicate.option);
  if ('trait' in predicate) {
    const { domain, id, parameter } = predicate.trait;
    return (context.traits[domain] ?? []).some(t => t.id === id && (parameter === undefined || t.parameter === parameter));
  }
  if ('fact' in predicate) return Object.hasOwn(context.facts, predicate.fact) &&
    equalJson(context.facts[predicate.fact], predicate.equals);
  throw new Error('Unsupported predicate; adapter must report it rather than negate an unknown rule');
}
