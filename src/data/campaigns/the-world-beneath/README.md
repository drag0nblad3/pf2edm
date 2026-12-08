# The World Beneath — authored campaign seed

**Design only. Not selectable or playable. Keep isolated on this campaign branch; do not merge or integrate into main without user direction.** See [campaign design](../../../../docs/THE_WORLD_BENEATH_DESIGN.md).

Stable future campaign ID: `the-world-beneath`. Planning data deliberately not imported by the campaign registry or engine.

| File | Contents |
| --- | --- |
| topology.plan.json | 16 regions, 29 ordinary links, 10 unlockable shortcuts, 5 surface accesses |
| first-descent.plan.json | 50 keyed opening locations, 72 local links and hooks |
| first-descent-encounters.plan.json | 41 fixed rosters, 20 hazard sites linked to pinned sources |
| three-cisterns.plan.json | Finite-state water puzzle with two example solutions and no reachable dead-end |
| first-descent-rewards.plan.json | 34 unique accomplishments, 23 treasure caches, pinned equipment IDs |
| first-descent-progression.plan.json | Three conditional XP arithmetic witnesses, not playtest evidence |
| factions.plan.json | Eight factions, six early NPCs, ten world-event outlines and three havens |
| narrative.plan.json | Eight long-term clue chains and five ending outlines |

All schemas are design data, not runtime contracts. Preserve stable IDs when promoting content. Encounter placements, maps, activation boundaries, hazard combinations, eligibility, merchant access, route conditions, source automation status and balance still need review. No new executable engine, registry, factory, Starstone or shared modules.

## Verification and limitations

Precommit checks: region and local graph IDs/endpoints, all local locations reachable even without gated water links; pinned creature/hazard/equipment identities; count budgets; cistern enumeration of 86 reachable configurations, all solvable. Reward route arithmetic assumes explicit meaningful resolution and distinct accomplishments, not automatic entry XP. Broad route reaches level 5, water-first and root-first examples level 4. Root-first at level 1 flags extreme or above-extreme grove/fen encounters; scout, negotiate, retreat or return after progression. Do not scale enemies. Source-linked does not mean automated. No actual PF2EDM runtime test, build, or campaign registration.

## Buried Kingdom expansion — levels 3–8 (design only)

- `ossuary.plan.json`: 20 locations, 27 local links, 15 combat rosters, 6 hazard sites.
- `drowned-halls.plan.json`: 20 locations, 27 local links, 14 combat rosters, 9 hazard sites.
- `iron-roads.plan.json`: 21 locations, 29 local links, 16 combat rosters, 9 hazard sites.
- `buried-kingdom-connections.plan.json`: seven exact interregional endpoint pairs (including freight lift), seven future destination stubs and a planned surface mine exit.
- `buried-kingdom-puzzles.plan.json`: Procession of Kings, Pressure Lock and Freight Exchange; six persistent event outlines. Enumeration checks: 24 emblem permutations with one solution; 48 pressure states and 66 rail states, all able to reach a goal. These are abstract design checks, not runtime verification.
- `buried-kingdom-rewards.plan.json`: 30 accomplishments (1,600 XP), 25 caches (6,401 gp authored list value including optional loot), pinned equipment IDs.

Cumulative: six of sixteen regions keyed, 111 locations, 155 local links, 86 combat rosters and 44 hazard sites. Opening and kingdom rosters use pinned creature IDs and fixed counts. Nominal combat XP in the three new regions totals 3,125 at intended levels. Not a progression guarantee. Source-linked hazard sites are separate pending simultaneous hazard/encounter budget review. The Dragon's Drowned Treasury is a former dragon hoard, currently inhabited by aquatic predators, not a dragon encounter.

## Deep Frontier expansion — levels 6–12 (design only)

- `sporewild.plan.json`: 21 locations, 29 local links, 18 combat rosters, 8 hazards.
- `under-veyr.plan.json`: 22 locations, 32 local links, 12 combat rosters, 4 hazards. City faction fights are conditional, not automatic.
- `glass-wastes.plan.json`: 21 locations, 29 local links, 17 combat rosters, 10 hazards.
- `deep-frontier-connections.plan.json`: eight exact cross-region links, including drainage and smuggler shortcuts, plus emergency ascent and five future stubs.
- `deep-frontier-puzzles.plan.json`: Living Labyrinth (108 states), Runoff Station (13), Prism Foundry (162); all reachable abstract states recoverable.
- `deep-frontier-factions.plan.json`: seven NPC drafts, nine persistent event outlines, eight clue placements with duplicates.
- `deep-frontier-rewards.plan.json`: thirty accomplishments (1,750 XP), 27 caches (29,705 gp total listed value including optional rewards), pinned equipment IDs.
- `nine-region-audit.plan.json`: cross-file identities, counts, permissive reachability, unresolved regional links/stubs and greedy XP opportunity estimates. Not a playtest.

