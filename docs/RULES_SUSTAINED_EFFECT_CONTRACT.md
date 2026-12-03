# Sustained effect lifecycle contract

Engine capability, not a claim that individual spells or items are automated.

## Semantics

- Player Core Sustain (Concentrate, one action): https://pf2e.fyi/action/sustain
- Spell duration reference: https://roll20.net/compendium/pf2/Durations
- Dismiss only where the source authorizes it: https://roll20.net/compendium/pf2/Rules%3ABasic%20Actions?expansion=27463
- This contract covers the remaster duration rules; legacy edition-specific fatigue and exceptional durations require explicit review.

Use `startSustainedDuration` at successful activation. Supply authoritative game time in seconds, whether activation occurred during the owner's turn, and an explicit source maximum where different from the default 600 seconds. Advance the same duration with the existing turn and elapsed-time events. The effect ends at the earlier applicable expiry; renewal never resets the absolute limit. No real-world clock or guessed round conversion.

Use `settleEffectAction` only after legal action execution/settlement. Its binding comes from the authoritative definition and active application, not a player's request. Identify the exact effect application. An owner can renew one supported sustained effect; a disrupted Sustain ends that effect. A fixed-duration effect can support a special Sustain benefit if its definition explicitly allows it. Dismiss authorization must come from the source and may include the caster or specified targets. Disrupted Dismiss leaves the effect intact.

Duration renewal is idempotent within a turn, but special benefits can be action-specific. The returned specialSustain flag is an instruction to the action resolver, NOT a benefit executor or replay receipt. The gateway must ensure exactly-once action settlement, resource debit and per-source frequency limits.

## Adoption blockers

The new duration kind participates in the shared duration engine and source-scoped duration validation. It does not yet supply a universal encounter/exploration clock, live action registration, or grouped condition/stat/creature teardown. Do not mark spells or items automated on this basis alone. Existing Bless/Bane and summoned-minion controls remain legacy-owned. Before migrating them, connect the real turn/elapsed events, authoritative activation identity, action/reaction transaction and linked effect cleanup. Source-specific extra Sustain effects, special off-turn actions, unconsciousness restrictions and unusual duration caps must be handled in reviewed definitions.

Regression suite: tests/rules-effects-lifecycle.test.ts. Require integrated and app CI before merge.
