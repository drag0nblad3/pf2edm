# Primary offline Foundry compiler

The [tracker](ENGINE_CONSOLIDATION_TRACKER.md) records implementation status. The following build contract replaces review-only admission. `scripts/compile-entries.ts` emits Unified IR shards (3.1, in progress). `foundry-unified-compiler.mjs` still emits audit reports.

## Build stages

1. Verify manifest hashes and stable IDs in `data/pf2e-source`. Before translation apply `content-dni.json` and rare-default DNI. Whole exclusions emit `dni`, outside the eligible denominator, extraction and arena. Record excluded clauses individually as `dni` and compile every eligible clause. Preserve saved-sheet rechoice without substitution.
2. Deterministically parse Rule Elements, Effect items, spells, equipment, creatures and hazards into the [Unified IR](COMPOSITION_QUICK_REF.md). Resolve embedded ownership, grants and inline @Damage, @Check, @Template and @UUID links. Preserve malformed occurrences, missing references and unsupported expressions as blockers. Never execute upstream code.
3. Empty system.rules cannot certify non-mechanical content. Eligible mechanical prose without a translation is `uncompiled`. Preserve unresolved text in unresolvedClauses and mark incomplete translations `partial`. Run `node scripts/query-dni.mjs --id <id> --scan` before authoring each prose batch. Rank by sessions 1–6 census impact, then Core L0–4 equipment, L1–5 feats, R0–3 spells and L−1–5 bestiary.
4. Extract multi-step activities, reactions, afflictions, zones and other prose into static declarations offline. Any model-assisted authoring stays offline. Apply a single source-ID keyed correction file, `src/data/compendium/ir-overrides.json`, before validation. Reject conflicting or orphan corrections. Never bypass DNI.
5. Check schema, references and pinned action costs, traits, saves, dice, range and frequency. Require complete eligible clauses and deterministic headless execution before `automated`. Count verified prose actions and triggers separately. No manual per-entry stamp or review list.
6. Emit stable, sorted JSON shards by source kind. Rebuild transitively over old and new dependency edges including removals and translator changes. Compare incremental and clean builds. Commit validated runtime shards only after campaign parity. No live fetch, model, platform globals or runtime writes to content.

## Entry emission

```sh
bun scripts/compile-entries.ts                 # counts only
bun scripts/compile-entries.ts --out /tmp/ir   # one JSON shard per source kind
```

It decides DNI first, then compiles structured frequency, consumable uses, action cost and traits, and Trigger sentences that match `scripts/entry-triggers-grammar.mjs` in full. A triggered ability's effects compile only when `scripts/entry-effects-grammar.mjs` understands every sentence. `src/data/compendium/ir-overrides.json` lists exact flavor sentences by source ID; stale, orphan and DNI corrections fail the build. Modifiers, resistances and weaknesses of passive sources compile through `scripts/literal-passive-rules.mjs` when the shared registry reads them, the native roll projection supplies every predicate option and owner facts supply every formula input. A finite consumable's Activate line compiles through `scripts/entry-activation-grammar.mjs` into its action cost, traits and one use per copy. A creature activity whose whole text is one save against an area or target compiles through `scripts/extract-prose-ir.mjs` into one `save.activity` effect. Everything else stays in `unresolvedClauses`. An action without compiled effects is `manual`, so shared dispatch never offers or fires it. An owner that evaluates triggers supplies the options in `triggerOptions`. The CLI refuses to write under `src` or `data`.

Prose too varied for a grammar may have a program written by hand in `src/data/compendium/authored-programs.json`, keyed by source ID (on trial for Strike feats and for feats that are one ordinary skill action made another way). It holds the published text it was written from and ordered shared steps. `scripts/entry-authored-program.ts` takes cost, traits and name from the pinned record and fails the build when the text changed or a step is unknown. Add a step only when several feats need it, and prefer a grammar for wording that repeats.

## Headless verification

```sh
bun scripts/fuzz-compiled-content.ts            # whole archive, seed 1
bun scripts/fuzz-compiled-content.ts --seed 2
bun scripts/compile-entries.ts --runtime && bun scripts/fuzz-compiled-content.ts --certify   # rebuild what play reads
```

CI makes this run once per PR, inside `tests/fuzz-compiled-content.test.ts`, and once a night with the run number as its seed. An entry whose run was clean but never met a rare result, such as a critical success, is played again for four times as long before that counts as a gap.

It reports failures, gaps and verified entries separately. An entry is verified only when its text compiled in full and every published trigger ran in the live engine without a contradiction. A gap names what stopped a run. Expectations come from the compiled entry and the pinned source, never from engine output.

## Current diagnostic commands

```sh
node --test tests/foundry-unified-compiler.test.mjs
FOUNDRY_FULL_ARCHIVE=1 node --test tests/foundry-capability-inventory.test.mjs   # nightly in CI
node scripts/foundry-unified-compiler.mjs --out /tmp/foundry-unified.json
node scripts/foundry-unified-compiler.mjs --previous /tmp/foundry-unified.json --out /tmp/foundry-next.json --delta-out /tmp/foundry-delta.json
```

Keep diagnostic reports outside source control. Existing fingerprints support incremental diagnostics. Preserve audited bindings until verified migration.

[Historical compiler batches and detailed review formats](archive/FOUNDRY_UNIFIED_COMPILER.md).
