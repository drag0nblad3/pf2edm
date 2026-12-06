# Primitive engine: native subsystem reuse

This is a composition layer over the existing engine, not another PF2e runtime.

| Primitive family | Existing owner | Integration status / next step |
| --- | --- | --- |
| Duration binding | effects/durationBinding.ts, effects/durations.ts | Shared definition-time binder; compiled effect adapter delegates. New templates are available to reviewed consumers, not automatically live. |
| Lifetime, exact application ownership | effects/effectGroups.ts, effects/compiledEffects.ts, effects/sourceScopedEffects.ts | Existing group registration and cleanup; bind duration then register atomically with actual members. |
| Sustain and Dismiss | effects/effectActions.ts, integration/liveCompiledEffects.ts | Existing authorized settlement; do not pay or renew twice. Special benefits remain separate explicit composition. |
| Game time | integration/encounterTime.ts, integration/boardTurnLifecycle.ts | Native turn and six-second round clock; time jumps outside combat need authoritative session settlement and boundary ordering. |
| Reactions | core/events.mjs, resolution/reactions.mjs, core/actionResolver.ts | Use existing transaction continuation; do not introduce another queue. |
| Subordinate actions | resolution/activities.mjs, resolution/activityPlans.mjs, integration/sequentialActivity.ts | Use existing child identity, action exemption, MAP and interruption policies. |
| Outcome branching and passive events | open PR #323 at audit time | Coordinate with existing EffectRegistry gates and lifecycle dispatch; no duplicate implementation here. |
| Saves, damage, healing | resolution/checks.ts, integration/saveOutcomeSettlement.ts, combatDamage.ts, combatHealing.ts | Existing outcome and damage packet pipeline; adapt to composed effect operations. |
| Condition recovery and afflictions | effects/conditions.ts, afflictions.ts, integration/afflictionComposition.ts | Use native recovery and staged save logic; review scheduling of repeated saves and legacy ownership. |
| Targeting, areas, movement | combat/areaGeometry.ts, combat/reachability.ts, integration/combatTargetingPreview.ts | Use shared preview/confirmation and authoritative validation; preview has no mechanical side effects. |
| Database | open PR #324 at audit time | Align reviewed primitive requirement IDs and templates after merge; do not mark entries executable from binder availability alone. |

## Timing contract

A template is definition data, not a persisted effect. Bind it at the authorized
activation occurrence to a trusted origin, recipient and clock. The returned
EffectDuration is the existing persisted form. Use advanceDuration and
advanceEffectGroups, not a new scheduler. The actor-boundary count means future
matching dispatches, including a current turn end when applicable; do not infer
counts from prose. Elapsed templates require authoritative integer game seconds;
turn-only templates require combat; unknown clocks reject rather than silently
becoming permanent. Sustain uses the native renewal window and fixed cap.

The existing reviewed compiler keeps its prior admitted template subset and
owner-turn activation restriction. New templates need reviewed live state
validation, encounter/exploration handoff and transaction-bound application
before content activation. No automatic content coverage promotion.

## Next integration batches

1. Make live compiled and source-scoped application consumers bind the same
   templates wherever reviewed. Persist one owner and one expiration path.
2. Route scheduled expiry, exact cleanup and trigger settlement through the
   existing boundary adapters, coordinating with PR #323. Prove replay,
   duplicate-dispatch rejection and ordering relative to recovery and reactions.
3. Connect campaign exploration time, daily preparations and encounter handoff
   to the same lifecycle ownership; don't approximate a time jump by fake turns.
4. Extend existing affliction and periodic-effect scheduling with reviewed
   due-occurrence identity and explicit check/choice pauses. Reuse native
   recovery, damage and save settlement.
5. Map the translated database to reviewed bindings, add integrated tests and
   only then promote individual definitions to executable.

Verification: regression fixtures are in the existing integrated lifecycle
test entry point. No new CI workflow and no new runtime execution path.

