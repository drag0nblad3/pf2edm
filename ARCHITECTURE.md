# PF2EDM architecture index
Navigation map, not a rules spec. Read only what your task needs; confirm paths in current HEAD.

- Unified IR, migration: docs/COMPOSITION_QUICK_REF.md, docs/ENGINE_CONSOLIDATION_TRACKER.md, `src/lib/rules/core/`
- Core rules, shared mechanics: `src/lib/rules/` (core, resolution, effects, traits, integration, combat, spellcasting); docs/RULES_CORE_CONTRACT.md, docs/RULES_ENGINE_OVERHAUL.md
- Character construction, progression, source ownership: `src/data/characterBuilder/`, rule imports, builder and Pathbuilder adapters; docs/AUTOMATIC_CONTENT_ENGINEERING_ROADMAP.md
- Compiler, pinned source, compendiums: `data/`, `scripts/`, rule integration; docs/FOUNDRY_UNIFIED_COMPILER.md, docs/FOUNDRY_CONTENT_AUTOMATION.md, docs/FOUNDRY_DATA_MAP.md
- Campaigns, stories: `src/data/campaigns/`, `src/lib/campaigns/`; docs/campaign-packs-and-modules.md
- Combat board, presentation, AI: `src/components/`, shared combat engine, rule modules; docs/CREATURE_FOOTPRINTS.md
- Verification: `tests/`, diagnostics, evidence scripts, workflows; docs/RULES_ENGINE_VERIFICATION.md, docs/AUTOMATIC_INTEGRATION_VERIFICATION.md
- Builds, integration: `.github/workflows/`, package.json, bun.lock, Vite/PWA; docs/PWA.md

Assign explicit path ownership per PR. Cross-cutting changes = one coordinated slice, not competing edits; check open PRs before claiming a shared file.

## Composable rules architecture
Entry point docs/COMPOSITION_QUICK_REF.md; deep spec only docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md; inventory docs/CORE_MECHANICAL_CONCEPTS.md. Below is the target; the tracker says what is supported now.

1. Offline compiler turns pinned source IDs into CompiledEntry records. General Foundry Rule Elements in RuleRegistry evaluate owned `rules[]`. Effect items mount their rules on actors or tiles with source, badge, expiry; unmount on removal.
2. ActionResolver runs ordered `actions[]` via EffectRegistry and PrimitiveNativeRegistry. Shared event bus matches `triggers[]`. Transactions validate and debit source-keyed `resources[]` once.
3. UI cards/overlays read cost, geometry, targets, available uses. Enemy AI scores the same legal options by expected outcome. Neither owns rule execution.
4. Specialized integration adapters are frozen. After schema, headless and campaign parity, switch callers and delete replaced adapters/registries in the same or immediate follow-up PR.

## Extensible module conventions (user-directed, 2026-12-13)
Group generated data by source kind. Hand-written TypeScript = reusable mechanics, campaign definitions = stories, tests = behavioral contracts. No content-named integration files, no new runtime/review registries.

- Registration, IDs, exports, public contracts stay stable and narrow. Reuse existing registry/compiler mechanism; where a shared index is unavoidable, minimize changes and coordinate ownership. New declarations use the offline compiler.
- Separate content declarations from executable rules. All content composes existing native primitives through existing resolver and effect/ownership contracts. Never add a class-, spell- or item-specific executor just to make a file smaller.
- Prefer local dependencies, explicit typed interfaces. Avoid circular imports, duplicated rules, cross-domain reach-through, moving unrelated code. Preserve source identity, legal targeting, ownership, normal production execution.
- Refactor genuine hotspots in a dedicated coordinated maintenance PR; feature work may extend existing files. Size policy (VERIFICATION.md#source-size-policy) is advisory, no reason to churn integration points.

## Boundaries
- UI collects choices, displays state; rules own legality, effects, transactions. AI and simulator use the same rules.
- Content declarations, imported compendium data and runtime execution are distinct. Never mark anything complete from generated data or descriptions alone.
- Creature footprint geometry belongs to shared grid mechanics, not UI rules.
- Campaign definition = story; save slot = playthrough. Do not mix pack-specific state.
- Native behavior and reviewed source provenance are authoritative. Generated snapshots come from reproducible generators.

Update only when major boundaries change; detailed design goes in domain contracts.
