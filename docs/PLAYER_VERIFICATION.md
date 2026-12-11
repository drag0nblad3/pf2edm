# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: b16117bba5fd888e8b7dcccad13601a715e9db58

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 7 | 0 |
| changed | 7 | 0 |
| dedicated-scoped-pass-needs-case | 2 | 0 |
| failed | 4 | 0 |
| never | 84 | 788 |
| scoped-pass-needs-case | 51 | 0 |
| stale | 3393 | 210 |

Pending direct changes: 7

## Current failures and source-review blockers
- feat:barbarian dedication: Error: Regression suite failed: tests/archetype-dedications.test.ts Error: Command failed: bun tests/archetype-dedications.test.ts
- feat:lunge: Error: Unsafe test path tests/rules-atomic-strike.fighter-strikes.cases.ts
- feat:medic dedication: Error: Regression suite failed: tests/archetype-dedications.test.ts Error: Command failed: bun tests/archetype-dedications.test.ts
- spell:scramble body: Error: Linked persistent outcome requires native primitive composition

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
