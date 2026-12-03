# Foundry compatibility experiment

Status: isolated, offline assessment only. Do not merge or wire into production until explicitly reviewed. Branch baseline: PF2EDM 81369f8b0870c43c848de3b553b0a0cbb21c5354. Other rules and content workstreams remain authoritative.

## Upstream and reuse boundaries

Use the same upstream revision as the existing compendium importer: 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. The following files were inspected at that revision, not a moving branch:

- [Predicate](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/system/predication.ts): option membership and logical/numeric comparisons are largely independent of actor documents, but validation uses remeda and cloning/logging uses Foundry globals. Extracting an independent evaluator or mapping into PF2EDM's existing predicate contract is preferable to importing the class wholesale. Negation is safe only with an authoritative option domain.
- [FlatModifier](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/rules/rule-element/flat-modifier.ts): depends on rule-element base, Foundry fields, actor synthetics, value resolution, injected properties, localization, ABP, roll hooks and item deletion. Translate a reviewed subset into native contracts; do not port the lifecycle as-is. In particular, do not enable automatic bonus progression.
- [Modifiers](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/actor/modifiers.ts): depends on PF2e actor/item types, predicates, modifier adjustment and damage helpers. Review the stacking and deduplication algorithms independently and compare to native mechanics rather than replacing the existing code.
- [License](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/LICENSE) and [README](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/README.md): Apache 2.0 code licensing does not confer Foundry platform, art, trademarks, or Paizo partnership rights. No upstream code was copied into this initial prototype. Any future copied/adapted code needs license, retained notices, modification notices and upstream file/revision provenance. Retain the existing per-document open-content license gate; verify applicable ORC/OGL attribution and excluded material before distributing new packs.

## Running the experiment

From the repository root on this branch, using Node 22 or later:

```sh
node --test experiments/foundry-compat/shape-audit.test.mjs
node experiments/foundry-compat/run-audit.mjs src/data/compendium/runtime-feat-rules.json /tmp/foundry-narrow-report.json
```

For corpus-wide assessment, use an upstream checkout at the exact pinned commit. Verify git HEAD before using the source-preservation script; that script's expectedRevision field is not independent verification of its input. Do not commit the large generated source snapshot or report without licensing and size review.

```sh
git -C /path/to/foundry-pf2e rev-parse HEAD
node scripts/build-pf2e-rule-sources.mjs /path/to/foundry-pf2e/packs/pf2e /tmp/foundry-sources.json
node experiments/foundry-compat/run-audit.mjs /tmp/foundry-sources.json /tmp/foundry-report.json
```

The existing preservation tool scopes to monster packs, feats, actions, equipment, spells and familiar abilities. Extend the assessment to dependency packs (e.g. conditions, effects, ancestries, heritages, classes and features) only after discovering exact pack names and verifying licenses. Never silently omit missing referenced documents.

## First result (narrow committed snapshot)

Actual input: src/data/compendium/runtime-feat-rules.json at the baseline commit. Seven documents, six rule elements, four candidates, two unsupported elements (both RollOption), zero malformed. Two all-candidate documents (Incredible Initiative and Fleet); two partial-candidate documents (Nimble Dodge and Double Slice); three no-rule documents (Twin Takedown, Hunted Shot and Shield Block). Candidate selectors: initiative, land-speed, ac, melee-strike-attack-roll (one each). Ten direct JavaScript shape assertions passed and the actual snapshot was processed in the connector-side JavaScript runtime. The Node regression file is added but has not been executed in a checkout; the working environment cannot resolve github.com for a clone.

A candidate is a syntactically lowerable FlatModifier only. This does not imply that its selector, predicates, source activation, inherited default fields, slug deduplication, stacking, damage timing, or host integration are correct. Every candidate still needs review. Never infer automation from all-candidate or no-rules status. The sample is deliberately biased and cannot estimate full corpus coverage. The source revision is declared, not independently verified by the report.

## Next implementation gates

1. Run the corpus inventory and rank keys and selector families by unique low-level document impact, not raw rule count alone. Separate granted and embedded rules from roots. Inventory unresolved UUIDs, RollOption producers and consumers, formulas/brackets, and source lifecycle.
2. Compare the current main native contracts at the time of adoption; other agents may already implement predicates, modifier adjustments, IWR and durations. Prefer mapping rather than duplicate execution.
3. Establish authoritative option-domain parity against pinned upstream: actor/target/origin/item, action and encounter facts, dynamic values and comparisons. Unknown or incomplete context is a blocker, not false. Unsupported operands under negation never become true accidentally.
4. Pilot only reviewed passive sources with literal selectors and values; compare native stacking, source ownership, grants and removal against upstream and RAW. Verify deduplication with audited legacy mechanics. Never activate by name alone.
5. Expand to RollOption, modifier adjustments, damage dice, IWR, degree changes, grants/choices, and effect lifecycle only after individual capability gates. Distinguish human-operated UI toggles from actual action execution, costs and reaction triggers.
6. Compare full source graph and emitted outcomes against Foundry and RAW with fixture provenance and counterexamples. No production integration until app CI and regression tests pass, coverage is measured, and the experimental branch is reviewed.

No package dependencies, build settings, gameplay, generated compendiums, or runtime engine files changed. No upstream service is needed for normal PF2EDM builds. Keep this branch separate until a go/no-go decision.

## Batch 2 — reuse the existing native translator and complete archive