## Translation interface alignment (PR #324 snapshot d9cd176)

The reviewed prose IR emits relative `{value,unit}`, `{boundary,owner,turn:'next'}`, daily preparation events and maximum duration metadata. The new `reviewedDurationTranslation.ts` bridge lowers only reviewed duration shapes to the native template type. It refuses ambiguous rounds, generic subjects without a bound actor role, unlimited/termination declarations, unsupported calendar units, and independent maximum caps. Source records, rank patches, conditional removal, and event triggers are not executable durations. Next-turn-end binding counts the current end only when the subject currently owns the turn. Source-scoped effects can now use the same binder without writing another clock.

Translation interfaces still needed:
- Event subscription: exact source/application, event phase, origin/recipient/trigger subject, typed predicate, optional decision, repetition and outcome branch; coordinate with PR #323.
- Check request: statistic, DC provenance (owning action / original check / listed instance), recipient fanout, basic-save policy, stable result reference.
- Immunity/target history: exact source key, recipient, entry/retry/terminal policy, retention duration, scoped cleanup. A temporary option alone is not a complete immunity implementation.
- Value/rank binding: literal, dice formula, source-instance path, rank delta and mode selection; preserve distinction between shared and individual rolls.
- Effect reference and action child: exact source identity, dependency role, authority, targeting and cost/MAP policy; do not execute an unresolved reference.
- Explicit declaration-vs-instruction tagging: cost declarations, maximum duration, save headers and heightening patches are not autonomous runtime effects.

Keep the new adapter outside the review-only translator. No changes to #324 or #323, no automatic activation or coverage promotion. Existing lifecycle test entry imports a separate fixture module to preserve the source-size budget.

## Follow-up: event selection, check requests and numeric values

`integration/reviewedEventBinding.ts` narrows reviewed turn declarations into
an explicit actor-bound event filter. It selects exact application-owned
occurrences from existing RuleEvent and EffectGroup evidence, uses the native
predicate evaluator, and reuses bindPostResolutionEvent for save degrees.
A next-boundary subscription needs an authoritative scheduled event identity;
the helper does not schedule or persist the choice. The root transaction must
consume the returned key once, and handle optional retry decisions, current
boundary ordering and cleanup. Save degree events do not carry an original
DC/statistic or application ID; those require independently bound authority.
This is an adapter for the dispatcher in #323, not a new dispatcher.

`integration/reviewedPrimitiveValues.ts` exposes literal, approved alias and
existing contextual expression values. DC binding requires a matching native
save roll scope for each recipient. Formula admission reuses the native
additive parser but rejects silent dice clamping. Formula rolling delegates to the native rollFormula (including its dice minimum), wrapping the existing checked die kernel. Shared roll identity and replay remain owned by
the native transaction. Do not feed raw review-only database rows directly to
these helpers. No live content activation.

Next: integrate one scheduled retry and one periodic effect through the
existing lifecycle dispatch / resolver once #323 is available; preserve
optional decision and RNG replay; then bind exact immunity/cleanup policies
and record individual executable source proofs. Test fixtures cover selection,
owner/recipient identity, missing facts, next-event authority, duplicate
consumption, exact save occurrence, native formula and numeric value binding.

## Native roll and temporary-immunity composition

The existing composeSaveBatch now admits an explicit reviewed shared or
per-recipient damage-roll policy. Shared remains the default for existing
callers. Skipped saves consume no damage dice; packet results are cloned
and each actual damage roll carries its recipient anchor, checked dice and
unscaled packets. The root transaction must persist the relevant evidence;
the batch is not a new replay store. No blanket assumption that all
multi-target effects share rolls.

Temporary immunity now has a template-based adapter over the existing
grantTemporaryImmunity implementation. Exact source family and all-casters
versus same-caster scope are required. Protected recipient owns the
lifetime; repeat exposure does not extend it. New consumers use tri-state
temporaryImmunityActivity so unknown clock authority cannot mean eligible.
Existing spell immunity consumer is unchanged; migrate it only with the
proper authoritative turn/clock context. No separate immunity registry.

