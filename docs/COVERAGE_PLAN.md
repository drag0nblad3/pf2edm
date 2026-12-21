# Coverage plan: campaign to green, then level ≤ 8

> Historical plan. The [engine consolidation tracker](ENGINE_CONSOLIDATION_TRACKER.md) supersedes all instructions below.

Status: user-directed plan (2026-12-08). Execution mechanics live in the [rules wiring pipeline](RULES_WIRING_PIPELINE.md). Serves the [AGENTS.md top priority](../AGENTS.md#2-stage-1-execution-order). Measured by the [campaign census](CAMPAIGN_CENSUS.md) and the [level ≤ 8 feat audit](FEAT_AUDIT_LEVEL_8.md). Numbers are at main `75f1021e` plus [#408](https://github.com/drag0nblad3/pf2edm/pull/408). Recompute before relying on them.

## Where we stand

| Measure | Automated | Partial | Manual | Total |
|---|---:|---:|---:|---:|
| Campaign census (occurrences, sessions 1–6) | 150 | 39 | 906 | 1,095 |
| Level ≤ 8 feats and features (catalog, unique) | 20 | 31 | 4,402 | 4,453 |

The campaign is small once repeated occurrences collapse into unique sources:

| Campaign scope | Unique sources not automated |
|---|---:|
| Feats and features: blocked by admission | 32 |
| Feats and features: no rule elements of their own (mechanics in linked effects, inline rolls or description text) | 19 |
| Feats and features: no exact source link | 8 |
| Spells | 25 |
| Items | 17 |
| Enemy roots (with 147 non-Strike abilities: 133 manual-typed, 89 passive) | 39 |
| Enemy Strikes not greenlit | 40 occurrences |
| Hazards | 6 |

That is roughly 190 unique things for a fully automated campaign, against about 4,450 feats and features alone in the level ≤ 8 catalog. **The campaign comes first. Catalog-wide handler work is justified only by what it unlocks in the census.**

## Principles

1. **On by default.** Anything whose route is proven turns on without per-item review (AGENTS.md rule 1).
2. **Proven by execution, not by inspection.** A source is automated only when a probe runs it through the native engine from production state and observes the expected effect. Strikes already work this way (`strikeGreenlightIssues`).
3. **Full automation is the end state.** Nothing may require GM adjudication or lack automation. Text the engine does not encode is a blocker until encoded (`scripts/owned-text-coverage.mjs`). Mechanics that cannot fit the paradigm are marked by the [integrability scan](INTEGRABILITY_SCAN.md) and then redesigned as an automatable alternative or removed (user direction, 2026-12-08).
4. **One status per source.** A source's status comes from one registry the census reads, not from separate evidence files, curated catalogs and reports that drift apart.
5. **Turning off is a regression.** CI posts the census delta and fails when an automated occurrence stops being automated.

## Phase 0: make the status true (first, small, high leverage)

Several campaign sources already run natively but the census cannot see it: for example Shield Block and Reactive Shield windows, Reactive Strike, Sneak Attack and Vicious Swing in the atomic Strike path. The census only recognizes registry admission, so these count as manual.

- **0.1 Native capability registry.** One module maps compendium ID to its native route, the probe that executes it, and the test file. Existing native implementations register themselves there. The census treats a source as automated when its probe passes and its text is covered by rule elements plus the native route's declared claims. `scripts/player-automation-evidence.json` becomes generated output, not a hand-edited gate.
- **0.2 Execution probes for feats.** Apply each admitted or registered feat to the real party member at their campaign level, then assert that the statistic, Strike or reaction actually changes. This is the feat equivalent of the Strike greenlight.
- **0.3 Integrability triage (replaces the earlier "assisted" idea; prompts are not an end state).** The [integrability scan](INTEGRABILITY_SCAN.md) marks mechanics that cannot be automated as written. Campaign hits are triaged first: Grease, Recognize Spell, Ageless Patience and Communal Crafting need a fixed house rule; two enemy abilities (Rejuvenation, Arcane Watch) are likely out of model. Each outcome is recorded in `src/data/compendium/integrability-decisions.json` as `alternative`, `remove`, `not-integrable` or `integrable`.
- **0.4 Link the 8 unlinked campaign features** (Darkvision, Sneak Attack (1d6), Thief Racket, Divine Font variants and so on) to exact source IDs, so they enter admission at all.

Expected effect: an honest jump in campaign automated and assisted counts with almost no new mechanics. **Exit:** every native implementation the campaign uses is either probed and counted, or listed with the reason it is not.

## Phase 1: campaign feats and features (about 59 unique)

Order by census occurrences unlocked:

| Route | Campaign sources |
|---|---|
| Native activation consumer for owned actions/reactions (registry `owned-source-activation`) | Reactive Strike, Vicious Swing, Reach Spell, Conceal Spell, Recognize Spell, Explosive Arrival |
| GrantItem from class-feature packs, plus spellcasting grants | Wizard Spellcasting, Arcane Bond, First/Second Doctrine, Doctrine, Arcane School/Thesis, Rogue's Racket, Shield Block target |
| ChoiceSet bound to the sheet's recorded choice | Divine Font, Domain Initiate, Deity, Fighter Weapon Mastery, Arcane School |
| ActiveEffectLike skill/proficiency rank (`upgrade`, idempotent with the sheet base) | Toughness, Gang Up, Fast Recovery, Domain Initiate, Perception/Reflex Expertise |
| Notes → assisted prompts | Continual Recovery, Ward Medic, Assured Identification |
| Natively implemented feats without own rule elements | Battle Medicine, Sudden Charge, Intimidating Strike/Glare, Cat Fall, Mobility, Reactive Shield, Quick Identification and others |
| Text-coverage gaps | Bravery (Frightened reduction on every condition path), Clever Improviser (untrained skill actions) |

Each handler is proven by handler tests, published samples and an execution probe on a campaign character. It then turns on every catalog item that needed only it.

## Phase 2: spells (25 unique)

Heal, Bless, Force Barrage, Shield, Fear, Slow, Fireball, Lightning Bolt, Electric Arc, Ignition, Acid Grip, Breathe Fire, Fire Ray, Chilling Darkness, Ash Cloud, Grease, Heroism, Runic Weapon, Restoration, Dispel Magic, Light, Vitality Lash, Animated Assault, Summon Construct and Force Bolt.

Group by primitive (attack roll, basic save plus damage, area, buff effect, condition effect, healing, summon), not by spell. Add an execution greenlight per spell: cast from the real caster at the campaign rank against a probe target, then assert the resolver completes and the expected receipt appears. Spells whose route already exists (vitality, compiled Bless/Bane, atomic direct saves) should turn on in the first pass. Summons and Dispel Magic come last.

## Phase 3: enemies (39 roots, 147 abilities, 6 hazards)

- **Strikes:** fix the 14 execution rejections (held or carried weapon state at encounter start, thrown stock, reload), then the 20 unsupported traits (bombs, wands, firearms, slings) and the 7 on-hit riders (Grab and disease jaws, vines, waterfall).
- **Abilities:** the same greenlight pattern, executed from the spawned creature: passive (89), area (10), debuff (6), then the 133 manual-typed abilities, grouped by primitive.
- **Review domains** (statblock, AI, persistence, source note): replace the default `review` status with checks. Statblock is generated from the pinned creature and compared field by field. AI is a seeded smoke turn that must take only native actions. Persistence is a checkpoint save, reload and continue.
- **Hazards:** six, each with an execution probe for trigger, check and outcome.

## Phase 4: items (17 unique)

Weapons and armor through the existing native Strike/AC paths with item-source linking. Consumables (Minor Healing Potion, Minor Elixir of Life, scrolls) through spell and healing primitives. Toolkits, Spellbook and Wayfinder as assisted or out of scope with a reason.

## Phase 5: catalog level ≤ 8

Only after the campaign census is green or assisted. Use [FEAT_AUDIT_LEVEL_8.md](FEAT_AUDIT_LEVEL_8.md) blocker counts. The largest generic levers are skill and proficiency rank (604 sources), ItemAlteration (385), ChoiceSet (323), GrantItem packs (322) and non-passive lifecycle (279). Of the 2,249 sources without their own rule elements, 261 carry rules in linked Foundry effect items and 291 use inline roll macros; both can be bound from the archive. The 1,697 that are description text only in Foundry need native encodings (see below).

## Guards

- CI census delta on every PR, failing on turned-off occurrences (`scripts/campaign-census-delta.mjs`).
- Text coverage for every admitted source. Execution probes for every automated source.
- Probes, coverage and census read the same functions as runtime admission, never a parallel copy.

## Alternatives considered

**A. Keep re-implementing Foundry rule elements one translator at a time (current approach).** It is sound and fail-closed, but throughput is low: about 20 of 4,453 sources at level ≤ 8 after substantial infrastructure. Foundry also encodes only part of most feats, so even a complete rule-element engine reaches a ceiling.

**B. Reuse the Foundry pf2e system's own rule-element and statistic code headlessly.** It would get exact Foundry semantics for modifiers, roll options and predicates without re-deriving them. Costs: a Foundry document-model shim, coupling to upstream releases, and the same ceiling for text-only mechanics. The license of the system code needs checking before any use. Worth a time-boxed spike on statistic preparation only.

**C. Generated encodings for text-only sources.** Draft declarative primitive specs (the composition contract's format) for sources with no or partial rule data, in batches. Generation is cheap; the gates make it safe: text coverage, execution probes, census delta and sampled human review. Nothing is admitted on generation alone.

**D. Assisted tier as a first-class outcome.** Rejected (2026-12-08): the goal is full automation. Content that cannot be automated gets an alternative version or is removed, guided by the integrability scan.

**Recommendation:** campaign scope first (Phases 0–4), integrability triage (Phase 0.3), C for content authoring and for drafting alternative versions of needs-ruling content, with B as a spike only. Generation multiplies authoring throughput; the existing gates provide the safety.
