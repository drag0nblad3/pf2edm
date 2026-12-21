# Composable Mechanics — Quick Reference

Distilled from [RULES_AUTOMATIC_ACTION_COMPOSITION.md](RULES_AUTOMATIC_ACTION_COMPOSITION.md) (54 KB) for routine content slices. Read the full doc only when modifying core resolver/transaction/checkpoint contracts.

## Core Strategy: Generalize Once, Declare Many
- **Passives & roll-time modifiers** → Foundry `RuleElementHandler`s on core `RuleRegistry` (`FlatModifier`, `RollOption`, `AdjustDegreeOfSuccess`, `EphemeralEffect`, `DamageDice`, `Resistance`/`Weakness`). Statistics collect contributions by selector from owned items—zero feat names in `statistics.ts`, `defensiveGeometry.ts`, or `playerRules.ts`.
- **Activities, spells, feats, creature abilities, hazards** → Declarative ordered primitive programs executed through `ActionResolver`, `EffectRegistry`, and `PrimitiveNativeRegistry`.

## Hard Rules for New Primitives & Wiring
1. **Check before building:** Run `node scripts/query-concepts.mjs --search "<keyword>"`. Extend or compose an existing primitive instead of creating a duplicate.
2. **No content-named executors:** Never switch on spell/feat/creature names or IDs inside generic handlers. Exact source IDs belong in declarations and provenance, not mechanics.
3. **No bespoke actor fields:** Put per-source frequency, cooldowns, counters, and per-target immunity in keyed per-source state—not new fields on `Combatant`.
4. **Fail closed on preflight:** Validate every branch (including unselected ones) before execution. Unsupported clauses are explicit blockers, never silent no-ops. Preview consumes no resources or randomness.
5. **Reuse native engines:** Do not rewrite stacking, degree-of-success, immunity, damage (`applyCombatDamage`), counteract, condition merge, or action payment.
6. **Event-driven effects:** Subscribe persistent effects to shared lifecycle dispatch (movement, turn/round boundaries, checks, source removal) instead of writing aura-aware action wrappers.
7. **Evidence & registration:** Prove new primitives across at least two distinct content shapes where applicable, then register via `node scripts/query-concepts.mjs --upsert ...`.

## Unified IR contract

Target for slices 1–3. Check the [readiness matrix](ENGINE_CONSOLIDATION_TRACKER.md) before assuming a handler exists. Every CompiledEntry preserves sourceId, sourceKind, status, unresolvedClauses and four arrays, empty when unused.

| Field | Meaning |
| --- | --- |
| `rules[]` | Owned passive Rule Elements with selectors, values and predicates |
| `actions[]` | Cost, traits, legal target filter, geometry, ordered checks and degree branches, effect steps and expected outcomes |
| `triggers[]` | Lifecycle event, predicate, timing, reaction or free-action choice and action reference |
| `resources[]` | Owner and source keyed pools, charges, cooldowns, recovery and consumption |

Use a bounded expression tree. For example, `max(1, floor(@actor.level / 2))` and `@item.rank > 2 ? 2 : 1`. Allow only registered paths including `@item.level` and `@actor.abilities.str.mod`, arithmetic, comparisons, ternary, floor, ceil, min and max. Resolve inclusive scaling tables such as `{"brackets":[{"start":1,"end":4,"value":1},{"start":5,"value":2}]}` against the declared input (default actor level). Reject unknown paths, unsafe evaluation and non-finite results.

Normalize Foundry predicates into core trees such as `{"all":[{"option":"action:strike"},{"not":{"option":"target:condition:prone"}}]}`. Use shared roll and defense context for traits, conditions, equipment, proficiency and terrain. Preserve any/all/not, trait, numeric and fact semantics. Unsupported predicates block compilation.

Resolve an Effect UUID to a pinned definition. Mount its rules and subscriptions on the actor or tile under a unique instance with source, expiry boundary, sustain state and badge. Update stacks on events. On expiry, trigger discharge, counteract or removal, detach only that instance and recompute contributions. Persist provenance and clocks across saves.
