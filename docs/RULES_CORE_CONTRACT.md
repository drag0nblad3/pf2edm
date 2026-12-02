# Agent A — Wave 1 core contract handoff

Branch: `rules/A-core`. This is an independent, opt-in foundation; no live combat code has been migrated.

## Public interface and owners

Import `src/lib/rules/core/contracts.ts` for engine-neutral DTOs; `predicates.ts` for shared predicate evaluation; `exceptions.ts` for exact-target precedence; `ruleRegistry.ts` for action and element registration; `transactions.ts` for state envelope, receipt and change application; `actionResolver.ts` for the headless lifecycle. Do not create rival versions of these primitives.

| Agent | Handoff |
| --- | --- |
| B | Normalize TraitRef values and build distinct TraitSets; expose trait restrictions, modifiers and events through resolver ports. |
| C | Consume RuleModifier and RuleContext; own selectors, applicability, stacking, checks and damage. No numerical formula lives in Agent A's resolver. |
| D | Implement validate/pay/mutate adapters for state, effects and resources. Validate aggregate costs, not each independently. |
| E | Own events.ts and reaction implementation. Use RuleEvent, EventResolution, ReactionChoice and transaction IDs; propose continuation/resume contract extension before wiring pending choices. |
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
- Cost exceptions target stable cost IDs. Initial definition requirements have IDs of the form actionId:requirement:index; do not reorder an indexed requirement after publication. A later contract revision should introduce explicitly named requirement definitions before mass content migration.
- Exceptions match exact domain and rule ID, then predicate. Highest authored integer priority wins; equal priority with distinct operations/values is a hard conflict, equivalent operations select lexicographically smallest ID for stable trace. No broad trait suppression. Restriction suppression and cost suppression/replacement are supported centrally. C/B/E must validate their own modifier/trigger replacement values and use the same exception evaluator.
- State mutation is an all-or-nothing publication of a new envelope and receipt. A rules-valid disruption commits costs and reaction effects, not the disrupted action's effect. Errors publish nothing. Same ID and same request returns original receipt without new RNG draws or charges; different request with same ID fails. Check revision before execution; H must compare-and-swap the entire envelope on storage, not just state. The core does not by itself provide concurrent storage isolation.
- The current event ordering is declaration -> paid costs -> started window -> effect or disruption -> terminal event. This is a synchronous slice only; E owns more granular RAW windows, activities, subordinate actions, interrupt timing and resumable execution. Pending windows are rejected without publishing provisional state. An injected RNG may already have advanced before a failed/pending transaction; E/H must persist or reconstruct transaction-local RNG for retry/resume.
- The registry currently collects definition-local elements. Actor/equipment/condition element providers, dynamic trait handlers and effect-level resolution are the next shared wiring step; no full rule inheritance is claimed yet.

## Focused verification

Run `bun tests/rules-core.test.ts` (no compendium refresh or full build required). The fixture covers pure previews, invalid targets, stale revision, normal execution, receipt replay, request-ID conflict, disruption, unsupported pending windows, exact exception scope and conflict, trait domains, unsupported elements and duplicate mutation rollback.

The initial connector session cannot clone the repository or run Bun. Test execution is pending CI; do not mark Wave 1 verified until checks run and other agents confirm the interface. No runtime save formats or legacy handlers have changed.

## Capability-gap register (initial)

| ID | Gap | Owner | Acceptance |
| --- | --- | --- | --- |
| A-01 | Collect active actor/target/equipment/condition elements and refresh applicability after windows | A + D/F | Cross-source modifier fixture with state change |
| A-02 | Explicit named requirement IDs and validation trace | A | Reordering unrelated requirements cannot change exception target |
| A-03 | Resumable transaction, deterministic random checkpoint, explicit decision IDs | A + E | Pause/resume with costs, reactions and roll replay exactly once |
| A-04 | Authoritative store CAS + save/receipt retention policy | H + A | Concurrent stale action cannot commit; save reload prevents duplicate spend |
| B-01 | Canonical trait registry and trait-aware restrictions | B | Equivalent inherited trait rules across sources |
| C-01 | Numerical modifier and damage pipeline | C | Typed stacking/mitigation traces and RAW fixtures |
| D-01 | Resource/effect mutation handlers | D | Aggregate costs, action restrictions, duration timing |
| E-01 | Full timing and activity composition | E | Nested reactions and subordinate action fixtures |
| F-01 | Import adapters and unsupported semantics | F | Source retention and actionable unsupported diagnostics |
| G-01 | Coverage and cross-source regression harness | G | Report partial automation independently from recognized traits |
| H-01 | Shared basic-action vertical slice | H | Identical UI/AI/simulator validation, no duplicated legacy handling |

Do not implement these gaps privately in content-specific code. This document is the initial register; use narrowly scoped PRs or issues for updates to avoid multi-agent edit conflicts.
