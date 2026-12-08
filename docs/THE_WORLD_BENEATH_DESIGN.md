# The World Beneath — campaign design

Status: planning / non-playable. Campaign definition ID: `the-world-beneath`. Levels 1–20. Companion planning data lives in [the campaign directory](../src/data/campaigns/the-world-beneath/README.md). Do not register in the playable library until the initial slice meets its acceptance criteria.

## Identity and scope

A persistent, authored subterranean world, not a sequence of floors or sessions. Players enter to recover treasure and investigate missing expeditions, then discover a ruined civilization, surviving societies and interconnected ancient infrastructure. There is no initial apocalypse timer. Discovery, retreat, diplomacy, returning with information or tools and routing around enemies matter.

Provisional budget: 16 regions, 65–85 subregions, 250–320 keyed locations, 231 combat sites, 124 hazard sites, eight factions, 150–220 hours (estimate, not playtested). Aim for 30–40% optional content and roughly a quarter of combats with meaningful hazards or terrain. Favor authored geography and existing PF2e mechanics; avoid procedural filler, automatic scaling and survival bookkeeping.

## History

- First Descent: subterranean peoples create settlements and trade routes.
- Founding: Veyr grows around discovery of the Hollow Sun.
- Ascendancy: engineers build roads, aqueducts, transit, laboratories, forts and power distribution.
- Sundering: civil war and attempted control of the source fracture civilization.
- Long Silence: surviving societies and newcomers occupy the ruins.

The Hollow Sun is not simply inexhaustible energy; it is part of a containment system. Its surviving machinery maintains the seal while factions unknowingly dismantle components. Early clues are ambiguous and become meaningful through later exploration.

## Geography

The machine-readable draft topology is the design source for region IDs, nominal danger bands and edges. Level bands are warnings, not locks. Ordinary edges describe geographic adjacency; local conditions still need authoring. Deep edges must telegraph dangers and provide retreat opportunities. The graph is not a literal vertical map. Include local loops, one-way exits where justified, five surface accesses and ten gated shortcuts. Every required objective must have multiple viable approaches or recoverable failure paths.

- **Gateworks (1–2):** Abandoned expedition camps, defensive works and scavengers. Typical ecology: humanoids, animals, undead.
- **Buried Waterways (1–4):** Cisterns, aqueducts, currents and controllable flood levels. Typical ecology: oozes, aquatic animals, elementals.
- **Rootworks (2–5):** Natural root caverns and resources sought by settlements. Typical ecology: plants, animals, fey.
- **Ossuary Kingdom (3–6):** Burial halls and a living political society of undead. Typical ecology: undead.
- **Drowned Halls (4–7):** Submerged residential districts and underwater ruins. Typical ecology: aquatic creatures, undead.
- **Iron Roads (4–8):** Mines, ancient railways and industrial restoration. Typical ecology: humanoids, constructs, subterranean beasts.
- **Sporewild (6–9):** Living fungal labyrinth and disputed ecology. Typical ecology: fungi, plants, animals.
- **Under-Veyr (7–11):** Inhabited lower city, trade and faction politics. Typical ecology: humanoids, urban creatures.
- **Glass Wastes (8–12):** Vitrified ruins and unstable magical energy. Typical ecology: elementals, constructs.
- **Inverted Keep (10–13):** Gravity-shifted fortress and vertical battlefields. Typical ecology: constructs, undead, flying creatures.
- **Blackwater Expanse (11–15):** Subterranean sea, ports, wrecks and islands. Typical ecology: aquatic creatures, aberrations.
- **Engineworks (12–16):** Ancient energy distribution and mechanical infrastructure. Typical ecology: constructs, elementals.
- **Memory Vault (14–18):** Historical records, preserved memories and sealed experiments. Typical ecology: spirits, undead, magical guardians.
- **Hollow Sun (16–19):** Artificial stellar chamber and failing containment. Typical ecology: elementals, constructs, extraplanar beings.
- **Roots of Night (16–20):** Alien ecosystem consuming the deepest ruins. Typical ecology: aberrations, fiends.
- **Heart of the World (19–20):** Central containment complex and divergent finales. Typical ecology: ancient guardians, aberrations.

## Factions

