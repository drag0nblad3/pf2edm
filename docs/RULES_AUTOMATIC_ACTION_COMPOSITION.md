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

## Batch 2 — save batch composition

Merged main 51a7f4d83b7bc403890d042db723ec850cd5d0f4 with batch 1, preserving the new live compiled-effect casting and published outcome fixtures. The existing rules/atomic-multi-save-resolution branch already owns player area/multi-target board dispatch; do not implement a competing live route here.

saveOutcomeBatch.ts defines composeSaveBatch: a native resolver subroutine with explicit target identities and cover, a pre-effect check port, lazy once-per-cast damage roll, and sequential private settlement. Each recipient receives its own packet copy and recorded recovery dice. Immune/visibility skips may be returned by the check port; an all-skipped or empty area rolls no damage. Checks use the paid pre-effect snapshot; the working state accumulates damage, intel and other changes. The returned entries are evidence for the existing ActionResolver's StateChange and RuleEvent receipts, not independently replayable or authorized requests. The direct-save atomic spell pilot uses the batch helper with one recipient and preserves its existing receipt IDs, immunity, visibility and debit. The multi-save branch can replace its recipient loop with the same helper after reconciliation; its geometry and board routing remain unchanged.

Agent A's integration/automatic-context branch now provides bindCombatRuntimeContext with trusted root action and per-roll subject/opponent. For batch checks, pass a distinct roll scope per target (subjectId=recipient.id; opposingId=originId, omitted for self), derived from the authoritative snapshot. Do not manufacture options or collect owned modifiers twice. Agent B's unified compiler is review-only; bind only complete reviewed action data. Neither branch is assumed merged.

Current batch adapter is synchronous, with native post-reaction settlement only; unresolved reactions, shared HP and nonstandard recipient eligibility must stay behind the existing route guards. No new published spell or monster ability is activated. Regression tests include different degrees from a shared roll, snapshot/working-state isolation, immutable packet copies, all-skipped no dice and invalid target/cover preflight.

## Batch 3 — reviewed monster save abilities

Reconciled main 558072d9928c1d280e8f60c9e7c97133b9e8247a. Batch 2 integrated rules and web build passed. reviewedSaveAbility.ts adds a bounded native ActionResolver adapter, with an explicitly complete trusted catalog record, stable source/revision/fingerprint, creature identity plus exact native ability occurrence, ordinary 1–3 action debit, literal DC, explicit traits and magical flag, explicit geometry (single hostile, burst, cone, line, emanation), complete four-degree table, bounded additive damage formulas and an explicit unlimited-use policy. The existing sourceEnemyId and unique exact native ability match are a transitional acquisition binding, not a general grant system. Agent A should replace it with the authoritative occurrence inventory once monster acquisition support is available. Agent B must not derive complete review, unlimited frequency, target eligibility, magical status or prose-only secondary effects from inline macros alone.

No spell slot or Stupefied casting disruption is applied to nonspell abilities. Native sensory immunity, save features, typed cover, nonspell incapacitation (generating creature level), action restrictions and ordinary disruption checks are reused. Unsupported attack/move/other traits, unresolved reactions, linked actors, hidden direct targets, confused recipients and limited-use policies fail closed. Current geometry is native 2D grid area approximation. Transaction changes preserve native damage, condition and initiative handling; a future board adapter must present receipts and initiative changes and route legacy handlers exclusively. No new persistent save fields, actual monster registrations, or board/AI dispatch. Frequency counters, source-scoped immunities, contextual DCs, nonspell healing and complex actions remain follow-up. Regression fixtures are synthetic, not assertions of published RAW.
