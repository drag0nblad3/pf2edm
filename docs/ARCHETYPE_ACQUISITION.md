# Archetype acquisition: initial implementation
Scope: native class and Free Archetype feat slots, especially level 2. The existing compendium is the content source. This pass does not establish reviewed runtime authority for any dedication by name.

- Normal and free slots share an ordered acquisition audit, level and prerequisite checks, duplicate rejection and the existing dedication lock.
- Unknown prerequisites and rarity access are surfaced for manual review; no new effects are declared automated.
- Archetype skill feats, alternate campaign dedication-lock policies, class-archetype exceptions, repeatable choice payloads, historical imported acquisition and dedication-specific grants (skills, weapon/armor proficiency, spellcasting, companions) require additional implementation. Archetype skill feats are explicitly rejected in native selection rather than silently consuming a class or free slot.
- The draft still infers ordinary class slot allocation rather than recording actual per-level picks. Historical prerequisite checks use the builder's current native baseline; future skill selections and historical prerequisites need exact acquisition records.
- Next: review individual level-2 sources and implement explicit choices/grants with provenance and tests, starting with multiclass dedications and common combat archetypes. Preserve imported statistics and do not double-apply providers.
