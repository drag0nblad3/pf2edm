# Rules wiring worker playbook
The hourly "PF2EDM rules wiring worker" scheduled task reads and follows this every run. Add capability by improving this playbook and its tooling in the repository, not by editing the task's prompt. Context: RULES_WIRING_PIPELINE.md, COVERAGE_PLAN.md, ../AGENTS.md, TOKEN_EFFICIENT_WORK.md.

## Active scope
Read the tracker (ENGINE_CONSOLIDATION_TRACKER.md) first, with AGENTS and WORK_IN_PROGRESS. Claim only within the next unblocked slice. Skip conflicting recipes; stop if that slice is claimed. Each PR updates the tracker (handoff rules: AGENTS.md section 4). The worklist ranks candidates within a slice only.

## 1. Setup (offline-safe)
1. Read `AGENTS.md`, `WORK_IN_PROGRESS.md`, this. Other docs only when a recipe points to them (routine slices: `COMPOSITION_QUICK_REF.md`, not the full composition doc).
2. Query CLIs (TOKEN_EFFICIENT_WORK.md), not JSONs.
3. Base: current `main` HEAD.
4. `bun install --frozen-lockfile`. If the network refuses: `bun run census` still works (`scripts/bundle.mjs` falls back to Bun's bundler); run `bun run offline:stubs` before bun rules suites that import UI modules and `node scripts/offline-test-stubs.mjs --remove` before committing; never commit `node_modules`; typecheck, lint and builds need real dependencies, so say "pending CI", never "passed".

## 2. Choose and claim
1. `bun run census`, then `bun run worklist` (for catalog unlocks add `--audit` with output of `bun scripts/owned-feat-audit.ts 8 /tmp/feat-audit.json /tmp/x.md`). It marks blockers claimed by open PRs.
2. Priority 0, main health: if latest main CI typecheck or tests fail on code outside any open PR (e.g. Starstone session 21–24 data errors: `tokenUrl`, `lootDrop`, combat node shape), fix that first as its own slice. Red main blocks every merge.
3. Else take the highest-ranked unclaimed item one slice can resolve. First `node scripts/query-dni.mjs --id <id> --scan`; skip DNI and recipes saying "needs a human decision".
4. Claim before building: branch `rules/worker-<slug>-<YYYYMMDDHH>`, push an empty commit, open draft PR `[worker] <slug>` (worklist matches claims by slug). Any open PR, or any `rules/worker-*` branch pushed in the last 3 hours, owns its slug.
5. More than 6 `[worker]` PRs open awaiting review: stop, report, change nothing.

## 3. Recipes by worklist type
- enemy ability route / enemy ability probe: Pipeline C2. Add a primitive family to `abilityGreenlightIssues` in `abilityGreenlight.ts` (or a module under `src/lib/rules/integration/abilityGreenlight/` once split; family 1: passive Strike damage riders; census already reads it via `enemyAbilities`). Each family must claim the whole published text, spawn through `spawnEncounterEnemies`, route through existing native monster paths (`publishedMonsterSaveAbilities.ts` bind/route/choose, monster grab/constrict modules, `tryNativeMonsterAbility` callers), execute for several seeds, and observe the effect, not just the route. Group by primitive, not creature.
- enemy Strike: fix the shared gate in `strikeWeaponCapability.ts` or probe setup in `strikeGreenlight.ts`. Traits get native consumers only with tests across several published weapons.
- spell route contract: Pipeline A. Add a native route family used by `spellGreenlight.ts` (`missingRoute` names it), on the resolver and EffectRegistry. Test with real campaign casters plus at least two catalog spells of the family.
- rule element handler: AGENTS.md section 1. Extend `ownedRuleAdmission.ts` with a translator to a native consumer, handler tests plus published samples (`tests/owned-rule-admission.test.ts`), then confirm text coverage and feat audit delta.
- feat probe or native registry: Pipeline B1/B2. Register existing native implementations by compendium ID with a probe that applies them to the real party member; census reads the registry.
- linked effect binding: rules live in a Foundry effect item (`selfEffect` or `@UUID` link into an effect pack; see `foundryShape` in `scripts/owned-feat-audit.ts`). Bind its rule elements through the same admission and handlers, applied when the source is activated, then probe.
- inline roll binding: bind the description's `@Check` / `@Damage` / `@Template` macros through existing primitive compiler output to native check, damage and area primitives, then probe.
- drafted encoding / native implementation: Pipeline E. Draft in the primitive format with source clause offsets; must pass text coverage and a probe. Small batches, one primitive family at a time.
- source linking: add exact compendium IDs (`sourceLink`, `publishedSpellSourceId`, `equipmentSourceId`) to campaign data, verified against the archive (`createCampaignSourceReview` unique candidates). Never link by name alone.
- item route / item probe: Coverage plan phase 4: link, route through Strike/AC/consumable primitives, probe.
- integrability triage: needs a human decision. Proposal only: `"decision": "proposed-alternative"`, concrete deterministic replacement rule in `note`, source clause. Never mark `alternative` or `remove` yourself.
- enemy domain check: Pipeline C3: replace a default `review` domain with an automated check (statblock comparison, seeded AI smoke turn, checkpoint round trip).
- text coverage gap: encode the uncovered clause natively, or send to integrability triage if it cannot be automated.
- probe missing / other: add the probe, or classify the blocker in `scripts/worklist.mjs` so future runs can rank it.

## 4. Gates (every slice)
- Tests committed with the implementation; execution probes for anything promoted, never promote without one.
- `node --test tests/campaign-census.test.mjs tests/campaign-census-identity.test.mjs tests/integrability-scan.test.mjs`, affected bun suites, `node scripts/audit-source-size.mjs`, `node scripts/integrability-scan.mjs --check`.
- `bun run census`, then `node scripts/campaign-census-delta.mjs <base census> campaign-census.json`. Any automated occurrence turned off: fix, or abandon the slice and close the draft PR with the reason.
- No GM prompts or manual fallbacks as a final state. No weakened gates, merges or force-pushes.
- Timebox about 45 minutes. If not finishing: push what is committed, leave the exact next step in the PR, stop.

## 5. Report
Draft PR description: purpose, base SHA, owned paths, head SHA, verification observed vs pending, census delta, remaining work, next step. Mark ready only when complete and verified locally. End the run with PR link, census delta, blocker resolved, verification status, suggested next blocker.

## 6. Improving the worker
On a tooling gap more than one future slice would hit (missing probe harness, unclassified blocker, slow step), a run may spend its slice building that tool, and must update this playbook in the same PR. Recipes stay short and point to code.
