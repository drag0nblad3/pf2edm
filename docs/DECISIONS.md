# PF2EDM Architecture & Policy Decision Log
Historical rationale, dated directives, and baseline measurements extracted from `AGENTS.md` to keep session-start agent instructions compact. Read this file only when auditing *why* a rule exists.

## Chronological user-directed policy changes
- 2026-12-08 — Supported rules on by default; campaign-measured coverage; full automation end state:
  - Owned feats/features/items whose pinned Foundry rule elements all have production handlers on `RuleRegistry` run automatically by compendium ID without per-item allowlists.
  - Campaign census (`bun run census`) became the primary metric over the catalog-wide `PLAYER_AUTOMATION_REPORT.md` (published to `automation-reports`).
  - Enemy ammunition invariant established (refined 2026-12-09): enemy ranged attacks do not consume ammo unless finite quantity is stated in the stat block.
  - Census baseline at `ab03be6`: 212 of 1,083 occurrences automated (see `docs/CAMPAIGN_CENSUS.md#reassessment-2026-12-09-main-ab03be6`).

- 2026-12-09 — Stage 1 priority (basic content functionality first) & composition correction:
  - Breadth of working ordinary-play content supersedes exhaustive verification, rare interactions, and polish (deferred to Stage 2).
  - Forbade spell-specific profile switches, family payload interpreters, and new per-content executors; mandated ordered declarative primitive programs on `PrimitiveNativeRegistry`, `EffectRegistry`, and `ActionResolver`.
  - Retired historical one-time content-entry audits from automatic CI.

- 2026-12-10 — Content suitability gate (DNI) & draft integration discipline:
  - DNI takes precedence over automatic activation and Stage 1 selection. Runtime pickers (`listCompendiumFeats`, `listCompendiumSpells`, `listFamiliarAbilities`) exclude DNI rows unless `includeDni` is passed.
  - Draft discipline: finish open drafts in a workstream before opening overlapping PRs; integrate passing basic-functionality slices rather than holding them for edge cases.

- 2026-12-11 — Campaign feat batches, Master Primitive Inventory, Regression budget:
  - Authorized large-batch campaign feat implementation with unambiguous normalized-name binding when exact ID is absent (partial clauses explicitly marked `partial`).
  - Mandated `src/lib/rules/diagnostics/mechanicalConcepts.json` as the canonical primitive inventory and Stage 1 regression budget (`VERIFICATION.md`).
  - 2026-12-11 census reassessment (`a2df7b0`): ranked gear status and source identity first (`docs/CAMPAIGN_CENSUS.md#reassessment-2026-12-11-main-a2df7b0`).

- 2026-12-12 — Merging, CI, and non-committed generated reports:
  - `main` protected with `ci-passed` check and auto-merge.
  - `docs/MASTER_PRIMITIVE_INVENTORY.md` became generated/gitignored (published to `automation-reports`) because committing it caused conflicts on nearly every parallel PR.

- 2026-12-13 — CI anti-bloat policy & advisory source-size policy:
  - No new CI workflows or whole-archive sweeps merely for adding a content family.
  - 24 KB source-size target is advisory, not a merge blocker; feature PRs must not churn unrelated code to satisfy size limits.

- 2026-12-14 — Architecture correction (consolidate, do not extend transitional execution):
  - Precedence over incremental compatibility work: fix the common mechanical owner and migrate callers rather than extending player-/enemy-/hazard-specific legacy routes.
  - Measurement note (2026-12-13/14): type errors in PRs' own files caused ~half of failed PR CI runs → motivated `.githooks` pre-push `bun run lint`.

- 2026-12-15 — Merge conflict hotspot audit (280 conflicted merges, Dec 10–14):
  - ~1/3 of code conflicts were parallel PRs appending imports at the same spot → motivated `.gitattributes` + `scripts/merge-driver-imports.mjs`.
  - ~1/4 were one-line shared lists → motivated one-entry-per-line formatting and deriving lists from registries (`registry.actionIds()`).

- 2026-12-18 / 2026-12-19 — DNI omission without replacement & looser campaign-relevance threshold:
  - Existing DNI occurrences may be retained as inactive source records or omitted without substitution (never silently delete save data).
  - Exclude abilities unlikely to have a meaningful trigger or consequence in the campaigns as built, even if technically modelable.

- 2026-12-21 — Enemies spend dodge reactions only when they matter:
  - A game-run creature uses an AC reaction such as Nimble Dodge only when the bonus changes the attack's degree of success, not at the first opportunity. The published trigger is being targeted, so this is decided after the roll. Players still choose before the roll, as published.

