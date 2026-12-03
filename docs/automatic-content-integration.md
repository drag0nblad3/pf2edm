# Automatic content integration: coordination contract

Status: proposed integration foundation, not production activation. Branch from main; do not merge the diverged experiment wholesale. Existing native/audited behavior remains authoritative.

## Common instructions for every agent
Read src/lib/rules/core/contracts.ts, experiments/foundry-compat/README.md on experiment/foundry-rules-compatibility, and current main before editing. Use separate branches from current main; incorporate the foundation after review. Reuse native RuleSource, RuleContext, RuleRollScope, RuleElement, ActionDefinition and RuleContributions; do not fork them. Work in large tested batches, prioritize unique low-level entries unlocked, and report exact file ownership and blockers. Do not change unrelated campaign/UI work, silently bypass RAW or overwrite audited mechanics. No direct main commits; open reviewable PRs. Recheck main before each batch. The integration coordinator owns cross-cutting wiring and activation policy.

## Agent A — runtime context and ownership
Branch integration/automatic-context. Own runtime context adapters, source occurrence identity, grant/equipment/effect lifecycle, authoritative option/fact completeness, selector and roll scope binding, baseline-stat ownership and invalidation. Preserve root action vs roll subject and opposing target. Reuse existing grant graph, native predicates and stacking; unknown facts must not become false under negation. Provide source-instance-aware suppression/removal and tests for two actors, duplicate sources, equip/unequip, expiry, grants and save reload. Do not own archive translation or action definitions.

## Agent B — compiler
Branch integration/automatic-compiler. Own offline orchestration and deterministic manifests; reuse scripts/foundry-rules-priority.mjs and existing translator, experimental translators, archive at data/pf2e-source, and pinned source provenance. Start with FlatModifier, RollOption, ActiveEffectLike, ItemAlteration, DamageDice, GrantItem, Aura, ChoiceSet. Resolve full dependency graph, including embedded sources and choices; emit explicit blockers for unsupported fields, prose, references and unknown licensing. Do not treat translation as executable. Produce native definitions or explicit diagnostics, not a parallel runtime. Coordinate with A and C.

## Agent C — action composition
Branch integration/automatic-actions. Own action/effect primitive composition, reuse native atomic transactions, costs, targeting, checks/degrees, damage, effects and offline spell compiler. Integrate spell and monster action definitions, prioritize low ranks, heightening, resource costs, duration, sustained effects and afflictions; keep unresolved reaction windows and prose mechanics blocked. Ensure plan/commit atomicity, deterministic replay and no repeated debit. Do not own actor source collection or archive orchestration.

## Agent D — verification and coverage
Branch integration/automatic-verification. Own archive coverage census, independent fixtures and capability prioritization. Report imported/compiled/bound/executable/verified separately for unique roots, embedded occurrences and families; rank marginal unlocks by unique low-level roots, not raw rule counts. Test native vs translated behavior, negative predicates, stacking, expiry, action economy, save/load and multi-target scopes. Verification requires explicit fixture evidence, not absence of errors. Do not modify production mechanics to make tests pass.

## Shared handoff
Use a stable source document ID plus pinned revision and occurrence path; keep root vs embedded identity and source edition/license. Runtime instance identity is distinct from source ID. Never key activation on display names alone. Use trusted snapshot adapters, not UI assertions. Each compiler result must retain all blockers including dependencies; no-rules sources are not necessarily mechanically empty. A capability must be declared supported only at the version and runtime scope actually wired. A content root must be complete, not merely have one translated rule. An explicit replacement plan for an audited native mechanic is required before selecting translated behavior. Never run both implementations for the same mechanical contribution.

The initial automaticIntegrationGate.ts is an isolated review gate, not a new runtime registry. It is deliberately conservative: all evidence is supplied by trusted future compiler/runtime/test adapters; a boolean alone is not proof. Gate approval is necessary but not sufficient for live activation. Keep the existing native path until parity and integration are reviewed. A/B/C/D should agree on concrete adapters before any activation.

## Merge sequence
1. Review this coordination contract and gate; establish shared contract changes with affected agents.
2. Merge independent non-activating compiler, runtime and composition primitives in small coherent batches.
3. Run full archive inventory and shadow compilation; no gameplay activation.
4. Connect verified source instances in opt-in parity tests and audit native replacement ownership.
5. Enable only reviewed complete roots with a rollback path; keep remaining entries native/manual as appropriate.
6. Recompile and rerun coverage on each capability release.

Initial branch comparison: experiment/foundry-rules-compatibility was 274 commits ahead and 152 behind main at inspection. Base main f2c81a340b45d0044c8c64d4e15a37a5786e8054; experiment merge base 81369f8b0870c43c848de3b553b0a0cbb21c5354. Recheck before adoption; this is not a merge recommendation.

## Coordination checkpoint — December 3, 2026

