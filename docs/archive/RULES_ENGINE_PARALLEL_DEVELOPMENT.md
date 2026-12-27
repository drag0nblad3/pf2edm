# PF2EDM — Parallel rules-engine development

Status: Proposed coordination plan, 2026-12-02.
Companion to [Rules Engine Overhaul Roadmap](../RULES_ENGINE_OVERHAUL.md). The roadmap remains the authority for mechanical requirements; this document defines parallel workstreams, ownership, dependencies and integration gates.

## 1. Approach

Start eight foundational agents in parallel, expanding to eight additional content migration workstreams once shared engine interfaces are operational. Divide work by mechanical responsibility rather than letting each content category independently implement general PF2e rules. Each workstream should have its own branch and narrowly scoped changes.

## 2. Foundational assignments

| Agent | Workstream | Primary ownership | Initial work |
| --- | --- | --- | --- |
| A | Architecture and coordination | rules/core/ (except delegated event implementation) | Shared contracts, context, action resolver, transactions, exception precedence |
| B | Trait inheritance | rules/traits/ | Canonical registry, normalization, parameterized traits, applicability and trait handlers |
| C | Numerical mechanics | rules/resolution/checks.ts, modifiers.ts, damage.ts | Typed stacking, checks, degrees, MAP, critical hits, precision damage and damage mitigation |
| D | Conditions and state | rules/effects/, rules/resolution/resources.ts | Conditions, durations, afflictions, temporary effects, action economy, frequency and resources |
| E | Events and activities | rules/core/events.ts implementation, rules/resolution/reactions.ts and activities.ts | Reaction timing, event dispatch, subordinate actions, interruption and sequencing |
| F | Imports and rule elements | rules/integration/ (except runtime compatibility adapter), compendium import scripts | Foundry rule-element inventory, fidelity, adapters, unsupported-element diagnostics |
| G | Auditing and verification | rules/diagnostics/, cross-subsystem integration tests | Trait inventories, coverage reporting, RAW fixtures, regression and cross-source tests |
| H | Runtime integration | rules/integration/legacyAdapter.ts and existing runtime integration points | Call-site inventory, compatibility planning, UI/AI/simulator migration |

Paths are relative to src/lib/ unless explicitly identified otherwise. The proposed module boundaries can be adjusted by Agent A before implementation. Each agent owns its own focused subsystem tests; G owns cross-subsystem tests. C owns numerical immunity/weakness/resistance resolution; D owns lifecycle and effect declarations. B owns trait semantics and delegates numerical calculations to C and state transitions to D, avoiding duplicate implementations.

### A — Architecture and coordination

- Publish minimal shared contracts early: normalized action/effect definitions, rule context, predicates, modifier interfaces, event payloads, state changes, result traces and exception scope.
- Own action validation/execution lifecycle, transactional semantics, exception precedence, shared type definitions and contract changes.
- Define an extensible rule-element registration interface and coordinate with F on imported rule-element requirements.
- Own the authoritative state-mutation contract; coordinate implementations with D, E and H.
- Resolve cross-workstream design conflicts and maintain integration gates.

### B — Trait inheritance

- Inventory existing traits, canonicalize aliases and parameterized values, and distinguish action, weapon, effect, spell and creature traits.
- Implement the P0/P1/P2 trait sequence in the roadmap.
- Express inherited restrictions, triggers and modifiers through shared contracts, not direct edits to UI or separate numerical formulas.
- Report unknown or unsupported trait semantics.

### C — Numerical mechanics

- Consolidate typed modifier stacking, checks/DCs, MAP, degrees of success, critical damage and damage mitigation.
- Handle precision damage, damage instances, immunities, weaknesses, resistances and applicable ordering.
- Provide deterministic pure functions and explainable result traces.
- Reuse existing correct math; coordinate weapon trait calculations with B and effect inputs with D.

### D — Conditions and state

