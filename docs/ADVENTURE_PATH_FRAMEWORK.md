# Adventure Path Framework

PF2EDM's Adventure Path Framework (`src/lib/campaigns/apFramework/`) provides a reusable, zero-runtime-upload foundation for authoring self-contained Pathfinder 2e Adventure Path modules while letting each Adventure Path keep its own visual identity, tone, terminology, custom subsystems, and bespoke UI modes.

## Design Principles

1. **No forced style or flavor overrides:** Every AP module declares its own `AdventurePathTheme` (color scheme, palette, typography, bundled artwork, CSS variables), `AdventurePathTerminology` (hub/patron/party/chapter labels and custom factions), and `presentation` hooks (`canAccessOutfitter`, `resolveNpcPortrait`). Starstone Echoes' Grand Lodge framing and PFS factions are never imposed on other APs.
2. **Build new AP-native mechanics when better:** APs are not forced to squeeze bespoke experiences (hexploration, kingdom turns, circus shows, academic branches, multi-floor megadungeon pressure, haunt/corruption tracks, undead court standing) into Starstone's `SessionModule` loop. Each AP can declare its own `stateLifecycle`, typed `subsystems`, and `customModes` stored cleanly in `CampaignState.apModuleState`.
3. **One shared core PF2e rules engine:** Tactical combat, creature stat blocks, hazards, equipment, checks, conditions, and save isolation stay on PF2EDM's single native engine (`RuleRegistry`, `EffectRegistry`, `ActionResolver`, `TacticalCombatBoard`, pinned Foundry archive).
4. **Build-time mechanically equivalent replacements (zero runtime uploads):** Every pack ships completely self-contained and offline-ready. Mechanical stat blocks, hazards, and items bind by exact pinned Foundry source IDs, while narrative prose, NPC identities, maps, and portraits are bundled original replacements tracked in `equivalenceLedger`.
5. **No placeholder campaigns:** The registry (`registry.ts`) starts empty. Nothing appears in the Campaign Library until a real AP module is registered.

## Core Modules

- `src/lib/campaigns/apFramework/types.ts`: Contracts for `AdventurePathModule`, `AdventurePathTheme`, `AdventurePathTerminology`, `AdventurePathEncounterSpec`, `AdventurePathHazardSpec`, `AdventurePathLootSpec`, `AdventurePathSubsystem`, `AdventurePathCustomMode`, `AdventurePathPresentationHooks`, and `AdventurePathEquivalenceRecord`.
- `src/lib/campaigns/apFramework/compiler.ts`: Compiles pinned-ID `AdventurePathEncounterSpec` entries into native `CombatEncounterData` (with GM Core creature XP & Weak/Elite math), initializes isolated `CampaignState` slots, and executes immutable validated `dispatchApSubsystemAction` transitions.
- `src/lib/campaigns/apFramework/audit.ts`: Audits pinned Foundry creature, hazard, and equipment provenance, PF2e encounter XP parity, DNI exclusions (`content-dni.json`), `SessionModule` graph validity, and JSON round-trip safety for custom `apModuleState`.
- `src/lib/campaigns/apFramework/registry.ts`: Registers/unregisters AP modules, bridges into `definitions.ts`, `factory.ts`, `library.ts`, `sessionPresentation.ts`, `saveMigration.ts`, and `deviceBackup.ts` with full save isolation.

## Customizing for a Specific Adventure Path

When authoring a new Adventure Path:

1. Create a dedicated directory under `src/data/campaigns/<ap-slug>/` (plus optional custom UI components for any `customModes`).
2. Define its `AdventurePathModule<TCustomState>` with AP-native theme, terminology, custom state schema, bespoke subsystems, pinned encounters/hazards/loot, bundled original assets, and `equivalenceLedger`.
3. Run `auditAdventurePathModule(module)` in tests to verify all pinned IDs, XP budgets, DNI gates, and state migrations before registering the module.
4. Register the module explicitly when ready for players; never ship incomplete placeholder packs in `AUTHORED_CAMPAIGN_DEFINITIONS`.

## Verification

- `bun tests/ap-framework.test.ts`
- `bun run campaign:test`
- `bun run lint`
