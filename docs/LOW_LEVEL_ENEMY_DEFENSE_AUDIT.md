# Low-level enemy defense audit (levels -1 to 4)

Scope: 539 published creature records in the retained snapshot on the enemy Strike audit branch; 539 have source records. Reviewed defense categories and conditional entries, not every bespoke ability.

## Changes
- Nine physical resistance entries with material or damage-type exceptions now distinguish absent recognized tags from unknown predicates.
- Five all-damage resistance entries with ghost-touch and other exceptions no longer skip baseline resistance merely because a known tag is absent. Non-magical doubling needs positive evidence; spells supply magical evidence, and explicit weapon property runes supply it. Do not infer that an untagged weapon is mundane because potency, material and magical status may not survive character import.
- Two precision-resistant proteans (Voidworm, Akizendri): precision resistance now affects only the precision subtotal, respecting the existing single-use-per-effect resistance assignment.
- 22 area-weakness entries: player and supported enemy area spells now carry the area-damage tag. Multi-target non-area spells are not classified as area effects.
- Recognized exceptions are evaluated from the supplied damage tags; unrecognized predicates remain manual. The caller must retain actual material and sanctification tags for accurate bypasses. Ghost Touch property rune name is recognized.

References: Paizo Player Core FAQ / Spring 2026 errata (https://paizo.com/pathfinder/faq and https://paizo.com/blog/spring-errata-2026); retained Foundry source records.

## Still manual or incomplete
Splash delivery, material and fundamental-rune metadata for all imported weapons, dynamically changing Protean Anatomy, immunity to specific conditions/effects, swarm movement and Swarm Mind, axe vulnerability, water/salt weaknesses, and other bespoke traits. No changes to generated snapshots, AI policy, player equipment advancement, or normal builds. Tests are targeted via existing compendium:test; no local toolchain execution is available through the repository connector.
