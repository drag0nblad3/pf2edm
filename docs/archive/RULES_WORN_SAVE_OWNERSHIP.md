# Worn save ownership boundary (#121)

Agent A correction stacked on #123 because both fixes touch the same native encounter checkpoint boundary. No automatic registry activation. Existing reviewed catalog and native stacking remain authoritative.

## Runtime

An encounter starts with two separate projections from the actual campaign character sheet: the existing WornSaveState (source IDs and included resilient tier) and an owner-bound WornSaveAcquisition (character ID, encounter actor ID, archive revision, exact active source set and included resilient tier). The latter is derived before worn skill statistics are projected, using native ownership, investment, slot, and imported-base checks. It is not constructed from a supplied combatant source ID.

The worn save provider compares the projection against this acquisition evidence before reconstructing the included resilient contribution or adding worn item modifiers. Invalid or stale evidence blocks all reconstructed worn contributions and leaves the original base save total intact. Duplicate projection IDs retain existing deduplication; proof IDs must be unique. A legacy unstamped combatant retains its opaque base save total but does not activate archived worn item modifiers or reintroduce an unproven resilient candidate. Fresh valid equipment continues to use the original modifier and stacking path.

This is encounter-start acquisition authority for the existing domain-specific native projection. It does not create physical equipment instances, grant charges, authorize equipment mutations during combat, or establish cryptographic authenticity of a local save.

## Checkpoints

The actual board supplies independent expected maps derived from the current campaign party and encounter placement to both save and load. A stamped worn save claim must match the current sheet-derived acquisition set, owner, revision and tier in committed and pending state. Missing trusted evidence, a copied or mismatched stamp, a changed projection, or a stale revision rejects the checkpoint without overwriting it. Unstamped legacy checkpoints remain readable with their base-stat fallback; proof is never retrofitted from saved source IDs. A changed equipment set or resilient tier between saved encounter and current campaign sheet requires review/restart rather than silently rebinding a pending roll.

## Verification

Run `bun tests/rules-worn-save-ownership.test.ts`. The suite exercises all 18 reviewed item sources in 420 selector/trait/rune combinations, 72 checkpoint acquisition cases, native initialization, unowned projection copying, stamp copying, stale revision/character/tier, old-save fallback, and pending-state tampering. Existing bestiary, native runtime modifier, and atomic Strike regressions also run. CI 47169677596 passed full `bun run lint` and those tests.

Agent D should rerun independent evidence against this stacked branch. Stamped checkpoint fixtures must pass the expected creature-root and worn-acquisition maps derived from the actual encounter and party (not from restored actors). No complete RAW or general worn-skill integrity claim. The wider Agent A shadow baseline adapter must use the full Combatant and verify the native included tier; its positive fixture should use real encounter initialization. Coordinator must reconcile shared checkpoint and combat files with Agent C and merge #123 before this dependent change.
