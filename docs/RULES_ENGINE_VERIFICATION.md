# Rules engine verification (Agent G)

Companion to RULES_ENGINE_PARALLEL_DEVELOPMENT.md. Initial baseline 933fd0ff366ad351922584e0f1e740bd68a4b56b. This is a verification workstream, not a statement of implemented coverage.

## Diagnostic contract

`src/lib/rules/diagnostics/coverage.ts` accepts evidence from registry, compendium and runtime adapters. This independent reporting interface is provisional; align it with Agent A's shared contracts rather than adding competing runtime contracts.

- Stable source identity is the pair of source kind and ID. Duplicate IDs within a kind are blocking findings.
- Trait recognition, implemented mechanical traits, and classification-only traits are counted independently. Unknown, partial and unsupported traits are reported rather than silently treated as harmless.
- Complete automation requires a reviewed list of required rule IDs, no unresolved issues and verification of all declared applicable execution paths. The list cannot be inferred from tags. Missing level is not assumed to be zero.
- Unsupported imported elements, manual adjudication, partial rule definitions, missing rules and unverified callers remain visible. Multiple active handlers for a rule in one execution scope are flagged; different subordinate-action scopes are not conflated.
- The reporter does not discover handlers from runtime code, normalize traits or prove that supplied evidence is true. Registry and runtime owners must provide evidence. In particular, a caller must not set reviewed=true based solely on matching text or tags.
- JSON output contains rows, summaries and issue counts. lowLevelGaps supports priority sorting; spell rank versus creature/feat level must be supplied with appropriate category-specific filters.

## Initial gap register

| Gap | Evidence / regression requirement | Owner | Status |
| --- | --- | --- | --- |
| Exact trait matching | Legacy computeMAP uses substring matching for agile; require canonical exact trait semantics and no accidental matches | B/C | Legacy risk identified; migration test needed |
| Multiple attack penalty | Legacy computeMAP supports ordinary and agile MAP, and a boolean Flurry target. Verify separate hunted-target context and level-dependent improved Flurry during migration | B/C | Basic helper fixtures written; live paths unverified |
| Check degree | Thresholds +/-10 and natural 1/20 one-step adjustment; verify identical outcome for skill, spell, enemy and weapon checks | C/H | Baseline helper fixtures written; cross-source execution pending |
| Incapacitation | Verify source rank/level threshold, both offensive check and defensive save direction, and exact boundary | B/C | Pending shared API |
| Trait context | Parent activity, subordinate action, weapon, spell and creature traits must not all propagate indiscriminately | A/B/E | Pending shared API |
| Double application | Legacy and inherited handler cannot both apply same mechanic for one action instance | A/H | Diagnostic fixture written; real runtime evidence pending |
| Unsupported elements | Imported rule element not executable must remain visible and block complete automation | F/G | Diagnostic fixture written; source adapter pending |
| Action costs/reactions | Validate subordinate costs, delayed MAP, Reactive Strike timing/disruption, duplicate trigger prevention | A/D/E | Pending shared API |
| Parity | Same deterministic input and random sequence through player, AI and simulator must give identical mechanics and trace | H/G | Pending shared resolver |
| Save compatibility | Load pre-overhaul save fixtures and compare conditions, resources, inventory and campaign references after migration | H/G | Need sanitized baseline saves and migration contract |

## Verification sequence

1. Run `bun tests/rules-coverage.test.ts` for focused coverage and existing numerical helper fixtures. The fixtures' registry and sources are synthetic evidence, not compendium statistics.
2. When A/B/C/D/E/F contracts land, adapt diagnostics to real normalized definitions and add cross-source fixture execution with deterministic randomness. Preserve baseline helper tests until the replacement is verified.
3. Require negative cases for missing/unsupported mechanics, explicit exceptions, invalid targets, unverified paths, and legacy/inherited duplication.
4. When H integrates live callers, compare results and state transitions across player, AI and simulator, including rejected actions, interruption and saves. Never mark an integration path verified based on a unit test of a helper alone.
5. Run targeted tests first; broader lint, compendium verification and build at synchronization milestones.

