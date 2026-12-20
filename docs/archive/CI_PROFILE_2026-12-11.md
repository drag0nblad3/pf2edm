# CI profile — 2026-12-11
Baseline: PR #714 exact head `ae640b4f764491fb3efdf5410f98e51b6de93cfa`, original pull_request runs (36 workflows; 34 success, one failure, one cancellation). Sampled eight job logs. Durations below are first-to-last log timestamp spans, and step spans are approximations between consecutive log group starts. They are not billed runner minutes, queue latency, or a complete workflow critical-path measurement. Cancelled PWA is a lower bound. Connector job/run summaries omit timing fields; no queue/cache hit-rate estimates are invented.

| Job ID | Workload | Log span | Largest observed step block |
|---|---|---:|---|
| 150425690934 | PWA build (cancelled) | 389 s | relocated regression block 350 s (interrupted) |
| 150425790034 | Character system (failed) | 348 s | advancement playability 304 s |
| 150425795024 | Integration typecheck | 30 s | lint 16 s |
| 150425795517 | Integration coverage | 137 s | native evidence block 112 s |
| 150425795549 | Integration behavior | 274 s | journey/progression block 188 s |
| 150425691530 | Compiler baseline | 144 s | ownership/transactions/lint/build block 80 s |
| 150425693616 | Campaign isolation | 56 s | campaign:test 41 s |
| 150425692185 | Session enemy audit | 174 s | census delta block 63 s; census generation 61 s |

These eight job spans sum to 1,552 seconds (25.9 log-minutes), not total CI cost. Setup includes checkout fetches of roughly 5–30 s and frozen dependency installs of about 1 s in the two visible samples; prioritize runtime duplication over a new dependency cache. Existing evidence uploads in the two integration samples take about 2 s each.

## This slice
- PWA packaging, offline browser smoke and Pages deployment become explicit dispatch only; routine non-packaging checks move to the existing unconditional campaign gate, including the legacy standalone push branch.
- Retain focused worker draft routing and existing automatic non-release build checks. Keep manual PWA lint, build and installability verification.
- Reuse campaign:test's optional puzzle invocation rather than separately running it. Other relocated checks retained conservatively until trigger equivalence is established.
- Independent relocated regression steps report multiple failures in a single run.

## Next measured optimizations
1. Split/measure the 304 s advancement fixture by production-path stage; reuse identical built character state only where independence and ownership checks remain intact.
2. Compare the integration journey/progression and character fixtures by test command, trigger and source revision; reuse exact evidence rather than drop unique assertions.
3. Check why census base/head generation costs about two minutes; preserve baseline comparison and census no-loss gate. Consider exact-SHA artifact reuse.
4. Consolidate shared lint/install work across integration/compiler/campaign gates only after proving trigger coverage and migrating required checks. Record queue latency, job wall time and billed runner minutes via a timing-capable Actions interface, plus cache hits/misses and all workflow fan-out. Compare equivalent events and revisions before claiming savings.
5. The manual-only change cannot be accepted until branch protection/required check migration is verified (especially the prior PWA build check), and equivalent automatic gates pass at the exact candidate revision. Do not dispatch PWA to validate this PR unless explicitly requested.

Rollback: revert this PR's commits and restore prior required-check configuration if changed. No measured post-change timings yet.

## Follow-up cleanup
- Replace campaign-specific puzzle layout, answer, reward, bypass DC and passage-count snapshots with synthetic mechanic fixtures, preserving positive/negative and attempt persistence behavior.
- Drop iconic preset count and fixed sheet-choice snapshots; retain current roster identity, native construction parity, restricted approval and language rules. Keep the full level-eight advancement requirement and verify every current class instead of freezing the old count.
- Retire automatic roster component source-text audit; keep character sheet behavioral coverage. Allow optional alternate route absence; still validate references when authored. Remove duplicate campaign exploration invocation (already in campaign:test).
- The 304 s advancement block executed explicit settlement immediately before a commit that calls the same settlement. Now it uses the actual commit once, retaining diagnostic settlement only on failure, all per-class/level outcomes, save/reload, and stale replay checks. Expected reduction, not a measured result.