## 2026-12-21 — Compile content offline and share runtime mechanics
Accepted for phased delivery via the [tracker](ENGINE_CONSOLIDATION_TRACKER.md). Maintaining 747 integration files and 24 runtime/review registries duplicates admission, UI, AI and test work for each entry. Freeze those patterns.

Compile the pinned Foundry archive into one Unified IR. General Rule Elements and mounted Effect items supply passive behavior. The native resolver executes actions with shared events and resource transactions. UI and AI read the same action metadata. Compile eligible mechanical prose beyond structured Foundry support, honoring whole and clause DNI first. Keep gaps explicit.

Replace per-entry approval with primitive contracts, schema and reference checks, then deterministic headless execution. Preserve working paths and unique regressions until replacement and campaign parity are demonstrated. Retire each replaced family immediately. This decision supersedes conflicting queues, rebuild holds and manual admission requirements.

## 2026-12-21 — Content work covers every character, not only the premade party
User-directed. Class, feat, deity and other build rules must work for any character a player can build. The premade party (Ezren, Kyra and the rest) and the Sessions 1–6 census measure progress; they never set scope. Implement from the full pinned source, test with characters beyond the premades, and report what is still unavailable to other builds. Do not defer work because only one premade uses it. DNI and campaign-relevance exclusions still apply.

