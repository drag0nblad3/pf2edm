# Beyond the Frontier — campaign design bible

Status: **design / unregistered content seed**. Levels 1–20, four PCs baseline. This pack must not appear in the authored campaign library until its initializer, playable content and save isolation are verified. All names and balance numbers are provisional. This is a standalone story, not a Starstone extension.

## Premise and play loop
The party inherits Fort Wayfarer, a ruined river fort in the Ashwater Marches, after a mountain pass reopens. A deed is a claim, not proof of ownership of inhabited land. Existing communities have legitimate interests; diplomacy, shared ownership and trade are viable alternatives to conquest. The party can end as a small elite fortress, commercial capital, arcane center or alliance seat.
Explore → resolve encounters → secure discoveries/resources/allies → develop settlement → downtime → choose new expeditions. Aim for 2–4 substantial challenges per session and 5–10 minutes routine administration. World locations have fixed authored difficulty; no automatic scaling or forced completion order. Dangerous sites are telegraphed, retreat possible, low-level threats eventually delegated.

## Progression
| Levels | Act | Focus |
|---|---|---|
| 1–4 | A Foothold | Reclaim fort, food, early specialists, local raiders |
| 5–8 | Putting Down Roots | Industries, trade routes, forest and mining diplomacy |
| 9–12 | A Power in the Marches | Advanced workshops, rival factions, ancient infrastructure |
| 13–16 | Beyond the Borders | Satellites, mountain passes, rare resources, Brass Regent |
| 17–20 | A Lasting Legacy | Legendary projects, Hollow Star, regional order |

Acts describe recommended content bands, not mandatory gates or session IDs. Normal PF2e XP, including accomplishments; no settlement tick XP or repeatable farming exploits. Normal gear wealth, no automatic rune progression. Budget enough alternate one-time rewards to reach level 20 without completing every branch; audit XP and treasure per feasible route. Initial scope targets: 60–80 sessions, 90 locations (25 productive), 12 multi-encounter dungeons, 30 specialists, 16 building families × 3 tiers, six factions, seven threats, six legendary projects. These are targets, not delivered counts.

## Geography
Fort Wayfarer is on the central river, Goldenfields to its west, Greenveil northwest, Southern Reach south, Ironridge northeast, Old Empire Ruins east, Blackwater Fen southwest, Frostspine north, Shattered Wastes southeast. Rootwatch in the forest, Ironhold in the mountains, Crosswater at the eastern river junction, Southgate on the southern road, Red Banner camp competing on the frontier. See regions.json for graph seed, proposed travel days, sites, faction agendas and threats. Travel edges may be blocked, repaired or opened by agreement. Visibility, exploration and legal access are different states.

## Recruits and services
NPCs unlock capabilities; buildings provide infrastructure. Recruit through personal adventures, bargaining or relationships. Each has persistent identity, motives, availability, assignment and career rank (established, experienced, master); advancement through projects, research and personal quests, not NPC XP. Essential services have alternate contract/apprentice routes; no NPC death or missed recruit permanently softlocks progress. Personnel are unique per save, and a specialist cannot staff incompatible assignments concurrently. See settlement.json for initial 18 specialists and capability requirements. Service tier does not grant free items, override item-level access or bypass RAW Craft requirements.

## Construction and economy
Four abstract resources: provisions, materials, industry, treasury. Party gp is separate; optional contributions explicitly converted by a future bounded policy, not an automatic drain. Production sites require agreement/access, workers and a functioning transport link. Site states unknown/discovered/secured/connected/operating/disrupted are projections of discovery, rights, access and operation; a disputed or disrupted site does not silently lose its discovery. Weekly net yields and project costs are provisional units, not gp.
Building plots and visible upgrades affect defense geometry. Projects reserve costs atomically at acceptance; crews are limited; completion driven by elapsed in-world time. Cancellation refunds and lost investment must be explicit; no negative balances. Initial proposed one crew, two later with builder's yard. Routine upkeep is abstracted, no individual wages. Shortfalls create recoverable shortages and suspend discretionary work rather than cascading destruction. Use stockpile capacities, transparent costs and modest production caps to avoid infinite waiting exploits. Forecast before advancing time.
Example weekly yields farm +6 provisions, logging +4 materials, mine +3 industry, trade +5 treasury; starting upkeep 3 provisions and 1 treasury. Costs, output and caps need simulation and calibration.
Specialization: military, trade, arcane, agriculture, industry or diplomacy; freely combine. No mandatory specialization.

