# PF2EDM — Automatic content engineering roadmap

**Status:** Active engineering plan, 2026-12-03.  
**Scope:** Automatic integration, with levels 1–5 as the initial gameplay target.  
**Authority:** This plan defines the next engineering sequence and acceptance gates. The existing [rules overhaul roadmap](RULES_ENGINE_OVERHAUL.md) remains authoritative for mechanical requirements, and audited native behavior remains protected. The [parallel development plan](archive/RULES_ENGINE_PARALLEL_DEVELOPMENT.md) records the earlier foundational workstream assignments; the A–D assignments below refer specifically to the current automatic integration agents.

## Objective

Move from constructing reusable rules infrastructure to proving end-to-end automatic gameplay integration. A legal low-level character, selected and equipped through the actual builder or supported import path, should be able to enter an appropriate encounter, use supported published mechanics, and save and resume without per-content handwritten execution or manual repair.

Do not create a second Foundry runtime. Reuse the native resolver, transactions, typed stacking, action economy, reaction windows, effect groups, clocks, grant graph and persistence. Keep the pinned licensed archive offline. Preserve existing audited behavior, backward compatibility and the prohibition on automatic bonus/rune progression. Unsupported mechanics must fail closed with an actionable diagnostic, not disappear or silently behave as complete.

### Starting checkpoint

- #130: reviewed monster and worn-save ownership repairs merged.
- #131: unified compiler and runtime context baseline merged after all eight CI workflows passed.
- #133: reviewed action composition baseline merged after all seven CI workflows passed.
- #134: expanded compiler and independent verification candidate passed stacked CI and was retargeted to main at the last confirmed check-in. Confirm actual current merge and CI status before relying on it.
- Independent candidate evidence covered six direct-save spell rank routes and all four degrees (24 transactions). Confirm landed evidence before promoting runtime coverage.
- #127: 24 below-minimum saving throw/Perception proficiency cases at levels 3–5 in controlled builder probes. #128: 76 weapon/slot diagnostic rows, including forced untrained weapon probes, selected weapon-group ownership and restricted spell resources. These are scoped findings, not proof that every probe is a legal build or unconditional defect.

This checkpoint records the agreed plan, not a live CI/coverage dashboard. Recompute against current main and the exact reviewed source revision.

## 1. Complete the integration baseline (M1)

Finish #134 and any independently verified, non-overlapping foundation work. Establish a common main baseline for all agents; reduce long-lived divergent branches and repeated reconciliation.

- Coordinator: inspect actual changed paths, resolve conflicts without discarding newer audited semantics, require fresh combined checks and application build before merge.
- Maintain persistent regression workflows that test the actual checked-out compiler, runtime and verification code together. Do not substitute successful isolated candidate tests for actual main evidence.
- Require exact commit/revision provenance and preserve production source ownership and checkpoint validation.
- Use smaller independently mergeable extensions thereafter. Keep new adapters and reviewed drafts non-activating until the relevant acceptance gate passes.

**Exit gate:** All reviewed foundations needed for the next vertical slices are merged; combined contract, native transaction, independent archive/evidence, typecheck and application checks pass on the same baseline. Remaining experimental capabilities are explicitly listed as deferred, not blockers to unrelated slices.

## 2. Fix character construction and progression (M2; start in parallel with M3)

Character construction errors undermine all subsequent combat testing. Use the existing shared progression, builder, imported-character reslicing and encounter initialization paths; do not establish a competing class progression engine.

| Problem | Implementation direction | Primary owner |
| --- | --- | --- |
| #127 saving throw and Perception proficiency | Acquire exact class features at the correct levels; derive reviewed rank increases via shared progression and explicit acquisition evidence | A, with B |
| #128 weapon proficiency | Use actual simple/martial/advanced/unarmed category, group and explicit class grants; respect untrained status | A, with B |
| Fighter weapon mastery | Persist and validate one selected weapon group; only apply the corresponding group-specific rank | A, with B |
| Class feature acquisition | Resolve exact class/feature IDs, level gates, dependencies, choices and lifecycle; remove stale grants when eligibility changes | A + B |
| Wizard curriculum / Cleric divine font | Separate restricted resource pools and eligible spell sets, not unrestricted extra spell slots | C, with A/B |
| Imported/downleveled characters | Preserve opaque imported totals where provenance is unknown; recompute only reviewed contributions; no double-counting | A |
| Independent correctness | Source-backed expected ranks, progression, choices, resources and negative cases; actual builder, reslice, encounter and save/load | D |

