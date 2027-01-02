# Battle Map Drawables & Sprite-Sheet Bundling Plan

> **Status (2026-12-09):** All **5 sprite sheets (80 sprites)** have been generated and indexed in `src/data/battleMapSpriteAtlas.ts` (`BATTLE_MAP_SPRITE_SHEETS`, `BATTLE_MAP_SPRITES`, `useBattleMapSprite`):
> - `src/assets/images/sprite_traps_hazards_1796815769181.webp`
> - `src/assets/images/sprite_terrain_patches_1796815772754.webp`
> - `src/assets/images/sprite_barriers_props_1796815775225.webp`
> - `src/assets/images/sprite_objectives_loot_1796815777594.webp`
> - `src/assets/images/sprite_magic_vfx_1796815779059.webp`

This document inventories every battlefield element driven by PF2EDM's actual combat engine, spellcasting, hazards, inventory, and four campaigns (*Starstone Echoes*, *Beyond the Frontier*, *Fightin' 'Round the World*, *The World Beneath*), and bundles them into **5 cohesive 4×4 sprite sheets** optimized for AI image generation and clean runtime slicing.

## Runtime coverage checkpoint (2026-12-09)

PR #484 merged the live sprite renderer and lifecycle connections. PR #493 adds objective deadline synchronization, effect-cell clipping and a repeatable campaign audit. At revision `46f090febfc7580ab7328ed8f86ab502881d47dd`, campaign CI recorded 107 authored combat encounters, three terrain variants, 10,915 placements, 9,380 hazard tile projections, 48 crate projections, 36 anchored objective projections and 191 qualifying light projections. The 28 distinct sprite IDs in this static test are not a measure of total runtime sprite coverage: spell effects and thrown weapon receipts use separate tests. Zero authored tiles had the explicit hidden-trap classification in this run; synthetic tests exercise the player/DM discovery boundary. Do not infer trap mechanics from labels or convert unclassified hazards merely to increase coverage.

The atlas metadata is now independent of React/image imports; CI verifies 80 unique cells and renderer layer consistency, and unknown legacy sprite IDs fall back rather than crashing. The static audit is part of `bun run campaign:test`. Actual browser pixel appearance and dynamic spell-created terrain, ordinary ground inventory, persistent movable spell objects, and unregistered campaign-specific mechanics remain separate work. No census automation promotion is claimed.

---

## 1. Existing Rendering Layers & Visual Gaps

`TacticalCombatBoard` currently renders 5 stacked layers:

| Layer | Component | What It Draws Today | Key Visual Gaps |
|---|---|---|---|
| **0. Map** | `CombatBoardMapPane.tsx` | Static `encounter.backgroundMapUrl` | Static only; dynamic changes cannot alter baked map art |
| **1. Tiles** | `CombatBoardGridTiles.tsx` | Colored tile tints for `wall`, `water`, `difficult`, `cover`, `hazard` (red `!`), `objectKind: 'crate'`, `lightGrid`, gold dot for `CombatObjective` | No sprites for traps, environmental hazards, liftable crates, crate debris, light emitters, temporary walls, dropped loot, or objectives |
| **2. Effects** | `CombatBoardEffectLayer.tsx` | Dashed SVG polygons (`BoardEffectArea`) for `aura` & `darkness` | No visual emitter orb/sigil at center (`Light`, `Darkness`, `Bless`, `Bane`, `Mist`, `Floating Flame`, etc.) |
| **3. Tokens** | `CombatBoardTokens.tsx` | Full-body transparent standees (`useTransparentTokenSrc`), Tiny 2×2 sub-grid, airborne badge, HP & condition pills | Already solid; leave creatures/companions/summons on per-creature standee tokens |
| **4. VFX** | `CombatVfxLayer.tsx` | Transient SVG animations (slashes, arrows, bolts, cones, bursts, damage-type icons, save/defense pills) | Transient only (~800ms); does not draw persistent multi-round battlefield objects |

