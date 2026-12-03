import type { Json, Predicate, RuleContext, RuleIssue, RuleModifier, RuleSource, TraitDomain } from './contracts';
import { isPredicate, matchesPredicate, isJson, numericComparisonComplete } from './predicates';
import { stackModifiers, type NumericModifier } from '../resolution/modifiers';
import { resolveContextualNumber, type ContextualNumber } from './contextualNumbers';

/** Stable compiler provenance, independent of the runtime acquisition/application. */
export interface SourceOccurrence {
  readonly source: RuleSource;
  readonly revision: string;
  readonly path: string;
}
/** A projection from authoritative character/equipment/grant/effect state.
 * The acquisition ID must survive a save/load. Never derive it from a name
 * or array position. Grant eligibility and effect clocks remain native-owned. */
export interface RuntimeSource {
  readonly ownerId: string;
  readonly instanceId: string;
  readonly documentId: string;
  readonly kind: 'intrinsic' | 'equipment' | 'grant' | 'effect';
  readonly activation: 'active' | 'inactive' | 'unknown';
  readonly itemInstanceId?: string;
}
const nonempty = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0;
export function sourceOccurrenceId(occurrence: SourceOccurrence, source: RuntimeSource): string {
  if (![occurrence.source.id, occurrence.source.origin, occurrence.revision, occurrence.path,
    source.ownerId, source.instanceId, source.documentId].every(nonempty) ||
    occurrence.source.id !== source.documentId) throw Error('Invalid source occurrence binding');
  return JSON.stringify([source.ownerId, source.instanceId, occurrence.source.id, occurrence.revision, occurrence.path]);
}

/** Completeness is per exact option, not a blanket assertion that all absent
 * Foundry options are false. The snapshot adapter must produce these facts. */
export interface RuntimeContext {
  readonly context: RuleContext;
  readonly selectors: readonly string[];
  readonly knownOptions: readonly string[];
  readonly completeTraits: readonly TraitDomain[];
  readonly itemInstanceId?: string;
}
export function predicateContextComplete(predicate: Predicate | undefined, scope: RuntimeContext): boolean {
  if (predicate === undefined) return true;
  if (!isPredicate(predicate)) return false;
  const inspect = (p: Predicate): boolean => {
    if ('all' in p) return p.all.every(inspect);
    if ('any' in p) return p.any.every(inspect);
    if ('not' in p) return inspect(p.not);
    if ('option' in p) return scope.knownOptions.includes(p.option);
    if ('numeric' in p) return numericComparisonComplete(p.numeric,scope.context);
    if ('trait' in p) return scope.completeTraits.includes(p.trait.domain);
    return Object.hasOwn(scope.context.facts, p.fact) && isJson(scope.context.facts[p.fact]);
  };
  return inspect(predicate);
}
/** No parallel predicate evaluator: validate complete leaves, then call native.
 * Unknown is distinct from false even inside a negation or short-circuit. */
export function evaluateRuntimePredicate(predicate: Predicate | undefined, scope: RuntimeContext): boolean | undefined {
  return predicateContextComplete(predicate, scope) ? matchesPredicate(predicate, scope.context) : undefined;
}
export function runtimeFact(scope: RuntimeContext, name: string): Json | undefined {
  return Object.hasOwn(scope.context.facts, name) && isJson(scope.context.facts[name]) ? scope.context.facts[name] : undefined;
}

export interface OwnedModifier {
  readonly occurrence: SourceOccurrence;
  readonly acquisition: RuntimeSource;
  readonly modifier: Omit<RuleModifier,'value'> & {readonly value:number|ContextualNumber};
  /** Only disjoint, reviewed contributions are eligible. Native replacements
   * require separate approval and must not run in parallel with the original. */
  readonly ownership: 'disjoint' | 'native-owned' | 'unresolved';
  readonly itemScope?: 'source-item';
}
export interface ModifierProjection { readonly candidates: readonly NumericModifier[]; readonly issues: readonly RuleIssue[] }

/** Collect already-compiled native modifiers for a single trusted roll.
 * Root actor is preserved; ownership follows the roll subject (e.g. a save).
 * No grants are created, no equipment state or duration is inferred. */
