# Agent F — import fidelity and translation inventory

Initial workstream: source preservation and explicit diagnostics, independent of Agent A's evolving execution contracts.

## Existing generator audit

| Source | Current projection loses or flattens | Required migration |
| --- | --- | --- |
| Feats | Rule elements and predicates, source UUID/ID, original structured prerequisites and frequency, enriched links | Stable source IDs, raw system fields, typed adapters |
| Spells | Rule elements, source damage IDs, full damage component fields, fixed-heightening non-damage overrides, overlays, original defense and target objects | Preserve source system and translate variant/heightening semantics |
| Familiar abilities and commander tactics | Rules, original trait sets (tactics), IDs and structured action details | Source records and shared action/trait translation |
| Equipment | Rule elements, fields outside stat whitelist, activation details and source links | Preserve source, then delegate equipment gating, rune and resource mechanics |
| NPCs | Actor ability modifiers, alternate speeds, conditional defenses, spellcasting entries, embedded item rules, unsupported strikes; projection notes some but not all | Preserve actor and embedded item systems even where runtime projection skips them |

These are observations from the current generator code, not a claim that all downstream runtime content lacks these mechanics.

## Source snapshot

`node scripts/build-pf2e-rule-sources.mjs <checkout>/packs/pf2e /tmp/pf2e-rule-sources.json`

Use the pinned revision exported by the bestiary builder; check out that revision before running. The snapshot records the expected revision, **not** a verified checkout SHA. Selected pack arguments are optional (default: the eight existing creature/rule/equipment packs). This is an explicit local maintainer command; no network access, generated compendium changes or runtime dependency is introduced. ORC/OGL documents are retained; embedded records inherit the parent license only if their own is missing. Non-open/unknown license records are diagnosed and excluded. Original JSON system fields are retained, including descriptions, predicates and dynamic expressions. No art or executable Foundry implementation is imported.

Each source has pack, relative file, document ID, publication and optional source reference. Embedded item identifiers include their actor ID. The inventory counts exact element keys and predicate shapes, and reports each unhandled occurrence by stable source ID and array index. Missing rules are not proof of complete automation. The scanner deliberately treats every valid element as untranslated until an adapter exists.

## Proposed translation boundaries (not implementation or measured frequencies)

| Foundry element family | Target owner/capability |
| --- | --- |
| RollOption, predicate gates, ChoiceSet | A: contextual predicate and choice contracts; F: source translation |
| FlatModifier, DamageDice, AdjustModifier, AdjustDegreeOfSuccess | C: typed modifiers/checks/damage |
| Immunity, Weakness, Resistance | C: damage applicability and resolution |
| ActiveEffectLike, GrantItem, FastHealing, temp HP, frequency | D: effect/resource lifecycle; A: explicit grants and mutations |
| AdjustStrike, Strike, StrikeAdjustment, MartialProficiency, BaseSpeed | B/C/D and A: traits, strike/check definitions, movement and proficiency state |
| Aura, EphemeralEffect, ItemAlteration, event-triggered effects | A/D/E: scoped effects, event lifecycle, target selection |
| Unknown keys, unresolved references, formulas or selectors | Explicit unsupported diagnostic; no silent default or Foundry code evaluation |

Adapter registration must use A's shared contract. In particular, predicates with missing roll options must not automatically pass, formulas must not be evaluated as arbitrary JS, rule ordering and item investment/equipment gates must be preserved, and selectors must map to explicit resolver domains. ChoiceSet and GrantItem require stable reference resolution, not name guessing. No automatic rune progression.

## Verification and remaining work

Run `node --test tests/foundry-rule-sources.test.mjs`. Fixtures cover raw predicate/overlay preservation, embedded IDs and license inheritance, unknown/malformed rules, deterministic order, and invalid packs. Full inventory counts require the pinned Foundry checkout; the current execution environment does not have that checkout. Coordinate generated snapshot format, size, source-to-runtime ID mapping and merge timing with A, G, H and content agents before bundling. This snapshot is not yet consumed by runtime and does not change existing compendium JSON. Next: measure real inventory and implement the first adapters with shared contracts, then migrate projections with parity tests.
