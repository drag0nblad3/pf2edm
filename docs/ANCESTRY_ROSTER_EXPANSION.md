# Ancestry roster expansion

Source: bundled Foundry ancestry, heritage and ancestry-feature archive. The native catalog now exposes 54 ancestry records and 357 heritage records (339 linked and 18 versatile); existing reviewed option labels and initial defaults are retained. Rarity is shown, but access approval and unusual heritage prerequisites are still adjudicated. Base HP, land Speed, default size, attributes, languages, vision and traits are structured data. Choice-dependent size, special movement, alternate forms, hydration, physiology, innate feature effects and heritage abilities are not automatically certified. Base traits are projected for native characters only; no name-only imported stat modifications.

## Reviewed natural Strike projection

26 source records: 18 heritage strikes (4 previously implemented, 14 additional) and 8 ancestry feature strikes. The compiler pins exact source IDs, validates rule shape, retains legacy IDs and rejects unsupported predicates. Nagaji Fangs are excluded for Sacred Nagaji. Conditional transformations, arbitrary choices, item alterations and extra sibling effects remain manual. Ranged poison spines use Dexterity, no Strength damage, and source range increment. Non-finesse attacks use Strength. Tests cover source pairing, stats, ownership and excluded predicates. The remaining source-linked mechanics are explicitly not whole-entry verified.

## Regeneration and tests

Run `bun scripts/build-ancestry-catalog.mjs` and `bun scripts/build-ancestry-natural-strikes.mjs` after a source refresh; both support `--check`. The ancestry workflow includes both checks and a builder probe for all 54 ancestries. No new full automation certification is claimed.

## Fixed heritage passive projection

98 heritage records: 12 size overrides, 5 land Speed overrides, 12 HP overrides, 28 fixed skill grants, 29 reviewed feat inventory grants, and 32 resistance rules. Existing resistance cases are migrated, not counted as newly implemented. Duplicate training substitutions are permitted only for reviewed cases. Sturdy Skeleton Diehard uses the existing acquisition authority; Littlehorn Minotaur modifies its base horns. Granted feats are not automatically certified. Unmodeled choice requirements, secondary effects, special movement, gear resizing, and ancestry physiology remain review items. Regenerate with `bun scripts/build-heritage-passives.mjs`; CI checks the output.

## Final broad low-hanging batch

Added 10 innate-cantrip heritage acquisition paths (7 choice-based, 3 fixed), 11 additional scoped save modifier rows, three save-degree slices, four unconditional falling protections, Tailed Goblin Climb modifier and Cliffscale Lizardfolk degree upgrade. Source review: archived heritage description and exact FlatModifier/AdjustDegreeOfSuccess where available. The Chrysanthemum Leshy published poison effect corrects a source predicate typo. Sewer Rat alternate critical-failure upgrade when another protection applies, disease immunity, Dreaming Faun nightmare/dream context and rest bonus, other sibling effects and spell-specific execution remain unverified. No whole-entry promotion. The Fleet shadow regression now compares the observed base with the heritage land-Speed override instead of assuming every heritage inherits its base unchanged. After this batch return to original core ancestry integration/verification.

## Core ancestry follow-up

Dragon's Presence now feeds the actual targeted board skill resolver through a shared statistics boundary. Requires a real Demoralize Intimidation roll and eligible target level; the existing Assurance path remains separate. Regression cases compare the resolver totals, other actions/skills, higher-level targets and circumstance stacking. Further core work: Deception initiative/Harmlessly Cute, mental-duration choices/Unwavering Mien, Very Sneaky consecutive visibility, item-level Burn It! provenance and shared typed condition context. Broader ancestry physiology, transformations and new movement systems are deferred.

## Popular versatile heritages

Reviewed base trait additions for all 18 source versatile heritages, including mixed elf/orc traits, Dragonblood language and fear-save upgrade, geniekin access for Talos/Ardande/Suli, Dhampir void-healing projection at encounter creation, and Beastkin humanoid eligibility. Added four scaling Lore families, fixed skill/feat grants, five natural-attack slices, Moon/Virga May innate cantrips, scoped feat saves and vision, and nonstacking Nimble Hooves. These are partial slices, not complete feat certification. Beastkin transformation, Dragonblood exemplar and choice-bound attacks/resistance, Slag May material routing, alternate lineage features, language grants, Grimspawn authority, full void/vitality interactions outside the existing spell paths, and social/exploration actions remain to be reviewed. Priority is a judgment about common character options, not measured player popularity.

## Versatile choices and combat follow-up

Source-backed 40 draconic exemplar choices, lineage tradition/movement restrictions, explicit resistance and natural-attack selections. Validated choices stored on native sheets and projected into encounters. Draconic Resistance doubles against explicitly attributed dragon damage through the normal nonstacking IWR transition. Draconic Aspect and Bestial Manifestation use the native unarmed pipeline. Ghost Hunter adds target-aware magical/ghost-touch source facts to unmixed melee strikes; ranged and mixed packet provenance remain unsupported. Breath action/cooldown, form-changing, Elf Atavism, and death-trigger reactions are not complete. No full-entry certification.

Dragonblood breath now has a two-action board entry, exemplar-selected 15-foot cone/30-foot line, scaling d4 damage, basic save against the higher class/spell DC, shared area geometry/cover and 1d4-round recharge. A selected creature supplies aim direction, not an exclusive target; every creature in the area is affected. Regression tests cover geometry, friendly fire, resource debit, invalid ownership and recharge. This uses the existing legacy board save settlement, not an independently certified atomic reaction/hero point pipeline.

Beastkin now records a GM-approved inherent animal, starts in natural hybrid form, gains agile/finesse d4 jaws, and can spend one action to change between humanoid and hybrid form. Weapon readiness rejects hybrid-only attacks outside the hybrid form. Critter Shape, Quick Shape at initiative, animal-specific senses and larger battle forms remain separate unresolved feat mechanics. The ordinary form action is blocked by modeled conflicting polymorph conditions, but comprehensive polymorph ownership is still pending.

Elf Atavism now supports five reviewed inherited elf heritages (Cavern, Arctic, Desert, Seer, Whisper) without replacing the actual ancestry or versatile heritage; other options use an explicit manual choice. GM approval of physiology is required. Added Grimspawn Diehard authority tied to the acquired ancestry feat, Plumekith fall reduction, and Duskwalker weapon familiarity. Talos Detect Metal acquisition uses the existing innate spell interface; actual spell execution remains content-dependent. Remaining gaps include complex Elf Atavism choices, Beastkin critter and initiative transformations, Halo lighting/sustain, Duskwalker death reactions, other social/physiology and choice-dependent lineages, and full end-to-end import/advancement and checkpoint verification.

## Primary work queue

The remaining core and versatile work is tracked in [PRIMARY_ANCESTRY_ISSUES.md](PRIMARY_ANCESTRY_ISSUES.md). Use its acceptance gates instead of treating roster expansion or helper coverage as completion.
