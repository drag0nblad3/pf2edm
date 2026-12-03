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
