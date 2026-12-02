# Agent B — Trait inheritance foundation

## Integration handoff

Owned implementation: `src/lib/rules/traits/`; focused fixtures: `tests/trait-registry.test.ts`.

- `normalizeTrait` / `normalizeTraits`: preserve source strings; recognize exact canonical IDs, explicit spelling aliases, typed parameters, invalid values, wrong scopes and conflicts.
- `planTraitInheritance`: given explicitly selected action, weapon, spell, effect, item or creature subjects, emits owner-routed capability requests, with source ID, original trait causes, parameters, and diagnostics. It never copies all actor, item, parent or feat traits into an action. A parent activity and each subordinate action must receive separate subjects; A/E own the timing and lifecycle.
- Capability names are subsystem-local proposals, pending Agent A's shared contracts. A owns restrictions/exceptions and commit timing, C numerical resolution, D state/resource lifecycle, E reactions and activities. Requests are not execution and must not be counted as automation.
- Trait scope and registry coverage are preliminary. Classification tags can still be relevant to selectors and eligibility; classification does not mean mechanically irrelevant.
- One subject has at most one request per capability. Different subjects are deliberately not merged. For example, fear/emotion/mental on one effect produce one immunity applicability request with three causes. Agent A must avoid dispatching the same effect twice as both spell and effect.
- No combat/UI edits, importer changes or package changes. No existing rules behavior is replaced by this branch.

## RAW issue for coordination

