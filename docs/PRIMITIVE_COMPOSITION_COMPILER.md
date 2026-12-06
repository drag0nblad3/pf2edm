# Primitive composition compiler — first generic contract

The merged translator produces review-only candidate trees. The initial compiler
recursively lowers sequence, turn-event and degree-branch nodes, with a registry
of independent leaf contracts. Check/save, literal damage/heal and exact owning
effect removal are first contracts. This replaces recognition of complete clause
families as the future generalization route; the existing retry proof in #325
remains a useful native settlement adapter. No executable status is granted.

Output uses ordered effect descriptors, explicit producer edges and target/action
scope compatible in concept with #323's EffectRegistry. Scheduled bodies are
isolated from immediate operations. The current target gate backend does not
support nested conjunctions, so such gates are explicitly blocked. Missing
handler contracts, ambiguous producer aliases, malformed input and incompatible
scopes are reported by tree path. Runtime registration, source authority, costs,
targets, rank/profile selection and cross-source arbitration remain separate.
An output marked compiled-unbound is not authorized executable code; do not
pass it directly to a resolver. Existing native kernels retain all mechanics.

CI runs actual translator output through the compiler and streams the generated
database's composition review clauses into compilation-census.json. The census
reports supported syntax and missing contracts, not playable spells, source
completeness, production readiness or verification. Structured/rank profile
lanes and full source dependencies are not included in this first clause census.
Next: bind the normalized operations to native handlers using #323 and #325;
add typed slots, full action/target plans, rank selection, and per-source
validation. Avoid separate interpreter, scheduler and rule implementation.

The recurring-save grammar now accepts grammatical "a new" and "another" instead
of demanding "a another". This fixes the observed failing translation test.

Second batch normalizes the translator's periodic-healing event/body into a nested schedule, adds a single-operation healing value contract (literal formula or reviewed instance value), adds finite source-bound immunity, and preserves explicit each-recipient fanout requirements. These are component-level syntax contracts only; family arbitration, suppression, immunity scope and live dispatch remain native binding responsibilities. Existing flat event declarations are deliberately not guessed into schedules.

## Native binding vertical slice

PrimitiveNativeRegistry pairs each normalized leaf with the actual native EffectRegistry handler and a pure binding contract, recompiling independently pinned reviewed input rather than accepting precompiled client plans. Only complete independently reviewed immediate actions and singleton recipient scopes are admitted in this first backend. Gated, scheduled, multi-target and unregistered operations remain explicit blockers. A native healing handler uses ordinary applyCombatHealing, native formula rolling and checked dice, with independently reviewed healing/eligibility policy and deterministic mutation replay. The new CI fixture translates actual prose, binds the resulting action, executes through native ActionResolver, checks one receipt, rejects invalid targets before RNG, and verifies replay and forged-result rejection. It is a synthetic headless source, not a production spell allowlist or an alternate execution path. Native receipt authentication and full action targeting/payment are still the enclosing resolver's responsibility.

## Measured baseline (CI run 47669462399)

The complete corpus materialization and first clause census passed. 103,583 records; 51,258 candidate clauses; 357 compiled-unbound; 50,901 blocked; 204,448 unresolved spans. 346 records have at least one compiled clause, and 207 have all their candidate clauses compiled (not necessarily all source text resolved). Zero records are admitted executable by this census. Top failure occurrences: branch/unbound-outcome 10,100; source-reference/missing-contract 10,083; rank-mode/missing-contract 6,887; condition.apply/missing-contract 5,929; resource.frequency/missing-contract 4,721. Counts include repeated source instances and multiple issue occurrences per clause; they are not distinct content coverage. Prioritize real cross-clause check binding, source reference/declaration separation, rank selection and condition/frequency contracts. Do not convert reference-only prose into effect application or infer missing check producers.

## Source declarations and explicit outcome tables

