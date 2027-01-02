# PF2EDM development instructions

Read this file, [WORK_IN_PROGRESS.md](WORK_IN_PROGRESS.md) and [engine consolidation tracker](docs/ENGINE_CONSOLIDATION_TRACKER.md) at the start of every task. Read only the contract in [ARCHITECTURE.md](ARCHITECTURE.md) that applies to your task. Load [VERIFICATION.md](VERIFICATION.md) only when running verification/CI checks, and [ROADMAP.md](ROADMAP.md) only for milestone planning. Dated rationale and historical context live in [docs/DECISIONS.md](docs/DECISIONS.md), and [docs/README.md](docs/README.md) indexes the rest. The user's latest instructions take precedence over everything here.

## Query tools (use instead of reading large JSONs)
Never load generated compendiums, whole diffs, archives, or giant JSON registries into context. Follow [docs/TOKEN_EFFICIENT_WORK.md](docs/TOKEN_EFFICIENT_WORK.md):
- **Pinned Foundry source:** `node scripts/query-source.mjs --name "<name>" --limit 5` (add `--id <id> --full` for one full record)
- **Primitive inventory (`mechanicalConcepts.json`):** `node scripts/query-concepts.mjs --search "<term>"` and `--upsert <json>`
- **DNI & integrability scan:** `node scripts/query-dni.mjs --name "<name>" --scan` and `--add-entry <json>`
- **Ancestry progress:** `node scripts/query-ancestries.mjs`, used like the archetype query; `--batch all` or `--batch <number>` for the shared rules to build next
- **Archetype progress:** `node scripts/query-archetypes.mjs` in priority order, `--name "<archetype>"` for its feats; record each finding with `--set "<feat>" --status done|partial|missing --note "<what is missing>"`
- **Class progress:** `node scripts/query-classes.mjs` for every class, `--name "<class>"` for its features, subclasses and feats; record each finding with `--set "<feat>"` or `--set "<Class>: <feature>"` as for archetypes, in the same PR as the work
- **Other player content:** `node scripts/query-player-options.mjs` the same way, for general, skill and mythic feats, backgrounds, equipment, companions, familiars, tactics and choices inside a class
- **Creature and NPC progress:** `node scripts/query-creatures.mjs` by campaign and book, `--name "<creature>"` for its Strikes, abilities and spells, `--shared all` for what to build next; record findings with `--set "<Creature>: <ability>"` as above
- **Runtime/review catalogs:** `node scripts/query-compendium.mjs --list` or `--catalog <name> --name "<term>"` (includes `ir-overrides`)
- **Edit `ir-overrides.json` or spell reviews:** `node scripts/edit-content-registry.mjs --registry ir-overrides --section entries --id <id> --set '<json>'` (or `--remove`); `--registry spell-reviews --id <id> --remove`
- **Compiled entries:** `bun scripts/compile-entries.ts --only <id-or-substring>` previews without writing; `bun run compile:content` rebuilds compiled entries and spell programs, then certify with `bun scripts/fuzz-compiled-content.ts --certify`
- **Spell completion tracker:** Read [docs/SPELL_COMPLETION_TRACKER.md](docs/SPELL_COMPLETION_TRACKER.md) to pick the next queued spell workstream instead of scanning spells individually; run `node scripts/spell-completion-tracker.mjs --summary` (or `--list --rank 0-3 --orc`) to refresh live counts.

## 1. Architecture & composition
- All new content goes through the [offline compiler](docs/FOUNDRY_UNIFIED_COMPILER.md), [Unified IR](docs/COMPOSITION_QUICK_REF.md) and general RuleRegistry. Ban all new content-named files in `src/lib/rules/integration/`, content-specific executors anywhere and new `runtime-*.json` or `reviewed-*.json` registries.
- Extend common owners only. No content switches in statistics, geometry or player rules, bespoke Combatant fields or parallel execution paths. Players, AI and hazards share ActionResolver, EffectRegistry and PrimitiveNativeRegistry. Retain working behavior through verified parity, then delete superseded paths immediately.
- Query concepts first. Reuse or extend existing primitives. Upsert only genuinely new reusable capabilities in `mechanicalConcepts.json` with stable ID, implementation path/symbol, supported stage, test candidate and integration evidence. No per-entry sourceFingerprint or reviewed allowlist gate.

## 2. Stage 1 execution order
- Follow the [tracker](docs/ENGINE_CONSOLIDATION_TRACKER.md) in order. Check main and open PRs, take one unblocked slice and update its metrics, evidence, retirement ledger and handoff every PR. Report exact census and deletion deltas.
- Use only manifest-pinned `data/pf2e-source` and stable IDs. ORC and OGL content are both eligible; ORC wins where it replaces or contradicts OGL (`scripts/equipment-admission.mjs`; user, 2026-12-24). See the [data map](docs/FOUNDRY_DATA_MAP.md). Rebuild compiled IR via the offline compiler and verify via schema + headless fuzzer + census before replacing outputs.
- Apply DNI first, including rare defaults. Empty rules never prove completeness. Queue eligible mechanical prose as uncompiled and preserve partial clauses. No GM fallback. Preserve Pathbuilder 2e import, RAW stacking, degrees and ownership. Gameplay stays offline, except in the live AI areas named in `scripts/live-ai-allowed.json` (now: live DM campaigns, [guide](docs/LIVE_DM_CAMPAIGNS.md)). In those areas the AI may narrate and propose, but the rules engine decides every roll, number, reward and secret; they load only behind their build flag, so ordinary builds contain none of them; no service keys in the app. Add an area only when the user asks for that live AI feature (user, 2026-12-29). Run affected tests, lint, `node scripts/check-no-live-ai.mjs` and `bun run census` each slice.

