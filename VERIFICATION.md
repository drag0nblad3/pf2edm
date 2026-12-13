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
Historical integration pilots duplicated many regression fixtures. When consolidating equivalent checks, keep the union of applicable triggers and distinct behavioral assertions, environment and required evidence. Do not expand the routine PR scope merely for convenience; separate diagnostic reports and full sweeps from correctness gates. Preserve full coverage on appropriate relevant changes and manual/scheduled verification. Run the candidate on its exact PR revision and compare results before retiring a legacy workflow, and record any required-check migration and rollback path. Keep required checks and release/deployment workflows until branch protection and equivalent checks are verified. Never retire a workflow based on its name or an unrelated passing suite.

Consolidation status (2026-12-12): `.github/workflows/ci.yml` holds the former single-job regression workflows as step groups. The `changes` job applies each group's original path filter and draft gate as a `run_<name>` output; each group starts with a worktree reset to isolate generated files; groups are spread over a few `regressions-N` jobs to limit runner queueing. The 2026-12-13 cleanup (#845) retains `node_modules` across group resets, installs once per runner, and routes ten shared checks through one shared regression job using the union of their former triggers. Reuse existing groups and shared checks instead of adding a new workflow. `main` requires only the `ci-passed` check (`.github/workflows/ci-passed.yml`), which waits for every other check on the head commit, so check names can change without touching branch protection. Rollback: restore a deleted workflow file from git history.

Draft PRs (2026-12-12): every draft gets only the `draft-quick` typecheck plus an advisory source-size report and content fidelity; the heavy suites are skipped until the PR is marked ready for review (`ready_for_review` reruns everything). Commit and push drafts freely; mark ready once the slice works. The seven `foundry-compat/*` worker drafts still get their focused runner.

Generated reports never push to `main` (it is protected): the player automation report publishes to the `automation-reports` branch and playability snapshots to `playability-snapshots`. The nightly/manual report loads the last published `player-verification-state.json` from `automation-reports`; the copy in `docs/` on main is only the seed used before that branch exists. Routine relevant PRs retain the reporting correctness fixtures, not full report generation, determinism runs, publication or queue processing.

Cancel superseded runs only within the same workflow and PR, never on main, release or scheduled evidence. Keep deployment concurrency and frozen lockfile installs. Extend an existing suite for new regressions instead of creating a separate workflow.

## CI growth control (user-directed 2026-12-13)

This is an acceptance policy, not a suggestion to add another workflow or run another audit on every PR. See [CI execution policy](docs/CI_EXECUTION_POLICY.md) for the implemented routing.

**Target:** ordinary ready PRs should complete required verification in roughly 2–5 minutes excluding runner queue delays. Track the slowest dependency chain and total runner minutes separately. This is a performance target, not permission to skip, cancel, weaken or falsely pass a required correctness check.

| Verification tier | Appropriate scope |
| --- | --- |
| Routine PR | Existing build/type/source integrity gates, core behavioral smoke, and focused regressions for affected mechanics; each equivalent check has one owner. |
| Relevant changes | Domain integration, source regeneration/fidelity and broader compiler/primitive checks when the affected source, contract or dependency warrants them. |
| Nightly/manual | Exhaustive archive/gameplay sweeps, coverage/census reports, report determinism, historical matrices and diagnostic publication, unless they prove a distinct necessary invariant on a relevant PR. |

- **Reuse before adding.** Search current workflow commands, test suites and fixtures. Extend the smallest existing behavioral test or parameterized case. A new test must catch a distinct real failure or boundary not already covered; one mechanic does not justify a dedicated workflow or a full class/item/spell matrix.
- **One command, one owner.** Execute identical tests, typechecks, generators and source-size checks once per revision and relevant environment. Combine original path triggers when moving a shared check. Keep separate executions only for genuinely different fixtures, inputs, environments or required artifacts; document why. Do not silently drop a formerly covered path.
- **Keep trigger scope narrow.** Do not add `src/**`, `src/lib/rules/**`, `tests/**` or similar broad patterns to a costly suite merely for convenience. Identify actual direct/transitive dependencies and conservatively run a check when scope is uncertain. Broad routine smoke gates are legitimate; broad full-archive gates require explicit justification.
- **Keep runtime and archive work separate.** The primitive workflow split in #846 is the intended model: retain targeted runtime tests on existing triggers; perform full materialization, exhaustive gameplay sweeps and dependent semantic reconciliation on archive/compiler/generated data/review/dependency changes and nightly/manual runs. Do not make an ordinary action resolver, combat state or feat implementation rebuild the entire archive solely for reporting. Preserve pinned inputs and relevant integrity checks. Until #846 merges, the existing full workflow remains authoritative.
- **Install once per job.** Retain locked dependencies across clean-checkout regression groups; preserve required source/fixture isolation. Reinstall only when lockfile, environment or isolation requirements actually differ. Reuse generated evidence for consumers at the exact tested revision.
- **Separate diagnostics from acceptance.** Reports, coverage counts and optional artifact publication must not become unconditional merge prerequisites. Preserve real no-loss, source-integrity, behavior, build and persistence assertions. Do not move an artifact required by a correctness consumer without migrating the producer/consumer contract. Keep full report schedules nightly by default; justify any increase. Never add polling jobs solely to wait on another job when a native dependency is available.
- **Do not freeze content.** Avoid fixed historical counts, one-off entry confirmations and permutations of already-proven primitives. Retire completed migration checks only after confirming their unique safeguards are preserved. Do not weaken CI because a real test exposed a regression.
- **Merge discipline.** Group overlapping implementation work. Reconcile and verify conflicting PRs sequentially; merge independent ready PRs separately. Do not update every waiting branch just because main advanced if doing so would restart work unnecessarily.