## Conditional expiry and recurring healing settlement

`integration/reviewedLifecycleEffects.ts` composes exact save-outcome
selection with the existing compiled-effect removal API, and turn-start
selection with the existing recurring healing family arbitration. It returns
private state and occurrence keys, not an independently committed scheduler.
The source-specific cleanup preserves unrelated applications. Recurring
healing evaluates the complete boundary roster together so overlapping
grants retain native strongest-per-family semantics. Partial replay is
rejected. This slice supports fixed ordinary healing only; dice, magical
healing, optional decisions and regeneration-specific suppression need
additional reviewed authority. Do not register individual fast-healing
subscriptions as independent healing mutations in the dispatcher.

#323's lifecycle dispatcher is deterministic and has no RNG or pending
choice port; its effect-component checkpoint census can derive consumed
occurrences from the enclosing transaction evidence. Integration must use
that shared mechanism, not an extra scheduler or persisted counter. The
present helpers are private settlement adapters and have no live routing
or checkpoint activation. Tests exercise native group ownership, exact
removal, consumption replay, strongest-family healing and suppression.

## Conditional branches and prior values

The reviewed recipient predicate adapter selects a branch only after native
predicate completeness is proven for the exact recipient. No false fallback
for unknown traits, even under negation. The prior damage reference adapter
reuses native post-resolution event and HP witness validation, distinguishes
applied damage from actual HP lost, rejects cross-transaction or ambiguous
results, and never rerolls. A source may bind the result to its existing
contextual numeric fact map after independent authority review. Rolled base
amounts and cross-recipient aggregates remain separate contracts.

The existing atomic save spell path now routes its immunity grant through
the shared template binder with actual encounter/turn clock authority.
Legacy callers without the clock retain the previous explicit duration
path; this is not a new admission of spell definitions. Regression fixtures
compare the old and new path and reject mismatched encounter clocks.

CI checkpoint 7325315 passed integrated runtime fixtures but lint failed on
the event selection union and a minimal fixture cast; both are corrected.

## Conditional cost and elapsed frequency

Reviewed cost contributions bind exact owner, acquisition occurrence, action, cost and resource identities; incomplete predicates/activation produce issues. Native exception precedence and resolver payment remain authoritative. The owned-resource payment port now permits fully waived or zero-valued special costs only for acquired declared pools, preserving action debit. A rolling-period adapter delegates to native recordUse and binds the existing session/encounter clock; it deliberately does not equate daily preparation with 24 hours or create persistence. Tests include resolver-paid waived costs and cross-clock frequency boundaries. No new content admission.

## Campaign-clock portable lifetimes

The period adapter now reuses completeSessionGameTime and campaignElapsedSeconds, includes an explicit timeline identity in its native use-record key, and rejects missing campaign history. The portable scoped-effects transfer helper accepts an exact one-to-one actor identity map and independently reviewed source/option lifetime policies; it preserves absolute deadlines, rebinds daily preparation ownership, and reports unsupported entries rather than silently dropping them. The native duration kernel advances elapsed and explicit preparation events across session and downtime boundaries. This is a private transfer/settlement interface, not yet a campaign save schema or live encounter import/export path. Only elapsed and daily-preparation policies are admitted; round-local effects, unresolved NPC identity and clocks without campaign authority remain blocked. All clock anchors must share the same timeline. Tests cover remap round trip, exact expiration, incomplete mapping, reversed time and independent preparation ownership.

## Optional effect decision binding

