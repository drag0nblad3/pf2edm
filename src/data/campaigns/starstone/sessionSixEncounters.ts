import {
  CombatEncounterData,
  GridTile,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';

const fogfenMarshMap = FUTURE_SESSION_BATTLEMAPS.fogfenMarshMap;
const otariReefMap = FUTURE_SESSION_BATTLEMAPS.otariReefMap;
const highTideReefMap = FUTURE_SESSION_BATTLEMAPS.highTideReefMap;

/**
 * 24x32 (3:4 portrait) High Tide Otari Reef Flooded Sea-Cave Mouth & Wrecked Sloop Flip-Mat.
 * Aligned to high_tide_reef artwork (24 columns x 32 rows).
 */
function buildHighTideReefFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // West & East sea-cavern limestone walls
  for (let y = 0; y <= 31; y++) {
    const westWallX = y <= 5 ? 6 : y <= 14 ? 4 : y <= 23 ? 3 : 4;
    for (let x = 0; x <= westWallX; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Barnacled Sea-Cave Wall' });
    }
    const eastWallX = y <= 5 ? 17 : y <= 16 ? 20 : y <= 22 ? 21 : 20;
    for (let x = eastWallX; x <= 23; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Barnacled Sea-Cave Wall' });
    }
  }
  // Southern cavern boundary ridge (y=30..31)
  for (let x = 0; x <= 23; x++) {
    add({ x, y: 30, terrain: 'wall', blocksLight: true, label: 'Cavern Back Wall' });
    add({ x, y: 31, terrain: 'wall', blocksLight: true, label: 'Cavern Back Wall' });
  }

  // Wrecked Pathfinder survey sloop deck & snapped mainmast spar (x=14..19, y=6..13)
  add({ x: 16, y: 11, terrain: 'cover', elevationFt: 2.5, blocksLight: false, label: 'Snapped Oak Mainmast & Boom' });
  add({ x: 15, y: 12, terrain: 'cover', elevationFt: 2.5, blocksLight: false, label: 'Tangled Sloop Rigging' });
  for (let x = 15; x <= 19; x++) {
    for (let y = 7; y <= 12; y++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Wrecked Survey Sloop Deck (+2.5 ft)' });
    }
  }

  // West & East jutting reef rock fingers (+2.5 ft walkable ledges framing the surge mouth)
  for (let x = 5; x <= 9; x++) {
    for (let y = 16; y <= 22; y++) {
      if (x === 9 && y >= 19) continue;
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Tidal Reef Rock Shelf (+2.5 ft)' });
    }
  }
  for (let x = 14; x <= 19; x++) {
    for (let y = 16; y <= 22; y++) {
      if (x === 14 && y >= 20) continue;
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Tidal Reef Rock Shelf (+2.5 ft)' });
    }
  }

  // Jagged reef boulders & glowing coral clusters (Cover)
  for (const [cx, cy, label] of [
    [7, 9, 'Jagged Reef Spire'], [8, 9, 'Jagged Reef Spire'],
    [14, 7, 'Reef Shoal Outcrop'], [14, 8, 'Reef Shoal Outcrop'],
    [5, 19, 'Bioluminescent Coral Cluster'],
    [19, 18, 'Bioluminescent Coral Cluster'],
    [10, 28, 'Cavern Boulder'], [11, 28, 'Cavern Boulder'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Churning high-tide ocean surge channel (Water, y=0..22)
  for (let y = 0; y <= 22; y++) {
    for (let x = 4; x <= 20; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'High-Tide Sea-Cave Surge Channel' });
    }
  }

  // Tidal shore pools & slick kelp boulders along the southern crescent beach (Difficult Terrain)
  for (const [dx, dy, label] of [
    [6, 24, 'Tidal Sand Pool'], [6, 25, 'Tidal Sand Pool'],
    [13, 25, 'Tidal Sand Pool'], [14, 25, 'Tidal Sand Pool'], [16, 26, 'Tidal Sand Pool'],
  ] as Array<[number, number, string]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label });
  }

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Otari Coast Fogfen Salt-Marsh & Sinking Boardwalk Flip-Mat.
 * Aligned to fogfen_marsh_battlemap artwork (24 columns x 32 rows).
 */
function buildFogfenMarshFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // West & east tidal marsh channels (deep brackish water)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 4; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Deep Fogfen Tidal Channel' });
    }
    for (let x = 19; x <= 23; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Sunken Salt-Marsh Slough' });
    }
  }

  // Central winding timber boardwalk elevated slightly above the bog (x=10..13, y=2..29)
  for (let y = 2; y <= 29; y++) {
    for (let x = 10; x <= 13; x++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Rotted Cedar Marsh Boardwalk (+2.5 ft)' });
    }
  }

  // Dense cypress roots, driftwood cairns & rotting skiff wrecks (Cover)
  for (const [cx, cy, label] of [
    [6, 8, 'Gnarled Cypress Stump'],
    [7, 8, 'Gnarled Cypress Stump'],
    [16, 10, 'Sunken Fishing Weir'],
    [17, 10, 'Sunken Fishing Weir'],
    [7, 19, 'Half-Buried Marsh Skiff'],
    [8, 19, 'Half-Buried Marsh Skiff'],
    [16, 22, 'Gozren Driftwood Totem Cairn'],
    [17, 22, 'Gozren Driftwood Totem Cairn'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Quagmire sedge, tangled mangrove roots & mudflats (Difficult Terrain)
  for (const [dx, dy] of [
    [6, 12], [7, 13], [8, 14], [15, 14], [16, 15], [17, 16],
    [6, 23], [7, 24], [15, 25], [16, 26], [8, 6], [15, 7],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', naturalTerrain: 'swamp', elevationFt: 0, label: 'Tangled Bog-Sedge & Sucking Mud' });
  }

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Otari Reef Tide-Locked Sea Cave & Wrecked Survey Sloop Flip-Mat.
 * Aligned to otari_reef_battlemap artwork (24 columns x 32 rows).
 */
function buildOtariReefCaveFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Outer cavern basalt walls (west x=0..2, east x=21..23, north recess y=0..2)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 2; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Sea-Cave Basalt Wall' });
    }
    for (let x = 21; x <= 23; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Sea-Cave Basalt Wall' });
    }
  }
  for (let x = 3; x <= 20; x++) {
    if (x >= 9 && x <= 14) continue; // North surge mouth
    add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'Sea-Cave Archway Wall' });
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Sea-Cave Archway Wall' });
  }

  // Central surging tide channel feeding from the north sea-arch (x=8..15, y=2..14)
  for (let y = 2; y <= 14; y++) {
    for (let x = 9; x <= 14; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Surging High-Tide Reef Channel' });
    }
  }

  // Elevated dry limestone sanctuary shelves where the crew & gear huddle (west x=3..6, y=16..24; east x=17..20, y=16..24)
  for (let y = 16; y <= 24; y++) {
    for (let x = 3; x <= 5; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, naturalStone: true, label: 'Dry Limestone Cavern Shelf (+5 ft)' });
    }
    for (let x = 18; x <= 20; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, naturalStone: true, label: 'Dry Limestone Cavern Shelf (+5 ft)' });
    }
  }

  // Razor-Coral Reef Spurs along the surge pool edge (Hazard!)
  for (const [hx, hy] of [
    [8, 9], [15, 9], [8, 13], [15, 13],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 22,
      hazardDamage: '2d6 slashing',
      label: 'Razor-Coral Reef Spur (Surge Cut)',
    });
  }

  // Listing wreckage of the Pathfinder survey sloop "Tide-Needle" & coral stalagmites (Cover)
  for (const [cx, cy, label] of [
    [6, 11, 'Shattered Survey Sloop Timber'],
    [7, 11, 'Shattered Survey Sloop Timber'],
    [16, 11, 'Snapped Mainmast & Sail-Boom'],
    [17, 11, 'Snapped Mainmast & Sail-Boom'],
    [7, 20, 'Bioluminescent Coral Pillar'],
    [16, 20, 'Bioluminescent Coral Pillar'],
    [11, 23, 'Waterlogged Survey Chart-Crate'],
    [12, 23, 'Waterlogged Survey Chart-Crate'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Slick barnacle rock & kelp beds (Difficult Terrain)
  for (const [dx, dy] of [
    [6, 15], [7, 16], [16, 15], [17, 16], [9, 17], [14, 17], [10, 26], [13, 26],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label: 'Barnacle-Slick Reef Floor & Kelp' });
  }

  return tiles;
}

/**
 * ENCOUNTER 1 (Marsh Trek — Moderate 80 XP for Level 6 Party, 3 foes, Ambush, BYPASSABLE via s6_marsh_bypass)
 * L6 Will-o'-Wisp (40 XP) + 2x L4 Mandragora (20 + 20 = 40 XP) = 80 XP
 */
const RAW_FOGFEN_AMBUSH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s6-fogfen-ambush',
  title: 'Fogfen Drift-Lights & Salt-Marsh Mandragoras',
  subtitle: 'Otari Coast · Fogfen Salt-Marsh Boardwalk (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  isAmbush: true,
  description:
    'A pale blue lantern-orb bobs just off the rotted cedar boardwalk, coaxing travelers into the sucking mud—while twin shrieking salt-marsh mandragoras burst from the tangled reed-hummocks on either flank as the hungry will-o’-wisp flares to feed on panic!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s6-marsh-1', x: 14, y: 12, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Sickly Blue Will-o’-Wisp Glow' },
    { id: 'ls-s6-marsh-2', x: 11, y: 24, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Party Storm-Lantern' },
  ],
  backgroundMapUrl: fogfenMarshMap,
  terrainTiles: buildFogfenMarshFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 26 },
    { x: 11, y: 26 },
    { x: 12, y: 26 },
    { x: 13, y: 26 },
  ],
  flagEffects: [
    {
      flag: 's6_wisp_pattern_read',
      description: 'Recognizing the drift-light’s fear-feeding aura grants the squad +2 Initiative and keeps panic at bay!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's6_gozren_blessing',
      description: 'Honoring the Gozren marsh-totems lulls the eastern mandragora back into the reeds (-20 XP, 60 XP Low Threat) and grants Blessed (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:KgJq51AeYrENo3Db',
      id: 's6-marsh-wisp-1',
      name: 'Fogfen Will-o’-Wisp',
      spawnX: 14,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.willOWisp,
      tokenColor: '#38bdf8',
      falseRecallFact: 'Will-o’-wisps are fragile fire elementals vulnerable to cold spells and completely unaffected by force missiles.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:V96EY8vLy7alnun9',
      id: 's6-marsh-mandragora-1',
      name: 'Fogfen Salt-Marsh Mandragora (West)',
      spawnX: 9,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.marshMandragora,
      tokenColor: '#15803d',
      falseRecallFact: 'Mandragoras are harmless root-fey that wither instantly when splashed with salt water.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:V96EY8vLy7alnun9',
      id: 's6-marsh-mandragora-2',
      name: 'Fogfen Salt-Marsh Mandragora (East)',
      spawnX: 14,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.marshMandragora,
      tokenColor: '#15803d',
      conditionalFlag: 's6_gozren_blessing',
      spawnOnlyIfFlag: false,
    }),
  ],
  lootDrops: [
    {
      name: 'Lesser Elixir of Life',
      gpValue: 30,
      description: 'Restores 3d6+6 HP and grants a +1 item bonus to saves against diseases and poisons for 10 minutes.',
    },
    { name: 'Lesser Elixir of Life', gpValue: 30, description: 'Second intact restorative from the surveyor’s cache.' },
    {
      name: 'Mire-Caked Silver Compass & Salvage Coin (45 gp)',
      gpValue: 45,
      description: 'Engraved Pathfinder pocket compass dropped by an earlier Fogfen scout, along with 45 gp in weathered silver.',
    },
  ],
};

