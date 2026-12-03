# Automatic integration verification (Agent D)

This is a read-only diagnostic layer on the native rules engine and compiler, not a competing implementation. The initial baseline is main f2c81a340b45d0044c8c64d4e15a37a5786e8054; the experimental Foundry branch was inspected but not merged. Existing audited mechanics remain authoritative.

## Run

```sh
node --test tests/integration-verification.test.mjs
node scripts/foundry-content-automation.mjs --out /tmp/automation.json
node scripts/integration-verification.mjs --automation-report /tmp/automation.json --out /tmp/integration-verification.json
bun tests/integration-verification-journey.test.ts
```

Outputs are create-only. The workflow runs the full archive and uploads the detailed report, including source-level rows, active rule occurrences, family and category counts, and exact diagnostic IDs. It also runs existing native behavior suites for stacking, predicates, degree shifts, action costs, reactions, lifecycle, spell profiles and checkpoints. No changes to game catalogs or runtime registration are made.

## Coverage contract

Counts are cumulative for each stage, by distinct archived root and by active rule occurrence:

- **Imported:** present in the hash-checked source archive, not necessarily imported into a playable UI catalog.
- **Compiled:** complete structured output with source identity, or explicit reviewed compilation evidence. A translation candidate or catalog record alone is insufficient. The effect compiler's complete literal/ranked drafts supply rule-member compilation evidence, not whole-effect activation. Spell rank drafts are reported separately.
- **Runtime bound:** exact production registration, context, source ownership and provenance evidence.
- **Executable:** a real applicable production transaction/path receipt, not a fixture-only handler.
- **Mechanically verified:** exact RAW source review and positive/negative behavioral tests with a passing run. Whole-entry stages are capped by all required embedded and exact grant dependencies and all active rules.

No-rule entries are not automatically verified. Explicitly disabled source rules are counted separately, and cannot execute. Do not compare archive root counts with live compendium counts: the archive includes legacy/remaster printings, and embedded records are not extra root entries. Low priority is levels 1–5 (including lower levels), spell ranks through 3, and unlevelled ancestry/heritage/class roots. Other unknown levels are not counted as low.

## Evidence adapter for agents A/B/C

Supply an external JSON artifact via `--evidence`, tied to the exact clean checkout commit and archive revision. Example (illustrative IDs/references, not real evidence):

```json
{
  "schemaVersion": 1,
  "revision": "<pinned upstream SHA>",
  "commit": "<tested PF2EDM checkout SHA>",
  "entries": [{
    "id": "<exact archive document ID>",
    "compiled": ["<complete definition path and hash>"],
    "runtimeBound": ["<native provider/owner binding reference>"],
    "executable": ["<production receipt or integration test evidence>"],
    "mechanicallyVerified": ["<successful CI run and source-specific assertion>"],
    "rawReview": "<pinned source review>",
    "positiveTest": "<test path and case>",
    "negativeTest": "<test path and case>",
    "dependencies": ["<exact archive ID>"]
  }],
  "rules": [{
    "id": "<document ID>/rule:0",
    "compiled": ["<compiler output reference>"]
  }],
  "handlers": [{
    "id": "<unique handler identity>",
    "sourceId": "<exact archive document ID>",
    "owner": "<same actor/source ownership domain>",
    "mechanic": "<same semantic contribution key>",
    "scope": "<same execution scope>",
    "implementation": "<legacy or automatic provider identity>",
    "active": true
  }]
}
```

A: emit runtime-bound evidence and canonical owner/mechanic/scope keys including legacy handlers; preserve base-stat provenance. B: emit complete occurrence evidence and exact required dependency edges; all source rules and progression grants must be accounted for. C: emit native action/effect receipt evidence and applicable positive/negative behavior cases, including resource, target, and duration boundaries. D: join these artifacts and compare against existing audited coverage. Evidence strings are references supplied by the producer, not cryptographically validated CI attestations; do not submit invented evidence or credit synthetic tests as RAW coverage. Existing audits remain separate until an exact source mapping is supplied. The tool rejects stale commit/revision, duplicate IDs and skipped stage prerequisites. The initial report deliberately leaves later whole-entry stages uncredited until these adapters exist.

