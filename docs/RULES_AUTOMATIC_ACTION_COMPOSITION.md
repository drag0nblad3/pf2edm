# Automatic action composition — Agent C, batch 1

Base: main f2c81a340b45d0044c8c64d4e15a37a5786e8054; inspected experiment/foundry-rules-compatibility at 18094cbd5df87d934bf08483b07e73a5324d32b7.

## Shared contracts

The existing four-degree save outcome grammar is now callable without constructing a SpellEntry. validateExplicitSaveOutcomes(table, rank?) checks all branches, including unselected ones. A non-spell action need not provide rank, but a rank-scaled condition requires an explicit rank (1–10); never substitute creature level or spell rank automatically. resolveExplicitSaveOutcome takes the final defender-oriented degree, the already rolled packets and trusted origin/recipient IDs. The legacy caster expiry field maps to the actual action origin. Keep the exact archived source ID and RuleSource on the owning ActionDefinition and StateChange. This payload is not an ActionDefinition and does not grant authority to execute.

settleSaveOutcome reuses native applyCombatDamage and the existing condition merge policy. Its caller must own check resolution, reaction windows, target selection, costs, immunity, source and transaction. Explicit magical/critical flags are required; do not infer them from an ability title. Atomic direct-save spell casting delegates to this primitive, with the same existing temporary-immunity adapter after settlement. No changes to saved fields, spell catalog, native action selection, or legacy routing.

## Coordination

Agent A: pass current authoritative origin and recipient identities from RuleContext/RuleRollScope, not UI claims. Condition settlement still uses existing name-based merge; grouped overlapping condition ownership must be integrated separately. Agent B: the existing exact four-degree table shape is the bounded interface for reviewed save abilities; missing/unsupported prose must block activation. A rank-dependent value is only valid with an independently reviewed scale binding. Structured data or inline helpers alone cannot establish a complete outcome table.

## Remaining priorities

1. Bind full target plans and once-per-cast damage to the existing atomic transaction; preserve per-target degree, cover, immune skips, and reaction continuation.
2. Compile and register reviewed nonspell save actions with explicit source identity, DC source, geometry and frequency/resource policy. No monster ability currently newly enabled by this batch.
3. Compose healing and compiled modifier application (existing liveCompiledEffects), then grouped conditions and sustained/affliction clocks with Agent A.
4. Nested activities and reaction windows through the existing activity plans and event resolver; no alternate executor.

Regression fixtures extend tests/rules-atomic-strike.test.ts (existing CI entry). No live content is declared automated by this change. Local full repository test execution is not available through this connector; require branch CI and review before merge.