For #127, start with independently sourced unconditional rank upgrades. Review doctrine, eidolon and other conditional acquisition separately; do not lower unexplained above-minimum ranks merely to match a minimum oracle. For #128, distinguish forced/unsupported equipment probes from legal builds and subclass-specific grants. Do not guess missing spell slot tables or restricted spell eligibility from prose. B supplies exact source IDs, feature levels, reference/choice dependencies and unresolved cases. D maintains an independent oracle rather than reusing the production table as expected results.

Prefer data-driven reviewed feature progression over manually duplicating class tables, while retaining an explicit reviewed mapping where the archive lacks mechanical structure.

**Exit gate:** Re-run all 18 builder classes at levels 1–5, with legal baseline choices and targeted subclass/group variants. Resolve or explicitly adjudicate each #127/#128 diagnostic. Verify level changes, imported/downlevel reslicing, feature removal, category/group boundaries, restricted resource preparation/use/exhaustion and encounter/save-load parity. No unsupported case is silently reported as supported.

## 3. Complete the first automatic published-content pathway (M3)

The pivotal milestone is an actual vertical slice, not a synthetic handoff or a compiled rule count:

1. Published source archive: exact pinned root, edition, license, fingerprint and complete occurrence/dependency inventory.
2. Unified compiler: deterministic native-shaped definitions with explicit blockers and reviewed reference identities.
3. Authoritative acquisition: real character selection, class grant, equipped item or native cast/effect; independent owner/instance/choice evidence.
4. Runtime binding: complete relevant context, predicates, selectors, target, options, source lifetime and known statistic provenance.
5. Native execution: existing resolver and transaction path; explicit exclusive replacement of any overlapping native contribution.
6. Independent verification: real builder/encounter behavior, rule traces, resource/expiration behavior, save/load, negative cases and exact source parity.

Start with a small representative set of published vertical slices, in this order where dependencies permit:

| Pilot | What it must demonstrate |
| --- | --- |
| Incredible Initiative | Existing shadow parity becomes a real acquired feat and native initiative contribution. Retain existing native behavior until reviewed exclusive replacement is possible; test both Perception and skill initiative, stacking, removal and import/reload. |
| Shield Block | A reviewed class grant acquires the exact action/reaction once, with actual eligibility and ownership; no duplicate manual or inherited grant. |
| Runic Weapon | Exact physical weapon selection, source/rank scaling, reversible item alteration, existing rune provenance and expiration; no persistent or automatic rune progression. |
| One published sustained spell | Actual cast, source-owned effect group, action cost, Sustain/Dismiss/expiry and authoritative clock, with disruption and reload. Select the source after checking complete mechanics. |
| One published monster recharge ability | Exact encounter creature/ability acquisition, target and save composition, one resource debit, recharge clock, rejection while unavailable and checkpoint replay. Select a fully reviewed source; do not infer a recharge policy from text. |

The first successful pilot must be produced by the reusable compiler-to-runtime pathway, not a new bespoke implementation for that particular content entry. Keep review metadata separate from acquisition authority. A complete compiled root is not automatic permission to activate it. Reuse native handlers when they already provide the mechanic; verify exclusive ownership before switching providers.

**Exit gate:** At least the first passive slice executes through actual character construction, initiative and checkpoint reload with correct source trace and numerical parity, and fails safely on absent/stale/foreign acquisition, incomplete source inventory and duplicate providers. Extend to the remaining pilots as their required capabilities mature. No claim of whole-entry RAW verification until all applicable mechanics and dependencies are independently covered.