### Required PR review for CI growth

Any PR that adds automatic commands, expands a costly path filter, creates another workflow/job, increases report frequency or moves work into the merge gate must explain:

1. The distinct correctness invariant or concrete failure it catches and why existing tests cannot cover it.
2. The existing owner/duplicate search, trigger scope, and why a focused test or nightly/manual run is insufficient.
3. Expected and, where available, measured added wall time and runner minutes, plus any redundant work removed.
4. Any impact on required checks, artifacts, draft routing and manual/scheduled coverage; how the change was verified and how it can be rolled back.

Reviewers should reject unjustified growth and request consolidation before adding another gate. Use existing policy/routing regression tests when changing CI behavior rather than creating a second policy-check workflow. Measure on representative exact-head PR runs and report comparison limits. Do not add a new CI job simply to enforce this checklist.

## Source-size policy (user-directed, 2026-12-13)

The existing `node scripts/audit-source-size.mjs --check` command reports maintenance advisories and exits successfully for size findings at every tier. It remains in its existing CI owner; do not add another workflow or duplicate execution. Actual execution/I/O failures still fail normally. `--json` includes category thresholds, file tiers, historical growth and an `advisories` array; legacy `budget` and empty `violations` fields are retained for compatibility.

| Handwritten file category (decimal KB) | Preferred below | Advisory from | Maintenance review from | Strong warning from |
| --- | ---: | ---: | ---: | ---: |
| Runtime source and CSS | 24 | 48 | 64 | 96 |
| Content modules (`src/data/`) | 48 | 96 | 128 | 192 |
| Tests | 48 | 96 | 128 | 192 |
| Scripts | 36 | 72 | 96 | 144 |

The space between preferred and advisory is acceptable. For runtime files, roughly 500 lines is preferred, 1,000 acceptable, 2,000 a review signal and 3,000 a high-priority maintenance candidate; bytes are the automated measurement, lines are contextual guidance. Files in `src/data/` are classified by path for reporting, not an excuse to put executable mechanics there. JSON and other extensions outside the existing scan remain outside this advisory check; generated data remains subject to its own integrity checks.

Existing baseline entries are historical references, not caps or new allowances to edit. Additional growth is highlighted only beyond the greater of the category advisory threshold or historical size plus 25% (minimum 12 KB). Absolute size tiers remain visible even for grandfathered files. Do not update baseline entries or split files simply to remove a warning. New files follow the same category targets, not a requirement to divide otherwise cohesive modules.

Review large or frequently edited modules in planned maintenance, considering conflicts, coupling, complexity and semantic ownership. A size finding alone does not justify blocking or refactoring a functional PR. Keep all existing correctness and integrity gates, and use the module conventions in [ARCHITECTURE.md](ARCHITECTURE.md#extensible-module-conventions-user-directed-2026-12-13). This policy adds no routine CI work.

## Foundry compatibility CI tiers
Branches under `foundry-compat/` get focused draft feedback (advisory source-size report, locked dependencies, typecheck, native core and owner regressions in the compiler runtime baseline workflow); the broad pilot, evidence, build and reporting jobs listed in `tests/foundry-ci-policy.test.mjs` defer on those drafts. Marking a PR ready for review triggers all applicable suites, including archive checks when the affected scope requires them. A focused-only or skipped result never satisfies acceptance: review the exact ready-state results before merging. Preserve check identities and required-check rules. Rollback: revert the CI-tier commit if routing or full review execution fails.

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
The shared regression job in `.github/workflows/ci.yml` owns consolidated identical checks, including `bun tests/rules-atomic-strike.test.ts`, with the union of former applicable triggers on ordinary pull requests and main pushes. Its paths cover the combined compiler, integration, foundation, action, ancestry, footprint and encounter ownership triggers. Extend that list when adding an affected path. Keep standalone and manual fallbacks. The seven focused draft branches retain their worker routing and the encounter ownership pilot's draft coverage. Check the shared result alongside the domain checks before merging. Reverting the atomic strike consolidation restores the previous callers.

Campaign pack isolation owns the shared bestiary, dying, exploration, monster and census unit checks on ordinary PRs and main. Automatic integration evidence owns the action pilot's shared effects and ownership checks. To reproduce all four progression reports, run `bun tests/integration-progression-reports.ts --out-dir "$RUNNER_TEMP"` with an empty output directory. Individual tests still take a single output filename. For the optional exhaustive checkpoint matrix, run `bun tests/integration-worn-ownership-review.test.mjs --all-tiers`. Routine checks exercise every source, with all four tiers on one unconditional save modifier.