The next compiler pass distinguishes declaration-only clauses (source links, simple frequency and explicit rank increments) from mechanical operations, retaining source-relationship, rank and clock requirements. Such declarations are never registered as effects or silently discarded by native binding. A condition leaf preserves identity, value, source reference and duration; actual condition ownership is still required. Explicit complete four-degree branch tables lower to native outcome edges and explicit empty-outcome markers; an isolated no-effect sentence is not an unconditional no-op. The census reports declaration-only counts separately; comparisons with earlier compiled-unbound totals should keep that distinction. Full cross-clause producer linking remains separate and must be independently reviewed.

## Reviewed cross-clause outcome binding

The separate outcome-component compiler accepts an independently pinned base-layer ordinary check segment followed by one complete four-degree outcome block. It verifies each raw span, clause key, steps, exact producer and branch identity against both prose and the composition-review lane. It lowers the linked sequence via the shared compiler, not via a spell-specific handler. Missing branches, unresolved spans, alternate layers, basic-save inheritance and altered evidence are rejected. This is a component-level compiled-unbound plan; full source approval, action/profile arbitration and native outcome execution still belong to the runtime binding layer. Tests consume actual translated check and outcome paragraphs.

## Latest semantic translator integration

Merged main d447c7c into this branch without merging the PR into main. Preserved upstream retry fixes and both translation test suites. Semantic save operations carry optionality; the compiler accepts required checks and explicit optional schedule bodies, but rejects unscoped optional checks rather than rolling them automatically. Signed additive formulas are preserved in syntax lowering; actual native handler capabilities remain separate. Explicit rank-duration and reaction-restriction contracts retain their policy authority. Parser disagreements now propagate into composition review and the compilation census as a separate review gap, rather than being hidden by selected legacy operations. Full source admission still requires independent review of selected steps; the census does not certify disputed clauses. Previous validated census (run 47670538281): 5,551 compiled mechanical clauses, 18,569 declaration-only, 27,138 blocked, out of 51,258. New semantic corpus has not yet been measured on this branch.

## Native condition binding and semantic corpus checkpoint

CI run 47671562630 completed full semantic corpus generation and preflight: 103,583 records, 54,019 candidate clauses, 6,359 compiled-unbound mechanical clauses, 19,537 declaration-only, 28,123 blocked, 201,687 unresolved spans, 1 recorded parser disagreement in the composition lane. No executable records are counted by the census. The independent native condition leaf now binds exact reviewed condition ID and intrinsic recovery policy, validates through the existing explicit outcome condition grammar, applies via settleCombatConditionGrants with exact source/application identity, and reuses native immunity and Bravery behavior. No new condition database or duration kernel. This initial adapter excludes Sickened without a recovery DC, explicit durations, and name-only references; other variants require independent ownership/lifetime bindings. Actual translator-to-resolver fixtures cover source identity, immunity, Bravery, no dice, replay and forged evidence. Generic outcome gates remain a dependency on #323; no duplicate branch executor has been created.

## Cost declaration binding

Fixed activation glyphs and bounded variable action costs now lower as declarations rather than effect operations. Only one independently reviewed fixed action cost can bind in the immediate native backend, with exact existing cost ID, amount, action traits and no subordinate action; the root resolver retains payment. Free/reaction, selected action, mode choices, ambiguous glyphs and other declarations remain blocked at runtime. The new actual translated activation-plus-condition fixture exercises one payment and rejects mismatched cost IDs/amounts. The existing outcome-condition validator is exported for reuse directly by the native condition leaf, avoiding synthetic tables or parallel condition lists.

## Dependent native outcome integration

Draft #329 combines #327 with #323 in a separate branch. The generic binding registry now projects normalized target scope and producer gates directly onto native EffectDefinition fields, checking earlier producer domains and explicit no-effect markers. No new branch executor. Healing and condition handlers use native target occurrence IDs rather than root-only IDs. A native save leaf delegates actual defender checks to resolveSpellSave using reviewed rank/traits and independently authorized DC/current normal-roll scope; the registry emits and consumes its declared degree. The headless actual translator fixture exercises all four degrees and exact condition application or skip, one die and replay. Only ordinary non-basic spell saves, singleton recipients and no additional choice/consumption windows are admitted. Damage/value edges, full live eligibility, checkpoint authentication and multi-recipient authorization remain outstanding. PR #329 must not be merged ahead of its dependencies; #323 itself was not edited.

