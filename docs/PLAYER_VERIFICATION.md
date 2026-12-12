# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: a3a967419a3cc6e2e73e9a9ce704dba0694df9bd

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 2 | 0 |
| dedicated-scoped-pass-needs-case | 2 | 0 |
| never | 84 | 756 |
| scoped-pass-needs-case | 6 | 0 |
| stale | 3454 | 242 |

Pending direct changes: 0

## Current failures and source-review blockers

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