## Living region
Factions have goal, relationship (hostile/unfriendly/neutral/friendly/allied), claims, active projects and agreements. Red Banner grows independently; may compete for contracts and recruits, ally or negotiate. Treaties include resource sharing, mutual defense, trade, access, joint infrastructure and recognition. Complex negotiations use PF2e Influence where supported, otherwise explicit GM/manual steps.
Threats have pressure 0–6, affected sites, activation and escalation triggers, intel and alternate resolutions. Telegraph next consequences; early active cap 2–3, no omnipresent weekly escalation. Escalation only via authored conditions and elapsed time; cap unattended processing and permit recovery. Threat suppression and resolved are distinct. Low-risk scouting/patrols can be delegated to available staff; deterministic bounded outcomes and cost preview; major adventures stay with PCs.
Trade routes use connected sites and agreements, produce treasury/import access, can be disrupted. Shop stock follows existing item-level/rarity rules and ordinary gear economics.
Downtime: PCs use ordinary Craft, Earn Income, retraining, recovery etc.; NPCs operate sites, build, scout, repair, train. Parallel activity shares existing campaign game time (not sum of simultaneous durations). Weekly boundary processed once per save, with durable receipts; no real-time/offline accrual.

## Encounters and defenses
Use existing tactical encounters with native rules, stable compendium references, and existing published creatures/hazards/equipment wherever practical. The early combat rosters now reference verified compendium IDs and levels; this is source and budget verification, not encounter automation. Four-PC encounter budget trivial 40, low 60, moderate 80, severe 120, extreme 160; adjust for actual party size via existing rules. Use encounter/hazard-specific XP only once. Include hazards, survival, investigation, influence, chases and objective-based encounters, not only elimination.
Settlement improvements provide actual cover, elevation, barriers, guard actors, intel or source-backed equipment. No generic building attack bonus. Support objectives: defend storehouse, rescue civilians/extinguish fires, hold gate during repairs, protect infrastructure from below, choose siege approach, stop constructs at machinery, close planar breaches while defending settlement. Partial success changes specific assets, injuries or route availability; defeat should not wipe the settlement by default. Low-level attacks can be delegated.
Opening: reclaim fort; then farm/missing settlers, caravan/raiders, first winter defense in chosen order when eligible. First session draft XP 60 road combat + 30 ravine-crossing accomplishment + 80 fort combat + 30 command-post accomplishment + 80 courtyard combat + 80 founding accomplishment = 360. Combat XP checked against pinned IDs at party level 1. Accomplishments require actual eligibility review; do not award them merely for scene completion. Initial choice housing, provisions or defenses.
Broken Pick Mine (level 5): kobold occupants, Ironhold claim and deeper predators; shared mining agreement, concession, independent engineer, salvage-only or defer in favor of trade. Hazards and diplomacy meaningful; no required extermination.

## Finale
Legendary projects: Grand Aethergate (travel), Adamantine Bastion (defense), Living Aqueduct (infrastructure), Imperial Grand Forge (crafting), Accord of Six Banners (alliance), Worldwatch Observatory (planar intelligence). Brass Regent reactivates imperial constructs; Hollow Star threatens planar boundaries. At levels 17–20, defeat/redirect/contain or negotiate where appropriate; no required building/faction completion. Ending records alliances, specialists, surviving settlements, restored sites and unresolved disputes.

## Architecture and implementation order
Existing registry: src/data/campaigns/definitions.ts; factory.ts initializer; library.ts groups saves; src/lib/campaigns/saveMigration.ts. Do not register seed now or alter Starstone facades. Seed files are draft authoring data, not a second rules engine or runtime schema.
Reusable shared systems: location/route graph, discovery/access/ownership, NPC capability and assignment, project queue, resource ledger, threat/faction clocks, trade links, delegated expeditions, objective outcomes, opportunity prerequisites and consequences. Prefer declarative conditions and generic operations with stable IDs, fail closed on unknown types. Use existing campaign clock, transactions, inventory, combat resolver, condition state and checkpoint persistence; no campaign-specific combat handlers. All campaign state scoped to definition + save; versioned migration; atomic event settlement with idempotency key, deterministic replay, validated references. No cross-save leakage.
1. Finalize draft data and shared domain contracts; validate IDs, links, prerequisite graph, alternative access and level ranges.
2. Implement persistent location discovery/travel and per-save migration, with deterministic tests.
3. Implement recruitment/capabilities, ledger and weekly project/production transaction; verify shortages, cancellation and replay.
4. Author playable levels 1–4 sandbox (map, recruitment, production, trade, defense) and source-backed encounter IDs; audit XP/wealth, hazard and enemy automation census.
5. Add faction/threat/expedition systems and alternate outcomes. Expand levels 5–12, then 13–20.
6. Register only after playable initializer, independent saves, backups and campaign selection tests; run bun run campaign:test, lint, existing rules regressions and normal build. Follow AGENTS.md campaign-first census, native handler and manual-blocker policy.
## Standalone authoring checkpoint

