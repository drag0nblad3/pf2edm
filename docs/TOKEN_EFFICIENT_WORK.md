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
- **DNI & integrability scan (`content-dni.json` + `data/integrability-scan.json` 2.5 MB):**
  - `node scripts/query-dni.mjs --name "Draft Contract" --scan`
  - `node scripts/query-dni.mjs --id EXACT_ID --scan --full`
  - `node scripts/query-dni.mjs --add-entry '{"id":"...","name":"...","status":"DNI","reason":"...","note":"..."}'`
- **Ancestry progress ([priority list and shared rules](ANCESTRY_PRIORITY.md)):**
  - `node scripts/query-ancestries.mjs` (ancestries and versatile heritages in priority order; same options and statuses as archetypes, `--name "Dwarf"`, `--set "Boulder Roll" --status done`)
  - `node scripts/query-ancestries.mjs --batch all` (shared rules to build, with live counts), `--batch 3` (one batch), `--batch none` (missing entries in no batch)
  - Lists the ancestry itself, its heritages and its ancestry feats. `ogl` marks older content, which comes after ORC. Rare feats nobody allowed count as dni. Heritage marks come from names in the code, so a `missing` heritage may already play from its own rules; probe it before building.
- **Archetype progress ([priority list](ARCHETYPE_PRIORITY.md)):**
  - `node scripts/query-archetypes.mjs` (one line per archetype, in priority order; `--limit 10`, `--max-level 8`)
  - `node scripts/query-archetypes.mjs --name "Mauler"` (each feat with its status and what is missing)
  - `node scripts/query-archetypes.mjs --set "Clear the Way" --status done --note "..."` after checking or building a feat, so nobody has to read it again (`--clear "<feat>"` removes it)
  - done = every rule checked; partial = checked, and the note says what is missing; unchecked = live code acts on it but nobody has confirmed all of it; missing = nothing in play reads it; dni = skip; `recheck` = the app's own mark changed since it was recorded. Class feats an archetype opens (such as Archer's fighter feats) are not listed.
- **Class progress** (no list to read; the statuses mean the same as for archetypes):
  - `node scripts/query-classes.mjs` (one line per class; `--max-level 8`)
  - `node scripts/query-classes.mjs --name "Rogue" --max-level 8 --only missing,partial` (what is left, and why)
  - `node scripts/query-classes.mjs --set "Watch Your Back" --status partial --note "..."`, or `--set "Druid: Wildsong"` for a feature or subclass, after checking or building it (`--clear` removes it). Findings are in `scripts/class-findings.json`.
  - `node scripts/query-player-options.mjs` does the same for all player content without a tracker of its own: general, skill and mythic feats, backgrounds, equipment by type, companions, familiars, tactics, and choices inside a class. Try `--name "Skill feats" --max-level 2 --only missing --limit 20`, or `--set "Item: Longsword"`. Findings are in `scripts/player-option-findings.json`.
  - The first run after a code change takes about 10 seconds and 2 GB, so do not run several at once.
- **Creature and NPC progress** (same statuses). It spawns each published stat block, and each foe a campaign writes for itself, and plays its Strikes, abilities and spells in the engine:
  - `node scripts/query-creatures.mjs` (one line per campaign, then per book, then how many different creatures the game has and lacks; dragon ages, spellcaster versions and Elite or Weak copies count once)
  - `node scripts/query-creatures.mjs --name "Mummy Pharaoh"` (each part with its status and what is missing, and whether the creature gets through its turns); `--name "Pathfinder NPC Core" --max-level 4 --only partial` lists the creatures of a book or campaign
  - `node scripts/query-creatures.mjs --shared "Strength of Thousands" --limit 20` (what is left, by how many creatures wait for it; `finishes` counts those with nothing else left; `--shared all` for the whole game)
  - `--set "Pixie: Sprinkle Pixie Dust" --status done`, or `--set "Trample"` for a spell or a glossary ability every creature shares, which counts only where the engine check has no answer. Findings are in `scripts/creature-findings.json`.
  - done = it played with nothing left over; partial = it played, and the note says what did not; unchecked = the game reads or names it, but nobody has compared all of its text; missing = nothing plays it. A creature is done when all its parts are.
  - Asking about everything takes about a minute and four cores the first time after a code change; one creature or campaign takes seconds.
- **Large runtime & review catalogs (`runtime-*.json`, `primitive-spell-program-reviews.json`, etc.):**
  - `node scripts/query-compendium.mjs --list`
  - `node scripts/query-compendium.mjs --catalog runtime-spell-save-rules --name "Fireball" --full`
  - `node scripts/query-compendium.mjs --catalog ir-overrides --id EXACT_ID --full` (its records have no name, so `--name` and `--text` also match the ID)
- **Edit reviewed content registries (`ir-overrides.json`, `primitive-spell-program-reviews.json`):**
  - `node scripts/edit-content-registry.mjs --registry ir-overrides --section entries --id EXACT_ID --set '{"flavor":["..."]}'` (replaces the whole record; `--section glossary` for glossary keys)
  - `node scripts/edit-content-registry.mjs --registry ir-overrides --section entries --id EXACT_ID --remove`
  - `node scripts/edit-content-registry.mjs --registry spell-reviews --id EXACT_ID --remove`
- **Compiled entries:**
  - `bun scripts/compile-entries.ts --only EXACT_ID_OR_SUBSTRING` (writes nothing; `runtime` says whether the game would load the entry)
  - `bun run compile:content` rebuilds `compiled-entries.json` and `primitive-spell-actions.json`. The result is uncertified until `bun scripts/fuzz-compiled-content.ts --certify` has run.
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

- Keep giant generated JSON snapshots (such as `data/player-verification-state.json` and `data/integrability-scan.json`) out of `src/` and `docs/` and excluded from default searches via `.rgignore`.
- Keep git inspection bounded in agent runs: `git status -s`, `git log -n 5 --oneline`, `git diff --stat`.
