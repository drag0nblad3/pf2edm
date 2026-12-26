import type {
  CampaignState,
  CombatEncounterData,
  EnemyStatblock,
  PfsFaction,
} from '../../../types/pf2e';
import { createStarterRoster } from '../../pathbuilderParser';
import { instantiateCreature, lookupCreature } from '../../bestiary';
import { creatureXp } from '../../pf2eRules';
import { applySubsystemRewards } from './outcome';
import type {
  AdventurePathEncounterSpec,
  AdventurePathModule,
  EncounterSeverityTier,
  SubsystemActionResult,
} from './types';

const ZERO_PFS_REPUTATION: Record<PfsFaction, number> = {
  "Envoy's Alliance": 0,
  'Grand Archive': 0,
  'Horizon Hunters': 0,
  'Radiant Oath': 0,
  'Verdant Wheel': 0,
  'Vigilant Seal': 0,
};

function effectiveCreatureLevel(baseLevel: number, template?: 'none' | 'weak' | 'elite'): number {
  if (template === 'elite') return baseLevel + 1;
  if (template === 'weak') return baseLevel - 1;
  return baseLevel;
}

/**
 * Compute total PF2e encounter XP for a party of four using GM Core creature XP
 * and explicit Weak/Elite template adjustments. Never invents or scales stats.
 */
export function computeEncounterSpecXp(spec: AdventurePathEncounterSpec): {
  readonly totalXp: number;
  readonly severity: EncounterSeverityTier;
  readonly unresolvedCreatureIds: readonly string[];
} {
  let totalXp = 0;
  const unresolved: string[] = [];
  for (const ref of spec.creatures) {
    const record = lookupCreature(ref.compendiumId);
    if (!record) {
      unresolved.push(ref.compendiumId);
      continue;
    }
    const level = effectiveCreatureLevel(record.level, ref.template);
    totalXp += creatureXp(level, spec.intendedPartyLevel);
  }
  for (const creature of spec.authoredCreatures ?? []) totalXp += creatureXp(creature.level, spec.intendedPartyLevel);
  return {
    totalXp,
    severity: classifyEncounterSeverity(totalXp),
    unresolvedCreatureIds: unresolved,
  };
}

/** GM Core encounter threat bands for a standard 4-PC party. */
export function classifyEncounterSeverity(totalXp: number): EncounterSeverityTier {
  if (totalXp < 60) return 'Trivial';
  if (totalXp < 80) return 'Low';
  if (totalXp < 120) return 'Moderate';
  if (totalXp < 160) return 'Severe';
  return 'Extreme';
}

function toBoardSeverity(tier: EncounterSeverityTier): CombatEncounterData['severity'] {
  return tier === 'Trivial' ? 'Low' : tier;
}

/**
 * Compile a declarative AP encounter spec into native `CombatEncounterData`
 * using PF2EDM's pinned Foundry bestiary (`instantiateCreature`).
 */
