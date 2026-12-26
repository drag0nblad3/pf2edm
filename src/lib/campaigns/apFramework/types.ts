import type {
  CampaignActPlan,
  CampaignState,
  CampaignVaultItem,
  CharacterSheet,
  CombatEncounterData,
  CombatObjective,
  DarknessZone,
  EnemyStatblock,
  ForeshadowingSeed,
  GridTile,
  KnownNpcRecord,
  LightLevel,
  MapLightSource,
  PfsFaction,
  RangerTerrain,
  SessionModule,
  SessionNode,
  WorldFlagMetadata,
} from '../../../types/pf2e';
import type { CreatureReference } from '../../bestiary';

/**
 * Full visual and atmospheric ownership for an Adventure Path.
 * Each AP defines its own palette, typography, and surface language rather
 * than inheriting Starstone Echoes' Grand Lodge aesthetic.
 */
export interface AdventurePathTheme {
  readonly id: string;
  readonly mood: string;
  readonly colorScheme: 'dark' | 'light';
  readonly palette: {
    readonly canvas: string;
    readonly surface: string;
    readonly surfaceElevated: string;
    readonly border: string;
    readonly textPrimary: string;
    readonly textMuted: string;
    readonly accent: string;
    readonly accentContrast: string;
    readonly danger: string;
    readonly success: string;
    readonly warning: string;
  };
  readonly typography: {
    readonly displayFont: string;
    readonly bodyFont: string;
    readonly monoFont: string;
  };
  /** Optional bundled backdrop/banner artwork imported statically at build time. */
  readonly bannerImageUrl?: string;
  /** Optional custom CSS custom properties scoped to the AP's root wrapper. */
  readonly cssVariables?: Readonly<Record<string, string>>;
}

/**
 * Domain vocabulary so non-PFS Adventure Paths never show forced
 * "Grand Lodge" or "Venture-Captain" labels.
 */
export interface AdventurePathTerminology {
  readonly hubLabel: string;
  readonly patronLabel: string;
  readonly partyLabel: string;
  readonly chapterLabel: string;
  readonly chronicleLabel: string;
  readonly customFactions?: readonly {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly initialStanding: number;
  }[];
}

/**
 * Build-time provenance for a mechanically equivalent original replacement.
 * Zero runtime uploads: all prose, maps, and portraits are bundled statically,
 * while mechanical stats stay bound to PF2EDM's pinned open Foundry archive.
 */
export interface AdventurePathEquivalenceRecord {
  readonly id: string;
  readonly kind:
    | 'room'
    | 'encounter'
    | 'hazard'
    | 'npc'
    | 'subsystem'
    | 'treasure'
    | 'map'
    | 'chapter';
  /** Internal author reference tag (e.g. "book1-ch1-area-a4"); never verbatim prose. */
  readonly referenceSlot: string;
  /** Short mechanical parity statement (e.g. "2x Lv-1 mites, Moderate 80 XP, DC 15 locked door"). */
  readonly mechanicalContract: string;
  readonly replacementStrategy:
    | 'pinned-foundry-mechanics-original-prose'
    | 'original-custom-subsystem'
    | 'original-tactical-grid-and-art';
  readonly bundledAssetsOnly: true;
}

export type EncounterSeverityTier = 'Trivial' | 'Low' | 'Moderate' | 'Severe' | 'Extreme';

/**
 * Declarative encounter specification bound to PF2EDM's pinned Foundry bestiary.
 * Compiles directly into native `CombatEncounterData` without altering core rules.
 */
export interface AdventurePathEncounterSpec {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly description: string;
  readonly intendedPartyLevel: number;
  readonly expectedSeverity?: EncounterSeverityTier;
  readonly gridWidth: number;
  readonly gridHeight: number;
  readonly ambientLight: LightLevel;
  readonly terrainTiles: readonly GridTile[];
  readonly pcSpawns: readonly { readonly x: number; readonly y: number }[];
  /** At most this many heroes may take part, such as a two-person tournament bout. */
  readonly maxHeroes?: number;
  readonly creatures: readonly CreatureReference[];
  /** Complete statblocks for creatures the pinned bestiary does not hold. */
  readonly authoredCreatures?: readonly EnemyStatblock[];
  readonly lightSources?: readonly MapLightSource[];
  readonly darknessZones?: readonly DarknessZone[];
  readonly backgroundMapUrl?: string;
  readonly isAmbush?: boolean;
  readonly hasSpectators?: boolean;
  readonly naturalRegion?: RangerTerrain;
  readonly objectives?: readonly CombatObjective[];
  readonly lootDrops?: readonly AdventurePathLootSpec[];
  readonly flagEffects?: CombatEncounterData['flagEffects'];
  readonly terrainModifications?: CombatEncounterData['terrainModifications'];
}

export interface AdventurePathHazardSpec {
  readonly id: string;
  /** Exact pinned ID in PF2EDM's hazard archive (e.g. "hazards:..."). */
  readonly sourceId: string;
  readonly name: string;
  readonly intendedPartyLevel: number;
  readonly locationKey: string;
  readonly notes?: string;
}

export interface AdventurePathLootSpec {
  readonly id: string;
  readonly name: string;
  readonly gpValue: number;
  readonly description: string;
  /** Exact pinned ID in PF2EDM's equipment compendium when referencing a published item. */
  readonly equipmentSourceId?: string;
  readonly quantity?: number;
}

