# Where the Foundry mechanics live (2026-12-08)

Read this before deciding that a mechanic "has no Foundry data". Everything below is in the pinned archive `data/pf2e-source/` (revision in `manifest.json`), one JSON document per line; embedded items of an actor are in its `items` array, other children carry `parentId`. Foundry's game code is not vendored: sparse-clone `src/module/` from `foundryvtt/pf2e` at the manifest revision when needed.

An earlier count looked only at `system.rules` on the owned item itself and badly undercounted. Check all of the places below.

## 1. Rule elements on the item (`system.rules`)
- Feats: 2,567 of 6,486 carry rule elements; 496 use only types the core `RuleRegistry` handles. Adding ItemAlteration, ActiveEffectLike, GrantItem or Note unlocks 514 / 256 / 254 / 178 more feats for which it is the only missing type.
- ActiveEffectLike writes an actor data path. It runs by default through a table of paths that have a native consumer (`ACTOR_VALUE_BINDINGS` in `src/lib/rules/imports/ownedRuleAdmission.ts`, plus `translateVitalityRule`), never by evaluating the path. Bound today: `flanking.offGuardable` = `@actor.level` (Deny Advantage), `dying.recoveryDC` subtract (Toughness), `flanking.canGangUp` add `true` (Gang Up, both owner and ally sides). Of 782 inventory sources with ActiveEffectLike, 6 run; 211 more are blocked only by an unbound path. The largest families are `system.skills.*.rank` (62; sheet skill totals are imported, so a rank consumer must recompute totals rather than double-count), `familiarAbilities.value` (24) and class/archetype `flags.system.*` counters with no engine reader. Add a row only together with its consumer and an in-play test.
- Creatures: action items embedded in each NPC's `items`. `scripts/build-runtime-creature-action-rules.mjs` projects every bestiary creature action item whose rule elements are all supported into `src/data/compendium/runtime-creature-action-rules.json` (default-on, no review list).

## 2. Effect items (linked, not owned)
Packs `spell-effects-001.jsonl` (553 items, 549 with rules), `feat-effects-001.jsonl` (878 / 845), `equipment-effects-001.jsonl` (773 / 771), `bestiary-effects-001.jsonl` (720 / 711), `other-effects-001.jsonl`, `campaign-effects-001.jsonl` and `conditions-001.jsonl` (43 conditions). A spell, feat or ability reaches them through `system.selfEffect` or an `@UUID[Compendium.pf2e.<pack>.Item.<id>]` link in its description. The effect item's rules are the mechanics; the linking item often has none of its own. `scripts/foundry-shape.mjs` already resolves both link forms.

## 3. Inline enrichers in `system.description.value`
- `@Check[type:...|dc:...|basic:true]`: the save or check and its DC.
- `@Damage[formula[type]]`: damage, including persistent and splash.
- `@Template[type:burst|distance:...]`: the area.
- `@UUID[...conditionitems...]{Frightened 2}`: a condition with its value, usually inside a degree-of-success paragraph (Critical Success / Success / Failure / Critical Failure).
Counts: spells 2,036 (786 with a structured `system.defense.save`, 547 with structured `system.damage`, 781 with condition links, 464 with effect links); feats 6,486 (1,175 condition links, 614 `@Check`, 392 `@Damage`, 256 `@Template`); actions 592.
In Foundry these are click-to-apply buttons for a person. Here they are inputs to the engine; one generic reader turns them into resolver actions (AGENTS.md plan step 3). Do not translate per item.
- **Creature save abilities:** `scripts/extract-prose-ir.mjs` reads a bestiary action item's `@Check` save, `@Damage`, `@Template`, recharge macro, frequency, temporary immunity, "creatures that fail" clause and Critical Success/Success/Failure/Critical Failure paragraphs with condition links. Every sentence must be consumed by a recognized clause, otherwise the whole item stays uncompiled with a named reason (requirements, triggers, lingering areas, forced movement, afflictions, random tables, linked effect items, traits without engine semantics). `compile-entries.ts` emits it as a `save.activity` effect; `fuzz-save-entries.ts` verifies it, and play reads the certified entry from `compiled-entries.json`. Runtime binds by placement compendium root plus ability name or slug, never by prose.

## 4. Standard abilities and actions
- `bestiary-ability-glossary-srd-001.jsonl` and `bestiary-family-ability-glossary-001.jsonl`: Grab, Knockdown, Ferocity, Wavesense, Tremorsense, Telepathy, Swarm Mind and similar. **Text only**: no rule elements and no inline links.
- `static-lang-en.json`: Foundry's English language file, verbatim. `PF2E.NPC.Abilities.Glossary` holds the remaster text behind the `@Localize` links in stat blocks (Grab, Knockdown, Push, Shield Block, Ferocity, Reactive Strike, ...). Read it through `archiveGlossary` in `scripts/compile-entries.ts`. The older copies of these abilities in the glossary pack above have pre-remaster wording.
- `actions-001.jsonl`: basic and skill actions (Reactive Strike, Grapple, Trip, Shove, Escape, Raise a Shield, Seek, Aid, Demoralize, ...). Mostly text, some links.
- Foundry code `src/module/system/action-macros/` (`athletics/grapple.ts`, `trip.ts`, `shove.ts`, `disarm.ts`, `reposition.ts`, `basic/`, ...): builds the check with the right modifiers and DC and attaches per-degree **notes**; it does not apply Grabbed, Prone and so on. Only `basic/stand.ts` and `basic/drop-prone.ts` toggle a condition. There is no Foundry code for Grab, Knockdown, Ferocity or Reactive Strike. These are written once in our engine and reused.

## 5. Campaign enemies to Foundry creatures
Authored statblocks carry `compendiumId`, the pinned NPC root (66 of 86 campaign enemies). The census (`scripts/campaign-census-enemy.mjs`, `foundryAction`) matches each authored ability to the action item of the same name on that creature: all 224 abilities on compendium-sourced enemies match. Their blocker names how machine-readable the match is: `foundry-action:rules-not-run` (28), `rules-and-links` (24), `inline-links` (81) and `prose` (91, 38 distinct, mostly the glossary abilities above). Four of the prose ones are innate spells (Prestidigitation, Speak with Animals, Translocate, One with Stone) and run from the `spells` pack. The 17 abilities on custom enemies have no Foundry source.

## 6. Known Foundry data defects
Some heightening entries use damage IDs that do not match the base damage (Boomerang Shot), and some spells lack a base damage entry (Flame Wisp). A generic converter must handle these, via a small correction list, before regenerating `spells.json` (plan step 4, undecided).
