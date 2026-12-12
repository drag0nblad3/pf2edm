# Whole-campaign simulation

Run from a checkout with Bun installed:

```sh
bun install --frozen-lockfile
bun run campaign:sim > campaign-simulation.json
bun run campaign:sim --through 2 --seeds 3
bun run campaign:sim --from 3 --through 9 --rounds 20
bun run campaign:sim --route-only --summary
bun run campaign:sim --strict
```

In GitHub Actions, select **Campaign simulation (manual)** → **Run workflow** once the workflow is on the default branch. Choose the branch and session range, seed count, round limit, route-only or strict mode. Download the revision-labelled JSON artifact from the run even when strict mode reports a failure. This workflow has **only** a workflow_dispatch trigger: no PR, push, schedule, or dependency triggers. Existing ordinary typechecks still compile the TypeScript; they do not execute this simulator.

The default scans every authored Starstone chapter, including optional combat nodes. It is an **opt-in diagnostic**, not another routine CI regression or a replacement for the coverage census. Use the smallest session range necessary when investigating a blocker. The full JSON report lists exact session/node/encounter IDs, party provenance, outcome, seed, rounds, action count, spell counts by rank and resource kind, remaining HP, and blocker text; the terminal emits one progress line per chapter.

## Evidence boundaries

- **Continuous journey:** the actual launch gate, authored exploration checks and reservations, hub budget, scene routing, debrief reducer, earned Lodge advancement, and serialization/migration. Dialogue, downtime, combat victory, influence/chase/infiltration completion and unvisited hazard outcomes remain labelled fixtures/non-execution. A failure stops continuous progression; subsequent chapters are marked not reached, not silently skipped.
- **Independent combat:** use the actual chapter-entry party when available, otherwise apply production saved-plan leveling to an isolated copy; never fabricate character levels or statistics. Each authored combat node starts with that party, actual map and enemies, native initiative, ordinary move/Strike and owned native offensive saving-throw spells, enemy AI and reviewed monster save actions, native turn boundaries and recovery, declined optional reaction windows, and actual encounter settlement. Seed 42 is the default. These results are independent of the route fixtures and not a continuous resource-carrying playthrough.
- **Independent checks:** every authored ordinary exploration hotspot and influence/chase/infiltration skill approach with the actual levelled party, and hazard Search admission. Special exploration utility spells, squeeze, Animal Empathy, and non-Search hazard mechanics are explicitly outside this first generalized runner. Puzzle, dialogue, downtime, spell use, inventory changes, objective completions, and full challenge round/threshold owners still need policies or existing native integration. No artificial success for missing checks.
- **Outcomes:** victory/defeat require native encounter settlement; blocked means unsupported or rejected transaction/authority, or exception; limit means the bounded ordinary policy did not finish. A defeat/limit is not automatically a rules defect. The deliberately simple PC policy does not yet cast healing or spell-attack spells, accept reactions, change equipment or optimize tactics; a victory is not general encounter balance or full automation evidence. Optional encounters are independent; flags come from the campaign state, not hypothetical successful side quests.
- **Strict mode:** nonzero for reported route, execution, eligibility or unresolved/omitted encounter runs. It is a diagnostic selection, not a claim that all current content must be automated or an added CI gate. Report-only mode does not convert blockers into passes. No census promotion without independent production evidence.

## Next iteration

Run a representative early range; classify exact blocker messages, repair ordinary shared engine routes and expand the policy to use actual owned spells, consumables, and challenge actions. Integrate native combat and resource results into the continuous journey only when its production settlement contracts can be maintained. Use the existing campaign suite for minimal behavioral regressions; do not duplicate the expensive diagnostic in automatic workflows.
