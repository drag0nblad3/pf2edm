# Enemy data audit

This developer-only audit distinguishes missing or inconsistent data from known manual adjudication and unverified combat automation. It never downloads or rewrites the committed compendium.

Run a snapshot inventory locally:

```sh
node scripts/audit-enemy-data.mjs --output enemy-audit.json
node --test tests/enemy-data-audit.test.mjs
```

For an independent source comparison, explicitly prepare a local Foundry PF2e checkout at the revision exported by scripts/build-pf2e-bestiary.mjs. Verify its commit with git rev-parse HEAD before running:

```sh
node scripts/audit-enemy-data.mjs --source /path/to/pf2e/packs/pf2e --output enemy-parity.json --strict
```

The source checkout is supplied by the maintainer; this tool does not verify its Git revision. Use --snapshot to compare an alternative snapshot. Without --source, the tool reports snapshot-only findings, not proof of upstream parity.

Severity: invalid = malformed, missing = absent required data/record, mismatch = divergent source projection, manual = missing automated strike or no automated strike, review = mechanic requiring runtime verification. Strict mode fails for invalid/missing/mismatch only. Review/manual findings are intentionally not asserted to be engine bugs without further inspection. The output file contains per-creature findings; keep reports local until reviewed.

Current baseline: main predates the open raw-fidelity and cognition migrations. Missing source records and ability modifiers are expected until those migrations land. Re-run afterward; do not regenerate the snapshot as part of a normal build.

Follow-up priorities: fixed maximum range vs increments; strike component damage categories and critical behavior; broad/conditional defenses; full creature footprint/reach; movement modes and senses; spellcasting entry resources; embedded special action prerequisites; weak/elite adjustments; authored encounter statblock comparisons. These require runtime tests in addition to this data audit.
