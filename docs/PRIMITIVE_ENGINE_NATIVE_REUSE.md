# Primitive engine: native subsystem reuse

This is a composition layer over the existing engine, not another PF2e runtime.

| Primitive family | Existing owner | Integration status / next step |
| --- | --- | --- |
| Duration binding | effects/durationBinding.ts, effects/durations.ts | Shared definition-time binder; compiled effect adapter delegates. New templates are available to reviewed consumers, not automatically live. |
| Lifetime, exact application ownership | effects/effectGroups.ts, effects/compiledEffects.ts, effects/sourceScopedEffects.ts | Existing group registration and cleanup; bind duration then register atomically with actual members. |
| Sustain and Dismiss | effects/effectActions.ts, integration/liveCompiledEffects.ts | Existing authorized settlement; do not pay or renew twice. Special benefits remain separate explicit composition. |
| Game time | integration/encounterTime.ts, integration/boardTurnLifecycle.ts | Native turn and six-second round clock; time jumps outside combat need authoritative session settlement and boundary ordering. |
| Reactions | core/events.mjs, resolution/reactions.mjs, core/actionResolver.ts | Use existing transaction continuation; do not introduce another queue. |
| Subordinate actions | resolution/activities.mjs, resolution/activityPlans.mjs, integration/sequentialActivity.ts | Use existing child identity, action exemption, MAP and interruption policies. |
| Outcome branching and passive events | open PR #323 at audit time | Coordinate with existing EffectRegistry gates and lifecycle dispatch; no duplicate implementation here. |
| Saves, damage, healing | resolution/checks.ts, integration/saveOutcomeSettlement.ts, combatDamage.ts, combatHealing.ts | Existing outcome and damage packet pipeline; adapt to composed effect operations. |
| Condition recovery and afflictions | effects/conditions.ts, afflictions.ts, integration/afflictionComposition.ts | Use native recovery and staged save logic; review scheduling of repeated saves and legacy ownership. |
| Targeting, areas, movement | combat/areaGeometry.ts, combat/reachability.ts, integration/combatTargetingPreview.ts | Use shared preview/confirmation and authoritative validation; preview has no mechanical side effects. |
| Database | open PR #324 at audit time | Align reviewed primitive requirement IDs and templates after merge; do not mark entries executable from binder availability alone. |

## Timing contract

A template is definition data, not a persisted effect. Bind it at the authorized
activation occurrence to a trusted origin, recipient and clock. The returned
EffectDuration is the existing persisted form. Use advanceDuration and
advanceEffectGroups, not a new scheduler. The actor-boundary count means future
matching dispatches, including a current turn end when applicable; do not infer
counts from prose. Elapsed templates require authoritative integer game seconds;
turn-only templates require combat; unknown clocks reject rather than silently
becoming permanent. Sustain uses the native renewal window and fixed cap.

The existing reviewed compiler keeps its prior admitted template subset and
owner-turn activation restriction. New templates need reviewed live state
validation, encounter/exploration handoff and transaction-bound application
before content activation. No automatic content coverage promotion.

## Next integration batches

1. Make live compiled and source-scoped application consumers bind the same
   templates wherever reviewed. Persist one owner and one expiration path.
2. Route scheduled expiry, exact cleanup and trigger settlement through the
   existing boundary adapters, coordinating with PR #323. Prove replay,
   duplicate-dispatch rejection and ordering relative to recovery and reactions.
3. Connect campaign exploration time, daily preparations and encounter handoff
   to the same lifecycle ownership; don't approximate a time jump by fake turns.
4. Extend existing affliction and periodic-effect scheduling with reviewed
   due-occurrence identity and explicit check/choice pauses. Reuse native
   recovery, damage and save settlement.
5. Map the translated database to reviewed bindings, add integrated tests and
   only then promote individual definitions to executable.

Verification: regression fixtures are in the existing integrated lifecycle
test entry point. No new CI workflow and no new runtime execution path.
