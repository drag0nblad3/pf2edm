# Low-level Barbarian implementation handoff

Scope: level 1–3, Remaster core instincts and class feats in the repository's pinned Foundry sources. This is an implementation branch, not a verified completion claim.

## Implemented or previously available

| Feature | Runtime route |
|---|---|
| Rage, Quick-Tempered | Action payment, initiative eligibility, ten-round duration, temporary HP and re-use cooldown |
| Fury | Instinct damage and bonus feat slot |
| Dragon | Explicit dragon selection and source-based damage type; optional damage conversion |
| Spirit | Spirit damage and melee ghost-touch handling |
| Giant | Explicit native-builder oversized weapon, conditional damage, held-weapon Clumsy 1 |
| Animal | Source-based damaging bestial attacks, Rage-only availability, weapon restriction |
| Elemental | Primary damage selection and ranged concealment |
| Superstition | Spell/magic save bonus, damage bonus, observed enemy spellcasting tracking and combat-local resilience |
| Reflex Expertise, Furious Footfalls | Existing progression and native movement adjustments |
| Sudden Charge, Intimidating Strike | Existing combat action routes |
| Moment of Clarity | Paid action; turn-limited concentrate exception |
| Acute Vision | Rage-only darkvision |
| Raging Intimidation, Raging Thrower | Existing conditional action and damage routes |
| Adrenaline Rush | Conditional Athletics Escape bonus; helper also recognizes Force Open and lifting |
| Draconic Arrogance | Conditional status bonus on actual emotion saves |
| Furious Finish | Paid Strike with remaining-duration circumstance damage; Rage ends and fatigue applies |
| Second Wind | Explicit activation choice, fatigue on Rage end, ten-minute recovery |
| Shake it Off | Reduces frightened; sickened save when original DC is available |
| Elemental Evolution | Validated additional damage selection stored on feat; explicit Rage choice |

## Remaining engine dependencies / limits

- **No Escape:** reactive pursuit needs a movement-triggered reaction window, a legal path constrained by the triggering creature's actual movement, and a reaction-spending transaction. Do not substitute a free teleport or Reactive Strike.
- **Bashing Charge:** needs destructible/Force Open obstacles, obstruction DCs and shared two-Stride composite actions. Current map walls do not supply those facts.
- **Acute Scent:** needs imprecise scent, scentless and masked targets, and observer-specific detection. Do not turn scent into precise vision or remove the hidden flat check.
- **Animal:** spider web's non-damaging control effect and venomous trait remain unsupported by the shared attack engine.
- **Giant / Adrenaline Rush:** bulk accounting, maximum Bulk and lifting, and explicit imported oversized equipment selection remain unresolved.
- **Superstition:** willingly accepted magical effects, anathema/recentering and persistence of the ten-minute healing cooldown and one-hour witnessed-caster history across encounters need campaign-level state and consent tracking. Current witness evidence is limited to visible enemy casts during the encounter.
- **Shake it Off:** when the originating sickened DC is absent, request adjudication instead of inventing a DC or spending an action.
- **Imports:** ambiguous instinct or feat choices must not silently infer a mechanical option; native builder records explicit choices. Expansion instincts (Decay/Ligneous) and the Bloodrager class archetype are outside this core pass.
- **Furious Finish:** does not open the legacy Hero Point reroll window; the action is resolved before ending Rage.

## Verification

Regression assertions are in `tests/low-level-rules.test.ts`. Run `bun tests/low-level-rules.test.ts`, `npm run lint`, and the merged rules foundation checks before merging. The connector can write commits, but the local runtime could not resolve github.com to obtain a checkout; no local passing test result is claimed. Check the PR's Actions results.
