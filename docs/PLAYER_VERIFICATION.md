# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: a44cfc4ed0c10745319ab12fa2a946137554d740

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 10 | 0 |
| failed | 3 | 0 |
| never | 84 | 788 |
| scoped-pass-needs-case | 4 | 0 |
| stale | 3447 | 210 |

Pending direct changes: 0

## Current failures and source-review blockers
- feat:lunge: Error: Unsafe test path tests/rules-atomic-strike.fighter-strikes.cases.ts
- spell:blood runs cold: Error: Linked persistent outcome requires native primitive composition
- spell:phantom pain: Error: Linked persistent outcome requires native primitive composition

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
