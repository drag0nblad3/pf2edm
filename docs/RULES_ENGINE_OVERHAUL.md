# PF2EDM — Tag-driven rules engine overhaul

Status: Proposed implementation roadmap (2026-12-02).
Baseline: main, 2785a34cc97ef02f071ba581dfec4c31985f224f.
This document is a plan, not a claim that the architecture has been implemented.

## Objective and current state

Implement each general PF2e rule once and automatically inherit it wherever it applies: player and enemy actions, feats, spells, equipment, ancestry and class features, skill actions, hazards and future imported content. The application should become a rules engine with a game interface, not an interface containing thousands of independent rules implementations.

At the baseline, TacticalCombatBoard.tsx (7,382 lines) contains weapon traits, precision damage, spell incapacitation and specialized class-action logic. combatEngine.ts (1,737 lines) supplies combat state and calculations; pf2eRules.ts (406 lines) supplies fundamental calculations; rulesFilter.ts (631 lines) handles content filtering and character eligibility. Preserve and reuse correct existing logic. Move mechanical decisions out of React incrementally rather than replacing the whole application at once.

## 1. Target architecture

```mermaid
flowchart TD
    A[Feats, spells, items, enemies, basic actions] --> B[Normalized rule definitions]
    B --> C[Universal action resolver]
    T[Trait registry] --> C
    M[Predicate-based modifiers] --> C
    E[Conditions and effects] --> C
    X[Explicit exceptions] --> C
    S[Subordinate actions] --> C
    C <--> R[Events and reaction windows]
    C --> D[Resolved state and traceable game events]
    D --> U[Player interface]
    D --> I[Enemy AI]
    D --> F[Fight simulator]
```

The resolver must be independent of React, graphics, external AI services and player input. All callers use the same mechanical rules. TacticalCombatBoard becomes presentation and input; combatEngine retains encounter management and positioning or delegates those to shared modules; pf2eRules retains or delegates pure numerical helpers; rulesFilter remains concerned with filtering and eligibility.

## 2. Development stages

### Stage 1 — Normalize traits and rule definitions

- Define a canonical trait registry and normalized action/effect definitions with stable source IDs, costs, targets, requirements, traits and mechanical effect definitions.
- Normalize case, aliases and parameterized traits (Deadly d8, Fatal d10, Reach, etc.). Distinguish action, weapon, creature, spell and effect traits; distinguish mechanical traits from classification tags.
- Preserve original imported data and source identifiers. Detect unknown, missing and conflicting traits; report unsupported semantics instead of assuming they do nothing.
- Explicitly distinguish legacy and remastered rules. Do not infer mechanics by arbitrary substring searches in descriptions.

### Stage 2 — Universal action resolver

Route basic actions, enemy abilities, feats, spells and item activations through the same pipeline:

1. Identify action and source.
2. Construct mechanical context (actor, targets, source, traits, check/roll options, encounter history).
3. Check requirements, permissions and restrictions.
4. Validate targeting, range, costs and resources.
5. Resolve applicable modifiers.
6. Process costs, triggers and reactions at their proper timing.
7. Resolve checks, damage and effects.
8. Commit state changes and emit traceable combat events.

Support pure, side-effect-free availability queries with explicit rejection reasons. Preview and AI planning must not consume resources or roll dice. Execution revalidates against current state. Support deterministic injected randomness, interrupted actions, and transactions that cannot double-spend on retries. Preserve RAW costs on disruption; do not blindly roll back legitimate consequences.

### Stage 3 — Mechanical trait inheritance