export function projectOwnedModifiers(scope: RuntimeContext, rows: readonly OwnedModifier[]): ModifierProjection {
  const candidates: NumericModifier[] = [], issues: RuleIssue[] = [];
  const seen = new Set<string>();
  const subject = scope.context.roll?.subjectId;
  if (!nonempty(subject) || !nonempty(scope.context.roll?.id) ||
      !scope.selectors.includes(scope.context.roll!.selector)) {
    return { candidates, issues: [{ code: 'unbound-roll', ruleId: scope.context.actionId, message: 'Explicit roll subject and selector required' }] };
  }
  for (const row of rows) {
    const { occurrence, acquisition, modifier } = row;
    if (acquisition.ownerId !== subject || !scope.selectors.includes(modifier.selector)) continue;
    let id: string;
    try { id = sourceOccurrenceId(occurrence, acquisition); }
    catch { issues.push({ code: 'invalid-source', ruleId: modifier.id, source: modifier.source, message: 'Invalid occurrence provenance' }); continue; }
    const issue = (code: string, message: string) => issues.push({ code, ruleId: id, source: occurrence.source, message });
    // A compiler may expand a selector alias into several rows for one
    // occurrence. Identical contributions are deduplicated, conflicting ones
    // are rejected rather than relying on insertion order.
    if (seen.has(id)) {
      issue('duplicate-occurrence', 'Compiler must emit only one matching row per occurrence per roll');
      continue;
    }
    seen.add(id);
    if (modifier.source.id !== occurrence.source.id || modifier.source.origin !== occurrence.source.origin ||
      (typeof modifier.value==='number'&&!Number.isSafeInteger(modifier.value)) || !['status','item','circumstance','untyped','proficiency'].includes(modifier.type)) {
      issue('invalid-modifier', 'Native modifier and provenance must agree'); continue;
    }
    if (acquisition.activation === 'inactive') continue;
    if (acquisition.activation !== 'active') { issue('unknown-activation', 'Source lifecycle not authoritative'); continue; }
    if (row.ownership !== 'disjoint') { issue('unresolved-ownership', 'No reviewed disjoint mechanical contribution'); continue; }
    if (row.itemScope === 'source-item') {
      if (!nonempty(acquisition.itemInstanceId) || !nonempty(scope.itemInstanceId)) {
        issue('unbound-item', 'Source and roll item identities required'); continue;
      }
      if (acquisition.itemInstanceId !== scope.itemInstanceId) continue;
    }
    const bound: RuntimeContext = { ...scope, context: { ...scope.context, source: occurrence.source } };
    const matches = evaluateRuntimePredicate(modifier.predicate, bound);
    if (matches === undefined) { issue('unknown-predicate', 'Predicate context is incomplete or malformed'); continue; }
    if (matches) {
      const result=typeof modifier.value==='number'?{ok:true as const,value:modifier.value}:resolveContextualNumber(modifier.value,bound);
      if(!result.ok){issue('unresolved-contextual-value',result.reason);continue;}
      candidates.push({ source: id, type: modifier.type, value: result.value });
    }
  }
  // Do not allow a partial result to reach a live roll.
  return { candidates: issues.length ? [] : candidates, issues };
}

/** Baked totals require their COMPLETE original candidate decomposition.
 * An omitted decomposition is unknown, not an empty list. Current native
 * candidates must be reconstructed from current authoritative state, including
 * any still-active baked contributions. Never simply subtract a listed bonus. */
export type StatisticBaseline =
  | { readonly kind: 'unknown' }
  | { readonly kind: 'unmodified'; readonly total: number }
  | { readonly kind: 'baked'; readonly total: number; readonly candidates: readonly NumericModifier[] };

export type StatisticReconciliation =
  | { readonly ok: true; readonly total: number; readonly unmodified: number; readonly stacked: ReturnType<typeof stackModifiers> }
  | { readonly ok: false; readonly reason: string };

export function reconcileOwnedStatistic(baseline: StatisticBaseline, currentNative: readonly NumericModifier[],
  projection: ModifierProjection): StatisticReconciliation {
  if (baseline.kind === 'unknown') return { ok: false, reason: 'unknown-baseline' };
  if (projection.issues.length) return { ok: false, reason: 'unresolved-projection' };
  const baked = baseline.kind === 'baked' ? baseline.candidates : [];
  const current = [...currentNative, ...projection.candidates];
  const valid = (rows: readonly NumericModifier[]) => rows.every(m => nonempty(m.source) &&
    Number.isSafeInteger(m.value) && ['status','item','circumstance','untyped','proficiency'].includes(m.type)) &&
    new Set(rows.map(m => m.source)).size === rows.length;
  if (!Number.isSafeInteger(baseline.total) || !valid(baked) || !valid(current)) return { ok: false, reason: 'invalid-or-duplicate-candidate' };
  // A claimed disjoint occurrence cannot simultaneously be a baked contribution.
  if (projection.candidates.some(c => baked.some(b => b.source === c.source))) return { ok: false, reason: 'baked-source-overlap' };
  const unmodified = baseline.total - stackModifiers(baked).total;
  const stacked = stackModifiers(current);
  const total = unmodified + stacked.total;
  if (![unmodified, total].every(Number.isSafeInteger)) return { ok: false, reason: 'invalid-total' };
  return { ok: true, total, unmodified, stacked };
}