**What does NOT need sprite sheets:** HP bars, floating damage text, condition stat badges, transient attack slashes/bolts (`CombatVfxLayer`), dashed aura radius borders (`CombatBoardEffectLayer`), and per-creature/summon standees (`tokenAsset*`).

---

## 2. Core Bundling & Generation Rules

1. **4×4 Grid (16 Cells per Sheet) at `1:1` Aspect Ratio (`2048×2048` → `512×512` per cell)**
   - 4×4 is the sweet spot for AI image generators: compact enough to cover the entire game in **5 sheets (80 sprites)**, while spacious enough to prevent cross-cell bleed, grid drift, or blurry micro-details.
   - Require **10–12% inner safe margin** around every item inside its cell so uniform `cols=4, rows=4` grid slicing works without manual bounding-box surgery.
   - No visible grid lines, borders, labels, drop shadows crossing cell edges, or pedestals.

2. **Consistent Tactical Perspective & Scale**
   - **Top-down tactical view** (matching battle-map grid tiles, slight 15–20° top-down tilt for 3D readability on crates/pillars/banners/braziers, strictly flat overhead for floor traps and ground patches).
   - **Unified lighting** from upper-left so props sit naturally on every campaign battle map.
   - **Single-tile modular rotation**: Temporary wall segments (`Wall of Stone/Thorns/Ice/Fire/Force/Wind`) and doors are drawn horizontally spanning 100% width of their cell (centered vertically) so the renderer can tile straight lines horizontally (`0°`) or vertically (`90°`) with zero extra sprites.

3. **Separate Opaque Props from Emissive / Translucent Magic (Critical!)**
   - `src/lib/portraitRenderer.ts` (`removeBackdropToTransparentPng`) strips **pure white `#FFFFFF` studio backdrops** via 4-corner BFS flood-fill. That works cleanly for **opaque physical props** with dark ink contours (Sheets 1–4).
   - **Never generate glowing fire, mist, smoke, force walls, or radiant light orbs on white!** Flood-fill cutout destroys soft glowing edges and leaves chalky white halos.
   - Instead, **Sheet 5 (Emissive Magic & Clouds)** is generated on a **pure solid black `#000000` background** and rendered with CSS `mix-blend-mode: screen` (soft luminous glow with zero fringe).
   - Conversely, **Darkness / Void Shadow** (`DarknessZone`) cannot screen-blend on black, so it lives on **Sheet 2 (pure white `#FFFFFF` background)** and renders with `mix-blend-mode: multiply` (or alpha cutout) for smooth shadow darkening.

4. **Lean Dropped-Item Policy**
   - Triggered by `enterUnconscious()` (`src/lib/rules/effects/incapacity.ts` → `dropItemIds`), Disarm/Drop actions, and `InventoryItemEntry.carryState === 'dropped'`.
   - **Do NOT generate per-item sprites.** Use **5 generic category markers** folded directly onto Sheet 4:
     - `loot_bag` (default fallback + any multi-item pile with a `×N` badge)
     - `dropped_weapon` (`category === 'weapon'`)
     - `dropped_shield` (`category === 'shield'`)
     - `dropped_consumable` (`category === 'consumable'`)
     - `dropped_relic` (quest items & `relic-scramble` loose relics)
     - *(Dropped lit torches/lanterns reuse the light emitter sprites on Sheet 3.)*

---

## 3. The 5 Sprite Sheets (80 Total Sprites)

### Sheet 1: `sheet_traps_hazards` — Mechanical Traps, Snares & Triggered Hazards
- **Grid:** 4×4 (16 cells) | **Backdrop:** Pure White `#FFFFFF` | **Pipeline:** BFS Alpha Cutout | **Board Layer:** Ground Overlay (below tokens)
- **Engine Hooks:** `GridTile.terrain === 'hazard'`, `GridTile.hazardKind === 'trap'`, `hazardsDisabled`, Snarecrafter/Ranger snares, 62+ published hazards across all 4 campaigns.

