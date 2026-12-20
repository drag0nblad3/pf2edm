# Token-efficient repository work

Read relevant modules and line ranges, not entire screen files, megabyte JSONs, or archive shards. Prefer 200–500-line responsibility-based modules. The 24 KB source budget is an advisory guardrail, not a reason to create tiny files. Existing oversized files are grandfathered at their current byte count and should shrink over time in dedicated maintenance PRs.

## Query & upsert CLIs (use instead of loading JSON files)

- **Pinned Foundry archive (`data/pf2e-source/`):**
  - `node scripts/query-source.mjs --name "Frightful Presence" --type action --limit 5`
  - `node scripts/query-source.mjs --pack feats --rule GrantItem --level 1 --limit 10`
  - `node scripts/query-source.mjs --id EXACT_ID --full`
- **Primitive inventory (`src/lib/rules/diagnostics/mechanicalConcepts.json`, 174 KB):**
  - `node scripts/query-concepts.mjs --search "strike"`
  - `node scripts/query-concepts.mjs --id "strike.published-weapon-critical-specialization" --full`
  - `node scripts/query-concepts.mjs --upsert --id <id> --stage integrated --path <file> --symbol <sym> --test <test>`
- **DNI & integrability scan (`content-dni.json` 110 KB + `integrability-scan.json` 2.5 MB):**
  - `node scripts/query-dni.mjs --name "Draft Contract" --scan`
  - `node scripts/query-dni.mjs --id EXACT_ID --scan --full`
  - `node scripts/query-dni.mjs --add-entry '{"id":"...","name":"...","status":"DNI","reason":"...","note":"..."}'`
- **Large runtime & review catalogs (`runtime-*.json`, `primitive-spell-program-reviews.json`, etc.):**
  - `node scripts/query-compendium.mjs --list`
  - `node scripts/query-compendium.mjs --catalog runtime-spell-save-rules --name "Fireball" --full`
- **Source size audit:**
  - `node scripts/audit-source-size.mjs` (largest modules + estimated token counts)
  - `node scripts/audit-source-size.mjs --check`

All query scripts emit compact JSONL summaries by default; pass `--full` only for the specific record(s) you need.

## Content-wiring hotspot refactor priorities

Prioritize splitting files agents frequently read/edit when adding rules content (before UI screens):
1. `src/lib/rules/integration/abilityGreenlight.ts` (59 KB, 732 L) — split its 10 probe families (`riderIssues`, `saveIssues`, `ephemeralAttackIssues`, `commandIssues`, etc.) into `src/lib/rules/integration/abilityGreenlight/` with a thin barrel keeping `abilityGreenlightIssues` unchanged.
2. `src/lib/rules/integration/boardClassActions.ts` (60 KB, 697 L) — split by class/feature family.
3. `src/lib/rules/integration/atomicStrike.ts` (59 KB) & `strikeWindows.ts` (46 KB).
4. `src/lib/rules/integration/reviewedSaveAbility.ts` (39 KB) & `primitiveSpellBinding.ts` (37 KB).
5. UI/screen backlog: `TacticalCombatBoard`, `SessionRunner`, `CharacterBuilder`, `CampaignHub`, large test suites.

## Repo hygiene for search/grep token efficiency

- Keep giant generated JSON snapshots (such as `docs/player-verification-state.json`, 2.8 MB / 64k lines) out of `docs/` (move to `automation-reports` or `data/generated/` and exclude from default doc searches).
- Keep git inspection bounded in agent runs: `git status -s`, `git log -n 5 --oneline`, `git diff --stat`.