| Priority | Trait | Shared behavior |
| --- | --- | --- |
| P0 | Attack | MAP and attack tracking under the applicable timing rules |
| P0 | Manipulate | Restrictions and reaction triggers |
| P0 | Concentrate | Conditional restrictions |
| P0 | Move | Movement-related triggers |
| P0 | Agile | Reduced MAP for the applicable attack |
| P0 | Incapacitation | Degree adjustments with correct source-level/rank thresholds and direction |
| P0 | Flourish | Once per turn |
| P1 | Finesse | Permitted attack attribute selection, not damage attribute substitution |
| P1 | Press | Attack sequencing requirements |
| P1 | Finisher | Panache and subsequent Attack-action restrictions |
| P1 | Rage | Interaction with rage restrictions |
| P1 | Auditory, Visual | Sensory requirements and applicability |
| P1 | Mental, Emotion, Fear | Applicable defenses and immunities |
| P1 | Fortune, Misfortune | Roll modification restrictions and cancellation |
| P2 | Linguistic | Communication requirements |
| P2 | Stance | Stance lifecycle and exclusivity |
| P2 | Sweep, Forceful | Weapon-specific attack history |
| P2 | Deadly, Fatal | Critical damage construction |
| P2 | Poison, Disease | Applicable affliction rules |

Some traits provide context for other rules rather than executing standalone behavior. Do not indiscriminately propagate parent, item, weapon or creature traits to every effect. Bravado and other class-specific traits must also be registered as their governing features are migrated.

### Stage 4 — Predicate-based rule elements

Feats, conditions, equipment and class features register reusable rules rather than requiring every action to know about every feature. Example proposed definition:

```json
{
  "type": "modifier",
  "selector": "saving-throw",
  "modifierType": "status",
  "value": 1,
  "predicate": { "effectTraits": ["fear"] }
}
```

Applicable saves receive this modifier irrespective of the effect's source. Provide rule element types for flat and damage modifiers, degree adjustments, roll substitutions, action restrictions and permissions, resources, temporary effects, granted actions and proficiencies, immunities/weaknesses/resistances, speed/movement, frequency, triggered reactions, conditional trait changes and choice-dependent effects.

Translate supported Foundry PF2e rule elements using the existing bundled compendium import infrastructure. Retain raw source information and explicit unsupported-element diagnostics; do not assume Foundry elements can be executed directly. Keep imports reproducible and avoid runtime dependence on remote services.

### Stage 5 — Unified conditions and effects

| Condition | Shared inherited behavior |
| --- | --- |
| Frightened | Status penalties to checks and DCs; scheduled reduction |
| Clumsy | Dexterity-based checks and DCs |
| Enfeebled | Strength-based checks and DCs |
| Stupefied | Mental penalties and spellcasting disruption |
| Restrained | Action restrictions |
| Slowed | Reduced action recovery |
| Quickened | Additional restricted action |
| Persistent damage | Damage and recovery at correct timing |
| Off-guard | Circumstance penalty to AC |
| Sickened | Penalties, consumption restrictions, recovery |

Support sources, values, durations, removal requirements, overlapping/nested effects and condition interactions. Also handle unnamed temporary effects. Distinguish rules that grant a condition from rules that are activated by that condition. Prevent duplicate application during migration.

### Stage 6 — Centralized numerical resolution

One authoritative calculation for checks, DCs and damage: typed bonus and penalty stacking, proficiency, MAP, fortune/misfortune, cover, critical damage, damage types, precision damage, immunities, resistance, weakness, temporary HP and mitigation.

Return a trace of applied and suppressed modifiers, their sources and reasons. Handle context-dependent applicability, damage instances and damage ordering explicitly. Reuse existing correct numerical helpers instead of introducing competing implementations.

### Stage 7 — Activities and subordinate actions

Compose basic actions instead of reimplementing them. Example: Sudden Charge (two-action activity) consists of Stride, Stride and an optional Strike under its stated requirements. Strides retain applicable movement rules; the Strike retains applicable attack rules; the parent controls action costs and specific exceptions.

Support Spellstrike, Flurry of Blows, Hunted Shot, Double Slice, Quick Draw, reaction Strikes and enemy multiattack activities. Parent/subordinate traits remain distinct wherever RAW requires. Support delayed MAP increases, shared costs, sequential resolution, interruption and explicit exceptions without charging subordinate actions again.

### Stage 8 — Event and reaction engine

