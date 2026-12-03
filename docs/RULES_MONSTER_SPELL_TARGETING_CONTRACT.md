# Monster spell targeting parity

Monster AI and generic spell execution share planMonsterSpellTargets. The planner validates the spell's supported shape, explicit save outcomes, immunity and distinct target count. It rejects manual-only, unsupported healing, summoning, lighting and explicit variable-mode entries until those handlers are available.

Direct spells validate current range and line of effect. Multi-target spells respect explicit min/max and pairwise separation, using deterministic greedy selection from each possible first target. Without an explicit rule, existing two-target behavior is preserved. The search is not exhaustive and may decline a legal combination.

Area spells choose an aim among eligible hostile creatures (or caster origin for emanations). Use actual explicit area extent where available; burst range remains distinct from burst radius. Shared geometry determines every affected creature, not only player characters. The AI scores useful hostile targets positively and friendly targets negatively; this is a tactical heuristic, not a rule of the spell. Generic area saves use cover from the actual origin and do not require separate targeting flat checks. Execution rechecks the current board before spending actions.

Definite effect/temporary immunity and pure damage immunity are considered when choosing targets. Actual affected creatures still settle their own defenses. Existing generic damage and outcome settlement, special nonspell monster abilities and frequency tracking are otherwise unchanged.

The planner does not implement exhaustive tile optimization, guessed squares for undetected targets, full 3D volumes, multiple attack rolls, monster variable modes, spell slots, shared-HP settlement or atomic multi-target reaction continuations. No content definitions or source records changed. Regression fixtures are in tests/rules-inherited-check-effects.test.ts. Counteract remains deferred.