## 3. Content suitability gate — DNI (Do Not Implement)
**Suitability takes precedence over automatic activation and Stage 1 work selection.** Check `scripts/query-dni.mjs --name "<name>" --scan` before starting any content work.
- **Exclude (DNI)** unbounded free-form creation/dialogue/off-map travel/world alteration **and** abilities that are campaign-irrelevant (unlikely to have a meaningful trigger or consequence in the campaigns as built—e.g., stationary stone transformation, enemy-only exploration activities, reactions whose prerequisite cannot arise in placed encounters). Do not invent encounters or subsystems to make them useful.
- **Keep eligible** ordinary damage, healing, local movement, summons, bounded conditions/control, authored skill checks, and existing downtime mechanics. Review mixed mechanics at clause level; retain eligible clauses.
- **DM Interpreted (live campaigns only):** The exact pinned allowlist in `src/data/compendium/dm-interpreted.json` permits bounded narrative use of selected otherwise-DNI player feats/spells. Keep the DNI compiler/ordinary-campaign gate intact. Only registered live campaigns offer these choices; verify ownership and charge spell resources through the engine. No automatic tactical benefit, numerical bonuses, secret unlocking or automation credit; unsupported clauses stay excluded.
- **Recording & runtime:** Record confirmed exclusions by exact pinned source ID (`status: "DNI"`, `reason`, `note`) via `scripts/query-dni.mjs --add-entry` or `--add-clause` (and bounded alternatives in `integrability-decisions.json` only with user approval). Never create automatic substitute grants for DNI content; omit the grant while preserving source identity and saved-sheet rechoice (`src/lib/dniRechoice.ts`). Do not infer DNI from a heuristic scan tier alone. A background goes DNI with a feat it always grants; `--add-entry` records both.

## 4. Workflow, PR discipline, CI & size
- **Start from `main` HEAD:** Check open PRs touching your paths. Finish existing open drafts for the same workstream instead of opening overlapping PRs.
- **Bounded slices:** Aim for 2–5 coherent files per slice, with focused tests proving ordinary end-to-end use and essential rejection/debit behavior. Keep hand-authored modules cohesive (~200–500 lines). File size (`scripts/audit-source-size.mjs`) is advisory—do not churn unrelated code in feature PRs to satisfy size limits; refactor hotspots in dedicated maintenance PRs.
- **CI anti-bloat & hooks:** Run `bun run lint` before every push (enforced by `.githooks`; `bun install` also configures `.gitattributes` import auto-merge via `scripts/merge-driver-imports.mjs`). Put one entry per line in shared lists; do not duplicate registry lists. Add regressions to existing suites—never add new CI workflows or duplicate sweeps for a new content family (see [VERIFICATION.md](VERIFICATION.md)).
- **Tracker handoffs:** Keep at most 3 recent entries in the tracker's `## Active Handoff Block`, newest first; move older ones unchanged to the top of [the handoff log](docs/archive/ENGINE_CONSOLIDATION_HANDOFF_LOG.md).
- **Contract docs:** Never append dated batch logs to contract docs; keep slice history in PR descriptions and policy changes in [docs/DECISIONS.md](docs/DECISIONS.md).
- **No committed generated reports:** Never commit `docs/MASTER_PRIMITIVE_INVENTORY.md` or generated coverage reports (published to `automation-reports`).
- **Integration:** `main` is protected (`ci-passed` required; use auto-merge; never push to `main` or force-push shared branches). Update the PR description using the recovery template in `WORK_IN_PROGRESS.md`; keep `WORK_IN_PROGRESS.md` concise by replacing superseded status.

## 5. Project invariants
- **Enemy ammunition:** Enemy ranged attacks never consume ammo; NPC bombs and thrown weapons are unlimited unless the stat block records a finite quantity (reload costs, loaded state, weapon ownership, and legal targeting still apply). Player ammo/consumables are unchanged. Never invent a quantity.
- **Any character, not the premades:** Build rules work for every character a player can create. The premade party and census measure progress and never narrow scope (user, 2026-12-21).
- **Explicit rules only:** Every benefit comes from an owned rule (feat, class feature, item); no automatic grants by level alone or automatic bonus/rune progression. Unsupported mechanics fail closed or stay explicitly manual.
- **Single engine & provenance:** Use native resolver, ownership, transactions, condition state, event clocks, and save paths. Preserve offline archive, pinned compendiums, campaign identity, per-story saves, and stable IDs.

## 6. Before ending a turn
Report: PR/branch/commit, verification observed vs. pending, blockers, and the next concrete step (if nothing was committed, say so). A fresh chat must be able to resume without this conversation.
