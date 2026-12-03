# Temporary immunity contract

Temporary immunity belongs to the creature that is protected, not to the caster. It can be keyed to all casters of the same reviewed effect family or to a specific caster. The sourceId must be a canonical reviewed effect-family identifier, stable across spell rank, spell-list instance, alias and caster; do not derive it from name or runtime ID. The immunity does not remove an effect already in progress, and repeat exposure cannot extend an active window. It is not dependent on ongoing caster ownership of the source spell.

The generic PC and monster save routes now accept `SpellEntry.saveImmunity`:
- sourceId: stable reviewed identity
- scope: all-casters or same-caster
- degrees: explicit, nonempty list of final save degrees granting immunity
- duration: encounter or explicit turn boundary count, owner caster/target, start/end.

The protected target skips the save and all subsequent outcome settlement while immune. The original eligible spell outcome settles before immunity is recorded. All-caster and same-caster rules are distinct. Existing snapshots without immunity remain unchanged. Existing source-scoped duration processing advances turn-bound records; encounter-local combat snapshots and explicit encounter identity limit encounter records. A caster-turn clock needs an authoritative dispatcher even when the caster leaves initiative; do not author such a duration where that dispatcher cannot guarantee delivery.

The generic core also accepts elapsed time and daily-preparation expiry when supplied by an authoritative clock. The live spell adapter deliberately rejects elapsed immunity definitions until campaign game time and persistent actor identity are available. Guidance, Sure Strike, Shield and other legacy named immunity markers remain unchanged; no new published immunity definitions are activated. This is not a general immunity to damage types, conditions, or spell traits. Special-case spell routes (including Bane aura, Heal/Harm, self and ally effects, summoning and Spellstrike) need their own adoption review. Do not infer that every spell with temporary immunity is fully supported.

## Spell engine priorities (user-directed order)

1. Effect lifetime, temporary immunity and exact grouped cleanup.
2. Generic targeting and area effects.
3. Heightening and variable casting.
4. Transactional casting and shared disruption/resource settlement.
5. Summoning, spatial auras and sustained effects.
6. Counteract mechanics (deferred until the preceding capabilities are integrated).

Shared spell checks/damage and explicit degree-specific saving-throw outcomes are merged (PRs #87 and #88). Content rollout is independent. Regression fixtures are in tests/rules-inherited-check-effects.test.ts; validate integrated rules and web-app CI.