## Gap analysis

Reuse the existing archive loader, automation planner, spell compiler and effect compiler. Each root follows embedded children and exact mandatory grant/progression edges with cycle detection. Ambiguous name references are not accepted. Rule and grant occurrence lists are independently reconciled with the archive. Spell-effect prose links are not automatically mandatory; reviewed dependencies can be declared in evidence. Group missing capabilities by the number of distinct affected root IDs, not raw occurrence counts. Rank first by low-level roots with only one observed technical gap, then by low-level affected roots and all affected roots. Evidence-only gaps are kept separate. A sole observed gap is an opportunity, not a prediction of completely automated content; prose, context, conditional choices, and existing legacy routes can alter the actual work. Current compiler gaps can exist even where an independently audited native implementation works.

## Remaining gates

- Add real evidence exporters from A/B/C; automatically inspect live registration and audited handler identities rather than relying on supplied metadata.
- Resolve source-identity mapping from gameplay compendium and native audits into the archive, including duplicate edition aliases.
- Add explicit per-path (player/AI/simulator), per-variant/rank and dependency requirement evidence; current whole-entry claims require reviewer references.
- Extend references beyond exact grants and progression; conditional alternatives, choice sets and descriptive references must not be guessed.
- Expand native journey coverage to actual spell/focus/slot expenditure, equipped-item lifecycle and character persistence through the application store and browser. Current journey exercises builder JSON and the production encounter checkpoint API, not browser UI.
- Review CI results and integrate only after failures are reproduced/fixed or documented; no production changes or merge authorized by this workstream.

## Batch 2 — native evidence collection and independent compiler reconciliation

Main 51a7f4d83b7bc403890d042db723ec850cd5d0f4 was merged into this isolated verification branch at b88d4605feb5ea43318775199e16363420c56038 without modifying production files relative to main. The branch does not merge Agents A/B/C's work or activate their mechanics.

Run:

```sh
node scripts/build-runtime-worn-item-rules.mjs --check
bun tests/integration-source-evidence.test.ts /tmp/source-evidence.json
node scripts/integration-verification.mjs --evidence /tmp/source-evidence.json --out /tmp/integration-verification.json
node --test tests/integration-compiler-crosscheck.test.mjs
node scripts/integration-compiler-crosscheck.mjs /tmp/unified.json /tmp/compiler-crosscheck.json
```

The source evidence collector exercises every exact catalogued worn statistic occurrence, with the actual character builder, equipment activation, encounter initialization, native skill/perception check resolution and typed trace. It checks source ID/file/publication, literal value, all selectors, predicate eligibility, one contribution per selector, stronger same-type modifier, lost ownership, explicit removal, unknown base provenance and investment. It uses JSON-round-tripped sheets, not browser persistence. The existing published spell-outcome fixture is also executed before its four source IDs/ranks are recorded in scoped evidence. This tests the outcome resolver, not all spell cast paths or full RAW.

Evidence artifacts are checkout-specific. `rules` contains exact occurrence-stage references only; `scopedChecks` records independently tested mechanical slices (source ID, file, scope, fixture and optional rule IDs or ranks). It does not promote whole-entry stages. Rule execution evidence from a production statistic resolver does not imply a complete action receipt, AI/simulator parity or whole-source review. Mechanically verified remains uncredited absent explicit reviewed RAW and sufficient fixtures.

