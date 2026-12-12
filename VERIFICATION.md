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

Run focused tests from `tests/` for the changed mechanics first. The manually dispatched PWA workflow also validates assets and offline behavior, and domain workflows cover rules, compiler and independent evidence, so this baseline does not replace affected CI. Preserve exact source revisions, positive and negative cases, actual runtime paths and checkpoint evidence. See [rules verification](docs/RULES_ENGINE_VERIFICATION.md) and [automatic verification](docs/AUTOMATIC_INTEGRATION_VERIFICATION.md).

Some suites need CI-only setup (pinned reference checkouts passed through environment variables) and fail in a plain local checkout; compare against main before treating such a failure as yours. `tests/integration-source-evidence.test.ts` fails whenever the working tree has uncommitted changes.

If local tools are unavailable, use GitHub Actions and label results as remote. Read one compact list of workflow name/status/conclusion for the exact head SHA and event, then fetch only failed steps and a targeted log excerpt. Missing, skipped or cancelled checks are never a pass.

## CI consolidation policy
The repository has about 60 workflow files, many of them historical integration pilots (for example the reviewed eidolon workflows repeat the same fixtures). When consolidating, keep the union of test commands, trigger branches, path filters, manual dispatch, environment, artifacts and evidence requirements; a consolidated workflow may run a superset. Run the candidate on its exact PR revision and compare results before retiring a legacy workflow, and record any required-check migration and rollback path. Keep required checks and release/deployment workflows until branch protection and equivalent checks are verified. Never retire a workflow based on its name or an unrelated passing suite.

Consolidation status (2026-12-12): `.github/workflows/ci.yml` holds the former single-job regression workflows as step groups. The `changes` job applies each group's original path filter and draft gate as a `run_<name>` output; each group starts with `git reset --hard && git clean -ffdx` so it sees a fresh checkout; groups are spread over a few `regressions-N` jobs to limit runner queueing (free accounts get 20 concurrent jobs). Add a new regression as a group there instead of a new workflow file. `main` requires only the `ci-passed` check (`.github/workflows/ci-passed.yml`), which waits for every other check on the head commit, so check names can change without touching branch protection. Rollback: restore a deleted workflow file from git history.

Draft PRs (2026-12-12): every draft gets only the `draft-quick` typecheck plus source-size and content fidelity; the heavy suites are skipped until the PR is marked ready for review (`ready_for_review` reruns everything). Commit and push drafts freely; mark ready once the slice works. The seven `foundry-compat/*` worker drafts still get their focused runner.

Generated reports never push to `main` (it is protected): the player automation report publishes to the `automation-reports` branch and playability snapshots to `playability-snapshots`. The audit loads the last published `player-verification-state.json` from `automation-reports`; the copy in `docs/` on main is only the seed used before that branch exists.

Cancel superseded runs only within the same workflow and PR, never on main, release or scheduled evidence. Keep deployment concurrency and frozen lockfile installs. Extend an existing suite for new regressions instead of creating a separate workflow.

## Foundry compatibility CI tiers
Branches under `foundry-compat/` get focused draft feedback (source-size guard, locked dependencies, typecheck, native core and owner regressions in the compiler runtime baseline workflow); the broad pilot, evidence, build and reporting jobs listed in `tests/foundry-ci-policy.test.mjs` defer on those drafts. Marking a PR ready for review triggers the full suites, including archive checks. A focused-only or skipped result never satisfies acceptance: review the exact ready-state results before merging. Preserve check identities and required-check rules. Rollback: revert the CI-tier commit if routing or full review execution fails.

## Stage 1 regression budget (user-directed 2026-12-11)
Stop treating historical content-entry audits, exact old candidate revisions, campaign design counts, and exhaustive permutations as permanent acceptance gates. Keep one ordinary production-path example per reusable mechanical contract, plus the smallest meaningful rejection/rollback/resource/ownership case. Add a separate content-specific regression only when it exercises distinct behavior. Prefer table-driven shared cases to repeated fixtures. Preserve genuine runtime regressions, source integrity, census no-loss checks, typecheck/build, offline and save safety. Report/check artifacts should be generated once per revision and reused by downstream gates; do not recompute the same evidence merely to give it a different filename. Historical pinned candidate workflows are recoverable from git, not active CI. Before retiring any current required check, verify branch protection and equivalent coverage; no check migration is assumed by this policy. Measure actual runner minutes and execution counts before and after subsequent consolidation.

