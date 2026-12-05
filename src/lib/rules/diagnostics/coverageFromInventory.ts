import {mechanicalCoverageRegistry} from './mechanicalConceptRegistry';
import {reportCoverage} from './coverage';
import type {CoverageRegistry,CoverageSource,SourceKind} from './coverage';

/** Structural boundary to the offline inventory, not a competing rule schema. */
export interface InventoryRow {
  key: string;
  kind: SourceKind;
  id: string;
  name: string;
  level?: number;
  levelKind?: 'level' | 'rank' | null;
  rawTraits: readonly string[];
  traitState: 'present' | 'empty' | 'absent' | 'invalid';
  flags: readonly string[];
}
export type SourceEvidence = Pick<CoverageSource,'requiredRules'|'requiredPaths'|'verifiedPaths'|'reviewed'|'unsupportedElements'|'handlers'>;
/** Registry owner supplies contextual normalization; undefined means no proven mapping. */
export type TraitMapping = (row: InventoryRow, rawTrait: string) => string | undefined;

export function coverageFromInventory(rows: readonly InventoryRow[], registry: CoverageRegistry,
  normalize: TraitMapping, evidence: ReadonlyMap<string,SourceEvidence> = new Map()) {
  const sources: CoverageSource[] = rows.map(row => {
    const review = evidence.get(row.key);
    const traits: string[] = [], unmappedTraits: string[] = [], dataGaps: string[] = [];
    for (const raw of row.rawTraits) {
      const canonical = normalize(row,raw);
      if (typeof canonical === 'string' && canonical.trim()) traits.push(canonical);
      else unmappedTraits.push(raw);
    }
    if (row.traitState === 'absent' || row.traitState === 'invalid') dataGaps.push('trait-field-'+row.traitState);
    for (const flag of row.flags) {
      if (['known-import-trait-filter','invalid-level','missing-level','attack-marker-without-attack-trait'].includes(flag)) dataGaps.push(flag);
    }
    return {
      kind:row.kind,id:row.id,name:row.name,level:row.level,traits,unmappedTraits,dataGaps,
      requiredRules:review?.requiredRules ?? [], requiredPaths:review?.requiredPaths ?? [],
      verifiedPaths:review?.verifiedPaths ?? [], reviewed:review?.reviewed === true,
      unsupportedElements:review?.unsupportedElements,handlers:review?.handlers
    };
  });
  return reportCoverage(sources,registry);
}

/** Compare reviewed source requirements against the canonical mechanical inventory.
 * Never infer a required mechanic from a raw trait or mark an unreviewed source complete. */
export function coverageFromMechanicalInventory(rows: readonly InventoryRow[], traits: CoverageRegistry['traits'],
  normalize: TraitMapping, evidence: ReadonlyMap<string,SourceEvidence> = new Map()) {
  return coverageFromInventory(rows, mechanicalCoverageRegistry(traits), normalize, evidence);
}
