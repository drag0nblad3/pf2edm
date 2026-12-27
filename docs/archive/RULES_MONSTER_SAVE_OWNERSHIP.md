# Monster save ownership boundary (#120)

Agent A focused correction based on main 6797c7c711599e44b0755d97274a13d8efda255b, separate from the non-activating automatic-context PR #116.

## Ownership

The existing reviewed monster save catalog and typed native resolver remain authoritative for supported save predicates and values. Previously, a valid embedded ability ID and matching metadata were sufficient even on an unrelated creature. Encounter initialization now independently projects `MonsterSaveRoot` from the current encounter's explicit compendium placement reference, archive revision, placement ID and encounter-local combatant ID. Conditional spawns use the existing flag policy. It is not inferred from an ability's ID or name.

The modifier provider checks that root and its actor/placement/revision binding, and that each claimed embedded source belongs to the root. Foreign or duplicate IDs block that actor's reviewed monster-save contribution. Valid predicate/selector behavior and existing native stacking are unchanged. Exact acquired roots with missing or removed abilities do not generate a contribution. Custom monsters and legacy saves with no root evidence retain their base saves and other existing native modifiers; the reviewed archived passive bonus does not activate without new proof. Do not retrofit provenance from a saved embedded ID.

## Checkpoint boundary

The actual TacticalCombatBoard passes an expected root map independently derived from encounter definitions and active flags to save/load. Both committed and pending working snapshots must validate any claimed proof against this map; stale revisions, foreign embedded IDs and changed root presence in pending state are rejected. The decoder requires external root evidence for stamped checkpoints, while legacy unstamped checkpoints remain readable. A checkpoint is not overwritten on failed validation. This is a source-integrity boundary for the native encounter system, not cryptographic authentication of a local save or a new creature-creation authority. Trusted authored encounter references remain the acquisition authority.

## Tests and coordination

`bun tests/bestiary-runtime.test.ts` now uses actual encounter initialization for every reviewed monster-save source rather than constructing a loose Combatant by spreading an EnemyStatblock. It includes the D foreign-Wolf reproduction, stale/unproven roots, copied stamp, original positive/negative selector and trait tests, conditional spawn checks, trusted checkpoint round-trip, foreign/stale checkpoint claims and pending working-state tampering. The dedicated workflow also runs existing atomic Strike and runtime modifier suites.

Agent D should rerun the independent source evidence census against this PR, including the #120 negative fixture. The fix does not establish source-specific RAW completeness or newly automate published content. Issue #121 (worn-save ownership) is a distinct boundary; this PR does not change it. Coordinator must reconcile the shared Combatant, board and checkpoint edits with Agent C's current branch before merge. No automatic registry activation.
