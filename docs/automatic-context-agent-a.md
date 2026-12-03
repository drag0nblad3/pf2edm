# Automatic integration Agent A — runtime ownership batch 1

Base: main f2c81a340b45d0044c8c64d4e15a37a5786e8054. Read the coordination contract on integration/automatic-content-foundation and the experimental Foundry README and active modifier/roll-option pilots. Do not merge the experimental branch wholesale (274 ahead, 152 behind at initial inspection). Main's compiledEffects, effectGroups, duration, contracts, predicates and numeric stacking remain authoritative.

## Shared handoff to B and C

- B emits native RuleModifier plus SourceOccurrence: exact document source ID, origin, pinned revision, occurrence path. A stable runtime acquisition/application ID is not a source ID. Never use display names as identity.
- C supplies trusted RuleContext including RuleRollScope from the transaction, including subject/opponent; root actor remains the root actor even for a target saving throw. Selector aliases must be explicitly established by the owning check adapter. Do not guess aliases or infer absent options. Pass exact knownOptions, completeTraits and contextual facts; no arbitrary dynamic property traversal.
- For a single roll use projectOwnedModifiers(scope, rows). An occurrence must have exactly one matching modifier row; the compiler/selector adapter must deduplicate expansions before projection. Multiple independently acquired copies have distinct runtime IDs. The native stacking engine decides which typed candidates win.
- Each acquisition row has active/inactive/unknown activation, owner, stable instance and document IDs. Native builder, inventory and grant graph own acquisition and activation; they should project rows, not duplicate their mechanics. Item scope is an explicit source-item binding and is distinct from the acting weapon/item identity.
- Use projectGroupedEffectSource with an authoritative complete effect-group snapshot and exact member binding. Undefined snapshot means unknown (legacy or unsupported save); expired/removed group or member in a complete snapshot means inactive. Native group expiry, removal and detachment drive recalculation; no new clocks.
- reconcileOwnedStatistic accepts a known unmodified baseline or a total with the complete original baked candidate decomposition. Reconstruct the base by subtracting the native stacked total, then restack complete current native plus disjoint imported candidates. Unknown baseline, exact duplicate candidates, baked overlaps and unresolved projections are blocked. A different ID does not prove disjointness: ownership must be independently reviewed. No native replacements are authorized by this batch.
- On any projection/reconciliation failure retain the existing audited native pathway; do not use partial imported contributions. Keep compiler output non-activating until complete root and ownership reviews pass.

## Tests and status

Run `bun tests/rules-runtime-ownership.test.ts`. Fixtures include two actors, save subject/opponent, known/unknown negative predicates, selector scope, independent acquisitions, item scope, inactive equipment, grant observation, JSON round trips, native stacking, baked overlaps, effect group expiry, authorized removal and member detachment. Dedicated branch workflow runs these fixtures.

This is a headless infrastructure batch, not new automated content or a live gameplay activation. No existing combat, builder or save routes have changed. Fixture round trips are not end-to-end save migration tests. No full repository build has been attempted. Current trusted inputs are contracts, not evidence that the required runtime adapters already exist.

## Next batch / blockers

1. Inspect the canonical native grant graph, character acquisition and equipment persistence and expose source rows with stable acquisition IDs; old saves with ambiguous identities must remain on the native path.
2. Connect actual combat/character check contexts (strike, save, skill, perception), establishing authoritative option and trait inventories and exact stat selectors; source-specific item facts and numerical comparisons are still unbound.
3. Capture exact native/imported sheet candidate decomposition at creation/import and rebuild on equipment/grant changes; until then unknown imported totals cannot safely accept automatic modifiers.
4. Integrate effect groups with the actual combat/checkpoint transaction, validate persisted group/member relationships, and reproject after native clock events. Do not guess off-turn/encounter transition clock semantics.
5. Add roll-option contribution collection and cycle/ordering policy with B; add action-scoped contexts and effect provenance with C. Add integration tests against native parity before requesting live activation.

Coordination is published through this branch/PR; no claim of direct communication with other running agents.


## Batch 2 — native snapshot adapters and roll-option dependency resolution

Main was rechecked at 51a7f4d83b7bc403890d042db723ec850cd5d0f4 (12 commits ahead of the original branch base). Main already owns live compiled effect application, checkpoint validation and atomic casting; do not replace those routes.

