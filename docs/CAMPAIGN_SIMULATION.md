# Whole-campaign simulation (manual only)

Run from a checkout with Bun installed:

```sh
bun install --frozen-lockfile
bun run campaign:sim > campaign-simulation.json
bun run campaign:sim --through 2 --seeds 3
bun run campaign:sim --from 3 --through 9 --rounds 20
bun run campaign:sim --route-only --summary
bun run campaign:sim --native-journey --through 2
bun run campaign:sim --native-journey --strict
```

In GitHub Actions, select **Campaign simulation (manual)** → **Run workflow** once the workflow is on the default branch. Select the branch, session range, seed count, round limit, route-only or native-journey mode, and strictness. Download the revision-labelled JSON artifact, retained even on strict failure. **Only `workflow_dispatch` triggers this workflow.** No PR, push, merge, schedule, or workflow chaining executes the simulator. Routine typechecks still compile the TypeScript and the existing small regressions are unchanged.

## Modes and evidence

- Default: traverse the full campaign using the actual launch, exploration, hub, scene-routing, debrief and earned advancement owners, with explicitly labelled combat/challenge/dialogue/downtime fixtures. Independently run every authored encounter, even optional or later nodes after a route blocker.
- `--route-only`: just the route diagnostic; no independent encounter/skill/hazard/challenge/puzzle execution.
- `--native-journey`: stop continuous progression at the first combat defeat, rejected/limited action, or unresolved challenge. Use actual victory settlement and actual influence/chase/infiltration thresholds and flags. Carry surviving HP, conditions, spell slots, focus, daily resources, item use, shield HP, companions, held equipment and hero points between fights, with ordinary legal nightly rest and chapter settlement. Use campaign elapsed time and persistent Battle Medicine immunity. This mode still runs independent probes so an early blocker cannot hide later content. A direct challenge has a bounded policy, not a guaranteed success. The journey plays every conversation (each open topic, then the first open way forward, with real checks, flags, story choices and time) and every downtime evening (each hero takes a different open vignette), and visits every hub lead the time budget allows, not just the minimum. Heroes attempt every open secondary combat objective (interact checks, morale surrender, survive rounds) through the same gates, check and reward as the battle board (`src/lib/combatObjectives.ts`); an objective not completed in the winning fight is reported. Exploration hazards along the route, optional puzzles and certain recovery/choice policies remain explicitly labelled non-execution or fixtures. A fight still lost after three attempts, or won with a hero dead, is auto-won as a labelled fixture.
- `--strict`: exit nonzero for reported blocked, defeated, omitted or bounded independent runs, blocked/not-reached route sessions, unresolved skill/puzzle/hazard/challenge/dialogue probes; with native journey, also fail when any fixture remains. Do not interpret report-only mode as pass.

## What executes

- Real chapter-entry roster; otherwise legal saved-plan leveling on an isolated copy, not fabricated stats or earned milestones. Exact encounter, party and source identities are retained.
- Native initiative, action budget, movement, ordinary weapon strikes, supported enemy AI decisions and reviewed enemy activities, actual cast options and resource debit. Offensive save spells, compiled attack/projectile/healing spells, held healing items, item draws, Battle Medicine, shield actions, turn boundaries and recovery, optional reaction declines, and native encounter settlement. Spells and item usage are reported by actual transaction. No automatic optimized tactic or unreviewed effect.
- Authored hazard Search plus actual admitted simple pressure/latch/disable/settlement, noose, pit, frozen and complex hazard actions; bounded checkpoint progression reports blockers rather than inventing resolution. Each authored placement is an independent diagnostic; not every placement has an executable owner.
- Influence checks, rounds, NPC thresholds; chase checks, obstacle point and round settlement; infiltration checks, awareness and real clean/blown outcomes. Shared influence/chase rules are used by the live UI and simulator; infiltration uses its existing reducer. Deliberately simple choice policy; declines optional rerolls. Failure/loss is legitimate play, not automatically a rules bug.
- Independent exploration and dialogue checks with real party modifiers; every optional puzzle mechanic validates a constructed legal solution and the actual bypass check. This is puzzle-mechanism evidence, not evidence of player-facing clue quality. Special exploration paths are probed through their production rules: a squeeze passage (Acrobatics), a utility spell planned from a hero's real cast options and resources, and Ranger Animal Empathy; `unavailable` means no hero can legally try it. Full loot/reward projection for infiltrations remains a visible gap.
- Encounter outcomes: victory/defeat require production settlement; blocked means missing/rejected authority, an unsupported action or exception; limit means the bounded policy did not finish. The policy does not optimize equipment changes, spell variants, companion commands, objective interactions or tactical reactions. Independent combat simulations do not carry resources between different nodes; native journey does.
- The report includes exact session/node/encounter/placement IDs, party provenance, action counts, HP, resources, seeds, rounds, challenge outcomes, puzzle solvability and blocker text. `--summary` provides compact counts. No automatic census promotion.

## Verification and triage

The manual job must be run on the actual revision. A passing typecheck is not a passing simulation. Use report-only mode first to collect the entire campaign's blockers; investigate early progression and high-frequency missing production capabilities first. Do not expand the simulator with separate per-spell/per-enemy rule interpreters. Ordinary game mechanics belong in the production engine; simulator policies only choose admitted actions. A complete unassisted campaign playthrough is not established until the native journey reaches the finale with no fixtures and no unresolved mandatory actions.
