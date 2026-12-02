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