This supersedes the earlier assumption that a new upstream download is needed. Main at the experiment baseline already includes:
- PR #54 full source archive at data/pf2e-source/manifest.json: 95 packs, 29,977 roots, 123,624 total documents including embedded copies, 36,033 rule occurrences, 173 exclusions. These are manifest totals, not independently verified in this environment.
- PR #68 scripts/foundry-rules-priority.mjs: existing root/level/family census. Do not duplicate it as a separate production inventory.
- PRs #31, #34, #52, #70, #75: native source references, predicate contract, translator, scoped modifier bindings and damage riders. The production translator already handles logical predicates including XOR/IFF/implication and literal equality. Numeric ordering predicates are not supported. Native modifiers already implement typed stacking. Do not introduce a second predicate or modifier execution engine.
- Current upstream top five counts: FlatModifier 8,046; RollOption 5,129; ActiveEffectLike 3,113; ItemAlteration 2,753; DamageDice 2,364. These total 21,405/36,033 occurrences (59.4%); many are embedded, and prose is not included.

The first batch shape audit is retained as an independent conservative baseline, not a replacement for the native translator. Its narrow seven-record snapshot was deliberately biased and must not be extrapolated.

### Native translator profile

```sh
node --test experiments/foundry-compat/*.test.mjs tests/foundry-rule-preflight.test.mjs
node experiments/foundry-compat/translator-profile.mjs data/pf2e-source /tmp/foundry-translator-profile.json
```

The new profiler uses the actual production translateRule function. It provides hypothetical literal selector/option identity mappings to isolate syntax limits, probes the real owner and a synthetic passive feat owner only for diagnostic purposes, and distinguishes:
- mapping-review: a literal shape accepted by the existing translator assuming mappings, **not** verified bindings;
- lifecycle-and-mapping-review: the same shape would pass with a different owner lifecycle, which is not authorization;
- shape-blocked: unsupported fields, dynamic values, numeric comparisons, invalid selectors or other current translator restrictions;
- disabled: ignored source rule.

It verifies shard byte lengths, hashes, line counts, pack counts, aggregate and family counts. It ranks candidate selector and option occurrences and reports low-level roots with a single observed gap after including embedded child mechanics. These counts are not fully automated content, unique across editions, or a claim that every source dependency is known. Prose, external grants, active effects, actual option completeness, slug deduplication, damage timing and base-stat provenance still need review. Non-FlatModifier keys remain conservatively treated as gaps in this probe even when a native slice exists. No hypothetical mappings are emitted into the game.

A push-only GitHub Actions workflow is restricted to this exact branch and experimental paths. It runs tests, scans the checked-in archive, and retains only derived profile/report data, not source descriptions or raw compendiums. No new dependencies or upstream network fetch are required by the profiler. The local environment still cannot clone GitHub; workflow results must be inspected before declaring tests or the corpus scan passed.

### Next gates after the report
- Prioritize the most prevalent actual blockers, including selector alias coverage and numeric-ordering predicates, by low-level root opportunity.
- Compare numeric predicates against upstream multi-valued option semantics and native context completeness, not simple scalar comparisons.
- Review source-specific owner lifecycle and existing approved bindings before expanding them. Preserve existing audited gameplay, no automatic bonus progression, no runtime changes during this experiment.
- Only pursue direct extraction of upstream code if it demonstrates a meaningful incremental advantage over the existing native implementation.

### Verified full-archive results (batch 2)