Main-target PRs and pushes to `main` have an unconditional typecheck in Campaign pack isolation (except the documented seven focused drafts). A domain pilot that uses the identical draft gate should not also run `bun run lint` on those events; keep its standalone/non-main fallback and retain all domain assertions. Do not skip a build that feeds a browser or deployment test. PWA packaging, offline installability smoke, artifact publication and Pages deployment run only on explicit workflow dispatch. Routine verification retains source, lint, campaign and standalone checks in Campaign pack isolation; focused worker drafts still use the compiler baseline. Derived reports must stop when their evidence producer fails rather than create cascading missing-artifact failures.

Linked equipment delegates its six shared eidolon/worn-save tests to the eidolon workflow on PRs and main pushes, with the latter's path coverage expanded to include linked equipment changes; standalone/dispatch keeps the full linked test set. Action-baseline delegates its exact-source evidence assertions and build to integration evidence and the existing compiler/runtime build gate where applicable; PWA release packaging is manual-only; standalone branch events retain the original checks. These are execution deduplications, not removal of behavioral assertions.

### Avoid freezing content authoring
Use small synthetic cases for puzzle mechanics; session placement, puzzle answers, rewards, optional routes and tuning DCs are content decisions, not permanent runtime invariants. Check actual authored references where present rather than requiring optional content. Iconic migration uses the current roster and native builder parity, not fixed roster size, chosen spells, ability boosts, equipment or display labels. Source-only UI wiring inspections that freeze component names are historical references, not automatic gates; retain behavioral presentation tests. Full consecutive class advancement still covers every published class through the readiness target, but do not execute the same settlement twice when commit already invokes it. Retain source identity, ownership, rollback, actual rule behavior and persistence checks.

Saved iconic plans are not a separate all-content acceptance matrix. Do not forecast every preset through level 20 or audit every preset's historical elective gaps on routine CI. Run one representative saved-plan adapter smoke and reusable feat-selection checks under Character system regression (manual dispatch remains available). Keep the current native class readiness target and actual source-owned acquisition, save/reload, level cap and resource checks. Full historical audit can be recovered from git if explicitly needed.

### Task-value audit
Every automatic command must identify a unique runtime failure, integrity invariant or necessary artifact. Full native advancement through level eight remains available on direct progression/source changes and manual dispatch; unrelated character workflow triggers use a representative full chain for all special-case assertions plus the principal martial/casting/resource routes. A missing diff conservatively runs the full matrix; focused evidence is not whole-class census evidence. The ordinary campaign gate owns source facts, merchant stock, skill advancement, level transaction and compendium tests; duplicate character/integration executions are retained only when that gate does not apply. See `docs/CI_TASK_VALUE_AUDIT.md` for decisions and deferred consolidation.

### Shared CI execution
Atomic strike regression owns `bun tests/rules-atomic-strike.test.ts` on ordinary pull requests and main pushes. Its paths cover the combined compiler, integration, foundation, action, ancestry, footprint and encounter ownership triggers. Extend that list when adding an affected path. Keep standalone and manual fallbacks. The seven focused draft branches retain their worker routing and the encounter ownership pilot's draft coverage. Check the shared result alongside the domain checks before merging. Reverting the atomic strike consolidation restores the previous callers.

Campaign pack isolation owns the shared bestiary, dying, exploration, monster and census unit checks on ordinary PRs and main. Automatic integration evidence owns the action pilot's shared effects and ownership checks. To reproduce all four progression reports, run `bun tests/integration-progression-reports.ts --out-dir "$RUNNER_TEMP"` with an empty output directory. Individual tests still take a single output filename. For the optional exhaustive checkpoint matrix, run `bun tests/integration-worn-ownership-review.test.mjs --all-tiers`. Routine checks exercise every source, with all four tiers on one unconditional save modifier.
