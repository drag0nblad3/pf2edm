# The World Beneath — authored campaign seed

**Design only. Not selectable or playable. Keep isolated on this campaign branch; do not merge or integrate into main without user direction.** See [campaign design](../../../../docs/THE_WORLD_BENEATH_DESIGN.md).

Stable future campaign ID: `the-world-beneath`. Set across **Golarion's Darklands**—descending from **Nar-Voth** (*Gateworks, Buried Waterways, Rootworks, Ossuary Kingdom, Drowned Halls*) through **Sekamina** (*Iron Roads, Sporewild, Under-Veyr, Glass Wastes, Inverted Keep*) into an uncharted **Vault of Orv** (*Blackwater Expanse, Engineworks, Memory Vault, Hollow Sun, Roots of Night, Heart of the World*). Planning data deliberately not imported by the campaign registry or engine.

| File | Contents |
| --- | --- |
| topology.plan.json | 16 regions, 29 ordinary links, 10 unlockable shortcuts, 5 surface accesses |
| first-descent.plan.json | 50 keyed opening locations, 72 local links and hooks |
| first-descent-encounters.plan.json | 41 fixed rosters, 20 hazard sites linked to pinned sources |
| first-descent-tactical-maps.plan.json | 41 zero-based tactical anchor layouts placing all 41 rosters and 20 hazards (`validate-first-descent-maps.test.mjs`) |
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

## Source-binding and progression checkpoint

- All 51 final-region encounter rosters now use published creature IDs, levels and traits retrieved from Foundry PF2e revision `7d3884d3ef447afbb4434ec4d0802cceaa615ac7` under `packs/pf2e/`. No creature stat modifications or scaling. 26 XP budgets changed due to source-based substitutions; new-region nominal combat XP is 3,620 (previous target 4,040).
- 20 of 31 final-region hazards now have pinned IDs. Memory Vault 8/8, Hollow Sun 7/10, Roots of Night 3/8, Heart 2/5. Retain original targets for comparison. Some hazard levels/types changed; actual geometry, trigger conditions and runtime support still unverified. Eleven unmatched hazards remain unbound, including three final platform hazards; do not activate or silently skip required objectives.
- All 15 final-region reward sites specified: 12 caches (744,920 gp total listed opportunity), two finite merchant inventories (182,325 gp stock, not loot), one non-sellable progression supply site. Nine pinned equipment identities; no automatic rune progression. Currency quantities and economic balance are provisional.
- `endgame-progression-audit.plan.json`: five greedy opportunity-budget scenarios, using prior level-12 estimates and fresh late-region records. Restoration broad 20,392 XP; restoration selective 19,839 XP; severance selective 19,809 XP; evacuation selective 19,835 XP; descent broad 20,472 XP. All reach level 20 in this model. Not legal itineraries: accomplishment predicates, physical path, survival, hazard implementation and actual wealth not verified. No global level gates added.

**Current cumulative planning totals:** 16 regions, 308 locations, 440 local links, 36 cross-region bridges, 231/231 source-linked combat sites, 113/124 source-linked hazard sites, 164 accomplishment targets, 113 source-linked cache sites (101 earlier + 12 new), two new merchant stocks and one new progression supply site. The earlier sixteen-region audit file is a historical pre-binding snapshot. Maximum listed cache value across all regions is 940,993.5 gp, not guaranteed earned wealth.

## Next checkpoint

Resolve eleven high-level hazard slots or explicitly revise placement and target. Audit high-level creature ecology and space requirements (including aquatic/large creatures, fiend allies, and two optional titan sites); use suitable unique variants where supported, never fabricate source identities. Finish full graph audit in smaller batches; formalize accomplishment and ending eligibility, actual legal travel and route-dependent treasure/merchant availability. Draft tactical maps. Keep campaign unregistered; no main merge, factory, registry, or shared-engine integration.