| Cell (Col,Row) | Sprite ID | Visual Description | Campaign / Engine Coverage |
|---|---|---|---|
| (0,0) | `trap_snare_jaws` | Iron toothed bear-trap / spiked snare mechanism | Hunting snares, Snarecrafter/Ranger feats, Web Lurker Noose |
| (1,0) | `trap_caltrops_spikes` | Scattered iron caltrops & floor spike grating | Caltrops, Gravehall Trap, spike strips |
| (2,0) | `trap_pit_concealed` | Subtle cracked flagstones / false wooden pit cover | Hidden Pit, Bottomless Pit, Drowning Pit (detected/closed) |
| (3,0) | `trap_pit_open` | Open dark stone pit shaft with jagged rim & spikes | Triggered/open Pit traps & chasm drops |
| (0,1) | `trap_scythe_blades` | Floor slot with gleaming curved swinging scythe blades | Scythe Blades, Flensing Blades, Spinning Blade Pillar, Vorpal Executioner, Wheel of Misery |
| (1,1) | `trap_dart_turret` | Recessed stone/brass arrow & dart launcher slit | Poisoned Dart Gallery, Spear Launcher, wall/floor launchers |
| (2,1) | `trap_deadfall_block` | Heavy iron-banded stone deadfall / slamming mechanism | Slamming Door, Web Lurker Deadfall, Plummeting Doom, Hammer of Forbiddance |
| (3,1) | `trap_pressure_plate` | Raised engraved stone trigger plate with tension seams | Generic mechanical trigger tiles, maintenance defenses |
| (0,2) | `trap_tripwire_rig` | Taut cord anchored between iron pitons & taut pulleys | Tripwires, Starstone overhead boom snare / cargo sling |
| (1,2) | `trap_arcane_glyph` | Etched crimson-and-gold magical ward rune carved in stone | Fireball Rune, Electric Latch Rune, Pharaoh's Ward, Polymorph Trap, Breach Ward |
| (2,2) | `trap_haunt_anchor` | Pale ethereal lantern-wisp / cracked skull-sigil haunt anchor | Banshee's Symphony, Ghostly Choir, Spectral Reflection, Bloodthirsty Urge, Confounding Betrayal, Dance of Death |
| (3,2) | `trap_gas_vent` | Perforated bronze floor grate seeping green/yellow haze | Hallucination Powder Trap, Spore Pocket, Poisoned Lock, Steam Vents |
| (0,3) | `trap_electric_conduit` | Exposed copper Tesla-coil floor plate with scorch marks | Electric Latch Rune, Starstone Unchained Conduit, Engineworks hazards |
| (1,3) | `trap_flytrap_maw` | Carnivorous thorny botanical maw / tendril snare | Titanic Flytrap, Blind Tendril, Sporewild hazards |
| (2,3) | `trap_chest_lock` | Ornate ironbound chest/lockbox with subtle needle glint | Poisoned Lock, trapped caches & dungeon chests |
| (3,3) | `trap_disarmed_marker` | Jammed iron spike wedged through broken gears & faded rune | Disabled trap state (`hazardsDisabled` / successful Thievery Disable) |

---

### Sheet 2: `sheet_terrain_patches` — Environmental Hazards, Ground Decals & Spell Surfaces
- **Grid:** 4×4 (16 cells) | **Backdrop:** Pure White `#FFFFFF` | **Pipeline:** BFS Alpha Cutout (`multiply` option for `darkness_void_core`) | **Board Layer:** Ground Decal (below tokens)
- **Engine Hooks:** `battlefieldObjects.ts` (`Heft Crate` → `'Crate debris'`), `GridTile.terrain` (`difficult`, `greater_difficult`, `water`, `hazard`), `hazardKind: 'environmental'`, `DarknessZone`, terrain spells (`Grease`, `Web`, `Entangling Flora`).

