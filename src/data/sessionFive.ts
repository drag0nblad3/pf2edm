import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../types/pf2e';
import { prepareEncounterTokens } from '../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from './tokenAssets';
import { instantiateCreature } from '../lib/bestiary';

const diobelDocksMap = FUTURE_SESSION_BATTLEMAPS.diobelDocksMap;
const diobelCoveMap = FUTURE_SESSION_BATTLEMAPS.diobelCoveMap;
const salvageBrigDeckMap = FUTURE_SESSION_BATTLEMAPS.salvageBrigDeckMap;

/**
 * 24x32 (3:4 portrait) Diobel Oyster-Wharf & Customs Slip Flip-Mat.
 * Aligned to diobel_docks_battlemap artwork (24 columns x 32 rows).
 */
function buildDiobelDocksFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // West harbor channel & flooded oyster-pen slips (x=0..4)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 3; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Diobel Harbor Slip (Brackish Water)' });
    }
    if (y >= 8 && y <= 14) {
      add({ x: 4, y, terrain: 'water', elevationFt: -2.5, label: 'Submerged Oyster-Pen Cage' });
    }
    if (y >= 21 && y <= 27) {
      add({ x: 4, y, terrain: 'water', elevationFt: -2.5, label: 'Tidal Mooring Basin' });
    }
  }

  // East customs-shed & pearl-house stone walls (x=21..23, doorways open y=10..12 & y=22..24)
  for (let y = 2; y <= 29; y++) {
    if ((y >= 10 && y <= 12) || (y >= 22 && y <= 24)) continue;
    add({ x: 21, y, terrain: 'wall', blocksLight: true, label: 'Bonded Customs Shed Wall' });
    add({ x: 22, y, terrain: 'wall', blocksLight: true, label: 'Bonded Customs Shed Wall' });
    add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'Bonded Customs Shed Wall' });
  }

  // Elevated loading crane & timber gantry (x=13..16, y=13..15)
  for (let x = 13; x <= 16; x++) {
    for (let y = 13; y <= 15; y++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Elevated Timber Cargo Gantry (+5 ft)' });
    }
  }

  // Stacked oyster-shell baskets, salt barrels & coiled mooring hawsers (Cover)
  for (const [cx, cy, label] of [
    [7, 9, 'Stacked Oyster-Basket Crate'],
    [8, 9, 'Stacked Oyster-Basket Crate'],
    [11, 18, 'Tarred Salt-Brine Barrels'],
    [12, 18, 'Tarred Salt-Brine Barrels'],
    [17, 7, 'Bonded Customs Cargo Stack'],
    [18, 7, 'Bonded Customs Cargo Stack'],
    [17, 24, 'Iron Mooring Bollard & Crates'],
    [18, 24, 'Iron Mooring Bollard & Crates'],
    [8, 25, 'Overturned Oyster Skiff'],
    [9, 25, 'Overturned Oyster Skiff'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Slick kelp, spilled brine & cracked planks (Difficult Terrain)
  for (const [dx, dy] of [
    [5, 11], [6, 12], [5, 22], [6, 23], [10, 14], [14, 19], [16, 17], [12, 7],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label: 'Brine-Slick Planks & Oyster Shells' });
  }

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Diobel Smuggler Cove & Signal Cliff Flip-Mat.
 * Aligned to diobel_cove_battlemap artwork (24 columns x 32 rows).
 */
function buildDiobelCoveFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // East sea-cliff bluffs (x=20..23)
  for (let y = 0; y <= 31; y++) {
    for (let x = 21; x <= 23; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Limestone Sea-Cliff Face' });
    }
    if (y >= 4 && y <= 10) {
      add({ x: 19, y, terrain: 'open', elevationFt: 5, label: 'Cliffside Signal Ledge (+5 ft)' });
      add({ x: 20, y, terrain: 'open', elevationFt: 5, label: 'Cliffside Signal Ledge (+5 ft)' });
    }
  }

  // West open cove surge & tidal channels (x=0..6, deeper pockets x=0..4)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 4; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Deep Cove Surge Channel' });
    }
    if ((y >= 6 && y <= 13) || (y >= 19 && y <= 26)) {
      add({ x: 5, y, terrain: 'water', elevationFt: -2.5, label: 'Tide-Pool Anchorage' });
      add({ x: 6, y, terrain: 'water', elevationFt: -2.5, label: 'Tide-Pool Anchorage' });
    }
  }

  // Smuggler jetty planks bridging over water (y=15..17, x=4..10)
  for (let x = 4; x <= 10; x++) {
    for (let y = 15; y <= 17; y++) {
      seen.delete(`${x},${y}`);
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Weathered Smuggler Jetty (+2.5 ft)' });
    }
  }

  // Sea-stacks, driftwood caches & smuggler ballast crates (Cover)
  for (const [cx, cy, label] of [
    [11, 8, 'Jagged Sea-Stack'],
    [12, 8, 'Jagged Sea-Stack'],
    [15, 13, 'Tarped Contraband Casks'],
    [16, 13, 'Tarped Contraband Casks'],
    [11, 22, 'Beached Longboat Hull'],
    [12, 22, 'Beached Longboat Hull'],
    [16, 25, 'Limestone Boulder Outcrop'],
    [17, 25, 'Limestone Boulder Outcrop'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Barnacle-crusted shingle & wet kelp (Difficult Terrain)
  for (const [dx, dy] of [
    [7, 10], [8, 11], [9, 12], [8, 20], [9, 21], [14, 18], [18, 16], [14, 6],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label: 'Barnacle Shingle & Kelp Drift' });
  }

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Salvage Brig "Gilded Barnacle" Boarding Deck Flip-Mat.
 * Aligned to salvage_brig_deck_battlemap artwork (24 columns x 32 rows).
 */
function buildSalvageBrigDeckFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Surrounding open sea around the brig hull (x=0..4 and x=19..23, plus bow/stern water)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 4; x++) {
      add({ x, y, terrain: 'water', elevationFt: -5, label: 'Midnight Inner Sea Swell' });
    }
    for (let x = 19; x <= 23; x++) {
      add({ x, y, terrain: 'water', elevationFt: -5, label: 'Midnight Inner Sea Swell' });
    }
  }
  for (let x = 5; x <= 18; x++) {
    add({ x, y: 0, terrain: 'water', elevationFt: -5, label: 'Midnight Inner Sea Swell' });
    add({ x, y: 31, terrain: 'water', elevationFt: -5, label: 'Midnight Inner Sea Swell' });
  }

  // Elevated Stern Quarterdeck (y=3..9, x=6..17) & Bow Forecastle (y=24..28, x=7..16)
  for (let y = 3; y <= 9; y++) {
    for (let x = 6; x <= 17; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Raised Stern Quarterdeck (+5 ft)' });
    }
  }
  for (let y = 24; y <= 28; y++) {
    for (let x = 7; x <= 16; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Raised Bow Forecastle (+5 ft)' });
    }
  }

  // Cracked Azlanti Tuning Prism Crate lashed midships (x=11..12, y=15..16) — Sonic Resonance Hazard!
  for (const [hx, hy] of [
    [11, 15], [12, 15], [11, 16], [12, 16],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 21,
      hazardDamage: '2d6 sonic',
      label: 'Cracked Azlanti Tuning Prism (Sonic Discharge)',
    });
  }

  // Mainmast, foremast, capstan, cargo hatch & rigging coils (Cover)
  for (const [cx, cy, label] of [
    [11, 11, 'Mainmast & Belaying Pins'],
    [12, 11, 'Mainmast & Belaying Pins'],
    [11, 21, 'Foremast & Salvage Boom'],
    [12, 21, 'Foremast & Salvage Boom'],
    [7, 14, 'Lashed Diving Bell'],
    [16, 14, 'Salvage Winch & Chain'],
    [7, 19, 'Gunwale Ballista Mount'],
    [16, 19, 'Coiled Hawser & Grappling Chest'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Wet sailcloth, rolling tackle & sea-spray slicks (Difficult Terrain)
  for (const [dx, dy] of [
    [8, 12], [15, 12], [9, 17], [14, 17], [8, 22], [15, 22],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label: 'Snagged Rigging & Sea-Spray Slick' });
  }

  return tiles;
}

/**
 * ENCOUNTER 1 (Hub Lead — Moderate 80 XP for Level 5 Party, 4 foes)
 * L4 Kelpie (30 XP) + L3 Brine Shark (20 XP) + 2x L2 Pirate (15 + 15 = 30 XP) = 80 XP
 */
const RAW_WHARF_SHAKEDOWN_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s5-wharf-shakedown',
  title: 'Oyster-Wharf Shakedown & Kelp-Pen Lure',
  subtitle: 'Diobel · Salt-Mist Oyster Slips (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Lanterns sway over slick oyster cages as two cutlass-wielding Diobel wharf pirates hem in the local divers along the timber gantry—while a green-haired kelpie uncoils beside the pilings and a chum-baited brine shark surges through the submerged oyster-pen cage!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s5-wharf-1', x: 9, y: 12, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Pier Oil Lantern' },
    { id: 'ls-s5-wharf-2', x: 14, y: 22, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Customs Shed Sconce' },
  ],
  backgroundMapUrl: diobelDocksMap,
  terrainTiles: buildDiobelDocksFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 28 },
    { x: 12, y: 28 },
    { x: 14, y: 28 },
    { x: 16, y: 28 },
  ],
  flagEffects: [
    {
      flag: 's5_gozreh_omen',
      description: 'Gozreh’s harbor shrine blessing calms the tide—driving the chum-baited brine shark back to deep water (-20 XP, 60 XP Low Threat) and granting Blessed (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's5_dock_cover_intact',
      description: 'Approaching under harbor cover catches the wharf raiders Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  objectives: [
    {
      id: 'obj-s5-wharf-morale',
      kind: 'morale_surrender',
      title: 'Break the Wharf Crew’s Nerve',
      description:
        'Once the raiders and oyster-pen beasts drop below 55% combined HP, demand the cutthroats’ surrender to end the brawl early without bloodshed.',
      skills: ['intimidation', 'diplomacy', 'deception'],
      dc: 20,
      actions: 1,
      unlockWhenEnemyHpPctBelow: 55,
      requiredSuccesses: 1,
      endsCombatOnComplete: true,
      setsFlagOnComplete: 's5_wharf_surrendered',
      completionText: 'The rattled wharf cutthroats toss down their cutlasses and bolt down the breakwater, leaving the divers free!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:QAa0xdLT9cBxw2zh',
      id: 's5-wharf-kelpie-1',
      name: 'Oyster-Pen Kelpie',
      spawnX: 5,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.feyStalker,
      tokenColor: '#15803d',
      falseRecallFact: 'Kelpies are mindless water oozes immune to mental effects and precision damage.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H7z7VHzlHlEFev1r',
      id: 's5-wharf-shark-1',
      name: 'Oyster-Pen Brine Shark',
      spawnX: 4,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brinePredator,
      tokenColor: '#0369a1',
      conditionalFlag: 's5_gozreh_omen',
      spawnOnlyIfFlag: false,
      falseRecallFact: 'Brine sharks are ordinary beasts vulnerable to mental fear effects and incapable of dragging prey under.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:55Hb1FTqRGtoGuJt',
      id: 's5-wharf-pirate-1',
      name: 'Diobel Wharf Cutthroat (Pier)',
      spawnX: 11,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dockBruiser,
      tokenColor: '#b45309',
      falseRecallFact: 'Diobel wharf cutthroats carry strictly blunt billy-clubs and cannot swing from rigging or threaten at range.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:55Hb1FTqRGtoGuJt',
      id: 's5-wharf-pirate-2',
      name: 'Diobel Wharf Cutthroat (Gantry)',
      spawnX: 15,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dockBruiser,
      tokenColor: '#b45309',
    }),
  ],
  lootDrops: [
    {
      name: 'Lesser Sea Touch Elixir',
      gpValue: 40,
      description: 'Grants a 20-foot Swim Speed and the ability to breathe underwater for 10 minutes.',
    },
    {
      name: 'Moderate Elixir of Life',
      gpValue: 30,
      description: 'Restores 3d6+6 HP and grants a +1 item bonus to saves against diseases and poisons for 10 minutes.',
    },
    {
      name: 'Diobel Wharf Coin-Purse (25 gp)',
      gpValue: 25,
      description: 'Stamped silver trade-bars and pearl chits skimming off Diobel harbor tolls.',
    },
  ],
};