Cumulative: nine of sixteen regions keyed, 175 locations, 245 local links, 15 bridge links, 133 fixed rosters, 66 hazard sites, 94 accomplishments and 75 caches. Nominal new combat XP 3,265, not a guarantee of earned progression. Current greedy budget estimates: broad L12 (11447 XP); nonhostile-city L12 (11392 XP). Conditional fights may be skipped without earning encounter XP; no forced hostility to earn levels. Exact prerequisite and route validation pending.

## Lost Domains expansion — levels 10–16 (design only)

- `inverted-keep.plan.json`: 19 locations, 25 local links, 13 fixed rosters, 9 hazards.
- `blackwater.plan.json`: 22 locations, 32 links, 18 fixed rosters, 6 hazards.
- `engineworks.plan.json`: 23 locations, 33 links, 16 fixed rosters, 12 hazards.
- `lost-domains-connections.plan.json`: ten exact regional bridge designs, four future stubs and sinkhole surface exit.
- `lost-domains-puzzles.plan.json`: Counterweight Hall (81 states), Tide Station (54), Broken Engine (60); all abstract states recoverable.
- `lost-domains-factions.plan.json`: eight NPC drafts, ten event outlines, six clue placements with duplicates.
- `lost-domains-rewards.plan.json`: thirty accomplishments (1,950 XP), 26 caches (158,815 gp listed value including optional treasure).
- `twelve-region-audit.plan.json`: incremental count and endpoint audit. 6 older destination stubs reconciled. Updated route-adjusted XP simulation pending.

Cumulative: 12 regions, 239 locations, 335 local links, 25 bridge links, 180 fixed rosters, 93 hazard sites, 124 accomplishments and 101 caches. All planned data remains unregistered.

## Truth Beneath expansion — levels 14–20 (design only)

- `memory-vault.plan.json`: 17 locations, 25 links, 12 combat design slots, 8 hazard design slots.
- `hollow-sun.plan.json`: 17 locations, 25 links, 13 combat slots, 10 hazard slots.
- `roots-of-night.plan.json`: 21 locations, 32 links, 18 combat slots, 8 hazard slots.
- `heart.plan.json`: 14 locations, 23 links, 8 combat slots, 5 hazard slots.
- `truth-beneath-connections.plan.json`: eight ordinary regional bridges, three gated shortcuts; six earlier destination stubs superseded.
- `truth-beneath-puzzles.plan.json`: Contradictory Archive (512 reachable states), Eclipse Control (216), Graft Junction (162), Final Alignment (324); each abstract state can reach goal.
- `truth-beneath-endings.plan.json`: five alternate finales, fallback prerequisites, nine clues, five persistent event outlines.
- `truth-beneath-rewards.plan.json`: 40 provisional accomplishments (2,550 XP, including mutually exclusive outcomes), 15 unbound treasure sites.
- `sixteen-region-audit.plan.json`: incremental checks of all new location references, finale references, local links and new-side bridge endpoints.

**Cumulative planning:** 16 regions, 308 locations, 440 local links, 36 cross-region bridges, 231 combat sites and 124 hazard sites. Of these, 180 combat rosters and 93 hazard sites have previously pinned source IDs; the final 51 combat slots and 31 hazard slots lack pinned identities. 164 accomplishment targets, 101 previously bound treasure caches and 15 unbound sites. Counts from prior checkpoint plus new-file reread, not a fresh full-campaign audit.

## Next checkpoint

Resolve remaining high-level creature, hazard and equipment source IDs from the pinned archive; revise target budgets where no appropriate creature matches level/ecology. Do not treat null IDs as playable. Verify final room placements, hazard trigger boundaries, multi-outcome quest predicates, cross-region clue returns and treasure economics. Complete full graph audit in smaller batches and legal progression simulations to level 20 (including diplomatic and alternate ending routes). No build/runtime tests, main merge, registry changes or shared engine integration.
