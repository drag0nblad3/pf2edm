# Development recovery index

Start with the [engine consolidation tracker](docs/ENGINE_CONSOLIDATION_TRACKER.md) for the active slice and [AGENTS.md](AGENTS.md) for workflow discipline.

- [Playability dashboard and snapshots](docs/playability/README.md); recompute the census with `bun run census`.
- [Core L0–4 equipment snapshot](docs/CORE_LOW_LEVEL_EQUIPMENT_CENSUS.md)
- Pinned Foundry archive: `data/pf2e-source/manifest.json`.
- [Open PRs](https://github.com/drag0nblad3/pf2edm/pulls): owners, overlaps, blockers and recovery records.
- [Actions](https://github.com/drag0nblad3/pf2edm/actions): query exact head SHA and event.
- Engine modules reached only by tests or census probes (greenlights, `reviewed*`, `rules/core/owned*`, afflictions, counteract, immunity, hazard commit) are intentionally kept until wired or retired by a deliberate decision (user, 2026-12-10).

## Per-task recovery record (put in PR description)
- Workstream / owner and scope:
- Base SHA / branch / PR:
- Owned paths and known overlaps:
- Last completed slice (current head SHA is authoritative):
- Checks: command or workflow, exact SHA/event, observed result or pending/not run:
- Remaining behavior / blockers:
- Next concrete action:
