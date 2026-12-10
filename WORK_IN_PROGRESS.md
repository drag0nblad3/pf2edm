# Development recovery index

A short coordination index, not a journal. Replace superseded status instead of appending; history lives in git and merged PRs.

## Current priorities
[AGENTS.md](AGENTS.md) is authoritative: Stage 1 (basic content functionality first), supported rules on by default, campaign census as the coverage metric, and the [most direct path](AGENTS.md#most-direct-path-to-automated-play-user-directed-2026-12-08-reordered-2026-12-09) work order (execution probes → spell primitives → effect-item applier → standard creature abilities → rule handlers → board through the engine).

## Baseline
- [Automated playability dashboard and dated snapshot history](docs/playability/README.md): measured campaign/catalog dispositions, separate planning estimates, and daily revision-linked captures.
- Last recorded census: main `ab03be6` (2026-12-09), 212 of 1,083 occurrences automated (145 enemy Strikes, 22 PC spells, 29 feats/features, 11 enemy abilities, 5 whole enemies); party items 0 of 132; hazards 0 of 18. Details and ranked capabilities: [CAMPAIGN_CENSUS.md](docs/CAMPAIGN_CENSUS.md#reassessment-2026-12-09-main-ab03be6). Recompute with `bun run census` rather than trusting this line.
- Pinned Foundry archive: see `data/pf2e-source/manifest.json`.

## Live state
- Workstreams, owners and blockers: [open PRs](https://github.com/drag0nblad3/pf2edm/pulls) (each PR description is its recovery record). Integration follows the oldest-first queue in [AGENTS.md](AGENTS.md#draft-completion-and-integration-discipline-user-directed-2026-12-10).
- CI: [Actions](https://github.com/drag0nblad3/pf2edm/actions). Query the exact head SHA; never treat missing, skipped or path-filtered checks as passing.
- Engine modules reached only by tests or census probes (greenlights, `reviewed*`, `rules/core/owned*`, afflictions, counteract, immunity, hazard commit) are intentionally kept until wired or retired by a deliberate decision (user, 2026-12-10).

## Per-task recovery record (put in PR description)
- Workstream / owner and scope:
- Base SHA / branch / PR:
- Owned paths and known overlaps:
- Last completed slice (current head SHA is authoritative):
- Checks: command or workflow, exact SHA/event, observed result or pending/not run:
- Remaining behavior / blockers:
- Next concrete action:

## Resume
Read AGENTS.md, then current main and the relevant PR's metadata and changed paths. Identify the latest committed slice and its exact checks. If a crash happened after a write, inspect the branch before retrying. Continue in the existing branch, or a narrowly scoped new branch from current main. Do not infer uncommitted progress.
