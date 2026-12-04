import type { RuleIssue, RuleSource } from './contracts';

/** Review-only contract. No registry mutation, source collection or rule execution. */
export const integrationStages = ['imported', 'compiled', 'bound', 'executable', 'verified'] as const;
export type IntegrationStage = typeof integrationStages[number];
export interface IntegrationOccurrence {
  readonly id: string;
  readonly source: RuleSource;
  /** Exact scoped capability IDs, not just a Foundry rule family. */
  readonly capabilities: readonly string[];
  readonly blockers: readonly RuleIssue[];
  readonly compiled: boolean;
  readonly bound: boolean;
  /** Reviewed native replacement or proof no existing contribution overlaps. */
  readonly ownership: 'unresolved' | 'disjoint' | 'replacement-reviewed';
  /** IDs of passing behavioral fixtures, provided by verification adapter. */
  readonly passingFixtures: readonly string[];
}
export interface IntegrationRoot {
  readonly source: RuleSource;
  readonly revision: string;
  readonly occurrenceIds: readonly string[];
  /** True only after prose, embedded rules and dependencies are inventoried. */
  readonly inventoryComplete: boolean;
  readonly blockers: readonly RuleIssue[];
  readonly occurrences: readonly IntegrationOccurrence[];
}
export interface IntegrationAssessment {
  readonly stage: IntegrationStage;
  readonly issues: readonly RuleIssue[];
  /** Eligibility for review, never permission to activate live content. */
  readonly eligibleForReview: boolean;
}

export function assessIntegrationRoot(root: IntegrationRoot, supportedCapabilities: ReadonlySet<string>): IntegrationAssessment {
  const issues: RuleIssue[] = [...root.blockers];
  const add = (code: string, ruleId: string, message: string) => issues.push({code, ruleId, message, source: root.source});
  const result = (stage: IntegrationStage): IntegrationAssessment => ({stage, issues, eligibleForReview: stage === 'verified' && issues.length === 0});
  const id = root.source.id;
  const expected = new Set(root.occurrenceIds);
  const actual = new Set(root.occurrences.map(o => o.id));
  if (!id.trim() || !root.revision.trim() || !root.source.origin?.trim()) add('missing-provenance', id, 'Source identity, revision and origin are required');
  if (!root.inventoryComplete || expected.size === 0) add('incomplete-inventory', id, 'Inventory must explicitly cover mechanics, dependencies and prose; empty inventory is not proof');
  if (expected.size !== root.occurrenceIds.length || actual.size !== root.occurrences.length ||
      [...expected].some(x => !x.trim() || !actual.has(x)) || [...actual].some(x => !expected.has(x))) {
    add('occurrence-mismatch', id, 'Expected and actual occurrence IDs must match exactly and be unique');
  }
  for (const o of root.occurrences) {
    issues.push(...o.blockers);
    if (!o.source.id.trim() || !o.source.origin?.trim()) add('missing-provenance', o.id, 'Occurrence source provenance is required');
    if (!o.compiled) add('not-compiled', o.id, 'No successful translation');
  }
  if (issues.length) return result('imported');
  for (const o of root.occurrences) {
    if (!o.bound) add('not-bound', o.id, 'No authoritative native binding');
    if (o.ownership !== 'disjoint' && o.ownership !== 'replacement-reviewed') add('ownership-unresolved', o.id, 'Native contribution overlap not reviewed');
  }
  if (issues.length) return result('compiled');
  for (const o of root.occurrences) {
    if (!o.capabilities.length) add('missing-capability-contract', o.id, 'Executable scope must be explicit');
    for (const capability of o.capabilities) {
      if (!capability.trim() || !supportedCapabilities.has(capability)) add('unsupported-capability', o.id, capability);
    }
  }
  if (issues.length) return result('bound');
  for (const o of root.occurrences) {
    if (!o.passingFixtures.some(f => f.trim().length > 0)) add('missing-verification', o.id, 'Passing behavioral fixture evidence is required');
  }
  return result(issues.length ? 'executable' : 'verified');
}