/**
 * ENCOUNTER 2 (Sea Cave — High Moderate 100 XP Raiding Pack for Level 6 Party, 5 foes)
 * L7 Elite Sedacthy Speaker (60 XP) + 3x L2 Sedacthy Scout + L2 Crocodile (10 x 4 = 40 XP) = 100 XP
 * The speaker shelters behind the crocodile, swims with it and lets it take blows (Animal Shield, Swim Together, Speaker's Privilege).
 */
const RAW_SEA_DEVIL_CLAIM_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s6-sea-devil-claim',
  title: 'Sea-Devil Salvage Claimants',
  subtitle: 'Otari Reef · Tide-Locked Sea Cave (Moderate+ · 100 XP)',
  severity: 'Moderate',
  xpReward: 100,
  description:
    'A full raiding pack of fin-crested sedacthy crests the north surge channel, shrieking a harsh tide-claim over the wrecked Pathfinder survey sloop! Three darting reef scouts fan out across the wet rock ahead of their veteran trident-wielding speaker, who swims close beside a scarred saltwater crocodile.',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s6-cave-1', x: 7, y: 20, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Bioluminescent Coral Glow' },
    { id: 'ls-s6-cave-2', x: 16, y: 20, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Bioluminescent Coral Glow' },
  ],
  darknessZones: [
    { id: 'dz-s6-cave-north', x: 11, y: 4, radiusFt: 20, level: 'dark' },
  ],
  backgroundMapUrl: otariReefMap,
  terrainTiles: buildOtariReefCaveFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 24 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 15, y: 24 },
  ],
  flagEffects: [
    {
      flag: 's6_cave_echo_mapped',
      description: 'Your acoustic echo-mapping reveals the raiders’ approach through the surge channel—they start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  objectives: [
    {
      id: 'obj-s6-hold-ledge',
      kind: 'survive_rounds',
      title: 'Hold the Dry Ledge Against the Surge',
      description:
        'Hold the cavern floor through 3 full rounds so Corin’s survey crew can hoist the remaining rescue flare-crates onto the sanctuary shelf!',
      skills: ['athletics', 'intimidation'],
      dc: 21,
      requiredSuccesses: 3,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's6_ledge_held_clean',
      completionText: 'Corin’s crew hauls the last flare crate safely onto the high shelf and cheers your line—every Pathfinder gains Blessed (+1 attacks)!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:NAKHn3jzuaZTerir',
      id: 's6-reef-sedacthy-speaker',
      name: 'Sedacthy Reef-Speaker',
      template: 'elite',
      spawnX: 11,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seaDevilSpeaker,
      tokenColor: '#0f766e',
      falseRecallFact: 'Sedacthy speakers are deaf out of water and cannot coordinate attacks or use sonic cries.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:qRUezfNovWdrZtdt',
      id: 's6-reef-scout-1',
      name: 'Sedacthy Reef Scout (West)',
      spawnX: 9,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seaDevil,
      tokenColor: '#115e59',
      falseRecallFact: 'Sedacthy scouts never throw weapons and lose their balance immediately on dry stone.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:qRUezfNovWdrZtdt',
      id: 's6-reef-scout-2',
      name: 'Sedacthy Reef Scout (East)',
      spawnX: 14,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seaDevil,
      tokenColor: '#115e59',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:qRUezfNovWdrZtdt',
      id: 's6-reef-scout-3',
      name: 'Sedacthy Reef Scout (Vanguard Left)',
      spawnX: 10,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seaDevil,
      tokenColor: '#115e59',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:2rMLYkUR47ZCQMUg',
      id: 's6-reef-crocodile',
      name: "Reef-Speaker's Crocodile",
      spawnX: 12,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.riverDeinosuchus,
      tokenColor: '#3f6212',
      falseRecallFact: 'A crocodile trained by sedacthy lets go of its prey the moment it leaves the water.',
    }),
  ],
  lootDrops: [
    {
      name: '+1 Striking Trident',
      gpValue: 100,
      description: 'Salt-forged bronze reef trident etched with +1 Potency and Striking runes (2d8 piercing, thrown 20 ft).',
    },
    {
      name: 'Scroll of Water Walk (Rank 2)',
      gpValue: 30,
      description: 'Sealed in a waxed kelp-cylinder for reef extraction.',
    },
    {
      name: 'Coral-Inlaid Pearl Coffers (80 gp)',
      gpValue: 80,
      description: 'Plundered salvage coins and iridescent abalone shells collected by the sea-devils.',
    },
    {
      name: 'Scroll of Gust of Wind (Rank 1)',
      gpValue: 12,
      description: 'Sealed in a waxed kelp-cylinder for reef extraction.',
    },
  ],
};

