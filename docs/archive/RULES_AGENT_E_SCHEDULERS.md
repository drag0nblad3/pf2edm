# Agent E — scheduler implementation (Wave 2 candidate)

Two pure, serializable scheduling modules. The event module references Agent A's RuleEvent and ReactionChoice contracts by JSDoc without copying public definitions. The activity scheduler is internal execution bookkeeping, not a public action contract or separate rules engine.

- core/events.mjs: occurrence IDs, ordered reactor choices, explicit decline, one choice per reactor/trigger, move-execution deduplication, nested windows, disruption, stale continuation rejection.
- resolution/activities.mjs: unique child IDs, sequential/deferred MAP advancement, optional skips, explicit interruption, child action-economy exemption metadata. Does not decide eligibility, traits, attack increments, or grouped damage.
- tests/agent-e-schedulers.test.mjs: eight focused tests. Run with Node's native runner: node --test tests/agent-e-schedulers.test.mjs tests/agent-e-fixtures.test.mjs.

## Integration dependencies

Agent A's contracts were available on rules/A-core but its resolver rejects pending windows. E does not replace that resolver. A needs a continuation-aware transaction envelope containing provisional state, already-applied change IDs, accumulated events/trace, RNG state or replay log, scheduler state and a revision/lease. Publish with atomic compare-and-swap; a local revision check alone cannot prevent two callers from acting on the same old snapshot. Recollect authoritative reaction candidates after each choice/resolution, including changed eligibility. Execute each accepted reaction exactly once through the resolver and apply effects, including nested windows, before resuming. Store the event scheduler for the entire transaction and ensure globally unique child IDs. The resolver must forbid unrelated actions while an activity is active; the scheduler cannot enforce this globally. Order of eligible reactors is explicit caller policy, not invented RAW. Reach, Step, ranged/manipulate triggers, reaction resource rules and specific exceptions must come from the appropriate subsystem. Movement deduplication is for movement-trigger windows only, not every event emitted by a move action.

Activity execution must revalidate children against provisional state; only the ordinary action-economy cost is exempt, not other resources. C owns attack count/penalty and damage grouping; the returned MAP advancement and damageGroup labels are coordination metadata. A disruption decision is supplied by the rule, not inferred from every disrupted child. Commit returned increments exactly once and retain valid prior costs/effects even on interruption.

Validation: exact JavaScript function bodies and eight test callbacks ran in the connector isolate with a JSON clone shim for serializable inputs and basic equivalent assertions. This was not the native Node runner, a TypeScript build, or a gameplay verification. Prior 35 scenarios remain resolver-level fixtures, not passed gameplay tests. No main merge/build.
