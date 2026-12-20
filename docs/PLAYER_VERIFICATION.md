# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: aab5c6b85408ed6d661c9942a11951d0768d6e37

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 29 | 0 |
| changed | 27 | 0 |
| dedicated-scoped-pass-needs-case | 2 | 0 |
| failed | 12 | 0 |
| never | 84 | 692 |
| scoped-pass-needs-case | 21 | 0 |
| stale | 3274 | 306 |

Pending direct changes: 27

## Current failures and source-review blockers
- feat:ageless spirit: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:chemical trail: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:communal crafting: Error: Unsafe test path tests/campaign-crafting.cases.ts
- feat:esteemed visitor: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:feather step: Error: Unsafe test path tests/rules-ground-movement-consequences.cases.ts
- feat:improvised repair: Error: Unsafe test path tests/rules-atomic-strike.manipulate-sequence.cases.ts
- feat:recognize spell: Error: Unsafe test path tests/monster-rules.innate-save-spells.cases.ts
- feat:scamper underfoot: Error: Unsafe test path tests/rules-ground-movement-consequences.cases.ts
- feat:smoke through bamboo: Error: Unsafe test path tests/rules-ground-movement-consequences.cases.ts
- feat:terrain stalker: Error: Unsafe test path tests/rules-ground-movement-consequences.cases.ts
- feat:unwavering guide: Error: Unsafe test path tests/integration-early-class-progression.ranks-speed-and-initiative.cases.ts
- feat:woodcraft: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
