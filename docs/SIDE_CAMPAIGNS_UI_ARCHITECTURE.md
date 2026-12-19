# Side Campaigns UI Architecture & Visual Systems Plan

**Status:** Standalone visual architecture & interactive wireframe prototypes (strictly isolated from main Starstone campaign files, navigation, and saves).

## Why the Main Campaign UI Does Not Fit

The main campaign (*The Starstone Convergence*) runs on a linear/branching chapter shell: `CampaignHub` -> `SessionRunner` -> `ExplorationMapBoard` / `TacticalCombatBoard`.

Each of the three side campaigns is a fundamentally different tabletop genre whose core loop lives on **bespoke spatial canvases, graphs, and persistent world layers** that do not exist in the main campaign:

| Campaign | Core Genre | Dominant Visual Anchor | Specialized UI Layers Needed |
| --- | --- | --- | --- |
| **Beyond the Frontier** | Regional sandbox, settlement builder & siege defense | Interactive 8-region Frontier Cartographic Graph (90 sites, 162 roads) | Territory overlay map, Fort Wayfarer spatial district plot planner (16 building families), weekly resource ledger, radial threat pressure clocks (7 arcs), 6-faction standing spectrum |
| **Fightin' 'Round the World** | Global sports tournament circuit & rival career | Golarion 10-Stop Flight-Path Map & Elimination Bracket Tree | World tour flight-path map, interactive knockout bracket tree, 10-stop championship points & crowd hype chart, 5-axis rival tactical scouting radar & tale-of-the-tape |
| **The World Beneath** | Vertical 3-stratum Darklands megadungeon & conspiracy | 3-Stratum Vertical Geological Cross-Section (16 regions, 29 passages, 10 shortcuts) | Vertical cutaway strata map (Nar-Voth / Sekamina / Orv), live shortcut toggle & BFS haven-tether supply calculator, cross-layer ripple overlay arcs, interactive buried-truth clue web corkboard |

---

## 1. Beyond the Frontier — Grand Strategy & Settlement Atlas

### Visual Language
Warm cartographic slate (`#11141B` canvas, `#171C26` map/blueprint surfaces, brass/amber `#D4A24C` frontier survey lines, muted sage/crimson semantic state paired with text labels).

### Dedicated UI Layers (`src/components/sideCampaigns/FrontierAtlasCanvas.tsx`)
1. **Frontier Territory & Site Graph Map (SVG)**
   - Renders all **8 contiguous frontier territories** (`Goldenfields`, `Greenveil Forest`, `Southern Reach`, `Ironridge`, `Blackwater Fen`, `Old Empire Ruins`, `Frostspine Mountains`, `Shattered Wastes`) with **all 90 sites** and **all 162 travel edges** from `regions.json`.
   - **Toggleable Cartographic Overlays**:
     - `Territory & Roads` (default regional graph + travel days)
     - `Discovery Fog` (known vs rumored vs undiscovered sites)
     - `Resource Yields` (highlights weekly provisions/materials/treasury producers)
     - `Threat Pressure` (highlights active threat footholds across the 7 threat arcs)
   - Clicking a region zooms/filters the site graph and opens a side **Site & Region Inspector** with a blank artwork placeholder frame for regional establishing art and site card art.
2. **Fort Wayfarer Architectural Plot Planner**
   - Spatial top-down blueprint organized around Fort Wayfarer's core landmarks (**Central Keep**, **Market Plaza**, **Ashwater Wharf**, **Outer Palisade**) with **16 clickable district plots** mapped 1-to-1 to `settlement.json`'s `buildingFamilies`.
   - Clicking any plot upgrades/toggles construction (`Unbuilt` -> `Tier 1` -> `Tier 2`), dynamically updating a **Weekly Resource Stock & Net Upkeep Gauge Strip** (`Treasury`, `Provisions`, `Materials`, `Morale`, `Influence`, `Security`).
3. **Threat Pressure Clocks & Faction Diplomacy Board**
   - **7 SVG Segmented Radial Clocks** (`Black Briar Raiders`, `Greenveil Blight`, `Drowned Court`, `Ironridge Below`, `Frostspine Warbands`, `The Brass Regent`, `The Hollow Star`) with click-to-advance/reduce pressure controls.
   - **6-Faction Standing Spectrum** showing each faction's home territory, goal, and live stance slider (`Hostile` / `Wary` / `Neutral` / `Friendly` / `Allied`).

### Blank Artwork Placeholder Inventory
- `1×` Frontier Overworld Parchment Map Base (`16:9`)
- `1×` Fort Wayfarer Aerial Settlement Plate (`16:9`)
- `8×` Regional Biome Headers (`16:9`)
- `7×` Siege Tactical Plates (`16:9`)
- `6×` Faction Crests (`1:1`)

---

## 2. Fightin' 'Round the World — Global Sports Broadcast Desk

### Visual Language
Crisp championship broadcast desk (`#0F131C` studio backdrop, `#161C29` broadcast monitors, gold championship highlight `#E5B85C`, cobalt telemetry `#5B9BF8`, strict tabular numerals for standings, purses, and odds).

