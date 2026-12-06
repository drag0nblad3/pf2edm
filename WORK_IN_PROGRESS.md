# Development recovery index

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
