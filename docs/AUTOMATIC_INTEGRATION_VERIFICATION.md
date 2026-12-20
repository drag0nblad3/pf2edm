# Automatic integration verification

Read-only diagnostic layer; native engine and existing audited mechanics remain authoritative.

```sh
node --test tests/integration-verification.test.mjs
node scripts/foundry-content-automation.mjs --out /tmp/automation.json
node scripts/integration-verification.mjs --automation-report /tmp/automation.json --out /tmp/integration-verification.json
bun tests/integration-verification-journey.test.ts
```

| Cumulative stage | Evidence |
| --- | --- |
| Imported | Hash-checked pinned archive identity. |
| Compiled | Complete structured definition or explicit reviewed evidence, not a candidate. |
| Runtime bound | Exact production registration, ownership, context and provenance. |
| Executable | Applicable production transaction/path receipt. |
| Mechanically verified | Pinned RAW review plus positive/negative behavioral assertions and passing run. |

Cap root claims by all required embedded/exact grant dependencies and active rules. Disabled occurrences count separately and cannot execute; no-rule roots are not automatically verified. Archive roots are not live catalog counts.

External `--evidence` JSON is revision- and clean-commit-bound (schemaVersion 1); supply exact entry/rule IDs, references per cumulative stage, RAW review, positive/negative tests, mandatory dependencies and canonical owner/mechanic/scope contributions. Reject stale/duplicate IDs and skipped prerequisites; evidence references are not independently authenticated attestations. Never credit synthetic fixtures as RAW proof.

Reconcile archive occurrences and exact dependency edges (cycle-safe), not ambiguous names or guessed prose dependencies. Rank distinct low-level roots with a single observed technical gap first; keep evidence-only gaps separate. Outputs create-only. See [CI policy](CI_EXECUTION_POLICY.md) and [historical batches and evidence schema example](archive/AUTOMATIC_INTEGRATION_VERIFICATION.md#evidence-adapter-for-agents-abc).
