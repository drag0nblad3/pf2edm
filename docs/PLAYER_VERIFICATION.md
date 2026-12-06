# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: d9d70e4579b30ddc25fdbc1d2ffdd00a07f2473f

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 64 | 0 |
| changed | 3334 | 0 |
| never | 85 | 916 |
| stale | 128 | 82 |

Pending direct changes: 3334

## Current failures and source-review blockers

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A reviewed-case pass requires a unique dedicated test, reviewed source fingerprint and explicit coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Direct item edits get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
