# Verification and efficient CI
## Operational commands
Real checkout, Bun and Node 22, affected tests first.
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
Routing, Stage 1 regression budget, draft tiers, consolidation safeguards: docs/CI_EXECUTION_POLICY.md. Evidence contracts: docs/RULES_ENGINE_VERIFICATION.md, docs/AUTOMATIC_INTEGRATION_VERIFICATION.md. Some suites need CI-only pinned reference checkouts: compare failures against main. Integration source-evidence test needs a clean tree. Preserve pinned revisions, actual runtime paths, positive and negative cases, checkpoint evidence.

Without local tools use Actions and label results remote: query exact head SHA and event, then only failed steps and targeted logs. Missing, skipped or cancelled is not passing. Draft quick checks are not ready-state acceptance. PWA packaging/deployment is manual-only; relevant domain checks still apply.

## Three-tier verification pyramid
Migration target. Keep existing checks until replacements prove equivalent coverage. No per-feat, per-item or per-creature test files.
1. About 30 engine contract suites: reusable primitives, stacking, ownership, degrees, event clocks, afflictions, atomic preflight/debit/rollback. Preserve unique regressions when consolidating.
2. Validate every compiled shard against JSON Schema, pinned facts, and references to primitives, traits, conditions, grants, effect UUIDs. Reject unknown syntax or missing references.
3. Deterministic headless encounters over all eligible compiled content: exercise legal actions, triggers, saves; assert finite results, exact payments, expected state changes; record failing seed and source ID. Skip whole DNI and excluded clauses. Only complete passing entries count as automated.

Until tiers 2–3 land, keep existing runtime evidence and report missing coverage explicitly. Campaign parity required before retirement.

### TypeScript scalability
`bun run lint` = `tsc -b`. Core owns reusable logic and its shared campaign dependencies. Campaigns owns story packs, factories, persistence entry points. Compiler and UI each reference both. Root checks tests against all four. Keep imports acyclic between projects. Moving a file: update both include and exclude patterns. TS6307 = file outside its owning project; keep the file checked.

Only declarations and incremental metadata go to ignored `.typecheck/`. Cold: `bun run lint --clean`, then time `bun run lint` twice on the same host. Use the build command for all checks; checking the root alone can miss upstream errors.

Large offline JSON: keep the runtime import, add sibling `name.d.json.ts` with `allowArbitraryExtensions`, exclude the raw file from project globs, confirm with `bun run tsc -p tsconfig.core.json --listFilesOnly`. Declarations describe consumer types; validate actual data with `bun run compendium:check`, `node scripts/build-owned-rule-inventory.mjs --check`, `node scripts/primitive-spell-programs.mjs --check`. After changing these boundaries run affected contracts and `bun run build`.

## Verification tiers
Target for ordinary ready PRs: 2–5 minutes excluding queue. Track dependency-chain wall time and runner minutes separately; never weaken required checks to meet it.
- Routine PR: existing build/type/source integrity gates, core behavioral smoke, focused regressions for affected mechanics; one owner per equivalent check.
- Relevant changes: domain integration, source regeneration/fidelity, broader compiler/primitive checks when the affected source, contract or dependency warrants.
- Nightly/manual: exhaustive archive/gameplay sweeps, coverage/census reports, report determinism, historical matrices, diagnostic publication, unless they prove a distinct necessary invariant on a relevant PR.

## PR CI-growth checklist
Reuse suites and fixtures; one command/owner per revision and environment. Narrow triggers; runtime checks separate from full-archive materialization; locked dependencies installed once per runner; diagnostics separate from correctness gates. Preserve union of applicable triggers, distinct assertions, isolation, pinned inputs, artifact dependencies, required checks, standalone/manual/scheduled fallbacks. Cancel superseded runs only within the same workflow and PR. Do not freeze historical content choices/counts or add redundant permutations; never weaken a real regression. No new policy job.

A PR adding automatic commands, costly triggers, jobs/workflows, report frequency or merge-gate work must explain:
1. Distinct invariant/failure, and why existing tests cannot cover it.
2. Duplicate/owner search, trigger scope, why focused or nightly/manual work is insufficient.
3. Expected/measured wall time and runner minutes; redundant work removed.
4. Required checks, artifacts, draft and scheduled coverage; exact-head verification and rollback.

## Source-size policy
Advisory: `--check` succeeds for size findings at all tiers, fails only on I/O/execution errors. No new workflow or duplicate execution. `--json` keeps legacy `budget` and empty `violations`, plus category thresholds, per-file tiers, historical growth, advisories.

Decimal KB: preferred below / advisory from / maintenance review from / strong warning from
- Runtime source and CSS: 24/48/64/96
- Content modules (`src/data/`): 48/96/128/192
- Tests: 48/96/128/192
- Scripts: 36/72/96/144
- Root Markdown: 8/16/24/32
- Active `docs/*.md`: 12/24/36/48

Between preferred and advisory is acceptable. Excluded: archive docs, generated primitive inventory, JSON. Runtime lines: 500 preferred, 1,000 acceptable, 2,000 review, 3,000 high-priority maintenance; bytes are measured. Baselines are historical references, not allowances: growth advisory beyond the greater of category advisory or historical bytes plus 25% (minimum 12 KB). Absolute tiers stay visible. Do not edit the baseline or split cohesive files to hide warnings. Size alone never blocks functional PRs; refactor hotspots in planned maintenance (ARCHITECTURE.md#extensible-module-conventions-user-directed-2026-12-13).