The existing phased ActionResolver accepts a deterministic optional turn-event offer and resumes it from a serialized native continuation. reviewedOptionalDecision binds the exact application, event, recipient and reviewed operation identity, reconstructs the offer against private working state, and returns an accepted/declined occurrence key. Decline consumes the opportunity as well. This reuses the existing choice transport only; it is not a paid reaction. Native pending state, random tape, revision and receipt replay remain authoritative. The headless fixture exercises accept, decline, JSON round trip, stale/foreign decisions, replay and one-time payment/roll. Production UI/checkpoint adapters must explicitly admit the new continuation kind and authenticate state/consumption evidence before enabling it. The campaign frequency key now actually includes the timeline ID, correcting the prior regression.

## Optional receipt evidence and repeated save binding

Optional decisions can now reconstruct their consumption key from a validated native receipt, exact historical event, independently reconstructed offer and one matching decision; accepted and declined branches both consume it. This is a checkpoint derivation helper, not blanket authorization of serialized history. A bounded original-save adapter binds the exact atomic spell save-outcome change and corresponding native degree event to a reviewed application and statistic, and a new retry scope binds the original DC while requiring the current recipient/statistic/opposing actor. Only simple non-basic retry requests are admitted; new damage/outcome branches, basic retries, other save families, original-save evidence linking and current modifier/fortune authority must be explicitly supplied by the owning resolver. Fixtures cover wrong recipient/source/event, forged or missing evidence, replay, and a changed current DC. Live board choice rendering and actual retry dispatch remain outstanding.

## Native recurring save composition

reviewedSpellRetryComposition now combines the original cast receipt/DC, optional native continuation, current spell-save resolver and exact compiled-effect cleanup in one private settlement adapter. Accepted retries use one checked d20 and native effect/save modifiers, then emit a recipient-specific degree event; declined retries consume no dice. Replay recomputes the result from the recorded natural and rejects mismatched degrees or cleanup. This slice requires independently reviewed original cast profile and normal-roll eligibility, explicit current scope and validated application inventory. It excludes additional fortune/reaction windows, linked actors, auras and general damage/outcome branches. A headless fixture exercises current modifiers, success/failure, decline, replay and exact application removal. The caller still owns root commit and consumption evidence; no production turn routing or content promotion.

## Native phased retry transaction port

reviewedSpellRetryPorts connects the bounded retry composition to existing ActionResolver resolvePhased/resumeResolution/mutate ports. The scheduler supplies the independently authenticated root boundary, zero-cost definition, original source and current authority. It emits the boundary once, persists the decision and computed retry receipt in a native change, and recomputes the settlement on mutation from recorded dice instead of accepting replacement actor state. Exact source, recipient and change identity are checked. The root resolver owns pending state, receipt replay and RNG. The fixture executes an actual native transaction, JSON round-trips pending state, accepts/declines, verifies one die, exact removal, unchanged published state while pending and replay, and rejects forged mutations. No standalone player action, automatic dispatch registration, production checkpoint admission or raw content activation. A complete scheduler must derive consumed keys from validated root receipts and coordinate multiple subscriptions; #323 remains separate.

The initial recurring-save fixture failed the compiled-effect source provenance gate; corrected the test source to include its required origin. The production gate remains unchanged.

## Translation database clause admission

The merged #324 database emits a precise periodic-save-until-success clause with a nested check and success expiry branch. reviewedRetryClauseAdmission accepts only that exact base paragraph grammar and matching composition-review reference, with a pinned row fingerprint, clause key, raw span and explicit cross-source approval. Independently supplied original cast/profile/application identity is still required. A successful component admission is not full-source automation, verification or authorization; unknown prose and competing rules are not implicitly executed. The output is the existing ReviewedSpellRetry definition rather than a new interpreter. Fixtures reject altered source identity, unsupported scope, incomplete/duplicate clause, altered save statistic and mismatched plan. No production allowlist added.

The translation admission additionally requires independent reviewed turn-boundary authority; matching changes in both prose and plan cannot switch start/end timing. The existing end-to-end native retry transaction fixture now uses the admitted translation candidate and asserts equality with the independently expected native definition, rather than constructing its runtime definition by hand. The fixture is intentionally synthetic (not a certified Foundry spell). Real source admission requires independently approved original application/profile and cross-source arbitration. The compiler review-only flag remains unchanged.