## 4. Finish the highest-value rule families (M4)

Use archive frequency as a starting signal, not a readiness or unlock metric.

| Rule family | Imported occurrences | Remaining engineering emphasis |
| --- | ---: | --- |
| FlatModifier | 8,046 | Scoped typed selectors, predicates, base provenance, exclusive stacking |
| RollOption | 5,129 | Complete producer inventory, authoritative options, toggles and lifecycle |
| ActiveEffectLike | 3,113 | Allowlisted derived-state fields, contextual values, mode/order and recalculation |
| ItemAlteration | 2,753 | Exact physical instance, typed properties, reversible contributions and provenance |
| DamageDice | 2,364 | Shared damage packets/riders, grouping, critical and contextual scaling |
| GrantItem | 1,910 | Exact dependencies, acquisition graph, removal, choice and suppression semantics |
| Aura | 1,568 | Native spatial membership, enter/exit, linked effect lifecycle and source teardown |
| ChoiceSet | 1,492 | Exact persisted choice, eligibility, dependencies and invalidation |

Total: 26,375 of 36,033 imported declarative rule occurrences (approximately 73.2%). Counts include embedded/repeated records, not unique playable roots, and are not counts of remaining unsupported mechanics.

D ranks capability work by unique low-level roots newly unblocked when the complete dependency graph and other missing capabilities are considered. A sole observed technical gap is not proof of executability. B should keep structured unsupported data and precise failure reasons. A and C implement reusable native capabilities, not per-entry special cases. Progressively activate compatible complete roots only after source, lifecycle, overlap and behavior gates pass.

**Exit gate:** Batch activation of reviewed passive roots is deterministic and repeatable; reports show distinct roots gained at each of the five stages, plus remaining blockers, rather than raw translator occurrence counts.

## 5. Expand active mechanics (M5)

Prioritize common low-level spells, monster abilities and class activities through the existing action composition infrastructure:

- Target selection, range, area geometry, visibility and legal recipients.
- Checks, saving throws, four degrees, damage packets, healing and conditions.
- Heightening and contextual scaling; shared outcomes and deterministic dice replay.
- Action costs, slots, focus points, charges, frequency and recharge; atomic resource consumption and disruption.
- Duration, expiration, turn boundaries, sustained effects, afflictions and linked groups.
- Nested actions and reaction/event-driven follow-ups via existing activity/reaction contracts.

Use reusable operations and reviewed declarative compositions. Coordinate with the existing native event/activity owner; do not fork reaction windows, damage settlement or resource tracking. Integrate existing multi-target/area routing with the shared recipient loop rather than maintaining competing resolution loops. Keep counteract and highly specialized transformation/exception mechanics lower priority until common paths are mature; preserve existing audited support.

**Exit gate:** Activate a batch of independently reviewed common spells and monster abilities via shared definitions; demonstrate exact geometry, per-recipient degrees, atomic debit, rollback/replay, expiry and source removal. Unsupported mechanics remain explicitly manual or blocked, never partially auto-executed as complete.

## 6. Systematic gameplay verification (M6)

Build generated and deterministic low-level gameplay tests on top of representative source-backed fixtures. Ensure generated builds obey legal choices or label diagnostic forced choices separately.

| Layer | Required evidence |
| --- | --- |
| Character generation | Ancestry, class, level, subclass and choice legality; actual progression and imported/resliced parity |
| Equipment/acquisition | Exact source ownership, slot/investment, grants, item instances, activation/removal and duplicate rejection |
| Encounter simulation | Actual native actions against appropriate monsters; checks, degrees, stacking, target context and resource costs |
| Lifecycle | Durations, turn boundaries, recharge, daily preparation, effect/parent removal, suppression and stale evidence |
| Persistence | Character and encounter save/load, pending transactions, source identity, replay and backward-compatible fallback |
| Coverage and gaps | Distinct roots and individual rule families; dependency-aware blockers, exact scope, reproducible failing fixtures |

