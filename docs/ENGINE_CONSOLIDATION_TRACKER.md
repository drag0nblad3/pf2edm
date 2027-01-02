# Engine consolidation tracker
Check main and open PRs, take one slice in order. Every overhaul PR updates this page: measured deltas, exclusions, pending checks. No diagnostic reports in Git. Live DM status: docs/LIVE_DM_PLAN.md. Older, fuller wording of finished rows: `git show bf6d21a:docs/ENGINE_CONSOLIDATION_TRACKER.md`.

## North-Star Metrics Dashboard
Baseline 2026-12-21, main `1dd3db2`. Current = latest slice. — = no comparable measurement.

|Metric|Baseline|Current|Target|
|-|-|-|-|
|Sessions 1–6 automated/partial/manual|701/216/590|732/242/565 (#1385, base f2ce502)|No eligible gaps|
|Eligible automated/eligible|701/1,483 (47.27%)|732/1,517 (48.25%)|100%|
|Core L0–4 equipment (Dec 20 table, CORE_LOW_LEVEL_EQUIPMENT_CENSUS.md)|213/360 (59.2%)|same|Recheck after migration|
|L1–5 feats / R0–3 spells compiled + verified|—|14/2,407 / 44/948 (`fuzz-compiled-content.ts`)|100% eligible each|
|L−1–5 bestiary fully playable|—|0/2,876 from compiled entries|All eligible mechanics|
|Automated beyond Foundry|0|from prose: 221 creature save activities (3.3), 98 constant abilities (3.1), 86 save auras, 57 Strike series, 27 critical recharges (4.3)|Verified prose actions or triggers|
|Integration files (TS + MJS)|747|851|<50|
|Runtime + reviewed JSON|24 (18 + 6)|20|0, ≤1 override|
|Tests/scripts/docs/workflows|652/267/190/14|746/362/195/12|Preserve distinct checks|
|CI wall|335.55 s (#1165 ready run 50721419235)|90.25 s (#1167 docs run 50850526648)|120–300 s|
|Lint wall / peak RSS|26.53 s / 5.65 GiB|cold 13.54 s / 2.53 GiB, warm 0.46 s / 38.45 MiB|Reduce both|

- `bun run census`: raw counts (1,539 at #1385) minus whole DNI occurrences (22 at #1385) from numerator and denominator; keep mixed entries. Legacy coverage ≠ IR verification. Equipment snapshot excludes 206 non-mechanical and 16 DNI of 582.
- 3.2 must set eligible catalog denominators and exercise complete entries before reporting verification rates. Count distinct verified source IDs with prose-derived actions or triggers once. No Unified IR shards at baseline.
- Files: count tracked recursively with `git ls-files`, including fixtures, archive, helpers. Baseline = 300 `.test.*`, 249 script sources (mjs/ts/py), 178 Markdown docs, 746 integration TS. Compendium basenames match `runtime-*.json`, `reviewed-*.json`.
- CI wall = earliest to latest successful job log timestamp in the CI workflow, excluding queue and separate gate; compare like scopes only. The docs run predates the build change and ran fewer jobs.
- Lint: Linux x64, Bun 1.5.0, TS 7.0.2, single isolated runs, monotonic elapsed, child max RSS. Baseline 5,926,508 KiB; slice 0.2 empty cache 2,654,556 KiB, unchanged repeat 39,368 KiB. See VERIFICATION.md#typescript-scalability.

## Phase & Slice Checklist
Automated content first (user, 2026-12-22), every slice: all that shared code can run from Foundry's own data (rules on the entry, a linked effect, or damage/save/area tags) before content needing its own hand-written pattern or rule. Read linked data before writing a wording pattern.
OGL is low priority (user, 2026-12-24): admitted, but pick no slices, wording patterns or fixes for OGL-only content while eligible ORC content remains. OGL that starts working through shared code is welcome.
Status todo|in_progress|done|blocked; done = delivered scope. Check required ci-passed on PR head before merge.

Done:
- 0.1 Governance, root Markdown + docs/ (#1167)
- 0.2 Build: tsconfig*, package.json, compendium declarations; six JSON inputs isolated, four projects plus tests (#1168)
- 1.1 rules/core expressions, roll context; one shared level-formula evaluator (#1170, supersedes #1169)
- 1.2 core/ruleRegistry.ts + consumers: formula values and slugs, defenses with exceptions, Immunity, every degree shape, AdjustModifier, Note. Toggles and dice formulas deferred (#1171)
- 2.1 core/contracts.ts, schema, resolver, effects: one validated CompiledEntry pipeline (`compiled-entry.test.ts`)
- 2.4 UI/AI (#1256): combat/activityUtility.ts, effects/describeCompiled.ts. Cards, previews, utility scoring; creatures weigh save activities, spells, Strike combinations; every compiled effect describes itself; item, lent, impulse areas aimed on the map. Tests: `enemy-activity-utility.cases.ts`, `describe-compiled.test.ts`, `rules-item-activities`. Deliberate omissions: 2.4 handoff
- 3.1 Compiler: scripts/compile-entries.ts, foundry-unified-compiler.mjs, compendium shards (#1186–#1189, checkpoints 5–8). DNI first, AST, links, one ir-overrides.json. Text no owner plays yet stays listed as unresolved
- 3.2 scripts/fuzz-compiled-content.ts, fuzz-passive-rules.ts, fuzz-reaction-entries.ts: references, legal debits, state changes per entry; 1,179 executable entries accounted for, 232 verified
- 3.3 scripts/extract-prose-ir.mjs, fuzz-save-entries.ts: creature save activities live from `compiled-entries.json`; `runtime-monster-save-abilities.json` and builder deleted. Tests: `save-activity-entries.test.ts`. Abilities needing new engine rules: 3.3 handoff

In progress ("left" per slice; handoffs are in the log):
- 1.3 Core preparation, ownership (#1172 shapes 1–2, #1354 rank checkpoints 1–3, #1373 context choices, #1383 rank subfeatures, #1385 fixed save/perception ranks). Have: saved-sheet choices, recursive grants, class-feature and action targets, shared pinned rank upgrades/subfeatures, context-bound literal/actor-list choices. Checkpoint 1 census 732/234/541; checkpoint 2 rerun pending; checkpoint 3 suites and lint passed on compatible checkout; merged-head checks pending.
- 1.4 rules/effects, clocks (#1182; reopened by user 2026-12-22). Linked effects compile with the item/spell that applies them (`entry-linked-effect.ts`); separate effect list and mount deleted. Left: effects on tiles, rule kinds no live owner plays. Tests: `compile-entries.test.ts`, `fuzz-compiled-content.test.ts`.
- 2.2 Event dispatch (#1191, #1206, #1236, #1242; checkpoints 1–12). Live from `compiled-entries.json`: Reactive Strike, Stand Still, Disrupt Prey, Ferocity, Nimble Dodge, Reactive Shield, Shield Block (11 creatures too), Grab/Knockdown/Push, 21 talismans (18 weapon, 3 armor), 45 of 48 snares. Left: other talismans and shield bearers need rules of their own. Tests: `entry-triggers.test.ts`, `compile-entries.test.ts`, full Strike, movement, monster suites.
- 2.3 Transactions, inventory (#1194, #1197, #1206, #1243; checkpoints 1–17). Reaction, frequency, single-use payment live for Ferocity, healing potions, 5 healing oils, timed drinks (23 lend a breath or song), 15 injury poisons, 61 special ammunition, 11 area items, 13 spellguns, 4 mines, 2 cantrip decks; 61 creature venoms. Left: per-turn pools, multi-use copies, charges, other oils and consumables, poisons without a live delivery. Tests: `entry-triggers.test.ts`, `rules-dying-state.test.ts`, full Strike.
- 4.1 Equipment, consumables: integration + equipment data; rules/imports/worn*; scripts/entry-worn-*, fuzz-worn-entries.ts (#1240, #1244, checkpoints 1–10). Live from `compiled-entries.json`: worn bonuses, resistances, AC, Speeds, Lore, goggles, resonance, timed drinks, foods, retaliation potions, remedies, mutagens, bombs, light sources, property runes, activations of worn/held items, armor, tattoos, spellhearts. Both `runtime-worn-*` registries and builders deleted. Census 725/234/548. Left: 4.1 handoff.
- 4.2 Spells: spellcasting + spell data; compendium/{compiledSpells,actionCasts}.ts; scripts/entry-{spell-effect,spell-save,spell-casts,battle-form,battle-form-text,battle-form-table,spell-aura,spell-area,area-moves,spell-reaction}.ts; fuzz-{spell-entries,spell-saves,battle-forms,published-rules,spell-auras,spell-areas,holding-areas,moved-areas,reaction-spells}.ts; integration/{battleForms,compiledSpellAuras,reactionSpells}.ts; imports/{liveEffectRules,compiledSpellAreas}.ts (checkpoint 17). Live from `compiled-entries.json`: 49 spells that only grant a linked timed effect (7 to several creatures), 52 with one save against a creature or area (5 with a choice of actions), 22 leaving an area (6 movable), 6 auras, 6 reactions, 16 battle forms. Left: 4.2 handoff. Tests: every spell cast at every rank with mutations, basic spell suite.
- 4.3 Monsters: combat, enemy AI, creature data; imports/creatureRules.ts, integration/creatureSaveAuras.ts (#1250, checkpoint 3). 639 passive abilities, 86 save auras, 57 Strike series, 27 critical recharges play. Left: 4.3 handoff.
- 4.4 Characters: integration + character data; rules/imports/owned*Rules.ts, spellcasting/domainFeats.ts (#1267, checkpoint 10). Feats, features, heritages, archetypes, ancestry. Check bonuses, degree changes, Speeds, senses, defense DCs of owned feats/features play from their own rules. Left: 4.4 handoff. Tests: `owned-check-rules`, `owned-speed-rules` in `owned-rule-admission.test.ts`; every published predicate compared with printed text.
- 4.5 Tests, scripts, docs, workflows; fuzz-compiled-content.ts (#1254, checkpoint 1). Consolidate checks, preserve regressions and nightly sweep. Compiled content certified once per PR and nightly with other dice; every test file is run by something. Left: 4.5 handoff.

## Unified IR & Engine Primitive Readiness Matrix
Baseline = general support in core RuleRegistry; specialized adapters may already work.

- Formula evaluator / roll-option tags: `resolveFoundryFormula`, `projectNativeRollOptions` in core (1.1 done)
- FlatModifier / DamageDice: FlatModifier takes literal, formula or bracket value and a slug; DamageDice shapes unchanged (1.2 done; dice formulas with 2.x consumers)
- Resistance/Weakness/Immunity: formula values, exceptions, doubleVs; Immunity feeds packet defenses. Owned admission still only level formulas and damage-type immunities (1.2 done)
- AdjustDegreeOfSuccess / AdjustModifier: every Foundry shift and fixed result; AdjustModifier settles against sibling slugged modifiers in the statistic stack (1.2 done)
- EphemeralEffect / RollOption / Note: Note emits scoped notes with outcome filters, no roll-card consumer; stays unshown, reminder text only. Toggles belong to an action, so using it is the switch (4.4) (1.2 partial, 2.4)
- GrantItem / ChoiceSet: owner-aware acquisition in `ownedChoiceGrants.ts` + `ownedAcquisition`: saved-sheet ChoiceSet selections (static candidate lists in owned inventory), selected and actor-flag GrantItems, class-feature targets, whole-target recursion. Pending: action-pack grants, deity/proficiency choices (1.3)
- ItemAlteration / Strike / ActiveEffectLike: first two outside registry. Owned rank upgrades read exact pinned paths, ChoiceSet predicates, formulas from verified acquisition callers. Static rank compiler also reads proficiency subfeatures, including roots with empty rules. Context-bound value ChoiceSets use the same predicate evaluator. Other actor properties and rank consumers still narrow (1.3)
- Effect item lifecycle: `entry-linked-effect.ts` reads a linked effect's rules against the text that applies it, for consumables and spells. Pending: tiles, rule kinds without live owner (1.4)
- Action pipeline / trigger bus / resource ledger: native primitives and transactions exist; unified subscriptions and payments pending (2.1–2.3)
- UI/AI bridge: `describeCompiled.ts` cards, `activityUtility.ts` creature choices, both from compiled data (2.4 done)
- Offline compiler / headless fuzzer: every entry checked against source; every executable entry runs in the live engine or is counted against data or engine; new effect type without a harness fails CI (3.1–3.3)

## Strangler Retirement Ledger
active → migrated → deleted. Schema, headless and campaign parity before switching callers; delete in the migration PR or immediate follow-up. Split entries when state differs. Registry names omit .json.

Active:
- 4.1 other worn passives, affix, poison, ammo, weapon adapters
- 4.2 other basicTimedBuffSpells rows, spell adapters; `primitive-spell-actions`, `runtime-spell-save-rules`, `reviewed-direct-save-admission`, `reviewed-restricted-spell-sources`
- 4.3 wisp*, wrigglingRush, enemyThirdActionHooks, creature adapters; `runtime-monster-*`, `runtime-creature-action-rules`, `reviewed-enemy-*`
- 4.4 ancestryActions*, bard*, witch*, wrestler*, boardClassActions, abilityGreenlight; `primitive-feat-actions`, `runtime-feat-rules`, `runtime-*-feat-rules`, `runtime-class-grants`, `runtime-owned-statistic-rules`, `runtime-strike-rider-rules`, `reviewed-formula-grants`

Deleted (do not recreate):
- 2.2 hand-written Grab/Knockdown/Push glossary table and rows of `publishedManeuverSources.ts`, Wolf and Dire Wolf Knockdown rows
- 2.4 `saveActivityLabel`, `chooseItemActivity`, `freshlyRechargedBreath`, simulator's own order of enemy activities, coordinate prompts of kineticist impulses
- 3.3 `runtime-monster-save-abilities`
- 4.1 `runtime-worn-item-rules`, `runtime-worn-save-rules`, `staged-drakeheart-rules`, `reviewed-item-spell-activations`; worn resistance rows of `wornResistanceEquipment.ts`; `alchemistGoggles.ts`, aeon stone resonance table, `wornLoreModifiers.ts` profiles; hand-typed rows of `timedConsumableDefinitions.ts` (except mutagens), `retaliationPotions.ts`, `externalRemedyDefinitions.ts`, `propertyRuneCatalog.ts`; rows of `conditionCounteractDose.ts`, `reviewedMutagenProfiles.ts`, `temporaryMutagenSkillRules.ts`, `deadweightMutagenProfiles.ts`, energy profiles, Bestial dice, tincture source list; `bombAreaSaveProfiles.ts`, bomb rider and reviewed-clause lists of `alchemistClass.ts`, `consumableLightDefinitions.ts`; Fan Dancer item lists, `wornDailyActivations.ts`, item spell activations
- 4.2 `effect-item-inventory`, `effectItems.ts`, `compileLinkedCheckModifier`, `reviewedBlessSource.ts`; `basicTimedBuffSpells.ts` rows Heroism, Protection, Fleet Step, Tailwind, Athletic Rush, Embrace the Pit; Bless, Bane, Protective Wards rows in `spellRules.ts`; `primitive-spell-program-reviews`: 30 linked-effect records plus Frostbite, Chilling Spray, Tempest Touch, Distracting Decoy, Incendiary Ashes, Mud Pit, 500 Toads
- 4.3 `monsterContextChecks.ts`, creature readers in `monsterSaveModifiers.ts` and `lowLevelMonsterPassives.ts`, 21 rows of `publishedStrikeSeries.ts`, whole cohort table in `publishedCriticalRecharge.ts`
- 4.4 heritage saves, degree changes, Athletics, magic skill, Seek rows of `ancestryHeritageRules.ts`; `fearSuccess`; Instructive Strike row of `publishedStrikeVariants.ts`; and, in the Strike registry, context, resolver, requests, board, eligibility: Combat Grab, Snagging Strike, Intimidating Strike, Vicious Swing, Exacting Strike, Assisting Shot, Brutish Shove, Dragging Strike, Sleek Reposition, Lunge, United Assault, Combat Assessment, Hunter's Aim, Leech-Clip

## Active Handoff Block
Max 3, newest first. Older: docs/archive/ENGINE_CONSOLIDATION_HANDOFF_LOG.md.

### 4.3 Strength of Thousands Book 1 creatures batch 3 (2027-01-02, user: "Continue, larger batch please")
Compiled, wired, and fuzz-verified 6 live creature abilities across 5 shared capabilities via Unified IR (`compiled-entries.json` +6, `2500 -> 2506`): `So Many Lice` (Binji + Monster Core 2 creature via `creature.contact-save`), `Quick Lesson` (Takulu Ot via `creature.ally-check-bonus`), `Kneecapper` (Urbel via `creature.move-trip`), `Blood Draw` (Giant Tsetse Fly via `strike.followup-bleed`), and `Rubble Stride` (Gnagrif via `creature.rubble-stride`).
- Shared: `creature.contact-save` (`CONTACT_SAVE` / `settleContactSave` / `applyContactSave` in `criticalRecoil.ts`, wired into `strikeDamageCompletion.ts` and `strikeChanges.ts`); `creature.ally-check-bonus` (`ALLY_CHECK_BONUS` in `attackAid.ts` and `strikeDefensiveReactions.ts`); `creature.move-trip` (`MOVE_TRIP` / `MOVE_TRIP_CHANGE` in `movementDepartureReactions.ts` and `basicCombatState.ts`); `strike.followup-bleed` (`src/lib/rules/integration/followupBleed.ts`, wired into `basicCombatRegistry.ts`, `basicCombatResolver.ts`, `basicCombatState.ts`, `basicCombatActions.ts`); `creature.rubble-stride` (`ownsRubbleStride` in `monsterTerrain.ts`); descriptions in `describeCompiled.ts` and fuzzers in `fuzz-creature-strikes.ts` / `fuzz-compiled-content.ts`.
- Book 1 creatures now combat-complete: Binji, Takulu Ot, Urbel (in addition to Scrit, Silverfish Swarm, Giant Silverfish, Giant Mining Bee, Giant Worker Bee, and combat abilities of the 3 Constructs).
- Next: remaining Book 1 creatures — `Trample` (Giant Goliath Beetle), `Sleeping Sickness` + `Blood Scent` (Giant Tsetse Fly), `Unluck Aura` + `Lucky Stabs` + `Collateral Damage` (Pugwampi / Kurshkin), `Stomp Around` + `Soften Stone` + `Lurk` (Gnagrif), `Purple Pox` + `Emit Spores` + `Spore Pop` + `Spore Domination` (Umbo), `Entombing Grasp` + `Stone Spirit` (Stone Ghost), Spellskein forms/abilities, Anadi `Change Shape` / `Fate's Threads`, and Construct `Ridden Construct`.

### 4.3 Strength of Thousands Book 1 creatures slice 1–2 (2027-01-02, user: "Implement Strength of Thousands book one creatures that aren't done")
Compiled, wired, and fuzz-verified 7 creature abilities across 6 Book 1 creatures via Unified IR (`compiled-entries.json` +7): `Hammer Block` (Bramble Champion Construct via `creature.interpose`), `Critical Vulnerability` (Bramble Champion, Sicklehand, Shieldbearer Constructs via `creature.critical-vulnerability`), `Smoke Susceptibility` (Giant Mining Bee, Giant Worker Bee via `creature.smoke-susceptibility`), and `Wriggle` (Giant Silverfish via `reaction.check-modifier` with `stepAfter: true`). Recorded 5 confirmed campaign-irrelevant DNI exclusions (`Scrit: Smear Text`, `Scrit: Eat Book`, `Gnagrif: Eat Rocks`, `Gnagrif: Wrecker`, `Umbo: Telepathy 100 feet`).
- Shared: extended `readInterpose` for ally weapon-interpose reactions; `creature.critical-vulnerability` (`settleCriticalVulnerability` / `applyCriticalVulnerability` in `criticalRecoil.ts`, wired into `strikeDamageCompletion.ts` and `strikeChanges.ts`); `creature.smoke-susceptibility` (`applySmokeSusceptibility` in `nativeTurnBoundary.ts`, keeping `smokeVision.ts` free of integration cycles); `stepAfter` post-attack Step on `reaction.check-modifier` (`entry-effects-grammar.mjs`, `entry-triggers-grammar.mjs`, `planEntryDefenseStep` / `applyEntryDefenseStep` in `entryDefenseReactions.ts`, wired into `strikeWindows.ts`, `strikeDamageWindows.ts`, and `strikeChanges.ts`).
- Book 1 creatures now combat-complete: Scrit, Silverfish Swarm, Giant Silverfish, Giant Mining Bee, Giant Worker Bee, plus all combat abilities of Bramble Champion Construct, Shieldbearer Construct, and Sicklehand Construct (only `Ridden Construct` pilot note remains).

### Ancestry fixes found by the tracker check (2027-01-02, user: "Fix first")
Rules written but inert now work: Spell Survivor, Friendly Nudge, Noble Bloom, Elven Persistence, Know Your Own, Aeonbound, Internal Cohesion; light of Darklands Light, Firefly Sprite, Radiant Circuitry, Crystal Luminescence; terrain feats of Deep Orc, Roaming Minotaur, Stalker Minotaur; Wellspring Gnome's tradition on every gnome feat. Cases: `published-reactions`, `level1-ancestry-rules`, `live-dm-tavern`, `rules-recall-assurance`, `character-lifecycle`.
- Shared: damage kept from landing at all (`prevented` in `DamageSacrifice`, `protectorsSacrifice.ts`) beside damage taken for another; `killsOutright` in `survivalReaction.ts`; fixed result replacing a failed roll (`persistentNatural`), not a fortune effect; `ancestryNaturalLightRadii` feeds map lights; heritage gives a skill feat with a printed terrain via `TERRAIN_GIFTS`.
- Import cycle: `heritageChoices.ts` and `ancestryCombatPassives.ts` must not import `skillTrainingFeats.ts` or `ancestryHeritageRules.ts` (some test entry points fail "Cannot access 'damageId' before initialization"). Lists they need go in `src/data/characterBuilder/craftSpecialties.ts`.
- Left: Cat Nap needs temp HP carried from rest into a fight; Like a Roach needs downtime Subsist; a sprite's light cannot be put out; Elven Persistence not asked for Recall Knowledge, Hide, Sneak. Earlier characters keep old feats and traditions.
- Next: tracker check continues with Elf, Dwarf, Goblin, Halfling.