| Cell (Col,Row) | Sprite ID | Visual Description | Campaign / Engine Coverage |
|---|---|---|---|
| (0,0) | `patch_crate_debris` | Splintered wooden crate planks & spilled packing straw | **Direct hook:** `dockhandHeftCrate.ts` (`label: 'Crate debris'`) |
| (1,0) | `patch_stone_rubble` | Broken flagstones, scree gravel & masonry chunks | Treacherous Scree, loose stone, shattered floor tiles |
| (2,0) | `patch_grease_slick` | Glossy iridescent dark-amber oil/grease puddle | `Grease` spell (Ezren/Lini rosters), slippery dock wash |
| (3,0) | `patch_webbing` | Dense tangled white-gray arachnid silk web strands | `Web` spell, Hampering Web, spider lair difficult terrain |
| (0,1) | `patch_entangling_vines` | Writhing thorny bramble vines & grasping roots | `Entangling Flora` / `Entangle` (Lini), brush & roots |
| (1,1) | `patch_green_slime` | Glistening emerald ooze puddle with caustic bubbles | Green Slime hazard, ooze trails |
| (2,1) | `patch_acid_pool` | Bright chartreuse corrosive acid splash with smoke wisps | Acid Splash / Alchemical acid hazards, Foundry runoff |
| (3,1) | `patch_poison_mold` | Velvety yellow-ochre and toxic spore-crust fungus patch | Yellow Mold, Poisonous Mold, Sporewild infected beds |
| (0,2) | `patch_lava_embers` | Cracked charred basalt fissure glowing with molten magma | Lava Flume Tube, Eternal Flame, Night of Ash burning ground |
| (1,2) | `patch_quicksand_mud` | Swirling tan-brown mud bog / sinking sand vortex | Quicksand hazard, flooded marsh & mire |
| (2,2) | `patch_flood_whirlpool` | Foaming dark-teal churning water eddy / surge current | Perilous Flash Flood, surge canals, flooded basins |
| (3,2) | `patch_frost_ice` | Jagged translucent blue-white sheet ice & rime spikes | Shattered Rime-Glass, icy slicks, cold spells |
| (0,3) | `patch_crystal_shards` | Glinting fractured quartz/amber glass shards | Vitrified Solar/Primal-Rift Glass, Prism Chime-Shards, Glass Wastes |
| (1,3) | `patch_planar_rift` | Jagged indigo-violet dimensional tear across floor | Planar Rift, Zero-Gravity Starstone Shear, Mirror Feedback Rift |
| (2,3) | `patch_darkness_void` | Swirling ink-black shadow sphere with faint indigo core | **`DarknessZone` (`spell.lightEffect === 'darkness'`)** — renders cleanly via `multiply` or alpha cutout! |
| (3,3) | `patch_fallen_remains` | Subtle top-down skull/crossed-gear ground marker | Optional defeated-enemy remains / lootable body tile |

---

### Sheet 3: `sheet_barriers_props` — Temporary Walls, Interactive Cover & Light Fixtures
- **Grid:** 4×4 (16 cells) | **Backdrop:** Pure White `#FFFFFF` | **Pipeline:** BFS Alpha Cutout | **Board Layer:** Mid Object Layer (cover/blocking)
- **Engine Hooks:** `GridTile.objectKind === 'crate'`, `GridTile.terrain === 'cover' | 'wall'`, `terrainModifications`, `encounter.lightSources` (185 authored fixtures), `Wall of Stone/Thorns/Ice`, Frontier defenses & Rust Belt arenas.

