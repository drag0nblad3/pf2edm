# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: 2f63e85f4a7320454673dc87f3b1d80cbe05621a

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 10 | 0 |
| failed | 3 | 0 |
| never | 3495 | 916 |
| reviewed-case-pass | 2 | 0 |
| stale | 101 | 82 |

Pending direct changes: 0

## Current failures and source-review blockers
- feat:lunge: Error: Unsafe test path tests/rules-atomic-strike.fighter-strikes.cases.ts
- feat:orc ferocity: Error: Unsafe test path tests/rules-atomic-strike.monster-and-press-actions.cases.ts
- spell:gravity weapon: Error: Unsafe test path tests/rules-atomic-strike.ranger-and-sustain.cases.ts

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A reviewed-case pass requires a unique dedicated test, reviewed source fingerprint and explicit coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Direct item edits get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
