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