| Faction | Base | Goal | Conflict / opportunity |
| --- | --- | --- | --- |
| Lantern Company | Gateworks | Secure exploration and recover treasure | Competes with Compact; trades with Free Houses |
| Iron Compact | Iron Roads | Restore industry and monopolize transport | Mining threatens Concord; negotiate waste controls |
| Sepulchral Court | Ossuary | Preserve dead and reclaim ancestral territory | Historical legitimacy and passage access; trade with League |
| Mycelial Concord | Sporewild | Protect fungal ecosystems | Industry and Unbound expansion threaten territory |
| Free Houses of Veyr | Under-Veyr | Independent settlements and commerce | Mediate competing claims; support Keepers |
| Blackwater League | Blackwater | Control ports and trade | Shipping routes and access fees |
| Keepers of the Seal | Engineworks/Hollow Sun | Preserve containment | Oppose Unbound; need repair assistance |
| The Unbound | Roots of Night | Destroy containment | Seek access to machinery and weaken Keepers |

Track party reputation, territorial ownership, faction strength, resources and objective progress. Authored conditional events at meaningful in-game intervals, not a continuous grand strategy simulation. Faction positions are not moral alignment; allow treaties, neutrality, leadership succession and defections. No irreversible unseen destruction of critical paths without alternatives.

## Persistence and exploration

Regional map (discovered routes/territory), local map (locations and objects), tactical board when movement/positioning/initiative matter. Known, rumored, blocked, explored and secured states must not reveal undiscovered secrets. Existing recovery/downtime actions advance one authoritative in-game clock; closed application advances nothing.

Persist slain individuals, retreating survivors, looted treasures, lock changes, repaired infrastructure, disabled hazards, merchant inventories, faction events and water/energy settings. No automatic respawn. Reoccupation requires a named source and authored event; cleared routes can become safe transit. Save transactional event receipts and XP grants so reload never duplicates them. Avoid duplicating the existing rules or save engines.

## Puzzles and hazards

| Mechanism | Region | Meaningful constraints / outcomes |
| --- | --- | --- |
| Three Cisterns | Waterways | Capacity, pressure, broken pipes, downstream flooding; drain optional passage or safely cross |
| Procession of Kings | Ossuary | Heraldry, inscriptions, succession contradictions; order funerary objects; guardian consequences and political leverage |
| Iron Exchange | Iron Roads | Switches, broken track, limited repair materials and destinations; persistent transit |
| Living Labyrinth | Sporewild | Moisture, light, temperature, biological response; paths and ecological damage |
| Prism Foundry | Glass Wastes | Orient mirrors/prisms, route energy types, avoid conduit overload; spatial access |
| Inverted Siege | Inverted Keep | Gravity orientation, mass and platforms; tactical control |
| Broken Engine | Engineworks | Components across regions; competing valid power configurations; wake guardians or enable lifts |
| Contradictory Archive | Memory Vault | Compare recovered evidence against altered memories; unlock faction options |
| Final Alignment | Heart | Prior repairs, evidence and faction help enable repair, redirection, severance or destruction |

Checks support observation, risk assessment, operation and specialized alternatives, not universal puzzle bypasses. Very Hard/Incredibly Hard adjustments where warranted, not automatic Thievery solutions. Use actual PF2e spells and skill feats when appropriate; failures change circumstances or provide costly clues. Specify recoverability, actions, state transitions, hints and complete solution sets before implementation. Use published complex hazard routines and normal detection/disable mechanics where possible; avoid custom combat executors.

## Long-term mysteries

| Mystery | First clue | Development | Payoff |
| --- | --- | --- | --- |
| Missing King | 2 | 5–9 | Ancestral district |
| Sealed Ninth Station | 3 | 6–12 | Transit shortcut |
| Silent Bells | 1 | 4–10 | Hidden sanctuary |
| Broken Crown | 4 | 8–15 | Relic or political claim |
| False Constellation | 2 | 8–16 | Observatory |
| First Expedition | 1 | 7–17 | Missing expedition and route |
| Sundering Conspiracy | 5 | 11–18 | True history and alliances |
| Original Seal | 6 | 12–20 | Additional ending options |

Example: Silent Bells tower at Gateworks, inscription at Ossuary, priest in Under-Veyr, then return with correct sequence; no level lock. Journal records only discovered evidence. Redundant clues and alternate sources prevent dead ends.

## Havens and trade

