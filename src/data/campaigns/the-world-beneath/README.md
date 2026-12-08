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

## Next checkpoint

Review early encounter/combined hazard budgets, produce actual tactical room layouts with fixed enemy positions, specify social/interaction prerequisites and exact treasure access, validate lower-risk alternative itineraries and route wealth. Then expand Ossuary, Drowned Halls and Iron Roads using the same planning format; detail other puzzles and later clue locations. No shared graph/persistence implementation until separately authorized.
