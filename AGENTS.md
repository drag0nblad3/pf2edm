# PF2EDM agent instructions
Each task, read: this, WORK_IN_PROGRESS.md, docs/ENGINE_CONSOLIDATION_TRACKER.md. On demand: ARCHITECTURE.md (only the applicable contract), VERIFICATION.md (running checks/CI), ROADMAP.md (milestone planning), docs/DECISIONS.md (dated rationale), docs/README.md (index of the rest). User's latest instructions override everything here.

## Markdown is for agents (user, 2027-01-02)
Repo `.md` files need not be human-readable. Write and edit them for fewest tokens that keep the meaning exact:
- Telegraphic: drop articles, filler, intros, recaps, bold, decorative tables, rules. State a fact once; elsewhere point to its path. Plain path over `[path](path)`; `#1234` over a PR URL.
- Never drop or blur: negations, conditions, exceptions, numbers, units, IDs, paths, commands, status (done/partial/untested), user decisions with date. Ambiguous = too short. No private abbreviations or symbol codes.
- Keep headings that other files link to, and formats scripts parse: `ANCESTRY_PRIORITY.md` and `ARCHETYPE_PRIORITY.md` (`N. Name`; `### Batch N: title` + `Entries: a; b`). Generated docs (`INTEGRABILITY_SCAN.md`, `FEAT_AUDIT_LEVEL_8.md`): change the generator, not the file.
- Still written for people: `tools/android-live-dm/README.md`, `docs/PWA.md`, `docs/STANDALONE_PWA.md`, all in-app text, PR descriptions, replies to the user.
- Compress docs as you touch them. `docs/archive/` is unread history: leave it.

## Query tools (use instead of reading large JSONs)
Never load generated compendiums, whole diffs, archives or giant JSON registries. Options, statuses, more examples: docs/TOKEN_EFFICIENT_WORK.md. All `node scripts/<x>.mjs` unless shown.
- Pinned Foundry source: `query-source --name "<name>" --limit 5`; one full record `--id <id> --full`
- Primitives (`mechanicalConcepts.json`): `query-concepts --search "<term>"`, `--upsert <json>`
- DNI + integrability: `query-dni --name "<name>" --scan`, `--add-entry <json>`
- Progress trackers, all with `--name "<x>"` and recording by `--set "<entry>" --status done|partial|missing --note "<what is missing>"` in the same PR as the work:
  - `query-ancestries` (`--batch all|<number>`: shared rules to build next)
  - `query-archetypes` (priority order)
  - `query-classes` (`--set "<feat>"` or `"<Class>: <feature>"`)
  - `query-player-options`: general/skill/mythic feats, backgrounds, equipment, companions, familiars, tactics, choices inside a class
  - `query-creatures`: by campaign and book; `--shared all` = what to build next; `--set "<Creature>: <ability>"`
- Runtime/review catalogs: `query-compendium --list` or `--catalog <name> --name "<term>"` (includes `ir-overrides`)
- Edit registries: `edit-content-registry --registry ir-overrides --section entries --id <id> --set '<json>'` (or `--remove`); `--registry spell-reviews --id <id> --remove`
- Compiled entries: `bun scripts/compile-entries.ts --only <id-or-substring>` previews, writes nothing; `bun run compile:content` rebuilds entries + spell programs, then certify: `bun scripts/fuzz-compiled-content.ts --certify`
- Spells: next queued workstream from docs/SPELL_COMPLETION_TRACKER.md, do not scan spells one by one; docs/SPELL_PRIORITY.md = which matter most; live counts `spell-completion-tracker --summary` (or `--list --rank 0-3 --orc`)

## 1. Architecture & composition
- All new content goes through the offline compiler (docs/FOUNDRY_UNIFIED_COMPILER.md), Unified IR (docs/COMPOSITION_QUICK_REF.md) and general RuleRegistry. Banned: new content-named files in `src/lib/rules/integration/`, content-specific executors anywhere, new `runtime-*.json` / `reviewed-*.json` registries.
- Extend common owners only. No content switches in statistics, geometry or player rules; no bespoke Combatant fields; no parallel execution paths. Players, AI and hazards share ActionResolver, EffectRegistry, PrimitiveNativeRegistry. Keep working behavior until parity is verified, then delete the superseded path immediately.
- Query concepts first; reuse or extend primitives. Upsert to `mechanicalConcepts.json` only genuinely new reusable capabilities, with stable ID, implementation path/symbol, supported stage, test candidate, integration evidence. No per-entry sourceFingerprint or reviewed-allowlist gate.

