# PF2EDM architecture and ownership index

This is a navigation map, not a second rules specification. Read relevant contracts only; discover actual file paths in current HEAD before editing.

| Area | Primary paths / references | Owner role |
| --- | --- | --- |
| Core rules and shared mechanics | `src/lib/rules/` (core, resolution, effects, traits, integration, combat, spellcasting); [core contract](docs/RULES_CORE_CONTRACT.md), [overhaul](docs/RULES_ENGINE_OVERHAUL.md) | Shared contracts: coordinator; active mechanics: C |
| Character construction, progression and source ownership | `src/data/characterBuilder/`, rule imports, builder and Pathbuilder adapters; [automatic roadmap](docs/AUTOMATIC_CONTENT_ENGINEERING_ROADMAP.md) | A |
| Compiler, pinned source and compendiums | `data/`, `scripts/`, rule integration and compiler; [unified compiler](docs/FOUNDRY_UNIFIED_COMPILER.md), [automation](docs/FOUNDRY_CONTENT_AUTOMATION.md) | B |
| Campaign and story definitions | `src/data/campaigns/`, `src/lib/campaigns/`; [campaign modules](docs/campaign-packs-and-modules.md) | Campaign owner |
| Combat board, presentation, AI | `src/components/`, shared combat engine and rule modules; [creature footprints](docs/CREATURE_FOOTPRINTS.md) | Board owner; C owns mechanics |
| Verification | `tests/`, diagnostics, evidence scripts and workflows; [verification contract](docs/RULES_ENGINE_VERIFICATION.md), [automatic verification](docs/AUTOMATIC_INTEGRATION_VERIFICATION.md) | D |
| Builds and integration | `.github/workflows/`, package.json, bun.lock, Vite/PWA; [PWA](docs/PWA.md) | Coordinator |

The table describes subsystem boundaries; its original A–D role letters refer to the earlier automatic integration fleet. For the current [Foundry compatibility workstream](docs/FOUNDRY_COMPATIBILITY_EXECUTION_PLAN.md), A owns runtime context/dispatch, B compiler and inventory, C acquisition, D actor/item derived properties, E check/damage resolution, F persistent lifecycle, G independent verification, and the Director shared wiring and CI. [WORK_IN_PROGRESS.md](WORK_IN_PROGRESS.md) records the common baseline. Assign explicit path ownership per PR. Cross-cutting changes require a coordinated slice, not parallel competing edits. Check current PRs before claiming any shared file.

## Composable rules architecture
- See [current composition contract](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md#current-architecture-priority--composable-native-mechanics-2026-12-06) and [canonical mechanical concept inventory](docs/CORE_MECHANICAL_CONCEPTS.md).
- Content definitions compile to ordered primitive effects, explicit target/outcome dependencies, costs and triggers; the existing RuleRegistry/EffectRegistry/ActionResolver own execution. Persistent effects subscribe to authoritative events; ownership and checkpoint validation remain shared. Content-specific review data is not a second engine.
- New mechanic combinations must reuse existing primitives; transitional specialized adapters are migration targets, not templates for more adapters.

## Boundaries
- UI collects choices and displays state; rules own legality, effects and transactions. AI/simulator share those rules where applicable.
- Content declarations, imported compendium data and runtime execution are distinct. Never mark complete merely from generated data or descriptions.
- Creature footprint geometry belongs to shared grid mechanics, not separate UI rules.
- Campaign definition identifies a story; save slot identifies a playthrough. Do not mix pack-specific state. See campaign modules for detailed paths.
- Native behavior and reviewed source provenance remain authoritative. Generated snapshots follow reproducible generators, not hand-authored file size targets.

Update this index only when major boundaries change. Detailed design belongs in existing domain contracts.