## Coverage-first batch policy

Stop patching individual content failures in isolation. Each broad run produces an exact whole-source group queue and a published gameplay sweep. `batch-backlog.json` keeps source, structured/profile, compile, declaration, handler and runtime binding failures distinct, counts unique reusable review groups as well as repeated records, and lists complete candidate group membership for batch selection. Adjacent complete save blocks are tried structurally for prioritization, never promoted as reviewed. `published-gameplay-sweep.json` scans actual translated root arcane save spells at ranks 0–3, obtains native Wizard acquisition and compendium identity, calls actual board save-gateway preview/ownership/execute, checks three dice samples, one payment, unchanged initial state and replay, and records every failure without weakening a guard or inventing source approval. Existing gateway success is not proof of generic translator execution or full UI correctness. This deliberately reuses the established game route to establish a real baseline, rather than adding another resolver. Future batches should prioritize shared blockers by low-level review groups and increase distinct completed published spells; do not count new interfaces as playable content. Latest combined outcome checkpoint 3a0f6e6 passed 27/27 workflows.

## First measured whole-content and gameplay backlog (run 47673832028)

All batch diagnostic steps completed. The corpus has 93,471 mechanically typed source records, of which 33,418 met the current low-level priority filter, representing 25,606 distinct review groups. 4,607 groups contain candidate prose, 267 have complete candidate prose across their grouped instances, 51 have complete prose with bounded compiler syntax, and zero have a complete supported native-leaf shape by this conservative prose-only screening criterion. Of 186 potential adjacent check/outcome blocks, zero compiled fully. These are **not** game automation totals: structured-only entries and existing specialized native routes are separate. The prior clause census was 54,019 candidates, 6,359 compiled-unbound mechanical clauses, 21,424 declarations and 26,236 blocked.

The published base-rank 0–3 arcane save sweep attempted **177 exact root spells**, with 10 successful existing gateway journeys (30 completed trial transactions and replay checks), 123 route rejections and 44 target-plan rejections. Every tested spell reached native acquisition; no synthetic caster DC, altered enemy stats, bypassed guard or new rule implementation was used. Executed: Daze, Fear, Timber, Stupefy, Enfeeble, Slow, Electric Arc, Agonizing Despair, Caustic Blast and Breathe Fire. These are *existing* native-route successes, not 10 newly automated translations. This is a headless board-gateway smoke test, not full UI testing or independent all-rank RAW certification. Actual translation evidence for each is retained in the sweep artifact.

### Batch queues — do not patch one spell at a time

| Batch | Observed published sweep failures | Shared deliverable |
|---|---:|---|
| S1: Save definition and outcome admission | 71 unsupported save + 35 unsupported direct save = 106 | Separate already-reviewed profiles from missing mechanical coverage; source-exact canonical rank/target/outcome bindings and one shared path. Never remove guards wholesale. |
| S2: Target-plan and recipient eligibility | 44 missing target plan + 2 single-hostile-target rejections = 46 | Reuse board geometry, exact recipient policy, area/multi-target/other eligible targets. Distinguish test-geometry limitations from unsupported rules. |
| S3: Cast modes and timing | 15 variable/non-action casts | Bind actual cast mode, reaction, action cost and resource selection through existing authority. |

