# PF2EDM architecture index

A navigation map, not a second rules specification. Read only the contracts relevant to your task, and confirm actual paths in current HEAD before editing.

| Area | Primary paths / references |
| --- | --- |
| Unified IR and migration | [Schema and mounting](docs/COMPOSITION_QUICK_REF.md), [retirement ledger](docs/ENGINE_CONSOLIDATION_TRACKER.md), `src/lib/rules/core/` |
| Core rules and shared mechanics | `src/lib/rules/` (core, resolution, effects, traits, integration, combat, spellcasting); [core contract](docs/RULES_CORE_CONTRACT.md), [overhaul](docs/RULES_ENGINE_OVERHAUL.md) |
| Character construction, progression and source ownership | `src/data/characterBuilder/`, rule imports, builder and Pathbuilder adapters; [automatic roadmap](docs/AUTOMATIC_CONTENT_ENGINEERING_ROADMAP.md) |
| Compiler, pinned source and compendiums | `data/`, `scripts/`, rule integration and compiler; [unified compiler](docs/FOUNDRY_UNIFIED_COMPILER.md), [automation](docs/FOUNDRY_CONTENT_AUTOMATION.md), [data map](docs/FOUNDRY_DATA_MAP.md) |
| Campaign and story definitions | `src/data/campaigns/`, `src/lib/campaigns/`; [campaign modules](docs/campaign-packs-and-modules.md) |
| Combat board, presentation, AI | `src/components/`, shared combat engine and rule modules; [creature footprints](docs/CREATURE_FOOTPRINTS.md) |
| Verification | `tests/`, diagnostics, evidence scripts and workflows; [verification contract](docs/RULES_ENGINE_VERIFICATION.md), [automatic verification](docs/AUTOMATIC_INTEGRATION_VERIFICATION.md) |
| Builds and integration | `.github/workflows/`, package.json, bun.lock, Vite/PWA; [PWA](docs/PWA.md) |

Assign explicit path ownership per PR. Cross-cutting changes need one coordinated slice, not parallel competing edits; check open PRs before claiming a shared file.

## Composable rules architecture
- See the [composition quick reference](docs/COMPOSITION_QUICK_REF.md) (primary entry point; [deep specification only](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md)) and [mechanical concept inventory](docs/CORE_MECHANICAL_CONCEPTS.md).
The [tracker](docs/ENGINE_CONSOLIDATION_TRACKER.md) distinguishes current support from the target below.

1. The offline compiler turns pinned source IDs into CompiledEntry records. General Foundry Rule Elements in RuleRegistry evaluate owned `rules[]`. Effect items mount their rules on actors or tiles with source, badge and expiry, then unmount on removal.
2. ActionResolver runs ordered `actions[]` via EffectRegistry and PrimitiveNativeRegistry. The shared event bus matches `triggers[]`. Transactions validate and debit source-keyed `resources[]` once.
3. UI cards and overlays read cost, geometry, targets and available uses. Enemy AI scores the same legal options using expected outcomes. Neither owns rule execution.
4. Freeze specialized integration adapters. After schema, headless and campaign parity, switch callers and delete replaced adapters and registries in the same or immediate follow-up PR.

## Extensible module conventions (user-directed, 2026-12-13)

Group generated data by source kind. Keep hand-written TypeScript scoped to reusable mechanics, campaign definitions scoped to stories and tests scoped to behavioral contracts. Never add content-named integration files or new runtime/review registries.

- Keep registration, IDs, exports and public contracts stable and narrow. Reuse the existing registry/compiler mechanism; where a shared index is unavoidable, minimize its changes and coordinate its ownership. Use the offline compiler for new declarations.
- Separate content declarations from executable rules. All content composes the existing native primitives through the existing resolver and effect/ownership contracts. Never introduce a class-, spell- or item-specific executor merely to make a file smaller.
- Prefer local dependencies and explicit typed interfaces; avoid circular imports, duplicated rules, cross-domain reach-through and moving unrelated code. Preserve source identity, legal targeting, ownership and normal production execution.
- Refactor a genuine hotspot in a dedicated coordinated maintenance PR; ordinary feature work may extend existing files. The [source-size policy](VERIFICATION.md#source-size-policy) is advisory, not a reason to churn integration points.

## Boundaries
- UI collects choices and displays state; rules own legality, effects and transactions. AI and simulator use the same rules.
- Content declarations, imported compendium data and runtime execution are distinct. Never mark anything complete from generated data or descriptions alone.
- Creature footprint geometry belongs to shared grid mechanics, not UI rules.
- A campaign definition identifies a story; a save slot identifies a playthrough. Do not mix pack-specific state.
- Native behavior and reviewed source provenance stay authoritative. Generated snapshots come from reproducible generators.

Update this index only when major boundaries change; detailed design belongs in the domain contracts.