Remastered Flourish has a once-per-round limit (Player Core p.139; https://2e.aonprd.com/Traits.aspx?ID=606), unlike the legacy once-per-turn rule. The roadmap's P0 row says once per turn without an edition qualifier. `flourishFrequency` requires an explicit campaign rules edition. Agent D must implement the corresponding frequency state; A should correct the roadmap and decide campaign edition selection. Imported source edition is not automatically the campaign rules edition.

Incapacitation requests delegate degree computation to C, including different spell-rank and nonspell source-level thresholds and direction. Press needs current-turn/MAP validation; Finisher requires panache and locks subsequent Attack actions for that turn; A/D/E own those state/exception decisions. Finesse changes attack attribute permission, not damage attribute.

## Verification

From repository root:

```sh
bun tests/trait-registry.test.ts
bun src/lib/rules/traits/inventory.ts --report
```

The inventory reads the existing feats, spells, tactics, equipment, creatures, creature strikes and creature abilities. It returns counts by source scope and normalization status, examples, and conflicts. All recognized mechanical entries are reported as declared-not-wired; unknown traits remain visible. The inventory does not yet include hand-authored runtime definitions or all supplemental bundles.

Tests were authored but not executed in the agent environment: the repository connector supports file commits, but the local container cannot resolve github.com and has no Bun executable. Run focused tests and type checking before merging. No runtime parity or full trait coverage is claimed.

## Next dependencies

1. Align the request interface and identifiers with A's resolver contract.
2. C/D/E/A implement and register the P0 capability handlers, ensuring each is dispatched once at the correct timing.
3. Extend registry from actual inventory output; handle special reload durations, other weapon variants, conditional and edition-specific traits.
4. Coordinate with G on coverage: recognition, applicable scope, declared semantics and verified live execution are separate metrics.
5. H migrates existing substring checks and legacy trait branches after integration tests are green.


## Batch 2 — inventory and contract alignment

Read the bundled JSON at main 933fd0f through the repository connector: feats 6,422, spells 1,862, equipment 4,274, creatures 1,205, tactics 37 (13,800 top-level records, plus separate creature strikes and abilities). Frequent new vocabulary includes magical, focus/cantrip, energy/element traits, aura, polymorph, backstabber, propulsive and spellshape. Registry additions declare context or intended owner; they are not verified runtime support. Explicit reach-0 is valid for creatures with same-space attacks; bare thrown can take its range from a ranged weapon's separate range field. No default reach/range is invented.

`coreProjection.ts` structurally matches the Agent A PR #34 TraitRef/TraitDomain contract, converting typed parameters to string/number and preserving zero. Projection rejects unknown, conflicting or invalid raw trait sets instead of discarding them. A's branch is not merged; once it is, replace the structural types with imported core types and coordinate integration. Call projectActionTraits only for an actual authored active action, not for every feat; its source result retains diagnostics. Spell and effect metadata are separate, and a spell's same logical action/effect must not be dispatched twice.

`applicability.ts` implements pure checks for Press (own turn and applicable MAP), Finisher (panache and authored eligible weapon), the subsequent Attack lock, auditory production, encounter-only stance entry, and per-target auditory/visual/linguistic applicability. Missing facts are unresolved, not implicitly allowed. Stable rule IDs are intended for A's narrow exception mechanism; A owns exception application; D owns state/frequency/condition checks; C owns numerical MAP; E owns action timing. Do not use these checks to bypass authored exceptions, force effect-wide immunity where only a component is sensory, or enforce finisher lock on an unrelated turn.

RAW same-subject implications: Fear → Emotion + Mental; Emotion → Mental. Raw imported tags are preserved; derived entries carry impliedBy and are reported separately. No implication is assigned from the Frightened condition name, and no implicit effect is emitted just because a weapon or passive feat carries a tag. References: https://pf2e.fyi/trait/fear , https://pf2e.fyi/trait/press , https://pf2e.fyi/trait/auditory , https://pf2e.fyi/trait/linguistic , https://roll20.net/compendium/pf2/Classes%3AFighter?expansion=0 .

Added independent CI (.github/workflows/rules-traits.yml) to run the focused Bun test and publish the actual inventory output. No test execution result has been verified in this environment. The exact number of normalized/unknown traits remains pending the CI report. Other agent PRs remain unmerged, and there are no modifications to their files or the live combat runtime.


## Batch 3 — selected weapon and incapacitation semantics

`weaponProfile.ts` translates a selected weapon's normalized traits into attack attribute permissions, damage attribute policy, grip-specific base/fatal dice, deadly dice specification (including explicit multiple dice), versatile types, reach/range/reload parameters and weapon-specific history predicates. The caller must provide the actual attack mode (melee/ranged/thrown), weapon instance ID, base weapon type ID, chronological attempted attacks, actor and turn. Sweep needs a different earlier target with the same weapon; Forceful counts prior attempts rather than hits; Backswing uses the last attempt with this weapon, even if another weapon intervened; Twin uses another instance of the same weapon type, not another weapon group. These flags are not numerical modifiers. C owns typed stacking, damage construction and MAP. E owns delayed/compound attack timing; D owns reload and grip state. No rune progression or automatic mode change occurs. Fixed range versus range increment is distinguished; missing/ambiguous data and unsupported raw tags are reported instead of silently inventing values. A false usable flag is a review requirement for integration, not a retroactive live restriction.

`incapacitation.ts` determines whether the trait applies to a particular check from the effective cast rank or generating nonspell source level. It outputs a signed adjustment for C, not a recomputed degree. A target above the threshold receives the favorable degree change (its resisting check +1, source's incapacitating check -1); equality and unrelated checks do not trigger. Cantrips/focus spells require their effective cast rank rather than printed minimum. Missing rank/level is unresolved; authored exceptions still belong to A. No spell-name checks.

Corrected the earlier general Finisher weapon requirement: panache is inherited from the trait; Precise Strike eligibility is an explicitly authored class/action requirement, not an automatic requirement for every action tagged Finisher. A scoped exception can still modify the specific restriction. References consulted: https://pf2e.fyi/trait/incapacitation , https://pf2e.fyi/trait/finisher , https://pf2e.fyi/trait/backswing , https://pf2e.fyi/trait/forceful , https://pf2e.fyi/trait/twin , https://pf2e.fyi/trait/fatal-aim , https://roll20.net/compendium/pf2/Weapon%20Traits .

C's current PR #36 damage input accepts only a deadly die size; it also needs the explicit deadly count from imported creature/weapon traits. Do not drop that parameter or implement a second damage roller here. C's check resolver already accepts a signed degree adjustment with a source ID; the incapacitation directive is designed to feed that interface. C must review other applicable degree adjustments and ordering. All new tests are in the existing focused fixture file and the dedicated workflow. No verified CI result yet.


## Batch 4 — resolver contribution and binding verification

Previous batch CI completed successfully (run 46979817172 on 94f90f9, Rules trait checks). That verifies the focused trait fixtures and inventory command, not live runtime integration.

`coreContributions.ts` matches Agent A's updated RuleContributions interface in PR #34. Call contributeActionTraits(context, phase) from ResolverPorts.contribute during validation. It returns stable named requirements with evaluated predicates and normalization issues. Unknown facts fail closed, while the core resolver retains authority over exact restriction exceptions. The fact adapter reads only boolean values from namespaced authoritative facts (TRAIT_FACT_KEYS), never request choices or UI assertions. No contributions are returned during resolution, when panache or other paid resources may already be spent. Effect applicability remains separate and target-specific; a failed sensory condition does not reject unrelated effects.

New inherited restrictions: Rage actions require raging; Concentrate without Rage is restricted while raging; Flourish requires available usage; Stance requires both encounter mode and cooldown availability. The Rage ability's termination, stance lifecycle, and frequency storage remain D's responsibility. References: https://pf2e.fyi/trait/rage , https://pf2e.fyi/trait/stance , https://pf2e.fyi/trait/flourish , https://pf2e.fyi/action/rage .

flourishUse constructs the global actor/encounter key and D-compatible frequency descriptor, independent of which feat/action grants the Flourish. Remaster uses round identity and legacy uses the current turn occurrence. D/H supply authoritative IDs and use history; this helper does not spend or record usage. Stance's one-round cooldown is a duration to the relevant point in the actor's turn, not simply a global round number. D must supply the availability fact.

`bindingAudit.ts` compares an explicit phase-requirement manifest and actual runtime bindings against the trait dispatch plan. Detects missing, duplicate, wrong-phase and invalid handler registrations, and fails completeness on normalization diagnostics. The integration owner must author phase requirements and bind handlers. This is an integration readiness check, not proof of correct execution or a competing core registry. Run the existing focused tests in CI; the new batch has not yet been verified. No cross-agent files were changed.


## Batch 5 — real cross-agent verification and conditional traits

Cross-agent CI now checks out the real Agent A core at 591867531d19f6fa50e2c1dda82bad618c71b86e and Agent D effects at d7db404d97ade94f09085d9f2097f7a8ccfe9a00 into separate temporary directories. No sibling branches are merged or copied into production modules. The test runs the real ActionResolver and recordUse helper with B's contribution and Flourish scope adapter. Verified workflow run 46994642298 (commit 9b38a8d) passed both the focused trait/inventory job and the cross-agent-contract job. Tests cover preview purity, narrow Concentrate exceptions, global Flourish limits across distinct abilities, remastered round versus legacy turn scope, idempotent retry, subordinate Attack/Finisher restrictions, and disrupted action costs. The test uses a synthetic action registry, fixture-only child authorization and fixture-only Flourish start timing; E/D/A/H still own actual lifecycle and production state wiring. Refresh pinned dependencies deliberately as their contracts evolve; once integrated, run against merged modules instead.

conditionalTraits.ts implements same-subject sanctification: when the selected action or spell has Sanctified, inherit the actor's Holy or Unholy trait if present. Explicit neutral actor state adds neither; unknown or conflicting facts require review. Raw traits are preserved; the derived trait records its cause. Do not add actor alignment to every attack or effect; a class feature adding Holy/Unholy to Strikes must be an explicit rule element. Reference: https://pf2e.fyi/trait/sanctified. The added unit fixtures postdate the successful cross-agent run and have not yet been verified at this writing. B's own contribution provider remains validation-only; H must invoke conditional projection while building authoritative context, before core predicate/defense evaluation.

Important RAW exception for H/A: the remastered Rage action expressly permits Seek while raging (https://pf2e.fyi/action/rage). Model this as an exact trait:concentrate:rage exception in the applicable class effect, not as a global Seek name check in Agent B's code. Moment of Clarity can use the same named restriction with a scoped duration. Spellshape/Metamagic adjacency and loss on intervening actions or turn end remain E's scheduling responsibility; no new sequencing implementation is duplicated here.