## 2026-12-21 — Domain spell pairings may come from Archives of Nethys
User-approved exception to the pinned-source rule. The pinned archive has no domain-to-spell table, so which initial spell belongs to which domain may be read from [Archives of Nethys](https://2e.aonprd.com). The spell itself must be a pinned record, referenced by stable ID, and DNI still applies. The exception covers this pairing only. A domain whose spell is not pinned stays unavailable.

Superseded 2026-12-23: Foundry does have this table, in its Domains journal. It is now pinned as `data/pf2e-source/journal-domains.json`, matches every pairing taken from Archives of Nethys, and adds the advanced domain spells. No pairing is entered by hand any more.

## 2026-12-21 — Society boons, deity boons and deity curses are DNI
User-directed. Pathfinder Society boons (157) depend on organized-play slotting and deity boons (120) and curses (120) on a divine intercession. None is ever active by default, so each is recorded DNI by exact source ID with no replacement.

## 2026-12-21 — Unsupported subsystems and narrative content are DNI
User-directed. 1,046 exact source IDs are recorded DNI with no replacement, so later slices skip them. Whole groups: Kingmaker kingdom and army rules, adventure-specific actions, campaign effects, leftover boon effects, the influence, infiltration, hexploration and duel actions, mythic rules, vehicles and their archetypes, remaining rituals, deviant classifications, psychic duel feats, the Stamina variant, the Captain archetype, and unplaced unique, artifact, relic, cursed, intelligent and mythic items. The other 36 are individual feats, actions and spells.

Items already placed in a campaign or bound at runtime stay eligible, as do Resurrect, Reincarnate and the ancestry speech feats already in code. Creature abilities were not part of this review.

## 2026-12-21 — Creature abilities without encounter use are DNI, communication stays
User-directed. 835 embedded creature abilities are recorded DNI by exact source ID: delayed return after death, Mythic Point actions, covens, long-range sensing, wishes and contracts, place or faith bindings, lengthy crafting and rituals, planar, time and weather effects, disguise and personality flavor, physiology and ship-only actions.

Languages, telepathy and speech with animals or plants stay eligible because creatures can use them to communicate with allies in combat. Deep Breath (underwater breathing is modeled), passive mythic defenses, short-range senses, immunities and returns within rounds also stay eligible. Creature spells were not part of this review.

## 2026-12-21 — Player and creature communication is eligible again
User-directed. 21 earlier DNI entries that let characters or creatures communicate are removed from the register: Mindlink, Speak with Animals, Speak with Plants, eleven feats including Animal Empathy, Plant Empathy and Sign Language, Kinspeech, and six creature abilities. This supersedes the 2026-12-19 exclusion of Familiar's Language. Lifting DNI does not implement them. The Silent Whisper psychic is granted Mindlink again, and characters saved without it receive it at their next level-up.

Still DNI: speech with stones, objects or magic, long-distance or slow messages such as Sending and Dream Message, and Lesser Comprehension Elixir, which only reads text.

The grants omitted while these were DNI are back (2026-12-22): Voice of Nature offers Animal or Plant Empathy, the Lore mystery grants Mindlink, and Pharasma grants it through the Cleric dedication.

## 2026-12-22 — Rare worn items within normal scope are allowed
User-directed. Rare content stays DNI by default, but 38 rare worn items with ordinary bonuses are listed in `rareAllowed`. Rare items stay DNI when they are cursed, intelligent, or only work under a story requirement the game does not track; seven are recorded with that reason.

## 2026-12-24 — OGL content is allowed unless ORC content replaces or contradicts it
User-directed: "allow OGL content globally where it does not conflict or get replaced by ORC content." This ends the ORC-only equipment catalog. The rule is the license and the two lists in `scripts/equipment-admission.mjs`:

- Replaced: 62 OGL items whose effect an ORC item took over, each paired with that item. Foundry's Remaster Changes journal names some; the rest were matched by text.
- Removed rule: 17 OGL items that cannot work without alignment or the old spell schools.

A leftover drawback, name or trait from the old rules does not exclude an item. The "remastered" flag is no longer required to craft, buy formulas for, or choose an item, or to learn a spell, retrain or take a bonus skill feat. Ten spells that ORC spells replaced are left out of every spell list, character creation included (`src/lib/compendium/legacySpells.ts`); characters who have one keep it. DNI, including rare by default, applies to OGL content as before.

Admission is the end of the OGL work for now (user, same day): automating OGL-only content comes after all eligible ORC content.

Creatures: the generator accepts either license, but its three source books are all ORC, so the roster is unchanged. Adding older bestiaries is a separate choice of books.

## 2026-12-24 — Summoning and story oils are DNI
User-directed. Serpent Oil (5), Beetle Gel (2), Oil of Dynamism (2), Oil of Ownership (3), Oil of Corpse Restoration and Obfuscation Oil are recorded DNI by exact source ID with no replacement. Other summoning content stays eligible.

## 2026-12-26 — Results open where the player taps
User-directed. Content opened by a tap draws over the current screen with `Sheet`, and a tap's result shows with `TapNotice` (`src/components/Sheet.tsx`). Do not render it elsewhere on the page or scroll the player to it. A section that expands directly under its own heading, and a choice that redraws the panel next to it, may stay in the page.

## 2026-12-26 — The battle map keeps its buttons off the squares
User-directed: "Move some buttons off the combat map" and make dragging, zooming and picking squares smoother.

- Buttons: recap, objectives and the view controls sit in one bar under the map (`CombatBoardMapBar.tsx`), and their panels open upward from it. What stays on the map is the slim target card, short-lived results, and the prompt for whatever is being aimed or decided. The old Actions menu on the target card is gone; it only repeated the dock's tabs.
- Camera: `useTacticalCamera.ts` paints pan and zoom straight onto the map's layers. Never put the live pan or zoom in React state: it redraws every square on each finger movement. `tilePx` catches up once the camera is still. Anything that must follow the map registers with `boardLayerRef` or `watchCamera`.
- Squares: the tilted plane around the paper must not take pointer events. It lies at the paper's own depth, so browsers gave it taps meant for squares.

## 2026-12-26 — More low-level feats are DNI
User-directed: "Everything you suggested or asked about should be DNI except Inspired Memory". 45 general, skill and ancestry feats up to level 5 joined `content-dni.json`.

- Sign Language is now DNI. Other communication content stays eligible, as decided on 2026-12-21.
- A background is DNI when a feat it always grants is DNI (user, same day). 70 published backgrounds joined the list, among them Street Urchin and Animal Whisperer. `query-dni.mjs --add-entry` records them along with the feat (`scripts/dni-backgrounds.mjs`), and `dni-rechoice.test.ts` fails if one is missing. A background that lets the player choose among feats stays while another choice is left.
- Seelah is a War Orphan now: the same boosts and Thievery training as Street Urchin, with Underworld Lore and Dirty Trick. Characters already saved with one of these backgrounds keep it.

## 2026-12-26 — Kits come with the skills that use them
User-directed: offer characters the relevant kits when they gain a skill that uses one, and add them to existing saves once.

- `src/lib/skillKits.ts` is the one table of skills and kits. The builder's skills step and the level-up editor offer a kit for each newly trained skill. Kits the game asks for (Healer's, Repair and Thieves' Toolkits) start ticked and are free; the Artisan's Toolkit and Disguise Kit are offered unticked because nothing in play needs them. A 15 gp starting budget ticks nothing and charges the printed price.
- Existing saves: `campaigns/skillKitUpdate.ts` hands out the missing kits once, recorded by `CampaignState.skillKitsAdded`. It waits while a fight is saved, because a combat checkpoint compares what its characters carry. A kit sold later stays gone.
- A kit that would leave its owner Encumbered goes into the backpack.

## 2026-12-28 — Enemies try the skill actions they are good enough for
User-directed: enemies should use skill actions, and fixed "level + N" Athletics cutoffs were far too tight at low levels.

- `enemyThirdActionHooks.ts` lets a creature Trip, Grapple, Shove, Disarm, Demoralize, Feint or Hide with at least even odds against the standard DC of its own level (`levelBasedDC`). Do not bring back fixed offsets: skills outgrow level, so an offset that suits level 6 shuts out nearly everything below level 3.
- Trip is worth more for each ally beside the target. Take Cover keeps its full worth only for a shooter ending its turn.
- Animals Demoralize, Feint, Grapple and Hide too (`chooseAnimalSkillAction`), as an occasional choice beside biting. Demoralize counts the -4 for sharing no language; Demoralize and Feint need one chance in four, Grapple and Hide even odds. An unlisted skill is rolled untrained, so most animals without Intimidation or Deception do not qualify. Mindless creatures and swarms never do this.

## 2026-12-29 — Live AI allowed in named areas
- The user asked for campaigns run by a live AI Dungeon Master, and for the offline rule to allow live AI in parts of the game that are explicitly listed.
- `scripts/live-ai-allowed.json` is that list. `scripts/check-no-live-ai.mjs` keeps live AI inside it, requires each area to load only behind its build flag, and refuses service keys everywhere. With `--built` it confirms an ordinary build contains none of it.
- The rest of the game, and every ordinary build, stays offline.

## 2027-01-02 — All core backgrounds
- User: "Add all the core backgrounds." Read as the 63 of Player Core and Player Core 2. Nine are DNI, so 54 are in, and `tests/backgrounds.test.ts` holds each row to the pinned source.
- A choice that the book leaves to the player is asked for (`backgroundIssue`), never filled in. A choice that it gives to the GM (Haunted's skill, Amnesiac's third boost) is the player's in the builder, which says so.
- Pathfinder Hopeful still takes any boost, though its source says Constitution or Intelligence: the recommended drafts rely on it.
- Still the GM's to play: the Haunted entity's offer of +1 and its fear, and what Royalty's influence achieves. Fey's Fortune does not reach puzzles, story contests, Live DM scenes or class feats that roll their own skill check.

## 2027-01-02 — Ancestry disguises, divination and object tricks are DNI
User-directed, from the possible DNI batch of [the ancestry priority list](ANCESTRY_PRIORITY.md). 27 ancestry feats of level 5 and 9 joined `content-dni.json`.

- Still to build: No Evidence, Cunning Hair, Hefting Shadow, Big Mouth, Solidarity, and Demolitionist, which must also work against walls.
- Built without their disguise or food clause: False Priest Form (cantrips, Recall Knowledge), Shore Gift (land Speed) and Azarketi Purification (saves against poison).

## 2027-01-02 — Backgrounds with new boost and skill pairings
- User: "Of the remaining backgrounds, add some that give unique stat/skill combinations. And anything from the Strength of Thousands AP."
- All five Strength of Thousands Player's Guide backgrounds are in, and Magaambya Academic with them. Teacher Ot is Teacher Osei here, as in the campaign (`published` keeps the book's name).
- Unsponsored offers Intimidation only: its Diplomacy option grants Group Impression, which is DNI.
- From other books, a background is added only for a pairing of boosts and trained skill that no other row has; `tests/backgrounds.test.ts` holds that. Passed over: rare ones, those with a special ability or standing bonus, and those that need Organized Play credit.

