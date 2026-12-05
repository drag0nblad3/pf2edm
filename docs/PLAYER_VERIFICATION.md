# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: 9948db0310ea12395c5f4ee4a7b35c676f044a76

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 8 | 0 |
| changed | 10 | 0 |
| never | 3495 | 916 |
| reviewed-case-pass | 2 | 0 |
| scoped-pass-needs-case | 54 | 0 |
| stale | 42 | 82 |

Pending direct changes: 10

## Current failures and source-review blockers

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A reviewed-case pass requires a unique dedicated test, reviewed source fingerprint and explicit coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Direct item edits get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