| Category | Events |
| --- | --- |
| Encounter | Initiative, start, end |
| Turn | Start, end, action recovery |
| Action | Declared, started, completed, disrupted |
| Movement | Leave square, enter square, cross reach |
| Check | Before roll, after roll, degree determined |
| Damage | Before mitigation, after mitigation, HP lost |
| Condition | Apply, increase, reduce, remove |
| Creature | Dying, unconscious, defeated |
| Exploration | Rest, daily preparations, elapsed time |

Reactive Strike, Shield Block, Nimble Dodge, champion reactions and enemy reactions subscribe to the relevant events. Support ordered timing windows, player or AI choices, interruption, nested reactions and prevention of duplicate triggers. The headless resolver pauses/resumes through explicit state, not UI-specific callbacks.

### Stage 9 — Data-driven exceptions

Specific rules override general rules. An exception must target an individual restriction, cost, modifier or trigger rather than disable all inherited behavior. For example, permission to use a particular Concentrate action while raging does not remove all Rage restrictions.

Document deterministic precedence, scope, provenance and conflict handling. Include the exception in the rule trace. Permit bespoke mechanics only through the same resolver and typed event/effect interfaces.

### Stage 10 — Existing content migration

| Batch | Content |
| --- | --- |
| 1 | Basic combat and skill actions |
| 2 | Conditions and fundamental combat mechanics |
| 3 | Weapons, armor, shields and runes |
| 4 | Core class features |
| 5 | Cantrips and rank 1–3 spells |
| 6 | Class feats below level 6 |
| 7 | Low-level skill and ancestry feats |
| 8 | Creatures level 4 and below |
| 9 | Consumables and other magical equipment |
| 10 | Higher-level and supplemental content |

Use prior audits as regression requirements. Migrate vertical slices across all callers (UI, AI, simulator), with exactly one authoritative implementation of each migrated rule. Keep compatibility adapters narrow and remove legacy paths only after parity and coverage are verified.

## 3. Proposed module structure

```text
src/lib/rules/
  core/
    actionResolver.ts
    ruleContext.ts
    ruleRegistry.ts
    predicates.ts
    ruleElements.ts
    exceptions.ts
    events.ts
    transactions.ts
  traits/
    actionTraits.ts
    weaponTraits.ts
    effectTraits.ts
    creatureTraits.ts
  resolution/
    checks.ts
    modifiers.ts
    damage.ts
    targeting.ts
    resources.ts
    reactions.ts
    activities.ts
  effects/
    conditions.ts
    durations.ts
    afflictions.ts
    immunities.ts
  definitions/
    basicActions.ts
    skillActions.ts
    classFeatures.ts
  integration/
    compendiumAdapter.ts
    foundryRuleAdapter.ts
    legacyAdapter.ts
  diagnostics/
    coverage.ts
    ruleTrace.ts
    validation.ts
```

Names are proposed, not mandatory. Avoid empty scaffolding or duplicated helpers; adjust module boundaries to actual code during implementation.

## 4. Automated coverage auditing

Produce a machine-readable and human-readable report keyed by stable content identifiers and source/rule dependencies. Distinguish fully automated, inherited mechanics implemented, partially automated, manual adjudication required, unsupported rule elements, missing mechanical definitions and conflicting/duplicate implementations.

Query spells, feats, items or creatures depending on unimplemented rules. Implementing a shared trait should improve coverage for all applicable entries, but recognition of all traits does not mean a content entry is fully automated. Track unique effect semantics, requirements, targeting, resources, durations and reactions separately. Use reports to prioritize low-level coverage and detect regressions.

## 5. Testing and acceptance