/**
 * ENCOUNTER 2 (Hub Lead — Moderate 80 XP Solo Mini-Boss for Level 5 Party, BYPASSABLE via s5_baron_writ)
 * L7 Elite Halfling Smuggler (80 XP) = 80 XP
 */
const RAW_CUSTOMS_LOCKUP_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s5-customs-lockup',
  title: 'Bonded Customs Slip: The Prism Crate Manifest',
  subtitle: 'Diobel · Flooded Customs Lockup (Moderate · 80 XP · Solo Mini-Boss)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Inside the vaulted customs slip, a razor-sharp halfling Consortium mastermind guards the Azlanti prism transshipment ledger alone atop the raised timber gantry—spinning twin weighted daggers and daring anyone to cross the slick catwalk!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s5-cust-1', x: 14, y: 14, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Gantry Bullseye Lantern' },
    { id: 'ls-s5-cust-2', x: 19, y: 11, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Customs Doorway Torch' },
  ],
  backgroundMapUrl: diobelDocksMap,
  terrainTiles: buildDiobelDocksFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
    { x: 16, y: 27 },
  ],
  flagEffects: [
    {
      flag: 's5_cantina_bluff',
      description: 'Your false bosun shift-change order gives the squad +2 Initiative on the customs slip!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:GPRL88DEmTVn0jkY',
      id: 's5-customs-smuggler-1',
      name: 'Aspis Factor-Mastermind Pip',
      spawnX: 15,
      spawnY: 14,
      template: 'elite',
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisAssassin,
      tokenColor: '#b45309',
      falseRecallFact: 'Halfling smugglers rely exclusively on crossbows and lack any precision sneak-attack training in melee.',
    }),
  ],
  lootDrops: [
    {
      name: '+1 Armor Potency Rune (Transfer Runestone)',
      gpValue: 160,
      description: 'Fundamental armor rune etched onto an oyster-shell runestone—grants +1 item bonus to AC when etched at the Rune Forge.',
    },
    {
      name: 'Scroll of Water Breathing (Rank 2)',
      gpValue: 12,
      description: 'Primal/Arcane scroll enabling up to five allies to breathe beneath the tide for an hour.',
    },
    {
      name: 'Bonded Silver Bullion (35 gp)',
      gpValue: 35,
      description: 'Stamped Kortos customs bars confiscated from the Aspis smuggling locker.',
    },
  ],
};

/**
 * ENCOUNTER 3 (Phase II — Moderate 80 XP for Level 5 Party, Ambush)
 * L5 Living Waterfall (40 XP) + 2x L3 Brine Shark (20 + 20 = 40 XP) = 80 XP
 */
const RAW_COVE_AMBUSH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s5-cove-ambush',
  title: 'Smuggler Cove Tide-Ambush',
  subtitle: 'Diobel Coast · Limestone Surge Cove (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  isAmbush: true,
  description:
    'Half-submerged Azlanti prism runoff has awakened the cove’s own surf! A towering living waterfall surges up from the cliffside tide-pool, flanked by two shimmering brine sharks darting through the midnight swell around the smuggler jetty.',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s5-cove-1', x: 10, y: 16, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Jetty Pitch-Brazier' },
    { id: 'ls-s5-cove-2', x: 19, y: 7, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Cliff Signal Lantern' },
  ],
  backgroundMapUrl: diobelCoveMap,
  terrainTiles: buildDiobelCoveFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
    { x: 15, y: 26 },
  ],
  flagEffects: [
    {
      flag: 's5_chase_won',
      description: 'Outrunning the oyster-flat skiffs gives your squad +2 Initiative against the cove tide-ambush!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's5_gozreh_omen',
      description: 'Gozreh’s sea-blessing steadies your strikes against the surging tide (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:1AZoRkLec47xrTqY',
      id: 's5-cove-waterfall-1',
      name: 'Prism-Stirred Living Waterfall',
      spawnX: 9,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arcaneElemental,
      tokenColor: '#0284c7',
      falseRecallFact: 'Living waterfalls take double damage from fire spells and shatter immediately when struck by lightning.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H7z7VHzlHlEFev1r',
      id: 's5-cove-shark-1',
      name: 'Cove Brine Shark (North)',
      spawnX: 5,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brinePredator,
      tokenColor: '#0369a1',
      falseRecallFact: 'Brine sharks cannot leave water deeper than 10 feet and flee from loud sonic thunder.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H7z7VHzlHlEFev1r',
      id: 's5-cove-shark-2',
      name: 'Cove Brine Shark (South)',
      spawnX: 5,
      spawnY: 20,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brinePredator,
      tokenColor: '#0369a1',
    }),
  ],
  lootDrops: [
    {
      name: 'Goggles of Night (Level 5 Permanent)',
      gpValue: 150,
      description: 'Grants darkvision (or extends it) and a +1 item bonus to Perception checks involving sight.',
    },
    {
      name: 'Moderate Frost Vial (x2)',
      gpValue: 20,
      description: 'Alchemical cold bombs dealing 2d6 cold damage, 2 splash, and imposing a -10 ft speed penalty.',
    },
    {
      name: 'Salvaged Black-Pearl Pouch (35 gp)',
      gpValue: 35,
      description: 'Lustrous Kortos oyster pearls recovered from a sunken smuggler net.',
    },
  ],
};

/**
 * ENCOUNTER 4 (Phase II — Moderate 80 XP for Level 5 Party, BYPASSABLE via s5_cove_bypass_ready)
 * L5 Sniper (40 XP) + L5 Giant Moray Eel (40 XP) = 80 XP
 */
const RAW_COVE_PICKET_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s5-cove-picket',
  title: 'Signal Cliff Picket & Anchorage Channel',
  subtitle: 'Diobel Coast · Smuggler Signal Ledge (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Perched on the elevated limestone signal ledge, an Aspis marksman sights down an iron-stocked arquebus over the cove jetty while a massive, chum-fed moray eel lunges out of the anchorage channel to drag boarders beneath the pier!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s5-picket-1', x: 19, y: 7, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Shutter-Lantern Beacon' },
    { id: 'ls-s5-picket-2', x: 8, y: 16, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Jetty Mooring Lamp' },
  ],
  backgroundMapUrl: diobelCoveMap,
  terrainTiles: buildDiobelCoveFlipMatTiles(),
  pcSpawns: [
    { x: 11, y: 26 },
    { x: 13, y: 26 },
    { x: 15, y: 26 },
    { x: 14, y: 28 },
  ],
  flagEffects: [
    {
      flag: 's5_semaphore_code',
      description: 'Knowing the Aspis lantern-shutter pattern catches the cliff picket Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:liMzj39g48s8ZtIf',
      id: 's5-picket-sniper-1',
      name: 'Aspis Signal-Cliff Sniper',
      spawnX: 19,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisCrossbowman,
      tokenColor: '#991b1b',
      falseRecallFact: 'Aspis cliff snipers fire purely silent darts that deal nonlethal poison damage rather than concussive force.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:WamGnH8v0QHz8NFr',
      id: 's5-picket-eel-1',
      name: 'Chum-Fed Giant Moray Eel',
      spawnX: 6,
      spawnY: 19,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brinePredator,
      tokenColor: '#065f46',
      falseRecallFact: 'Giant moray eels have venomous bites but cannot grapple or swallow Medium-sized prey whole.',
    }),
  ],
  lootDrops: [
    {
      name: 'Moderate Ghost Charge & Alchemical Oil Set',
      gpValue: 35,
      description: 'Two alchemical flasks packed in waterproof oilskin.',
    },
    {
      name: 'Signal-Officer’s Brass Spyglass & Coin (30 gp)',
      gpValue: 30,
      description: 'Etched maritime spyglass plus 30 gp in Aspis bronze-badge hazard pay.',
    },
  ],
};

/**
 * ENCOUNTER 5 (Phase III Climax — Severe 120 XP Naval Boarding Brawl for Level 5 Party, 5 foes)
 * L6 Ship Captain (60 XP) + L4 Weak Watchmage (30 XP) + 3x L1 Guard Boarding Deckhands (10 + 10 + 10 = 30 XP) = 120 XP
 */
const RAW_GILDED_BARNACLE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s5-gilded-barnacle',
  title: 'Boarding the Gilded Barnacle: The Cracked Tuning Prism',
  subtitle: 'Diobel Anchorage · Salvage Brig Main & Quarterdeck (Severe · 120 XP)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Grappling hooks bite into the rail of the Aspis salvage brig "Gilded Barnacle"! Amidships, a cracked Azlanti tuning prism hums inside a salt-crusted iron cage, pulsing waves of sonic static across the wet deck as three armed boarding deckhands charge the waist. On the raised stern quarterdeck, Captain Merek Varnish draws twin boarding sabers beside Consortium Tide Arcanist Veyra!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s5-brig-1', x: 11, y: 15, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Cracked Azlanti Tuning Prism' },
    { id: 'ls-s5-brig-2', x: 11, y: 5, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Stern Quarterdeck Binnacle Lamp' },
    { id: 'ls-s5-brig-3', x: 11, y: 26, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Forecastle Bow Lantern' },
  ],
  backgroundMapUrl: salvageBrigDeckMap,
  terrainTiles: buildSalvageBrigDeckFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 26 },
    { x: 11, y: 26 },
    { x: 13, y: 26 },
    { x: 14, y: 25 },
  ],
  flagEffects: [
    {
      flag: 's5_crew_divided',
      description: 'Rumors planted at the Barnacle & Bell rattled Captain Varnish’s crew—the enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's5_prism_attuned',
      description: 'Your occult harmonic dampening steadies your footing (+2 Initiative on the boarding deck)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's5_cove_bypass_ready',
      description: 'Slipping past the cove picket unnoticed lets you board with Gozreh’s wind at your backs (+1 Blessed attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  objectives: [
    {
      id: 'obj-s5-stabilize-prism',
      kind: 'interact_check',
      title: 'Stabilize the Cracked Tuning Prism',
      description:
        'Move adjacent to the humming prism cage amidships (11,15) and dampen its sonic fracture twice before Round 5 to neutralize all deck hazards and claim a crystal sliver.',
      x: 11,
      y: 15,
      skills: ['arcana', 'crafting', 'occultism', 'thievery'],
      dc: 21,
      actions: 1,
      requiredSuccesses: 2,
      maxRound: 5,
      tacticalReward: 'disable_hazards',
      setsFlagOnComplete: 's5_prism_stabilized_midfight',
      bonusLoot: {
        name: 'Resonant Azlanti Prism Sliver',
        gpValue: 30,
        description: 'A thumb-sized crystal shard humming with clean harmonic resonance.',
      },
      completionText: 'The cracked prism’s jagged static smooths into a pure sea-blue chime—all sonic deck hazards neutralize immediately!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:bMKM6SKTBN8M4I8K',
      id: 's5-boss-captain-varnish',
      name: 'Captain Merek Varnish (Aspis Corsair)',
      spawnX: 11,
      spawnY: 6,
      portraitUrl: FULLBODY_TOKEN_ASSETS.salvageCaptain,
      tokenColor: '#9f1239',
      falseRecallFact: 'Captain Varnish fights solely with two-handed boarding pikes and can never disarm opponents.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:SK7BA4K7ALWtfNBe',
      id: 's5-boss-tide-arcanist',
      name: 'Tide Arcanist Veyra',
      spawnX: 14,
      spawnY: 7,
      template: 'weak',
      portraitUrl: FULLBODY_TOKEN_ASSETS.tideArcanist,
      tokenColor: '#1d4ed8',
      falseRecallFact: 'Consortium tide arcanists cannot fight in melee and lose their spells if a target moves adjacent.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
      id: 's5-boss-deckhand-1',
      name: 'Gilded Barnacle Deckhand (Port)',
      spawnX: 9,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dockBruiser,
      tokenColor: '#64748b',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
      id: 's5-boss-deckhand-2',
      name: 'Gilded Barnacle Deckhand (Starboard)',
      spawnX: 14,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dockBruiser,
      tokenColor: '#64748b',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
      id: 's5-boss-deckhand-3',
      name: 'Gilded Barnacle Deckhand (Waist)',
      spawnX: 10,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dockBruiser,
      tokenColor: '#64748b',
    }),
  ],
  lootDrops: [
    {
      name: 'Ring of the Ram (Level 6 Permanent)',
      gpValue: 220,
      description: 'Invested iron ram-head ring that blasts foes with telekinetic force damage and shoves them across decks.',
    },
    {
      name: '+1 Striking Boarding Cutlass',
      gpValue: 100,
      description: 'Well-balanced Aspis officer’s saber etched with +1 Potency and Striking runes (2d6 slashing).',
    },
    {
      name: 'Gilded Barnacle Prize Chest (55 gp)',
      gpValue: 55,
      description: 'Gold Chelish sails, Absalom bullion, and Consortium salvage warrants bound for Escadar.',
    },
  ],
};

