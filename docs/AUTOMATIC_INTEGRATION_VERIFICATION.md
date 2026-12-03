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
