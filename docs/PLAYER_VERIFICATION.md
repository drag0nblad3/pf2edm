# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: d67c491db70b02483c046762be66a732d9b7f714

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 24 | 8 |
| dedicated-scoped-pass-needs-case | 2 | 0 |
| failed | 11 | 0 |
| never | 84 | 684 |
| scoped-pass-needs-case | 19 | 0 |
| stale | 3299 | 306 |

Pending direct changes: 0

## Current failures and source-review blockers
- feat:blood like water: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:chemical trail: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:elucidating vision: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:esteemed visitor: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:feather step: Error: Unsafe test path tests/rules-ground-movement-consequences.cases.ts
- feat:jotun's eyes: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:nocturnal tripkee: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:orc ferocity: Error: Unsafe test path tests/rules-atomic-strike.monster-and-press-actions.cases.ts
- feat:practiced paddler: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:woodcraft: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- spell:gravity weapon: Error: Unsafe test path tests/rules-atomic-strike.ranger-and-sustain.cases.ts

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
