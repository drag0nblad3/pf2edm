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