Evidence: [GitHub Actions run 47097388278](https://github.com/drag0nblad3/pf2edm/actions/runs/47097388278), code commit 41d65c7c96e1aab79b660796dcedf489dfd2de4a. All 15 regression tests passed; archive hash/count verification and profiling succeeded. 12,835 roots meet the profiler's low-level type-specific cutoffs.

| FlatModifier classification | Occurrences |
| --- | ---: |
| Mapping review (existing standalone passive source gate) | 372 |
| Lifecycle and mapping review | 5,808 |
| Shape blocked | 1,866 |
| Total | 8,046 |

6,180 (76.8%) pass the current translator's shape checks under hypothetical mappings and, where necessary, hypothetical passive-feat lifecycle. Do not treat the latter substitution as authorization or an actual implementation.

First reported shape blockers: extra/unhandled fields 1,219; dynamic values 373; unsupported numeric comparison 162; invalid/unsupported selectors 79; dynamic options 33. These are first-failure categories, not mutually independent requirements.

Most common candidate selector occurrences: saving-throw 1,778; AC 722; perception 458; land-speed 246; athletics 235; skill-check 233; attack 214. Most frequent candidate option: item:magical 573. Counts include embedded copies and multi-selector occurrences.

Low-level roots with only one *observed* gap (including embedded elements): ActiveEffectLike 321, GrantItem 240, ItemAlteration 147, FlatModifier unhandled field 132, authoritative mappings 110, Aura 93, TempHP 93, DamageDice 77, Resistance 77. These are opportunities, not estimates of newly automated content; existing partial native implementations are deliberately not credited, and external references/prose/edition identity can introduce more gaps.

Decision: do not replace the native engine. Test narrow typed lifecycle/context adapters and audit extra FlatModifier fields before general numeric predicates or direct upstream code extraction. The low-level gap counts also favor typed ActiveEffectLike and GrantItem adapters; coordinate with other agents rather than duplicate those subsystems.

## Batch 3 — actual modifier-field gaps and numeric comparison lowering

Rechecked main: nine commits ahead of the original baseline at the time of inspection, including spell-check integration. No merge into the experiment or main; maintain separation and recheck before any proposed adoption.

### Modifier field census

Run `node experiments/foundry-compat/run-field-audit.mjs data/pf2e-source /tmp/foundry-fields.json`.

Verified [run 47097918134](https://github.com/drag0nblad3/pf2edm/actions/runs/47097918134): 18 tests passed, all 8,046 FlatModifier occurrences assessed. Normalizing exact explicit neutral schema defaults (not meaningful fields) recovered **zero** additional candidates and caused zero regressions. None of those explicit defaults occurred in this snapshot. Do not pursue this as a high-value production change.

| Extra field | Occurrences (overlap possible) |
| --- | ---: |
| slug | 764 |
| damageType | 229 |
| hideIfDisabled | 182 |
| removeAfterRoll | 108 |
| damageCategory | 106 |
| critical | 43 |
| fromEquipment | 16 |
| tags | 15 |
| requiresEquipped | 9 |
| ability | 8 |

631 have slug as their sole extra field; 120 have damageType alone, 100 hideIfDisabled alone, 85 removeAfterRoll alone. These are field-pattern counts, not additional translation or automation counts. Dynamic values, predicates and lifecycle may still block them. Unexpected fields such as phase and requireInvestment remain blockers, not guessed aliases.

Pinned upstream [StatisticModifier constructor](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/actor/modifiers.ts#L539-L555) deduplicates by slug before calculating the total, preferring a later entry when the existing one is disabled or when absolute value is larger. Its push/unshift paths differ. Therefore slug is NOT just display metadata and must not be dropped; it also participates in modifier adjustment options. Native occurrence identity is not the same as slug identity. Preserve both; assess canonical default slugs (including localization), assembly ordering, pre-dedup enabled state, adjustment timing, and ties before routing deduplicated contributions to native stacking. Native typed stack totals already exist; a blanket change to their tie policy could affect effect consumption or trace attribution. The experiment does not implement slug deduplication in the runtime.

### Numeric predicate prototype

`numeric-predicate.mjs` lowers a reviewed subset of gt/gte/lt/lte comparisons into native option predicates, without a second boolean evaluator or a new production contract. It requires a caller-supplied complete numeric domain (including a known empty set when appropriate). Following pinned upstream, a match requires at least one left value to satisfy the comparison against every right value; known empty sides yield false. Missing domains, unknown syntax, dynamic/regex operands, reserved synthetic option collisions and nonfinite values fail closed even under negation and short-circuiting branches. Only safe literal domain names and canonical decimal constants are accepted. Never infer a complete domain from the mere absence of a roll option.

The synthetic option namespace is experimental and must be isolated from existing active options. Evaluate each lowered predicate with its own synthetic options; do not combine independently generated token lists. An eventual native integration should instead establish typed domain facts or unique occurrence-scoped identity in the shared resolver, confirm context authority, and validate all ordinary option mappings. No live gameplay, persisted data, or imported source is modified.

Verified [run 47098067225](https://github.com/drag0nblad3/pf2edm/actions/runs/47098067225): all 22 tests passed, both full archive scans completed. Numeric tests cover multi-valued and known-empty domains, four operators, native boolean composition and equality, missing/malformed input, and namespace collisions. Tests use a small independent native-predicate test oracle; no running Foundry VTT differential test or native game execution has yet been performed. The earlier scan identified 162 numeric-comparison first blockers; actual incremental recovery is unmeasured. CI subsequently hardened with explicit shell pipefail and missing-artifact errors.

### Next decision

Prioritize a scoped modifier slug/adjustment identity adapter and a measured numeric-domain binding inventory. Damage typing and one-shot removal must be coordinated with shared damage/effect owners. Do not mistake a shape adapter for source activation or authorize arbitrary paths/formulas. The evidence continues to favor translating into the existing resolver instead of importing Foundry's document lifecycle.

## Batch 4 — scoped slug assembly and incremental coverage

Main was 16 commits ahead of the original experimental baseline at inspection; none of the reported changed paths were in rules/core, rules/imports or rules/resolution. The experiment stays isolated. Reconcile before proposing adoption.

### Prototype
- slug-assembly.mjs models the pinned Foundry StatisticModifier constructor's pre-adjustment deduplication on one complete ordered candidate list for a single check. Occurrence ID is distinct from explicit slug. It retains the original slug slot, selects greater magnitude or replaces a previously disabled entry, and never falls back to a discarded entry after final predicate settlement. Dynamic, purely numeric and Object.prototype slugs are excluded from this conservative subset (the last two exclusions were added after the initial census).
- settleAssembly requires a complete selected-entry settlement with explicitly evaluated applicability, then delegates to the native stackModifiers implementation. It does not duplicate numerical stacking.
- Actual native stackModifiers is imported in the regression test under Node's type-stripping support. Tests cover sign, ties, order, disabled states, final inapplicability, typed penalties, untyped stacking, and duplicate/missing identities.
- This is not a live roll handler. Callers must still establish exact owner/check scope, authoritative initial enabled states and ordering, effective default slugs, adjusted values and source lifetimes. Foundry push/unshift behavior and modifier adjustment ordering are not implemented by this constructor-only experiment.

### Incremental archive scan
Run `node experiments/foundry-compat/extension-audit.mjs data/pf2e-source /tmp/foundry-extensions.json`. The probe retains the actual native translator results for archive validation. It projects explicit valid slugs out of a separate diagnostic call only, and independently validates numeric predicate shape with hypothetical empty complete domains before probing the remaining rule shape. No hypothetical outcomes or mappings enter gameplay. The combined probe does not imply that slug metadata may be discarded in runtime.

Verified [run 47098938397](https://github.com/drag0nblad3/pf2edm/actions/runs/47098938397) at 992119d0c7149a86e0b2caad1494ca828f4d822b: all 28 tests passed; all three archive scans completed and retained derived reports. Among 8,046 FlatModifier occurrences, 6,180 baseline candidates; 525 additional slug-only opportunities, 162 numeric-only opportunities, 15 requiring both, total 702 additional and zero shape regressions. Combined 6,882/8,046 (85.5%) under hypothetical mappings/lifecycle and these extensions. Recovered elements occur in 307 distinct root documents including 189 low-level roots; embedded documents are excluded from these root counts. These are not newly automated documents.

209 FlatModifier occurrences contain ordering predicates. Most frequent numeric domains: hp-percent (118), target:distance (18), parent:badge:value (11), item:proficiency:rank (8), hp-remaining and self:condition:cursebound (7 each). These counts include all scanned occurrences containing those domains, not just recoverable ones. Prioritize authoritative HP percentage, distance and rank/badge/condition context bindings. Verify upstream rounding, geometry, owner versus target scope, absence and duration semantics before implementation. No direct running Foundry comparison yet.

Remaining first blockers under both extensions: unhandled fields 588, dynamic values 442, unsupported selectors 86, dynamic options 48 (1,164 total). These are first-failure counts, not independent categories. Prioritize safe value resolution and damage modifier metadata next; do not execute arbitrary formulas or discard removal/critical fields.

## Batch 5 — bounded dynamic values and damage routing assessment

At inspection main was 28 commits ahead of the experiment's original baseline, without reported changes under rules/core, rules/imports or rules/resolution. No merge or runtime modifications were made.

The new dynamic-value.mjs compiles a small arithmetic grammar (signed constants, direct numeric references, + - * /, parentheses, floor/ceil/abs and binary min/max). It uses exact Map keys supplied by an authoritative caller, not unrestricted actor/item traversal. Input/token/depth/intermediate/result bounds, missing and nonnumeric facts, unsupported syntax and nonintegral final output fail closed. No arbitrary eval, dice, property access, or fallback to zero. The pinned [resolveValue implementation](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/rules/rule-element/base.ts#L280-L343) delegates formulas containing @ to Foundry's safe evaluator; this is only a conservative independently implemented subset, not demonstrated evaluator parity. References are syntax, not authorization. A compiled formula is not guaranteed to produce a safe integer in all contexts. Exact fact mapping, numeric coercion/rounding parity, conditional functions, object values and injected properties remain separate work.

Run `node experiments/foundry-compat/value-audit.mjs data/pf2e-source /tmp/foundry-values.json`. This validates the committed archive using the native translator, and probes a separate placeholder only after successful formula compilation to isolate shape opportunity. It never substitutes placeholder values into gameplay.

Verified [run 47101549807](https://github.com/drag0nblad3/pf2edm/actions/runs/47101549807): all 35 regression tests passed; four full archive scans completed. 581 nonliteral values, 379 compiled, 242 newly eligible after previous slug/numeric extensions, zero shape regressions. Combined potential 7,124/8,046 (88.5%), up from 6,882 (85.5%) and original 6,180 (76.8%). New candidates occur in 201 distinct root documents, 119 low-level; these roots may overlap previous batches. These are shape projections, not runtime or full-content coverage. Remaining 922 first blockers: unhandled fields 588, dynamic value 161, unsupported selector 98, dynamic option 58, modifier type 15, comparison 2.

Most common compiled reference occurrences: actor level 66, weapon damage dice 65, item badge value 40, item level 23, selected bonus 16, selected penalty 15, spell rank 13, spell level 10. Prioritize a trusted owner/weapon/source-effect fact snapshot. Choice values require validated source-scoped choice instances, not a global flags lookup. Spell rank and item/weapon level/dice must remain distinct. No automatic bonus progression.

### Damage metadata — integration constraint

Inventory found 280 FlatModifier occurrences with damageType, damageCategory or critical fields. Types include fire 67, spirit 36, bleed 21, poison 18; 26 damageType strings are dynamic or unsupported. Categories: persistent 50, splash 36, precision 20. These counts overlap and are not a candidate increase.

Pinned upstream [damage formula assembly](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/system/damage/formula.ts) filters critical-only modifiers on ordinary hits, excludes non-splash on failure, matches genuine typed bonuses and penalties to an existing damage type/category, and separates persistent components. Explicit critical:false contributes on a critical hit without doubling; null/default contributes under normal doubling rules; true is critical-only. Do not flatten these modifiers into ordinary damage or add a standalone packet for every typed bonus: negative contributions, shared stacking, existing component matching, splash-on-failure, critical immunity and precision IWR require the native shared damage pipeline.

Existing rules/resolution/damage.ts provides typed components, critical scaling and mitigation; rules/integration/strikeDamage.ts currently folds ordinary inherited strike modifiers into the base total and handles additional riders separately. A future adapter should emit signed pre-scaling contributions with source occurrence, slug, type/category and explicit critical policy into the existing native damage grouping/stacking stage, not create a second damage engine. Coordinate with the damage workstream. No typed damage execution was added in this batch, and no damage metadata was stripped to inflate the projection.

Next: investigate safe formula function extensions against actual remaining expressions, establish authoritative fact bindings and scoped damage contribution integration, then expand beyond FlatModifier into high-value ActiveEffectLike and GrantItem families. Keep the experiment on its branch until a reviewed adoption decision.

## Batch 6 — derived state and grant-reference graph

Rechecked main (28 commits ahead of original baseline). Recent main changes include effect groups, temporary immunity and spell-check/save integrations; no production changes made by this experiment. Reuse those contracts at adoption rather than introduce a parallel lifecycle engine.

`derived-state.mjs` compiles ActiveEffectLike integer-valued contributions for a caller-authorized exact path, typed slot, phase and mode. It accepts multiply, add, subtract, upgrade, downgrade and override with pinned upstream default priorities, stable caller order for ties, and native predicate translation. It recomputes from fresh base slots instead of mutating actor properties or attempting inverse arithmetic. Facts and predicate evaluation must be occurrence-scoped; no global item facts, guessed paths or implicit source activation. It does not support arbitrary flags, booleans, arrays, object merging, remove, fractional multipliers, injected paths, numeric ordering predicates, or intermediate stage-dependent fact recomputation. Actual slot bounds, rank mapping, base provenance, lifecycle, phase ordering and RAW parity remain necessary.

Reference: pinned [AELikeRuleElement](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/rules/rule-element/ae-like.ts). The adapter deliberately covers only a subset of numeric changes with existing numeric base values. It is not an implementation of Foundry's arbitrary actor property mutation.

`family-audit.mjs` uses the verified archive reader and the existing scripts/foundry-source-references.mjs resolver with manifest collection mappings and exact source-name lookup. It counts hypothetical derived-path bindings, resolves GrantItem targets, and measures simple reference graph closure/cycle reachability. The scanner retains no arbitrary source prose in its output. Simple graph edges only have key/uuid/ignored fields and resolve to standalone records. Other rules on the same source or grantee, complex grant edges, edition selection, existing ownership, physical-item restrictions, default deletion and duplicate policy, and nested effects are NOT verified by graph closure. The existing resolver is unchanged; no new grant runtime was implemented.

Run `node experiments/foundry-compat/family-audit.mjs data/pf2e-source /tmp/foundry-families.json`.

Verified [run 47102404515](https://github.com/drag0nblad3/pf2edm/actions/runs/47102404515): 41 tests passed, all five full archive scans completed. Results:

- ActiveEffectLike 3,113 occurrences; 1,286 hypothetical numeric candidates (41.3%), present in 678 root documents. First blockers: unsupported value 1,503, dynamic path 144, numeric ordering predicate 132, unsupported token 38, extra field 8, unsupported arity 1, dynamic option 1. Path counts are occurrence counts, not automation. Most common paths: negative healing 842, flankable 121, hardness 95, dynamic selected-skill rank 74, offGuardable 63. Skill rank and dying recovery DC are particularly promising typed slots; Foundry ranks 0–4 are not interchangeable with native rank increments. Boolean overrides must have a distinct typed adapter, not numeric coercion. Boolean and object value categories need a further census before estimating additional coverage.
- GrantItem 1,910 occurrences; 1,632 resolved (85.4%), 278 unresolved (277 dynamic and 1 unsupported format). 753 simple references, 879 complex resolved references. Simple graph 686 source identities (685 roots), no cycles or paths reaching cycles, longest simple acyclic chain two edges. Resolved targets include feat 631, action 462, condition 446, equipment 30, effect 28, others 35. Existing resolver and full source archive account for the reference resolution, not a new translator.
- Complex grant fields include predicate 545, inMemoryOnly 372, allowDuplicate 253, onDeleteActions 108, flag 105, alterations 100, reevaluateOnUpdate 82, preselectChoices 48. These overlap. Pinned [GrantItem implementation](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/rules/rule-element/grant-item/rule-element.ts) includes different duplicate rules for reevaluation/in-memory grants, explicit link flags, choice preselection, effect rank inheritance, and self-grant recursion handling. Do not infer actual ownership from reference resolution.

Next: typed boolean overrides (healing affinity/flanking) with explicit base-state provenance, rank conversion, separate supported flag semantics, reuse existing predicate numeric lowering, and connect reviewed simple grant targets to existing ownership/action-grant pipeline. No release, merge, or automatic rune progression.

## Batch 7 — typed derived attributes and ownership projection

Main was 35 commits ahead of the original experiment baseline at inspection, with spell targeting added to the other workstreams. No production changes or merge.

Typed derived-state slots now support strict boolean override, ordinary integers, skill proficiency ranks (Foundry 0–4 converts to native 0/2/4/6/8 exactly once), and the distinct boolean-or-level flanking threshold. Exact path and phase/mode bindings remain mandatory. Rank operations are limited to override/upgrade/downgrade; dynamic outputs must be within 0–4. Base state and facts remain authoritative and source-instance scoped. The typed resolver rejects mixed slot kinds, missing facts and nonintegral results. Do not apply rank changes to already-derived imported statistics without reconstructing the base.

An initial boolean-only interpretation of offGuardable incorrectly excluded 62 existing numeric candidates. Pinned [actor data](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/actor/data/base.ts#L140) and [actor helper](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/actor/helpers.ts#L329) establish a union type: a number means a flanker's level must exceed it. The final adapter handles this threshold without coercion to boolean; geometry and immunity remain native responsibilities. This illustrates why a shape count cannot substitute for upstream semantics review.

Verified [run 47103710448](https://github.com/drag0nblad3/pf2edm/actions/runs/47103710448): 51 tests passed, six full archive scans completed. The typed derived census found 2,382/3,113 hypothetical candidates (76.5%), up by 1,096 from 1,286; zero reclassified baseline blockers after the union correction. 963 boolean candidates (842 negative healing, 121 flankable), 63 threshold candidates, 458 literal standard skill rank path candidates. Numeric predicate lowering contributes 132 additional candidates over the typed-only 2,250. Additional occurrences are in 37 root documents including 19 low-level roots; many other occurrences are embedded. No claim that all roots or rule elements are automated.

`grant-projection.mjs` is a bounded pure ownership projection for separately reviewed feat/action definitions and independently acquired roots. It requires explicit acquisition evidence and source/edge-specific independent-instance cascade policy. Instance IDs are bounded deterministic hashes of owner, parent instance and grant rule; removal of one parent does not revoke independent acquisition or another grant. The diff returns only granted additions/removals, removes descendants before parents, rejects cross-owner and identity-changing projections, and does not persist data. A grant graph with cycles, missing definitions, unreviewed edges or excessive expansion fails closed.

Pinned [GrantItem implementation](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/rules/rule-element/grant-item/rule-element.ts) defaults allowDuplicate to true and cascade on granter deletion for nonphysical grantees (detach in the other direction). The prototype is not an implementation of all Foundry grants: no independent child deletion, reassociation of preexisting grants, physical items, effect/condition grants, reevaluation, choices, flags, or actual character creation hooks. No source definition is approved automatically.

`grant-review.mjs` is the separate archive review queue with exact resolved IDs, known ORC/OGL publication labels, standalone feat/action endpoints and simple fields only. It propagates unresolved downstream grant requirements and retains source/target rule counts for reviewer context. The queue is not a license opinion, rules parity certificate, or approval. No gameplay integration, full differential testing, or merge has occurred. Next: exact source-scoped choice bindings, actual derived slot base provenance, and a reviewed ownership pilot connected to existing character creation/action discovery rather than a separate runtime.

### Grant review queue results

Verified [run 47104205531](https://github.com/drag0nblad3/pf2edm/actions/runs/47104205531): all 53 tests passed, seven archive scans passed. Of 1,910 GrantItem occurrences, the review queue contains 572 edges from 513 standalone sources (316 feat targets and 256 action targets). 426 edges are from level-5-or-lower sources, representing 380 distinct low-level sources. 450 source identities have all observed grant edges reviewable within this conservative subset, including downstream checks. This does not verify other rule families, non-rule mechanics, edition compatibility or actual grant ownership. The queue excludes 879 complex-field grants, 277 dynamic references, 180 unsupported endpoint kinds, one embedded instance and one unsupported reference format. The first CLI run failed writing the report due to a missing function namespace; fixed and added a synthetic archive CLI regression for exclusive report output. The reports contain source IDs and counts, not prose, and may be retrieved from branch CI artifacts.

## Batch 8 — selected skills, damage dice and item alterations

Main was 56 commits ahead of the original experiment baseline at inspection. New production spell resource, variant, disruption and targeting work stays separate. No production integration or merge in this batch.

- selected-skill.mjs handles only the exact selected-skill rank injection, requiring a confirmed owner/source-instance/flag-bound choice and a reviewed set of permitted standard skills. It does not infer selection from character rank, accept arbitrary injected paths or approve a ChoiceSet. It delegates to typed rank conversion and derived recomputation. The archive census uses a hypothetical Nature choice solely to isolate syntax; real choices may be restricted or unavailable.
- damage-dice.mjs translates scoped additive dice contributions with literal selector(s), bounded count expression, literal or inherited die/type, category and tri-state critical policy. It preserves precision's underlying type, handles bleed as persistent within this subset, requires an explicitly authorized base-die fallback when types differ, and does not roll dice or apply damage. Null/default critical doubles normally, true means critical-only without doubling, false means never double. Splash, persistent, critical immunity, base matching, source lifetime and damage alterations still require native damage integration. Overrides, tags, slug/adjustments and battle forms are blocked rather than discarded. Explicit null predicates fail closed.
- item-alteration.mjs supports only reviewed check-penalty, speed-penalty and dex-cap changes with exact per-item type/property/mode bindings, default priorities from the pinned handler, and per-item predicate/fact callbacks. The projection starts from a trusted fresh base and applies the original sign clamps. No raw inventory mutation, HP rescaling, automatic rune progression, material conversion, or arbitrary property writes. Source activation and item ownership must be verified by the eventual caller. A source's itemId and specialized property semantics are not inferred.
- additional-families.mjs runs the three shape probes over the verified archive, counts root and low-level root documents separately from embedded occurrences, and reuses the existing numeric predicate probe for diagnostic purposes. All projections are hypothetical, never installed in runtime.

Pinned references: [DamageDice rule](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/rules/rule-element/damage-dice.ts), [ItemAlteration rule](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/rules/rule-element/item-alteration/rule-element.ts), [property handlers](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/rules/rule-element/item-alteration/handlers.ts). The item handlers are property-specific, not a generic arbitrary field mutation contract. Actual native damage rider collection still supports a reviewed limited subset; these prototypes do not replace it.

Run `node experiments/foundry-compat/additional-families.mjs data/pf2e-source /tmp/foundry-additional-families.json` for derived counts. No live combat test or upstream differential runtime has yet been performed.

## Batch 9 — native strike shadow parity, trait inheritance and roll options

Main was 69 commits ahead of the original baseline at inspection. The experiment remains isolated. The current-main-parity CI job checks out main into a disposable working tree, overlays only experiment files, logs the exact main revision, and executes the native regression and shadow comparison without committing or deploying. No production file was changed.

**Native comparison milestone.** `shadow-strike.mjs` translates exactly the seven previously reviewed native DamageDice occurrences from the pinned source catalog, requires source/owner instance acquisition evidence, exact reviewed selectors and complete options/facts, excludes already-included base riders, evaluates the actual native predicate engine, and returns candidates for the existing native settlement. `shadow-strike-pilot.test.ts` compares the candidate and production collectors and their settlement across 10,752 fixture combinations (2,880 applicable and 7,872 inapplicable), varying levels, sneak attack count, medicine proficiency, outcome, off-guard, unarmed/nonlethal/agile traits, damage type, allies and devised-stratagem state. The pinned baseline and current main (df883c50675725280157fb8008bc144d630615f6) both passed, as did existing strike regressions, in [run 47110422423](https://github.com/drag0nblad3/pf2edm/actions/runs/47110422423). This establishes parity with reviewed native behavior within tested contexts, not comprehensive upstream RAW parity. No actual live activation or replacement of production collector. Fixture contexts explicitly bind facts; missing authoritative state remains unsupported.

**Conditional formula subset.** `dynamic-value.mjs` now has type-checked numeric comparisons and ternary expressions; conditions must be boolean, numeric operations cannot coerce them, all references are validated, and branch evaluation is conservative. `die-size.mjs` handles a restricted literal match/when form with numeric comparison conditions and d4/d6/d8/d10/d12 outputs; exactly one branch must match, missing or ambiguous branches fail closed. These support Sly Striker and Artery Map without feat-name-specific arithmetic. Not a general Foundry Roll.safeEval implementation. The [conditional census](https://github.com/drag0nblad3/pf2edm/actions/runs/47109738057) found 523 compiled dynamic values, 356 candidates beyond the earlier slug/numeric projection (7,238/8,046 FlatModifier shapes, 90.0%). Derived typed candidates rose to 2,410/3,113 before selected-skill injections, and DamageDice to 1,704/2,364 (72.1%); selected skill shapes rose to 72/74. These are diagnostic shape counts, not gameplay completion.

**Item tags and traits.** Add-only other-tags and plain trait add/remove/subtract preserve existing bases, require exact item type or explicit bound item instance, enforce per-item predicate scope and support deterministic recomputation. No arbitrary trait parameter/configuration mutation, special thrown/modular/versatile/area handling or implicit trait mechanics. Tags and traits are separate. The [expanded census](https://github.com/drag0nblad3/pf2edm/actions/runs/47110271420) found 596/2,753 ItemAlteration shapes (316 other-tags, 276 plain traits, 4 armor properties), in 415 roots including 170 low-level roots. Tag removal remains blocked because upstream absent-tag removal has distinct semantics. Name and description alterations are not treated as mechanical automation. No automatic rune progression.

**Roll options.** `roll-options.mjs` compiles literal domains and options only through exact caller mappings; ordered preparation maps are distinct from a combined before-roll set, where a false option deletes the token across check domains. Native predicates are evaluated by trusted context callbacks, which must include actual relevant actor and parent options. Confirmed toggle state is scoped to an owner and rule occurrence; no automatic choice or activation. Literal selected suboptions require separate exact full-option mappings, confirmed selection, reviewed display metadata and no merge or suboption predicates. Always-active is permitted only for toggles with a literal suboption set. Preparation sets base and full option; before-roll reprocessing sets/removes only full option. Unsupported count, mergeable, disabled predicates, dynamic values, lifecycle consumption and complex/config-based suboptions remain blocked. The earlier literal-only census found 2,373/5,129 candidates (225 constants and 2,148 toggles) spanning 462 roots, 197 low-level. See [pinned implementation](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/src/module/rules/rule-element/roll-option/rule-element.ts).

Next adoption gate: move the reviewed strike shadow compiler into a native opt-in path only after current main review, preserving existing authoritative context collection, source activation and fallback policies. Extend exact fact/option bindings and provenance, not identity guesses or duplicated runtime logic. Broad production import remains unapproved.

The expanded roll-option scan and both baseline/current-main jobs passed in [run 47110683436](https://github.com/drag0nblad3/pf2edm/actions/runs/47110683436): 81 unit/regression tests in each checkout, 10,752 strike parity cases in each, and nine full archive scans in the experimental checkout. RollOption potential increased to 3,914/5,129 (76.3%): 226 constant and 3,688 toggle candidates, including 439 literal suboption candidates and 1,294 candidates retaining display metadata. The latter categories overlap. The structural count assumes hypothetical mappings and review of display metadata; it does not establish that corresponding gameplay actions, reactions, UI, or choices exist.

## Batch 10 — opt-in live Strike integration

Integration has started on this branch only. Main was 75 commits ahead of the original baseline at initial inspection; the latest tested main checkout was 37da4f041039df9b646d8faeb066f4cff90f60ae. No merge, deployment, or save format change.

- `src/lib/rules/imports/foundryPilotMode.ts`: native mode is default, explicit mode takes precedence, browser opt-in is `?foundryRules=1` on a running build of this experimental branch. No persistent global setting. Remove the query parameter and reload to return to native.
- `strikeDamageRiders.ts` retains the existing owned-source catalog, source revision, predicate, selector, critical and lifecycle gates. In translated mode, it materializes the reviewed additive DamageDice payload using the pure experimental compiler, with explicit actor level, sneak attack dice and converted Medicine rank facts. It returns exactly one rider with the original source/occurrence ID; native settlement is unchanged. Failure uses the existing legacy calculation and emits `foundry-pilot-fallback`. Missing rank is intentionally not inferred by the new translator.
- `strikeFeatModifiers.ts` retains the existing reviewed exact expression and sibling checks, target traits and source-scoped Mountain Strategy retaliation. The opt-in path delegates numeric formula materialization to `strike-modifier-value.mjs`; only the exact already-reviewed sibling multiplier with matching slug and selector is eligible. It uses the native predicate evaluator and explicitly bound Intimidation rank (native 0/2/4/6/8 converted to Foundry 0–4). Existing typed stack, ownership collection, base damage and critical timing remain unchanged. No generic slug deduplication, automatic progression, broader AdjustModifier activation or changes to imported sheet totals. Missing facts use diagnostic legacy fallback.
- `strikeDamage.ts` routes both paths through the existing shared planner. The result carries separate rider and modifier pilot counters and fallback issues. Actual board/atomic calls without an explicit mode use the browser query opt-in; tests can supply mode directly. Pure experimental compiler imports are included in the build, not archive scanners, source archives or Node filesystem helpers.

Verified [run 47116746860](https://github.com/drag0nblad3/pf2edm/actions/runs/47116746860): all three jobs succeeded, including locked dependency install, TypeScript check, and actual non-deployed production build. Initial typecheck caught JavaScript/TypeScript union/argument declarations and a fixture cast, fixed before this run. 83 Node regression tests, nine full archive scans, 10,752 shadow comparisons and 10,752 integrated rider/full-plan comparisons, 30,720 integrated flat modifier/full-plan comparisons across five source fixtures (four dynamic, one literal), 40 atomic Strike transaction comparisons. Tests include duplicate acquisitions, creature traits, frightened/rank boundaries, weapon dice and form, critical timing, Mountain Strategy target scoping, fallback, precision immunity, physical resistance, persistent damage and save/replay/receipt equality. Existing strike, planning and atomic transaction regressions also passed. Disposable current-main checkout runs native tests first, then `git apply --check` and applies only the explicit integration diff for testing; no commits to main. Neither test matrix proves upstream full RAW parity or covers all UI/AI/save cases.

`rider-review.mjs` adds a narrow low-level candidate queue requiring passive standalone licensed feats, level at most six, exactly one DamageDice rule, no embedded items, existing authoritative strike selectors/options and known formula fact references. It is not an activation allowlist: prose behavior, source identity, duplicate/native implementation checks and lifecycle must be reviewed before adding a source.

### Strategic Strike integration

The narrow archive review found one new candidate: Strategic Strike, a class feature already implemented by the native planner. It is **not additional damage**. The pinned `runtime-strategic-strike-rule.json` is checked against the checksum-verified archive row, including exact ID, file, publication and rule. The upstream source is [Strategic Strike](https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/packs/pf2e/class-features/strategic-strike.json). The source prose specifically requires Intelligence substitution; a stored Devise a Stratagem result alone is insufficient.

`foundryStrategicStrike.ts` reuses the existing native `useInt` decision, exact source predicate, level fact and generic dice compiler to materialize the count for the same existing precision roll. The source formula `floor((@actor.level+3)/4)` yields 1–5 dice over levels 1–20. The native planner remains the sole owner of rolling, critical scaling and damage application. Unsupported level/state uses diagnostic native fallback, not extra damage or a new action grant.

[Run 47117397227](https://github.com/drag0nblad3/pf2edm/actions/runs/47117397227) passed all three jobs, including archive source fidelity, typecheck and build. The expanded Strategic Strike regression checks every character level, critical outcome, activation and physical damage type; additional atomic transaction tests exercise the actual Intelligence-substitution decision, target scope and weapon eligibility. No new low-level feat was silently enabled. Next integration focus should broaden authoritative contexts and source ownership for genuinely new content; the one-candidate result is evidence against bulk activating the hypothetical DamageDice count.

## Batch 11 — derived dying and fresh character builder

Integrated reviewed source-backed derived rules on the same opt-in branch. No main writes, merge or deployment. Main was 81 commits beyond the original baseline at first inspection.

- **Toughness and Diehard:** `runtime-dying-derived-rules.json` retains the exact archived source records and all sibling rules; `foundryDyingProfile.ts` projects the fresh dying recovery base (10) and maximum (4) through the typed derived resolver. Toughness subtracts one from the recovery base, then Dying is added. Diehard upgrades maximum Dying to five before Doomed reduces the threshold. The existing shared combat damage transition and board recovery check use this common profile. Nonrepeatable feat records are deduplicated. The native default is unchanged; legacy Toughness name-only behavior is retained when metadata is insufficient, with diagnostic fallback. Diehard is newly enabled in translated mode only. Explicitly custom sources and conflicting publication metadata are not admitted. Source ownership follows the existing acquired-feat representation; stable Foundry instance IDs are not present on all legacy feats.
- **Atomic replay:** Damage plans record optional `foundryDying:true` only when a verified affected actor has an upgraded maximum. Preview and replay use that recorded mode, not the URL; older plans/receipts without the flag remain native. Other native/translated receipts remain equivalent for parity-only mechanics. A switch during an active encounter or before a pending check becomes a damage plan is not supported as an encounter-wide migration; use a fresh encounter when testing divergent rules.
- **Toughness HP:** `foundryBuilderDerived.ts` uses the actual numeric source formula and native modifier stacking on a fresh ancestry/class/Constitution HP base, with legacy fallback. The sheet is built once; imported sheets and runtime final HP totals are not re-derived.
- **Canny Acumen:** the exact archived ChoiceSet and injected rank rule are verified in `runtime-builder-derived-rules.json`. A new optional draft choice accepts only Fortitude, Reflex, Will, or Perception, and only on a reviewed acquired feat. The chosen path is explicitly mapped to the builder's fresh class proficiency rank. The generic derived engine upgrades to expert (native 4), or master (native 6) at level 17, without reducing a higher rank. The opt-in builder UI requires a confirmed choice and checks that it was actually applied before creation. The selection is stored in the existing feat `extra` field, without mandatory save schema changes; removing the feat clears its draft selection. No automatic default selection. This applies to newly built sheets at their chosen level; later campaign level-up/retraining, imported choices and recalculation of already-saved sheets are not yet migrated. Removing the URL switch does not undo already-built stats.

The first verification encountered a TypeScript fixture missing `ruleStatus` and an overlapping context hunk in the independently updated main board import section. Fixed the fixture and added `overlay-recovery-board.mjs`, which requires the four exact unchanged recovery call-site strings in a disposable main checkout, rather than replacing the board. A changed call site fails closed. All source records are compared to the checksum-verified archive with `runtime-catalog-fidelity.mjs`, including sibling rules. [Run 47119928303](https://github.com/drag0nblad3/pf2edm/actions/runs/47119928303) succeeded in all three jobs: 84 existing regression tests, 180 derived recovery profiles, 36 damage transitions, replay compatibility assertions, 400 fresh builder profile combinations and 20 actual builder creations, eleven archive/fidelity scans plus the existing rider review scan, all previous Strike comparisons, TypeScript and production build. Current-main disposable overlay passed as well. No browser interaction test yet. Next: generalize explicit choice binding and acquisition provenance, then use fresh rank bases for other selected-skill feats; do not apply derived changes to Pathbuilder's final numbers.