## Combined native reuse integration

Integrated #325 and #333 using their verified common ancestor: 35 changed files on the scheduling branch, zero conflicting changed paths. Both parent histories retained. Existing duration/event/retry, portable state, cost/frequency, predicate, and numeric adapters are now available together on the integration branch. Do not implement them again in the primitive registry. Use existing composeSaveBatch for shared and per-recipient packet rolls, native spell/outcome materialization for complete saves, and existing lifecycle/reaction ports for boundary choices.

The native healing and damage leaves now delegate formula admission and rolling to the existing reviewed-value adapter instead of maintaining separate dice grammars. Native damage delegates packet scaling and settlement to scaleBasicPackets and settleSaveOutcome. Timed condition leaves bind independently reviewed explicit or inherited turn durations using lowerReviewedDuration/bindDurationTemplate and the existing ConditionInstance turn fields, tickConditionDurations and advanceDuration. No second effect store or timer. Elapsed conditions, uncertain timing, and missing native clock authority remain blocked. A translated timed condition regression verifies exact expiration and unrelated source survival. CI pending; this does not certify any new complete source.

## Reuse integration follow-up

Combined the semantic parser snapshot #328 and native reuse #334 with a single append-only test overlap; retain both histories. Positive descriptive spans are excluded from composition blockers without discarding the original source evidence. Explicit unknown text remains blocked. Native leaf availability backlog recognizes finite basic-save degree edges and independent target fanout, distinguishes reusable subsystems from unclassified operations, and leaves source/runtime authority unchanged. Compiler admits explicit owning-effect condition durations only with independent inherited timing, and literal persistent packets as native-profile operations (not free-standing mutations).

`reviewedPrimitiveSaveProfile.ts` projects bounded translated save graphs into the existing native spell outcome profile: multiple distinct base packets, native basic-save multipliers, condition timing and exact degree-gated persistent packets. Compare all fields against independent expected payload; no new resolver, save loops or persistence. The existing shared save batch, packet scaling, condition and persistent-damage settlement remain authoritative. This is a bounded component adapter, not a production spell-admission bypass. Full source acquisition, action-cost, targeting, rank, and interruption evidence are still required at the gateway. Tests cover shared dice across two targets, distinct degree settlement, exact-source timing, persistent damage, and changed profile/fingerprint rejection. Source-size limits preserved by splitting parser lowering and census functions.

## Cross-clause outcome context batch

Preserve separators in source composition; reject accidental links across them. The new outcome census groups exact adjacent save/outcome clauses, or a unique root spell's explicit structured save metadata with a single base outcome block. It keeps source spans, packet evidence, missing degrees and parser disagreement separate, never grants approval, and never fills missing non-basic or basic branches. Explicit owning-action damage multipliers compile only inside a typed prior-degree gate, and the native save profile binder consumes independently reviewed base packet lists without creating per-degree rolls. Partial blocks are counted separately from full blocks. All new outputs are review candidates, not complete spell automation.

## Scheduled composition reuse

The native retry clause admission now validates the shared normalized compiler schedule, preserving pinned row/raw span and application ownership instead of requiring a particular parser family name. Optional repeated save followed by success-or-better expiry uses the existing original-save and lifecycle transaction. A reviewed recurring-healing adapter projects one fixed or source-instance-listed amount into the existing native recurring healing family settlement, with exact instance fact binding. Dice-valued, optional, suppression-inference, or unrelated event bodies remain blocked. No duplicate clocks or schedulers.

The initial cross-clause census (103,583 rows, 12,222 base outcome blocks) demonstrated that rejecting all formatted separators and any unresolved sibling degree was too restrictive for review candidates. The follow-up retains separators but permits an exact structured save owner across formatting, separates embedded identities from root spells, and compiles only entirely translated degrees of partial blocks. Unresolved sibling degrees and absent degrees are explicit, never synthesized. No production admission changes.

