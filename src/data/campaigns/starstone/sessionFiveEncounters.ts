import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';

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
