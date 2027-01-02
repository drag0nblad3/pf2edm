# Token-efficient repository work
Read relevant modules and line ranges, not whole screen files, megabyte JSONs or archive shards. Prefer 200–500-line responsibility-based modules; the 24 KB source budget is advisory, not a reason for tiny files. Oversized files are grandfathered and shrink in dedicated maintenance PRs.

## Query & upsert CLIs (use instead of loading JSON files)
Output is compact JSONL; `--full` only for the specific records you need. All `node scripts/<x>.mjs` unless shown.

Pinned Foundry archive (`data/pf2e-source/`):
- `query-source --name "Frightful Presence" --type action --limit 5`
- `query-source --pack feats --rule GrantItem --level 1 --limit 10`
- `query-source --id EXACT_ID --full`

Primitive inventory (`src/lib/rules/diagnostics/mechanicalConcepts.json`, 174 KB):
- `query-concepts --search "strike"`; `--id "strike.published-weapon-critical-specialization" --full`
- `query-concepts --upsert --id <id> --stage integrated --path <file> --symbol <sym> --test <test>`

DNI + integrability (`content-dni.json`, `data/integrability-scan.json` 2.5 MB):
- `query-dni --name "Draft Contract" --scan`; `--id EXACT_ID --scan --full`
- `query-dni --add-entry '{"id":"...","name":"...","status":"DNI","reason":"...","note":"..."}'`

### Progress trackers
Statuses: done = every rule checked; partial = checked, note says what is missing; unchecked = live code acts on it, nobody confirmed all of it; missing = nothing in play reads it; dni = skip; `recheck` = the app's own mark changed since recorded.
Common options: `--name "<x>"`, `--max-level 8`, `--limit 10`, `--only missing,partial`; record with `--set "<entry>" --status done|partial|missing --note "..."` after checking or building, so nobody rereads it; `--clear "<entry>"` removes.
First run after a code change: about 10 s and 2 GB, so never several at once.

- `query-archetypes` (order: docs/ARCHETYPE_PRIORITY.md): one line per archetype; `--name "Mauler"`; `--set "Clear the Way"`. Class feats an archetype opens (e.g. Archer's fighter feats) are not listed.
- `query-ancestries` (order + shared rules: docs/ANCESTRY_PRIORITY.md): ancestry, heritages, ancestry feats; `--name "Dwarf"`; `--set "Boulder Roll"`. `--batch all` = shared rules with live counts, `--batch 3` = one, `--batch none` = missing entries in no batch. `ogl` = older content, after ORC. Rare feats nobody allowed count as dni. Heritage marks come from names in code, so a `missing` heritage may already play from its own rules: probe before building.
- `query-classes`: `--name "Rogue" --max-level 8 --only missing,partial`; `--set "Watch Your Back"` or `--set "Druid: Wildsong"` for a feature/subclass. Findings: `scripts/class-findings.json`.
- `query-player-options`: player content without its own tracker (general/skill/mythic feats, backgrounds, equipment by type, companions, familiars, tactics, choices inside a class). `--name "Skill feats" --max-level 2 --only missing --limit 20`; `--set "Item: Longsword"`. Findings: `scripts/player-option-findings.json`.
- `query-creatures`: spawns each published stat block and each campaign-written foe, plays its Strikes, abilities, spells in the engine. Findings: `scripts/creature-findings.json`.
  - No args: per campaign, per book, then distinct creatures had and lacking (dragon ages, spellcaster versions, Elite/Weak copies count once).
  - `--name "Mummy Pharaoh"`: each part, status, what is missing, whether it gets through its turns. `--name "Pathfinder NPC Core" --max-level 4 --only partial`: creatures of a book/campaign.
  - `--shared "Strength of Thousands" --limit 20`: what is left by number of creatures waiting; `finishes` = those with nothing else left; `--shared all` = whole game.
  - `--set "Pixie: Sprinkle Pixie Dust"`, or `--set "Trample"` for a spell or glossary ability every creature shares (counts only where the engine check has no answer).
  - Here done = played with nothing left over; partial = played, note says what did not; unchecked = read or named, text not fully compared; missing = nothing plays it. Creature done = all parts done.
  - Whole game: about a minute and four cores first time after a code change; one creature/campaign: seconds.

### Catalogs, registries, compiled entries
- `query-compendium --list`; `--catalog runtime-spell-save-rules --name "Fireball" --full`; `--catalog ir-overrides --id EXACT_ID --full` (records have no name; `--name`/`--text` also match the ID)
- `edit-content-registry --registry ir-overrides --section entries --id EXACT_ID --set '{"flavor":["..."]}'` replaces the whole record (`--section glossary` for glossary keys); `--remove`; `--registry spell-reviews --id EXACT_ID --remove`
- `bun scripts/compile-entries.ts --only EXACT_ID_OR_SUBSTRING` writes nothing; `runtime` = whether the game would load it
- `bun run compile:content` rebuilds `compiled-entries.json` and `primitive-spell-actions.json`; uncertified until `bun scripts/fuzz-compiled-content.ts --certify` ran
- `audit-source-size` (largest modules + estimated tokens); `--check`

## Content-wiring hotspot refactor priorities
Split first the files agents read/edit most for rules content, before UI:
1. `src/lib/rules/integration/abilityGreenlight.ts` (59 KB, 732 L): its 10 probe families (`riderIssues`, `saveIssues`, `ephemeralAttackIssues`, `commandIssues`, ...) into `src/lib/rules/integration/abilityGreenlight/`, thin barrel keeping `abilityGreenlightIssues` unchanged.
2. `.../boardClassActions.ts` (60 KB, 697 L): by class/feature family.
3. `.../atomicStrike.ts` (59 KB), `strikeWindows.ts` (46 KB).
4. `.../reviewedSaveAbility.ts` (39 KB), `primitiveSpellBinding.ts` (37 KB).
5. UI: `TacticalCombatBoard`, `SessionRunner`, `CharacterBuilder`, `CampaignHub`, large test suites.

## Repo hygiene for search/grep token efficiency
- Giant generated JSON (e.g. `data/player-verification-state.json`, `data/integrability-scan.json`) stays out of `src/` and `docs/`, excluded via `.rgignore`.
- Bounded git: `git status -s`, `git log -n 5 --oneline`, `git diff --stat`.
