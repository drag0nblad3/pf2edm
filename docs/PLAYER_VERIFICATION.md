# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: 1dd3db21bc774f267eeaa36e91177fa76047d750

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 10 | 0 |
| changed | 54 | 0 |
| failed | 19 | 0 |
| never | 84 | 692 |
| scoped-pass-needs-case | 35 | 0 |
| stale | 3251 | 306 |

Pending direct changes: 54

## Current failures and source-review blockers
- feat:ambush awareness: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:animal elocutionist: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:animal speaker: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:aquatic conversationalist: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:blood like water: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:break things!: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:elucidating vision: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:empathy incarnate: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:everflowing revelry: Error: Unsafe test path tests/ancestry-faun-drink.cases.ts
- feat:fearsense: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:fire savvy: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:friend of fear: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:friend to all: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:jotun's eyes: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:lunge: Error: Regression suite failed: tests/rules-atomic-strike.test.ts SystemError: spawnSync bun ETIMEDOUT
- feat:mighty dragonet: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:morph-risen: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:nocturnal tripkee: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:vandal: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
