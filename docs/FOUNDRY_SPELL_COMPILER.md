# Foundry structured spell compiler

The source is the same manifest-verified pinned archive as the Foundry content automation tool. Unlike a RuleElement-only census, this compiler reads all root spell documents and all separate spell-effect documents, even when a spell has no RuleElements.

## Upstream mechanics

At revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7:
- `packs/pf2e/spells/` stores damage component IDs, kinds, formulas, saves, casting times, targets, areas, traits, duration, heightening, and overlays.
- `packs/pf2e/spell-effects/` stores standalone effect documents with durations, badges/counters, and rule elements, often linked to the spell by a "Granted by" UUID or a forward reference.
- `src/module/item/spell/data.ts` defines SpellSystemSource and heightening/overlay schemas.
- `src/module/item/spell/document.ts` defines `loadVariant`, `getHeightenLayers`, `getDamage` and area scaling. Foundry merges one chosen override followed by the original spell's fixed heighten layers; interval scaling is per damage ID. The compiler reproduces only the supported literal subset, not the Foundry runtime.

Example: Bless has a separate effect with a one-minute duration, status attack modifier, aura and badge-scaled radius. Its rules are preserved alongside the linked spell rather than inferred from the title or description. Quench has explicit interval damage but requires ongoing area, target eligibility and Counteract handling; its structured damage is extracted without claiming automation.

## Commands

```sh
node scripts/foundry-spell-compiler.mjs
node scripts/foundry-spell-compiler.mjs --out spell-review.json
```

The report includes original spell mechanics, rank/overlay rows through rank 10, stable damage component IDs and literal scaled formulas, per-row blockers, proposed SpellCastVariant data, full fixed rank profile candidates, inline damage/check/template macros, outcome heading associations, forward and explicit reverse references, separate effect RuleElements and structured UUID edges. Name-based references remain review candidates; ambiguity is never silently resolved. Rank/overlay description changes have their own reference hints. Inline helpers are evidence, not an executable spell program.

The compiler handles bounded additive literal damage, simple fixed and interval heightening, nested JSON overrides, simple target geometry, basic saves, single-target attack and simple healing candidates. It refuses dynamic formulas, unsupported category/material modifiers, delete/dotted patch keys, complex targets, nonbasic outcomes, resource/requirement exceptions, special effects and variable costs that cannot be represented. It does not equate an arbitrary creature target to a hostile target without a review warning. A basic save does not prove there are no secondary effects.

For a reviewed spell, select explicit overlay modes (null for base). Each mode must produce valid rows at every rank; duplicate action costs and changed traits are rejected. The fingerprint includes the archived spell and directly linked effects.

```json
{"revision":"<report revision>","spells":[{"id":"<source ID>","fingerprint":"<source fingerprint>","modes":[null],"reviewed":true}]}
```

```sh
node scripts/foundry-spell-compiler.mjs --approvals spell-approvals.json --draft-out spell-draft.json
```

Draft records contain exact source identity, provenance, rankProfiles and effect links. No live catalog is overwritten or automatically enabled. The integration agent must review the entire RAW spell, all secondary effects and application triggers, target legality and runtime execution, and validate generated profiles with existing runtime tests. Explicit approvals must not be used for unsupported or conditional modes merely because their numerical row compiles. Secondary outcome, duration/recipient ownership, conditional same-cost variants, complex movement, summon and Counteract mechanics remain explicit follow-up.

The full archive and synthetic fixtures run in rules CI, which publishes the spell-review JSON next to the generic Foundry review report. No Foundry code is executed or copied into the runtime; no network access is required.


## Narrow outcome and target compiler

The outcome extension uses a whole-clause grammar for exactly four outcome paragraphs. Condition references must resolve to archived condition definitions, with exact condition names and explicit values for valued conditions. It handles unaffected targets, explicit half/full/double damage, supported linked conditions, and literal round or next-turn durations. A round-based duration uses the caster's start boundary (Player Core duration rule: https://roll20.net/compendium/pf2/Durations). Intrinsic recovery conditions retain their own recovery instead of receiving an invented timer. Unconsumed text, ambiguous links, additional actions, conditional branches, and unhandled effects reject the table. The rest of the spell's prose, including non-outcome clauses, still needs explicit review.

The target adapter accepts an explicit one-or-two or up-to-N creature declaration. A bare "N creatures" is not assumed to mean a minimum or maximum; for a fixed heightened row, an exact corroborating active "You can target up to N creatures" sentence can supply the bound. A hostile-only runtime target shape is still a review gate, not an assertion that the source spell forbids friendly targets.

Pinned examples: Fear's four linked conditions/outcomes and its rank-3 target-count change, Electric Arc's one-or-two targets and damage scaling, and Fireball's rank-specific damage. The full generated fixed-profile set is now materialized using the actual production rank-profile resolver in CI. These remain draft proposals, not enabled spell definitions. Complex outcomes, effect activation, linked auras, dynamic values and Counteract are still outside the compiler.
