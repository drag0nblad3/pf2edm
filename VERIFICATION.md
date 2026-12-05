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

## Foundry compatibility CI tiers

The seven explicitly named `foundry-compat/` worker branches use focused draft feedback: source-size guard, locked dependencies, typecheck, native core and owner-specific regression fixtures in the existing Compiler runtime baseline regression workflow. Source fidelity and standalone source-size workflows remain active when their paths match. A draft check does not satisfy full acceptance. Director and unrelated branches retain their existing full path-triggered tests. No tests or check names are retired by this change.

The broad legacy pilot, integrated evidence, build and reporting jobs listed in `tests/foundry-ci-policy.test.mjs` defer runner allocation only on those seven draft worker branches. Mark a coherent merge candidate ready for review to trigger the existing full suites on that revision (including full archive checks). Returning it to draft requests focused feedback again. Do not merge based on a skipped check or a focused-only pass; review exact ready-state and integrated results, resolve failures, then merge dependency-ready slices. Keep commits small but push fewer draft checkpoints when practical.

Superseded pull-request runs in the affected workflows cancel only within that workflow and PR; main, release, scheduled assessment and manual runs are not canceled. The existing scheduled assessment cadence, frozen dependencies and deployment conditions are unchanged. Older queued runs created before this policy may require manual cancellation after confirming they are superseded. Branch protection access is unavailable to the director connector, so preserve check identities and do not change required-check rules. Rollback: revert the CI-tier commit if the routing test or full review execution fails; do not weaken verification.