| Cell (Col,Row) | Sprite ID | Visual Description | Campaign / Engine Coverage |
|---|---|---|---|
| (0,0) | `prop_crate_liftable` | Intact reinforced wooden cargo crate (1-tile) | **Direct hook:** `GridTile.objectKind === 'crate'` (`Heft Crate`) |
| (1,0) | `prop_barrels_cover` | Cluster of banded wooden barrels & tied sacks | Stacked smuggler barrels & crates, dock/tavern cover |
| (2,0) | `prop_timber_barricade` | Sharpened log palisade / overturned timber barricade | Beyond the Frontier palisades, street barricades |
| (3,0) | `prop_steel_baffle` | Riveted angled steel blast-shield / iron scrap cover | Gunworks blast-baffles, Rust Belt Rumble scrap-yard cover |
| (0,1) | `prop_stone_pillar` | Fluted weathered stone column / temple pillar top | Temple colonnades, dungeon pillars, arena cover |
| (1,1) | `prop_boulder_slag` | Craggy dark rock boulder / vitrified slag outcrop | Mana Wastes slag boulders, cave cover |
| (2,1) | `prop_door_closed` | Heavy ironbound oak door slab (horizontal, rotatable 90°) | Dungeon doors, fortress gates, Slamming Door |
| (3,1) | `prop_door_broken` | Splintered breached doorframe & shattered planks | Broken doors, Siege breached barriers |
| (0,2) | `prop_portcullis_gate` | Heavy wrought-iron barred gate (horizontal, rotatable 90°) | Arena gates, dungeon locks, fortress portcullises |
| (1,2) | `wall_stone_segment` | Modular thick ashlar stone wall block (100% width, rotatable) | **`Wall of Stone`** spell (Lini, Starstone sessions 9/11/21) |
| (2,2) | `wall_thorns_segment` | Modular dense wall of tangled barbed briars (rotatable) | **`Wall of Thorns`** spell |
| (3,2) | `wall_ice_segment` | Modular jagged opaque glacial ice barrier (rotatable) | **`Wall of Ice`** spell |
| (0,3) | `light_brazier_lit` | Iron tripod brazier filled with glowing orange coals | Courtyard braziers, pitch-braziers, signal braziers |
| (1,3) | `light_campfire` | Ring of stones with crackling campfire logs | Raider campfire pits, wilderness camps |
| (2,3) | `light_lantern` | Warm glowing brass storm-lantern / hooded oil lamp | Quay storm-lanterns, mooring lamps, dropped bullseye/hooded lantern |
| (3,3) | `light_torch` | Burning pitch-wrapped wooden torch (sconce/ground) | Turret/archway torches, dropped lit torch |

---

### Sheet 4: `sheet_objectives_loot` — Generic Dropped Loot, Tactical Objectives & Puzzle Mechanisms
- **Grid:** 4×4 (16 cells) | **Backdrop:** Pure White `#FFFFFF` | **Pipeline:** BFS Alpha Cutout | **Board Layer:** Mid Object / Marker Layer
- **Engine Hooks:** `enterUnconscious()` dropped items (`carryState === 'dropped'`), `CombatObjective` (`useTacticalObjectives.ts`), all 12 *Fightin' 'Round the World* formats (`format-rules.json`), *Starstone* objectives, *World Beneath* puzzles, *Frontier* defenses.

| Cell (Col,Row) | Sprite ID | Visual Description | Campaign / Engine Coverage |
|---|---|---|---|
| (0,0) | `loot_bag` | Tied leather adventurer's loot pouch / satchel | **Default dropped item marker** + multi-item ground piles (`×N`) |
| (1,0) | `loot_weapon` | Generic steel sword resting on ground | Dropped `category === 'weapon'` (Disarm / Unconscious / Drop) |
| (2,0) | `loot_shield` | Generic iron-rimmed heater shield on ground | Dropped `category === 'shield'` |
| (3,0) | `loot_consumable` | Corked ruby/amber glass potion flask | Dropped `category === 'consumable'` (potions, elixirs, bombs) |
| (0,1) | `loot_relic` | Ornate gilded reliquary / glowing tournament idol | Dropped key/relic items & **`relic-scramble` loose relics** |
| (1,1) | `obj_beacon_marker` | Brass compass-star tactical objective medallion | Generic `CombatObjective` fallback (`interact_check`, `survive_rounds`) |
| (2,1) | `obj_banner_blue` | Cobalt-blue heraldic team war-banner on stand | **`capture-flag` & `territory`** (PC / Home team flag) |
| (3,1) | `obj_banner_red` | Crimson-red heraldic rival war-banner on stand | **`capture-flag` & `territory`** (Enemy / Rival team flag) |
| (0,2) | `obj_banner_neutral` | Unclaimed weathered ivory/brass banner pedestal | Neutral territory node / empty flag base |
| (1,2) | `obj_siege_target` | Fortified banded supply cache / warded siege crystal | **`siege` format target**, Frontier storehouse supplies |
| (2,2) | `obj_escort_cart` | Compact ironbound wooden supply/VIP cart | **`escort` objective**, convoy & caravan encounters |
| (3,2) | `obj_checkpoint_arch` | Glowing golden floor threshold / extraction stairs | **`hazard-course` checkpoints**, retreat/exit zones |
| (0,3) | `mech_arcane_prism` | Faceted Azlanti crystal tuning prism / harmonic pylon | Starstone harmonic pylons, tuning prisms, Aroden crystals, Glass Wastes prisms |
| (1,3) | `mech_valve_wheel` | Heavy bronze cistern pressure-valve / mainspring wheel | Starstone mainspring clutch, World Beneath pressure-locks & tide stations |
| (2,3) | `mech_lever_switch` | Industrial iron floor lever / rail track switchbox | World Beneath iron-roads freight switch, engineworks controls |
| (3,3) | `mech_altar_bell` | Ornate carved stone pedestal with bronze ritual bell | Procession altars, signal bells, counterweights, ritual focal points |

