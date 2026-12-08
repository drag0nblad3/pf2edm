# Fightin' 'Round the World — campaign design

Status: **design / not playable**. Stable campaign definition ID: `fightin-round-the-world`. This independent level 1–20 pack is a traveling professional adventuring-team competition in Golarion. The federation, teams and named tournament events are original; regional lore needs review. No world-saving plot is required. A championship title is earned, not guaranteed.

## Authored content inventory
The sibling pack directory under `src/data/campaigns/fightin-round-the-world/` holds draft JSON authoring data: manifest.json (identity, format IDs, progression, scoring and sponsors), regions.json (ten chapters and match concepts), rivals.json (twelve four-member teams). These are not runtime contracts, encounters or legal builds. No import or registry entry is permitted until a playable vertical slice passes its tests. Keep IDs stable; scope match concept IDs by region and scheduled instance IDs by season. Do not interpret free-text opposition as a compendium reference. Resolve all actual mechanical content to pinned IDs during authoring.

## Core loop
Choose team identity and roster; preview opponent, arena and rules; scout or shop; prepare; fight; settle match exactly once; update standings, rewards and opponent knowledge; recover or choose another event. Travel is brief downtime, not a second adventure. Target 80% combat, 15% preparation, 5% narrative/travel; roughly 40–60 sessions, 70–100 played encounters and 35 arenas (estimates pending playtesting). Regional chapter templates are not guaranteed match lists; brackets choose opponents and exhibitions/placement matches fill gaps.

## Regional progression
| Levels | Event | Location |
|---|---|---|
| 1–2 | The Rust Belt Rumble | Alkenstar |
| 3–4 | The Free Captains' Cup | The Shackles |
| 5–6 | The Golden Gauntlet | Katapesh |
| 7–8 | The Crown's Challenge | Taldor |
| 9–10 | The Trial of the Ancestors | Realm of the Mammoth Lords |
| 11–12 | The Five Winds Invitational | Nex |
| 13–14 | The Emerald Crucible | Mwangi Expanse |
| 15–16 | The Celestial Masters | Tian Xia |
| 17–18 | The Dragon's Crown | Mendev |
| 19–20 | The World Grand Championship | Absalom |
Start each region at its odd level; reach the even level through a fixed participation milestone before climax or equivalent placement/exhibition route. Advance to next region regardless of result. No repeat XP or prizes from replay; XP budgets measure encounter difficulty, not advancement. Never advance beyond 20. Region ten consumes qualification results from regions one through nine; level 20 must be available before decisive bracket rounds. Nonqualifiers enter last-chance qualifiers or finish in an alternate professional exhibition circuit; a failed qualification is not silently converted into a title berth.

## Recurring rivals
- **The Iron Wall** (introduced at level 1): formation and protection. Counterplay: divide the formation; contest separated objectives.
- **The Scrapyard Saints** (introduced at level 1): flanking and mobile tricks. Counterplay: pressure isolated skirmishers.
- **The Red Tide** (introduced at level 2): melee rush and concentrated pressure. Counterplay: kite or split attackers.
- **The Long Hunt** (introduced at level 3): range and terrain. Counterplay: close safely and deny sight lines.
- **The Gilded Corsairs** (introduced at level 3): mobility and objective theft. Counterplay: block routes and secure carriers.
- **The Arcane Assembly** (introduced at level 5): area control and prepared magic. Counterplay: disrupt positioning and pressure casters.
- **The Dawn Company** (introduced at level 5): mitigation and recovery. Counterplay: isolate support and win objectives.
- **The Unseen Hand** (introduced at level 7): concealment and deception. Counterplay: use detection and deny isolated targets.
- **The Clockwork Collective** (introduced at level 7): constructs and ranged coordination. Counterplay: disrupt support and exploit known weaknesses.
- **The Cataclysm** (introduced at level 11): elemental damage and area denial. Counterplay: spread and prepare defenses.
- **The Fourfold Path** (introduced at level 13): precision and coordinated mobility. Counterplay: deny favorable positioning.
- **The Sovereigns** (introduced at level 17): balanced coordination. Counterplay: adapt to observed priorities.
Core roster and identity persist; authored tier-specific NPC profiles reference existing published rules and creature-building guidance. Class themes are not validated PC builds. Use level-appropriate legal abilities, equipment, spells, reactions and resource budgets. Avoid automatic player-specific counters or hidden knowledge. Introduce rivals no earlier than their tier; regional competitors fill remaining bracket slots. Rival AI chooses legal actions through shared resolver, using observable information and objective preferences. Offscreen results use deterministic seeded simulation (strength, matchup, format) with saved seed/results and no rerolls on reload; later reuse shared combat simulation if feasible.