The user has explicitly deferred all integration with the main codebase. The branch is an isolated authoring pack: no changes to shared runtime, package commands, registry, factory, save schema, combat, or other campaigns. The previously proposed shared prototypes and regression fixtures are parked under the campaign folder and not imported by application code. Do not merge or activate this pack without direction.

The level 1–20 draft includes 90 sites, 162 travel links, 85 adventure opportunities, 218 published-creature combat rosters (168 distinct IDs), 27 published manual hazard placements (21 distinct sources), 26 productive sites, 30 recruits with voluntary terms and external alternatives, 48 building tiers with differentiated costs, six faction agendas/trade routes, seven threat tracks, six optional legendary projects, 17 dungeon topology drafts (85 areas), seven settlement defense designs, five level-one scene sequences, and 11 exact level-one tactical grid drafts. The last two counts cover every level-one opportunity and combat. Higher-level encounters are roster and objective drafts, not fully mapped sessions.

`progression-audit.json` records two sample advancement paths: 54 quests without optional content and 60 quests including 17 optional quests. Both reach level 20 under stated successful-resolution assumptions. Every level 1–19 has at least 1000 draft XP remaining after removing its largest single adventure, but that is an aggregate margin, not a guarantee that every route, skipped encounter, or alternate resolution grants sufficient XP. No level scaling or repeatable XP farming is intended. Accomplishment awards, actual treasure and wealth progression, manual hazard resolutions and encounter tactics still require review.

`economy-scenarios.json` records three successful isolated eight-week budgets for food-, housing-, and defense-first openings. All rely on timely voluntary access to farm, quarry and trade; two routes reach zero treasury temporarily. Shortage responses and emergency contracts are provisional. Growth, workforce assignments, advanced tiers, project availability and production under disruptions are not fully balanced.

Standalone verification at content revision `ce48fc23378c3b7338fc4ffccda0084e02996579`: whole-pack cross-reference validator zero errors; 37 fixture checks passed in an isolated JavaScript harness executing committed logic and data, not a native repository test run. Reproduce on a checkout:
```sh
node src/data/campaigns/beyond-the-frontier/tools/validate-frontier-seed.mjs
node src/data/campaigns/beyond-the-frontier/tools/audit-progression.mjs
node --test src/data/campaigns/beyond-the-frontier/tests/*.test.mjs
```

Next **authoring-only** work: exact level 2–4 tactical geometry and scene dialogue, then detailed maps and encounter tactics for the other acts; richer skill challenges, route-specific treasure and accomplishment review; economic stress simulations including delayed recruitment and disruptions. Do not wire shared game state, time, save, UI, or campaign registration while integration is deferred. See the separate sandbox contract for eventual integration blockers. Campaign is not selectable or playable.

### Early campaign scene expansion

At revision `6ca2316c8388acbf958fb385b780d155aa36746e`, all 20 level 1–4 opportunities and 40 combat encounters have scene sequences and tactical anchor grids. `scenes-and-maps-levels-2-4.json` adds 15 opening dialogues and full encounter sequences, 29 individually authored grids, 26 skill challenge drafts and 10 published hazard references. It preserves existing encounter rosters, XP, choices and outcomes. The manifest indexes this as authoring content only; the campaign is still non-selectable.

A read-back JavaScript consistency pass checked 435 assertions with zero errors (coverage, encounter order, roster occurrences, spawn anchors, rectangle bounds, retreat anchors and isolation). `tests/early-scenes.test.mjs` provides reproducible native Node fixtures; native execution and repository CI have not been run here. Creature sizes and footprints, swim/fly modes, elevation transitions, water terrain integration, precise hazard triggers, line of sight, alternate-resolution significance and actual treasure remain unverified. Level-based DCs are provisional. No runtime mechanics, automated hazard behavior or XP changes were introduced.

Next: author level 5–8 scenes and maps; review the early tactical drafts against source sizes and movement modes, and establish route-based gear and treasure budgets. Retain fixed difficulty and legal alternate access.

### Act II scene expansion