---

### Sheet 5: `sheet_magic_vfx_emissive` — Spell Orbs, Emissive Walls, Clouds & Persistent Aura Sigils
- **Grid:** 4×4 (16 cells) | **Backdrop:** **Pure Solid Black `#000000`** | **Pipeline:** CSS `mix-blend-mode: screen` (no chroma cutout!) | **Board Layer:** Emissive Spell Layer (above ground / under or over tokens)
- **Engine Hooks:** `resolveLegacySpellEnvironment.ts` (`Light` orb, `Summon`), `BoardEffectArea` (`Bless Aura`, `Bane Aura`), `Wall of Fire/Force/Wind`, `Mist` / `Obscuring Mist` / `Stinking Cloud` / `Smokestick`, sustained spell tokens (`Floating Flame`, `Spiritual Armament`, `Timber Sentinel`, `Sanctuary`, `Faerie Fire`).

| Cell (Col,Row) | Sprite ID | Visual Description | Campaign / Engine Coverage |
|---|---|---|---|
| (0,0) | `vfx_light_orb` | Floating warm-gold radiant sphere with soft star flare | **`Light` cantrip** (`spell.lightEffect` attached/stationary orb) |
| (1,0) | `vfx_floating_flame` | Swirling bright orange-gold sphere of roaring fire | **`Floating Flame` / `Flaming Sphere`** sustained spell token |
| (2,0) | `vfx_spiritual_weapon` | Translucent glowing cyan-gold spectral greatsword | **`Spiritual Armament` / `Spiritual Weapon`** sustained token |
| (3,0) | `vfx_timber_sentinel` | Luminous emerald-gold translucent spirit tree canopy | **`Timber Sentinel` / Protector Tree** (Kineticist/Primal) |
| (0,1) | `wall_fire_segment` | Blazing horizontal curtain of roaring fire (rotatable 90°) | **`Wall of Fire`** spell (Starstone Session 9) |
| (1,1) | `wall_force_segment` | Shimmering violet-cyan crystalline energy pane (rotatable 90°) | **`Wall of Force`** spell (Ezren, Starstone Session 21) |
| (2,1) | `wall_wind_segment` | Swirling translucent silver-white cyclone stream (rotatable 90°) | **`Wall of Wind`** spell (Starstone Sessions 9 & 10) |
| (3,1) | `vfx_starstone_conduit` | Crackling prismatic white-gold arcane energy core | Starstone triangulation rings, orrery cores, resonator beams |
| (0,2) | `cloud_obscuring_mist` | Billowing soft silver-white vapor cloud | **`Mist` / `Obscuring Mist`** (Fumbus, Alchemist, Fog clouds) |
| (1,2) | `cloud_toxic_miasma` | Sickly glowing lime-green noxious gas cloud | **`Stinking Cloud` / `Cloudkill`**, toxic spore clouds |
| (2,2) | `cloud_alchemical_smoke` | Swirling gray-amber ember-flecked smoke plume | **`Smokestick` / Smoke Ball** (Outfitter catalog, Alchemist) |
| (3,2) | `vfx_faerie_glitter` | Sparkling violet-gold magical dust & luminous motes | **`Faerie Fire` / `Revealing Light` / `Glitterdust`** |
| (0,3) | `aura_bless_sigil` | Golden radiant sun-ring runic floor circle | **`Bless Aura`** (`BoardEffectArea` origin sigil) |
| (1,3) | `aura_bane_sigil` | Crimson-and-violet thorny hex floor circle | **`Bane Aura`** (`BoardEffectArea` origin sigil) |
| (2,3) | `aura_ward_sigil` | Cool sapphire-cyan hexagonal protective ward ring | **`Sanctuary` / `Shield` / Protective Ward** emanations |
| (3,3) | `aura_summon_circle` | Glowing amethyst arcane conjuration glyph ring | **`Summon` spells** spawn anchor / teleportation pad |

