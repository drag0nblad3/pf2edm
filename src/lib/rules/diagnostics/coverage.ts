/**
 * Evidence-based coverage reporting. Inputs come from registry/import/runtime
 * adapters; this module deliberately does not implement or normalize rules.
 */
export type TraitCoverage = 'classification' | 'implemented' | 'partial' | 'unsupported';
export type RuleCoverage = 'implemented' | 'partial' | 'unsupported' | 'manual';
export type SourceKind = 'basic-action' | 'skill-action' | 'feat' | 'spell' | 'item' | 'creature' | 'class-feature' | 'ancestry' | 'hazard' | 'creature-strike' | 'creature-ability' | 'staff-reference' | 'familiar-ability' | 'commander-tactic';
export type ExecutionPath = 'player' | 'ai' | 'simulator';
export interface CoverageSource {
  kind: SourceKind;
  id: string;
  name: string;
  level?: number;
  /** Canonical trait IDs, including context/domain when required by the registry. */
  traits: readonly string[];
  /** Must be populated by a source-specific mechanical review, not inferred from tags. */
  requiredRules: readonly string[];
  unsupportedElements?: readonly string[];
  /** Snapshot fidelity gaps and raw traits that cannot yet be normalized. */
  dataGaps?: readonly string[];
  unmappedTraits?: readonly string[];
  /** A reviewed declaration that the complete source mechanics were inventoried. */
  reviewed: boolean;
  /** Paths applicable to this source, declared by its integration owner. */
  requiredPaths: readonly ExecutionPath[];
  verifiedPaths: readonly ExecutionPath[];
  /** Active mechanisms for the same rule in the same execution scope. */
  handlers?: readonly { rule: string; scope: string; implementation: string; active: boolean }[];
}
export interface CoverageRegistry {
  traits: Readonly<Record<string, TraitCoverage>>;
  rules: Readonly<Record<string, RuleCoverage>>;
}
export interface CoverageIssue {
  code: 'unknown-trait' | 'partial-trait' | 'unsupported-trait' | 'missing-rule' | 'partial-rule' | 'unsupported-rule' | 'manual-rule' | 'unsupported-element' | 'source-data-gap' | 'unmapped-trait' | 'unreviewed-source' | 'unverified-path' | 'unspecified-paths' | 'duplicate-handler' | 'duplicate-source';
  detail: string;
}
export interface CoverageRow {
  key: string;
  name: string;
  kind: SourceKind;
  level?: number;
  traits: readonly string[];
  requiredRules: readonly string[];
  recognizedTraits: number;
  implementedTraits: number;
  classificationTraits: number;
  automation: 'complete' | 'partial' | 'unverified' | 'blocked';
  issues: CoverageIssue[];
}
const own = <T>(map: Readonly<Record<string,T>>, key: string): T | undefined =>
  Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined;
const unique = (values: readonly string[]) => [...new Set(values)].sort();
const sourceKey = (source: CoverageSource) => JSON.stringify([source.kind, source.id]);
export function reportCoverage(sources: readonly CoverageSource[], registry: CoverageRegistry) {
  const counts = new Map<string,number>();
  for (const s of sources) counts.set(sourceKey(s), (counts.get(sourceKey(s)) ?? 0) + 1);
  const rows: CoverageRow[] = sources.map(s => {
    const key = sourceKey(s);
    const issues: CoverageIssue[] = [];
    const add = (code: CoverageIssue['code'], detail: string) => issues.push({code, detail});
    let recognizedTraits = 0, implementedTraits = 0, classificationTraits = 0;
    const traits = unique(s.traits), requiredRules = unique(s.requiredRules);
    for (const trait of traits) {
      const status = own(registry.traits, trait);
      if (status) recognizedTraits++;
      if (status === 'implemented') implementedTraits++;
      else if (status === 'classification') classificationTraits++;
      else if (status === 'partial') add('partial-trait', trait);
      else if (status === 'unsupported') add('unsupported-trait', trait);
      else add('unknown-trait', trait);
    }
    for (const rule of requiredRules) {
      const status = own(registry.rules, rule);
      if (!status) add('missing-rule', rule);
      else if (status === 'partial') add('partial-rule', rule);
      else if (status === 'unsupported') add('unsupported-rule', rule);
      else if (status === 'manual') add('manual-rule', rule);
    }
    for (const element of unique(s.unsupportedElements ?? [])) add('unsupported-element', element);
    for (const gap of unique(s.dataGaps ?? [])) add('source-data-gap', gap);
    for (const trait of unique(s.unmappedTraits ?? [])) add('unmapped-trait', trait);
    if (!s.reviewed) add('unreviewed-source', 'Complete mechanical definition not reviewed');
    if (!s.requiredPaths.length) add('unspecified-paths', 'No applicable runtime execution paths declared');
    for (const path of unique(s.requiredPaths)) {
      if (!s.verifiedPaths.includes(path as ExecutionPath)) add('unverified-path', path);
    }
    const groups = new Map<string,string[]>();
    for (const h of s.handlers ?? []) {
      if (!h.active) continue;
      const group = JSON.stringify([h.rule,h.scope]);
      const list = groups.get(group) ?? [];
      list.push(h.implementation);
      groups.set(group,list);
    }
    for (const group of [...groups.keys()].sort()) {
      const handlers = groups.get(group)!;
      if (handlers.length > 1) add('duplicate-handler', group + ': ' + handlers.sort().join(', '));
    }
    if ((counts.get(key) ?? 0) > 1) add('duplicate-source', key);
    const blocked = issues.some(i => ['missing-rule','unsupported-rule','unsupported-trait','unknown-trait','unsupported-element','source-data-gap','unmapped-trait','duplicate-handler','duplicate-source'].includes(i.code));
    const unverified = issues.some(i => ['unreviewed-source','unverified-path','unspecified-paths'].includes(i.code));
    const automation: CoverageRow['automation'] = blocked ? 'blocked' : unverified ? 'unverified' : issues.length ? 'partial' : 'complete';
    return {key,name:s.name,kind:s.kind,level:s.level,traits,requiredRules,recognizedTraits,implementedTraits,classificationTraits,automation,issues};
  });
  rows.sort((a,b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  const summary = {complete:0,partial:0,unverified:0,blocked:0};
  const byIssue: Partial<Record<CoverageIssue['code'],number>> = {};
  for (const row of rows) {
    summary[row.automation]++;
    for (const issue of row.issues) byIssue[issue.code] = (byIssue[issue.code] ?? 0) + 1;
  }
  return {rows,summary,byIssue};
}
/** Prioritize known low-level sources without treating missing levels as level zero. */
export function lowLevelGaps(rows: readonly CoverageRow[], maximum: number): CoverageRow[] {
  return rows.filter(r => r.automation !== 'complete' && r.level !== undefined && r.level <= maximum)
    .sort((a,b) => a.level! - b.level! || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}
