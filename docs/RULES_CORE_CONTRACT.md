# Agent A — Wave 1 core contract handoff

Branch: `rules/A-core`. This is an independent, opt-in foundation; no live combat code has been migrated.

## Public interface and owners

Import `src/lib/rules/core/contracts.ts` for engine-neutral DTOs; `predicates.ts` for shared predicate evaluation; `exceptions.ts` for exact-target precedence; `ruleRegistry.ts` for action and element registration; `transactions.ts` for state envelope, receipt and change application; `actionResolver.ts` for the headless lifecycle. Do not create rival versions of these primitives.

| Agent | Handoff |
| --- | --- |
| B | Normalize TraitRef values and build distinct TraitSets; expose trait restrictions, modifiers and events through resolver ports. |
| C | Consume RuleModifier and RuleContext; own selectors, applicability, stacking, checks and damage. No numerical formula lives in Agent A's resolver. |
| D | Implement validate/pay/mutate adapters for state, effects and resources. Validate aggregate costs, not each independently. |
| E | Own events.ts and reaction implementation. Use RuleEvent, EventResolution, ReactionChoice, ReactionDecision, ActionInstance and the published pending-envelope/resume protocol. Own the continuation contents and actual reaction/child timing. |
| F | Register supported RuleElementHandler types; emit explicit issues for unsupported or malformed data. No arbitrary evaluation of source descriptions. |
| G | Use RuleIssue/RuleTrace to distinguish unsupported content and complete automation; own cross-subsystem fixtures. |
| H | Own legacy adapter and all runtime edits. Construct facts/options from authoritative state, route all callers through one resolver, publish whole snapshot atomically. |

## Contract invariants

- IDs must be stable, unique in their applicable namespace, and source-aware. Entity IDs refer to combat participants, not content identifiers. Transaction IDs uniquely identify one immutable request; change/event IDs must be unique within the transaction, including delegated events.
- Trait domains are intentionally separate. No automatic inheritance from weapons, parent actions or creature traits into action/effect traits. B decides the explicit applicable trait composition. Normalize before evaluation; predicates compare canonical IDs exactly.
- Context facts/options are derived from authoritative state and permitted selections. The context adapter never trusts arbitrary caller-supplied mechanical values. Source, actor, targets and action identity are set by the resolver. Target count and uniqueness are checked centrally; actual reach, line of effect, permissions and resource restrictions are delegated to validation.
- Predicates are JSON-safe and support all/any/not, option membership, domain-specific traits and exact structural fact equality. An absent fact is distinct from null. Unsupported syntax must be diagnosed at import; do not coerce unknown predicates to false under negation.
- Availability is synchronous and does not accept RNG, pay costs or publish changes. Execution revalidates a cloned snapshot. Definitions marked partial/manual are rejected rather than treating logged prose as automated mechanics.
- All ports except injected random draws are pure: no network, UI, external state mutation or non-deterministic side effects. State is structured-clone compatible. Resolution ports produce changes, then a single mutation adapter applies them to the private working copy.
- Cost exceptions target stable cost IDs. New definitions must use RuleRequirement with a stable ID, predicate, optional source and failure message. Bare predicates retain the initial actionId:requirement:index compatibility format; do not reorder these legacy predicates.
- Exceptions match exact domain and rule ID, then predicate. Highest authored integer priority wins; equal priority with distinct operations/values is a hard conflict, equivalent operations select lexicographically smallest ID for stable trace. No broad trait suppression. Restriction suppression and cost suppression/replacement are supported centrally. C/B/E must validate their own modifier/trigger replacement values and use the same exception evaluator.
- State mutation is an all-or-nothing publication of a new envelope and receipt. A rules-valid disruption commits costs and reaction effects, not the disrupted action's effect. Errors publish nothing. Same ID and same request returns original receipt without new RNG draws or charges; different request with same ID fails. Check revision before execution; H must compare-and-swap the entire envelope on storage, not just state. The core does not by itself provide concurrent storage isolation.
- The current event ordering is declaration -> paid costs -> started window (which may suspend repeatedly) -> effect or disruption -> terminal event. E owns more granular RAW windows, activities, subordinate actions and interrupt timing. Every suspension publishes a locked envelope with the working state and explicit decision window; the committed state is unchanged until terminal resolution. See revision 3 below.
- ResolverPorts.contribute optionally gathers active actor/target/equipment/condition/trait elements and direct modifiers, exceptions, requirements and issues. It is called at validation and again after a successful start window. Contributors must filter elements to the applicable source/context and retain target-specific predicates for individual rolls; distinct instances need distinct stable occurrence IDs. Duplicate contribution IDs fail closed. After the window, modifier and exception contributions refresh; already paid costs and declaration requirements are not re-evaluated. E determines interruption and timing. Concrete provider adapters and effect-level resolution still require B/C/D/F/H integration.

## Focused verification

Run `bun tests/rules-core.test.ts` (no compendium refresh or full build required). The fixture covers pure previews, invalid targets, stale revision, normal execution, receipt replay, request-ID conflict, disruption, unsupported pending windows, exact exception scope and conflict, trait domains, unsupported elements and duplicate mutation rollback.

Initial batch passed targeted push and PR CI (runs 46978016590 and 46978041784) and installable web app build (46978041791). Wave 1 second batch passed targeted tests and the PR app build. Revision 3 adds multi-window suspension, serialized resume, idempotence, decline, disruption and stale response fixtures; check the new CI separately. Local execution remains unavailable. Do not mark Wave 1 fully verified until other agents confirm interface compatibility. No runtime save formats or legacy handlers have changed.