---

## 4. Runtime Atlas Manifest & Rendering Contract (For Wiring Phase)

When generated, save the 5 sheets in `src/assets/images/battle_map/` (matching existing `src/assets/images/token_*.jpg` bundling) and expose a single typed manifest (e.g., `src/data/battleMapSpriteAtlas.ts`):

```ts
export type SpriteBlendMode = 'cutout' | 'screen' | 'multiply';
export type SpriteLayer = 'ground' | 'object' | 'emissive';

export interface SpriteSheetDef {
  id: 'traps_hazards' | 'terrain_patches' | 'barriers_props' | 'objectives_loot' | 'magic_vfx_emissive';
  src: string;
  cols: 4;
  rows: 4;
  blendMode: SpriteBlendMode;
  defaultLayer: SpriteLayer;
}

export interface BattleMapSpriteRef {
  sheetId: SpriteSheetDef['id'];
  col: 0 | 1 | 2 | 3;
  row: 0 | 1 | 2 | 3;
  layer?: SpriteLayer;
  blendMode?: SpriteBlendMode;
  rotatable?: boolean; // true for modular walls & doors (0° horizontal, 90° vertical)
}
```

### Slicing & Caching Strategy
- **Do NOT load 80 individual image files.** Load at most **5 sheet images**, slice each 4×4 sheet once on an offscreen `<canvas>` into a cached `Map<SpriteId, string>` (data URLs or `ImageBitmap`s):
  - Sheets 1–4 (`cutout`): slice each cell (`w/4 × h/4`), then run the existing 4-corner BFS white-backdrop remover from `src/lib/portraitRenderer.ts` per cell (fast, cached once per session).
  - `patch_darkness_void` (`multiply`): slice cell directly and render with `mix-blend-mode: multiply` (no cutout needed).
  - Sheet 5 (`screen`): slice cell directly (no white cutout!) and render with `mix-blend-mode: screen` + optional subtle CSS pulse/rotation animation for floating orbs and aura sigils.

---

## 5. Prompt Template Guidelines (When Ready to Generate)

- **Sheets 1–4 (Opaque Cutout):**
  > *"Game asset sprite sheet arranged in a strict uniform 4x4 grid (4 columns, 4 rows, 16 distinct RPG battle map props), top-down tabletop tactical perspective, richly painted dark fantasy Pathfinder illustration style with crisp dark ink outlines and upper-left lighting. Pure solid flat #FFFFFF white background, zero grid lines, zero text labels, zero borders, generous empty white padding around every single object so none touch cell edges. Row 1 (left to right): [4 items]. Row 2: [4 items]. Row 3: [4 items]. Row 4: [4 items]."*
- **Sheet 5 (Emissive Magic VFX):**
  > *"Game VFX sprite sheet arranged in a strict uniform 4x4 grid (4 columns, 4 rows, 16 distinct magical RPG spell effects), top-down tabletop tactical perspective, luminous painterly fantasy spell VFX. Pure solid pitch-black #000000 background for additive/screen blending, zero grid lines, zero text labels, zero borders, generous empty black padding around every effect so glow halos fade smoothly to pure black well before cell edges. Row 1 (left to right): [4 items]. Row 2: [4 items]. Row 3: [4 items]. Row 4: [4 items]."*
