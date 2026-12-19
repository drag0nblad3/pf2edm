# Player Core / Player Core 2 early general and skill feat handoff

Scope: pinned archive feats in the `general` or `skill` category, level 4 or lower, publication exactly Pathfinder Player Core or Pathfinder Player Core 2. Includes the skill-category archetype feats; these still require their actual dedications. This is not a claim of complete automation.

- Baseline main: `3976b1a`; reconciled with `1034447`; branch `rules/core-early-skill-feats`.
- Pinned source inventory: 143 records (91 Player Core, 52 Player Core 2); 22 general and 121 skill; levels 1/2/3/4: 83/40/8/12. All 143 have compact source links.
- DNI: 18 exact source records after this batch (2 already excluded, 16 newly excluded). The other 125 are **not** a count of implemented feats.
- New native behavior: Feather Step shares movement reachability and execution; a normal Step can enter ordinary difficult terrain, while ordinary Stride still pays the terrain cost.
- New partial behavior: Pilgrim's Token grants one exact free physical symbol at native builder creation or staged acquisition. The startup initiative ordering checks possession and awards the existing tie priority only against adversaries; a removed/dropped symbol does not grant the benefit. Replacement attunement and importing an externally attuned symbol remain unavailable. No substitute grants.
- New partial behavior: Communal Crafting uses the existing downtime project selector, real lead and helper checks, the level-minus-one Earn Income table, shared material cost floor, and atomic reservation of every participant’s actual downtime. A leader or an individual helper must own the feat with expert Crafting. Helpers currently use trained Crafting only; other GM-approved relevant skills and limits imposed by a particular workshop are not automated.
- New partial behavior: Arcane Sense supplies a fixed rank at-will Detect Magic pool for native creation and advancement; the regular utility spell resource planner handles its use in authored exploration. Repeated Detect Magic activity requires actual available at-will access. Tactical aura localization/strength, legacy imported innate pool reconciliation, and exact higher-rank detection evidence remain incomplete.
- New partial behavior: Root Magic lets an owner grant a different party PC a daily ward in the session daily preparation panel. Native spell and explicitly bound haunt defense contexts apply a nonstacking circumstance bonus and consume the ward after the first eligible save. Legacy hazard routes and first-day preparation availability still need review.
- New partial behavior: Recognize Spell offers the actual reaction before a native enemy spell save when the casting tradition and visible origin are established, and the triggering spell is not prepared or in the recipient’s repertoire. A secret tradition-skill check applies the correct common-spell proficiency floor; critical success contributes +1 circumstance to that save, and accepting spends the reaction even on failure. This currently handles defensive saves from unambiguous single-entry published casters only; AC defense, non-target observers, traps, multiple casting entries and actual recognition/misinformation presentation remain unresolved.
- Campaign relevance exclusions are recorded with individual reasons in `src/data/compendium/content-dni.json`.

## Remaining work queue

A first pass searched for exact source ID and then display name in production owners; these signals are not proof of complete execution. Existing name-based Medicine, Toughness and mount providers should not be reimplemented. The following gaps need shared mechanics or actual runtime confirmation before claiming the scope finished:

| Family | Candidates and missing behavior |
|---|---|
| Equipment and preparation | Improvised Repair (temporary shoddy but usable broken item), Prescient Planner (deferred gear selection), Sanctify Water (temporary transformation of physical water), Root Magic (remaining first-day setup and legacy haunt routes). |
| Spellcasting | Arcane Sense (remaining tactical rank-specific aura detection and legacy imports), Recognize Spell (remaining AC defense, non-target observers, traps, multiple caster entries and recognition/misinformation presentation), Pilgrim's Token replacement/reattunement. |
| Movement and scouting | Rapid Mantel, Rolling Landing, Terrain Stalker, Battle Planner, Lead Climber (shared edge/fall reactions, terrain evidence, scouting and linked exploration checks). |
| Inventory and downtime | Pickpocket, Subtle Theft, Reverse Engineering (actual item transfer/observer detection and reverse-engineering transaction); Communal Crafting (remaining alternate helper skills only). |
| Creature and disguise state | Pet, Train Animal, Bonded Animal, Backup Disguise (actual pet-specific capability, persistent training and binding, prepared disguise). |

Recheck exact source coverage for the other linked records as part of the relevant shared provider, particularly feats with acquisition-only, choice-only, or prose-only markers. Do not convert catalog presence or an exact ID hit into a completion count.

Verification: focused native ground movement and campaign exploration suites pass under Node with the TypeScript and asset loaders (Bun not installed in this environment); integrability scan tests pass. Final typecheck is the repository's `tsc --noEmit` command. No CI claim or merge claim. The initial slice is PR #1122. The second slice reconciles the DNI entries from main, retains both sets of exclusions, and adds Communal Crafting. Focused campaign crafting cases, integrability scan and repository typecheck passed; npm was installed locally with legacy peer resolution because Bun was unavailable. Third slice: Arcane Sense and Root Magic, with focused campaign exploration and native spell checks. Fourth slice: Recognize Spell native save reaction with actual campaign Fear regression. Full CI remains pending.
