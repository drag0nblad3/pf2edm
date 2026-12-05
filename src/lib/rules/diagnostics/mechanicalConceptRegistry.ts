import concepts from './mechanicalConcepts.json';
import type { CoverageRegistry, RuleCoverage, TraitCoverage } from './coverage';

export type MechanicalStage = 'defined' | 'implemented' | 'integrated' | 'exclusive' | 'verified';
export interface MechanicalConcept {
  id: string;
  stage: MechanicalStage;
  implementation?: {path: string; symbol: string};
  /** Candidate suite only; not a claim that this symbol is exercised or that CI passed. */
  testCandidate?: string;
  integrationEvidence?: readonly string[];
  exclusiveEvidence?: readonly string[];
  verificationEvidence?: readonly string[];
}
const stages: readonly MechanicalStage[] = ['defined','implemented','integrated','exclusive','verified'];
export function buildMechanicalIndex(entries: readonly MechanicalConcept[]): ReadonlyMap<string,MechanicalConcept> {
  const index = new Map<string,MechanicalConcept>();
  for (const entry of entries) {
    if (!/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/.test(entry.id) || index.has(entry.id)) throw Error('Invalid or duplicate concept: '+entry.id);
    const rank = stages.indexOf(entry.stage);
    if (rank < 0 || (rank >= 1 && (!entry.implementation?.path || !entry.implementation.symbol))
      || (rank >= 2 && !entry.integrationEvidence?.length)
      || (rank >= 3 && !entry.exclusiveEvidence?.length)
      || (rank >= 4 && !entry.verificationEvidence?.length)) throw Error('Insufficient concept evidence: '+entry.id);
    index.set(entry.id,entry);
  }
  return index;
}
export const mechanicalConcepts: readonly MechanicalConcept[] = concepts as MechanicalConcept[];
export const mechanicalIndex = buildMechanicalIndex(mechanicalConcepts);
export function compareMechanicalRequirements(ids: readonly string[], index = mechanicalIndex) {
  return [...new Set(ids)].sort().map(id => ({id,stage:index.get(id)?.stage ?? 'unknown'}));
}
/** Bridge into existing coverage audit. Implemented helpers alone are partial;
 * only verified, exclusive concepts can satisfy a complete source assessment.
 * Source-specific evidence and execution path checks remain mandatory. */
export function mechanicalCoverageRegistry(traits: Readonly<Record<string,TraitCoverage>>, index = mechanicalIndex): CoverageRegistry {
  const rules: Record<string,RuleCoverage> = Object.create(null);
  for (const [id,entry] of index) rules[id] = entry.stage === 'verified' ? 'implemented' : entry.stage === 'defined' ? 'unsupported' : 'partial';
  return {traits,rules};
}