export function compileEncounterSpec(spec: AdventurePathEncounterSpec): CombatEncounterData {
  if (!spec.id.trim()) throw new Error('AP encounter spec requires a non-empty id.');
  if (!Number.isInteger(spec.gridWidth) || spec.gridWidth < 4 || !Number.isInteger(spec.gridHeight) || spec.gridHeight < 4) {
    throw new Error(`AP encounter "${spec.id}" requires integer grid dimensions >= 4x4.`);
  }
  const authored = spec.authoredCreatures ?? [];
  if (spec.creatures.length + authored.length === 0) {
    throw new Error(`AP encounter "${spec.id}" must place at least one creature.`);
  }
  if (spec.pcSpawns.length === 0) {
    throw new Error(`AP encounter "${spec.id}" must define at least one PC spawn.`);
  }

  for (const spawn of spec.pcSpawns) {
    if (
      !Number.isInteger(spawn.x) ||
      !Number.isInteger(spawn.y) ||
      spawn.x < 0 ||
      spawn.y < 0 ||
      spawn.x >= spec.gridWidth ||
      spawn.y >= spec.gridHeight
    ) {
      throw new Error(
        `AP encounter "${spec.id}" has out-of-bounds PC spawn (${spawn.x}, ${spawn.y}) on ${spec.gridWidth}x${spec.gridHeight} grid.`,
      );
    }
  }

  const seenEnemyIds = new Set<string>();
  const enemies: EnemyStatblock[] = [];
  for (const ref of [...spec.creatures, ...authored]) {
    if (seenEnemyIds.has(ref.id)) {
      throw new Error(`AP encounter "${spec.id}" contains duplicate enemy placement id "${ref.id}".`);
    }
    if (
      !Number.isInteger(ref.spawnX) ||
      !Number.isInteger(ref.spawnY) ||
      ref.spawnX < 0 ||
      ref.spawnY < 0 ||
      ref.spawnX >= spec.gridWidth ||
      ref.spawnY >= spec.gridHeight
    ) {
      throw new Error(
        `AP encounter "${spec.id}" creature "${ref.id}" spawns out of bounds at (${ref.spawnX}, ${ref.spawnY}).`,
      );
    }
    seenEnemyIds.add(ref.id);
  }
  enemies.push(...spec.creatures.map((ref) => instantiateCreature(ref)), ...authored.map((creature) => structuredClone(creature)));

  const { totalXp, severity } = computeEncounterSpecXp(spec);

  return {
    id: spec.id,
    title: spec.title,
    subtitle: spec.subtitle,
    description: spec.description,
    severity: toBoardSeverity(spec.expectedSeverity ?? severity),
    xpReward: totalXp,
    gridWidth: spec.gridWidth,
    gridHeight: spec.gridHeight,
    ambientLight: spec.ambientLight,
    terrainTiles: spec.terrainTiles.map((tile) => ({ ...tile })),
    pcSpawns: spec.pcSpawns.map((s) => ({ x: s.x, y: s.y })),
    ...(spec.maxHeroes ? { maxHeroes: spec.maxHeroes } : {}),
    enemies,
    ...(spec.lightSources ? { lightSources: spec.lightSources.map((l) => ({ ...l })) } : {}),
    ...(spec.darknessZones ? { darknessZones: spec.darknessZones.map((d) => ({ ...d })) } : {}),
    ...(spec.backgroundMapUrl ? { backgroundMapUrl: spec.backgroundMapUrl } : {}),
    ...(spec.isAmbush ? { isAmbush: true } : {}),
    ...(spec.hasSpectators ? { hasSpectators: true } : {}),
    ...(spec.naturalRegion ? { naturalRegion: spec.naturalRegion } : {}),
    ...(spec.objectives ? { objectives: spec.objectives.map((o) => ({ ...o })) } : {}),
    ...(spec.lootDrops
      ? {
          lootDrops: spec.lootDrops.map((l) => ({
            name: l.name,
            gpValue: l.gpValue,
            description: l.description,
            ...(l.equipmentSourceId ? { equipmentSourceId: l.equipmentSourceId } : {}),
          })),
        }
      : {}),
    ...(spec.flagEffects ? { flagEffects: spec.flagEffects.map((f) => ({ ...f })) } : {}),
    ...(spec.terrainModifications
      ? { terrainModifications: spec.terrainModifications.map((m) => ({ ...m })) }
      : {}),
  };
}

/**
 * Build an isolated initial `CampaignState` from a registered Adventure Path module.
 * Never inherits Starstone NPCs, flags, sessions, or Grand Lodge defaults.
 */
export function compileAdventurePathCampaignState<
  TState extends Record<string, unknown>,
>(module: AdventurePathModule<TState>, titleOverride?: string): CampaignState {
  const roster = module.createInitialRoster
    ? module.createInitialRoster()
    : createStarterRoster(module.startingLevel === 1 ? 1 : 2);
  const firstAct = module.roadmap[0];
  const initialApState = module.stateLifecycle
    ? structuredClone(module.stateLifecycle.createInitialState())
    : undefined;

  return {
    id: `camp-${module.id}`,
    campaignDefinitionId: module.id,
    campaignTitle: titleOverride?.trim() || module.title,
    arcTitle: firstAct ? `Act ${firstAct.actNumber} · ${firstAct.title}` : module.subtitle,
    currentAct: firstAct?.actNumber ?? 1,
    lodgeName: module.hubName,
    ventureCaptain: module.patronName,
    overarchingPlot: module.overarchingPlot,
    worldFlags: [],
    foreshadowingLedger: (module.foreshadowingSeeds ?? []).map((seed) => ({ ...seed })),
    knownNpcs: module.knownNpcs.map((npc) => ({
      ...npc,
      recognizedCharacters: { ...npc.recognizedCharacters },
    })),
    factionReputation: {
      ...ZERO_PFS_REPUTATION,
      ...(module.initialFactionReputation ?? {}),
    },
    roster,
    activePartyIds: roster.slice(0, 4).map((c) => c.id),
    sessions: (module.sessions ?? []).map((s) => structuredClone(s)),
    completedSessions: [],
    activeSessionId: null,
    treasuryGp: module.startingTreasuryGp,
    vaultItems: [],
    downtimeLog: [],
    campaignArc: module.roadmap.map((act) => ({
      ...act,
      chapters: act.chapters.map((ch) => ({ ...ch, continuityHooks: [...ch.continuityHooks] })),
    })),
    ...(module.variantRules ? { variantRules: structuredClone(module.variantRules) } : {}),
    ...(initialApState ? { apModuleState: initialApState } : {}),
  };
}

