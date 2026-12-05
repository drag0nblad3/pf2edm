# Explicit saving-throw outcome tables

Engine capability; not an assertion that additional individual spells are fully automated.

## Authoring

A reviewed spell definition can supply `SpellEntry.saveOutcomes` with all four defender-oriented degrees: criticalSuccess, success, failure, criticalFailure. Each outcome explicitly declares a damageMultiplier (0, 0.5, 1, 2) and a conditions array (including an empty array where appropriate). Optional persistent damage is a list of distinct damage types with explicit formulas. Use the actual cast's rank. A condition may have a fixed value or valuePerRank, not both. A duration is a number of turn boundaries, with optional expiresOn (caster or target) and expiresAt (start or end); omission of duration means until removed under the existing condition engine. Do not convert sustained durations, elapsed time, or arbitrary source expressions to rounds. The current supported condition subset is enforced by the validator.

Example synthetic non-basic save table (not published content):

```ts
saveOutcomes: {
  criticalSuccess: { damageMultiplier: 0, conditions: [] },
  success: { damageMultiplier: 0, conditions: [{ name: 'Slowed', value: 1, durationRounds: 1 }] },
  failure: { damageMultiplier: 1, conditions: [{ name: 'Frightened', value: 2 }] },
  criticalFailure: { damageMultiplier: 1, conditions: [{ name: 'Frightened', value: 3 }], persistent: [{ formula: '1d6', type: 'fire' }] },
}
```

The explicit table replaces the generic legacy damage/condition/persistent outcome policy rather than layering on top of it. The generic PC and monster save routes now resolve the final adjusted degree, share an already rolled damage packet list, produce condition and persistent payloads, and apply the existing condition/damage settlement. Explicit half-damage uses the numerical engine's minimum-one rule. Existing legacy basic damage scaling is unchanged. Validation rejects incomplete tables, unsupported values, unknown fields, unsupported conditions and unsupported persistent formulas before action/slot expenditure in these routes. A malformed monster entry ends the turn rather than repeatedly choosing the invalid action. No source expression evaluation.

The legacy adapter centralizes existing Fear, Slow, Evil Eye, Frostbite, Chilling Spray and Void Warp special condition behavior. Monster saving-throw spells now apply the same legacy degree flags as player spells; the prior enemy-only critical-failure policy is removed. Existing special-case routes (such as Heal/Harm, Bane aura, healing, utility, spellstrike, summoning) do not use this table; do not attach explicit tables to them until those routes are migrated. Author tables in the reviewed published resolver/catalog so refreshing/heightening a spell retains them. No published tables have been added in this engine batch.

## Remaining boundaries

The condition layer still merges named conditions through existing behavior; independently expiring overlapping condition applications, arbitrary degree-specific extra damage formulas, non-damage secondary effects, additional checks, forced movement, temporary immunity, full effect-trait immunities, encounter/exploration expiry, and special Sustain/Counteract are not implemented by this contract. Do not mark unsupported effects fully automated. Legacy named rules are compatibility adapters, not a template for new content. Existing source provenance and definitions stay unchanged.

Regression coverage is in tests/rules-inherited-check-effects.test.ts; require both integrated rules and web-app CI before merge.

## Recovery metadata

Every spell save outcome applying Sickened, including legacy condition payloads, retains the actual resolved spell DC when available. The existing Retch combat action consumes that DC; no per-spell name gate is used. A weaker reapplication cannot overwrite the stronger source's DC. Missing DCs and independently overlapping or equally strong conflicting sources remain a limitation of the combat condition ledger; do not invent a recovery DC. Evil Eye's separate visibility floor remains unchanged.

## Fixed radial forced movement

Spell-only outcomes may declare `forcedMovement: {direction:'away',feet:10}` (positive 5-ft increments through 60 ft). The final adjusted defender degree selects the descriptor. The player and monster board routes apply the same shared displacement transition; no name dispatch. Normal terrain uses footprint collision, alternating diagonal distance, and existing ancestry distance adjustment. A hazardous or elevation-changing path or unresolved restraint is explicitly adjudicated rather than silently treated as an obstacle. The atomic direct-save route and non-spell explicit table consumers reject displacement pending their own settlement integration. No automatic arbitrary destination, pull, flying/falling or hazard check claim.

Radial pull uses `direction:'toward'` with the same distance validation. The target approaches the caster but cannot pass the caster's center or enter a blocked footprint. The same explicit manual-adjudication boundaries apply. For variable actions the selected profile owns its forced-movement payload, not the displayed root spell.
