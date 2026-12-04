# Verification and efficient CI

## Baseline
Run in a real checkout with Bun and Node 22 (the app workflow uses these):
```sh
bun install --frozen-lockfile
node scripts/check-no-live-ai.mjs
bun run lint
bun run compendium:check
bun run compendium:test
bun run campaign:test
bun run build
```

Use focused tests from `tests/` for the changed mechanics first. The existing PWA workflow also validates assets and offline browser behavior, and domain workflows cover additional rules, compiler and independent evidence. The commands above are a local baseline, not a substitute for all affected CI. Preserve exact source revision, positive/negative cases, actual runtime paths, and checkpoint evidence. See [rules verification](docs/RULES_ENGINE_VERIFICATION.md) and [automatic verification](docs/AUTOMATIC_INTEGRATION_VERIFICATION.md).

If local checkout or test tools are unavailable, use GitHub Actions; label results as remote and report pending checks honestly. Prefer a single compact list of workflow names/status/conclusion for the exact head SHA and event, then retrieve only failed job steps and a targeted log excerpt. Never equate missing, skipped or cancelled checks with a pass.

## CI consolidation policy
At the 2026-12-04 inventory there were 54 workflow YAML files, including numerous historical integration pilots. The seven reviewed eidolon workflows repeat the same fixtures on main; they are a first candidate for consolidation. Retain the union of test commands, trigger branches, PR path filters, manual dispatch, environment, artifacts and independent evidence requirements. A consolidated workflow may run a superset of previous tests. Keep required checks and release/deployment workflows intact until branch protection/rulesets and equivalent checks have been verified. Do not retire a workflow based only on its name or a passing unrelated suite.

Prefer cancelling superseded PR runs only for the same workflow and PR, not main, release or scheduled evidence. Avoid changing deployment concurrency. Keep frozen lockfile installs. New regressions should extend a relevant existing suite rather than automatically create a separate workflow.

Check a candidate against the original inventory, run the candidate on its exact PR revision and compare results before retiring legacy workflows. Record any required-check migration and rollback path. No check result is implied by this document.
