import {mechanicalCoverageRegistry,mechanicalIndex} from './mechanicalConceptRegistry';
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

/** Reverse dependency index for declared source requirements. A source can
 * declare a known subset before its complete review; keep those counts separate.
 * Unknown concept IDs remain visible and missing declarations are never guessed. */
export function assessMechanicalDependencies(rows: readonly Pick<InventoryRow,'key'|'kind'|'level'>[],
  evidence: ReadonlyMap<string,Pick<SourceEvidence,'requiredRules'|'reviewed'>> = new Map()) {
  const knownKeys = new Set(rows.map(row => row.key));
  if (knownKeys.size !== rows.length) throw Error('Duplicate inventory source key');
  const staleEvidenceKeys = [...evidence.keys()].filter(key => !knownKeys.has(key)).sort();
  const byRule = new Map<string,{reviewed:string[]; provisional:string[]; lowLevel:string[]}>();
  const unreviewed: string[] = [], reviewedWithoutRequirements: string[] = [];
  const lowCutoffs: Partial<Record<SourceKind,number>> = {
    feat:5,spell:3,item:4,creature:4,'creature-strike':4,'creature-ability':4,'staff-reference':4
  };
  for (const row of rows) {
    const review = evidence.get(row.key);
    if (!review?.reviewed) unreviewed.push(row.key);
    else if (!review.requiredRules.length) reviewedWithoutRequirements.push(row.key);
    for (const id of new Set(review?.requiredRules ?? [])) {
      const group = byRule.get(id) ?? {reviewed:[],provisional:[],lowLevel:[]};
      (review?.reviewed ? group.reviewed : group.provisional).push(row.key);
      const limit = lowCutoffs[row.kind];
      if (limit !== undefined && row.level !== undefined && Number.isFinite(row.level) && row.level <= limit) group.lowLevel.push(row.key);
      byRule.set(id,group);
    }
  }
  const dependencies = [...byRule].map(([id,group])=>({
    id,stage:mechanicalIndex.get(id)?.stage ?? 'unknown' as const,
    reviewedSources:group.reviewed.sort(),provisionalSources:group.provisional.sort(),
    lowLevelSources:group.lowLevel.sort(),
    affectedCount:group.reviewed.length+group.provisional.length
  })).sort((a,b)=>b.lowLevelSources.length-a.lowLevelSources.length||b.affectedCount-a.affectedCount||(a.id<b.id?-1:a.id>b.id?1:0));
  return {
    dependencies,
    unresolved:dependencies.filter(d=>d.stage!=='verified'),
    unreviewed:unreviewed.sort(),reviewedWithoutRequirements:reviewedWithoutRequirements.sort(),staleEvidenceKeys,
    sourceCount:rows.length,declaredSourceCount:rows.filter(r=>!!evidence.get(r.key)?.requiredRules.length).length
  };
}
