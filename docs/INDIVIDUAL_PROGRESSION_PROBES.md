# Individual progression probe evidence

Agent D / M2. Both controlled source-backed progression producers retain the prior diagnostic summaries and now include probeSchemaVersion: 1 and a complete per-probe array of performed HP, rank, weapon, initial slot and native projection observations, explicit conditional skips, Fighter group boundary and restricted-resource representation observations. IDs use exact class root, level, and probe path, including both ordered weapon selections to avoid conflating repeated longsword tests. These are NOT legal-build certification. A Fighter group match is only an at-most-one boundary, not proof of the correct chosen group. Restricted observations always require review. Projection confirms transfer only.

Run the existing Bun producers to create reports, then:

```sh
node --test tests/compare-progression-evidence.test.mjs tests/progression-probe-ledger.test.mjs
node scripts/progression-probe-ledger.mjs class baseline-class.json
node scripts/progression-probe-ledger.mjs class baseline-class.json candidate-class.json delta.json
node scripts/progression-probe-ledger.mjs weapon-slot baseline-weapon.json candidate-weapon.json weapon-delta.json
```

Comparison requires identical archive revision, scope, individual IDs and oracle/source inventory; new matches are scoped findings, not automatic readiness promotion. A new review exits nonzero. Changed oracle or probe inventory requires independent re-baselining. Aggregate counts reconcile to individual ledger entries. Prior v1 diagnostic-only artifacts remain supported by the previous comparator but cannot establish full probe parity. No production changes. Agent D's behavior CI now executes both comparator suites and validates both artifacts. Main #134 was confirmed merged at session start; this commit remains on the independent D branch, no main merge attempted.