/**
 * ENCOUNTER 3 (Climax — Severe 120 XP Solo Apex Boss for Level 6 Party, 1 foe)
 * L9 Elite Krooth (120 XP) = 120 XP
 */
const RAW_APEX_PREDATOR_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s6-apex-predator',
  title: 'High Tide: Apex Brine Reef Predator',
  subtitle: 'Otari Reef · Flooded Sea-Cave Mouth (Severe · 120 XP · Solo Boss)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'The spring tide roars through the sea-arch, churning the cavern into white foam—and riding the flood alone comes the undisputed sovereign of Otari’s reefs! Old Saltjaw, a colossal, scarred, iron-jawed apex krooth, lunges straight out of the surging channel with venomous thrashing tail!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s6-apex-1', x: 7, y: 20, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Glowing Reef Coral' },
    { id: 'ls-s6-apex-2', x: 16, y: 20, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Glowing Reef Coral' },
    { id: 'ls-s6-apex-3', x: 11, y: 27, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Corin’s Rescue Signal Flare' },
  ],
  backgroundMapUrl: highTideReefMap,
  terrainTiles: buildHighTideReefFlipMatTiles(),
  pcSpawns: [
    { x: 8, y: 25 },
    { x: 10, y: 27 },
    { x: 13, y: 27 },
    { x: 15, y: 25 },
  ],
  flagEffects: [
    {
      flag: 's6_corin_trusted',
      description: 'Corin Vance’s reef-channel flares blind the apex predator on entry (+2 Initiative for the squad)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's6_crew_rallied',
      description: 'The rescued survey crew’s steady drumbeat and Gozren sea-prayer bless your squad (+1 Blessed attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's6_wreck_rigged',
      description: 'Your rigged boom-lines snag the charging predator as it lunges—Old Saltjaw starts Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  objectives: [
    {
      id: 'obj-s6-boom-snare',
      kind: 'interact_check',
      title: 'Spring the Overhead Boom Snare',
      description:
        'Move adjacent to the snapped mainmast & sail-boom (16,11) and release its counterweight line before Round 4 to slam the oak spar across Old Saltjaw!',
      x: 16,
      y: 11,
      skills: ['acrobatics', 'athletics', 'crafting', 'survival'],
      dc: 21,
      actions: 1,
      requiredSuccesses: 1,
      maxRound: 4,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's6_boom_snare_sprung',
      completionText: 'The weighted oak boom swings down with a cracking splash, tangling Old Saltjaw in wet rigging and leaving the apex krooth Off-Guard!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:f15mNNhOT3aq66VQ',
      id: 's6-boss-reef-krooth',
      name: 'Old Saltjaw (Apex Brine Reef Krooth)',
      size: 'Huge',
      spawnX: 11,
      spawnY: 9,
      template: 'elite',
      portraitUrl: FULLBODY_TOKEN_ASSETS.kroothBeast,
      tokenColor: '#991b1b',
      falseRecallFact: 'Krooths are easily terrified by Intimidation checks and lack any tail reactions or venom.',
    }),
  ],
  lootDrops: [
    {
      name: 'Charm of Resistance (Cold)',
      equipmentSourceId: 'equipment:EkZVXMdtqTTgahiJ',
      gpValue: 245,
      description: 'Silver Azlanti dive-charm recovered from the krooth’s coral nest—grants Resistance 5 to cold damage.',
    },
    {
      name: 'Brass Hydrographic Sextant & Salvage Bounty (95 gp)',
      gpValue: 95,
      description: 'Recovered Society survey instruments plus a 95 gp Kortos maritime salvage bonus.',
    },
  ],
};

export const S6_FOGFEN_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_FOGFEN_AMBUSH_ENCOUNTER).encounter;
export const S6_SEA_DEVIL_CLAIM_ENCOUNTER = prepareEncounterTokens(RAW_SEA_DEVIL_CLAIM_ENCOUNTER).encounter;
export const S6_APEX_PREDATOR_ENCOUNTER = prepareEncounterTokens(RAW_APEX_PREDATOR_ENCOUNTER).encounter;