- `bindCombatRuntimeContext` builds the native RuleContext from combatant snapshots and trusted action/roll identities. Concrete save, skill, Perception, attack, damage and flat selectors are explicitly mapped. It preserves root actor versus roll subject, binds the exact acting weapon by ID, uses native 3D distance, and projects the existing condition engine. Geometry-derived off-guard, unspecified opponents with scoped conditions, partial creature trait lists and missing weapon/effect context are not complete domains. Native facts are not proof that Foundry's formula semantics match. The caller must establish correct upstream mapping.
- `collectAcquiredFeatSources` requires reviewed acquisition links (saved feat ID, slot, level and category plus source document ID); it never matches a new source from display name. Legacy generated feat IDs are not durable global document IDs. `collectInheritedClassSources` reuses native class progression grant graph and its convergent-path deduplication. `collectWornRuleSources` exposes only the existing domain-specific confirmed document presence, not a physical copy or charge identity. `collectConfirmedSheetItems` reuses native ownership, slot and investment checks. Separate sheet/encounter and skill/save projections must not be treated as independent item copies.
- `projectOwnedRollOptions` resolves a complete reviewed producer inventory for one roll in dependency order, with exact known output names and occurrence-scoped confirmed toggles. Positive and negative cycles, missing toggle confirmation, incomplete predicates, duplicate occurrences and unknown ownership/activation reject the entire projection. No stored toggles or new user controls. B must supply complete exact output inventory and selector binding; C must provide trusted scope and actual toggle choices. Only then pass the resulting context to the existing modifier projection.
- `wornSkillBaseline` and `wornSaveBaseline` reuse native verified worn skill candidate reconstruction and explicit resilient rune provenance. Unknown or stale bases remain unknown. Do not treat arbitrary imported totals as unmodified. This does not prove disjoint ownership of any new rule.
- `collectLiveEffectOccurrences` observes exact already-applied modifier members through the existing checkpoint validator and group projection. They are marked native-owned and must NOT feed a second live modifier contribution. Expired members vanish from the observation using the native clock. This is an inventory adapter, not a new effect executor.

### Integration status

The fixtures exercise actual Combatant/CharacterSheet-shaped data, reviewed class graph and worn catalog, native modifier projection, independent root/roll actor identities, option ordering/cycles, explicit true/false toggles, baseline reconstruction, native live effect application, expiry and JSON round trips. Run `bun tests/rules-automatic-context-adapters.test.ts` and `bun tests/rules-runtime-ownership.test.ts`. The dedicated workflow runs both.

No live rule dispatch path has been switched to the new adapters. No new published content has been activated. Remaining blockers: authoritative persisted feat-to-source mappings across builder/Pathbuilder re-imports, exact physical item identity, source-specific choices and numeric predicate mappings, complete per-roll producer inventories, baseline proof for arbitrary statistics, and reviewed root-level overlap policy. Existing live effect execution and checkpoint validation remain authoritative; whole application save/load parity for the new adapters is still pending. Coordinate the next integration after checking B/C's concrete emitted interfaces and updated main.


## Batch 3 — typed numeric predicates, contextual values and persistent feat source evidence

Rechecked main (558072d9928c1d280e8f60c9e7c97133b9e8247a at start) and the current Agent B compiler and Agent C action composition branches. Their review-only definitions and recipient-scoped save contracts remain authoritative; no new published content activation.

### Compiler handoff

- Native Predicate adds `{numeric:{operator:'gt'|'gte'|'lt'|'lte',left:{fact:string}|{constant:number},right:...}}`. Facts are authoritative finite scalars or complete arrays (maximum 128 values). The pinned experimental comparison semantics are existential left / universal right, with known-empty sides false. Unknown or malformed facts never become false under negation; the native evaluator rejects incomplete numeric leaves even in short-circuited branches.
- Existing `translatePredicate(raw, options, numericFacts)` accepts an optional explicit map from source numeric domains to native fact keys. Existing two-argument calls remain conservative. No source domain is automatically mapped. Native geometry and level facts are available, but upstream HP-percent rounding, rank/badge values and source-specific domains still require independent binding review. String equality and numeric option equality remain on their existing pathways.
- `ContextualNumber` is a serializable literal/fact/arithmetic AST (negate/floor/ceil/abs/add/subtract/multiply/divide/min/max). No raw formulas, property traversal, dice, coercion or implicit fallback. Depth/node budgets, finite intermediates and a safe integer result are required. OwnedModifier may carry this AST instead of a literal value; evaluation occurs only after exact owner/selector/item/activation and predicate binding. A failed applicable expression blocks the projection. B owns offline lowering and all source formula parity checks; no parser for arbitrary Foundry strings is included.
- ImportedFeat has an optional FeatSourceLink (durable acquisition ID, source document ID, pinned revision, source fingerprint, exact selection key). `attachReviewedFeatSource` requires a trusted acquisition decision; `collectPersistedFeatSources` validates against current reviewed catalog evidence. `reconcileFeatSourceLinks` preserves unchanged unique reviewed selections across rebuilds, strips untrusted incoming links and drops changed/removed or ambiguous selections. Source fingerprints use the compiler's 64-character SHA-256 document identity. A matching fingerprint does not by itself authorize mechanics.
- Legacy name-derived feat IDs and name-only builder/Pathbuilder choices are not source evidence. The new optional field survives structural serialization, but actual creation and re-import call sites still need trusted exact-source selection and catalog review wiring. This batch deliberately does not auto-assign archive IDs by name or import approval assertions from arbitrary saves.

### Regression and review boundaries

Run `bun tests/rules-contextual-source-binding.test.ts`, `bun tests/rules-core.test.ts` and `node --test tests/foundry-content-automation.test.mjs`, in addition to prior context tests. Fixtures cover numeric boundaries, multi-value/empty/unknown domains, negation and short-circuit, missing/dynamic mappings, bounded arithmetic, divide-by-zero, stale source stamps, changed selections, duplicate acquisitions, round trips and numeric owned modifier projection.

Changes to shared contracts/predicates/translator must be reconciled with main and Agent B before merge. No live combat or character-building dispatch has changed, no complete archive capability count has been remeasured, and full build/type-check and actual application save migration are pending. The next integration step is reviewed exact-source builder/import bindings and root-level ownership approval to route complete compiled definitions through these adapters without double activation.
