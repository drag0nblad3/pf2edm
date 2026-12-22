# Verification and efficient CI

## Operational commands

Run in a real checkout with Bun and Node 22; start with affected tests.

```sh
bun install --frozen-lockfile
node scripts/check-no-live-ai.mjs
bun run lint
bun run census
bun run compendium:check
bun run compendium:test
bun run campaign:test
bun run build
node scripts/audit-source-size.mjs --check
```

See [CI execution policy](docs/CI_EXECUTION_POLICY.md) for routing, Stage 1 regression budget, draft tiers and consolidation safeguards; [rules verification](docs/RULES_ENGINE_VERIFICATION.md) and [automatic verification](docs/AUTOMATIC_INTEGRATION_VERIFICATION.md) for evidence contracts. Some suites need CI-only pinned reference checkouts; compare failures against main. The integration source-evidence test requires a clean tree. Preserve pinned revisions, actual runtime paths, positive and negative cases and checkpoint evidence.

When local tools are unavailable, use Actions and label results remote. Query the exact head SHA and event, then only failed steps and targeted logs. Missing, skipped or cancelled is not passing. Draft quick checks are not ready-state acceptance. PWA packaging/deployment is manual-only; relevant domain checks still apply.

## Three-tier verification pyramid

Target for migration. Keep existing checks until replacements prove equivalent coverage. Do not add per-feat, per-item or per-creature test files.

1. Maintain about 30 engine contract suites for reusable primitives, stacking, ownership, degrees, event clocks, afflictions and atomic preflight, debit and rollback. Preserve unique regressions when consolidating.
2. Validate every compiled shard against JSON Schema, pinned facts and references to primitives, traits, conditions, grants and effect UUIDs. Reject unknown syntax or missing references.
3. Run deterministic headless encounters over all eligible compiled content. Exercise legal actions, triggers and saves, assert finite results, exact payments and expected state changes. Record failing seed and source ID. Skip whole DNI and excluded clauses. Only complete passing entries qualify as automated.

Until tiers 2–3 land, retain existing runtime evidence and report missing coverage explicitly. Require campaign parity before retirement.

### TypeScript scalability

`bun run lint` runs `tsc -b`. Core owns reusable logic and its shared campaign dependencies. Campaigns owns story packs, factories and persistence entry points. Compiler and UI each reference both. The root checks tests against all four. Keep imports acyclic between projects. When moving a file, update both include and exclude patterns. TS6307 signals a file outside its owning project. Keep the file checked.

Only declarations and incremental build metadata go to ignored `.typecheck/`. For a cold run use `bun run lint --clean`, then time `bun run lint` twice on the same host. Use the build command for all checks, since checking the root alone can miss upstream errors.

For large offline JSON, keep the runtime import unchanged and use a sibling `name.d.json.ts` with `allowArbitraryExtensions`. Exclude the raw file from project globs. Confirm resolution with `bun run tsc -p tsconfig.core.json --listFilesOnly`. Declarations describe consumer types. Validate actual data with `bun run compendium:check`, `node scripts/build-owned-rule-inventory.mjs --check` and `node scripts/primitive-spell-programs.mjs --check`. Run affected contracts and `bun run build` after changing these boundaries.

## Verification tiers

Target ordinary ready PR verification in 2–5 minutes excluding queue delays; track dependency-chain wall time and runner minutes separately, never weaken required checks to meet the target.

| Verification tier | Appropriate scope |
| --- | --- |
| Routine PR | Existing build/type/source integrity gates, core behavioral smoke, and focused regressions for affected mechanics; each equivalent check has one owner. |
| Relevant changes | Domain integration, source regeneration/fidelity and broader compiler/primitive checks when the affected source, contract or dependency warrants them. |
| Nightly/manual | Exhaustive archive/gameplay sweeps, coverage/census reports, report determinism, historical matrices and diagnostic publication, unless they prove a distinct necessary invariant on a relevant PR. |

## PR CI-growth checklist

Reuse existing suites and fixtures; one command/owner per revision and environment. Keep trigger scope narrow, runtime checks separate from full-archive materialization, locked dependencies installed once per runner, and diagnostics separate from correctness gates. Preserve union of applicable triggers, distinct assertions, isolation, pinned inputs, artifact dependencies, required checks, and standalone/manual/scheduled fallbacks. Cancel superseded runs only within the same workflow and PR. Avoid freezing historical content choices/counts and redundant permutations; never weaken a real regression. No new policy job.

Any PR adding automatic commands, costly triggers, jobs/workflows, report frequency or merge-gate work must explain:

1. Distinct correctness invariant/failure and why existing tests cannot cover it.
2. Duplicate/owner search, trigger scope and why focused or nightly/manual work is insufficient.
3. Expected/measured wall time and runner minutes, and redundant work removed.
4. Required checks, artifacts, draft and scheduled coverage; exact-head verification and rollback.

## Source-size policy

The existing audit is advisory; `--check` exits successfully for size findings at all tiers, but fails on actual I/O/execution errors. No new workflow or duplicate execution. `--json` retains legacy `budget` and empty `violations`, with category thresholds, per-file tiers, historical growth and advisories.

| Handwritten file category (decimal KB) | Preferred below | Advisory from | Maintenance review from | Strong warning from |
| --- | ---: | ---: | ---: | ---: |
| Runtime source and CSS | 24 | 48 | 64 | 96 |
| Content modules (`src/data/`) | 48 | 96 | 128 | 192 |
| Tests | 48 | 96 | 128 | 192 |
| Scripts | 36 | 72 | 96 | 144 |
| Root Markdown | 8 | 16 | 24 | 32 |
| Active `docs/*.md` | 12 | 24 | 36 | 48 |

Between preferred and advisory is acceptable. Archive docs, generated primitive inventory and JSON are excluded. Runtime line guidance: 500 preferred, 1,000 acceptable, 2,000 review, 3,000 high-priority maintenance; bytes are measured. Baselines are historical references, not allowances: growth advisory beyond the greater of category advisory or historical bytes plus 25% (minimum 12 KB). Absolute tiers remain visible. Do not edit baseline or split cohesive files to hide warnings. Size alone never blocks functional PRs; refactor hotspots in planned maintenance. See [module conventions](ARCHITECTURE.md#extensible-module-conventions-user-directed-2026-12-13).