- Define effects, condition sources and values, duration timing, afflictions and state transitions.
- Implement resource tracking, action economy, frequency limitations and restricted extra actions.
- Expose applicable modifiers and restrictions via shared interfaces.
- Coordinate lifecycle timing with E and transaction semantics with A.

### E — Events and activities

- Initially research RAW timing and write fixtures for reactions, activities and subordinate actions.
- Once contracts exist, implement event dispatch, ordered reaction windows, pause/resume, interruption, nested reactions and duplicate-trigger prevention.
- Build activity composition, shared costs, explicit exceptions and sequencing (including delayed MAP).
- A owns the public event contracts; E owns the delegated event implementation.

### F — Imports and rule elements

- Inventory Foundry PF2e rule elements, predicates, source fields, and importer data-loss gaps.
- Preserve original mechanical data and provenance. Build adapters for supported elements and report unsupported elements explicitly.
- Work with A to implement generic rule-element semantics; use B/C/D/E APIs rather than recreating those mechanics.
- Keep compendium generation reproducible and bundled, with no runtime remote-service dependency. Coordinate generated-data updates to avoid conflicting regenerations.

### G — Auditing and verification

- Build coverage diagnostics from the beginning, tracking trait support separately from complete content automation.
- Convert previous audit findings to regression fixtures and cross-source cases.
- Detect missing mechanical definitions, unsupported elements, bypasses and potential duplicated implementations.
- Test RAW behavior, save compatibility, resolver/AI parity and deterministic simulation. Record outstanding manual adjudication and limitations.

### H — Runtime integration

- Initially inventory existing action handlers, state mutations, legacy numerical paths, AI call sites and simulator entry points.
- Prepare compatibility adapters and a vertical-slice migration sequence.
- Own edits to TacticalCombatBoard.tsx and combatEngine.ts during migration; coordinate edits to existing helpers with their subsystem owners.
- Route player UI, AI and fight simulator through the same resolver. Keep presentation separate from mechanics.
- Own integration cleanup and coordinate save migration under a single assigned owner. Remove legacy paths only when verified replacements are operational.

## 3. Dependencies and synchronization waves

Waves are integration milestones, not elapsed-time estimates or barriers that prohibit independent work.

```mermaid
flowchart TD
    A[A: Shared contracts and resolver] --> B[B: Traits]
    A --> C[C: Numerical mechanics]
    A --> D[D: Conditions and resources]
    A --> E[E: Events and activities]
    A --> F[F: Import adapters]
    B --> H[H: Runtime integration]
    C --> H
    D --> H
    E --> H
    F --> M[Content migration]
    H --> M
    G[G: Diagnostics and regression tests] -. supports every wave .-> H
    G -. verifies .-> M
    M --> Z[Parity and legacy cleanup]
```

| Wave | Synchronization milestone |
| --- | --- |
| 1 | Shared contracts merged; subsystem foundations and rule inventories underway |
| 2 | Working trait, numerical, condition and event primitives with focused tests |
| 3 | Complete basic-action vertical slice using the resolver across runtime callers |
| 4 | Complex activities, imported rule elements and parallel content migration |
| 5 | Runtime parity, regression verification, save compatibility and legacy cleanup |

A is the critical initial coordination path, not a reason for other agents to remain idle. B/C/D/F/G can inventory, implement independent pure functions or create fixtures immediately. E can research reaction semantics and develop tests before the event contract lands. H can map legacy call sites and prepare the migration strategy before the resolver is operational.

## 4. Expanded content migration assignments

Start these once the shared APIs needed by each workstream are available. Existing audit agents may continue source-data verification and regression fixture work immediately.

| Agent | Migration responsibility |
| --- | --- |
| I | Basic and skill actions |
| J | Fighter, Ranger, Rogue, Monk |
| K | Barbarian, Champion, Swashbuckler |
| L | Spellcasting classes and shared spellcasting rules |
| M | Spells and cantrips |
| N | Ancestry, general and skill feats |
| O | Equipment, runes and consumables |
| P | Enemy abilities and bestiary integration |