export const S5_WHARF_SHAKEDOWN_ENCOUNTER = prepareEncounterTokens(RAW_WHARF_SHAKEDOWN_ENCOUNTER).encounter;
export const S5_CUSTOMS_LOCKUP_ENCOUNTER = prepareEncounterTokens(RAW_CUSTOMS_LOCKUP_ENCOUNTER).encounter;
export const S5_COVE_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_COVE_AMBUSH_ENCOUNTER).encounter;
export const S5_COVE_PICKET_ENCOUNTER = prepareEncounterTokens(RAW_COVE_PICKET_ENCOUNTER).encounter;
export const S5_GILDED_BARNACLE_ENCOUNTER = prepareEncounterTokens(RAW_GILDED_BARNACLE_ENCOUNTER).encounter;

const S5_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s5-otari-buoy',
    title: 'The Missing Otari Survey Sloop',
    hintText: 'A battered Pathfinder distress buoy from the Fogfen Reefs washed into Diobel’s oyster-nets—Hydrographer Corin Vance is overdue off Otari.',
    originSession: 5,
    status: 'seeded',
    triggerFlag: 's5_otari_buoy_clue',
  },
  {
    id: 'seed-s5-aroden-coordinates',
    title: 'Resonance Coordinates: Aroden’s Arch',
    hintText: 'The cracked Azlanti tuning prism aboard the Gilded Barnacle hums in sympathy with a submerged beacon beneath the ruined Arch of Aroden.',
    originSession: 5,
    status: 'seeded',
    triggerFlag: 's5_aroden_arch_coords',
  },
  {
    id: 'seed-s5-escadar-relay',
    title: 'Escadar Semaphore Cipher-Slip',
    hintText: 'Varnish’s prize chest hides a salt-stained Escadar naval semaphore schedule signed with a split-astrolabe wax stamp.',
    originSession: 5,
    status: 'seeded',
    triggerFlag: 's5_escadar_cipher_found',
  },
];

