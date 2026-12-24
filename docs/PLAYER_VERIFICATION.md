# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: 8f75cb30dd6d43277d97adb9909d5c955569259a

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 43 | 0 |
| changed | 62 | 0 |
| failed | 1 | 0 |
| never | 84 | 684 |
| scoped-pass-needs-case | 20 | 0 |
| stale | 3229 | 314 |

Pending direct changes: 62

## Current failures and source-review blockers
- feat:ambush awareness: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