## Rank context reuse

Rank packet increments, including separate immediate and persistent packets, are declarations only. The offline bridge corroborates each explicit interval and packet ID against exact source fingerprints and existing Foundry rank materialization, with separate fixed-duration evidence. No new rank scaler or runtime heightening arithmetic. Ambiguous equal packet increments, conflicting intervals, unsupported overlays and incomplete profiles remain review work. A new census counts source-corroborated rank components and materialized rows separately from runtime-enabled content.

## Recipient contextual binding

Bound reviewed living/undead/construct and willingness conditionals to the existing native predicate evaluator. Explicit authoritative recipient-relative boolean facts are required; absence, malformed fact values, mismatched subjects, guessed willingness and unsupported nested branches remain blocked. Validate both candidate bodies with the shared compiler before selection. The adapter returns a selected plan only; the root transaction still owns execution, payment and replay. Regression exercises translated conditional healing against true, false and missing context.

## Subordinate action reuse

Simple reviewed Stride/Step/Strike/Stand/Leap sequences compile as child declarations, not immediate free actions. The adapter compares exact reviewed child IDs, optionality, sequential MAP, and individual covered action-cost IDs and projects into the existing ReviewedActivityBinding. Native child authorization still checks the paid parent and live target/movement/weapon selection. No new activity executor. Complex MAP, special damage groups and additional targeting policy remain separate review lanes.

## Published grouped outcome execution sweep

Added an independent source witness for complete non-basic low-rank outcome components: the existing narrow source-outcome compiler corroborates the new grouped translation, and the existing rank materializer supplies packet identity. Bind only exact matching native profile data, then exercise all four defender degrees against native save resolution, shared packet rolling, settlement, timed/source-owned conditions and original recovery DC. Report unsupported/witness/binding/execution stages separately. No whole-spell approval, acquisition, or board route changes.

## S2 production direct-save cohort

Reviewed complete published Fireball and Lightning Bolt descriptions and structured damage, basic Reflex, two-action casting, area geometry and interval heightening. The primitive profile bridge checks the source-owned rank packet against independently stipulated formulas and the native canonical catalog at all 16 rank rows; gateway authorization restricted to exact base rank until higher-rank full journeys are separately verified. No promotion of Signal Skyrocket (vertical/enclosed-space restriction) or Deathly Scream (thrall-origin focus targeting) from their successful component tables. S2 extends the actual acquisition, area targeting, native debit, four degree, shared packet, unaffected outsider and replay sweep, retaining S1 as a separate gate.

S2 acquisition reconciliation: replace the two legacy hand-written acquisition branches with canonical source-pinned generated profiles, before the stale summary cache. `primitive-basic-save-approvals.json` pins whole source hashes and independently reviewed geometry and packet bindings. `primitive-reviewed-basic-save-profiles.ts` exports regenerated canonical records using the existing structured lowering, rank materializer and native profile binder; CI compares the entire committed record and checks actual acquisition/heightening. Stale source or conflicting packet increments fail closed. No automatically inferred review or separate runtime registry.

## Composition-first batching: exclusive outcome alternatives

A native leaf's occurrence limit applies to simultaneously possible
applications, not the total number of branches in its data definition.
The shared native binder now counts unconditional operations plus the maximum
overlap for each outcome producer. Distinct producers are conservatively
additive. Thus a source-reviewed non-basic save can select different ordinary
damage formulas on different degrees using the same damage handler; two
packets that can execute together still require the existing native shared
packet settlement. No spell-specific runtime implementation, bypass of source
review, or blanket claim of shared-roll support. Regression fixtures cover
all four degrees, RNG use, receipt replay and an overlapping-packet rejection.

Architecture rule: a new content source should ordinarily add only reviewed
primitive data, source identity, and parameter bindings. A runtime change
must address a missing reusable mechanical capability or composition
contract, not an individual spell, feat, creature, or action name.
