# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: 45132229c7d45d0a730a43b2df5f68c659283cce

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 16 | 0 |
| changed | 45 | 0 |
| never | 3495 | 916 |
| scoped-pass-needs-case | 48 | 0 |
| stale | 7 | 82 |

Pending direct changes: 45

## Current failures and source-review blockers

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A reviewed-case pass requires a unique dedicated test, reviewed source fingerprint and explicit coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Direct item edits get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
