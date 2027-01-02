# Rules wiring worker playbook

The hourly "PF2EDM rules wiring worker" scheduled task reads this file every run and follows it. **Add capability to the worker by improving this playbook and its tooling in the repository**, not by editing the scheduled task's prompt. Context: [rules wiring pipeline](RULES_WIRING_PIPELINE.md), [coverage plan](COVERAGE_PLAN.md), [AGENTS.md](../AGENTS.md), [token-efficient work](TOKEN_EFFICIENT_WORK.md).

## Active scope

Read the [tracker](ENGINE_CONSOLIDATION_TRACKER.md) first with AGENTS and WORK_IN_PROGRESS. Only claim work within the next unblocked slice. Skip conflicting recipes and stop if that slice is claimed. Update the tracker in each PR: keep at most 3 recent entries in `## Active Handoff Block` and move older ones to the [handoff log](archive/ENGINE_CONSOLIDATION_HANDOFF_LOG.md). The worklist ranks candidates within a slice only.

## 1. Setup (offline-safe)

1. Read `AGENTS.md`, `WORK_IN_PROGRESS.md`, and this playbook. Read other docs only when a recipe points to them (use `docs/COMPOSITION_QUICK_REF.md` instead of the full 54 KB composition doc for routine slices).
2. Use the query CLIs in [AGENTS.md](../AGENTS.md#query-tools-use-instead-of-reading-large-jsons) and [token-efficient work](TOKEN_EFFICIENT_WORK.md) instead of opening JSONs.
3. Base branch: current `main` HEAD.
4. Dependencies: try `bun install --frozen-lockfile`. If the network refuses it:
   - `bun run census` still works (`scripts/bundle.mjs` falls back to Bun's bundler).
   - Run `bun run offline:stubs` before bun rules suites that import UI modules; run `node scripts/offline-test-stubs.mjs --remove` before committing. Never commit `node_modules`.
   - Typecheck, lint and builds need real dependencies: say "pending CI" for them, never "passed".

## 2. Choose and claim

1. `bun run census`, then `bun run worklist` (add `--audit` with `bun scripts/owned-feat-audit.ts 8 /tmp/feat-audit.json /tmp/x.md` output for catalog unlocks). The worklist marks blockers claimed by open PRs.
2. **Priority 0, main health.** If the latest main CI typecheck or tests fail on code outside any open PR (for example the Starstone session 21–24 data errors: `tokenUrl`, `lootDrop`, combat node shape), fix that first as its own slice. Red main blocks every merge.
3. Otherwise take the highest-ranked unclaimed worklist item that one slice can resolve. Check `node scripts/query-dni.mjs --id <id> --scan` first and skip items marked DNI or whose recipe says "needs a human decision".
4. Claim before building: branch `rules/worker-<slug>-<YYYYMMDDHH>`, push an empty commit, and open a draft PR titled `[worker] <slug>` (the worklist matches claims by slug). Treat any open PR, or any `rules/worker-*` branch pushed in the last 3 hours, as owning its slug.
5. Stop and report without changes if more than 6 `[worker]` PRs are open awaiting review.

## 3. Recipes by worklist type

| Worklist type | Recipe |
|---|---|
| enemy ability route / enemy ability probe | Pipeline C2. Add a primitive family to `abilityGreenlightIssues` in `abilityGreenlight.ts` (or a family module under `src/lib/rules/integration/abilityGreenlight/` once split; family 1: passive Strike damage riders; the census already reads it via `enemyAbilities`). Each family must claim the whole published text, spawn through `spawnEncounterEnemies`, route through existing native monster paths (`publishedMonsterSaveAbilities.ts` bind/route/choose, monster grab/constrict modules, `tryNativeMonsterAbility` callers), execute for several seeds, and observe the effect (not just the route). Group by primitive, not by creature. |
| enemy Strike | Fix the shared gate in `strikeWeaponCapability.ts` or the probe setup in `strikeGreenlight.ts`. Traits get native consumers only with tests across several published weapons. |
| spell route contract | Pipeline A. Add a native route family used by `spellGreenlight.ts` (`missingRoute` names it), built on the resolver and EffectRegistry. Test with real campaign casters plus at least two catalog spells of the family. |
| rule element handler | AGENTS.md rule 1. Extend `ownedRuleAdmission.ts` with a translator to a native consumer, handler tests plus published samples (`tests/owned-rule-admission.test.ts`), then confirm text coverage and the feat audit delta. |
| feat probe or native registry | Pipeline B1/B2. Register existing native implementations by compendium ID with a probe that applies them to the real party member; the census reads the registry. |
| linked effect binding | The source's rules live in a Foundry effect item (`selfEffect` or `@UUID` link into an effect pack; see `foundryShape` in `scripts/owned-feat-audit.ts`). Bind that effect's rule elements through the same admission and handlers, applied when the source is activated, then probe. |
| inline roll binding | Bind the description's `@Check` / `@Damage` / `@Template` macros through the existing primitive compiler output to native check, damage and area primitives, then probe. |
| drafted encoding / native implementation | Pipeline E. Draft the encoding in the primitive format with source clause offsets; it must pass text coverage and a probe. Small batches, one primitive family at a time. |
| source linking | Add exact compendium IDs (`sourceLink`, `publishedSpellSourceId`, `equipmentSourceId`) to campaign data, verified against the archive (`createCampaignSourceReview` unique candidates). Never link by name alone. |
| item route / item probe | Coverage plan phase 4: link, then route through Strike/AC/consumable primitives, and probe. |
| integrability triage | Needs a human decision. Draft a proposal only: add a decision with `"decision": "proposed-alternative"`, a concrete deterministic replacement rule in `note`, and the source clause. Never mark `alternative` or `remove` yourself. |
| enemy domain check | Pipeline C3: replace a default `review` domain with an automated check (statblock comparison, seeded AI smoke turn, checkpoint round trip). |
| text coverage gap | Encode the uncovered clause natively, or route it to integrability triage if it cannot be automated. |
| probe missing / other | Add the missing probe or classify the blocker in `scripts/worklist.mjs` so future runs can rank it. |

## 4. Gates (every slice)

- Tests committed with the implementation. Execution probes for anything promoted. Never promote without one.
- `node --test tests/campaign-census.test.mjs tests/campaign-census-identity.test.mjs tests/integrability-scan.test.mjs`, the affected bun suites, `node scripts/audit-source-size.mjs`, `node scripts/integrability-scan.mjs --check`.
- `bun run census`, then `node scripts/campaign-census-delta.mjs <base census> campaign-census.json`. Any automated occurrence turned off: fix it, or abandon the slice and close the draft PR with the reason.
- No GM prompts or manual fallbacks as a final state (AGENTS.md). No weakened gates, no merges, no force-pushes.
- Timebox: about 45 minutes. If not finishing, push what is committed, leave the exact next step in the PR, and stop.

## 5. Report

Update the draft PR description: purpose, base SHA, owned paths, head SHA, verification observed vs pending, census delta, remaining work, next step. Mark it ready for review only when the slice is complete and verified locally. End the run with: PR link, census delta, blocker resolved, verification status, suggested next blocker.

## 6. Improving the worker

When a run hits a tooling gap that more than one future slice would hit (missing probe harness, unclassified blocker, slow step), it may spend its slice building that tool instead, and must update this playbook in the same PR. Keep recipes short and point to code.