Expedition Camp (1, supplies/surface), Lantern Refuge (2, recovery/repair), Lastlight Shrine (4, divine services), Iron Exchange (5, equipment/runes), Sporehaven (7, alchemy/healing), Under-Veyr (8, major marketplace), Gloamport (12, shipping), Custodian's Rest (15, research/specialist equipment), Last Sanctuary (18, high-level preparations). Levels indicate expected discovery only. Merchant stock, purchases and services persist; settlement access depends on relationships and conditions. No automatic bonus/rune progression. Validate treasure and item availability on alternate routes.

## Progression and encounters

Fixed creature counts, levels, equipment and abilities; recalculate threat/XP relative to current party under PF2e rules. Use pinned compendium IDs and provenance before content is considered authored/executable. Aim for 85–95% published creature stat blocks, with custom content only where necessary. Initial encounter mix at intended levels: trivial 10%, low 25%, moderate 45%, severe 17%, extreme 3%. Extreme fights generally optional/telegraphed. Avoid forced fights, offer scouting and retreat; meaningful noncombat resolution can earn appropriate encounter XP, never twice.

Normal 1,000 XP per level, 19,000 to 20. Target XP sources: combat 55%, exploration 15%, hazards/puzzles 15%, factions 10%, secrets 5%; no imposed formula. Rough 28k–32k authored XP opportunity budget at intended levels, subject to route simulation. Use accomplishment IDs; no repeat XP from discoveries or toggling. Check combat-heavy, diplomatic, stealth/avoidance, completionist and rapid-descent routes. Check no-progress loops, necessary treasure, and access to recovery. Proposed phases 1–4 First Descent, 5–8 Buried Kingdom, 9–12 World Below, 13–16 Ancient Machine, 17–20 Truth Beneath; descriptive only.

Optional examples: dragon treasury, outsider prison, fey enclave, dwarf stronghold, fungal colossus nest, underwater temple, extraplanar wreck, royal tomb. Place optional content at every band, not just endgame.

## Endings

Restoration (repair seal), Severance (disconnect infrastructure), New Dominion (faction control), Descent (break seal and confront consequences), Evacuation (protect inhabitants while abandoning irrecoverable territory). Define prerequisites, final encounters, aftermath and failure routes per ending. Earlier repairs affect real terrain/hazards/guardian behavior rather than arbitrary bonuses. Reuse shared combat and interaction mechanics.

## Architecture and milestones

Follow [campaign module contract](campaign-packs-and-modules.md), shared RuleRegistry/EffectRegistry/ActionResolver, pinned source IDs, and independent campaign saves. No specialized duplicate engine. Add reusable graph travel and discovery, persistent location/encounter/object state, conditional world events, factions and merchant access, typed interactions, journal and idempotent reward receipts. Keep content separate from execution. Do not expose unimplemented options as playable. Initial campaign path: `src/data/campaigns/the-world-beneath/`. Shared mechanics belong in shared modules, coordinate with other campaign branches before touching them.

1. Design (this draft): regional graph, themes, objectives, secrets, budgets.
2. Key local maps and source-backed encounters, hazards, treasure, routes and puzzle states for first three regions.
3. Shared graph exploration, fog, time, travel, persistence and atomic receipts; integrate existing tactical settlement and recovery.
4. Shared conditional events, faction reputation/territory and stateful interaction primitives.
5. First playable slice: Gateworks/Waterways/Rootworks, levels 1–4 with optional higher threats; 41 combat sites, 20 hazards, 45–60 locations, 25–35 hours untested.
6. Validate fixed enemy levels, path/XP/treasure viability, alternative objectives, disabled hazards and reentry, faction changes, rest, backup/migration, cross-pack isolation, rules automation census. Run campaign tests, lint, rules regressions, build per repo contract.
7. Expand overlapping regional bands; finalize endings and full-route checks.

Acceptance for initial registration: playable starting state; meaningful choice of routes and return paths; at least one persistent environmental puzzle and faction consequence; all required exits and encounters authored with stable IDs; no unsupported automation disguised as complete; recovery and reload verified; progression to level 4 on multiple reasonable routes; no inaccessible placeholder destinations presented as available. Preserve the existing campaign unchanged. Remaining regions may remain hidden/not accessible until implemented.

## Decisions and open questions

All names, counts, playtime and route choices are provisional design decisions, not verified balance. Region totals are calculated from the explicit draft allocations. Ordinary connections and shortcut pairs are conceptual, not promises of safe traversal. The opening location seed is not a completed room map or runtime encounter list. No compendium IDs, tactical maps, XP or treasure amounts are claimed verified. No registry, factory or shared engine changes in this planning slice.
