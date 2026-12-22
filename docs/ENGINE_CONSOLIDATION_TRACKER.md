# Engine consolidation tracker

Read [AGENTS](../AGENTS.md) and [recovery index](../WORK_IN_PROGRESS.md). Check main and open PRs before taking one slice in order. Update this page in every overhaul PR. Record measured deltas, exclusions and pending checks. Keep diagnostic reports out of Git.

## North-Star Metrics Dashboard

Baseline 2026-12-21 on main `1dd3db2`. Current column tracks the latest slice. A dash means no comparable measurement.

| Metric | Baseline | Current | Target |
| --- | --- | --- | --- |
| Sessions 1–6 automated / partial / manual | 701 / 216 / 590 | 725 / 234 / 548 (1.3 checkpoint 2) | No eligible gaps |
| Eligible automated / eligible occurrences | 701/1,483 (47.27%) | 725/1,483 (48.89%) | 100% |
| Core L0–4 equipment, legacy [Dec 20 table](CORE_LOW_LEVEL_EQUIPMENT_CENSUS.md) | 213/360 (59.2%) | 213/360 (59.2%) | Recheck after migration |
| L1–5 feats / R0–3 spells compiled + verified | — / — | 4/2,400 / 0/945 (`fuzz-compiled-content.ts`) | 100% eligible each |
| L−1–5 bestiary fully playable | — | 0/2,876 from compiled entries | All eligible mechanics |
| Automated Beyond Foundry | 0 | 0 | Verified prose actions or triggers |
| Integration files (TS + MJS) | 747 | 747 | <50 |
| Runtime + reviewed JSON | 24 (18 + 6) | 24 (18 + 6) | 0, ≤1 override |
| Tests / scripts / docs / workflows | 652 / 267 / 190 / 14 | 652 / 267 / 191 / 14 | Preserve distinct checks |
| CI wall, [#1165 ready run](https://github.com/drag0nblad3/pf2edm/actions/runs/50721419235) | 335.55 s | [90.25 s (#1167, docs)](https://github.com/drag0nblad3/pf2edm/actions/runs/50850526648) | 120–300 s |
| Lint wall / peak RSS | 26.53 s / 5.65 GiB | 13.54 s / 2.53 GiB cold, 0.46 s / 38.45 MiB warm | Reduce both |

- Run `bun run census`. Use raw counts (1,507), then exclude 24 whole DNI occurrences from numerator and denominator. Retain mixed entries. Legacy coverage differs from IR verification. The equipment snapshot excludes 206 non-mechanical and 16 DNI items from 582.
- Slice 3.2 must establish eligible catalog denominators and exercise complete entries before reporting verification rates. Count distinct verified source IDs with prose-derived actions or triggers once. No Unified IR shards exist at baseline.
- Count tracked files recursively with `git ls-files` under the indicated directories. Includes fixtures, archive and helpers. Baseline includes 300 `.test.*` files, 249 script sources (mjs/ts/py), 178 Markdown docs and 746 integration TS files. Match compendium basenames against `runtime-*.json` and `reviewed-*.json`.
- CI spans earliest to latest successful job log timestamps in the CI workflow, excluding queue and separate gate. Compare like scopes only. The docs run predates the build change and ran fewer jobs.
- Linux x64, Bun 1.5.0 and TS 7.0.2. Single isolated runs of `bun run lint`, monotonic elapsed and child max RSS. Baseline 5,926,508 KiB. Slice 0.2 empty cache 2,654,556 KiB, unchanged repeat 39,368 KiB. See [verification](../VERIFICATION.md#typescript-scalability).

## Phase & Slice Checklist

Use todo, in_progress, done or blocked. Done denotes delivered scope. Check required ci-passed on the PR head before merge.

| Slice ID | Phase | Scope & Owned Paths | Status | PR / Head SHA | Unlocks / Deletions | Verification Observed |
| --- | --- | --- | --- | --- | --- | --- |
| 0.1 | Governance | Root Markdown and docs/ | done | [#1167](https://github.com/drag0nblad3/pf2edm/pull/1167) | One queue, one plan archived | Lint, offline check, 95 tests passed, 1 opt-in skipped, 93 links, census Δ0 |
| 0.2 | Build | tsconfig*, package.json, compendium declarations | done | [#1168](https://github.com/drag0nblad3/pf2edm/pull/1168) | Six JSON inputs isolated, four projects plus tests | Build, compendium tests, downstream diagnostics, Δ0 census |
| 1.1 | Rules | rules/core expressions and roll context | done | [#1170](https://github.com/drag0nblad3/pf2edm/pull/1170) (supersedes #1169) | Safe brackets, clamp and common options for rolls and defenses; three ad hoc level-formula switches now share one evaluator | Lint, context and numeric contracts, owned grants/admission, ancestry catalog, bestiary runtime, full Strike suite, census Δ0 (701/216/590) |
| 1.2 | Rules | core/ruleRegistry.ts and consumers | done | [#1171](https://github.com/drag0nblad3/pf2edm/pull/1171) | Formula values and slugs, defenses with exceptions, Immunity, every degree shape, AdjustModifier, Note. Closed level-formula admission sets removed. Owned admission 68 → 69 sources (Unyielding Force). Toggles and dice formulas deferred | Lint, registry and owned-pipeline contracts, inherited checks, admission, context, statistics, full Strike suite, census Δ0 (701/216/590) |
| 1.3 | Rules | core preparation and ownership | blocked | [#1172](https://github.com/drag0nblad3/pf2edm/pull/1172) merged (shapes 1–2) | Saved-sheet choices, recursive grants, class-feature and action targets; Rest deferred by the user 2026-12-21; see "What is left in 1.3" | Lint, owned admission with choice-grant cases, acquisition and grant suites, census-test, census 725/234/548 |
| 1.4 | Rules | rules/effects and clocks | blocked | [#1182](https://github.com/drag0nblad3/pf2edm/pull/1182), rest deferred by the user 2026-12-21 | Mount and expire effect UUIDs on actors and tiles | `effect-item-mount.test.ts`, lint |
| 2.1 | IR | core/contracts.ts, schema, resolver and effects | done | checkpoints 1–2 | One validated CompiledEntry pipeline | `compiled-entry.test.ts`, `effect-item-mount.test.ts`, lint |
| 2.2 | IR | rules event dispatch | in_progress | [#1191](https://github.com/drag0nblad3/pf2edm/pull/1191), checkpoints 1–2 | Reactive Strike, Stand Still, Disrupt Prey and Ferocity live from `compiled-entries.json`. Left: Shield Block, Nimble Dodge, Reactive Shield, talismans, snares, Grab/Knockdown/Push | `entry-triggers.test.ts`, `compile-entries.test.ts`, full Strike, movement and monster suites, lint |
| 2.3 | IR | rules transactions and inventory | in_progress | [#1194](https://github.com/drag0nblad3/pf2edm/pull/1194), checkpoints 1–2 | Reaction, frequency and single-use item payment live for Ferocity and healing potions. Left: per-turn pools, multi-use copies, charges, elixirs and other consumables, poisons, ammo riders | `entry-triggers.test.ts`, `rules-dying-state.test.ts`, full Strike suite, lint |
| 2.4 | IR | components, enemy planner and appraisal | todo | — | Cards, previews and generic utility scoring | — |
| 3.1 | Compiler | scripts/compile-entries.ts, scripts/foundry-unified-compiler.mjs, compendium shards | in_progress | [#1186](https://github.com/drag0nblad3/pf2edm/pull/1186), [#1187](https://github.com/drag0nblad3/pf2edm/pull/1187), [#1188](https://github.com/drag0nblad3/pf2edm/pull/1188), [#1189](https://github.com/drag0nblad3/pf2edm/pull/1189), checkpoint 5 | DNI first, AST, links, one ir-overrides.json. Supplies entries to 2.2 and 2.3 | `compile-entries.test.ts`, two identical full-archive runs, lint |
| 3.2 | Compiler | scripts/fuzz-compiled-content.ts, fuzz-passive-rules.ts, fuzz-reaction-entries.ts and tests | in_progress | checkpoints 1–4 | Verify references, legal debits and state changes per entry | Full archive on two seeds with no contradiction, `fuzz-compiled-content.test.ts` with mutations, lint |
| 3.3 | Compiler | scripts/extract-prose-ir.mjs | todo | — | Scan DNI, validate prose against source, replay arena | — |
| 4.1 | Retirement | integration and equipment data | todo | — | Equipment and consumables | — |
| 4.2 | Retirement | spellcasting and spell data | todo | — | Spells and effects | — |
| 4.3 | Retirement | combat, enemy AI and creature data | todo | — | Monster hooks and abilities | — |
| 4.4 | Retirement | integration and character data | todo | — | Feats, features, archetypes and ancestry | — |
| 4.5 | Retirement | tests, scripts, docs, .github/workflows | todo | — | Consolidate checks, preserve regressions and nightly sweep | — |

## Unified IR & Engine Primitive Readiness Matrix

Baseline reflects general support in core RuleRegistry. Specialized adapters may already work.

| Capability | Current boundary | Slice |
| --- | --- | --- |
| Formula evaluator / roll-option tags | `resolveFoundryFormula` and `projectNativeRollOptions` in core; admission still closed per consumer until 1.2 | 1.1 done |
| FlatModifier / DamageDice | FlatModifier takes literal, formula or bracket values and a slug. DamageDice shapes unchanged | 1.2 done; dice formulas with 2.x consumers |
| Resistance / Weakness / Immunity | Formula values, exceptions and doubleVs in the registry. Immunity handler feeds packet defenses. Owned admission still takes only level formulas and damage-type immunities | 1.2 done |
| AdjustDegreeOfSuccess / AdjustModifier | Every Foundry degree shift and fixed result. AdjustModifier settles against sibling slugged modifiers in the statistic stack | 1.2 done |
| EphemeralEffect / RollOption / Note | Note handler emits scoped notes with outcome filters but has no roll-card consumer yet. Toggleable RollOption still needs a player prompt | 1.2 partial; notes UI and toggles in 2.4 |
| GrantItem / ChoiceSet | Owner-aware acquisition in `ownedChoiceGrants.ts` + `ownedAcquisition`: saved-sheet ChoiceSet selections (static candidate lists in the owned inventory), selected and actor-flag GrantItems, class-feature targets, whole-target recursion. Action-pack grants and deity/proficiency choices pending | 1.3 in progress |
| ItemAlteration / Strike / ActiveEffectLike | First two outside registry, narrow actor properties | 1.3 |
| Effect item lifecycle | `effects/effectItems.ts` mounts literal FlatModifier spell effects by ID; other rule kinds, other packs, tiles and a gameplay caller pending | 1.4 |
| Action pipeline / trigger bus / resource ledger | Native primitives and transactions exist, unified subscriptions and payments pending | 2.1–2.3 |
| Self-describing UI/AI bridge | Manual cards and scoring hooks | 2.4 |
| Offline compiler / headless fuzzer | Every entry checked against its source; reaction Strikes run in the live engine; other effects need a harness | 3.1–3.3 |

## Strangler Retirement Ledger

Mark active → migrated → deleted. Require schema, headless and campaign parity before switching callers. Delete in the migration PR or immediate follow-up. Split rows when state differs. Registry names omit .json.

| Wave | Legacy families | Compendium registries | State |
| --- | --- | --- | --- |
| 4.1 | worn*, activations, affix, poison, ammo and weapon adapters | `runtime-worn-*`, `reviewed-item-spell-activations` | active |
| 4.2 | basicTimedBuffSpells and spell adapters | `primitive-spell-actions`, `runtime-spell-save-rules`, `reviewed-direct-save-admission`, `reviewed-restricted-spell-sources` | active |
| 4.3 | wisp*, wrigglingRush, enemyThirdActionHooks and creature adapters | `runtime-monster-*`, `runtime-creature-action-rules`, `reviewed-enemy-*` | active |
| 4.4 | ancestryActions*, bard*, witch*, wrestler*, boardClassActions, abilityGreenlight | `primitive-feat-actions`, `runtime-feat-rules`, `runtime-*-feat-rules`, `runtime-class-grants`, `runtime-owned-statistic-rules`, `runtime-strike-rider-rules`, `reviewed-formula-grants` | active |

## Active Handoff Block

**0.2 complete** on `build/typed-compendium-projects`. All original TS and JS inputs retained. Six large JSON imports use declarations. All 1,507 campaign entries matched and no files retired. Check #1168 for final CI and merge status.

**1.2 complete** on `claude/project-thread-tjq0mp`. New handlers live in `core/ruleValueHandlers.ts`. Owned statistic routes share `ownedValueFacts.ts`, which supplies the owner's level and skill ranks and admits only formulas that read them. AdjustModifier targets only sibling slugs of the same source. A Note-only source stays blocked (`unbound-element-consumer`) because a note never satisfies text coverage. Campaign census unchanged: the remaining Session 1–6 feat blockers need options or native consumers (`inflicts:controlled`, trap origin, toggles, Treat Wounds and Identify Magic notes), not handler shapes.

**Active 1.3, checkpoint 1 (shape 2 done in code).** `scripts/build-owned-rule-inventory.mjs` now writes `choiceCandidates`: the published option list of every ChoiceSet whose filter is a plain conjunction of item type, level, trait, tag or category (61 occurrences). `src/lib/rules/imports/ownedChoiceGrants.ts` reads each selection only from the saved sheet (`subclass`, `wizardThesis` or specials, builder `slot` on feats, linked identities), never auto-picks, and resolves `{item|flags.system.rulesSelections.*}`, `{actor|flags.system.<class>.*}` and pinned `classfeatures` UUIDs. `ownedAcquisition` in `ownedRuleAdmission.ts` admits a root whose grant targets are sheet identities or whole admitted sources, routes edges through the registry GrantItem handler, and `defaultOwnedRules` makes granted targets owned. Implicit class edges resolve against the whole sheet (`inspectImplicitClassFeatures` context) and count as bound when `isNativeAcquisitionRoot`. Filters may use not/or/nor/and and the class-trait interpolation (one list per class, key `#class:<trait>`); actor options such as `feature:*` never admit a candidate. Party result at level 1: Arcane School, Arcane Thesis, Doctrine, First Doctrine and Natural Ambition (slot `Natural Ambition`) admitted; Rogue's Racket blocked on Thief (`grant-target-blocked`: finesse Dex damage needs 2.x Strike facts, Thievery rank upgrade needs a sheet-rank binding). Test: `tests/owned-choice-grants.cases.ts` (in `owned-rule-admission.test.ts`).

Text coverage (`scripts/owned-text-coverage.mjs`): ChoiceSet claims choose/select clauses, selected or flagged GrantItem claims gain-benefit and gain-a-feat clauses; Doctrine and First Doctrine are covered, Arcane School keeps its curriculum sentence and Natural Ambition a flavor sentence. Draft PR [#1172](https://github.com/drag0nblad3/pf2edm/pull/1172).

Census at `f8713cd`: 713/234/560 (Δ +12 automated, +18 partial, −30 manual; Doctrine and First Doctrine automated, Arcane School, Arcane Thesis and Natural Ambition partial on text coverage).

**Checkpoint 2 (shape 1).** Action-pack GrantItems resolve (`actionNames` in the owned inventory, `actions:` targets in the registry). An action target is never admitted by itself (`grant-action-probe-required`); `inspectImplicitClassFeatures` lists it as `grantedActions` and the census credits it only by execution: Cast a Spell when one of the character's spells settles in the spell probes, Drain Bonded Item by `probeBondedRecall` in `spellbookGreenlight.ts` (no recall before a spent preparation, recall without touching slots, none after the bond is used). Census at checkpoint 2: 725/234/548 (Δ from baseline +24 automated, +18 partial, −42 manual; Wizard Spellcasting and Arcane Bond automated in sessions 1–6).

**Shape 3 survey (2026-12-21, no code).** Every remaining source is a value ChoiceSet (literal choices with actor predicates, or a `system.details.*` path) feeding an actor value, and each has a curated native owner that would have to read the rule instead:
- Divine Font: `choices` heal/harm predicated on `deity:primary:font:*`, only effect `rollOption: divine-font`. Saved selection is `spellcasters[].fontSpell`, but Kyra's sheet has no `fontAcquisition`, so the deity predicate cannot be verified (needs a deity catalog with fonts; today only `reviewed-restricted-spell-sources.json` deity examples). Native owner: `fontChoice.ts` and preparation font slots. Text coverage would still be partial (slot counts by level).
- Armor Proficiency: forced choice by pre-feat ranks (`defense:<cat>:rank:0`), then ActiveEffectLike `system.proficiencies.defenses.{selection}.rank` with `ternary(gte(@actor.level,13),2,1)`. The saved sheet only shows post-feat ranks; the pre-feat category comes from `reviewedArmorRanks.ts` (`classFeatureArmorRanks` at acquisition). Right fix: an armor-rank actor-value consumer in `ACTOR_VALUE_BINDINGS` that `reviewedArmorRanks.ts` calls, retiring its feat-name path (4.4 overlap).
- Domain Initiate: `choices: system.details.deities.domains`, selection = feat `extra` (Kyra: Fire), plus ActiveEffectLike `flags.system.soulWarden.featCount` (needs a grant-flag counter consumer or a closed "no reader owned" rule). Needs deity domains.
- Deity (Cleric): deity ChoiceSet with `itemType: deity` (deities pack not in the inventory), sanctification choice, ActorTraits, fist Strike and favored-weapon rank. Largest; needs deities pack, ActorTraits and Strike handlers.

Recommended order: add the deities pack (fonts, domains, favored weapon, sanctification) to the owned inventory build, then Divine Font and Domain Initiate selections, then the armor-rank consumer. Census gain is small (Kyra only) and these touch curated owners, so they fit best with 4.4. Survey notes for shapes 1–2 kept below.

**Checkpoint 3 (any deity).** Scope is every buildable character, not the premade party. The owned inventory now carries `deities`: all 458 pinned deities and pantheons that grant a font. Cleric font, domain, deity spells, skill, favored weapon and sanctification, and the champion deity table, read it instead of hand tables; the 23 earlier deities are unchanged. 371 are offered. The other 87 are withheld because a favored weapon is missing from the builder's weapon catalog. Still open for any cleric: those weapons, initial spells for domains such as repose, glyph, decay, sorrow, vigil and void, and reading Divine Font / Domain Initiate from their rule elements. [#1174](https://github.com/drag0nblad3/pf2edm/pull/1174); census Δ0 (725/234/548), since the premade party's deity was already supported.

**Checkpoint 4 (favored weapons).** `battle-axe` now matches `battleaxe`, and uncommon simple or martial favored weapons are starting choices for that deity's champions and clerics (`favoredOnly`; the cleric's Font pick sets `clericDeityId`). Deities offered 371 → 393. The 65 still withheld need natural attacks, advanced-weapon training, firearms with starting ammunition, weapons with no ordinary projection (free-hand, bola and similar), or records absent from the equipment archive.

**Checkpoint 5 (deity spell ranks).** Clerics now list every deity-granted spell with a native slot-spell entry, so level 5 gets rank 3 grants; higher ranks wait for slots. Blocked: initial spells for 24 domains (repose, glyph, decay, sorrow, vigil, void and others). The pinned archive has no domain-to-spell table, so this needs an approved source.

**Checkpoint 6 (domain spells).** With the approved exception in DECISIONS, 23 more domains have their initial spell for clerics and champions. Delirium stays unavailable because its spell is not pinned.

**Checkpoint 7 (ItemAlteration survey).** Among level 1–5 feats and features made only of ItemAlteration rules, weapon die increases, weapon trait additions and dying recovery DC changes already had native handling except Murderous Thorns, now added. Deadly Simplicity is applied with the cleric deity benefits. Not surveyed in this checkpoint: action descriptions, spell tags and trait additions without an item type.

**Checkpoint 8 (handheld favored weapons).** Gauntlet, spiked gauntlet, sword cane and frying pan (common, open to everyone) and tekko-kagi (uncommon, that deity only) are now starting weapons. Free-hand and concealable are accepted on PC Strikes because neither changes Strike math; the app treats such a weapon as occupying the hand. Deities offered 393 → 407.

**Checkpoint 9 (all listed favored weapons).** A cleric is now trained in every weapon the deity lists, not only the first. Jaws and claw count as natural unarmed attacks, so a deity pairing one with a catalog weapon is offered; Warpriest raises a d4 natural favored attack to d6. Deities offered 407 → 429. No pinned deity has only a natural favored weapon.

**What is left in 1.3 and what each waits on (2026-12-21).**
- Rogue's Racket (Thief): finesse Dex damage needs the 2.x Strike facts, and the Thievery upgrade needs a sheet-rank binding.
- Divine Font and Domain Initiate read from their rule elements, and the Armor Proficiency rank consumer: each replaces a curated owner, so the checkpoint survey above puts them with 4.4.
- The remaining deities need weapon mechanics the builder lacks (tearing, modular, thrown melee and sling weapons, firearm ammunition, advanced-weapon training) or a weapon record.
- Delirium's domain spell is not pinned.

**Active 1.4, checkpoint 1 (2026-12-21).** `scripts/build-effect-item-inventory.mjs` lists the 33 pinned spell Effect items (32 after DNI) whose rules are only literal typed FlatModifiers on a mappable duration. `rules/effects/effectItems.ts` turns one into a compiled effect (DNI checked against its spell), so apply, expiry and removal use the existing lifecycle. Nothing in play calls it yet, so census is unaffected. Before a caller does, check each effect's prose for mechanics its rules do not carry. Of 553 spell effects, 428 use other rule kinds; 72 rules also need predicates. `basicTimedBuffSpells.ts` already applies six of the listed spells (Protection, Tailwind, Fleet Step, Athletic Rush, Magic Hide, Musical Accompaniment), so a caller must replace that owner's rows, not add a second route.

**Active 2.1, checkpoint 1 (2026-12-21).** `CompiledEntry`, its triggers and resources are in `core/contracts.ts`; `core/compiledEntryValidation.ts` checks schema, source ownership and internal references. Effect items now compile to entries and mount through the shared FlatModifier handler. Checkpoint 2: `RuleRegistry.registerEntries` publishes entry actions, all or none, and refuses an automated entry with an unreadable rule. 2.1 is done: entries validate, their rules collect and their actions run through the shared resolver. Not in 2.1: executing triggers (2.2) and resources (2.3), producing entries from the archive (3.1), and any gameplay caller.

**Active 2.2, checkpoint 1 (2026-12-21).** `core/entryTriggers.ts` binds an entry's automatic triggers to `LifecycleDispatch`. Reaction and free-action triggers are bound separately and offered through the shared reaction driver. Checkpoint 2 supplies the first gameplay owner.

**2.2 checkpoint 2 (2026-12-21).** Reactive Strike, Stand Still and Disrupt Prey are played from their compiled entries. `bun scripts/compile-entries.ts --runtime` writes `compiled-entries.json`: every ability or item that stands on its own (not embedded in one stat block) and whose offered reaction or item use compiled in full. CI's `--check` fails if it is stale. `legacyReactiveStrike.ts` supplies the `triggerOptions` facts from the board, evaluates the compiled predicates and reads what a critical hit disrupts. `compiledReactions` in `actionGrants.ts` joins an owned action to its entry, so class, feat, archetype and stat-block owners share one rule. Deleted: `REACTION_STRIKE_PROFILES` and the Reactive Strike branch of `matchReactionTrigger`. Execution, reach, payment and choice IDs are unchanged, so saves keep working.
- To move another reaction over: make its Trigger and effect text compile, rerun `--runtime`, add its row to `compiledReactions`, give its effect a harness and run `fuzz-compiled-content.ts --certify`, bind its effect types, delete its adapter.

**Active 2.3, checkpoint 1 (2026-12-21).** `resolution/entryPayment.ts` pays a compiled action's published costs, all or none, from ledgers that already exist and are saved: daily uses in `daily.classFeatureDailyUses` (pool ID, once per use, cleared at daily preparations), timed uses as a deadline in `daily.actionReadyAt`, round and encounter uses in `abilityResources`. `CompiledResource` gained `round` and `turn` recovery, so compiled pools went from 3,124 to 3,845 (3,769 after the #1192 exclusions). Refused rather than skipped: per-turn pools (the clock has no turn identity), timed pools with more than one use, item uses (`never`), and ordinary action costs, which stay with the action pipeline.
- First consumer: `effects/survivalReaction.ts` offers and pays Ferocity from its compiled entry. Orc Ferocity moved off its name-keyed use (an older save's spent use still counts), and Ferocity Mimicry (`feats:P10KdjTbRcgXG0JM`, Wild Mimic) now works in play for any ancestry. The builder lists it with its dedication but reports its story prerequisite (having met such a creature) as unresolved. Monster Ferocity is unchanged.
- To move another once-per-period ability over: compile it, then replace its own check and debit with `entryPaymentIssue` and `payEntryAction`. The remaining `daily.ancestryUses` and `classFeatureDailyUses` callers are the queue.
- Checkpoint 2 (single-use items). `resolution/itemUses.ts` is now the one debit of consumable stock: `spendItemUse` replaced all 12 hand-written ones and refuses a missing, ambiguous or empty stack. `entryPayment.ts` pays a `never` pool with one copy of the exact item; `actionsPaid` marks an action cost the action pipeline already took.
- Activate lines compile through `scripts/entry-activation-grammar.mjs`: 917 consumables have their action cost, traits and one use per copy. Longer activations, scrolls, Strike activations and lines that carry a Trigger stay as text.
- The five healing potions compile in full and are played from their entry (`compiledDrink`): healing, activation and debit. They certify as automated (3.2: 15 → 20 verified), checked by `scripts/fuzz-item-entries.ts` over held, stock, action, reach and missing-HP cases. Other drinks still bind from catalog text.
- Next in 2.3: elixirs of life (healing plus a timed save bonus that must agree with `timedConsumableDefinitions.ts`), then oils and the remaining drinks, then per-turn pools. Unmerged branch `claude/slice-23-entry-resources` (`24026c1`) maps `never` pools onto `ownedSpecialResources`; item stock now covers single-use items, so retire it or keep it for multi-use copies only.

2.2 continued:
- Still on `matchReactionTrigger`: Nimble Dodge and Reactive Shield (their Requirements lines) and Shield Block (its Trigger lists damage types in parentheses).

**Active 3.1, checkpoint 1 (2026-12-21).** Taken before the rest of 2.2 and 2.3 because both need compiled entries. `scripts/compile-entries.ts` turns the pinned archive into validated entries: 59,468 sources, 21,391 partial, 36,681 uncompiled, 1,396 DNI, none automated. It yields 19,836 action shells with costs and traits, 3,124 resource pools and 78 entries with triggers, including Reactive Strike, Stand Still, Disrupt Prey, Reactive Shield and Orc Ferocity. No shard is committed and no gameplay code reads one, so census is unaffected.
- For 2.2: evaluate triggers with the `triggerOptions` names. Superseded by 2.2 checkpoint 2.
- For 2.3: pools recover daily, never, after seconds, or each round, turn or encounter. An action's frequency cost names its pool's ID.
- Checkpoint 2: `scripts/entry-effects-grammar.mjs` compiles an ability only when every sentence is understood or listed as exact flavor in `ir-overrides.json`. 23 reaction Strikes compile in full (Reactive Strike, Attack of Opportunity, Stand Still, Disrupt Prey) and are offered by `entryReactionBindings`. Entries stay `partial` until 3.2 verifies execution.
- Checkpoint 3: `scripts/literal-passive-rules.mjs` (shared with the effect-item inventory) compiles unconditional literal FlatModifier, Resistance and Weakness rules of passive feats, features, heritages and gear, each confirmed by a real `RuleRegistry.collect`. 316 rules in 278 entries. Whether an item is worn, held or invested stays with its owner. Rules with predicates, formulas, linked slugs or unsupported statistics (HP, swim Speed) stay unresolved.
- User decision (2026-12-21): all 157 Pathfinder Society boons, 120 deity boons and 120 deity curses are DNI. Archive totals are now 21,655 partial, 36,021 uncompiled and 1,792 DNI.
- Checkpoint 4: the same passive rules now compile with predicates and with level or skill-rank formulas: 1,487 rules in 701 entries (1,102 conditional, 104 formula). A predicate compiles only when `nativeOptionDomain` in `core/nativeRollOptions.ts` lists every option. An option may be negated only in a closed domain (conditions, armor and weapon category, cover, proficiency, flanking), because a missing option would read as false. Formulas are checked at levels 1–20 and every rank. Archive totals: 22,078 partial, 35,598 uncompiled, 1,792 DNI.
- Most common options still missing: `self:effect:*`, `feature:*`, `playing`, bare effect traits (`visual`, `poison`), `inflicts:*`, `self:shield:raised`. Armor and weapon potency formulas need item rune facts.
- Checkpoint 5: creature triggers. `asSelf` reads a creature's own name as "you" (whole name, "the" plus its last words, or a proper first name). Entries with triggers 78 → 404; fully compiled abilities 23 → 53, adding Nimble Dodge for 29 creatures. A Foundry toggle plus modifier compiles only when the effect sentence states the same bonus. New names for the 2.2 owner: `damageTypeOption`, `naturalReachOption` and `actorDistanceFact` (`core/triggerOptions.mjs`), which must be present whenever such a trigger is evaluated.
- Player Nimble Dodge still waits on its "not encumbered" requirement sentence.
- Next in 3.1: Requirements sentences, more effect sentences, then DamageDice, Note and AdjustDegreeOfSuccess rules. Creature Ferocity, Shield Block and Grab point to `@Localize` glossary text that the archive does not carry.

**Active 3.2, checkpoint 1 (2026-12-21).** `bun scripts/fuzz-compiled-content.ts [--seed n]` checks the whole archive in about 20 seconds and runs in the existing CI step. Failures (compiler, engine and source disagree) exit 1. Gaps (nothing could run it) are counted by reason and never pass.
- Every entry: names, action cost, traits, pool sizes, pool debits, effect order and trigger names are read again from the source. Every manual action is refused by the shared resolver before anything is paid.
- Passive rules: 1,401 rules in 671 entries agree with a separate reader of the raw rule, over option sets, levels and ranks. This proves the registry result, not that a live owner applies it.
- Executable actions: 60 (5 of them item uses). Eight reaction Strikes run through `dispatchCombatAction` for an owner whose own sheet or stat block grants them. Offers, reaction debit, multiple attack penalty, damage, disruption and saved-window resume are all compared with the entry.
- Verified: 7 since checkpoint 2 (Reactive Strike as action and feat, Stand Still, Disrupt Prey, and the Valkyrie, Hārakasura and Einherji Reactive Strikes). The eighth, Monster Hunter, needs its greataxe critical specialization on a native reaction Strike.
- Other gaps: 38 abilities belong to creatures outside the runtime bestiary (14 Strikes, 24 AC reactions); one Stand Still variant that disrupts any action has no live route.
- Eligible catalogs (not DNI): L1–5 feats 2,400, R0–3 spells 945, L−1–5 creatures 2,876, L0–4 items 1,824. Non-mechanical items are still counted. A creature counts once, with all its embedded abilities.
- Checkpoint 2: Stand ends with the `action.stationary-move-window` effect (`stationaryMoveReactions.ts`), which opens `action.completed` on the shared reaction driver. It never disrupts, because the move is over. The board Strike now runs only for a reactor whose Strike the resolver cannot run; the window event names those reactors. A Stand nobody can react to keeps its old receipt.
- Checkpoint 3: `fuzz-survival-entries.ts` verifies Orc Ferocity and Ferocity Mimicry (9 verified in all). `fuzz-compiled-content.ts --certify` writes `compiled-entries.json` with status `automated`, and only for entries that same run verified; a live entry it cannot verify stops the build. CI runs `--check`. After changing what compiles, run `compile-entries.ts --runtime` first, because the live engine reads that file while it is being verified.
- Checkpoint 4: `entryDefenseReactions.ts` plays a creature's own AC reaction (Nimble Dodge and any future one) from its embedded compiled entry. The game spends it only when it changes the attack's degree (user, 2026-12-21), so it is offered after the final roll, in the shared degree window; whether the creature saw its attacker is taken from before the roll. Live and verified for the 6 creatures the bestiary can place; 15 entries verified in all. Attack rolls outside that window (spell attacks, the legacy board Strike) do not offer it. Player Nimble Dodge still uses `matchReactionTrigger` because of its encumbrance requirement.
- Next: 3.3 (prose extraction), or more effect sentences in 3.1, since only 20 abilities and items compile completely enough to verify. A new effect type needs a harness here before its entries can be verified. `thrallCommands.ts` still refuses a thrall's stationary move while a reaction threatens it.

**Active 1.3** (survey checkpoint, no code yet). Campaign GrantItem/ChoiceSet blockers: 14 sources, about 82 occurrences. They come in three shapes.

1. GrantItem of an `actionspf2e` item (Wizard Spellcasting → Cast a Spell, Arcane Bond → Drain Bonded Item). `translateOwnedGrant` accepts only `feats-srd`. Add exact-UUID resolution for actions and class-features packs. The owned inventory has no `actions:` records, so admission cannot read a target's rules. Census credit comes only from `ownedActionProbe(defense, edge.id)`: a probe row in `partyDefenseGreenlight.ts` whose `grantPath` contains the class feature. Drain Bonded Item is native only in `restTracking.ts` (exploration), and Cast a Spell is the native spellcasting route. Each needs a probe row before it can count.
2. ChoiceSet flag plus GrantItem `{item|flags.system.rulesSelections.<flag>}` or `{actor|flags.system.<class>.<flag>}` (Arcane School, Arcane Thesis, Doctrine, First/Second Doctrine, Rogue's Racket, Natural Ambition). Read the selection only from the saved sheet (`playerSubclass`, `playerSpecials`, feats). Never auto-pick. A missing choice stays blocked and is prompted at build time. Then expand the chosen class feature with `grantGraph.expandGrantGraph` from the owned-rule inventory. That replaces the curated `runtime-class-grants.json` path, which retires in 4.4.
3. ChoiceSet predicated on deity or proficiency, with ActiveEffectLike actor paths (Divine Font, Deity, Domain Initiate, Armor Proficiency). These need actor-path consumers (deity font, armor proficiency rank) in the `ACTOR_VALUE_BINDINGS` table in `ownedRuleAdmission.ts`.

Start with shape 2 (six sources at 6 occurrences each). Toggleable RollOption prompts and the roll-card Note consumer belong with 2.4. Foundry dice formulas (`@weapon.system.damage.dice`) need the 2.x Strike damage facts.