## Capability-gap register (initial)

| ID | Gap | Owner | Acceptance |
| --- | --- | --- | --- |
| A-01 | Provider contract and refresh implemented; concrete active-state adapters pending | A + B/D/F/H | Cross-source modifier fixture with state change and real adapters |
| A-02 | Named requirement IDs and validation trace implemented; regression passed | A | Reordering unrelated requirements cannot change exception target |
| A-03 | Random tape, resumable start window and explicit decision IDs implemented; E wiring and broader checkpoints pending | A + E | Pause/resume with costs, reactions and roll replay exactly once |
| A-04 | Reference atomic snapshot store implemented; production CAS and save/receipt retention pending | H + A | Concurrent stale action cannot commit; save reload prevents duplicate spend |
| B-01 | Canonical trait registry and trait-aware restrictions | B | Equivalent inherited trait rules across sources |
| C-01 | Numerical modifier and damage pipeline | C | Typed stacking/mitigation traces and RAW fixtures |
| D-01 | Resource/effect mutation handlers | D | Aggregate costs, action restrictions, duration timing |
| E-01 | Full timing and activity composition | E | Nested reactions and subordinate action fixtures |
| F-01 | Import adapters and unsupported semantics | F | Source retention and actionable unsupported diagnostics |
| G-01 | Coverage and cross-source regression harness | G | Report partial automation independently from recognized traits |
| H-01 | Shared basic-action vertical slice | H | Identical UI/AI/simulator validation, no duplicated legacy handling |

Do not implement these gaps privately in content-specific code. This document is the initial register; use narrowly scoped PRs or issues for updates to avoid multi-agent edit conflicts.

## Wave 1 revision 2 — transaction support

`transactionSupport.ts` exports RuleSnapshotStore and MemoryRuleSnapshotStore (headless reference). H must atomically compare-and-swap the complete encounter snapshot and receipts at the expected revision and publish presentation only after successful commit. This reference store is not a persistence implementation and does not establish production save migration. Use structured-clone-compatible state.

RecordedRandom wraps an injected RNG with a serializable tape and cursor; replay/rewind never draws again for recorded values. When restoring, supply the source already advanced past recorded draws, or independent entropy. Deterministic continuation of new draws requires the external seeded generator's own checkpoint (not encoded in the tape). E must integrate this with the pending-envelope protocol below. A pending result without resumeStart and a stable window ID is still rejected explicitly.

Compatibility: all new ports are optional; existing Wave 1 fixtures continue to work. Provider issues prevent execution. Element and direct contributions must not double-register the same occurrence. Providers should not emit an unsupported element from unrelated equipment into every action; F/G track unimplemented coverage separately and flag applicable unknown mechanics. Actual per-roll selector/target context and event handling are delegated to C/E. H's proposed first pilot (Raise a Shield or Stand depending on readiness) remains a runtime task.

## Wave 1 revision 3 — resumable action transactions

- Root execution identity is the immutable request ID, not the action definition ID. Root events/context carry an ActionInstance with ordinary mode and rootId equal to the request ID. E must assign distinct child instance IDs, parentId and subordinate/reaction mode for activity steps and triggered actions; child execution is internal to the root, not a new untrusted external request. Event IDs are occurrence IDs unique within the root. All child events retain the root transactionId.
- Implement ResolverPorts.resumeStart(state, action, continuation, decision, random) to opt into suspensions. onStart/resumeStart return EventResolution. Pending results provide a nonempty unique windowId, choice IDs, JSON continuation, and optional partial state changes/events/trace that legitimately occurred before suspension. A null choiceId explicitly declines. A choice ID is accepted only for the current offered window. E must revalidate eligibility and implement ordering, trigger deduplication, nested stack and proper interruption policy in its own continuation; this core does not decide RAW timing.
- Execute returns status pending with a new revision and PendingTransaction containing the paid working state, prepared action, accumulated effects/events, tape checkpoint, available choices and decision history. The envelope's state remains the last committed state. H must CAS the **entire** envelope before displaying the pending choice, use pending.workingState for read-only interim presentation as appropriate, suppress unrelated actions and never independently apply pending effects. Do not expose hidden rolls/continuation internals as player-facing data.
- Resume with the saved snapshot, ReactionDecision and expected revision. The response includes a stable unique decision ID scoped to the transaction, transactionId, windowId and selected choiceId or null. H authenticates who may answer; E revalidates the offered reaction against current working state. Resume does not call pay or onStart again. On another suspension, revision advances, working state accumulates and the earlier window cannot be answered again. On completion/disruption, the full working state is committed once, pending is cleared and decisions are stored in the terminal receipt.
- A duplicate execute/response returns the current pending state or final receipt, without new changes, revision or rolls. Reused IDs with different data, unoffered choices, stale revisions/windows, duplicate window IDs and unrelated actions reject. CAS must succeed before publishing new presentation; a replay result must not be applied as a new commit.
- This protocol is tested with JSON roundtrip of a synthetic snapshot, two decision windows, a partial effect, a reaction and a terminal disruption. Production pending saves, ruleset versioning, receipt pruning, authentication and deterministic source checkpoint persistence are H/A follow-ups. Tape restores recorded values, not the external RNG's future state. A technical failure on resume leaves the prior pending envelope intact; recovery/adjudication and RNG checkpoint rollback are not yet implemented. Never fall back to the legacy action.
- Only the start window can currently suspend through this API. Check/damage/movement and child activity execution require E's continuation stack or a future general phase protocol; do not claim full reaction/RAW coverage. The final resolve port is synchronous. No game or agent-specific subsystem files are modified.