Whole-source work queue (overlapping groups): unresolved source prose 19,464; source-dependency binding 13,007; reference name review 10,498; strike context/authority 5,790; structured rule review 3,124; rank patch 2,871; FlatModifier binding review 2,662; outcome check binding 2,095; RollOption binding review 1,904; outcome coverage 1,831. Mandatory source/runtime authority review applies to every group and is not a standalone fix. Use the complete artifact group member lists to select coherent source families, compare existing runtime support and identify the smallest combination of shared changes that unlocks a batch. Separate rule translation gaps from actual game execution and fixture limitations. Before starting any gameplay implementation batch, record its source IDs, baseline gateway results, independently reviewed mechanical profiles, expected supported cases, and rejection boundaries. Run the same sweep afterward and report distinct published sources newly executable. Avoid adding another compiler/dispatcher or new spell-specific exceptions merely to make the count rise.

The first sweep executed successfully; strict TypeScript compilation subsequently flagged untyped JSON callbacks in the diagnostic script. Add explicit shape typing for the generated corpus row without changing gameplay behavior; rerun checks. No individual spell blocker was patched in this batch.

## S1 batch — reviewed save-profile gateway reuse

Baseline 10/177 gateway successes. Reviewed eight exact root spells from the pinned source archive, compared base-rank formulas, degree branches and persistent/condition riders to the existing reviewed catalog, and expanded the existing gateway's rank authority with those eight source IDs (Frostbite, Ignite Fireworks, Chilling Spray, Noise Blast, Bone Spray, Gravity Wave, Vomit Swarm, Glass Sand). The old per-area identity conditions are consolidated into the same source/rank map and generic geometry match; existing approval ranks remain unchanged. Source ID, publication, remaster, save, basic flag, cost, shape, area and full canonical materialization are still checked. No new save, condition, damage or lifecycle implementation. This routes via the board's existing atomic save gateway, not a claim that the new generic translation pipeline generated these reviewed catalog records. Explicit forced movement, emanations, unsupported reactions, unsupported targets and unreviewed rank variants remain excluded. The eight-source base-rank sweep adds independent expected formula/packet type, four-degree outcome table, condition and persistent evidence, shared damage packet, nonrecipient integrity, native payment, and replay checks. The suite fails if any of the eight does not complete. Existing diagnostic results are written first. Re-run the whole 177-source sweep to quantify delta; do not claim newly automated translation coverage. No main merge.

## Actual translator runtime trial

S1 existing-gateway results: 17/177 (7 of 8 new reviewed profiles completed); Noise Blast failed payment invariant, tracked separately for batch review. The new translated-native-sweep diagnostic consumes exact generated published root spell rows and matches source fingerprints and raw spans against the pinned archive. It tries every low-rank root spell's base clauses through the compiler, then executes independently witnessed literal healing, native condition and standalone save components via the generic PrimitiveNativeRegistry and ActionResolver. Scope is intentionally a bounded test component: actual source step trees remain unmodified; the tested branch's degree is stipulated for condition components, the fixture provides synthetic combat state and DC, and no entire spell, activation or production authority is granted. Unsupported name references, durations, outcome scopes and other unsupported inputs are reported instead of silently repaired. The sweep runs before the legacy gateway S1 assertion; artifacts upload even on regression failure. No new handler or individual spell fix is included.

## Remove redundant condition admission blockers

The prior actual translated sweep attempted 1,071 published low-rank root spells and 22 independently witnessed condition components; all 22 matched source semantics but were rejected by native binding. The condition binder now accepts a unique exact canonical name in the conditionitems pack, with the candidate ID and canonical identity corroborating the same record. A mismatched pack, duplicate name, unknown ID, explicit unbound duration or missing recovery context still rejects with a specific reason. Native recovery for Frightened, Stunned, Prone and Sickened no longer needs a separate manual flag; Sickened requires an actual bound original save DC and stores it using the existing spellDC field. Other conditions still require independent lifetime binding (e.g. Off-Guard may inherit spell duration). The component sweep uses its stipulated fixture save DC for Sickened only when the published source has a save and the paragraph is a save outcome; no production DC is invented. Source ownership and all existing native mechanics remain unchanged. Tests cover name resolution, ambiguity, wrong pack, intrinsic recovery, and Sickened DC. Re-run identical corpus and component witness selection; don't count component success as whole spell automation.
