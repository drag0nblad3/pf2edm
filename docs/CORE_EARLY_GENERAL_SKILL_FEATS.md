# Player Core / Player Core 2 early general and skill feat handoff

Scope: pinned archive feats in the `general` or `skill` category, level 4 or lower, publication exactly Pathfinder Player Core or Pathfinder Player Core 2. Includes the skill-category archetype feats; these still require their actual dedications. This is not a claim of complete automation.

- Baseline main: `3976b1a`; branch `rules/core-early-skill-feats`.
- Pinned source inventory: 143 records (91 Player Core, 52 Player Core 2); 22 general and 121 skill; levels 1/2/3/4: 83/40/8/12. All 143 have compact source links.
- DNI: 18 exact source records after this batch (2 already excluded, 16 newly excluded). The other 125 are **not** a count of implemented feats.
- New native behavior: Feather Step shares movement reachability and execution; a normal Step can enter ordinary difficult terrain, while ordinary Stride still pays the terrain cost.
- New partial behavior: Pilgrim's Token grants one exact free physical symbol at native builder creation or staged acquisition. The startup initiative ordering checks possession and awards the existing tie priority only against adversaries; a removed/dropped symbol does not grant the benefit. Replacement attunement and importing an externally attuned symbol remain unavailable. No substitute grants.
- Campaign relevance exclusions are recorded with individual reasons in `src/data/compendium/content-dni.json`.

## Remaining work queue

A first pass searched for exact source ID and then display name in production owners; these signals are not proof of complete execution. Existing name-based Medicine, Toughness and mount providers should not be reimplemented. The following gaps need shared mechanics or actual runtime confirmation before claiming the scope finished:

| Family | Candidates and missing behavior |
|---|---|
| Equipment and preparation | Improvised Repair (temporary shoddy but usable broken item), Prescient Planner (deferred gear selection), Sanctify Water (temporary transformation of physical water), Root Magic (daily designated ally, first spell/haunt save consumes ward). |
| Spellcasting | Arcane Sense (fixed-rank Detect Magic, innate acquisition and activity access), Recognize Spell (casting reaction identify/check and scoped defense), Pilgrim's Token replacement/reattunement. |
| Movement and scouting | Rapid Mantel, Rolling Landing, Terrain Stalker, Battle Planner, Lead Climber (shared edge/fall reactions, terrain evidence, scouting and linked exploration checks). |
| Inventory and downtime | Pickpocket, Subtle Theft, Reverse Engineering, Communal Crafting (actual item transfer/observer detection and existing crafting transaction extensions). |
| Creature and disguise state | Pet, Train Animal, Bonded Animal, Backup Disguise (actual pet-specific capability, persistent training and binding, prepared disguise). |

Recheck exact source coverage for the other linked records as part of the relevant shared provider, particularly feats with acquisition-only, choice-only, or prose-only markers. Do not convert catalog presence or an exact ID hit into a completion count.

Verification: focused native ground movement and campaign exploration suites pass under Node with the TypeScript and asset loaders (Bun not installed in this environment); integrability scan tests pass. Final typecheck is the repository's `tsc --noEmit` command. No CI claim or merge claim. The initial push was blocked by the environment's external-publication review; work is recoverable from the local branch and commits until explicit authorization permits publication.
