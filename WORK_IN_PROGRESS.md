# Development recovery index

Snapshot: 2026-12-04, observed main `fd804aa6eaef09b9b04fcfaef0a265911b4643ec` (merged #220, creature footprints). This is a starting checkpoint, not a live branch/CI status assertion.

## Active workstreams at inspection
| Workstream | Observed open PR(s) | Next action |
| --- | --- | --- |
| Creature size and reach | #223, #224 | Check current status; reconcile reach fix and authored Large/Huge variety with #220. |
| Enemy RAW completion | #222 | Check current status of Bone Scavenger movement; continue earliest campaign gaps. |
| Board modularization | #215, #218 | Compare actual changed paths before integration; avoid overlapping tactical helpers. |
| Rules ownership and content links | #205 | Reconcile with current native resolver and board work. |
| Automatic context / spell transactions | #116, #107, #82 | Audit against current main before promotion; follow A–D roadmap. |
| Older overlapping audit branches | #8, #9, #11, #12, #14, #16, #17, #19, #22, #26, #46, #48, #59 | Reconcile individual still-missing semantics; no blanket merge or closure. |
| Development reliability | This change | Follow AGENTS.md; verify CI consolidation separately. |

Live source of truth: [open pull requests](https://github.com/drag0nblad3/pf2edm/pulls) and [Actions](https://github.com/drag0nblad3/pf2edm/actions). The coordinator updates this table when ownership or priority changes; individual owners update their own PR descriptions.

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
