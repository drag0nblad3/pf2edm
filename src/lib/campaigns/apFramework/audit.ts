import hazardArchive from '../../../data/compendium/source-databases/hazards-001.json';
import { lookupCreature } from '../../bestiary';
import { isDniEmbeddedAbility, isDniEquipment } from '../../compendium/contentDni';
import { lookupEquipment } from '../../equipmentCompendium';
import { validateSessionModule } from '../sessionValidation';
import { compileEncounterSpec, computeEncounterSpecXp } from './compiler';
import type { AdventurePathModule, EncounterSeverityTier } from './types';

export interface EncounterAuditSummary {
  readonly id: string;
  readonly title: string;
  readonly intendedPartyLevel: number;
  readonly totalXp: number;
  readonly computedSeverity: EncounterSeverityTier;
  readonly expectedSeverity?: EncounterSeverityTier;
  readonly severityMatches: boolean;
  readonly creatureCount: number;
  readonly manualAbilityCount: number;
  readonly dniAbilityCount: number;
}

export interface HazardAuditSummary {
  readonly id: string;
  readonly sourceId: string;
  readonly name: string;
  readonly resolved: boolean;
  readonly level?: number;
  readonly complex?: boolean;
}

export interface LootAuditSummary {
  readonly id: string;
  readonly name: string;
  readonly equipmentSourceId?: string;
  readonly resolved: boolean;
  readonly dni: boolean;
}

export interface AdventurePathAuditReport {
  readonly moduleId: string;
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly encounters: readonly EncounterAuditSummary[];
  readonly hazards: readonly HazardAuditSummary[];
  readonly loot: readonly LootAuditSummary[];
  readonly sessionCount: number;
  readonly customSubsystemCount: number;
  readonly customModeCount: number;
  readonly equivalenceRecordCount: number;
}

const HAZARD_RECORDS = hazardArchive.records as Record<
  string,
  { name?: string; system?: { details?: { level?: { value?: number }; isComplex?: boolean } } }
>;

/**
 * Audit a declarative Adventure Path module for mechanical provenance,
 * PF2e XP budget parity, DNI suitability, session graph integrity,
 * custom state serialization safety, and zero Starstone bleed.
 */
export function auditAdventurePathModule<TState extends Record<string, unknown>>(
  module: AdventurePathModule<TState>,
): AdventurePathAuditReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const encounters: EncounterAuditSummary[] = [];
  const hazards: HazardAuditSummary[] = [];
  const loot: LootAuditSummary[] = [];

  if (!module.id.trim()) errors.push('Adventure Path module requires a non-empty id.');
  if (module.id === 'starstone-echoes' || module.id === 'custom') {
    errors.push(`Adventure Path module id "${module.id}" collides with a reserved campaign id.`);
  }
  if (!module.title.trim()) errors.push('Adventure Path module requires a non-empty title.');
  if (module.levelRange.min > module.levelRange.max || module.startingLevel < module.levelRange.min || module.startingLevel > module.levelRange.max) {
    errors.push(`Invalid levelRange (${module.levelRange.min}-${module.levelRange.max}) or startingLevel (${module.startingLevel}).`);
  }
  if (!module.theme?.id?.trim() || !module.theme.palette.canvas || !module.theme.palette.accent) {
    errors.push('Adventure Path module must declare its own theme identity and palette.');
  }
  if (!module.terminology?.hubLabel?.trim() || !module.terminology?.patronLabel?.trim()) {
    errors.push('Adventure Path module must declare its own domain terminology.');
  }

  // Validate custom state lifecycle round-trip safety
  if (module.stateLifecycle) {
    try {
      const initial = module.stateLifecycle.createInitialState();
      const roundTripped = JSON.parse(JSON.stringify(initial)) as unknown;
      if (!module.stateLifecycle.validateState(initial)) {
        errors.push(`AP "${module.id}" initial custom state failed validateState.`);
      } else if (!module.stateLifecycle.validateState(roundTripped)) {
        errors.push(`AP "${module.id}" custom state is not JSON round-trip safe.`);
      }
    } catch (err) {
      errors.push(`AP "${module.id}" stateLifecycle threw during initialization: ${String(err)}`);
    }
  } else if ((module.subsystems?.length ?? 0) > 0) {
    errors.push(`AP "${module.id}" registers subsystems without a stateLifecycle.`);
  }

  // Unique subsystem & custom mode IDs
  const subsystemIds = new Set<string>();
  for (const sub of module.subsystems ?? []) {
    if (!sub.id.trim()) errors.push('Encountered AP subsystem with empty id.');
    if (subsystemIds.has(sub.id)) errors.push(`Duplicate AP subsystem id "${sub.id}".`);
    subsystemIds.add(sub.id);
  }
  const modeIds = new Set<string>();
  for (const mode of module.customModes ?? []) {
    if (!mode.id.trim()) errors.push('Encountered AP custom mode with empty id.');
    if (modeIds.has(mode.id)) errors.push(`Duplicate AP custom mode id "${mode.id}".`);
    modeIds.add(mode.id);
  }

  // Audit pinned-source encounters
  const encounterIds = new Set<string>();
  for (const spec of module.encounters ?? []) {
    if (encounterIds.has(spec.id)) errors.push(`Duplicate encounter id "${spec.id}".`);
    encounterIds.add(spec.id);

    const xp = computeEncounterSpecXp(spec);
    for (const missing of xp.unresolvedCreatureIds) {
      errors.push(`Encounter "${spec.id}" references unknown creature compendium ID "${missing}".`);
    }

    let manualAbilityCount = 0;
    let dniAbilityCount = 0;
    for (const ref of spec.creatures) {
      const record = lookupCreature(ref.compendiumId);
      if (!record) continue;
      for (const ability of record.abilities) {
        if (isDniEmbeddedAbility(record.id, ability.name)) {
          dniAbilityCount += 1;
        } else if (ability.action !== 'passive') {
          manualAbilityCount += 1;
        }
      }
    }

    const authored = spec.authoredCreatures ?? [];
    for (const creature of authored) {
      manualAbilityCount += creature.abilities.filter((ability) => ability.type === 'manual' || ability.type === 'passive').length;
      if (creature.compendiumId) errors.push(`Encounter "${spec.id}" authors "${creature.id}" but names a compendium ID; reference it instead.`);
    }

    if (xp.unresolvedCreatureIds.length === 0) {
      try {
        compileEncounterSpec(spec);
      } catch (err) {
        errors.push(`Encounter "${spec.id}" failed native compilation: ${String(err)}`);
      }
    }

    const severityMatches = !spec.expectedSeverity || spec.expectedSeverity === xp.severity;
    if (!severityMatches) {
      warnings.push(
        `Encounter "${spec.id}" XP (${xp.totalXp} XP -> ${xp.severity}) differs from expectedSeverity "${spec.expectedSeverity}" at party level ${spec.intendedPartyLevel}.`,
      );
    }

    encounters.push({
      id: spec.id,
      title: spec.title,
      intendedPartyLevel: spec.intendedPartyLevel,
      totalXp: xp.totalXp,
      computedSeverity: xp.severity,
      expectedSeverity: spec.expectedSeverity,
      severityMatches,
      creatureCount: spec.creatures.length + authored.length,
      manualAbilityCount,
      dniAbilityCount,
    });

    for (const drop of spec.lootDrops ?? []) {
      const resolved = drop.equipmentSourceId ? Boolean(lookupEquipment(drop.equipmentSourceId)) : true;
      const dni = isDniEquipment(drop.name, drop.equipmentSourceId);
      if (drop.equipmentSourceId && !resolved) {
        errors.push(`Encounter "${spec.id}" loot "${drop.name}" references unknown equipment ID "${drop.equipmentSourceId}".`);
      }
      if (dni) {
        warnings.push(`Encounter "${spec.id}" loot "${drop.name}" is marked DNI in content-dni.json.`);
      }
      loot.push({
        id: `${spec.id}:${drop.id}`,
        name: drop.name,
        equipmentSourceId: drop.equipmentSourceId,
        resolved,
        dni,
      });
    }
  }

  // Audit pinned-source hazards
  const hazardIds = new Set<string>();
  for (const h of module.hazards ?? []) {
    if (hazardIds.has(h.id)) errors.push(`Duplicate hazard id "${h.id}".`);
    hazardIds.add(h.id);
    const record = HAZARD_RECORDS[h.sourceId];
    if (!record) {
      errors.push(`Hazard "${h.id}" references unknown pinned sourceId "${h.sourceId}".`);
      hazards.push({ id: h.id, sourceId: h.sourceId, name: h.name, resolved: false });
    } else {
      hazards.push({
        id: h.id,
        sourceId: h.sourceId,
        name: h.name,
        resolved: true,
        level: record.system?.details?.level?.value,
        complex: Boolean(record.system?.details?.isComplex),
      });
    }
  }

  // Audit top-level loot catalog
  const lootIds = new Set<string>();
  for (const item of module.loot ?? []) {
    if (lootIds.has(item.id)) errors.push(`Duplicate loot id "${item.id}".`);
    lootIds.add(item.id);
    const resolved = item.equipmentSourceId ? Boolean(lookupEquipment(item.equipmentSourceId)) : true;
    const dni = isDniEquipment(item.name, item.equipmentSourceId);
    if (item.equipmentSourceId && !resolved) {
      errors.push(`Loot "${item.id}" (${item.name}) references unknown equipment ID "${item.equipmentSourceId}".`);
    }
    if (dni) {
      warnings.push(`Loot "${item.id}" (${item.name}) is marked DNI in content-dni.json.`);
    }
    loot.push({
      id: item.id,
      name: item.name,
      equipmentSourceId: item.equipmentSourceId,
      resolved,
      dni,
    });
  }

  // Audit standard SessionModules if present
  const sessionIds = new Set<string>();
  for (const session of module.sessions ?? []) {
    if (sessionIds.has(session.id)) errors.push(`Duplicate session id "${session.id}".`);
    sessionIds.add(session.id);
    const report = validateSessionModule(session);
    for (const err of report.errors) errors.push(`Session "${session.id}": ${err}`);
    for (const warn of report.warnings) warnings.push(`Session "${session.id}": ${warn}`);
  }

  // Audit equivalence ledger uniqueness
  const eqIds = new Set<string>();
  for (const eq of module.equivalenceLedger ?? []) {
    if (eqIds.has(eq.id)) errors.push(`Duplicate equivalence record id "${eq.id}".`);
    eqIds.add(eq.id);
    if (!eq.referenceSlot.trim() || !eq.mechanicalContract.trim()) {
      errors.push(`Equivalence record "${eq.id}" requires referenceSlot and mechanicalContract.`);
    }
  }

  return {
    moduleId: module.id,
    valid: errors.length === 0,
    errors,
    warnings,
    encounters,
    hazards,
    loot,
    sessionCount: module.sessions?.length ?? 0,
    customSubsystemCount: module.subsystems?.length ?? 0,
    customModeCount: module.customModes?.length ?? 0,
    equivalenceRecordCount: module.equivalenceLedger?.length ?? 0,
  };
}
