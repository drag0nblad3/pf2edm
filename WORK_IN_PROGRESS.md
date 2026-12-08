# Development recovery index

## Top priority (2026-12-08)

User-directed after the second engine assessment (main `f547b87a`: still 3 engine / 171 partial / 3,431 unverified; 7 feats admitted for statistic rules; legacy board executors grew to 3,346 lines). [AGENTS.md top priority](AGENTS.md#top-priority-user-directed-2026-12-08-supported-rules-on-by-default-coverage-measured-by-the-campaign) now leads: supported rule elements on by default, and a campaign census (party feats/spells/items plus session 1–6 enemies) as the coverage metric. Census status now follows default-on: registry-admitted whole sources and natively capable placed enemy Strikes count as automated ([#408](https://github.com/drag0nblad3/pf2edm/pull/408): 0 → 172 of 1,095 at `75f1021e`; spells greenlit by execution; Strikes greenlit by native execution; admitted feats also need full description coverage; level ≤ 6 catalog audit in docs/FEAT_AUDIT_LEVEL_6.md (19 of 3,749 automated); CI posts the census delta on PRs and fails if anything is turned off). Integrability scan of the whole archive: [docs/INTEGRABILITY_SCAN.md](docs/INTEGRABILITY_SCAN.md) (361 not-integrable, 738 needs-ruling, 913 likely, 8,294 suspect of 60,905 descriptions); campaign hits are triaged first. Plan: [docs/COVERAGE_PLAN.md](docs/COVERAGE_PLAN.md), Phase 0 first (native capability registry, feat execution probes, assisted tier). Older next levers by census entries: spells (108 unverified), enemy review domains (86 each), action-activation consumer for owned feats, class-feature GrantItem packs, the 20 unsupported-trait Strikes.

## Active priority — composable native rules (2026-12-06)

User-directed pivot: generalize once, declare many. [Canonical composition milestones](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md#current-architecture-priority--composable-native-mechanics-2026-12-06) govern all workers. Preserve campaign-first delivery and pinned RAW evidence. #319–#322 merged in parallel; retain their bounded reference implementations, not new templates for spell-specific executors. #309 remains a separate board workstream.

**Engine review (2026-12-06):** user-requested review of main `b8f1519` found most gameplay bypasses the core contracts (legacy board Strike/enemy-turn path, content helpers hardcoded into statistics, unused `RuleRegistry` element pipeline, 210-field `Combatant`). [Adoption order](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md#engine-review-findings-and-adoption-order-2026-12-06) now leads; its step 1 (rule element handlers feeding statistics) is the next slice and has a starting prompt there. #323 continues as foundation work.

**Lead foundation:** [#323](https://github.com/drag0nblad3/pf2edm/pull/323), `rules/composable-effect-outcomes`, current head `6658bab467cfda5d691a135b96554fc019b4d439`, reconciled main `cfeff423`. Existing ActionResolver/EffectRegistry now support finite producer outcomes, complete branch preflight, receipt-backed continuation, and fail-closed legacy gates. Shared source-owned target outcome history, deterministic post-resolution lifecycle dispatch, receipt-derived target history and a generic native checkpoint component census are implemented. The existing native compiled-effect spell route now executes registered recipient eligibility and compiled-effect application primitives, preserving exact debit/application receipts. The Foundry effect compiler and unified review artifact share its declarative graph builder; complete effect drafts are review-only candidates, not activated spells. No new complete-root promotion.

- Prior `bcec7b33699b3769a6165d5b0dc40dfa14fcede1`: **26/26 successful workflows**, including real checkpoint validation, composition/lifecycle and target history fixtures, typecheck and size gates. Earlier source-size regression fixed by extracting resolver contracts without budget increase; earlier generic checkpoint type errors fixed. Latest compiler-inclusive candidate CI pending (28 queued/running/pending at last inspection). Require actual exact-head tests, then ready-for-review gate and merge.
- Next: implement target-local graph fan-out with stable per-recipient occurrence IDs, branch outcome isolation and resumable exact prefix; then migrate existing save/damage/healing consumers through registered native handlers. Bind actual active group lifecycle producers to ordinary native action/turn/elapsed boundaries; distinguish post-resolution observation from interrupting/intra-action windows. Remove specialized wrappers only after native parity. Bind production target history/component writers and pending working-state authority; generic checkpoint currently rejects pending active components rather than guessing.
- Compiler follow-through: use actual source/occurrence/dependency review to compose supported primitives, expand beyond recipient modifier subgraphs, and independently prove disparate content. Existing Bless/Bane remain contrasting acceptance fixtures, not one-off engine projects. New mechanical inventory IDs remain implemented until native caller/exclusivity/verification evidence is recorded.

## Director integration checkpoint — 2026-12-05

All seven initial workers merged at `bfe2aee4834b0d4f2646f2fca2dece474b64a9c7`: A #287; B #288 and G #282 through #291; C #284 through #293; D #280 through #294; E #281; F #285 including #295. Preserve the launch baseline below for historical comparison.

- Final combined PR candidate `d0776bb2ed81ae53916d7c99ce7323df966bce1e`: 25 successful workflows, no failures or pending reported, including [build](https://github.com/drag0nblad3/pf2edm/actions/runs/47598597420), [compiler/runtime](https://github.com/drag0nblad3/pf2edm/actions/runs/47598597523), [independent evidence](https://github.com/drag0nblad3/pf2edm/actions/runs/47598597649), [merged foundations](https://github.com/drag0nblad3/pf2edm/actions/runs/47598597381), encounter ownership, size and session audit. Post-merge push snapshot: 18 successful, 6 running, no failures. Query push and PR events separately.
- Earlier E stale damage.weapon implementation path and F enemy checkpoint diagnostic regression repaired without weakening authority; #295 merged by ancestry.
- Last inspected playable report (input `84b87fa1`): 3,611 entries, 3 engine, 169 partial, 3 manual, 3 explicitly unimplemented, 3,433 unverified. Not a post-F census. No inferred stage changes.

### Activation wave — current checkpoint

- **#290 resolved:** [PR #296](https://github.com/drag0nblad3/pf2edm/pull/296) merged at `b2e90a644bf1650e3bef58ed7d8c06cb314cee1b`. Full 25-workflow candidate gate and additional ready-for-review runs passed. [Independent evidence](https://github.com/drag0nblad3/pf2edm/actions/runs/47600686446) and [compiler/runtime](https://github.com/drag0nblad3/pf2edm/actions/runs/47600686501) ran actual tests, not focused-only draft gates. Ordinary worn skill ownership now validates committed/pending snapshots against live campaign sheets, and the foreign-projection test requires rejection.
- **Pinned census recomputed:** actual CI checkout `b15182be305db5f925726ebc6fe22e6b2df818d6` (tree `160d695dd373f7efdf92414905991315fe667f82`, identical to merged #296 tree); archive `7d3884d3ef447afbb4434ec4d0802cceaa615ac7`. [Full verification artifact](https://github.com/drag0nblad3/pf2edm/actions/runs/47600686446/artifacts/15967211701), [compiler crosscheck](https://github.com/drag0nblad3/pf2edm/actions/runs/47600686446/artifacts/15966637737). 29,977 imported roots, 123,624 documents, 36,033 rule occurrences, 19,044 low-priority occurrences (level <=5, creature <=7, spell rank <=3). Translation proposal statuses: 246 candidate, 33,877 blocked, 1,910 reference-review; not execution coverage. Reported occurrence stages (imported/compiled/runtime-bound/executable/mechanically verified): FlatModifier 8,046/346/303/303/0; AdjustDegreeOfSuccess 645/24/24/24/0. Low subsets respectively 3,797/121/81/81/0 and 284/24/24/24/0. All report root categories remain at zero complete-root promotions; scoped behavior evidence is separate. 43 structured effect members compiled and 67 complete structured spell drafts are not proof of complete prose or gameplay.
- **Prioritization by unique roots with a sole observed blocker** (low roots carrying blocker / low roots with only this observed blocker): unhandled-rule-key 5,730/1,922; source-lifecycle 2,478/815; dependency-lifecycle-not-certified 1,980/410; dependency-self-effect-action-composition-not-certified 233/131; unbound-modifier-context 211/95; runtime-contract-not-certified 152/80; worn-context-or-fields 76/60; dynamic-or-noninteger-modifier 309/56. Root groups overlap in the first column; neither column guarantees whole-root certification. No comparable previous unique-root baseline was recovered; retain this as the next delta baseline.

### Activation follow-through

- [#297](https://github.com/drag0nblad3/pf2edm/pull/297) merged at `e8daef3df0a34c2e8f69e1432d09da303dbb98b6`: Daze effective ranks 1–2, exact published source and all degree/debit/forgery fixtures; 36 reported successful draft/review runs.
- [#298](https://github.com/drag0nblad3/pf2edm/pull/298) merged at `6ad1bef9106093491372364ba8ac2f22e5020993`: Electric Arc effective ranks 1–2, one/two recipients, one debit and shared damage, recipient-specific saves and events, board routing and presentation, replay. All 42 reported draft/review workflows successful on head `a2394a3d6952d7e1d7f60fa2ac4ff9d4518d8895`. No whole-root promotion inferred.

### Clock and area follow-through

- [#299](https://github.com/drag0nblad3/pf2edm/pull/299) merged at `c21d94364a0e2ed1088c705c2bbf1db914356abf` (20 successful draft/review runs): persistent campaign game-time ledger, parallel downtime maximum, idempotent debrief settlement, trusted active-session time event.
- [#300](https://github.com/drag0nblad3/pf2edm/pull/300) merged at `d868c4b2afb6c77d3f9cf5057523e69fae00a9f9` (36 successful runs): reviewed Breathe Fire rank-one nonempty hostile cone, geometry-derived recipients and Reflex cover, shared damage, no targeting flat check, exact source and independent fixture.
- [#301](https://github.com/drag0nblad3/pf2edm/pull/301) merged at `d40b839be494719022062ad175f15108e52cef84` (20 successful runs on `41e800edb048c3593fd3dfe144697ab976b083dc`): six-second rounds replace the ten-minute floor; integer tick arithmetic, precise session ledger, medicine expiry, sequential travel and fatigue. Final partial round counted as one full round by explicit convention.

### Area and lifecycle follow-through

- [#302](https://github.com/drag0nblad3/pf2edm/pull/302) merged at `00359d28a45299d09d0ea211b9a96f147b67e3a9` (36 successful runs): friendly fire, empty area, source preflight, required recipient inventory, no enemy intel for allies, shared debit and committed presentation. Initial size regression fixed without relaxing the limit.
- [#303](https://github.com/drag0nblad3/pf2edm/pull/303) merged at `a664ba5652e79f08fe0f677b9f7d43db7f5e508c` (44 successful runs): trusted encounter-start clock, time-scoped checkpoint identity, native round elapsed events and geometry clock; no guessed standalone time.
- [#304](https://github.com/drag0nblad3/pf2edm/pull/304) merged at `0ce950e294a9f01cfe315d5d85cea0f27b2dbc0b` (36 successful draft/review runs): combined snapshot and authorized aura inventory, native Step debit/membership, stable trusted boundary receipts, exact roster guard and replay. This is an adapter, not live board activation or a claim of published aura support.

### Current follow-through

- [#305](https://github.com/drag0nblad3/pf2edm/pull/305) merged at `8e484c8010971e8c63e93cdc08d103836e76e46b` (36 successful exact-head runs): Caustic Blast burst ranks 1–3, shared damage, persistent acid and geometry.
- [#306](https://github.com/drag0nblad3/pf2edm/pull/306) merged at `3bd97f8581a0f6a832f6e9f221d803967674bd30` (38 successful runs): source/application ownership for persistent save damage, strongest same-type replacement.
- [#307](https://github.com/drag0nblad3/pf2edm/pull/307) merged at `9b7b24f4d23179a4278272d5428b162f8df2080a` (38 successful exact-head runs): reviewed aura expansion, maximum radius, later-round growth frequency, native paid Sustain/Dismiss and independent duration cap. No published aura activation.

### Acquisition, checkpoint and directional follow-through

- [#308](https://github.com/drag0nblad3/pf2edm/pull/308) merged at `59f78f807675cfc8b536ea4258c589448abd8422` (38 successful exact-head runs): fixed intrinsic aura activation from complete independently stamped acquisition census, stable source parent, exact child removal and idempotence.
- [#310](https://github.com/drag0nblad3/pf2edm/pull/310) merged at `8ba82b96ccf71ce856e521c2e9af75572e4b5d16` (45 successful runs): independent acquisition census reconstructs checkpoint parent authority on private stripped projection, original saved graph validated against it, save/load and tamper rejection. No published aura or pending working graph admitted.
- [#311](https://github.com/drag0nblad3/pf2edm/pull/311) merged at `0d04acbb2498f7cbc426e92f086f2e4f59e5b265` (36 successful runs): Timber line cantrip ranks 1–3, Breathe Fire prepared rank 2–3; corrected wall test by coordinates instead of initiative order, native legal cast, shared dice, Dazzled expiry, exact target inventory and replay.
- [#312](https://github.com/drag0nblad3/pf2edm/pull/312) merged at `543bd69e94e8f6912f58dd5a274fadae39970cf4` (40 successful exact-head workflows): validated aura attack and AC candidates in actual native ordinary Strike, exact receipt and post-defeat graph settlement. Uninterrupted only; no reaction/subordinate activation.

### Native aura consumer and lifecycle follow-through

- [#313](https://github.com/drag0nblad3/pf2edm/pull/313) merged at `d9de57fec392646d7ee1e8766d2909de61c77020` (42 successful exact-head workflows): native direct-save pre-effect aura clock, shared pre-effect graph, post-batch reconciliation and actual Wizard Daze/Wolf fixture. Nested retaliation/Blood Magic remain gated.
- [#315](https://github.com/drag0nblad3/pf2edm/pull/315) merged at `98f3823cbfccb6e16f855d9a417fbea3b9554a62` (38 successful workflows): reviewed explicit whole-effect immunity, dynamic recipient membership and exact removal.
- [#316](https://github.com/drag0nblad3/pf2edm/pull/316) merged at `a0132b81cba04d440bba1b8842c145e66f096354` (36 successful workflows): anchor-only parent must have live origin/source and duration, malformed elapsed clocks rejected.

### Paid aura and exploration verification follow-through

- [#318](https://github.com/drag0nblad3/pf2edm/pull/318) merged at `f88491b53178152a47085576ac29267319856c59` (12 successful workflows): exploration presentation extracted without changing size limits.
- [#317](https://github.com/drag0nblad3/pf2edm/pull/317) merged at `54079d97ed08e12c9b59aea226b97b1620e1c53a` (24 successful workflows on final head `c025ea9e23e4b30beac4033924548238b7768f25`): fixed-duration no-counteract paid aura cast, action/slot debit, absolute clock, native growth, independent cast/growth checkpoint authority. Prior combined candidate passed 45 workflows but dedicated aura suite was not explicitly exercised by the merged-foundations gate. Added the existing suite to that gate; [final actual test run](https://github.com/drag0nblad3/pf2edm/actions/runs/47622826991) confirms paid-cast and intrinsic/immunity regression outputs. No published aura activation or complete-root promotion.

### Previous activation queue — reference slices under new composition priority

1. [#320](https://github.com/drag0nblad3/pf2edm/pull/320) draft at `9ce6648b90a81aa9b20d89c64eaaba6ff74a9018`: exact pinned Bless spell (`spells:XSujb7EsSwKl19Uu`), granted effect (`spell-effects:Gqy7K6FnbLtwGpud`) and opposing Bane (`spells:7ZinJNzxq0XF0oMx`) source hashes, Aura and FlatModifier occurrence hashes. Bless spell has no rule elements; actual granted effect owns self-signature-guarded Aura and +1 attack status modifier. Native reviewed composite membership covers caster and allies once, mental immunity, 15-ft base, 10-ft growth once per subsequent round, 105-ft cap, fixed minute. 17/18 workflows passed; actual aura suite succeeded, independent archive evidence pending. No published cast yet.
2. [#321](https://github.com/drag0nblad3/pf2edm/pull/321) draft at `1d2f523bb9f4c8d36a433aa6f191369e0e673714`: generic reviewed opposing spell counteract settlement uses native degree/rank, checks exact active cast-owned parent before dice, removes selected parent and exact children, preserves overlapping groups. 11/18 workflows passed, 2 running, 5 queued; [actual aura fixture](https://github.com/drag0nblad3/pf2edm/actions/runs/47623080552) passed. Caller still owes legal target, trusted source statistic and target DC/rank, paid cast and committed receipt.
3. [#322](https://github.com/drag0nblad3/pf2edm/pull/322) draft at `83a3cacf82ca569bcdb5b7ccd2a7744441bf14ce`: paid cast can bind separate granted-effect identity (exact ID/name-reviewed relationship and both fingerprints in request/activation receipt). Added grant tamper and Stupefied disruption regressions. 3/18 workflows passed, 3 running, 12 queued. No published activation.
4. After these gates, bind actual canonical rank-one Bless cast and native spellcasting statistic/target cast DC/rank to counteract choice and receipt, including checkpoint evidence. Bane is not a simple unconditional aura: pinned spell requires Will save, applies -1 attack status on failure while inside, allows later once-per-round expansion/retry of unaffected enemies; child effect `spell-effects:UTLp7omqsiC36bso` is a modifier-only unlimited child, not an Aura root. Implement reviewed save-gated membership and retry semantics through native checks; do not assume automatic counteraction or infer an Aura rule from the child. Board owner integration and reaction-aware movement remain separate.
5. #309 separate UI workstream owns overlapping board, movement and resolver paths; do not overwrite its work. Further reviewed area ranks/shapes need independent source tests.
6. Bind highest-value complete reviewed roots through shared contracts and native consumers: C legal acquisition/resources, D item/stat preparation, E check/damage scope, F aura/recurring event transactions. Require G's independent source tests; use unique-root census ordering, preserve separate complete-root/prose review.

## Foundry compatibility — director launch checkpoint (2026-12-05)

Common worker base: `06d928b38b54eacebeaa1df24b8ad230a5db4688` (main inspected twice; no previously outstanding open PRs). The execution plan, #272 core consolidation and #276 content fidelity are incorporated. Pinned Foundry archive: `7d3884d3ef447afbb4434ec4d0802cceaa615ac7`. [Execution plan](docs/FOUNDRY_COMPATIBILITY_EXECUTION_PLAN.md) governs this fleet; earlier role letters do not supersede it.

**Launch decision:** branches A–G exist at the common SHA. Contract development, pure handlers and independent tests may proceed. No runtime activation/merge without exact-head evidence and dependency gates below. This is an explicitly qualified launch, not a claim that every deep suite ran on this exact SHA.

- Exact common SHA: all 20 reported check runs succeeded, including [PWA build/typecheck/compendium and offline smoke](https://github.com/drag0nblad3/pf2edm/actions/runs/47578495320), campaign isolation and ported rules. No reported red checks.
- Last code/data baseline `a0dd2387fe3f6b464cff2e1dbd635c307ada2ff1`: all 24 returned push workflows succeeded, including [merged foundations](https://github.com/drag0nblad3/pf2edm/actions/runs/47578121928), [compiler/runtime regression](https://github.com/drag0nblad3/pf2edm/actions/runs/47578121821), [source fidelity](https://github.com/drag0nblad3/pf2edm/actions/runs/47578121794) and [independent integration](https://github.com/drag0nblad3/pf2edm/actions/runs/47578121889). Comparison to common SHA: only execution plan and generated player evidence/report documentation changed; no production/source/test files changed. These are predecessor results, not exact-head deep tests.
- Local checkout unavailable (network/DNS and Bun unavailable); use remote CI. Full pinned census, exact combined deep checks, source-size and current live-consumption evidence still required before activation. Never treat absent path-filtered checks as passing.
- Mechanical inventory at common SHA: 151 concepts (44 defined, 51 implemented, 56 integrated, 0 exclusive/verified). These are concept stages, not catalog stages.
- Existing [player automation report](docs/PLAYER_AUTOMATION_REPORT.md) was generated from `a0dd2387fe`: playable level <=5 feats/rank <=3 spells/familiar cohort 3,611; engine 3, legacy 0, partial 169, manual 3, unimplemented 3, unverified 3,433. Keep its scope unchanged; B/G independently recompute requested low-level root/occurrence and five-stage coverage (not yet available). No coverage promotion from this checkpoint.

| Owner | Branch (under foundry-compat/) | Initial slice / dependency |
| --- | --- | --- |
| A | a-context | Typed context, activation, selectors, phases; publish first |
| B | b-compiler | Census/schema and diagnostics; executable binding waits for handlers |
| C | c-acquisition | Exact grants/choices; align with A/B before activation |
| D | d-alterations | Typed derived/item properties; align with A/B before activation |
| E | e-combat | Native check/damage consumers, coordinate action-local reactions with F |
| F | f-lifecycle | Source-owned persisted effects, clocks and recurring resources |
| G | g-verification | Independent source/consumer evidence; no production handlers |
| Director | director | Global index, shared wiring and CI; review merge queue and exact combined evidence |

Branch existence is not evidence of a worker's progress. Each worker owns its PR and tests; link its actual PR when available. Merge order: A contract, B schema/inventory and G harness; C/D before dependent E/F activation; independent disjoint slices may land earlier after review. B binding requires landed consumer and G evidence. Re-query main and open PRs before every integration; no force pushes or blanket merges. Prioritize unique low-level blocker roots, not additive rule counts.

Live source of truth: [open PRs](https://github.com/drag0nblad3/pf2edm/pulls) and [Actions](https://github.com/drag0nblad3/pf2edm/actions). Existing campaign-first and other priorities remain in [ROADMAP.md](ROADMAP.md).

## Per-task recovery record (put in PR description)
- Workstream / owner and scope:
- Base SHA / branch / PR:
- Owned paths and known overlaps:
- Last completed slice (current head SHA is authoritative):
- Checks: command or workflow, exact SHA/event, observed result or pending/not run:
- Remaining behavior / blockers:
- Next concrete action:

## Resume
Read AGENTS.md, then current main and relevant PR metadata/changed paths. Identify the latest committed slice and its exact checks. If a crash happened after a write, inspect branch contents before retrying. Continue remaining work in the existing branch or a new narrowly scoped branch from current main. Do not infer uncommitted progress.