| Test area | Acceptance |
| --- | --- |
| Trait inheritance | Equivalent applicable behavior across feat, spell, item, basic action and enemy sources |
| Modifier stacking | Correct typed bonus/penalty stacking and trace |
| Activities | Correct costs, subordinate rules, MAP and interruption |
| Exceptions | Specific overrides are narrow and deterministic |
| Reactions | Correct timing, choices, disruption and no duplicate triggers |
| State lifecycle | Correct conditions, durations, action/resource usage |
| Imports | No silent mechanical data loss; unsupported elements are visible |
| Regression | Previously audited behavior remains correct |
| AI parity | AI and players use same validation and execution |
| Simulation | Deterministic reproducible encounters; simulator uses actual engine |
| Save compatibility | Existing characters/campaigns load and remain usable |

Use targeted tests for each changed subsystem; broader integration, type checking, compendium checks and build verification at relevant migration milestones. Include positive, negative and cross-source cases. Test that legacy and inherited effects are never both applied. Run focused headless scenarios without relying on React or external AI. Document test commands/results and outstanding coverage in each implementation batch.

## 6. Permanent architectural constraints

- No duplicated implementations of general PF2e rules or new core combat mechanics in React.
- No silent loss of imported mechanical data, silent house rules, or unreported deviations from RAW.
- No Gemini or other external AI dependency for rules resolution.
- No automatic rune progression.
- No separate mechanical rules engine for enemies.
- No duplicate application of legacy and inherited mechanics.
- Preserve existing character and campaign saves; version and migrate state when needed.
- Specific exceptions must be explicit, scoped and traceable.

## 7. Implementation batches

Use these checkboxes to track completion; a batch is complete only when integrated and verified, not merely scaffolded.

| Batch | Deliverables | Priority |
| --- | --- | --- |
| A | Trait registry, normalized context, initial diagnostics | Critical |
| B | Action resolver, validation, resource management | Critical |
| C | Shared checks, modifiers, conditions | Critical |
| D | Damage and weapon traits | Critical |
| E | Event engine, activities and reactions | High |
| F | Rule elements and Foundry adapters | High |
| G | Core class, spell and feat migration | High |
| H | Enemy migration and simulator integration | High |
| I | Comprehensive automated coverage auditing | High |
| J | Remove obsolete implementations and consolidate | High |

- [ ] A — Initial trait/context foundation and diagnostic tests.
- [ ] B — Resolver integrated with basic actions and explicit cost tracking.
- [ ] C — Shared checks and condition resolution in live execution.
- [ ] D — Damage and weapon trait migration.
- [ ] E — Events, reactions and activity composition.
- [ ] F — Predicate-based rule elements and importer adapters.
- [ ] G — Core class/spell/feat migration, prioritized by low level.
- [ ] H — Enemy parity and headless simulator integration.
- [ ] I — Coverage reporting expanded across content sources.
- [ ] J — Legacy cleanup, integration verification and documentation.

Expand coverage diagnostics from Batch A onward, not just Batch I. Earlier batches may introduce minimal hooks needed for subsequent vertical slices. Coordinate overlapping changes from parallel audit branches; avoid broad rewrites in shared files until their migration point.

## 8. Coordinate ongoing content audits

| Audit area | Revised focus |
| --- | --- |
| Core mechanics | Shared rules engine |
| Class feats | Reusable rule elements and specific exceptions |
| Spells | Effect definitions and spell traits |
| Skills | Shared action definitions |
| Ancestries | Passive modifiers and granted abilities |
| Equipment | Item traits and equipment rule elements |
| Enemies | Imported data fidelity and action definitions |

Continue correcting bad source data and preserving audit findings. Avoid investing in isolated mechanical implementations that the new architecture will replace. Convert each discovered systemic bug into a shared regression test when possible.

## 9. Definition of done

All supported mechanical actions use one authoritative resolver across player UI, AI and fight simulator. General trait and condition behavior is inherited from shared rules; activity costs, subordinate actions and exceptions are correct and traceable. Import limitations and partial automation are visible. Previously supported content and saves continue to work, and obsolete duplicated paths are removed after verified parity.

The plan adopts incremental migration to minimize regressions and conflicts. Exact upstream Foundry rule-element compatibility, full trait inventory and additional legacy call sites must be investigated during implementation. This plan does not authorize silently changing RAW or declaring unimplemented content complete.