Initial fixtures are committed but have not been executed in a repository checkout. No generated data, runtime state, shared contract, package scripts or other agent-owned files are modified. Full inventory, actual coverage percentages, runtime parity and save compatibility are not yet established.


## Batch 2: actual snapshot inventory (2026-12-02)

The seven JSON snapshots on the Agent G baseline were retrieved through GitHub and parsed. Counts below were calculated from those actual records, not estimated from the manifest. This is a raw inventory, not a measurement of automated mechanics.

| Source | Records | Low priority subset | Trait array absent | Trait array empty |
| --- | ---: | ---: | ---: | ---: |
| Feat | 6,422 | 2,508 | 0 | 28 |
| Spell | 1,862 | 1,018 | 0 | 3 |
| Equipment | 4,274 | 1,448 | 0 | 378 |
| Creature | 1,205 | 539 | 0 | 1 |
| Creature Strike (nested) | 2,363 | 918 | 0 | 123 |
| Creature ability (nested) | 5,782 | 1,721 | 0 | 3,772 |
| Staff reference | 160 | 19 | 160 | 0 |
| Familiar ability | 85 | unknown | 85 | 0 |
| Commander tactic | 37 | unknown | 0 | 22 |
| Total including nested records | 22,190 | 8,171 | 245 | 4,327 |

There are 14,045 top-level records and 8,145 nested creature records. Staff reference entries may overlap equipment records. Low cutoffs: feat level <=5; spell rank <=3 (cantrip rank 0); equipment, staff reference and creature level <=4. Nested records inherit the parent creature's level for prioritization only, not its traits or mechanics. Familiar and tactic level is unknown. No malformed trait arrays or duplicate top-level source identifiers were detected by the retrieval-time inspection.

### P0 raw trait occurrences in the low-level subset

| Trait | Feats | Spells | Equipment | Creature Strikes | Creature abilities |
| --- | ---: | ---: | ---: | ---: | ---: |
| attack | 11 | 70 | 1 | 0 | 14 |
| manipulate | 60 | 867 | 0 | 0 | 46 |
| concentrate | 99 | 877 | 0 | 0 | 94 |
| move | 8 | 4 | 0 | 0 | 10 |
| agile | 0 | 0 | 57 | 434 | 0 |
| incapacitation | 3 | 22 | 2 | 0 | 13 |
| flourish | 49 | 0 | 0 | 0 | 0 |

These are exact raw-string matches, counted once per record, not canonicalized trait semantics. A Strike is an Attack action even if its weapon traits do not include an attack tag; zero in that cell is not evidence of a missing Strike rule. An empty trait list is not by itself a defect. Parameterized traits and aliases require Agent B's contextual mapping.

### Additional capability gaps

- F: familiar-ability and staff reference importer omits the trait array in 245 records; these sources cannot be certified on raw data alone. A staff reference may be supplemented by a matching equipment source, but that mapping needs explicit provenance.
- F: the tactic importer deliberately removes tactic and commander tags. Retain or explicitly reconstruct these tags in a future importer revision; the current inventory flags every tactic until the gap is resolved.
- B/H: nested Strikes and creature abilities require separate rule contexts; creature classification tags must not be blindly inherited by actions. Attack can be intrinsic to an action definition.
- A/B/F/H: provide normalized trait mapping, source-specific mechanical reviews, and applicable/verified runtime paths to coverageFromInventory. No evidence defaults to unverified or blocked, never complete.

### Reproduce locally

```sh
node --test tests/rules-compendium-inventory.test.mjs
bun tests/rules-coverage.test.ts
node scripts/audit-rules-coverage.mjs
node scripts/audit-rules-coverage.mjs --summary-json
node scripts/audit-rules-coverage.mjs --json > rules-inventory.json
```

The CLI checks count and SHA-256 integrity against the committed manifest, without network requests or compendium regeneration. The raw inventory module handles all seven datasets and separates absent, invalid, empty and populated trait lists. Nested IDs use parent ID, slug/name and occurrence index; these are snapshot-scoped, not permanent upstream IDs. The new inventory-to-coverage adapter accepts contextual canonicalization and explicit evidence keyed by source. Missing/malformed trait fields and known data-loss flags block completion.