## Competition and economy
Regions 1–2 use smaller introductory events. Later regional default: 16 teams, four groups of four, three matches each, top two advance to eight-team knockout; alternate formats declared per event. Group points 3/1/0; proposed tiebreakers head-to-head when applicable, then objective differential with a per-match cap, then deterministic draw. Regional points 12/9/6/4/2/0 by placement; count best six results. Placement rewards exclusive, not additive. World championship: 10 highest-ranked teams, 4 best remaining regional champions (unused slots pass to next eligible ranked teams), 2 wildcard qualifier winners; unique entrants only. Direct berths require a top-four placement or two quarterfinal finishes. Unfilled direct slots become additional wildcard places; all remaining regional participants may enter the play-in. Define qualification tie order and seeded bracket in the implementation contract. The final bracket uses 16 entrants and four rounds. The Sovereigns are favorites, not a fixed final opponent.

Defeat changes placement, ranking and bonus money; placement matches and contracts preserve play and milestone access. Surrender must be legal and recorded. Appearance fees, base prizes, exhibitions and capped performance bonuses target normal party treasure-by-level, including item and service value. Proposed 45/20/15/20 percent split; calibrate for baseline access to fundamental runes and no runaway victory wealth. No automatic rune progression. Sponsors grant existing items, discounts, fees or services for disclosed contract terms, not new combat modifiers. Six candidate sponsors in manifest. Optional work and recovery must not create infinite payout loops. Use existing merchant, treasure, downtime, inventory and transaction paths.

## Match rules and arenas
Formats: elimination, capture flag, territory, relic scramble, escort, siege, monster hunt, survival, gauntlet, relay duels, three-way, hazard course. Prefer elimination (~45%), other objective team matches (~25%), monster bouts (~15%), survival/gauntlet (~10%), duels/other (~5%). Counts are targets, not assertions. Build reusable objectives from authoritative round/turn, movement, Interact, object damage and defeat events. Each format must specify team eligibility (including minions), scoring, tie handling, timeout, surrender, objective loss, hazards, simultaneous results and persistence. Declare rules before initiative. Do not create bespoke combat actions.
Example Three Banners Arena: 20×14 squares, three spaced objective zones, four blocking walls, central raised platform and cover. Each uncontested banner occupied by eligible active competitors scores one at round end; first to seven or leader after eight wins; simultaneous threshold tie enters sudden death with a bounded draw fallback. Elimination also ends match. Exact geometry and tie precedence need tests.
Use terrain themes appropriate to each region; vary cover, elevation, water, sight, hazards and map width; budget hazards and extra independent creatures. Reuse pinned hazard and monster data. The first region now uses pinned source templates and a Slamming Door hazard; see its detailed handoff.

## Difficulty and recovery
Four-PC budgets: trivial 40, low 60, moderate 80, severe 120, extreme 160 XP. Four opponents at party level −3/−2/−1/equal = 60/80/120/160 respectively. Two equal + two −2 = 120. Validate legal level floors, party size adjustments and class-derived NPC statistics; three-way and objective fights need additional simulation/playtests. Keep extremes optional; final default severe, e.g. Sovereigns fighter 20/wizard 20/cleric 18/ranger 18 before extra creatures/hazards. No invented final boss mechanics. Sanctioned competition permits surrender and referee/medical intervention but preserves normal nonlethal, dying, wounded and healing rules. Do not silently convert lethal attacks; use explicit rules, safe termination and ordinary recovery. Dangerous exhibitions clearly disclosed. Separate days normally; gauntlet recovery windows announced and tracked using existing game clock, Treat Wounds, Refocus, Repair, rest and preparations.

