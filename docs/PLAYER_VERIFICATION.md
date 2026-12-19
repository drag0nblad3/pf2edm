# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: 103444720c168ab65bd2d0f377e4950e93588b4a

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 11 | 0 |
| changed | 14 | 0 |
| dedicated-scoped-pass-needs-case | 2 | 0 |
| failed | 16 | 0 |
| never | 84 | 692 |
| scoped-pass-needs-case | 35 | 0 |
| stale | 3393 | 306 |

Pending direct changes: 14

## Current failures and source-review blockers
- feat:ageless spirit: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:ambush awareness: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:animal elocutionist: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:animal speaker: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:aquatic conversationalist: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:blood like water: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:empathy incarnate: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:friend to all: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:lunge: Error: Unsafe test path tests/rules-atomic-strike.fighter-strikes.cases.ts
- feat:nocturnal charm: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:orc ferocity: Error: Unsafe test path tests/rules-atomic-strike.monster-and-press-actions.cases.ts
- feat:refined motion in darkness: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:scar-thick skin: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:speak with bats: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:undead empathy: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:voice of the night: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