These assignments are an initial division, not an exhaustive class list. Allocate remaining classes and supplemental content by source ownership as migration progresses. Prioritize the roadmap's low-level targets. Migration agents primarily author declarative definitions and tests using shared mechanics. A missing general capability must be recorded and routed to its subsystem owner rather than implemented as a private workaround.

Define content-specific file ownership before agents begin editing. For shared definition files, partition by source/category or have a designated owner integrate contributions. Agent H retains ownership of runtime integration points, and F retains ownership of importer scripts. Agent I coordinates any overlapping skill feat work with N; L coordinates spellcasting mechanics with M.

## 5. Repository coordination

- Use one branch per workstream (suggested: rules/A-core, rules/B-traits, etc.), with separate reviewable commits and pull requests.
- Merge minimal shared interfaces early; base subsequent work on the updated main branch and rebase or merge carefully.
- Assign one primary owner to each shared module. Coordinate contract changes with A; coordinate runtime edits with H.
- Avoid parallel broad rewrites of TacticalCombatBoard.tsx, combatEngine.ts, shared state types, or generated compendium artifacts.
- Maintain a shared capability-gap register (issue or tracked document): required rule, affected content, owning workstream, dependency, regression case and status.
- Every new mechanic needs focused tests. Agents run relevant tests during development and broader integration checks at synchronization milestones.
- No content agent may bypass the resolver or implement a duplicate general rule.
- Confirm that migrated rules cannot execute both inherited and legacy handlers.
- Preserve existing audit fixes; merge conflicts require semantic review rather than blindly preferring one side.
- PR summaries should record owned files, contract dependencies, tests actually run, limitations and remaining migration work.

## 6. Single-owner responsibilities

| Responsibility | Owner / coordination |
| --- | --- |
| Shared type definitions | A |
| Action execution lifecycle | A |
| Exception precedence | A |
| Authoritative combat-state mutation contract | A, with D/E implementing delegated state transitions |
| Save format migrations | H or a single explicitly delegated owner |
| Final legacy code removal | H, with G verification |

Other agents may submit requirements, proposed interface changes and tests, but must not independently create competing implementations.

## 7. Starting checklist

- [ ] A: establish and merge the minimal shared contract and ownership map.
- [ ] B: inventory and normalize traits; prepare shared inheritance fixtures.
- [ ] C: inventory numerical helpers; build pure calculation foundations.
- [ ] D: inventory conditions, state and resource lifecycle; implement independent primitives.
- [ ] E: document event timing and reaction/activity fixtures; coordinate event contract.
- [ ] F: inventory Foundry rule elements and data loss; design translation coverage.
- [ ] G: establish initial diagnostics and reusable RAW regression fixtures.
- [ ] H: inventory runtime call sites and plan basic-action vertical slice.
- [ ] Agree on the capability-gap register and cross-agent PR process.
- [ ] Wave 1 gate: contracts and ownership confirmed, independent tests available.
- [ ] Wave 2 gate: subsystem primitives verified and compatible.
- [ ] Wave 3 gate: shared resolver executes basic actions in actual runtime.
- [ ] Wave 4 gate: expand content workstreams as their dependencies become available.
- [ ] Wave 5 gate: verify parity, coverage, saves and remove obsolete paths.

## 8. Scope and caveats

This plan is intended to support eight foundational workstreams and up to sixteen distinct assignments as implementation matures. It does not imply that sixteen agents must operate concurrently, that any agent sessions have been launched, or that work is complete. Actual concurrency depends on available execution capacity and shared-interface maturity. Architecture and integration owners should resolve exact file boundaries in Wave 1. The original roadmap's RAW, local execution, import fidelity, no automatic rune progression, and save compatibility requirements remain in force.