## Scouting and presentation
Public opponent dossiers show roster, record, known tactics, arena/objective rules and previous observations. Skills and existing enemy intelligence/Recall Knowledge reveal appropriate facts. Conceal actual unknown preparations and hidden statistics from players and AI. Track known evidence by stable rival ID and profile tier; failures usually leave unknowns, critical failures follow the relevant rules. Present standings, next match, bracket, sponsorship terms, match result and career chronicle; UI is a projection, not rules authority.

## Integration boundaries and milestones
Follow [campaign packs and modules](campaign-packs-and-modules.md), [AGENTS](../AGENTS.md) and [native composition](RULES_AUTOMATIC_ACTION_COMPOSITION.md). Keep this pack separate from Starstone Echoes and other workstreams.
1. **Completed draft:** design document + starter data; shape, uniqueness and references checked; no production imports.
2. First region: author stable scene/encounter IDs, full match/placement graph, legal level 1–2 rival profiles, exact compendium references, hazards/maps, treasure and milestone schedule; scope a mechanics census and list unsupported keys. Resolve level-1 NPC level floors.
3. Build shared tournament standings, seeded brackets, qualification, rewards, surrender and objective lifecycle with deterministic pure state transitions and idempotent settlement. Use shared actor ownership, resolver, event clock, save/transaction contracts. Multi-faction support must be assessed, not assumed; no duplicated engine or content-specific effect handler.
4. Implement first region via existing campaign definition/initializer and isolated per-playthrough save; register in authored campaign library only after a playable slice passes normal gates. Extend data validation, test registry and cross-pack save isolation; ensure no Starstone flags, NPCs, generated sessions or assets leak. Verify save/reload during match, result settlement, victory/loss/draw/withdrawal, milestone advancement, no repeated prize payout and qualification uniqueness.
5. Expand one region at a time; certify actual abilities against the pinned source and native rules. Unsupported mechanics explicitly manual/fail closed; do not promote from a content declaration alone. Add AI and economy simulation, championship permutations and high-level playtesting. Run campaign:test, lint, shared rules regressions and normal build before release.

## Open decisions
Exact tournament schedule and pacing; legal rival builds and equipment; qualification tiebreakers for unusual brackets; bounded objective scoring; referee timing and recovery; economy amounts by level; exact regional lore and local competitors; multi-team AI and high-level rules support. Treat proposed names and targets as editable drafts. Current checkpoint: first region draft, pinned source templates, six final variants, standings and scoring primitives plus focused tests. See [activation blockers](../src/data/campaigns/fightin-round-the-world/ACTIVATION_BLOCKERS.md). Next bounded integration slice: native terminal outcome and settlement contract, with shared owners; no selector entry before end-to-end verification.

## Economy checkpoint
See [economy budget](../src/data/campaigns/fightin-round-the-world/economy.json) and [reward model](../src/lib/campaigns/tournament/rewardPlan.mjs). Party treasure-by-level values from GM Core (as reproduced in the [Foundry GM screen journal](https://github.com/foundryvtt/pf2e/blob/v14-dev/packs/pf2e/journals/gm-screen.json)) are gross earned treasure, not character starting wealth. 45% is split over three distinct appearance slots, 20% for completing the tier, 15% over two optional contracts, and 20% for performance; loss plus two completed contracts yields 80%, champion plus both contracts 100%. Sponsorship uses the same optional budget, never stacks extra currency. Level-20 payouts are earned after arrival at level 20. The model assumes four PCs, cash equivalents and actual merchant access; it does not prove expected retained gear wealth or implement treasury settlement. Each level still needs two finite authored contract opportunities and audited equipment selection.