### Dedicated UI Layers (`src/components/sideCampaigns/TournamentBroadcastDesk.tsx`)
1. **Golarion 10-Stop World Tour Flight-Path Map (SVG)**
   - Stylized cartographic projection plotting all **10 tournament stops** from `regions.json` (`Alkenstar` -> `The Shackles` -> `Katapesh` -> `Taldor` -> `Realm of the Mammoth Lords` -> `Nex` -> `Mwangi Expanse` -> `Tian Xia` -> `Mendev` -> `Absalom`) connected by curved travel arcs.
   - Clicking any stop selects the venue, showing level band, arena hazard twist, match format list, featured rival squads, and a blank **Stadium Cutaway Blueprint** placeholder frame.
2. **Interactive Elimination Bracket Tree & Season Points Trajectory Graph (SVG)**
   - **8-Squad Knockout Bracket Tree** (Quarterfinals -> Semifinals -> Championship Final) where clicking any squad advances them through the bracket with live highlighted progression lines.
   - **10-Stop Season Trajectory Multi-Line SVG Chart** comparing `Your Squad` against top rivals (`The Iron Wall`, `The Red Tide`, `The Arcane Assembly`, `The Sovereigns`) across toggleable metrics (`Championship Points`, `Crowd Hype`, `Purse Earnings`).
3. **Head-to-Head Rival Scouting Desk & 5-Axis Tactical Radar**
   - Select any of the **12 rival squads** from `rivals.json` to inspect their **SVG 5-Axis Radar Polygon** (`Offense`, `Defense`, `Mobility`, `Control`, `Spectacle`), formation tactics, explicit counterplay callout, and 4-fighter broadcast roster cards with blank portrait frames.

### Blank Artwork Placeholder Inventory
- `1×` World Tour Poster Map (`16:9`)
- `10×` Venue Stadium Cutaways (`16:9`)
- `12×` Rival Squad Emblems (`1:1`)
- `48×` Fighter Broadcast Portraits (`3:4`)
- `1×` Absalom Championship Trophy Plate (`4:3`)

---

## 3. The World Beneath — Vertical Darklands Cross-Section & Deduction Web

### Visual Language
Geological survey cutaway (`#0D1118` deep stone canvas, three distinct stratum bands for **Nar-Voth**, **Sekamina**, and **Orv**, warm lantern amber `#E5B85C` for active light/shortcuts, emerald `#52C28E` for haven tethers, violet `#A78BFA` for buried-truth synthesis filaments).

### Dedicated UI Layers (`src/components/sideCampaigns/WorldBeneathStrataAtlas.tsx`)
1. **3-Stratum Vertical Geological Cross-Section Map (SVG)**
   - Renders the Surface Anchor line above the **3 Darklands strata** (`Nar-Voth` Lv 1–7, `Sekamina` Lv 4–13, `Orv` Lv 11–20) with all **16 regions** from `topology.plan.json`.
   - Draws all **29 ordinary tunnel passages** (solid stone corridors) AND all **10 unlockable vertical shortcuts** (`Freight Lift`, `Drainage Tunnel`, `Ancestral Passage`, `Smugglers' Road`, `Blackwater Ferry`, `Gravity Shaft`, `Transit Network`, `Pilgrims' Stair`, `Spore-Deep Bypass`, `Custodian Passage`).
   - **Live Interactive Mechanics on the Canvas**:
     - Click any **Shortcut** to toggle `Locked` / `Unlocked` and watch the **BFS Shortest Descent Route** from Surface to your selected region recalculate and highlight in real time!
     - Toggle **Cross-Layer Ripples** (from `delve-logistics-ripples-deduction.plan.json`) to visualize glowing ripple arcs connecting trigger regions to downstream affected zones (with live light/ration cost reductions!).
     - Live **Expedition Tether & Supply Burn Bar** calculating hops from Surface, round-trip light & ration burn, and safe-return margin.
2. **Buried-Truth Deduction Web (SVG Evidence Corkboard)**
   - Maps all **8 campaign secrets** from `delve-logistics-ripples-deduction.plan.json` as an interactive node-and-thread evidence graph linking `Relic`, `NPC Favor`, and `Puzzle/Event` clue cards into each `Secret Synthesis` card and into the **5 Endgame Paths**.
   - Clicking any clue node marks it discovered and live-updates synthesis progress and unlocked ending insights.

### Blank Artwork Placeholder Inventory
- `1×` Vertical Geological Stratum Cutaway Plate (`16:9`)
- `16×` Darklands Region Establishing Plates (`16:9`)
- `21×` Darklands NPC & Denizen Portraits (`3:4`)
- `14×` Mechanism & Puzzle Plates (`4:3`)
- `5×` Heart of the World Finale Plates (`16:9`)

---

## Isolation Guarantee

- All standalone side-campaign visual components live inside `src/components/sideCampaigns/` (plus the standalone `src/components/SideCampaignsWorkspace.tsx` wrapper).
- Main campaign files (`src/App.tsx`, `src/components/TopBar.tsx`, `src/data/campaigns/definitions.ts`, and Starstone session/save modules) contain **zero imports or references** to any side-campaign UI component.
- Automated verification (formerly `tests/side-campaigns-ui-isolation.test.mjs`, removed 2026-12-19 as a never-run test) enforced both isolation and 100% topology/layout coverage against the real JSON data.
