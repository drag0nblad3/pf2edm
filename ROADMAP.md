# PF2EDM roadmap index

Current delivery target is campaign-first, level 1–5 RAW completion. The primary engineering priority is now **composable native mechanical primitives and one execution/lifecycle pipeline**, rather than manually completing individual content combinations. [Composition milestones](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md#current-architecture-priority--composable-native-mechanics-2026-12-06) govern the following plans; content activation follows reusable capabilities.

0. [Rules wiring pipeline](docs/RULES_WIRING_PIPELINE.md) (user-directed, 2026-12-08): compile → bind → probe → promote with no per-item approval. Spells first, then feats, enemies, ranked handlers, AI-drafted encodings and a scheduled batch worker.
0. [Coverage plan](docs/COVERAGE_PLAN.md) (user-directed, 2026-12-08): campaign to green by census, then level ≤ 8. Phase 0 makes the status true: native capability registry, execution probes for feats, assisted tier.
1. [Campaign-first RAW completion](docs/CAMPAIGN_FIRST_RAW_COMPLETION.md): playable first six sessions; enemy identity, abilities, hazards, class progression, spell behavior and persistence.
2. [Automatic action composition](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md): [engine review adoption order](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md#engine-review-findings-and-adoption-order-2026-12-06) first (rule elements in statistics, one combat path, primitive handlers, generic actor state); then reusable typed primitives, outcome dependencies, shared event lifecycle, generic persistence, and cross-content acceptance. [Mechanical concept inventory](docs/CORE_MECHANICAL_CONCEPTS.md) is the canonical capability ledger.
3. [Automatic content engineering](docs/AUTOMATIC_CONTENT_ENGINEERING_ROADMAP.md): ownership/context, compiler coverage, reviewed native integration and acceptance gates.
4. [Rules overhaul](docs/RULES_ENGINE_OVERHAUL.md): mechanical requirements and shared runtime contracts.
5. [Campaign packs and modules](docs/campaign-packs-and-modules.md): maintainability, modular stories and independent saves.
6. [Session enemy completion](docs/SESSION_ENEMY_COMPLETION.md) and [creature footprints](docs/CREATURE_FOOTPRINTS.md): encounter-specific work. Check current PRs before repeating.
7. [Foundry compatibility execution](docs/FOUNDRY_COMPATIBILITY_EXECUTION_PLAN.md): current seven-worker integration plan, shared native contracts, compiler/handler dependency order and independent verification. The existing campaign-first target remains in force.
8. [Verification](VERIFICATION.md): reproducible checks and independent evidence; [work in progress](WORK_IN_PROGRESS.md): live coordination.
9. [Battle map sprite sheets](docs/BATTLE_MAP_SPRITE_SHEETS.md) (deferred): 5-sheet 4×4 sprite atlas plan covering traps, ground hazards, modular temporary walls/cover/lights, generic dropped-loot/objectives/puzzle props, and black-backdrop emissive spell VFX.

Keep existing priorities unless the user changes them. Favor complete, testable vertical slices over whole-catalog claims. Historical progress in linked documents is evidence at its recorded revision, not a live dashboard. New plans should extend the relevant authoritative document rather than create another competing roadmap.