At revision `5776da50cfff63e6ea6f3da7d66e031bd2d5f4cc`, levels 1–8 have 37 adventure scene inventories and 86 tactical anchor maps. The new `scenes-and-maps-levels-5-8.json` adds 17 opening dialogues, 46 layouts (eight reusable terrain families with encounter-specific props, objectives and anchors), 30 challenge drafts, and six published hazard references. Dungeon scenes link directly to existing area IDs, and the dungeon graph, not list order, determines traversal. Crown of Roots' Yellow Mold was moved from the root arch to the withered cistern to match its existing description. No encounter roster, XP, recruitment or settlement balance changes were made.

Read-back validation: 986 assertions, zero errors, including exact encounter inventory, choices/outcomes, dungeon area linkage, roster occurrence counts, distinct and bounded spawn/retreat anchors and terrain bounds. `tests/act2-scenes.test.mjs` contains the same validator as a native Node fixture; native execution and CI remain unverified. The layouts are template-based draft geometry, not polished bespoke maps; actual large/troop/swarm footprints, elevation and swimming/flying placement, line of sight, exact hazard activation geometry and alternative-resolution XP still need review. All files remain campaign-local except this design bible; the campaign stays non-selectable.

Next authoring: level 9–12 scenes and maps, then 13–20, followed by the source footprint/hazard/terrain pass, route-based treasure audit, and settlement economy disruption scenarios. No main-code integration or merge.

### Act III scene expansion

At revision `6825412c878c63b4757bfbaf3ff493613b117fb6`, levels 1–12 have 53 adventure scene inventories and 130 tactical anchor maps. The new `scenes-and-maps-levels-9-12.json` adds 16 opening dialogues, 44 template-based tactical layouts, 28 challenge drafts and five published hazard references. Mid-campaign objectives focus on regional sovereignty, trade agreements, industrial restoration, undead containment and the Brass Regent intelligence trail. Existing encounter rosters and XP remain unchanged.

Four hazard room assignments were reconciled with their existing descriptions: Ironroot slime to fissure passage, Pharaoh's Ward to ancestral records, relay trap to historical log archive, and Lava Flume Tube to a new optional gated molten-material chamber linked to the foundry's furnace gallery. Total dungeon areas now 86. The aqueduct flood is a separate intake side passage; never automatically combine hazard and combat budgets.

Read-back validation: 959 assertions, zero errors, covering encounter inventory, dungeon links and graph reachability (ignoring gate conditions), roster occurrences, anchor/retreat validity and terrain bounds. Native fixture `tests/act3-scenes.test.mjs` persists the scene/map checks; native tests and CI have not been executed. Map templates and DCs remain provisional; source footprints, troop/swarm shape, movement modes, tactical balance, hazard geometry, legal alternative-resolution XP and treasure require review. The campaign is non-selectable; no runtime integration or merge.

Next: levels 13–16 and 17–20 scene inventories, then source-based tactical refinement and economy/treasure verification.

### Act IV–V and full scene coverage checkpoint

At revision `ebf5bd60643f27ff27fa1ad525609fe6b59f95b8`, the standalone pack has complete draft scene and tactical-anchor coverage for levels 1–20: 85 adventures, 218 combat layouts, 27 published hazard references, 17 dungeon graphs with 87 areas. Acts IV–V add 32 opening dialogues and scene inventories, 88 tactical layouts, 56 skill challenges and six hazard scenes. Late objectives emphasize mountain sovereignty, frontier defense, ancient industry, independent trade, interplanar containment and alternate legendary-project access. The existential threat resolution remains independent of optional legendary projects.

Five dungeon hazard assignments were aligned with their descriptions: engineer archive, telescope deck, command archive, evacuation tunnel and a new optional sealed ward inspection alcove. The Hollow Star core remains graph-reachable without visiting that alcove (gate conditions not evaluated). Existing encounter rosters, difficulty and XP budgets are unchanged.

Read-back validation: 1,895 assertions with zero errors for Acts IV–V, plus a whole-campaign inventory comparison with no missing or duplicate scenes/maps or unplaced encounters. `tests/late-scenes.test.mjs` persists the late-act validator. Native test execution, CI, source creature footprints/movement modes, line of sight, exact hazard trigger geometry, actual encounter balance, gate satisfiability, and alternate-resolution XP remain unverified. Tactical maps are draft reusable terrain/spawn families; notably the late-act spawn anchors are count-based defaults, not source-sized tactical placements. Skill DCs and accomplishment significance are provisional. No shared runtime, registry, save or UI integration; campaign remains non-selectable.

Next authoring passes: source-sized and movement-aware tactical refinement; individually designed puzzle and skill challenges; route-based treasure and equipment audit; settlement economy under delayed recruitment, trade interruption and construction failures; upgrade-dependent defense geometry. Do not merge or activate until requested.