export const INITIAL_SESSION_FIVE: SessionModule = {
  id: 'session-05-shadows-over-diobel',
  schemaVersion: 4,
  sessionNumber: 5,
  title: 'Shadows Over Diobel',
  subtitle: 'Act II, Chapter 1 · Maritime Intrigue, Smuggler Coves & Naval Boarding (Level 5 → 6)',
  golarionRegion: 'Diobel · Western Coast of the Isle of Kortos',
  levelRange: { min: 5, max: 5 },
  subtierSplit: 6,
  advancementXp: 1000,
  downtimeDays: 7,
  ventureCaptain: 'Venture-Captain Calisro Benarry',
  summary:
    'Leaving Absalom’s walls behind, the squad sails west with Venture-Captain Calisro Benarry to Diobel’s fog-drenched oyster-baron docks. Navigate undercover tavern bluffs, a high-stakes pearl-house salon, a midnight skiff chase across the oyster flats, and elemental smuggler coves before boarding the Aspis salvage brig "Gilded Barnacle" to seize its cracked Azlanti tuning prism.',
  continuityNotes:
    'Opens Act II: Ports of the Starstone Isle. Follows directly from the Diobel manifest recovered in Session 4, advances the squad a full level (1,000 XP, Level 5 → 6), and unlocks both Session 6 (The Cartographer’s Reef) and Session 7 (The Sunken Beacon of Aroden’s Arch).',
  foreshadowingSeeds: S5_SEEDS,
  alternateRoutes: [
    {
      fromNodeId: 'node-s5-wharf-hub',
      defaultTargetId: 'node-s5-bonded-customs',
      targetNodeId: 'node-s5-customs-walkin',
      requiresFlag: 's5_baron_writ',
      label: 'Present Lady Varn’s Oyster-Baron Seal (Bypass Lockup Fight)',
    },
    {
      fromNodeId: 'node-s5-cove-approach',
      defaultTargetId: 'node-s5-cove-picket',
      targetNodeId: 'node-s5-cove-slipped-past',
      requiresFlag: 's5_cove_bypass_ready',
      label: 'Flash the Forged Aspis Semaphore Code (Bypass Cliff Picket)',
    },
  ],
  reflectionQuestions: [
    {
      id: 'rq-s5-prism-custody',
      priority: 100,
      requiresFlag: 'choice:s5_prism_custody:horizon_hunters',
      question:
        'You entrusted the cracked Azlanti prism to Calisro Benarry’s Horizon Hunters to hunt the next node immediately. What risk do you accept by moving faster than the Lodge’s scholars can study it?',
      dmNote: 'Connects Session 5 custody choice to Aroden’s Arch in Session 7.',
    },
    {
      id: 'rq-s5-prism-archive',
      priority: 95,
      requiresFlag: 'choice:s5_prism_custody:grand_archive',
      question:
        'You sealed the cracked tuning prism for Grand Archive inspection before chasing the next coordinate. What answer do you most hope the scholars uncover inside its fractures?',
      dmNote: 'Rewards Grand Archive alignment heading into Session 6–7.',
    },
    {
      id: 'rq-s5-default',
      priority: 10,
      question:
        'Diobel runs on oyster-baron bargains, smuggler lamps, and sea-superstition rather than Absalom’s writs. How did your character adapt to working beyond the Grand Lodge’s walls?',
      dmNote: 'Opens Act II maritime character voice.',
    },
  ],
  startNodeId: 'node-s5-sea-arrival',
  authoredBy: 'builtin',
  createdAt: '2026-04-12T00:00:00.000Z',
  nodes: {
    // 1. SEA ARRIVAL & UNDERCOVER ENTRY (Exploration, Travel Time, Exclusive Approach, Utility Spells, Underused Skills!)
    'node-s5-sea-arrival': {
      id: 'node-s5-sea-arrival',
      type: 'exploration',
      title: 'Salt-Mist Landfall: Slipping Into Diobel Harbor',
      location: 'Western Kortos Coast · Approach to Diobel Docks',
      backdropUrl: diobelDocksMap,
      travelMinutes: 240,
      allowExplorationActivityPick: true,
      narration:
        'Four hours under a brisk westerly bring Venture-Captain Calisro Benarry’s cutter "Wave-Chaser" within sight of Diobel’s timber breakwaters. Aspis harbor lookouts watch every incoming vessel from the oyster-weighing piers. Choose ONE cover approach to land unnoticed, and inspect the harbor signs before meeting Calisro below deck.',
      requiredAttemptGroups: ['s5-dock-entry'],
      minHotspotsRequired: 2,
      minHotspotsHint: 'Choose a harbor landing approach and investigate at least one coastal omen before meeting Calisro.',
      hotspots: [
        {
          id: 'hs-s5-entry-disguise',
          exclusiveGroup: 's5-dock-entry',
          label: 'Bluff the Harbor Bailiff as Pearl-Buyers (Deception / Illusory Disguise)',
          description: 'Forge Chelish oyster-merchant credentials and fast-talk the pier tallyman while docking.',
          skill: 'deception',
          dc: 20,
          alternateLore: { names: ['Mercantile', 'Sailing'], dc: 18 },
          utilitySpell: { names: ['Illusory Disguise', 'Charm'], minRank: 1, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's5_dock_cover_intact',
          outcomes: {
            criticalSuccess:
              'The tallyman waves your cutter straight to a quiet private slip and mutters that the "Gilded Barnacle" shifts anchorage at midnight!',
            success:
              'Your salt-stained pearl-buyer papers pass inspection without tipping off the Aspis dock lookouts.',
            failure:
              'The bailiff stamps your docking slip grudgingly, leaving a runner eyeing your gear from the breakwater.',
          },
        },
        {
          id: 'hs-s5-entry-shanty',
          exclusiveGroup: 's5-dock-entry',
          label: 'Stage a Boisterous Sailors’ Chanty Diversion (Performance)',
          description: 'Lead a rollicking Kortos wharf-song from the foredeck so the bailiffs look at the singers instead of your gear crates.',
          skill: 'performance',
          dc: 20,
          alternateLore: { names: ['Sailing', 'Piracy', 'Alcohol'], dc: 18 },
          setFlagOnSuccess: 's5_dock_cover_intact',
          outcomes: {
            criticalSuccess:
              'Half the dockhands clap along while Calisro’s crew unloads your gear untouched—and a grinning oyster-shucker tips you off about the customs shed!',
            success:
              'Your tavern-ready harmonies draw every eye to the bow while your weapons slip safely ashore.',
            failure:
              'A sour chorus earns jeers from the pier, and two dock-enforcers note your faces as you step off the gangplank.',
          },
        },
        {
          id: 'hs-s5-entry-rigging',
          exclusiveGroup: 's5-dock-entry',
          label: 'Drop Overside & Balance Along the Sea-Wall Pilings (Acrobatics / Invisibility)',
          description: 'Vault quietly onto the barnacle-slick low-tide pilings beneath the wharf planks out of sight of the tollhouse.',
          skill: 'acrobatics',
          dc: 20,
          utilitySpell: { names: ['Invisibility', 'Water Walk', 'Water Breathing'], minRank: 2, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's5_dock_cover_intact',
          outcomes: {
            criticalSuccess:
              'You glide across the wet pilings like harbor gulls, emerging inside the wharf shadow completely unseen!',
            success:
              'Nimble footwork carries the squad ashore beneath the tollhouse without a splash.',
            failure:
              'A loose barnacle sends a clatter into the water; you make shore dry, but the pier guards stay alert.',
          },
        },
        {
          id: 'hs-s5-gozreh-shrine',
          label: 'Read the Driftwood Shrine of Gozreh on the Breakwater (Religion)',
          description: 'Offer a brass obol and interpret the tide-ribbons knotted by Diobel’s pearl divers.',
          skill: 'religion',
          dc: 19,
          alternateLore: { names: ['Gozreh', 'Ocean', 'Fishing'], dc: 17 },
          setFlagOnSuccess: 's5_gozreh_omen',
          noticesSeedId: 'seed-s5-otari-buoy',
          outcomes: {
            criticalSuccess:
              'The tide-ribbons warn of an unnatural harmonic undertow in Smuggler’s Cove—and tangled beneath the shrine sits a battered Pathfinder distress buoy stamped "TIDE-NEEDLE · OTARI"!',
            success:
              'Gozreh’s wind-omens steady your nerves for the night’s tide, and you spot a drifting Pathfinder distress buoy snagged near the reef stones.',
            failure:
              'Salt spray blurs the knotted charms, though the sea breeze still carries an eerie metallic hum from the cove.',
          },
        },
        {
          id: 'hs-s5-prism-hum',
          label: 'Sense the Harmonic Undertow in the Harbor Swell (Occultism)',
          description: 'Dip a brass compass needle into the harbor chop to gauge the distance and resonance of the stolen tuning prism.',
          skill: 'occultism',
          dc: 20,
          alternateLore: { names: ['Azlanti', 'Engineering'], dc: 18 },
          setFlagOnSuccess: 's5_prism_attuned',
          outcomes: {
            criticalSuccess:
              'Your compass needle vibrates at a steady fifth—confirming the prism is cracked and actively discharging sonic ripples every twelve seconds!',
            success:
              'You lock onto the tuning prism’s faint harmonic thrum drifting in from the western sea-cove.',
            failure:
              'The iron hulls in Diobel harbor scramble the compass reading.',
          },
        },
      ],
      nextNodeId: 'node-s5-calisro-briefing',
      nextLabel: 'Meet Venture-Captain Calisro Benarry Aboard the Wave-Chaser',
    },

    // 2. BRIEFING CONVERSATION WITH CALISRO BENARRY
    'node-s5-calisro-briefing': {
      id: 'node-s5-calisro-briefing',
      type: 'conversation',
      title: 'Chart-Table Briefing: The Gilded Barnacle',
      location: 'Diobel Harbor · Cabin of the Wave-Chaser',
      backdropUrl: diobelDocksMap,
      npcId: 'npc-calisro',
      introNarration:
        'Venture-Captain Calisro Benarry unrolls a salt-curled chart of Diobel’s oyster-baron docks and western limestone coves, weighting the corners with brass belaying pins.',
      startTurnId: 'turn-s5-calisro-open',
      returnNodeId: 'node-s5-wharf-hub',
      nextNodeId: 'node-s5-wharf-hub',
      restAvailability: 'full',
      restReason: 'Safe cabin aboard the Wave-Chaser — rest or adjust preparations before hitting Diobel’s wharves.',
      turns: {
        'turn-s5-calisro-open': {
          id: 'turn-s5-calisro-open',
          speakerName: 'Venture-Captain Calisro Benarry',
          speakerRole: 'Horizon Hunters Faction Leader',
          text:
            '“Welcome to Diobel, agents—where the oyster-barons outvote the town council and half the harbor lanterns signal smugglers! Your Cairnlands manifest paid off: the Aspis salvage brig Gilded Barnacle slipped into the western sea-cove at dusk to load a cracked Azlanti tuning prism before the midnight ebb. We have three bells before high slack to cut their support ashore and find their cove channel.”',
          isTopicHub: true,
          hubPrompt: 'Ask Calisro about Diobel’s factions, the salvage brig, or the Kortos coast before hitting the wharves:',
          options: [
            {
              id: 'opt-s5-cal-baron',
              label: '“Who controls the bonded customs piers here—and can she be turned?”',
              topicTag: 'Oyster-Baroness',
              stayOnTurn: true,
              outcomes: {
                success:
                  'Calisro grins wickedly. “Lady Marissa Varn, richest oyster-baron on the west wharf. She doesn’t love the Aspis Consortium—she just hates losing cargo tolls. Impress her at her Pearl-House Salon and she’ll sign a customs seal that walks you straight past the lockup guards.”',
              },
            },
            {
              id: 'opt-s5-cal-captain',
              label: '“What do we know about the brig’s captain and crew?”',
              topicTag: 'Gilded Barnacle',
              stayOnTurn: true,
              skill: 'intimidation',
              dc: 19,
              outcomes: {
                success:
                  '“Captain Merek Varnish—an ex-Chelish privateer who rules by fear, backed by a Consortium tide arcanist named Veyra. His deckhands drink at the Barnacle & Bell cantina before midnight watch; rattle them or bluff their bosun and they’ll hesitate when we swing aboard.”',
                failure:
                  '“Captain Merek Varnish commands her—fast with twin cutlasses and backed by an Aspis mage. Don’t let him pin you on the low waist while he holds the quarterdeck.”',
              },
            },
            {
              id: 'opt-s5-cal-buoy',
              label: '“We spotted a Pathfinder distress buoy stamped TIDE-NEEDLE from Otari—know her?”',
              topicTag: 'Otari Distress Buoy',
              requiresFlag: 's5_otari_buoy_clue',
              stayOnTurn: true,
              noticesSeedId: 'seed-s5-otari-buoy',
              outcomes: {
                success:
                  'Calisro’s grin fades into steel concern. “Hydrographer Corin Vance’s survey sloop! He’s carrying the only soundings of the sunken Arch of Aroden. Finish the Gilded Barnacle tonight, and we’ll sail south to Fogfen Reef first thing after leave to pull him out!”',
              },
            },
            {
              id: 'opt-s5-cal-launch',
              label: '“We have three bells before ebb tide—let’s hit Diobel’s wharves.”',
              concludesConversation: true,
              outcomes: {
                success:
                  'Calisro hands you a hooded brass signal lamp. “Two quick flashes from the sea-wall when you’re ready for the skiffs. Go shake Diobel’s foundations!”',
              },
            },
          ],
        },
      },
    },

    // 3. DIOBEL WHARVES INVESTIGATION HUB (4 Distinct Leads, Pick 2-3 Before Ebb Tide!)
    'node-s5-wharf-hub': {
      id: 'node-s5-wharf-hub',
      type: 'hub',
      title: 'Diobel’s Oyster-Baron Docks (Three Bells to Ebb Tide)',
      location: 'Diobel · Western Wharves & Pearl-House Row',
      backdropUrl: diobelDocksMap,
      narration:
        'Lantern mist curls along Diobel’s creaking timber piers. You have time for up to THREE operations before the midnight ebb pulls the Gilded Barnacle out to sea. Complete at least TWO leads to track the prism’s cove anchorage—then launch the midnight skiff pursuit across the oyster flats!',
      maxTimeSegments: 3,
      minTimeSegmentsRequired: 2,
      restAvailability: 'short_only',
      restReason: 'Only three bells remain before the midnight ebb pulls the Gilded Barnacle out to sea — 10-minute rests only.',
      climaxNodeId: 'node-s5-skiff-chase',
      climaxLabel: 'Launch Midnight Skiffs Across the Oyster Flats',
      mapConfig: {
        mapImageUrl: diobelDocksMap,
        aspectRatio: '3 / 4',
        startXPct: 48,
        startYPct: 82,
        ambientHint: 'Explore Diobel’s wharf leads before the midnight tide turns.',
        markers: [
          {
            id: 'mk-s5-salon',
            label: 'Pearl-House Salon',
            subtitle: 'Influence Lady Marissa Varn (Unlocks Customs Bypass)',
            kind: 'hub_lead',
            hubLeadId: 'lead-s5-baron-salon',
            xPct: 76,
            yPct: 26,
            triggerRadiusPct: 12,
          },
          {
            id: 'mk-s5-cantina',
            label: 'Barnacle & Bell Cantina',
            subtitle: 'Performance / Deception Heist-Prep (Semaphore Code)',
            kind: 'hub_lead',
            hubLeadId: 'lead-s5-shanty-tavern',
            xPct: 54,
            yPct: 50,
            triggerRadiusPct: 12,
          },
          {
            id: 'mk-s5-shakedown',
            label: 'Oyster-Pen Slips',
            subtitle: 'Moderate Combat (80 XP): Wharf Raiders, Kelpie & Shark',
            kind: 'hub_lead',
            hubLeadId: 'lead-s5-wharf-shakedown',
            xPct: 26,
            yPct: 54,
            triggerRadiusPct: 12,
          },
          {
            id: 'mk-s5-customs',
            label: 'Bonded Customs Lockup',
            subtitle: 'Solo Mini-Boss (80 XP) or Seal Bypass',
            kind: 'hub_lead',
            hubLeadId: 'lead-s5-bonded-customs',
            xPct: 74,
            yPct: 68,
            triggerRadiusPct: 12,
          },
          {
            id: 'mk-s5-skiff-exit',
            label: 'Sea-Wall Skiff Slip',
            subtitle: 'Launch Midnight Pursuit Across the Oyster Flats',
            kind: 'climax',
            targetNodeId: 'node-s5-skiff-chase',
            xPct: 22,
            yPct: 22,
            triggerRadiusPct: 12,
          },
        ],
      },
      leads: [
        {
          id: 'lead-s5-baron-salon',
          title: 'The Oyster-Baroness’s Pearl-House Salon',
          location: 'Diobel · Varn Pearl-House',
          category: 'Influence',
          description:
            'Outmaneuver Oyster-Baroness Lady Marissa Varn in a razor-sharp velvet-gloved social duel using Deception, Performance, Intimidation, or Religion to win her customs seal (unlocks a non-combat bypass of the Bonded Customs Lockup!).',
          targetNodeId: 'node-s5-baron-salon',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s5-shanty-tavern',
          title: 'The Barnacle & Bell Dockside Cantina',
          location: 'Diobel · West Pier Alehouse',
          category: 'Investigation',
          description:
            'Infiltrate the Aspis crew’s pre-watch drinking den using Performance, Deception, Intimidation, and Besmara’s dice superstitions to steal the cove semaphore code and divide Captain Varnish’s crew.',
          targetNodeId: 'node-s5-shanty-tavern',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s5-wharf-shakedown',
          title: 'Trouble at the Oyster-Pen Slips',
          location: 'Diobel · Western Tidal Pens',
          category: 'Optional Combat',
          description:
            'Wharf pirates, a bound oyster-pen kelpie, and a baited brine shark are cornering local divers who saw the prism crate loaded onto a lighter barge (Moderate · 80 XP).',
          targetNodeId: 'node-s5-wharf-shakedown',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-s5-bonded-customs',
          title: 'Raid or Walk Into the Bonded Customs Lockup',
          location: 'Diobel · Pier Four Customs Slip',
          category: 'Optional Combat',
          description:
            'Recover the prism’s transshipment ledger and a +1 Armor Potency Runestone from solo Aspis mastermind Pip—or walk straight through without drawing steel if you hold Lady Varn’s customs seal (Moderate · 80 XP)!',
          targetNodeId: 'node-s5-bonded-customs',
          timeCostSegments: 1,
          optional: true,
        },
      ],
    },

    // LEAD A: HIGH-STAKES SOLO INFLUENCE DUEL WITH OYSTER-BARONESS MARISSA VARN
    'node-s5-baron-salon': {
      id: 'node-s5-baron-salon',
      type: 'influence',
      title: 'Velvet & Salt: The Oyster-Baroness’s Pearl-House Salon',
      location: 'Diobel · Varn Pearl-House Veranda',
      backdropUrl: diobelDocksMap,
      narration:
        'Lanternlight glints off mother-of-pearl shutters as Oyster-Baroness Lady Marissa Varn weighs black pearls on brass scales. Unlike Absalom’s polite diplomats, Diobel’s barons respect nerve, flair, and sharp trade-craft. Across three rounds, win her customs seal and learn where the Aspis brig hides.',
      totalRounds: 3,
      npcs: [
        {
          id: 'inf-s5-lady-varn',
          name: 'Oyster-Baroness Lady Marissa Varn',
          role: 'Ruling Factor of Diobel’s West Wharves',
          appearance: 'A sharp-eyed merchant magnate in sea-green silk draped with heavy silver pearl-chains and a ivory-handled cane.',
          portraitUrl: NPC_GENERATED_PORTRAITS.oysterBaron,
          perceptionDC: 21,
          willDC: 22,
          discoverySkills: [
            {
              skill: 'deception',
              dc: 19,
              reveals: 'Marissa is secretly furious that the Aspis skipped her 12% customs levy—she loves a bold bluff that humiliates them.',
              falseReveal: 'Marissa is secretly on the Aspis payroll and will betray anyone who mentions the Consortium.',
            },
            {
              skill: 'religion',
              dc: 20,
              reveals: 'She keeps a discreet shrine to Abadar and Gozreh behind her vault—oaths sworn on fair tide and fair weight move her.',
            },
            {
              skill: 'occultism',
              dc: 20,
              reveals: 'The Azlanti prism’s hum has been killing her prize black-pearl beds all week—she wants it off her coast tonight.',
            },
            {
              skill: 'society',
              dc: 20,
              reveals: 'Diobel’s Pearl-House compact lets any oyster-baron void an Aspis slip-bond whenever foreign cargo harms local beds.',
            },
          ],
          influenceSkills: [
            { skill: 'performance', dc: 20, note: 'Deliver a theatrical toast or witty salon barb that dazzles her rival brokers.' },
            { skill: 'deception', dc: 19, note: 'Float a credible rumor that Absalom’s Harbormaster is auditing Aspis hulls unless she cooperates.' },
            { skill: 'diplomacy', dc: 21, note: 'Propose a clean Pathfinder salvage charter protecting her west-wharf pearl beds.' },
            { skill: 'intimidation', dc: 21, note: 'Warn her coldly that the cracked Azlanti prism will ruin every oyster bed in Diobel if it discharges.' },
            { skill: 'religion', dc: 20, note: 'Appeal to Abadar’s fair-weight laws and Gozreh’s stewardship of the pearl beds.' },
          ],
          biases: ['Delights in theatrical confidence, sharp leverage, and protecting Diobel’s pearl beds.'],
          weaknesses: ['Losing black-pearl yields to the prism’s sonic discharge terrifies her ledger-keepers.'],
          resistances: ['Dislikes blunt Absalom threats that treat Diobel like a subordinate borough.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Oyster-Baroness’s Customs Seal',
              rewardDescription:
                'Lady Varn presses her pearl-wax customs writ into your hand—letting you walk past the Bonded Customs Lockup guards without a fight!',
              setsFlag: 's5_baron_writ',
            },
            {
              points: 4,
              rewardTitle: 'Smuggler Cove Chart & Prize Warrant',
              rewardDescription:
                'Marissa hands over a private Kortos salvage warrant naming the Gilded Barnacle’s hidden cove channel and adding a 50 gp pearl bonus!',
              setsFlag: 's5_baron_full_ally',
              noticesSeedId: 'seed-s5-aroden-coordinates',
            },
          ],
        },
      ],
      nextNodeId: 'node-s5-wharf-hub',
    },

    // LEAD B: BARNACLE & BELL CANTINA HEIST-PREP (Underused Skills Showcase!)
    'node-s5-shanty-tavern': {
      id: 'node-s5-shanty-tavern',
      type: 'exploration',
      title: 'The Barnacle & Bell: Crew Rumors & Semaphore Codes',
      location: 'Diobel · West Pier Sailors’ Cantina',
      backdropUrl: diobelDocksMap,
      narration:
        'Pipe-smoke and salt-rum hang thick inside the Barnacle & Bell, where off-duty deckhands from the Gilded Barnacle roll knucklebones beneath a stuffed hammerhead shark. Attempt at least TWO ploys to lift their cove semaphore cipher and shake their loyalty to Captain Varnish.',
      minHotspotsRequired: 2,
      minHotspotsHint: 'Try at least two tavern ploys before heading back to the wharf hub.',
      hotspots: [
        {
          id: 'hs-s5-cantina-shanty',
          label: 'Lead a Cursed-Cargo Sea Shanty to Rattle the Crew (Performance)',
          description: 'Weave verses about Azlanti glass-curses and unpaid privateer shares into a roaring harbor chorus.',
          skill: 'performance',
          dc: 20,
          alternateLore: { names: ['Sailing', 'Piracy', 'Bardic'], dc: 18 },
          setFlagOnSuccess: 's5_crew_divided',
          outcomes: {
            criticalSuccess:
              'Half the Gilded Barnacle’s deckhands slam down their tankards swearing they won’t bleed for Varnish’s cursed prism—leaving the officers Off-Guard when you board!',
            success:
              'Uneasy whispers ripple across the Aspis table; the crew’s morale cracks before the midnight watch even begins.',
            failure:
              'A drunken boatswain jeers over your chorus, though no swords are drawn.',
          },
        },
        {
          id: 'hs-s5-cantina-dice',
          label: 'Play Besmara’s Bone-Dice for the Cove Signal-Code (Religion / Deception)',
          description: 'Invoke Besmara’s gambler’s code at the knucklebone table and bluff the signal-mate into wagering tonight’s lantern shutter pattern.',
          skill: 'religion',
          dc: 20,
          alternateLore: { names: ['Besmara', 'Games', 'Underworld'], dc: 18 },
          utilitySpell: { names: ['Charm', 'Read Aura', 'Guidance'], minRank: 1, minutes: 5 },
          setFlagOnSuccess: 's5_semaphore_code',
          outcomes: {
            criticalSuccess:
              'The signal-mate grins at your reverence for the Pirate Queen and chalks the exact cove shutter-code ("Two green, pause, one amber") onto your slate!',
            success:
              'You win the pot and coax tonight’s Aspis cliff-lantern shutter pattern out of the loose-tongued mate.',
            failure:
              'The mate pockets your silver and mutters only that the signal cliff watches the south channel.',
          },
        },
        {
          id: 'hs-s5-cantina-bluff',
          label: 'Pick the Back-Room Watch-Slate Locker & Swap the Shift Order (Thievery)',
          description: 'Slip behind the rum-bar, pop the brass padlock on the Aspis watch-board, and alter the Pier Four shift rotation.',
          skill: 'thievery',
          dc: 20,
          alternateLore: { names: ['Mercantile', 'Underworld'], dc: 18 },
          setFlagOnSuccess: 's5_cantina_bluff',
          outcomes: {
            criticalSuccess:
              'Two Aspis deckhands wander off to the wrong pier—giving your squad a clean jump on the customs slip!',
            success:
              'Your altered shift order buys precious confusion along Pier Four.',
            failure:
              'The brass lock clicks loudly and the tavern-keeper wipes the slate clean before anyone reads your entry.',
          },
        },
        {
          id: 'hs-s5-cantina-intimidate',
          label: 'Corner the Aspis Runner in the Salt-Alley (Intimidation)',
          description: 'Pin Captain Varnish’s nervous message-runner against the rain barrel and demand his dispatch pouch.',
          skill: 'intimidation',
          dc: 21,
          setFlagOnSuccess: 's5_escadar_cipher_found',
          noticesSeedId: 'seed-s5-escadar-relay',
          lootFound: {
            name: 'Smuggler’s Coin-Belt & Salt-Stained Semaphore Note (25 gp)',
            gpValue: 25,
            description: '25 gp in Chelish silver plus a schedule linking Diobel’s prism shipment to Escadar’s semaphore towers.',
          },
          outcomes: {
            criticalSuccess:
              'The runner drops his entire wax-sealed dispatch pouch and bolts into the fog—revealing Escadar’s split-astrolabe semaphore schedule!',
            success:
              'He coughs up a salt-stained Escadar semaphore slip and his silver purse before scrambling over the fence.',
            failure:
              'He ducks under your reach and vanishes down the oyster-shell alley.',
          },
        },
      ],
      nextNodeId: 'node-s5-wharf-hub',
      nextLabel: 'Return to Diobel’s Wharves',
    },

    // LEAD C: WHARF SHAKEDOWN (Moderate Combat · 80 XP)
    'node-s5-wharf-shakedown': {
      id: 'node-s5-wharf-shakedown',
      type: 'combat',
      title: 'Oyster-Wharf Shakedown & Kelp-Pen Lure',
      location: 'Diobel · Western Oyster Slips',
      encounter: S5_WHARF_SHAKEDOWN_ENCOUNTER,
      victoryFlag: 's5_wharf_cleared',
      victoryNarration:
        'With the wharf cutthroats disarmed and both the kelpie and brine shark driven back into deep water, the freed pearl-divers thank you profusely—confirming the prism lighter-barge headed west toward Smuggler’s Cove under green shutter-lamps!',
      noticesSeedOnVictoryId: 'seed-s5-otari-buoy',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s5-wharf-hub',
    },

    // LEAD D (COMBAT PATH): BONDED CUSTOMS LOCKUP (Moderate Solo Mini-Boss · 80 XP)
    'node-s5-bonded-customs': {
      id: 'node-s5-bonded-customs',
      type: 'combat',
      title: 'Bonded Customs Slip: The Prism Crate Manifest',
      location: 'Diobel · Pier Four Bonded Lockup',
      encounter: S5_CUSTOMS_LOCKUP_ENCOUNTER,
      victoryFlag: 's5_customs_secured',
      victoryNarration:
        'Aspis Factor-Mastermind Pip tosses his twin daggers aside and surrenders atop the gantry. Inside the customs strongbox lie a +1 Armor Potency Runestone, the prism’s anchorage bearings, and an Escadar semaphore cipher-slip!',
      noticesSeedOnVictoryId: 'seed-s5-escadar-relay',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s5-wharf-hub',
    },

    // LEAD D (ALTERNATE BYPASS PATH): WALKING IN WITH LADY VARN'S SEAL (Awards 80 XP via alternateRoutes!)
    'node-s5-customs-walkin': {
      id: 'node-s5-customs-walkin',
      type: 'exploration',
      title: 'Baroness’s Writ: Walking Straight Through Customs',
      location: 'Diobel · Pier Four Bonded Lockup',
      backdropUrl: diobelDocksMap,
      narration:
        'You flash Oyster-Baroness Lady Marissa Varn’s pearl-wax customs seal at the lockup door. Factor-Mastermind Pip pales, mutters a curse about Diobel politics, and steps aside from the gantry—giving you uncontested access to the confiscated Aspis crate and ledger!',
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s5-walkin-crate',
          label: 'Claim the Confiscated Bonded Crate & Prism Ledger',
          description: 'Sign Lady Varn’s seizure tally and collect the +1 Armor Potency Runestone, bullion, and Escadar cipher-slip.',
          setFlagOnSuccess: 's5_customs_secured',
          noticesSeedId: 'seed-s5-escadar-relay',
          lootFound: {
            name: '+1 Armor Potency Runestone & Bonded Silver (195 gp)',
            gpValue: 195,
            description: 'Fundamental +1 Armor Potency Runestone (160 gp) plus 35 gp in confiscated Kortos customs bars.',
          },
          outcomes: {
            success:
              'You pocket the +1 Armor Potency Runestone, 35 gp in customs silver, and the exact cove bearings without spilling a drop of blood!',
          },
        },
      ],
      nextNodeId: 'node-s5-wharf-hub',
      nextLabel: 'Return to Diobel’s Wharves',
    },

    // 4. PHASE II: MIDNIGHT SKIFF PURSUIT ACROSS THE OYSTER FLATS (Chase Subsystem!)
    'node-s5-skiff-chase': {
      id: 'node-s5-skiff-chase',
      type: 'chase',
      title: 'Midnight Skiff Pursuit Across the Oyster Flats',
      location: 'Diobel Outer Bay · Low-Tide Oyster Reefs',
      backdropUrl: diobelCoveMap,
      narration:
        'A green shutter-flare blinks from the western cliffs! An Aspis rowing lighter loaded with prism-damping cases shoves off from the breakwater ahead of Calisro’s twin pursuit skiffs. Drive your skiff through the treacherous midnight flats before the lighter warns the Gilded Barnacle!',
      quarryName: 'Aspis Prism Lighter',
      maxRounds: 5,
      quarryLeadStart: 1,
      winFlag: 's5_chase_won',
      loseFlag: 's5_chase_lost',
      winSummary:
        'Your skiff cuts across the shoals ahead of the lighter, grounding their hull on an oyster bar so they cannot sound the cove alarm—giving you +2 Initiative in Smuggler’s Cove!',
      loseSummary:
        'The Aspis lighter slips into the fog first, firing a warning chime toward the cove cliffs—forcing a hot landing into the tide-ambush!',
      nextNodeId: 'node-s5-cove-ambush',
      obstacles: [
        {
          id: 'obs-s5-oyster-stakes',
          stageNumber: 1,
          title: 'Barnacle-Caked Oyster-Bed Pilings',
          description: 'Jagged low-tide stakes jut through the surf like teeth as cross-chop slams the gunwales.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s5-1-acro',
              label: 'Read the Shoal-Markers & Steer by Coastal Swell',
              skill: 'survival',
              dc: 19,
              flavor: 'Track the breaking foam line to pilot cleanly between jagged oyster stakes.',
            },
            {
              id: 'app-s5-1-nat',
              label: 'Read the Ebb-Tide Rip Channels',
              skill: 'nature',
              dc: 19,
              flavor: 'Spot the darker deep-water ribbon snaking cleanly between the oyster beds.',
            },
            {
              id: 'app-s5-1-perf',
              label: 'Call a Synchronized Oar-Stroke Cadence',
              skill: 'performance',
              dc: 19,
              flavor: 'Drive the rowers in razor-sharp unison to pivot on a dime.',
            },
          ],
        },
        {
          id: 'obs-s5-fog-bank',
          stageNumber: 2,
          title: 'Rolling Salt-Fog & Decoy Buoys',
          description: 'Thick coastal mist swallows the harbor lamps while Aspis lookouts ring false brass bells from the rocks.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s5-2-rel',
              label: 'Invoke Gozreh’s Wind-Sense',
              skill: 'religion',
              dc: 20,
              flavor: 'Feel the true seaward draft slicing through the fogbank.',
            },
            {
              id: 'app-s5-2-occ',
              label: 'Track the Tuning Prism’s Faint Harmonic Hum',
              skill: 'occultism',
              dc: 20,
              flavor: 'Follow the metallic ring humming across the water surface.',
            },
            {
              id: 'app-s5-2-dec',
              label: 'Answer With a False Aspis Bell-Cadence',
              skill: 'deception',
              dc: 21,
              flavor: 'Trick the lighter’s stern lookout into flashing their own guidance lamp!',
            },
          ],
        },
        {
          id: 'obs-s5-kelp-boom',
          stageNumber: 3,
          title: 'Floating Kelp-Chain Harbor Boom',
          description: 'Smugglers have stretched a tarred timber-and-kelp chain across the cove mouth to snag pursuers.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s5-3-acro',
              label: 'Leap Onto the Boom & Unhook the Slip-Pin',
              skill: 'acrobatics',
              dc: 21,
              flavor: 'Spring onto the slick log, yank the iron toggle, and vault back aboard!',
            },
            {
              id: 'app-s5-3-ath',
              label: 'Ram the Chain-Float With a Cleaver & Boathook',
              skill: 'athletics',
              dc: 21,
              flavor: 'Hack the kelp-lashings apart without dropping oar-speed.',
            },
            {
              id: 'app-s5-3-stealth',
              label: 'Duck Beneath the Sagging Mid-Span in Silence',
              skill: 'stealth',
              dc: 20,
              flavor: 'Drop the mast flat and glide noiselessly under the floating timber.',
            },
          ],
        },
        {
          id: 'obs-s5-cove-surge',
          stageNumber: 4,
          title: 'The Whitewater Cove Bar',
          description: 'A towering breaker rolls straight across the entrance to Smuggler’s Cove as the lighter races for the jetty.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s5-4-intim',
              label: 'Bellow a Boarding Challenge Across the Surf',
              skill: 'intimidation',
              dc: 20,
              flavor: 'Rattle the lighter’s helmsman into over-steering onto the shingle bar!',
            },
            {
              id: 'app-s5-4-perf',
              label: 'Sound a Piercing Bosun’s Whistle & Ride the Crest',
              skill: 'performance',
              dc: 21,
              flavor: 'Time every oar-pull to surf the breaker cleanly into the cove.',
            },
            {
              id: 'app-s5-4-acro',
              label: 'Ride the Breaking Crest Standing on the Bow',
              skill: 'acrobatics',
              dc: 21,
              flavor: 'Shift weight to keep the prow skimming over the foam.',
            },
          ],
        },
      ],
    },

    // 5. PHASE II COMBAT: SMUGGLER COVE TIDE-AMBUSH (Moderate · 80 XP, Elemental & Aquatic!)
    'node-s5-cove-ambush': {
      id: 'node-s5-cove-ambush',
      type: 'combat',
      title: 'Smuggler Cove Tide-Ambush',
      location: 'Diobel Coast · Limestone Surge Cove',
      encounter: S5_COVE_AMBUSH_ENCOUNTER,
      victoryFlag: 's5_cove_tide_cleared',
      victoryNarration:
        'The prism-stirred waterfall collapses back into quiet surf, leaving the cove jetty open beneath the overhanging signal cliff. Out in the moonlit anchorage, the dark silhouette of the "Gilded Barnacle" rides at single anchor—ready to sail on the turn of the tide!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s5-cove-approach',
    },

    // 6. PHASE II EXPLORATION: COVE SIGNAL CLIFF & BOARDING PREP (Unlocks 2nd Bypass Route!)
    'node-s5-cove-approach': {
      id: 'node-s5-cove-approach',
      type: 'exploration',
      title: 'Anchorage Signal Cliff: Slipping Past the Picket',
      location: 'Diobel Coast · Smuggler Cove Jetty & Signal Ledge',
      backdropUrl: diobelCoveMap,
      travelMinutes: 20,
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Midnight ebb is turning fast — at most 20 minutes (2 short rests) to treat wounds and refocus before moving on the brig.',
      narration:
        'One final Aspis picket guards the cove anchorage from the limestone cliff above—a sniper with a shutter-lantern and a chum-fed giant moray eel patrolling the channel. Choose your infiltration ploy carefully: fool the cliff picket with a forged semaphore signal or stealth approach to bypass the picket altogether and board the Gilded Barnacle undetected!',
      requiredAttemptGroups: ['s5-cove-infil'],
      minHotspotsRequired: 2,
      minHotspotsHint: 'Execute one anchorage infiltration ploy and inspect at least one cove clue before moving on the brig.',
      hotspots: [
        {
          id: 'hs-s5-infil-lantern',
          exclusiveGroup: 's5-cove-infil',
          label: 'Flash a Forged Aspis All-Clear Semaphore (Deception)',
          description: 'Use Calisro’s hooded brass lamp to signal the cliff sniper that the prism lighter has cleared the bar.',
          skill: 'deception',
          dc: 20,
          alternateLore: { names: ['Sailing', 'Underworld', 'Warfare'], dc: 18 },
          setFlagOnSuccess: 's5_cove_bypass_ready',
          outcomes: {
            criticalSuccess:
              'The cliff sniper flashes back two green acknowledgements and lowers his arquebus—leaving the anchorage wide open to slip straight to the brig!',
            success:
              'Your shutter-rhythm convinces the cliff watchman to stand down and reel in the channel chum-line.',
            failure:
              'A mistimed shutter flash draws a sharp challenge whistle from the cliff ledge!',
          },
        },
        {
          id: 'hs-s5-infil-swim',
          exclusiveGroup: 's5-cove-infil',
          label: 'Muffle the Oars & Drift Beneath the Kelp Shadow (Stealth / Water Breathing)',
          description: 'Wrap the oarlocks in wet wool and slip beneath the overhanging limestone shelf unseen.',
          skill: 'stealth',
          dc: 21,
          utilitySpell: { names: ['Invisibility', 'Silence', 'Water Breathing', 'Water Walk'], minRank: 2, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's5_cove_bypass_ready',
          outcomes: {
            criticalSuccess:
              'Not a ripple betrays your skiff; you glide right past the cliff sniper and the dozing moray eel straight to the brig’s stern chains!',
            success:
              'Keeping tight to the cliff shadow carries you cleanly past the picket without raising a cry.',
            failure:
              'An oar scrapes against a barnacle shelf, drawing the sniper’s lantern beam straight onto the jetty!',
          },
        },
        {
          id: 'hs-s5-infil-cliff',
          exclusiveGroup: 's5-cove-infil',
          label: 'Swing Along the Smuggler Pulley-Line Above the Surf (Acrobatics)',
          description: 'Ride the cargo zip-line rigged from the sea-stack straight past the moray’s channel onto the outer anchor buoy.',
          skill: 'acrobatics',
          dc: 21,
          utilitySpell: { names: ['Fly', 'Levitate', 'Tailwind'], minRank: 2, maxTargets: 4, minutes: 10 },
          setFlagOnSuccess: 's5_cove_bypass_ready',
          outcomes: {
            criticalSuccess:
              'You zip silently across the cove in the darkness between lantern sweeps, bypassing the entire picket!',
            success:
              'Acrobatic timing lands your squad beside the outer anchor line without alerting the cliff watch.',
            failure:
              'The iron pulley shrieks mid-span—alerting both the sniper and the hungry eel below!',
          },
        },
        {
          id: 'hs-s5-cove-prism-study',
          label: 'Attune to the Prism’s Sonic Pulse Across the Water (Occultism)',
          description: 'Time the twelve-second harmonic discharge pulsing from the Gilded Barnacle’s waist so you know when to step clear.',
          skill: 'occultism',
          dc: 20,
          alternateLore: { names: ['Azlanti', 'Music'], dc: 18 },
          setFlagOnSuccess: 's5_prism_attuned',
          noticesSeedId: 'seed-s5-aroden-coordinates',
          outcomes: {
            criticalSuccess:
              'You map the exact resonance rhythm AND realize the prism is answering a stronger submerged beacon far offshore toward Aroden’s Arch!',
            success:
              'Timing the sonic pulse gives your squad +2 Initiative when you vault onto the brig’s deck.',
            failure:
              'The echoing surf masks the pulse interval.',
          },
        },
        {
          id: 'hs-s5-cove-besmara-cache',
          label: 'Inspect the Smugglers’ Besmara Tide-Shrine (Religion)',
          description: 'Check the hollow behind the skull-and-anchor driftwood idol where smugglers leave storm offerings.',
          skill: 'religion',
          dc: 19,
          alternateLore: { names: ['Besmara', 'Piracy'], dc: 17 },
          lootFound: {
            name: 'Scroll of Gust of Wind & Moderate Antidote (24 gp)',
            gpValue: 24,
            description: 'Tucked in a waxed oilskin tube behind Besmara’s cove offering stone.',
          },
          outcomes: {
            success:
              'Respecting the sea-queen’s marker yields a dry oilskin cache containing a Scroll of Gust of Wind and a Moderate Antidote.',
            failure:
              'Only rusted copper coins and dried starfish sit inside the niche.',
          },
        },
      ],
      optionalPuzzle: {
        id: 'puz-s5-tide-bell',
        title: 'Secret Cache: Smuggler Tide-Bell Lockbox',
        subtitle: 'Optional Non-Blocking Puzzle · Sea-Stack Cove Alcove',
        prompt:
          'Wedged inside a salt-crusted sea-stack niche sits a watertight brass courier box fitted with three shutter-coded combination dials. Align the dials from Diobel’s wharf clues—or crack the brass tumblers directly—to claim a pearl-merchant’s hidden stash.',
        clueFlags: [
          { flag: 's5_semaphore_code', hint: 'Won at the Barnacle & Bell dice table: “Two green, pause, one amber.”' },
          { flag: 's5_prism_attuned', hint: 'Your harbor compass reading clocked the prism’s discharge at every 12 seconds.' },
          { flag: 's5_baron_writ', hint: 'Lady Marissa Varn’s pearl-house vault honors Gozreh and Abadar.' },
        ],
        dials: [
          {
            id: 'dial-s5-1',
            label: 'Dial I · Cove Semaphore Shutter Code',
            options: ['Two Green, One Amber', 'Three Red, Two Blue', 'One White, Three Green'],
            correctOption: 'Two Green, One Amber',
          },
          {
            id: 'dial-s5-2',
            label: 'Dial II · Cracked Prism Sonic Pulse Interval',
            options: ['Every 6 Seconds', 'Every 12 Seconds', 'Every 30 Seconds'],
            correctOption: 'Every 12 Seconds',
          },
          {
            id: 'dial-s5-3',
            label: 'Dial III · Patron Deities of Diobel’s Pearl-Houses',
            options: ['Gozreh & Abadar', 'Norgorber & Urgathoa', 'Cayden & Desna'],
            correctOption: 'Gozreh & Abadar',
          },
        ],
        bypassSkill: 'thievery',
        bypassDc: 21,
        setsFlagOnSolve: 's5_tide_bell_vault_opened',
        lootReward: {
          name: 'Diobel Pearl-Merchant Cipher Lockbox (40 gp)',
          gpValue: 40,
          description: 'Black-pearl trade chits and a waxed scroll of Haste hidden for emergencies.',
        },
        solveNarration:
          'The three brass tumblers align with a crisp sea-bell chime! Inside rest pearl trade chits and a waxed scroll of Haste—extra edge before boarding the brig.',
        failNarration:
          'The brass catch clicks shut unharmed. Check your semaphore notes, prism rhythm, and pearl-house shrine lore—or try Thievery.',
      },
      nextNodeId: 'node-s5-cove-picket',
      nextLabel: 'Advance Through the Anchorage Channel Toward the Brig',
    },

    // 7A. PHASE II COMBAT (DEFAULT): SIGNAL CLIFF PICKET (Moderate · 80 XP)
    'node-s5-cove-picket': {
      id: 'node-s5-cove-picket',
      type: 'combat',
      title: 'Signal Cliff Picket & Anchorage Channel',
      location: 'Diobel Coast · Smuggler Signal Ledge',
      encounter: S5_COVE_PICKET_ENCOUNTER,
      victoryFlag: 's5_picket_cleared',
      victoryNarration:
        'The sniper’s shutter-lantern rolls dark and the giant moray vanishes into the deep trench. Calisro brings the boarding skiffs alongside the Gilded Barnacle’s towering black hull—grapples ready!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s5-brig-boarding',
    },

    // 7B. PHASE II ALTERNATE BYPASS: SLIPPED PAST PICKET (Awards 80 XP via alternateRoutes!)
    'node-s5-cove-slipped-past': {
      id: 'node-s5-cove-slipped-past',
      type: 'exploration',
      title: 'Ghosting the Anchorage: Unseen Beneath the Stern Chains',
      location: 'Diobel Anchorage · Hull of the Gilded Barnacle',
      backdropUrl: salvageBrigDeckMap,
      narration:
        'Leaving the Aspis cliff sniper staring out at an empty cove, your skiff glides straight beneath the Gilded Barnacle’s bowsprit chains! You hook a smuggler’s gear-net hanging from the stern rail and prepare to vault onto the deck with complete tactical surprise.',
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s5-bypass-net',
          label: 'Lift the Hanging Officer’s Gear-Satchel & Set Grappling Hooks',
          description: 'Quietly secure your grappling lines and claim the spare signal-gear left on the boarding ladder.',
          setFlagOnSuccess: 's5_picket_cleared',
          lootFound: {
            name: 'Signal-Officer’s Spyglass & Oilskin Flasks (65 gp)',
            gpValue: 65,
            description: 'Etched brass spyglass, hazard-pay coin (30 gp), and alchemical oilskin flasks (35 gp).',
          },
          outcomes: {
            success:
              'Grappling hooks bite softly into the rail—your squad starts the boarding climax Blessed by Gozreh’s wind!',
          },
        },
      ],
      nextNodeId: 'node-s5-brig-boarding',
      nextLabel: 'Vault Aboard the Gilded Barnacle!',
    },

    // 8. PHASE III CLIMAX COMBAT: BOARDING THE GILDED BARNACLE (Severe · 120 XP)
    'node-s5-brig-boarding': {
      id: 'node-s5-brig-boarding',
      type: 'combat',
      title: 'Boarding the Gilded Barnacle: The Cracked Tuning Prism',
      location: 'Diobel Anchorage · Deck of the Salvage Brig',
      encounter: S5_GILDED_BARNACLE_ENCOUNTER,
      restAvailability: 'short_only',
      maxShortRests: 1,
      restReason: 'Calisro’s skiffs are already pulling alongside the brig — one 10-minute breath before grappling hooks fly!',
      victoryFlag: 's5_brig_captured',
      victoryNarration:
        'Captain Merek Varnish drops his twin cutlasses beside the shattered helm as Tide Arcanist Veyra yields beneath Calisro’s boarding party! Amidships, the cracked Azlanti tuning prism pulses a brilliant sea-blue chord—still humming toward a distant sunken point beneath the Inner Sea.',
      noticesSeedOnVictoryId: 'seed-s5-aroden-coordinates',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s5-prism-stabilize',
    },

    // 9. CLIMAX RESOLUTION CONVERSATION & MORAL CHOICE
    'node-s5-prism-stabilize': {
      id: 'node-s5-prism-stabilize',
      type: 'conversation',
      title: 'Quarterdeck Parley: Varnish’s Ledger & Prism Custody',
      location: 'Aboard the Captured Brig "Gilded Barnacle"',
      backdropUrl: salvageBrigDeckMap,
      npcId: 'npc-calisro',
      introNarration:
        'Venture-Captain Calisro Benarry drapes a damp oilcloth over the humming tuning prism cage while her deckhands haul Captain Merek Varnish onto the quarterdeck.',
      startTurnId: 'turn-s5-parley-start',
      returnNodeId: 'node-s5-harbor-reckoning',
      nextNodeId: 'node-s5-harbor-reckoning',
      turns: {
        'turn-s5-parley-start': {
          id: 'turn-s5-parley-start',
          speakerName: 'Captain Merek Varnish (Bound)',
          speakerRole: 'Captured Aspis Salvage Captain',
          text:
            '“Go ahead, Pathfinders—clap me in Diobel’s bilges! You think taking one cracked crystal stops the circuit? My patrons already have a relay humming out beneath Aroden’s Arch, and the Escadar towers are logging every chord. You’re two tides behind!”',
          options: [
            {
              id: 'opt-s5-varnish-intim',
              label: 'Press him hard on who paid for the cracked prism and where the relay sits (Intimidation)',
              skill: 'intimidation',
              dc: 21,
              setsFlag: 's5_aroden_arch_coords',
              noticesSeedId: 'seed-s5-aroden-coordinates',
              nextTurnId: 'turn-s5-custody',
              outcomes: {
                criticalSuccess:
                  'Varnish flinches and spits out the exact fathom-line beneath the ruined Arch of Aroden—plus the warning that the relay vault floods on every spring tide!',
                success:
                  'He growls that the prism was pulled off a reef south of Otari and meant to calibrate the sunken tower beneath Aroden’s Arch.',
                failure:
                  'Varnish bites down on a smirk and refuses to say another word, though Calisro already has his logbook in hand.',
              },
            },
            {
              id: 'opt-s5-varnish-occ',
              label: 'Inspect the prism’s fractures to trace its sympathetic resonance directly (Occultism)',
              skill: 'occultism',
              dc: 20,
              setsFlag: 's5_aroden_arch_coords',
              noticesSeedId: 'seed-s5-aroden-coordinates',
              nextTurnId: 'turn-s5-custody',
              outcomes: {
                criticalSuccess:
                  'Every hairline fracture aligns like an Azlanti compass—pointing dead-true to the sunken Arch of Aroden and echoing a secondary cipher pulse toward Escadar!',
                success:
                  'The prism’s harmonic pitch locks squarely onto the coordinates of Aroden’s Arch.',
                failure:
                  'The resonant glow dims beneath the wet oilcloth, leaving the logbook as your primary guide.',
              },
            },
            {
              id: 'opt-s5-varnish-dec',
              label: 'Bluff that Lady Marissa Varn already turned over his Escadar buyer’s name (Deception)',
              skill: 'deception',
              dc: 20,
              setsFlag: 's5_escadar_cipher_found',
              noticesSeedId: 'seed-s5-escadar-relay',
              nextTurnId: 'turn-s5-custody',
              outcomes: {
                success:
                  '“That double-dealing pearl-baroness!” Varnish snarls—inadvertently confirming an Escadar naval officer is relaying the harmonics south to Alkenstar!',
                failure:
                  'Varnish scoffs—“Marissa doesn’t know who holds the Escadar semaphore keys!”—which still confirms Escadar’s involvement.',
              },
            },
          ],
        },
        'turn-s5-custody': {
          id: 'turn-s5-custody',
          speakerName: 'Venture-Captain Calisro Benarry',
          speakerRole: 'Horizon Hunters Faction Leader',
          text:
            '“Good work, squad! Now make the field call: who takes custody of this cracked Azlanti tuning prism while we mount the rescue off Otari Reef and plan the dive on Aroden’s Arch?”',
          options: [
            {
              id: 'opt-s5-custody-hh',
              label: 'Keep the prism aboard the Wave-Chaser with the Horizon Hunters as a compass to Aroden’s Arch.',
              tone: 'Bold',
              setsFlag: 's5_prism_with_calisro',
              concludesConversation: true,
              choice: {
                id: 's5_prism_custody',
                value: 'horizon_hunters',
                scope: 'party',
                summary: 'Kept the cracked Azlanti tuning prism aboard Calisro Benarry’s cutter to track the sunken beacon at Aroden’s Arch.',
                traits: ['bold', 'pragmatic'],
                dmHook: 'Grants a live harmonic tracking bonus during Session 7 (Aroden’s Arch), at the cost of attracting aquatic resonance predators.',
              },
              outcomes: {
                success:
                  'Calisro lashes the dampened cage beside her binnacle. “Smart move—we’ll ride its hum straight into Aroden’s Arch!”',
              },
            },
            {
              id: 'opt-s5-custody-ga',
              label: 'Ship the prism under iron seal to Archivist Tessa Vane & the Grand Archive in Absalom.',
              tone: 'Scholarly',
              setsFlag: 's5_prism_with_archive',
              concludesConversation: true,
              choice: {
                id: 's5_prism_custody',
                value: 'grand_archive',
                scope: 'party',
                summary: 'Dispatched the cracked Azlanti tuning prism under iron seal to Archivist Tessa Vane and the Grand Archive.',
                traits: ['cautious', 'scholarly'],
                dmHook: 'Archivist Tessa Vane will send decoded Azlanti counter-chimes before Session 7.',
              },
              outcomes: {
                success:
                  'Calisro nods in respect. “Tessa will have every rune catalogued before we dive Aroden’s Arch—and it won’t draw sea-monsters to our keel.”',
              },
            },
            {
              id: 'opt-s5-custody-vs',
              label: 'Lock the prism inside a lead-lined Vigilant Seal reliquary chest until the relay is neutralized.',
              tone: 'Protective',
              setsFlag: 's5_prism_sealed_vigilant',
              concludesConversation: true,
              choice: {
                id: 's5_prism_custody',
                value: 'vigilant_seal',
                scope: 'party',
                summary: 'Contained the cracked Azlanti tuning prism in a lead-lined Vigilant Seal reliquary to halt its harmonic bleed.',
                traits: ['vigilant', 'protective'],
                dmHook: 'Silences the prism’s coastal runoff, earning Diobel’s pearl-divers and Vigilant Seal lasting gratitude.',
              },
              outcomes: {
                success:
                  'The sonic hum drops to a whisper the instant the lead latches shut. “Diobel’s oyster beds will thank you by morning,” Calisro murmurs.',
              },
            },
          ],
        },
      },
    },

    // 10. POST-CLIMAX SALVAGE & PRIZE-SHIP RECKONING (Exploration — Varied Skills!)
    'node-s5-harbor-reckoning': {
      id: 'node-s5-harbor-reckoning',
      type: 'exploration',
      title: 'Bringing Home the Prize Ship',
      location: 'Diobel Harbor · Captured Deck of the Gilded Barnacle',
      backdropUrl: salvageBrigDeckMap,
      narration:
        'Dawn breaks gray and gold over Diobel as the captured brig rides back toward the main wharf under Pathfinder colors. Complete at least TWO deck tasks to bring the prize ship safely to berth and secure every clue for the voyages ahead.',
      minHotspotsRequired: 2,
      hotspots: [
        {
          id: 'hs-s5-reckon-sailors',
          label: 'Rally the Surrendered Deckhands to Trim Sails Into Port (Performance)',
          description: 'Strike up a brisk working shanty so the captured brig’s crew hauls lines cleanly without sabotage.',
          skill: 'performance',
          dc: 20,
          alternateLore: { names: ['Sailing', 'Piracy'], dc: 18 },
          setFlagOnSuccess: 's5_prize_crewed',
          outcomes: {
            success:
              'Even Varnish’s surliest deckhands fall into rhythm, bringing the Gilded Barnacle cleanly alongside Pier Two!',
            failure:
              'Calisro’s own sailors have to work double shifts on the sheets, though the brig makes port intact.',
          },
        },
        {
          id: 'hs-s5-reckon-med',
          label: 'Treat Brine-Burned Captives in the Brig’s Hold (Medicine)',
          description: 'Tend two kidnapped Diobel pearl-divers suffering sonic bruising from the unshielded tuning prism.',
          skill: 'medicine',
          dc: 19,
          setFlagOnSuccess: 's5_divers_healed',
          outcomes: {
            success:
              'Your steady hands clear the divers’ inner-ear ringing—and they insist on sharing the exact tide-table for Fogfen Reef!',
            failure:
              'Diobel’s temple healers take over once you dock.',
          },
        },
        {
          id: 'hs-s5-reckon-rigging',
          label: 'Climb the Mainmast to Cut Loose the Aspis Signal Pennant (Acrobatics)',
          description: 'Scale the wet shrouds before the harbor crowd to hoist the Open Road compass banner.',
          skill: 'acrobatics',
          dc: 20,
          setFlagOnSuccess: 's5_diobel_acclaim',
          outcomes: {
            success:
              'Cheers erupt across Diobel’s wharves as the Pathfinder compass snaps crisp in the morning breeze!',
            failure:
              'A slick yardarm forces you to lower the pennant from the deck halyard instead.',
          },
        },
        {
          id: 'hs-s5-reckon-ward',
          label: 'Dampen the Cracked Prism’s Ley-Line Resonance (Arcana)',
          description: 'Trace Azlanti counter-glyphs onto the iron containment cage so the prism’s residual static fades.',
          skill: 'arcana',
          dc: 20,
          alternateLore: { names: ['Azlanti', 'Engineering'], dc: 18 },
          setFlagOnSuccess: 's5_prism_quieted',
          outcomes: {
            success:
              'The blue shimmer ebbs into harmless moonlight; the prism is safe for overland or sea transport.',
            failure:
              'The box still buzzes faintly, requiring extra cork packing from Calisro’s stores.',
          },
        },
        {
          id: 'hs-s5-reckon-craft',
          label: 'Jury-Rig the Brig’s Splintered Rudder & Prism Crate (Crafting)',
          description: 'Brace the steering tiller and lash copper grounding straps across the salvaged Azlanti crate.',
          skill: 'crafting',
          dc: 19,
          alternateLore: { names: ['Sailing', 'Engineering'], dc: 17 },
          setFlagOnSuccess: 's5_brig_repaired',
          outcomes: {
            success:
              'Your quick shipwright repairs hold firm through the harbor chop, impressing Calisro’s bosun.',
            failure:
              'The rudder groans all the way to Pier Two, though the hull stays dry.',
          },
        },
      ],
      nextNodeId: 'node-s5-downtime',
      nextLabel: 'Spend Leave Along Diobel’s Waterfront',
    },

    // 11. DOWNTIME VIGNETTES
    'node-s5-downtime': {
      id: 'node-s5-downtime',
      type: 'downtime',
      title: 'Diobel Wharf-Leave: Lanterns on the Western Coast',
      location: 'Diobel · Kortos Lodge Boathouse & Pearl-House Row',
      backdropUrl: diobelDocksMap,
      narration:
        'Seven days of coastal leave stretch ahead while Diobel’s admiralty court processes the captured Gilded Barnacle and your squad prepares for Level 6 upgrades. Spend an evening with your waterfront allies before setting sail for the reefs of Otari.',
      nextNodeId: 'node-s5-debrief',
      nextLabel: 'Conclude Session 5 & Advance to Level 6',
      vignettes: [
        {
          id: 'vig-s5-calisro',
          title: 'Charts & Rum on the Wave-Chaser',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Diobel Harbor · Pier Two',
          setup:
            'Calisro Benarry leans against the Wave-Chaser’s taffrail, tossing crusts to wheeling gulls with a weathered hydrographic tube tucked under her arm.',
          prompt:
            '“You took an Aspis salvage brig without sinking a single Diobel pier! Before we dive Aroden’s Arch, though, Hydrographer Corin Vance’s distress buoy from Otari’s Fogfen Reef is still nagging at me. Ready for a coastal salvage run?”',
          responses: [
            {
              id: 'dt-s5-calisro-rescue',
              label: '“No Pathfinder gets left on a reef—we’ll pull Corin Vance and his charts out first.”',
              tone: 'Loyal',
              setsFlag: 's5_committed_otari_rescue',
              reply:
                'Calisro slaps the rail approvingly. “That’s the crew I sailed west for! We weigh anchor for Otari’s Fogfen coast as soon as leave wraps.”',
              choice: {
                id: 's5_dt_calisro',
                value: 'prioritize_otari_rescue',
                scope: 'character',
                summary: '{pc} pledged to Venture-Captain Calisro Benarry to rescue Hydrographer Corin Vance off Otari’s reefs before diving Aroden’s Arch.',
                traits: ['loyal'],
              },
            },
            {
              id: 'dt-s5-calisro-charts',
              label: '“We need Corin’s soundings anyway—diving Aroden’s Arch blind would be suicide.”',
              tone: 'Tactical',
              setsFlag: 's5_committed_otari_rescue',
              reply:
                '“Aye—those hydrographic soundings are worth their weight in platinum. Sharp thinking, Pathfinder.”',
              choice: {
                id: 's5_dt_calisro',
                value: 'tactical_soundings',
                scope: 'character',
                summary: '{pc} advised securing Corin Vance’s Inner Sea soundings off Otari before attempting the Aroden’s Arch dive.',
                traits: ['tactical'],
              },
            },
          ],
        },
        {
          id: 'vig-s5-varn',
          title: 'Black Pearls & Open Berths',
          npcId: 'npc-oyster-baron',
          npcName: 'Oyster-Baroness Lady Marissa Varn',
          npcRole: 'Ruling Factor of Diobel’s West Wharves',
          location: 'Varn Pearl-House Veranda',
          setup:
            'Lady Marissa Varn pours chilled Andoran white wine overlooking the bustling oyster wharves, where her divers are finally hauling full baskets again.',
          prompt:
            '“My divers pulled three dozen flawless black pearls out of the west beds this morning—first quiet harvest since that Aspis brig dropped anchor. Name how you want Diobel to remember the Pathfinder Society.”',
          responses: [
            {
              id: 'dt-s5-varn-berth',
              label: '“Keep a free Society berth open on your west pier whenever our ships sail the Kortos coast.”',
              tone: 'Diplomatic',
              setsFlag: 's5_diobel_safe_berth',
              reply:
                'Marissa clinks her glass against yours. “Done—berth four is yours, toll-free, with fresh water and caulking pitch on my ledger.”',
              choice: {
                id: 's5_dt_varn',
                value: 'diobel_free_berth',
                scope: 'character',
                summary: '{pc} secured a permanent toll-free Pathfinder berth on Lady Marissa Varn’s west wharf in Diobel.',
                traits: ['diplomatic'],
              },
            },
            {
              id: 'dt-s5-varn-divers',
              label: '“Pay the pearl-divers hazard bonuses for warning us about the cove—they earned it.”',
              tone: 'Generous',
              setsFlag: 's5_divers_guild_ally',
              reply:
                'Lady Varn raises a brow, then smiles warmly. “Double shares for the dive-crews this tide. You Pathfinders know how to buy real loyalty.”',
              choice: {
                id: 's5_dt_varn',
                value: 'diver_hazard_bonus',
                scope: 'character',
                summary: '{pc} negotiated double harvest shares for Diobel’s pearl-divers with Lady Marissa Varn.',
                traits: ['generous'],
              },
            },
          ],
        },
        {
          id: 'vig-s5-cantina',
          title: 'One More Chorus at the Barnacle & Bell',
          npcId: 'npc-calisro',
          npcName: 'Kortos Harbor Deckhands',
          npcRole: 'Wave-Chaser & Diobel Wharf Sailors',
          location: 'The Barnacle & Bell Cantina',
          setup:
            'Lanterns swing low over a packed taproom as sailors toast the capture of the Gilded Barnacle and swap ghost-stories about the reefs of Otari.',
          prompt:
            'A grizzled net-mender bangs his pewter mug on the oak bar: “Give us a tale, Pathfinders! What’s waiting for us out in the Fogfen Reefs?”',
          responses: [
            {
              id: 'dt-s5-cantina-song',
              label: 'Lead a thunderous verse about besting kelpies, brine sharks, and Aspis corsairs!',
              tone: 'Spirited',
              reply:
                'The entire cantina roars the refrain—and three volunteer deckhands sign onto Calisro’s roster on the spot!',
              choice: {
                id: 's5_dt_cantina',
                value: 'wharf_legend',
                scope: 'character',
                summary: '{pc} turned the capture of the Gilded Barnacle into a Diobel wharf-shanty, inspiring volunteer sailors.',
                traits: ['spirited'],
              },
            },
            {
              id: 'dt-s5-cantina-warn',
              label: 'Quietly ask the oldest fishermen about the sea-devils and apex predators hunting Otari’s sea caves.',
              tone: 'Cautious',
              setsFlag: 's5_otari_reef_rumors',
              reply:
                'The net-mender lowers his voice: “Watch the Fogfen drift-lights—they ain’t lanterns—and stay off the cave floor when the brine krooth rides the high tide!”',
              choice: {
                id: 's5_dt_cantina',
                value: 'reef_predator_lore',
                scope: 'character',
                summary: '{pc} gathered veteran fishermen’s warnings about Fogfen drift-lights and the reef krooth off Otari.',
                traits: ['perceptive'],
              },
            },
          ],
        },
      ],
    },

    // 12. DEBRIEF & LEVEL 6 MILESTONE
    'node-s5-debrief': {
      id: 'node-s5-debrief',
      type: 'debrief',
      title: 'Session 5 Complete: Shadows Over Diobel',
      location: 'Diobel Waterfront · Kortos Boathouse',
      baseSummary:
        'The Aspis salvage brig "Gilded Barnacle" rides under Pathfinder colors, Captain Merek Varnish is in irons, and the cracked Azlanti tuning prism has been secured before it could leave the Isle of Kortos. Diobel’s oyster wharves stand safe—and the prism’s harmonic pulse points straight toward the sunken Arch of Aroden, while a rescued distress buoy calls urgently from Otari’s Fogfen Reef.',
      xpAward: 1000,
      goldAwardPerPc: 60,
      reputationAward: 4,
      factionAffected: 'Horizon Hunters',
      nextArcTeaser:
        'With 1,000 XP earned, advance your squad to Level 6 during your 7 days of coastal leave—then weigh anchor south for Session 6: The Cartographer’s Reef to rescue Hydrographer Corin Vance and claim his Inner Sea soundings!',
    },
  },
};