## 2027-01-02 — Lores come from one list and apply wherever knowledge is tested
- User: "better application of Lore skills. Reject them on picking if they are too broad compared to existing authored options (Undead exists, but Monsters is too broad), or have explicit options only to select. Look for relevant Lores any time you would be checking for knowledge or expertise."
- Every place a player picks a Lore offers `src/data/characterBuilder/loreSubjects.ts` (plus the deities) and nothing else. A new Lore named by a background, feat or adventure goes on that list. `BROAD_LORES` names what is too wide; older and imported characters keep theirs.
- A Lore fits a task by the task's own words (`loreApplies`): always to learn something with Arcana, Nature, Occultism, Religion or Society, and for hands-on Crafting, Medicine or Survival only where the subject is that trade. It lowers the DC by 2. An author's `alternateLore` keeps its own DC.
- Written scenes, dialogue, puzzles, infiltration, Influence discovery and Live DM checks and hazards all use it. In a fight, creature traits decide as before, and kinds without a trait (Canine, Insect) go by the published creature.

## 2027-01-02 — Markdown is written for agents
User: ".md files etc." do not have to be human-readable; token-optimize them on that basis. Rules and exceptions: AGENTS.md "Markdown is for agents". Frequently read docs were rewritten, other active docs had only formatting stripped, `docs/archive/` was left alone. Earlier wording: `git show bf6d21a:<path>`.