/**
 * Safely read and validate an AP module's custom state slice from a CampaignState.
 */
export function readApModuleState<TState extends Record<string, unknown>>(
  module: AdventurePathModule<TState>,
  campaign: CampaignState,
): TState | null {
  if (campaign.campaignDefinitionId !== module.id || !module.stateLifecycle) return null;
  const raw = campaign.apModuleState;
  if (module.stateLifecycle.validateState(raw)) return raw;
  if (raw !== undefined && module.stateLifecycle.migrateState) {
    const migrated = module.stateLifecycle.migrateState(raw);
    return module.stateLifecycle.validateState(migrated) ? migrated : null;
  }
  return null;
}

/** The fight as this campaign's Adventure Path wants it played now, given the
 * flags earned so far. Campaigns without a module play it as authored. */
export function adjustApEncounter<TState extends Record<string, unknown>>(
  module: AdventurePathModule<TState> | undefined | null,
  campaign: CampaignState,
  encounter: CombatEncounterData,
  sessionFlags: readonly string[],
): CombatEncounterData {
  if (!module?.adjustEncounter || campaign.campaignDefinitionId !== module.id) return encounter;
  return module.adjustEncounter(campaign, readApModuleState(module, campaign), encounter, new Set([...campaign.worldFlags, ...sessionFlags]));
}

/**
 * Pure, atomic dispatcher for AP-specific subsystem actions.
 * Validates module ownership, subsystem existence, state schema, and action legality
 * before producing an updated CampaignState (never mutating the input).
 */
export function dispatchApSubsystemAction<
  TState extends Record<string, unknown>,
  TAction extends { readonly type: string },
>(
  module: AdventurePathModule<TState>,
  campaign: CampaignState,
  subsystemId: string,
  action: TAction,
): {
  readonly ok: boolean;
  readonly campaign: CampaignState;
  readonly reason?: string;
  readonly result?: SubsystemActionResult<TState>;
} {
  if (campaign.campaignDefinitionId !== module.id) {
    return {
      ok: false,
      campaign,
      reason: `Campaign "${campaign.id}" does not belong to Adventure Path "${module.id}".`,
    };
  }
  const subsystem = (module.subsystems ?? []).find((s) => s.id === subsystemId);
  if (!subsystem) {
    return {
      ok: false,
      campaign,
      reason: `Unknown subsystem "${subsystemId}" on Adventure Path "${module.id}".`,
    };
  }
  const currentState = readApModuleState(module, campaign);
  if (!currentState) {
    return {
      ok: false,
      campaign,
      reason: `Adventure Path "${module.id}" has missing or invalid custom state.`,
    };
  }
  if (subsystem.validateAction) {
    const legal = subsystem.validateAction(currentState, action, campaign);
    if (!legal.ok) {
      return { ok: false, campaign, reason: legal.reason };
    }
  }

  const outcome = subsystem.applyAction(structuredClone(currentState), action, campaign);
  if (!outcome.ok) {
    return { ok: false, campaign, reason: outcome.reason ?? 'Subsystem action rejected.', result: outcome };
  }
  if (module.stateLifecycle && !module.stateLifecycle.validateState(outcome.state)) {
    return {
      ok: false,
      campaign,
      reason: `Subsystem "${subsystemId}" produced state failing "${module.id}" schema validation.`,
    };
  }

  const nextFlags = outcome.worldFlagsAdded?.length
    ? [...new Set([...campaign.worldFlags, ...outcome.worldFlagsAdded])]
    : campaign.worldFlags;
  const nextTreasury =
    typeof outcome.goldDeltaGp === 'number' && Number.isFinite(outcome.goldDeltaGp)
      ? Math.max(0, Math.round(((campaign.treasuryGp ?? 0) + outcome.goldDeltaGp) * 100) / 100)
      : campaign.treasuryGp;

  const updatedCampaign: CampaignState = {
    ...campaign,
    worldFlags: nextFlags,
    treasuryGp: nextTreasury,
    apModuleState: structuredClone(outcome.state),
  };
  const rewarded = applySubsystemRewards(module, updatedCampaign, subsystemId, outcome);
  const logEntry = [outcome.logEntry, ...rewarded.notes].filter(Boolean).join(' ');
  return { ok: true, campaign: rewarded.campaign, result: { ...outcome, ...(logEntry ? { logEntry } : {}) } };
}
