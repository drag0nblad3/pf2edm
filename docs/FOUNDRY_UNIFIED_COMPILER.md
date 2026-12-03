# Unified Foundry content compiler (Agent B)

Offline review-only pipeline, based on main at f2c81a340b45d0044c8c64d4e15a37a5786e8054. No audited runtime mechanics or live catalogs are replaced.

## Commands

    node --test tests/foundry-unified-compiler.test.mjs
    FOUNDRY_FULL_ARCHIVE=1 node --test tests/foundry-unified-compiler.test.mjs
    node scripts/foundry-unified-compiler.mjs --out /tmp/foundry-unified.json
    node scripts/foundry-unified-compiler.mjs --previous /tmp/foundry-unified.json --out /tmp/foundry-next.json --delta-out /tmp/foundry-delta.json

The archive loader verifies pinned source hashes, identities, licenses and census. The unified compiler invokes the existing content automation, spell compiler and effect compiler; the bounded predicate translator is shared, not replaced. It records every exact occurrence, including disabled, blocked and malformed occurrences; all document IDs (including those without RuleElements); source fingerprints; dependency paths and exact/reference-review/blocked classifications; and a deterministic review definition index. Raw fields are retained even when not understood. No executable Foundry expressions, runtime writes, network access or platform globals.

## Readiness and priority families

- Syntax-only is an inspection artifact: selector strings and predicate AST placeholders are not authoritative mappings. Unknown negation operands must not be considered false at runtime.
- Translated-candidate means at least one existing translator recognizes a bounded slice. A document can have partial coverage, and a complete rule subset is not proof of complete prose or mechanics.
- Runtime-bound, executable and verified are deliberately false for new compiler output. Existing catalog evidence is reported separately and does not certify coverage.
- FlatModifier uses existing feat, worn item and effect translator decisions. RollOption, ActiveEffectLike, ItemAlteration, DamageDice, GrantItem, Aura and ChoiceSet have syntax/dependency inspection; only existing translator candidates are credited. GrantItem exact references are not activation. Choice queries, nonliteral selectors, numeric predicates, injected properties, unknown fields, item mutation, damage timing, aura membership and grants need native capability contracts. No new runtime behavior.
- Exact references, name-review and unresolved references stay distinct. Nested UUID fields, explicit choice UUIDs, progression and spell-effect edges are tracked. Dynamic query results, flags and prose references outside the spell compiler are not yet resolved. No traversal activates grants, including cyclic references.

The review definition index automatically registers recognized drafts, not the gameplay registry. Agent A must supply authoritative owner, selector, option, provenance, lifecycle, grant/choice and recalculation contracts. Agent C must supply action, damage timing, targeting, outcomes and composition contracts. When available, adapters should emit explicit capability identifiers plus exact source fingerprints and evidence for each readiness stage, reject incomplete siblings, and preserve existing audited bindings. Do not treat this compiler as an alternative runtime.

## Incremental output

The previous report is advisory. Compiler identity covers translator source bytes; source fingerprints cover whole archived documents, including rule-free dependency targets. Both old and new dependency edges and embedded ownership edges are followed transitively when producing the affected set; deletions and removed definitions are explicit. This first implementation still runs the existing whole-archive translators to validate the new snapshot; incremental publication is supported, but per-translator incremental execution is not yet optimized. No previous report can authorize a stage. Outputs are deterministic, create-only, and may not be written in source/runtime directories.

## Gap census

The report ranks blockers by unique low-level root count, then total root count and occurrences. Thresholds match the existing automation report (character/item level 5, spell rank 3, creature level 7). Embedded source counts and root counts are distinct. Categories overlap and are opportunities, not numbers of newly executable entries. The experimental compatibility branch's verified earlier census identified single-observed-gap low-level roots for ActiveEffectLike (321), GrantItem (240), ItemAlteration (147), Aura (93), and DamageDice (77); those are historical probe counts, not this compiler's latest run.

The dedicated branch workflow runs synthetic and pinned-archive regressions and prints the current ranked census. See its logs before asserting results. Reports contain source data; do not commit generated reports or publish them without license review.

## Batch 2: review IR, dependency graph and native handoff

Baseline [CI run 47155827322](https://github.com/drag0nblad3/pf2edm/actions/runs/47155827322) passed all six tests and scanned 123,624 documents, 36,033 rule occurrences, 5,106 dependency edges and 385 existing-translator review definitions (339 translated rule candidates). No new runtime-bound, executable or verified content was credited. Largest observed low-level blockers: FlatModifier lifecycle 2,480 roots; RollOption unhandled 2,122; dependency name review 2,020; ActiveEffectLike 1,384; GrantItem lifecycle 1,063; DamageDice 1,061; ChoiceSet 847; ItemAlteration 600; Aura 395. Overlapping counts are not additive or complete-automation estimates.

The new review operation IR preserves explicitly supplied fields and separates bounded shape lowering from actual native compilation. All eight priority keys have a conservative shape validator; unknown fields, dynamic values, unsafe paths, unsupported modes and non-exact reference targets are blocked. Missing upstream defaults are retained as missing, never resolved implicitly. The portable review index is separate from the existing-translator definition index and has inventoryComplete=false. No readiness promotion.

Dependency analysis uses exact-source edges only for potential cycles and transitive capability impact, including embedded owner propagation. Name matches are not exact. Local explicit ChoiceSet flags and the exact same-item rulesSelections UUID injection form are linked but no choices selected. Local roll-option producers are indexed, including duplicate producers and positive/negative dependency cycles. Cross-document option inventories, default flag names, query-based choices and runtime eligibility remain unbound. Cycles are potential structural cycles, not necessarily reachable in a particular build. Capability needs are descriptive gaps, not the foundation gate's scoped supported capability identifiers.

Agent A's docs/automatic-context-agent-a.md and runtimeOwnership.ts/runtimeRollOptions.ts were inspected on integration/automatic-context. buildNativeHandoff emits review-only SourceOccurrence + one RuleModifier per explicitly selected roll, or a literal roll-option producer shape, using exact source and raw fingerprints, revision, explicit selector/domain mappings and authoritative option mapping supplied by a reviewer. Unknown mappings, slug arbitration, unsupported fields and stale provenance fail closed. It creates neither RuntimeSource nor OwnedModifier/OwnedRollOption; those need an authoritative acquisition and overlap review. Agent C's existing save composition and exact four-degree outcome grammar remain the spell compiler's bounded target; no competing action executor was added. The automatic-content-foundation IntegrationRoot gate requires complete inventory, scoped capability IDs, bound ownership and passing fixtures; the new compiler does not self-certify them. Coordination is via branch documentation, not a direct cross-agent message.

Incremental publication includes lowered operation rows, separate portable definitions and explicit removals. The whole-archive translators still run. New tests cover all eight families, malformed/extra fields, duplicate choices, local flag resolution, potential cycles, authoritative mapping rejection, stale source and exact native modifier shape.
