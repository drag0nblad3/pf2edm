# PF2EDM architecture index

A navigation map, not a second rules specification. Read only the contracts relevant to your task, and confirm actual paths in current HEAD before editing.

| Area | Primary paths / references |
| --- | --- |
| Core rules and shared mechanics | `src/lib/rules/` (core, resolution, effects, traits, integration, combat, spellcasting); [core contract](docs/RULES_CORE_CONTRACT.md), [overhaul](docs/RULES_ENGINE_OVERHAUL.md) |
| Character construction, progression and source ownership | `src/data/characterBuilder/`, rule imports, builder and Pathbuilder adapters; [automatic roadmap](docs/AUTOMATIC_CONTENT_ENGINEERING_ROADMAP.md) |
| Compiler, pinned source and compendiums | `data/`, `scripts/`, rule integration and compiler; [unified compiler](docs/FOUNDRY_UNIFIED_COMPILER.md), [automation](docs/FOUNDRY_CONTENT_AUTOMATION.md), [data map](docs/FOUNDRY_DATA_MAP.md) |
| Campaign and story definitions | `src/data/campaigns/`, `src/lib/campaigns/`; [campaign modules](docs/campaign-packs-and-modules.md) |
| Combat board, presentation, AI | `src/components/`, shared combat engine and rule modules; [creature footprints](docs/CREATURE_FOOTPRINTS.md) |
| Verification | `tests/`, diagnostics, evidence scripts and workflows; [verification contract](docs/RULES_ENGINE_VERIFICATION.md), [automatic verification](docs/AUTOMATIC_INTEGRATION_VERIFICATION.md) |
| Builds and integration | `.github/workflows/`, package.json, bun.lock, Vite/PWA; [PWA](docs/PWA.md) |

Assign explicit path ownership per PR. Cross-cutting changes need one coordinated slice, not parallel competing edits; check open PRs before claiming a shared file.

## Composable rules architecture
- See the [composition contract](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md#current-architecture-priority--composable-native-mechanics-2026-12-06) and [mechanical concept inventory](docs/CORE_MECHANICAL_CONCEPTS.md).
- Content definitions compile to ordered primitive effects with explicit target/outcome dependencies, costs and triggers; the existing RuleRegistry, EffectRegistry and ActionResolver own execution. Persistent effects subscribe to authoritative events; ownership and checkpoint validation are shared. Content-specific review data is not a second engine.
- New mechanic combinations reuse existing primitives. Transitional specialized adapters are migration targets, not templates.

## Boundaries
- UI collects choices and displays state; rules own legality, effects and transactions. AI and simulator use the same rules.
- Content declarations, imported compendium data and runtime execution are distinct. Never mark anything complete from generated data or descriptions alone.
- Creature footprint geometry belongs to shared grid mechanics, not UI rules.
- A campaign definition identifies a story; a save slot identifies a playthrough. Do not mix pack-specific state.
- Native behavior and reviewed source provenance stay authoritative. Generated snapshots come from reproducible generators.

Update this index only when major boundaries change; detailed design belongs in the domain contracts.
