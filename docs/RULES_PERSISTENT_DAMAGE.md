# Shared persistent damage runtime

- The same bounded additive formula parser feeds ordinary damage rolling, nominal persistent-damage comparisons, and deferred critical formula scaling. Unsupported formulas are not partially parsed.
- Persistent conditions are keyed by canonical damage type, regardless of source or creature side. Duplicate old-save conditions are resolved to one strongest tick per type. Legacy vitality/void names normalize to the remastered types. Equal nominal values keep the existing condition; subtractive formulas use nominal, not exact clamped, means.
- Every ending unit, including an enemy, processes every active damage type with one independent DC 15 recovery check. A successful check clears only that damage type. The UI reports raw rolled damage separately from the existing mitigation float.
- Shared damage-type immunity checks are used when applying persistent components through the shared damage transition. This does not yet migrate every direct legacy condition setter or condition immunity. Printed all-hit Strike persistent components double under the existing deferred doubled-dice convention on a critical hit; critical-only feat and specialization riders do not double.
- Existing linked-unit turn semantics are unchanged. Turn advance still uses legacy UI scheduling; full transaction-owned end-turn resolution, reaction/initiative interactions, assistance-based recovery, source-specific persistence traits, and true roll-then-double distribution remain follow-up tasks. No save migration is required.

Validation: deterministic integrated combat damage and Strike planner regressions. The bundled creature snapshot contains 51 persistent Strike components, including both flat and dice-based values. App and integrated CI required before merging.
