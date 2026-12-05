# Primary ancestry issues

Scope: native and imported low-level characters (levels 1–5 initially), original core ancestry roster and popular versatile heritages. This is the primary work queue; breadth-only expansion and unusual high-level physiology are secondary. A checked item is a verified live behavior, not a matching name, imported record, helper, or successful build. Preserve RAW, source ownership, typed context, modifier stacking, action economy, import parity and checkpoint/recovery behavior. Keep partial evidence separate from whole-entry certification.

| ID | Priority | Issue | Current state / next acceptance gate |
|---|---|---|---|
| A01 | P0 | Core ancestry live gameplay verification | Partial. Exercise each core heritage/feat via builder/import, encounter, relevant action, advancement and save restoration; evidence per occurrence. |
| A02 | P0 | Very Sneaky | Partial distance helper. Implement consecutive Sneak/Hide visibility lifecycle, observer-specific state and failure/critical failure; test transition at turn boundaries. |
| A03 | P0 | Unwavering Mien | Save adjustment exists; integrate mental-effect duration into typed application and expiration, preserving minimum duration, excluding irrelevant effects. |
| A04 | P0 | Deception initiative / Harmlessly Cute / Callow May | Explicit GM-approved statistic selection, correct check bonus, first-turn enemy off-guard restricted to Callow May's Deception initiative; no inference from numbers. |
| A05 | P0 | Burn It! | Item-level source projection across equipment catalog/import, native spell and alchemical Strike damage, persistent status stacking and recovery; no actor-level fallback. |
| A06 | P0 | Core heritage and acquisition gaps | Legal first-level picks/lineage/feat grants, proficiency/familiarity, alternative choices, scope and progression. Verify real action paths and remove duplicate special cases. |
| V01 | P0 | Dragonblood | Exemplar, resistance and natural attack selection, breath action and round recharge exist. Verify save outcomes, reactions/hero points, action and checkpoint ownership, area/cover, cooldown across turns. Complete lineage skills and non-land movement where shared engine supports it. |
| V02 | P0 | Beastkin | Base hybrid and humanoid change-shape, jaws and eligibility exist. Complete Critter Shape, Quick Shape initiative trigger, Animal Senses with explicit inherent-animal/GM authorization, form restrictions, polymorph conflicts, reversion, time persistence and larger forms. |
| V03 | P0 | Aiuvarin Elf Atavism | Five inherited heritages (Cavern, Arctic, Desert, Seer, Whisper) already projected on the concurrent branch. Verify persisted chosen Elf heritage and GM prerequisite review; route through ordinary heritage projection without changing ancestry or granting another ancestry feat slot. Reject ineligible Ancient Elf/lifespan and physical prerequisites; cover Seer/Cavern/Arctic/Desert/Whisper/Woodland/Aquatic mechanics separately. |
| V04 | P0 | Nephilim | Grimspawn, Halo (persistent attached Light and Sustain suppression), lineage skill/language/Lore and grants, Plumekith falling, Proteankin daily resistance, Musetouched Escape, other contextual effects. No unconditional daily choice or always-on reaction. |
| V05 | P0 | Duskwalker | Ghost Hunter ranged and mixed-packet provenance; Chance Death, Deliberate Death, Willing Death with actual trigger timing, reaction/daily usage, death threshold and checkpoint validation. |
| V06 | P0 | Dhampir | Void healing without undead classification: audit damage, spells, potions, elixirs, Treat Wounds, Battle Medicine, focus powers, recovery and enemy target selection. Keep untyped healing eligible; block vitality healing where applicable, distinguish damage eligibility from creature type. |
| V07 | P0 | Changeling | Dream May recovery/condition reductions, Brine May Swim, Snow May terrain, Callow May initiative, Maiden's Mending trigger and temp HP, Veil May social actions, lineage restriction. |
| V08 | P1 | Other versatile heritage baseline | Talos/Fadrim innate magic, Fadrim cold-iron weakness, elemental traits, resistance, Undine swim/amphibious, Reflection identity, Duskwalker anti-undead transformation. Preserve GM-only identity and environmental gates. |
| A07 | P1 | Shared lifecycle and verification | Unify action/condition/trait context and acquisition ownership, save/restore validated choices and state, automatic per-entry verification. Avoid special names for mechanics represented by rule tags. |

## First implementation tranche

- V04: source-pinned Grimspawn grant through the existing death threshold authority; explicit owner and acquired feat required. Plumekith halves falling damage after ordinary falling calculation. Angelkin/Idyllkin fixed languages and Angelkin Multilingual acquisition; Hellspawn fixed trained Legal Lore.
- V07: Dream May doubles nightly recovery and reduces drained/doomed by two; explicit sleep/dream save traits, no invented dream metadata. Brine May improves successful Swim checks through existing degree adapter; water sinking/current lifecycle remains open.
- V05: ranged Ghost Hunter positive magical fact and ghost touch when magical weapon provenance is explicit; mixed packets remain open.
- V06: preserve living Dhampir identity separately from vitality/void affinity. Existing generic packet immunity already handles voidHealing; audit remaining healing entry points before changing eligibility.
- V01/V02: recent existing implementation is retained. Dedicated tests exist, but independent lifecycle review is outstanding.
- V03: concurrent work implemented the five reviewed inheritance choices; audit remaining Ancient, Aquatic and Woodland Elf options and do not silently grant a heritage requiring an unverified physical/lifespan prerequisite.

## Completion protocol

For every row, record exact source IDs, supported occurrence(s), negative cases, actual runtime call site and passing CI workflow. Mark a row complete only when every listed acceptance gate passes. Do not mark full entries verified for partial feature slices. Reassess any change to shared compiler/runtime/condition paths with the existing player verification schedule.

## Second tranche

A04: GM-approved Deception initiative is now selectable in the exploration activity UI, uses the actual Deception statistic, feeds Harmlessly Cute into typed circumstance stacking, and scopes Callow May off-guard to unacted foes in round one. No automatic choice. Reviewed-compiled initiative replacement retains its narrower Perception/Stealth approval and falls back to the native provider for Deception. V01/V02/A07: added checkpoint comparison against the owning sheet's versatile choices, form eligibility and breath cooldown ownership; future work still needs round-bounded cooldown and pending-action replay tests. No whole-entry closure pending CI.
