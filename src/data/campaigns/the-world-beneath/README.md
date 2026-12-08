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

## Next checkpoint

Continue campaign-only authoring: Sporewild, Under-Veyr and Glass Wastes. Detail local loops, cross-region endpoints, puzzles, clues, NPC objectives, fixed rosters, rewards and alternate access. Review six-region XP/wealth routes, opening tactical layouts and exact hazard triggers, traversal and reward eligibility. No shared graph/persistence implementation, playable registration or merge until separately authorized.