## 2. Stage 1 execution order
- Follow the tracker in order. Check main and open PRs, take one unblocked slice; every PR updates its metrics, evidence, retirement ledger and handoff. Report exact census and deletion deltas.
- Only manifest-pinned `data/pf2e-source` and stable IDs (map: docs/FOUNDRY_DATA_MAP.md). ORC and OGL both eligible; ORC wins where it replaces or contradicts OGL (`scripts/equipment-admission.mjs`; user, 2026-12-24). Rebuild compiled IR with the offline compiler; verify schema + headless fuzzer + census before replacing outputs.
- DNI first, including rare defaults. Empty rules never prove completeness. Queue eligible mechanical prose as uncompiled; preserve partial clauses. No GM fallback. Preserve Pathbuilder 2e import, RAW stacking, degrees, ownership.
- Gameplay stays offline except live AI areas named in `scripts/live-ai-allowed.json` (now: live DM campaigns, docs/LIVE_DM_CAMPAIGNS.md). There the AI may narrate and propose; the rules engine decides every roll, number, reward and secret. Areas load only behind their build flag, so ordinary builds contain none of them. No service keys in the app. Add an area only when the user asks for that live AI feature (user, 2026-12-29).
- Each slice: affected tests, lint, `node scripts/check-no-live-ai.mjs`, `bun run census`.

## 3. Content suitability gate — DNI (Do Not Implement)
Overrides automatic activation and Stage 1 selection. Run `node scripts/query-dni.mjs --name "<name>" --scan` before any content work.
- DNI: unbounded free-form creation, dialogue, off-map travel or world alteration; and campaign-irrelevant abilities, unlikely to have a meaningful trigger or consequence in campaigns as built (e.g. stationary stone transformation, enemy-only exploration activities, reactions whose prerequisite cannot arise in placed encounters). Do not invent encounters or subsystems to make them useful.
- Eligible: ordinary damage, healing, local movement, summons, bounded conditions/control, authored skill checks, existing downtime mechanics. Review mixed mechanics by clause; keep eligible clauses.
- DM Interpreted (live campaigns only): exact pinned allowlist `src/data/compendium/dm-interpreted.json` permits bounded narrative use of selected otherwise-DNI player feats/spells. Keep the DNI compiler/ordinary-campaign gate intact. Only registered live campaigns offer them; engine verifies ownership and charges spell resources. No automatic tactical benefit, numeric bonus, secret unlocking or automation credit; unsupported clauses stay excluded.
- Record confirmed exclusions by exact pinned source ID (`status: "DNI"`, `reason`, `note`) via `query-dni --add-entry` / `--add-clause`; bounded alternatives in `integrability-decisions.json` only with user approval. Never create substitute grants: omit the grant, preserve source identity and saved-sheet rechoice (`src/lib/dniRechoice.ts`). Never infer DNI from a heuristic scan tier alone. A background goes DNI with a feat it always grants; `--add-entry` records both.

## 4. Workflow, PR discipline, CI & size
- Start from `main` HEAD. Check open PRs touching your paths; finish open drafts of the same workstream rather than opening overlapping PRs.
- Slices: 2–5 coherent files, focused tests proving ordinary end-to-end use and essential rejection/debit. Hand-authored modules cohesive, ~200–500 lines. Size (`scripts/audit-source-size.mjs`) is advisory: no unrelated churn in feature PRs; refactor hotspots in dedicated maintenance PRs.
- `bun run lint` before every push (enforced by `.githooks`; `bun install` also sets up import auto-merge, `scripts/merge-driver-imports.mjs`). Shared lists: one entry per line; never duplicate registry lists. Add regressions to existing suites; never new CI workflows or duplicate sweeps for a content family (VERIFICATION.md).
- Tracker `## Active Handoff Block`: max 3 entries, newest first; move older unchanged to top of docs/archive/ENGINE_CONSOLIDATION_HANDOFF_LOG.md.
- No dated batch logs in contract docs: slice history goes in PR descriptions, policy changes in docs/DECISIONS.md.
- Never commit `docs/MASTER_PRIMITIVE_INVENTORY.md` or generated coverage reports (published to `automation-reports`).
- `main` is protected: `ci-passed` required, use auto-merge, never push to `main` or force-push shared branches. PR description uses the WORK_IN_PROGRESS.md template; keep that file concise by replacing superseded status.

## 5. Project invariants
- Enemy ranged attacks never consume ammo; NPC bombs and thrown weapons are unlimited unless the stat block records a finite quantity (reload costs, loaded state, weapon ownership, legal targeting still apply). Player ammo/consumables unchanged. Never invent a quantity.
- Build rules work for every character a player can create. Premade party and census measure progress, never narrow scope (user, 2026-12-21).
- Every benefit comes from an owned rule (feat, class feature, item); no grants by level alone, no automatic bonus/rune progression. Unsupported mechanics fail closed or stay explicitly manual.
- Use native resolver, ownership, transactions, condition state, event clocks, save paths. Preserve offline archive, pinned compendiums, campaign identity, per-story saves, stable IDs.

## 6. Before ending a turn
Report PR/branch/commit, verification observed vs pending, blockers, next concrete step (say so if nothing was committed). A fresh chat must be able to resume without this conversation.