Verification performed in this session: nine synthetic assertions executed against the exact JavaScript inventory function before committing; all passed. Actual snapshot counts and exact raw trait frequencies were calculated through the GitHub connector. The persisted Node and Bun test suites, CLI hash verification and TypeScript compilation were not run in a full checkout; direct GitHub clone is unavailable from the execution container. The new mapping adapter is provisional pending integration contracts. Live automation percentages, deterministic runtime parity and save compatibility remain unverified.


## Batch 3: cross-agent integration gate

As inspected on 2026-12-02, PRs #34 (A), #38 (B), #36 (C), #33 (D), #32 (E), #31 (F), and #37 (H) are open, not merged to main. Agent G intentionally does not merge another workstream or copy its implementation. The following gates use the current published interfaces and must be exercised on an integration branch after their dependencies land.

### Execution parity harness

`src/lib/rules/diagnostics/executionParity.mjs` supplies independent initial JSON snapshots and identical finite deterministic random tapes to each adapter. It compares the returned mechanical result (including trace, ordered events and receipt if exposed by the adapter), authoritative snapshot and consumed random samples after each step. Preview must consume no randomness and leave state unchanged. Each step can provide an independent exact expected observation; equivalent wrong outcomes across all three callers do not satisfy that oracle. Missing adapters and exhausted random tapes fail closed. Object-key order is ignored, but event/trace sequence is significant. No presentation data should enter the mechanical projection.

The adapters must expose actual player dispatch, AI dispatch and simulator dispatch before recording live parity evidence. The harness cannot establish that they are independent or real; using one synthetic factory for all three is deliberately marked only as a gateway contract test. Save compatibility requires a separate real migration test; comparing JSON snapshots is not a save migration.

### Combined module gate

Run after A/B/C/H modules are available together:
```sh
node --test tests/rules-execution-parity.test.mjs
bun tests/rules-cross-agent.integration.mjs
```

| Case | Boundary and expected result |
| --- | --- |
| B/C exact Agile | Case-normalized Agile applies; not-agile and creature-scoped Agile do not |
| B/C MAP | First attack zero; ordinary -5/-10, agile -4/-8; off-turn zero; masterful agile third -2 |
| B/C incapacitation | Spell rank 2 vs level 4 no shift; level 5 shifts one degree; rank 3 vs level 5 no shift; non-spell generating level 4 uses same boundary; resisting and incapacitating roles shift opposite directions |
| B/C missing inputs | Invalid effective cast rank unresolved; unrelated checks unaffected |
| C probability parity | Enumerate all 20 or 400 die outcomes and compare against exact preview distribution, including fortune/misfortune cancellation and cross-source typed modifier stacking |
| A/H/C gateway | Pure availability; rejected invalid target; successful one-cost one-roll transaction; replay without extra cost or RNG; state, receipt and trace equal across synthetic clients |

The gateway fixture executes the actual core resolver, numerical check helper, memory snapshot store and H runtime gateway with synthetic state mutation ports. It does not exercise the existing TacticalCombatBoard, enemy AI, or fight simulator; these remain pending H's live routing. B/C tests use actual canonical normalization and numeric resolution rather than duplicating formulas in Agent G.

### Remaining integration requirements

- A/B: bind trait coverage to scope-specific canonical recognition and explicit handler evidence. B's bindingAudit is authoritative for phase capability completeness; G aggregates it rather than implementing duplicate trait dispatch.
- H: supply independent actual player, AI and simulator adapters, with consistent mechanical projection, replay receipts and authoritative state. Add disruption, reaction pause/resume, CAS conflict, deterministic retries, and real save import/migration cases.
- D/E: connect condition lifecycle, restricted quickened actions, activity cost and delayed MAP, and ordered reaction decisions as shared cross-module cases.
- F: feed preserved source mechanics and diagnostics into source evidence before claiming complete automation.

Verification this batch: five synthetic parity harness assertions executed successfully in the JavaScript execution isolate before commit. The persisted Node test suite and combined Bun integration fixture were authored but not run. Git clone is blocked by DNS in the container; the required dependency branches are also not merged. No integration test results or live caller coverage have been certified.