Verified CI run [47157132517](https://github.com/drag0nblad3/pf2edm/actions/runs/47157132517): 9 reporting regression tests, 177 worn item sources / 177 exact FlatModifier occurrences / 179 selector contexts, including 34 low-level sources; 4 low-rank published spell save-outcome definitions. Full archive census unchanged at 29,977 roots, 123,624 documents and 36,033 occurrences. FlatModifier now has 220 compiled (177 live-catalog rules plus 43 complete effect draft members) and 177 runtime-bound/executable exact occurrences. These are measured previously existing mechanics, not new gameplay implementations.

### Agent B reconciliation

The independent checker consumes the unified review report as an external artifact, without importing or running its compiler inside the native D checkout. It compares every archived document and rule occurrence, canonical raw hashes, ignored-rule disposition, exact nested reference paths and progression references, identity of resolved targets, linked ID sets, and review definitions. It rejects runtime readiness claims from review-only compiler output. Spell-effect links are advisory: target identity is checked, but completeness of descriptive spell-effect inference is not certified. The check does not independently verify the compiler's document fingerprint construction or translation semantics, only the raw occurrence hashes, source identity fields and matching report/definition fingerprint. The workflow runs B at pinned commit 9dcb4c3e38542ab973a08ea61cd94ccf00f9fa2c in a separate checkout; only the sanitized reconciliation output is uploaded. No source archive/report containing raw descriptions is uploaded by this job.

This supplements B's dependency analysis rather than replacing it. Exact references are checked with the existing reference resolver; choices and conditional aura/grant semantics still need native lifecycle evidence. Update the pinned B commit after verifying its report schema and archive revision. Agent A's ownership adapter and C's save-batch composition are inspected, not included in D's runtime coverage until integrated and tested on an actual combined checkout.

### Batch 2 follow-up — latest main content and ownership failure

Main 6797c7c711599e44b0755d97274a13d8efda255b was merged at 267c2472bd23600d2e1b4c4c2b107d69fd950d08. No production edits from D.

Successful [CI run 47158107412](https://github.com/drag0nblad3/pf2edm/actions/runs/47158107412), commit 5bea50efe6647904342600fcb9f38faf4cfafde4: 10 reporting tests, 5 compiler reconciliation tests and all native behavior jobs passed. Independent pinned B reconciliation checked 123,624 documents, 36,033 rule occurrences, 4,050 required reference paths, 5,106 reported dependencies and 385 review definitions with zero discrepancies. This does not certify translation semantics or descriptive references.

The evidence collector now independently checks all 83 monster save rules against archived embedded identity, exact rule, published metadata, actual native bestiary and encounter instantiation, and 771 rolled-save contexts (three selectors, positive terms and each OR alternative, missing terms, irrelevant and absent traits). It rejects missing/duplicate source IDs and mismatched names and verifies static saves do not acquire effect-specific modifiers. Embedded scope is attributed to the owning creature root, including 20 at level 5 and below. Seven published spell save-outcome definitions and 177 equipment modifier sources also pass. FlatModifier stage counts are now 8,046 imported, 303 compiled, 260 runtime-bound/executable within tested scopes, zero fully RAW-certified by this evidence ledger.

**Known failure: [issue #120](https://github.com/drag0nblad3/pf2edm/issues/120).** All 83 copied monster ability source IDs are accepted when placed on an unrelated Wolf combatant with matching trait context. This is a synthetic state-integrity repro, not a normal UI repro. The fresh-instantiation execution evidence is preserved, but the shared ownership gap is added to every affected root and blocks complete-entry promotion beyond compilation. Do not infer full ownership, saved-state integrity or whole-monster coverage from the scoped pass. Agent A/native provider owner should bind acquisition to the independently established root identity and reject stale/foreign source identities; D will re-run the reproduction. Existing source evidence artifact now includes exact affected rule IDs and scope. No production fix is made in this branch.

## Batch 3 — conditional equipment, inherited checks and published cast route

Main remained at 6797c7c711599e44b0755d97274a13d8efda255b during this batch. Agent D branch remains separate; no engine, runtime catalogs, or main changes.

The conditional equipment collector validates the generated worn-save catalog (`node scripts/build-runtime-worn-save-rules.mjs --check`), compares every literal modifier and selector against the original archive, and checks the specifically reviewed fear variant against the source prose. It initializes actual equipment-bearing character sheets and independently predicts typed totals from all truth assignments over each small trait domain, all three saves, and explicit resilient rune tiers 0–3. It checks the static DC path, actual roll modifier trace, same-type competition, penalties, duplicate IDs, unowned/unequipped/uninvested items, and missing baseline provenance. These are 636 native save contexts across all 18 catalog sources, not 636 newly automated items.

Inherited feat fixtures compare the archived rule list with both reviewed catalogs, then exercise the actual imported-feat projection, rolled saves and degree adapters. They test 444 save contexts, all four degrees, and 288 action-degree contexts; the contextual check resolver additionally exercises Aid, Escape, Climb and Tumble Through across relevant and irrelevant selectors/actions. They check absent, wrong-book, and nonpassive acquisition records. Character sheets here contain explicitly injected fixture feat records; these are not legal-build, ancestry/class-grant, prerequisites or full gameplay action transaction verification. The existing name-only legacy fallback also accepts the relevant effects for 32 rule occurrences with no source book. That is an observed compatibility behavior, not a claim of exact identity or a newly discovered illegal UI acquisition. Future exact acquisition proof must distinguish reviewed source identity from this fallback.

[CI run 47159892625](https://github.com/drag0nblad3/pf2edm/actions/runs/47159892625) passed all jobs for the equipment/feat additions: 296 FlatModifier plus 14 AdjustDegreeOfSuccess occurrences with scoped native execution evidence (310 total). 339 FlatModifier occurrences have compilation evidence. Whole-root mechanical verification remains uncredited by this ledger.

### Newly reproduced integrity/route gaps

- [Issue #121](https://github.com/drag0nblad3/pf2edm/issues/121): all 18 worn-save source IDs can contribute when a synthetic unowned ID is copied into persisted combatant projection state. Fresh initialization and equipment removal tests pass. This is a state-integrity boundary, not normal UI exploitation. Ownership diagnostics remain separate from scoped execution evidence; the native owner/A should address it together with #120.
- [Issue #122](https://github.com/drag0nblad3/pf2edm/issues/122): the actual published Agonizing Despair definition, despite a reviewed outcome table and manualOnly=false, retains ruleStatus=resolved and is rejected by the existing guarded direct-save resolver. See [reproduction run 47160372673](https://github.com/drag0nblad3/pf2edm/actions/runs/47160372673). This is not evidence of failure in the board's legacy route. D does not replace the published status or force activation. The expanded rank 1–3 fixture probes all reviewed non-area, non-focus save spells. If the known resolved-marker rejection occurs, the fixture checks rejection is atomic and no random draw is consumed, and records blocked ranks rather than granting execution evidence. Any other unexpected rejection fails the suite. If a production route becomes available, the fixture exercises all degrees, HP/condition changes, debit, JSON checkpoint decode, replay and exhaustion before granting scoped evidence. The controlled spontaneous spell profile on a builder-produced sheet is a resource fixture, not proof of legal class spell selection.

The report now has per-family low-level stage counters, source/owning-root IDs, low unique owning roots, and `blockedScopes` records carrying exact source IDs, files, scope, fixture, reason and affected ranks. Successful and rejected rank scopes cannot overlap. A blocked scope caps full-entry promotion and contributes a technical route gap, without erasing independent outcome-resolution evidence. Low means levels at most 5, spells rank at most 3, and all ancestry/heritage/class roots; embedded mechanics inherit owning-root priority. This is intentionally distinct from the compiler's broader creature threshold. No whole-root coverage inflation.

## Batch 4 — updated coordinator instructions and independently verified upstream identity conversion

Read the foundation coordination contract and refreshed agent snapshots: A 89cde2969a27e385a151a983ce22acaebb8df85f, B 7b55ee54f7afec600ad9245fb17fe040205d7728, C 0aeab2c9f6d9726350d67efbec6890a862db5dc0. Main stayed 6797c7c711599e44b0755d97274a13d8efda255b. The coordinator owns the combined integration checkout and live adoption decisions. A's reviewed acquisition/shadow roll adapter is non-activating; the actual #120 production ownership fix was not present in the inspected main/A files. No engine modifications by D.

The independent compiler reconciliation job now pins B 7b55ee54f7afec600ad9245fb17fe040205d7728. It rehashes each complete archived document from manifest-verified bytes, independently reconstructs additional literal Compendium reference paths, checks reference stamps, original resolver disposition, exact case-sensitive target and complete-pack eligibility, rejects any unsupplied manual approval, checks pack-wide duplicate names and compares the actual upstream string replacement result. Upstream contract inspected directly at foundryvtt/pf2e@7d3884d3ef447afbb4434ec4d0802cceaa615ac7 build/lib/compendium-pack.ts. The checker does not run upstream Foundry or B's reference adjudicator. This is identity evidence only, not automatic acquisition/activation or full build equivalence.

[CI run 47162079027](https://github.com/drag0nblad3/pf2edm/actions/runs/47162079027) passed: 123,624 documents, 36,033 occurrences, 4,260 required rule/progression paths, 5,316 dependencies, 385 review definitions. 3,979 upstream-compiled-name edges (2,419 unique owning roots), 1,056 unique-name candidates (469 roots), 281 unresolved (240 roots); zero discrepancies within declared scope. Categories can overlap. No manual approvals supplied.

The pinned upstream converter additionally visits feat suppression, feat/action selfEffect, kit/embedded/nested progression and deity spell lists. Independent census [run 47162297354](https://github.com/drag0nblad3/pf2edm/actions/runs/47162297354) records 2,414 unrepresented paths outside the compiler's declared scope, all legacy name-review candidates: deity spell 1,490 (477 roots), self-effect 622 (616 roots, 189 low), additional progression 276 (16 roots), suppressed feature 18 (7 low roots), nested progression 8 (1 root). See [issue #124](https://github.com/drag0nblad3/pf2edm/issues/124) for B/C/A coordination. These paths remain diagnostic, not inferred mandatory grants; the independent report includes the exact IDs and paths. The additional census uses only recognized upstream fields and literal Compendium strings, not descriptions or arbitrary external UUIDs. It does not claim completeness for all source relationships.

[CI run 47162440454](https://github.com/drag0nblad3/pf2edm/actions/runs/47162440454) passed all three jobs after adding native checkpoint decoding to the ownership negative probes. All 83 foreign monster ability IDs and all 18 unowned worn-save IDs survive actual JSON checkpoint decoding and contribute to rolled checks when copied into a synthetic state. Genuine untampered checkpoint load is checked first. These are synthetic corruption tests, not normal UI reproductions. Separate diagnostic observations retain both the raw projection and checkpoint boundaries; future correct decoder rejection is allowed but does not alone certify acquisition. Existing issues #120 and #121 remain open; #122 still blocks six published rank routes. No new whole-entry or automatic runtime coverage is granted.

## Batch 5 — independent repair verification

Rechecked main at 6797c7c711599e44b0755d97274a13d8efda255b, coordinator checkpoint 3, and issue/PR comments. Main still contains the earlier reported ownership and atomic casting boundaries. Agent A and B candidate repairs are tested in disposable checkouts rather than incorporated into D's production tree. D's open PR #125 remains diagnostics, tests and documentation only.

- **#120 / PR #123:** candidate f5a6d2e9a7f6627deeb7e9c23886ae6953303262 was merged into a disposable CI checkout. The independent `tests/integration-monster-ownership-review.test.mjs` checks actual source records, authoritative encounter placements and exact rule traces for all 83 reviewed monster save sources. [CI job 144478160762](https://github.com/drag0nblad3/pf2edm/actions/runs/47169366864/job/144478160762) passed 166 positive native/reloaded checks and 747 negative checks, including a copied source, legacy no-root reload, forged owner/placement stamp, stale revision, duplicate source, source removal and changed encounter placement. The old checkpoint decoder is not used to approve the new stamp. This clears the tested #120 ownership boundary on the pinned candidate only; no full mechanical/RAW certification. Issue updated for coordinator review.
- **#124:** B's compiler 669413b39953ce11dd86ef80e23eb77bf4903b4a independently reconciled in [CI job 144478160543](https://github.com/drag0nblad3/pf2edm/actions/runs/47169366864/job/144478160543). All 2,414 newly declared non-rule paths are represented and checked against independently inventoried paths, kinds, raw references, identity stamps and targets. 7,730 dependencies; 6,393 upstream-compiled-name identities across 3,482 roots; 1,056 name candidates; 281 unresolved; zero discrepancies. New negative fixture rejects missing paths even with adjusted summary and wrong semantic relationship kinds. This supersedes the prior missing-path census for the pinned compiler only, not runtime activation. Issue updated.
- **#121:** in-progress candidate 28292d592d626073db5f55d5afc760bff19a7f38 (fix/worn-save-source-ownership) independently checked in [CI job 144479454859](https://github.com/drag0nblad3/pf2edm/actions/runs/47169730262/job/144479454859). All 18 sources across resilient tiers 0–3: 144 positive and 1,152 negative checks. Actual sheet-derived acquisition and native checkpoint validation, legacy no-proof fallback, unowned/copied projection, copied and rewritten proof, mismatched tier/revision, duplicate proof IDs, changed equipment and duplicate sheet IDs. Tests are scoped to worn **save** acquisition; they do not establish physical equipment copy/charge identity or worn skill integrity. Candidate is not a merged fix; repeat against final PR pin. Issue updated.
- Corrected all D fixture typing errors with explicit complete encounter metadata, optional ability inventory handling, ImportedFeat rule status, precise saving throw base keys and typed spell outcomes. Added full application `bun run lint` (tsc --noEmit) to D workflow. [CI run 47169527449](https://github.com/drag0nblad3/pf2edm/actions/runs/47169527449) passed all five jobs, including typecheck. A later candidate-only worn job was added; no full application build or deployment requested.
- #122 remains open; no atomic published casting route fix was incorporated in these snapshots. The main evidence ledger still reports the previously observed scope gaps, because candidate passes are not main runtime evidence. No stage promotions made. Recompute main evidence once coordinator merges the repairs; use authoritative source placement/sheet input to checkpoint decoding. Keep low-level root verification and class grant projection, rather than full-build or legal acquisition claims, as next priority.

## Batch 6 — final ownership pin, published casting and native class progression

Rechecked main 6797c7c711599e44b0755d97274a13d8efda255b, A 8d82314a2e23a0a632fbb4b0bb1932e68a7b9b83, B dc43490a1449106b0802e55100b125c61744992b, C 75d801492776d5ca91f9408f19f9955c2f9931fa and coordination issue comments. D remains non-activating; coordinator owns combined checkout/merge.

- [CI 47179854030](https://github.com/drag0nblad3/pf2edm/actions/runs/47179854030) passed all seven jobs after repinning B and A's final stacked worn-save ownership fix PR #126 at 4d7031e57cf366072fb4a20b9adeb6f9527e3c1a. B still reconciles 7,730 dependencies with zero discrepancies and no unrepresented previously inventoried non-rule paths. Final worn candidate again passed 144 positive and 1,152 negative checks. Monster ownership candidate passed. #121 updated.
- The new separate candidate casting job merges C 75d801492776d5ca91f9408f19f9955c2f9931fa only in a disposable checkout and runs the existing D exact-source evidence collector. It completes Agonizing Despair rank 3 across all four degrees, comparing HP and conditions against reviewed source tables, single slot/action debit, no MAP, initial snapshot immutability, receipt, reload/replay and exhausted-slot rejection. Five rank routes remain blocked (Enfeeble 1–3, Stupefy 2–3), and are checked for atomic rejection/no RNG. #122 updated. The candidate artifact is labeled separately; no promotion of main ledger, no board dispatch claim. A and C candidate merges are separate, not a combined production test.
- New `tests/integration-class-grants.test.ts` verifies every node and every edge in the existing reviewed class grant catalog against exact archive provenance and literal progression/GrantItem references. An independent finite path enumeration checks actual native grant projection, owner-scoped action IDs, deduplication against native feat/flag sources, complete JSON checkpoint reload, isolated owner identity and missing class/side/level rejection. [Behavior job 144516316900](https://github.com/drag0nblad3/pf2edm/actions/runs/47180005026/job/144516316900) passed: eight reviewed nodes, six archived edges, all 18 builder classes at levels 1–5 (90 contexts), 285 positive and 270 negative checks. Only Fighter, Champion and Monk have reviewed roots in this **specific** graph; 15 other builder classes are outside this graph, not necessarily without native features. No legal-build or full class progression/RAW certification. The test checks legacy resolver's exact or name-review target identity; B's separately audited upstream reference conversion does not itself establish execution.
- Main has not changed; if ownership repairs are merged, existing evidence collector and checkpoint journey must supply the newly authoritative sheet/placement maps. Continue to report candidate passes separately until main evidence is recomputed.

## Batch 7 — source-backed class statistics and broad checkpoint authority reconciliation

Main remained 6797c7c711599e44b0755d97274a13d8efda255b. Rechecked coordinator checkpoint 4 and current branch pins: A 9982f0c9e89854b4d27ad49cc9b858a5f6f82f1c, B 5b62cd44bed233f61e82807ba6dd1720ed608a6f, C 75d801492776d5ca91f9408f19f9955c2f9931fa. Coordinator combined run 47180525157 passed the original combined tests, exact-source shadow trial, lint and application build before a merge conflict in encounterCheckpoint.ts when adding stacked ownership repairs. The coordinator owns that reconciliation; D did not edit production or other branches.

New `tests/integration-class-statistics.test.ts` uses the hash-validated archive and exact remaster class/ancestry identities; nine explicitly reviewed class-feature IDs with archived prose clauses and 16 literal class progression edges establish minimum save/Perception ranks at levels 1–5. The 90 controlled Human drafts remove optional feats/free-archetype choices and do not attach companions. It checks 90 HP calculations, 345 save/Perception rank comparisons (15 Cleric doctrine-dependent saves excluded) and 450 actual encounter projection assertions. The diagnostic report records exact source IDs, level, expected and actual rank offsets. A higher-than-minimum rank is review-needed, not proof of excess; source minimum does not claim all conditional bonuses reviewed. No complete legal-build or RAW certification.

[Behavior job 144530726087](https://github.com/drag0nblad3/pf2edm/actions/runs/47183993012/job/144530726087) found 24 under-rank cases across 10 classes and two higher-than-minimum cases (Witch/Sorcerer Reflex at level 5). All HP and encounter projection checks passed. Details in [issue #127](https://github.com/drag0nblad3/pf2edm/issues/127); Summoner Shared Vigilance acquisition conditions require review in a legal eidolon build. The class-statistics artifact is diagnostic (not green coverage from discrepancies); no production stat changes. Corrected explicit archive fixture types; [CI 47184117781](https://github.com/drag0nblad3/pf2edm/actions/runs/47184117781) passed seven jobs including full typecheck.

Test-only `integration-checkpoint-authority.ts` adapts original party, encounter placement and flags to the currently available native expectedMonsterSaveRoots/expectedWornSaveAcquisitions helpers. It never derives authority from saved assertions and never changes production decoding. The legacy decoder still receives the same fixture data; when ownership repairs are present, it receives authoritative maps. Journey, class grant and full native evidence collectors use the adapter. [Stacked repair job 144532198374](https://github.com/drag0nblad3/pf2edm/actions/runs/47184393729/job/144532198374) independently passed broad native evidence, including all 83 monster sources and all 18 worn sources/636 trait-save-rune contexts; zero copied-source or checkpoint ownership observations on the stacked candidate. Separate labeled candidate artifact only. Main's current observation ledger remains unchanged until actual merge. Issues #120/#121 and PR #125 updated.

The report now caps a contradictory whole-rule mechanical certification at executable when the same rule has a scoped negative runtime observation. Scoped positive execution stays credited; complete entry readiness remains capped. Multiple observations for the same occurrence do not double-decrement family totals. Synthetic regression added; final CI to be checked before reporting it as passed.

## Batch 8 — progression compiler reconciliation and weapon/resource audit

Synchronized D to main fb083c38223af607a46717390b59111ee881d9db (campaign changes, no overlap with D files). B's progression review pin 669c5768d73d29bf721ca8e37f18070b8ca999e3 independently passed [compiler job 144549554736](https://github.com/drag0nblad3/pf2edm/actions/runs/47189176388/job/144549554736): 987 root records, 29 classes, 1,023 progression dependencies, 182 low-level class edges and 50 low-level class targets without active rules, zero issues. The independent checker re-reads exact archived bases and progression entries, validates source rank encoding and normalized class base values, entry hashes, levels, identity, target inventory and unearned review readiness. Added negative fixtures for altered class base, level, target inventory, omissions and self-certification. Not runtime registration or full mechanics.

New `tests/integration-weapon-slot-progression.test.ts` runs archive-backed, controlled Human builder probes with exact base dagger, longsword and battle axe records, selected feats removed, across all 18 classes and levels 1–5. [Behavior job 144550279495](https://github.com/drag0nblad3/pf2edm/actions/runs/47189377625/job/144550279495) completed 345 weapon comparisons, 360 weapon projections, eight initial base slot comparisons, 40 slot projections; 15 Cleric martial probes excluded due to doctrine/deity choices. All weapon and slot projections and eight initial base counts passed. 76 unique diagnostic rows: 70 above untrained martial baselines (seven classes, two weapon groups, five levels), two above reviewed trained baseline (Summoner and Kineticist dagger at 5), simultaneous Fighter sword and axe master at 5 despite one group selection, Wizard curriculum slot representation at level 1, and Cleric restricted divine font representation at levels 1/5. Forced weapon choices are diagnostic, not necessarily legal builds; class-dependent exceptions and separate resource handling require review. Full spell slot tables are not present in the pinned archive. Filed #128, not automatic production correction.

#127 is still open; B supplied structured progression evidence, not a native fix. A/C repair regressions remain passing in disposable checkouts. Full application typecheck at current campaign main is blocked **before tsc** by frozen Bun lockfile mismatch (job 144550279455). Not a passing typecheck; D will not alter shared dependency lockfile or weaken the frozen installation gate. Coordinator notified on PR #125. Latest progression negative fixture CI pending at documentation time. No production merge, activation or coverage promotion.

## Batches 9–10 — landed ownership and expanded independent handoff audit

Merged current main 3e317189beddc12387c38986f1e54116cb2c71c8 into D; two overlapping ownership test files were byte-identical and all remaining D paths disjoint. #130 landed ownership fixes. Ownership jobs now run directly on that baseline. [Run 47196319147](https://github.com/drag0nblad3/pf2edm/actions/runs/47196319147) passed six jobs including the full application typecheck (frozen lockfile fixed upstream) and native evidence; old C pin failed solely on checkpoint merge conflict. Main native evidence no longer reports either copied source or checkpoint ownership observation. This is scoped coverage, not complete RAW certification.

Refreshed C pin to aae3a39cb1711a3f24ed106ff515560d37628be5, which already incorporates current main and reconciles the checkpoint resource/ownership guards. [Independent candidate cast job 144584948987](https://github.com/drag0nblad3/pf2edm/actions/runs/47198973107/job/144584948987) passed 24 rank/degree transactions: Enfeeble 1–3, Stupefy 2–3, Agonizing Despair 3. No blocked rank routes, single action/slot debit and exact outcome/condition/replay assertions passed; ownership observations remain zero. #122 updated. Candidate scope only, not merged runtime availability.

Refreshed B pin 62c32b99abb3294c9edacc9a22efb58c0f1e8ff7. Independent crosscheck validates every declared document raw archive stamp, item review inventory including sibling/blocked occurrences, exact property/type/operand/order, bounded property/type/mode contract, exact Runic Weapon choice and row inventory, suppression roots (including empty terminal inventory), exact path/target identity and explicit blockers. It does not import B's review constructors or confer runtime authority. [Run 47199037678](https://github.com/drag0nblad3/pf2edm/actions/runs/47199037678) passed 12 checker tests and the full archive with zero issues; all seven jobs passed. 1,834 item-alteration roots, nine ordinary item candidates and one exact Runic root. 1,325 suppression inventories, zero supported nonempty suppression edges: all 18 actual references are class-feature-to-class-feature, outside the current trusted feat-only acquisition contract. Empty inventories do not count as supported suppression mechanics. Three new tamper tests cover item property/value/order and blocked sibling omission, suppression terminal omission/fabrication/self-certification, and raw stamp on a no-rule document. This audit checks fidelity and bounded shape, not independent contextual expression semantics or native application proof. #127/#128 remain production progression review tasks. PR #125 updated; no production changes or additional whole-entry readiness claims.