Report the five stages independently: **imported → compiled → runtime-bound → executable → mechanically verified**. All stage claims must have exact commit/revision, complete inventory and evidence appropriate to the scope. Keep native scoped checks separate from whole-entry certification; retain manual/unsupported cases. Verification must detect duplicate mechanics, invalid references, unhandled rules, conflicting implementations and partial outcomes.

**Exit gate:** CI executes broad reproducible generated level 1–5 journeys and source-backed boundary fixtures, with actionable gap reports. A supported legal low-level character can enter a suitable encounter and use supported mechanics without manual intervention. Document remaining unsupported combinations; do not imply arbitrary legal character coverage before evidence supports it.

## Milestone sequence and priorities

| Milestone | Target outcome | Dependency |
| --- | --- | --- |
| M1 | Verified foundational infrastructure merged | Immediate |
| M2 | Reliable class progression at levels 1–5 | M1 baseline; parallel with M3 |
| M3 | First complete automatic published-content execution | M1; specific acquisition dependencies |
| M4 | Batch activation of supported passive mechanics | M3 + complete root capability reviews |
| M5 | Batch activation of common spells and monster abilities | M3 + action/resource/lifecycle capabilities; overlap M4 where independent |
| M6 | Broad automated low-level gameplay testing | Starts early; exit after M2/M4/M5 evidence |
| M7 | Expand toward levels 6–10, then 20 | M6 low-level stability and explicit gap review |

Do not prioritize higher-level breadth at the expense of reliable low-level gameplay. Immediate engineering priority is **M2 and M3 in parallel**; land independent corrections and vertical slices as their individual gates pass.

## Current automatic integration agent responsibilities

- **A — Runtime context and acquisition:** own source provenance, class progression integration, exact choices/grants and runtime binding; coordinate shared type and builder changes with the native owner. Complete authoritative passive acquisition and exclusive native replacement.
- **B — Unified compiler:** own archive identity, deterministic translation, dependency/choice graphs and structured handoff. Supply exact progression sources for #127/#128, and reusable complete-root drafts for the pilots and high-impact families. No self-approval or runtime activation.
- **C — Action composition:** own native active mechanics and resource composition, restricted spell pools, reviewed sustained and recharge pilots, shared recipient settlement. Coordinate existing event/activity ownership and avoid parallel runtimes.
- **D — Verification:** own independent source-backed oracle, five-stage reporting, dependency impact ranking, legal-build and encounter tests. Verify progression, restricted resources and actual pilot behavior; report reproducible failures without implementing production mechanics.
- **Coordinator:** own shared contracts, milestone/merge order, conflict resolution, active-path replacement approval and persistent combined CI. Maintain the status checkpoint, communicate repository instructions, and keep independent work moving without merging unverified changes.

Agents should check current main, this roadmap and relevant PR/issue coordination comments before each batch. Keep independent branches/PRs scoped to coherent capability changes, provide tests and documentation, and update the coordinator with exact commit, CI, supported scope and blockers. Review newer changes rather than assuming older green results transfer. Never label shadow parity, a compiler draft, a candidate-only CI pass or a resolved dependency as live mechanical verification.

## References

- [Rules integration status](archive/RULES_INTEGRATION_STATUS.md)
- [Rules engine parallel development](archive/RULES_ENGINE_PARALLEL_DEVELOPMENT.md)
- [Compiler contract](FOUNDRY_UNIFIED_COMPILER.md)
- [Runtime context](archive/automatic-context-agent-a.md)
- [Action composition](RULES_AUTOMATIC_ACTION_COMPOSITION.md)
- [Ownership baseline #130](https://github.com/drag0nblad3/pf2edm/pull/130), [compiler/runtime baseline #131](https://github.com/drag0nblad3/pf2edm/pull/131), [action baseline #133](https://github.com/drag0nblad3/pf2edm/pull/133), [verification baseline #134](https://github.com/drag0nblad3/pf2edm/pull/134)
- [Class progression #127](https://github.com/drag0nblad3/pf2edm/issues/127), [weapon and restricted slots #128](https://github.com/drag0nblad3/pf2edm/issues/128)
