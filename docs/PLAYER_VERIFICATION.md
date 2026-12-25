# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: ac67b409979c2ad85a96a0212a239caee4cc8a4a

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 42 | 0 |
| changed | 50 | 0 |
| failed | 4 | 0 |
| never | 84 | 684 |
| scoped-pass-needs-case | 18 | 0 |
| stale | 3225 | 314 |

Pending direct changes: 50

## Current failures and source-review blockers
- feat:communal crafting: Error: Unsafe test path tests/campaign-crafting.cases.ts
- feat:recognize spell: Error: Unsafe test path tests/monster-rules.innate-save-spells.cases.ts
- feat:refined motion in darkness: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:scar-thick skin: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
