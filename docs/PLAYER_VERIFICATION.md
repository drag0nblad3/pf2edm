# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: b072899436c3a377c3e484399a69e131b79de5e6

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 65 | 0 |
| changed | 206 | 0 |
| dedicated-scoped-pass-needs-case | 2 | 0 |
| failed | 3 | 0 |
| never | 85 | 916 |
| scoped-pass-needs-case | 58 | 0 |
| stale | 3192 | 82 |

Pending direct changes: 206

## Current failures and source-review blockers
- feat:lunge: Error: Unsafe test path tests/rules-atomic-strike.fighter-strikes.cases.ts
- feat:orc ferocity: Error: Unsafe test path tests/rules-atomic-strike.monster-and-press-actions.cases.ts
- spell:gravity weapon: Error: Unsafe test path tests/rules-atomic-strike.ranger-and-sustain.cases.ts

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
