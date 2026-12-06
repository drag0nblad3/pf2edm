# PF2EDM development instructions

Read this file at the beginning of every new development thread or agent assignment. Then read [WORK_IN_PROGRESS.md](WORK_IN_PROGRESS.md), [ROADMAP.md](ROADMAP.md) and only the relevant linked contract in [ARCHITECTURE.md](ARCHITECTURE.md). Use [VERIFICATION.md](VERIFICATION.md) for evidence and CI. The user's latest instructions take precedence over workstream defaults.

## Current engineering priority: composable mechanics
Follow [the shared composition contract](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md#current-architecture-priority--composable-native-mechanics-2026-12-06). Generalize simple native mechanical primitives and combine them declaratively; content is data and provenance. Extend the existing mechanical inventory, resolver, effect registry, ownership, event and checkpoint contracts, not a new executor or a specialized adapter per spell/action combination. Before adding a handler, show why existing primitives cannot express the mechanic, identify independent reusable inputs/outcomes and test more than one content shape. Treat existing specialized paths as migration/reference fixtures. No unsupported content promotion. This priority supersedes older content-by-content queues.

## Recoverable development
- Begin from actual main HEAD and inspect open PRs and changed paths relevant to the task. A chat summary or old checkpoint is not proof of current state.
- One bounded vertical slice at a time: scope, ownership, implementation, focused tests, commit, handoff. Large user requests authorize multiple slices, not one enormous uncommitted change. Aim for 2–5 coherent files per slice where sensible, never split an atomic contract merely to meet a count.
- Commit early to a named branch; if a change is unfinished, mark it draft and do not merge. Commit tests with implementation. Prefer atomic multi-file commits; never replace main wholesale or force-push shared branches.
- Keep the branch/PR description as the durable per-task record: purpose, base SHA, owned paths, last committed SHA (or current PR head), verification status, remaining work, explicit next step. Update it at each meaningful checkpoint, before a long tool phase and before returning. If interrupted, the next agent resumes from repository state, not guesses.
- Use WORK_IN_PROGRESS.md as the short global coordination index, not a journal. Change it when priorities, ownership or blockers materially change; avoid simultaneous edits by multiple agents. Use PRs for individual workstream details. Replace superseded status, not append logs indefinitely.
- Keep tool results small: get directory/file names, targeted line ranges, changed-file lists and compact CI summaries. Do not load generated compendiums, whole diffs, full archives or all workflow logs into conversation context. Retrieve only the failing job/step excerpt. Batch independent reads with bounded concurrency.
- Prefer fresh conversations for new milestones or when a thread becomes slow/unreliable. Resume with a PR number or workstream name; do not ask the user to repeat an already recorded plan. If a tool fails repeatedly, checkpoint and report the blocker rather than looping.
- Recheck main before integration. Respect parallel owners, use current source, reconcile semantic overlap; never blindly merge old PRs. Do not claim tests ran, checks passed or work merged unless confirmed at the exact revision. Do not poll CI repeatedly; check once after other useful work or at the next continuation.
- Do not weaken test coverage or frozen dependencies to reduce runtime. Do not trigger builds/deployments solely to produce a status report. Keep existing release/build gates.

## Project invariants
Use the native rules resolver, ownership, transactions, condition state, event clocks and save paths, not duplicate engines. Maintain the offline source archive and pinned compendiums. No automatic bonus/rune progression; unsupported mechanics remain explicitly manual or fail closed. Distinguish imported/compiled/bound/executable/verified. Preserve authored campaign identity, separate saves per story, stable IDs and compatibility facades. Keep hand-authored modules cohesive (generally 200–500 lines, not numerous tiny files). Follow current user direction on compatibility and game design.

## Before ending a turn
Report committed PR/branch/commit, verification observed vs pending, blockers and next concrete step. If nothing was committed, say so. A new chat should be able to resume without the previous conversation.
