# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: 44d1f5578b386b65af1a212d5ac3f4d1e5b52864

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 22 | 0 |
| changed | 5 | 0 |
| dedicated-scoped-pass-needs-case | 2 | 0 |
| failed | 13 | 0 |
| never | 84 | 692 |
| scoped-pass-needs-case | 27 | 0 |
| stale | 3395 | 306 |

Pending direct changes: 5

## Current failures and source-review blockers
- feat:chemical trail: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:elucidating vision: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:esteemed visitor: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:handy with your paws: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:jotun's eyes: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:lunge: Error: Unsafe test path tests/rules-atomic-strike.fighter-strikes.cases.ts
- feat:nocturnal tripkee: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:orc ferocity: Error: Unsafe test path tests/rules-atomic-strike.monster-and-press-actions.cases.ts
- feat:scamper underfoot: Error: Unsafe test path tests/rules-ground-movement-consequences.cases.ts
- feat:smoke through bamboo: Error: Unsafe test path tests/rules-ground-movement-consequences.cases.ts
- feat:unwavering guide: Error: Unsafe test path tests/integration-early-class-progression.ranks-speed-and-initiative.cases.ts
- feat:woodcraft: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- spell:gravity weapon: Error: Unsafe test path tests/rules-atomic-strike.ranger-and-sustain.cases.ts

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
