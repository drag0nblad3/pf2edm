# PF2EDM roadmap index

Delivery target: campaign-first, level 1–5 RAW play of the first six sessions, fully automated through the native engine. The live priority and work order are in [AGENTS.md](AGENTS.md) (Stage 1 basic functionality, supported rules on by default, campaign census, most direct path). The documents below give detail for each area; where they disagree with AGENTS.md, AGENTS.md wins.

## Plans in force
- [Campaign census](docs/CAMPAIGN_CENSUS.md): the coverage metric, its status rules and the 2026-12-09 reassessment with ranked capabilities.
- [Coverage plan](docs/COVERAGE_PLAN.md) and [rules wiring pipeline](docs/RULES_WIRING_PIPELINE.md) (2026-12-08): compile → bind → probe → promote with no per-item approval; campaign to green by census, then level ≤ 8.
- [Composition quick reference](docs/COMPOSITION_QUICK_REF.md) (primary entry point; [deep specification only](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md)): one execution pipeline built from reusable primitives; [mechanical concept inventory](docs/CORE_MECHANICAL_CONCEPTS.md) is the capability ledger.
- [Foundry data map](docs/FOUNDRY_DATA_MAP.md): where each kind of Foundry mechanic lives.
- [Campaign-first RAW completion](docs/CAMPAIGN_FIRST_RAW_COMPLETION.md): what the first six sessions need (enemies, hazards, class progression, spells, persistence).
- [Session enemy completion](docs/SESSION_ENEMY_COMPLETION.md) and [creature footprints](docs/CREATURE_FOOTPRINTS.md): encounter-specific work.
- [Campaign packs and modules](docs/campaign-packs-and-modules.md): modular stories and independent saves.

## Background and reference
- [Rules overhaul](docs/RULES_ENGINE_OVERHAUL.md) and [core contract](docs/RULES_CORE_CONTRACT.md): runtime contracts.
- [Automatic content engineering](docs/AUTOMATIC_CONTENT_ENGINEERING_ROADMAP.md) and [Foundry compatibility execution plan](docs/FOUNDRY_COMPATIBILITY_EXECUTION_PLAN.md): earlier fleet plans (the seven-worker fleet merged on 2026-12-05). Their contracts still describe the code; their task queues are historical.

## Deferred
- [Battle map sprite sheets](docs/BATTLE_MAP_SPRITE_SHEETS.md): 5-sheet 4×4 atlas for traps, hazards, modular walls/cover/lights, props and emissive spell VFX.

Favor complete, testable vertical slices over whole-catalog claims. Progress figures in linked documents are evidence at their recorded revision, not a live dashboard. Extend the relevant document above instead of starting a competing roadmap.
