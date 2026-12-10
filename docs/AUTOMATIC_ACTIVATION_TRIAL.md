# Automatic activation: paired trial and decision criteria

User-directed: demonstrate an advantage over existing implementation before expanding automatic translation. Baseline is main `9b1ba5b3de2f90b7da710cf31334fd42404bd214`; candidate is PR #610. The exact tested tree and pinned archive revision are written into both results.

## What we know before the experiment

Baseline explicit primitive catalog: 46 roots / 425 rank profiles. Candidate automatic shard: 14 roots / 109 rank profiles, none requiring an explicit per-root review record. Three roots (Heroism, Fleet Step, Tailwind; 28 rank profiles) already had ordinary timed-buff routes. Baseline published save catalog also contains Timber, Haunting Hymn and Caustic Blast. Their presence does not establish execution, and none of these is counted as newly playable from catalog membership alone.

This is a narrow first trial: 14 fixed published spell cases, base rank (effective rank 1 for cantrips), equivalent owned casting resources, deterministic rolls, independent expected damage, conditions, persistent damage type, displacement, modifiers, target exclusion and payment. No spell output is its own oracle. Each revision uses its actual production native binder/resolver and existing native direct-save fallback. Candidate-only generated data are not copied into the baseline. The same harness runs in both worktrees. Per-case failures remain visible; they do not stop subsequent cases.

The experiment is **native ordinary play**, not complete gameplay parity. Legacy board routes, other degrees, rank progression, actual campaign character builds, duration expiry and reactions are outside this small trial. A new native pass is not necessarily a previously unplayable spell; inspect baseline legacy availability before claiming net-new player functionality. Do not treat manual-only flags or a missing census probe as definitive unplayability.

## Decision rule

1. Require a positive paired native-execution delta and zero lost baseline passes; do not count rank expansions as separate unique content wins.
2. Check existing legacy availability on each apparent win, and confirm the exact-head runtime regression and census results. Record conversion-only wins separately.
3. Before broadening scope, freeze the source grammar and measure a genuinely held-out set of eligible roots using the same native outcomes, with no new content-specific text clauses. Count whole roots enabled unchanged. An identity-renaming test alone does not prove generalization.
4. For the next comparable family, record actual engineering time, source-specific declarations or clauses edited, shared runtime changes, and accepted net-new playable roots for both approaches. Report minutes per accepted new root, not code-generation throughput. No retrospective timing guesses.
5. If held-out reuse is low or implementation cost is not lower, stop expanding narrow prose grammars. Prefer existing explicit source declarations and invest in native reusable missing contracts. Keep proven compiler reuse where it reduces maintenance.

The PR's existing reviewed-action workflow runs this scoped experiment once per #610 revision and uploads the baseline, candidate and comparison JSON. This is observational, not a new required test gate. Remove the PR-specific trial invocation after the integration decision; keep the reusable command for future controlled experiments.

## Reproduce

Run `bun scripts/compare-automatic-spell-activation.ts run <revision> <output.json>` in each clean checkout, copying only the harness to the baseline. Then `bun scripts/compare-automatic-spell-activation.ts compare baseline.json candidate.json comparison.json`. Require the same pinned archive revision and case identities. Existing regression tests still run separately.