export interface SubsystemActionResult<TState> {
  readonly ok: boolean;
  readonly state: TState;
  readonly reason?: string;
  readonly logEntry?: string;
  readonly worldFlagsAdded?: readonly string[];
  readonly xpAwarded?: number;
  readonly goldDeltaGp?: number;
  /** Items handed to the party; the dispatcher files them in the campaign vault. */
  readonly itemsGranted?: readonly Omit<CampaignVaultItem, 'id' | 'originSession'>[];
}

/**
 * First-class extension point for AP-specific mechanics (e.g. hexploration,
 * kingdom turns, circus shows, academic branches, multi-floor dungeon pressure,
 * haunt ecosystems, undead court standing).
 *
 * APs should author dedicated subsystems whenever an experience does not fit
 * existing Starstone session nodes, while still routing combat, hazards, and
 * skill checks through PF2EDM's shared native rules engine.
 */
export interface AdventurePathSubsystem<
  TState extends Record<string, unknown> = Record<string, unknown>,
  TAction extends { readonly type: string } = { readonly type: string },
> {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly validateAction?: (
    state: TState,
    action: TAction,
    campaign: CampaignState,
  ) => { readonly ok: true } | { readonly ok: false; readonly reason: string };
  readonly applyAction: (
    state: TState,
    action: TAction,
    campaign: CampaignState,
  ) => SubsystemActionResult<TState>;
  readonly summarize?: (state: TState) => readonly { readonly label: string; readonly value: string }[];
}

/**
 * Declares an AP-owned UI workspace mode (e.g. "hex-map", "vault-floors",
 * "kingdom-ledger", "circus-stage") so an AP is never forced into Starstone's
 * Grand Lodge layout when a bespoke interface delivers the true experience.
 */
export interface AdventurePathCustomMode {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly replacesDefaultHub?: boolean;
}

export interface AdventurePathPresentationHooks {
  readonly canAccessOutfitter?: (
    campaign: CampaignState,
    sessionNumber: number,
    currentNode: SessionNode,
  ) => boolean;
  readonly resolveNpcPortrait?: (
    campaign: CampaignState,
    npcId?: string,
    speakerName?: string,
  ) => string | null | undefined;
}

export interface AdventurePathStateLifecycle<
  TState extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly schemaVersion: number;
  readonly createInitialState: () => TState;
  readonly validateState: (raw: unknown) => raw is TState;
  readonly migrateState?: (raw: unknown) => TState;
}

/**
 * Complete plugin contract for a self-contained Pathfinder 2e Adventure Path
 * built on top of PF2EDM's shared rules engine.
 */
export interface AdventurePathModule<
  TState extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly levelRange: { readonly min: number; readonly max: number };
  readonly startingLevel: number;
  readonly startingTreasuryGp: number;
  readonly hubName: string;
  readonly patronName: string;
  readonly overarchingPlot: string;
  readonly theme: AdventurePathTheme;
  readonly terminology: AdventurePathTerminology;
  readonly roadmap: readonly CampaignActPlan[];
  readonly worldFlags: Readonly<Record<string, WorldFlagMetadata>>;
  readonly knownNpcs: readonly KnownNpcRecord[];
  readonly foreshadowingSeeds?: readonly ForeshadowingSeed[];
  readonly initialFactionReputation?: Partial<Record<PfsFaction, number>>;
  /** Optional custom roster factory; defaults to PF2EDM's starter roster at startingLevel. */
  readonly createInitialRoster?: () => CharacterSheet[];
  /** Standard SessionModule chapters, when the AP uses native SessionRunner scenes. */
  readonly sessions?: readonly SessionModule[];
  /** Pinned-source encounter catalog compiled through the shared bestiary/combat engine. */
  readonly encounters?: readonly AdventurePathEncounterSpec[];
  /** Lets the party's earlier choices change a fight before it starts. Must be pure. */
  readonly adjustEncounter?: (
    campaign: CampaignState,
    state: TState | null,
    encounter: CombatEncounterData,
    flags: ReadonlySet<string>,
  ) => CombatEncounterData;
  /** Pinned-source hazard catalog for readiness auditing and native hazard binding. */
  readonly hazards?: readonly AdventurePathHazardSpec[];
  /** Pinned-source loot catalog for treasure parity and DNI verification. */
  readonly loot?: readonly AdventurePathLootSpec[];
  /** AP-specific persistent state lifecycle stored in CampaignState.apModuleState. */
  readonly stateLifecycle?: AdventurePathStateLifecycle<TState>;
  /** Pluggable AP-specific subsystems (hexploration, kingdom, circus, dungeon pressure, etc.). */
  readonly subsystems?: readonly AdventurePathSubsystem<TState, { readonly type: string }>[];
  /** Custom UI modes owned by this AP rather than Starstone's default hub. */
  readonly customModes?: readonly AdventurePathCustomMode[];
  /** Optional PF2e variant rules enabled automatically for playthroughs of this AP. */
  readonly variantRules?: CampaignState['variantRules'];
  /** AP-owned presentation overrides (outfitter rules, portrait resolution). */
  readonly presentation?: AdventurePathPresentationHooks;
  /** Design-time mechanical equivalence records (zero runtime uploads). */
  readonly equivalenceLedger?: readonly AdventurePathEquivalenceRecord[];
}