The combined checkout is disposable; no merge or live registration is performed by its workflow outside the temporary CI checkout. Inputs for this run: main 6797c7c711599e44b0755d97274a13d8efda255b, A 73eb53f4c4ac064e5bf741034083ef7d39b949a5 (#116), B d77792590b893c55a857b3e07900e2832656f67f (#117), C 000beab0876d67006fdf03b9bd6220686240c40e (#118), D 18061ad911b19bffeef886436c78585345609c10. Refresh pins explicitly after inspecting changes. The workflow reports conflicts, exercises cross-agent and native fixtures, independently compares the full archive compiler report, and checks the build. No merged tree is pushed or raw source data published.

### Contract decisions and immediate assignments

- A and B: use SourceOccurrence + RuleModifier and OwnedRollOption as the shared handoff. Compiler output is a review shape, not a runtime acquisition. A's explicit per-roll option completeness, numeric mappings and disjoint ownership are authoritative. B should add mapped numeric predicates/contextual value lowering only with pinned semantics and tests; missing mappings remain blocked. Multiple aliases must produce one modifier per occurrence per roll.
- A and D: resolve issue #120 before crediting monster ownership. Bind embedded rules to independently established acquired creature roots, reject foreign IDs and stale checkpoint data, preserve normal instantiation and old saves without new proof. D owns the negative regression and coverage update; A/native adapter owner owns the fix. Scoped monster-save checks are not complete RAW verification.
- C: native transaction and recipient scopes remain authoritative. A provides roll subject/opponent and exact source. Shared save batch composition is the intended recipient loop. Coordinator reconciles #107 with C rather than creating competing board dispatch. Require explicit reviewed frequency, geometry, traits, DC and four-degree outcomes.
- B and D: independent census reconciliation must use the same pinned compiler and archive revisions. Keep exact, reviewed-name and unresolved dependencies distinct. Compiler fingerprint/shape evidence, runtime receipt evidence and source-specific RAW review are separate. D's ledger is authoritative for coverage; the foundation gate is only a local fail-closed review helper, not a competing census. Its generic blockers conservatively cap readiness at imported; do not map this directly to D's stage-specific ledger.
- Coordinator: verify combined checkout and then land non-activating infrastructure in dependency order, resolving shared-file conflicts and rerunning tests against current main. Do not rewrite active agent branches. Require real source ownership and complete mechanics before the first live automatic registration.

### First interoperability fixture

The synthetic compiler-to-runtime fixture exercises B's compileArchive/buildNativeHandoff and A's projectOwnedRollOptions/projectOwnedModifiers/reconcileOwnedStatistic. Checks include exact provenance, selector deduplication, explicit toggles, distinct root and roll subject, unknown context, duplicate occurrences, unresolved ownership, typed stacking and baked subtotal overlap. No real source acquisition or production coverage is claimed. CI pending at publication.

D's inspected report: 8,046 FlatModifier occurrences; 303 compiled, 260 scoped runtime-bound/executable, zero fully RAW-certified in the evidence ledger. B's 36,033-rule census and D's independent reconciliation do not establish complete executable content. First target: small exact-source low-level passive slice with complete acquisition, authoritative context, baseline ownership, native parity and independently reviewed RAW; expand only after that proof.

## Coordination checkpoint 2 — first shared runtime parity

Combined CI run 47159974162 merged every pinned snapshot without conflicts, installed dependencies, then failed solely at the coordinator's incorrect Bun invocation for a node:test file. Corrected to bun test. Run 47160327783 passed Shared interfaces and synthetic handoff and Native transactions and evidence regression before cancellation by the next workflow run. The full archive, source evidence and application build steps did not complete in that run.

The next workflow adds tests/automatic-integration-published-shadow.test.mjs after independent archive comparison. It compares exact remaster Incredible Initiative source feats:2kwXTUjYYhoAGySr against the existing native initiative resolver across 30 fixture combinations (Perception/Stealth, three baselines and five circumstance modifiers, plus status modifier). It reads the actual full compiler report, checks the pinned rule against the existing reviewed catalog, attaches a fixture-only source link, round-trips the link, projects one automatic contribution and separately compares native parity. Negative cases include unknown and overlapping baked baselines, wrong roll owner, missing/legacy/duplicate acquisition, stale source fingerprint and selection changes. The trial deliberately excludes the legacy contribution from the shadow path, not the live engine. Do not count the source as newly automated or RAW-certified; actual character builder selection, authoritative initiative binding, real save/load and exclusive replacement remain blockers.

Keep the initial A/B/C/D pins until this run is reviewed; agents have moved on and their later changes are not included. The next checkpoint should refresh all pins to one reviewed set and verify against current main, with D's ownership issue #120 treated as a gate for live adoption.

## Coordination checkpoint 3 — exact-source parity and batch 4

Combined run 47160548682 passed the pinned merge, shared interfaces, native transactions, independent full archive comparison (123624 documents, 36033 rule occurrences, 4050 required reference paths, 5106 dependencies, 385 review definitions; zero discrepancies), Incredible Initiative shadow parity (30 cases), and native scoped evidence. Application lint failed on four fixture typing errors: A's ImportedFeat missing ruleStatus; C's readonly traits tuple (C reports fixed); D's possibly undefined actual.abilities and incomplete CombatEncounterData fixture. Owners should correct fixtures and run full typecheck, not weaken the production types. No combined application build passed yet.

New pins: main 6797c7c711599e44b0755d97274a13d8efda255b; A 89cde2969a27e385a151a983ce22acaebb8df85f; B 0f16a5dbc994cfbe8e1e2783e5e106a20fb7b5a1; C 0aeab2c9f6d9726350d67efbec6890a862db5dc0; D c59ce2b83b67efe807d3a814db31e773ca2b37f2. These are a new test set, not covered by earlier passing results. A's independently reviewed owner/acquisition/selection-specific evidence replaces the former source-only fixture contract. The published shadow trial now tests wrong-character copied links and sourceCharacterId to encounter owner translation. Real trusted creation/import selection and complete native check receipt are still required before live replacement.

Priorities: A/native ownership owner addresses #120 and #121; C/native casting owner addresses #122 with exact source/rank route eligibility, retaining fallback and special handlers; B and D align upstream-compiled-name edge identity and contextual handoff schema; D reruns negative ownership and published route regressions and corrects fixture type errors. All remain merge/activation gates for the affected mechanics. No production activation or coverage promotion. The new combined run uses all four pinned snapshots; continue only from its actual results.
