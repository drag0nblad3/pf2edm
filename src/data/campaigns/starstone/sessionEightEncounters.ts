import {
  CombatEncounterData,
  GridTile,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';

const escadarSeawallLockMap = FUTURE_SESSION_BATTLEMAPS.escadarSeawallLockMap;
const escadarSeaCisternMap = FUTURE_SESSION_BATTLEMAPS.escadarSeaCisternMap;
const escadarCliffSeacaveMap = FUTURE_SESSION_BATTLEMAPS.escadarCliffSeacaveMap;
const escadarFortressMap = FUTURE_SESSION_BATTLEMAPS.escadarFortressMap;
const escadarSemaphoreMap = FUTURE_SESSION_BATTLEMAPS.escadarSemaphoreMap;

function buildSeawallLockFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (const [cx, cy, label] of [
    [14, 1, 'Tarped Naval Supply Crates'],
    [15, 2, 'Tarped Naval Supply Crates'],
    [10, 12, 'Storm-Lashed Cargo Stack'],
    [14, 15, 'Heavy Brass Sluice Capstan'],
    [14, 21, 'Stacked Mooring Barrels'],
    [15, 22, 'Stacked Mooring Barrels'],
    [10, 27, 'South Brass Sluice Capstan'],
    [9, 30, 'Tarped Dock Crates'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [11, 9], [11, 10], [10, 22], [11, 23], [12, 13],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Storm-Slick Flagstone Wash' });
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      const onMainQuay = x >= 9 && x <= 16;
      const onWestCauseway = x <= 9 && y >= 14 && y <= 17;
      const onWestRim = x <= 1 && y >= 2 && y <= 28;
      const onEastJetty = x >= 16 && y >= 22 && y <= 24;
      if (onMainQuay || onWestCauseway || onWestRim || onEastJetty) {
        add({ x, y, terrain: 'open', label: 'Rain-Slick Escadar Seawall Stone' });
      }
    }
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Flooded Harbor Tidal Lock & Surf' });
    }
  }

  return tiles;
}

function buildSeaCisternFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (y <= 5 || y >= 30 || x <= 1 || x >= 22) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Vaulted Fortress Cistern Wall' });
      }
    }
  }

  for (const [cx, cy] of [
    [20, 10], [21, 10], [20, 13], [21, 13], [20, 18], [21, 18], [20, 22],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', label: 'Stacked Smuggler Barrels & Crates' });
  }

  for (const [sx, sy] of [
    [6, 13], [6, 14], [6, 15], [6, 16], [6, 20], [6, 21], [6, 22], [6, 23],
  ] as Array<[number, number]>) {
    add({ x: sx, y: sy, terrain: 'difficult', label: 'Rocking Timber Smuggler Skiff' });
  }

  for (let y = 6; y <= 29; y++) {
    for (let x = 2; x <= 21; x++) {
      const onWestWalk = x >= 2 && x <= 4;
      const onSouthWalk = y >= 27 && y <= 29;
      const onEastWalk = x >= 18 && x <= 21 && (y <= 14 || y >= 19 || x >= 19);
      const onEastBump = x >= 17 && x <= 21 && y >= 12 && y <= 19;
      const onCenterBridgeNorth = x >= 10 && x <= 13 && y >= 15 && y <= 27;
      const onCenterBridgeEast = x >= 12 && x <= 18 && y >= 14 && y <= 17;
      if (onWestWalk || onSouthWalk || onEastWalk || onEastBump || onCenterBridgeNorth || onCenterBridgeEast) {
        add({
          x,
          y,
          terrain: 'open',
          elevationFt: onCenterBridgeNorth || onCenterBridgeEast ? 2.5 : 0,
          label: onCenterBridgeNorth || onCenterBridgeEast ? 'Arched Stone Cistern Causeway (+2.5 ft)' : 'Damp Cistern Flagstone Walkway',
        });
      }
    }
  }

  for (let y = 6; y <= 26; y++) {
    for (let x = 5; x <= 18; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Deep Subterranean Tidal Basin' });
    }
  }

  return tiles;
}

function buildCliffSeacaveFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if ((x <= 1 && y >= 20) || (x >= 22 && y <= 4) || (x <= 3 && y >= 28) || (x >= 21 && y >= 29)) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Sheer Sea-Cliff Basalt Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [11, 13, 'Jagged Basalt Pillar'],
    [12, 14, 'Jagged Basalt Pillar'],
    [8, 17, 'Moonlit Stalagmite Cluster'],
    [18, 12, 'Glowing Coral Spire'],
    [19, 20, 'Limestone Outcrop'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [7, 21], [8, 21], [9, 22], [14, 21], [15, 22], [16, 23], [15, 23],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Tangled Kelp & Bioluminescent Coral Shoal' });
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      const onWestLedge = x >= 2 && x <= 12 && y >= 13 && y <= 19;
      const onWestStair = x >= 1 && x <= 5 && y >= 5 && y <= 18;
      const onNorthBridge = x >= 9 && x <= 18 && y >= 4 && y <= 7;
      const onEastTrail = x >= 17 && x <= 22 && y >= 4 && y <= 28;
      const onSouthDock = x >= 9 && x <= 19 && y >= 25 && y <= 31;
      if (onWestLedge || onWestStair || onNorthBridge || onEastTrail || onSouthDock) {
        add({
          x,
          y,
          terrain: 'open',
          elevationFt: onNorthBridge || onWestLedge ? 5 : 0,
          label: onSouthDock ? 'Timber Smuggling Landing Dock' : 'Wet Basalt Grotto Ledge',
        });
      }
    }
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Bioluminescent Sea-Cave Channel' });
    }
  }

  return tiles;
}

function buildEscadarFortressFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (const [cx, cy, label] of [
    [6, 7, 'Fortress Supply Crates'],
    [7, 7, 'Fortress Supply Crates'],
    [8, 7, 'Fortress Supply Crates'],
    [6, 11, 'Stacked Repair Timbers'],
    [15, 9, 'Naval Bombard Cannon'],
    [16, 12, 'Timber Guard-Shed'],
    [17, 12, 'Timber Guard-Shed'],
    [16, 13, 'Timber Guard-Shed'],
    [17, 13, 'Timber Guard-Shed'],
    [9, 14, 'Iron-Banded Powder Crate'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 2; y <= 18; y++) {
    for (let x = 2; x <= 21; x++) {
      const onNeTower = Math.hypot(x - 19, y - 4.5) <= 3.6;
      const onNorthWall = y >= 3 && y <= 5 && x >= 3 && x <= 15;
      const onWestWall = x >= 3 && x <= 5 && y >= 5 && y <= 15;
      const onSwTurret = Math.hypot(x - 4.5, y - 16) <= 2.4;
      const onEastWall = x >= 19 && x <= 20 && y >= 8 && y <= 16;
      if (onNeTower || onNorthWall || onWestWall || onSwTurret || onEastWall) {
        add({ x, y, terrain: 'open', elevationFt: 10, label: 'Escadar Bastion Rampart (+10 ft)' });
      }
    }
  }

  for (let y = 6; y <= 16; y++) {
    for (let x = 5; x <= 18; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Escadar Bastion Cobblestone Courtyard (+5 ft)' });
    }
  }

  for (let y = 16; y <= 26; y++) {
    for (let x = 11; x <= 15; x++) {
      add({ x, y, terrain: 'open', elevationFt: y <= 19 ? 2.5 : 0, label: 'Fortress Landing Pier & Cliff Stair' });
    }
  }
  for (let y = 25; y <= 27; y++) {
    for (let x = 10; x <= 20; x++) {
      add({ x, y, terrain: 'open', label: 'Escadar Naval Landing Jetty' });
    }
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (y <= 19) {
        add({ x, y, terrain: 'difficult', label: 'Steep Fortress Coastal Cliff' });
      } else {
        add({ x, y, terrain: 'water', elevationFt: -5, label: 'Churning Escadar Harbor Surf' });
      }
    }
  }

  return tiles;
}

function buildEscadarSemaphoreFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (const [hx, hy] of [
    [11, 15], [12, 15], [11, 16], [12, 16],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 25,
      hazardDamage: '2d8 sonic',
      label: 'Overcharged Azlanti Triangulation Ring',
    });
  }

  for (const [cx, cy, label] of [
    [11, 10, 'Brass Azlanti Heliograph Pedestal'],
    [12, 10, 'Brass Azlanti Heliograph Pedestal'],
    [7, 10, 'Semaphore Shutter Winch'],
    [8, 11, 'Semaphore Shutter Winch'],
    [5, 15, 'West Naval Signal Desk'],
    [5, 16, 'West Naval Signal Desk'],
    [18, 15, 'East Cipher Chart Desk'],
    [18, 16, 'East Cipher Chart Desk'],
    [7, 20, 'South Semaphore Winch'],
    [8, 21, 'South Semaphore Winch'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', elevationFt: 5, label });
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      const dx = Math.abs(x - 11.5);
      const dy = Math.abs(y - 15.5);
      const octDist = Math.max(dx, dy, (dx + dy) * 0.72);
      if (octDist <= 8.2) {
        add({
          x,
          y,
          terrain: 'open',
          elevationFt: octDist >= 6.4 ? 5 : 0,
          label: octDist >= 6.4 ? 'Semaphore Tower Battlement Walk (+5 ft)' : 'Octagonal Semaphore Flagstone Deck',
        });
      } else if (octDist <= 9.4) {
        add({ x, y, terrain: 'wall', blocksLight: false, label: 'Crenellated Sea-Tower Parapet' });
      } else {
        add({ x, y, terrain: 'water', elevationFt: -40, label: 'Drop to Escadar Harbor Below' });
      }
    }
  }

  return tiles;
}

// 1. FIGHT 1: FLOODED SEAWALL LOCK (Moderate 80 XP · 6 Enemies)
const RAW_S8_SEAWALL_LOCK_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s8-seawall-lock',
  title: 'Storm-Lock Ambush: Faceless Stalkers on the Quay',
  subtitle: 'Escadar · Flooded Harbor Breakwater Lock (Level 7 Moderate · 6 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Storm waves pound the rain-slick granite promenade between Escadar’s twin tidal lock basins as shapeshifting Ugothol couriers and skittering sea-aberrations spring from behind stacked supply crates!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s8-lock-1', x: 10, y: 3, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Quay Storm-Lantern' },
    { id: 'ls-s8-lock-2', x: 15, y: 6, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Breakwater Lantern' },
    { id: 'ls-s8-lock-3', x: 11, y: 14, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Mid-Lock Lantern' },
    { id: 'ls-s8-lock-4', x: 15, y: 27, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Pier Storm-Lantern' },
  ],
  backgroundMapUrl: escadarSeawallLockMap,
  terrainTiles: buildSeawallLockFlipMatTiles(),
  pcSpawns: [
    { x: 11, y: 26 },
    { x: 13, y: 26 },
    { x: 11, y: 28 },
    { x: 13, y: 28 },
    { x: 12, y: 29 },
    { x: 14, y: 29 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:UuAvrw7KUEjOM6uN',
      id: 's8-lock-bogwid',
      name: 'Seawall Bogwid',
      spawnX: 12,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.giantSpider,
      falseRecallFact: 'Bogwids are sluggish deep-water crustaceans that cannot climb stone walls.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:fRjJkktWp7s8NBN7',
      id: 's8-lock-ugothol-west',
      name: 'Ugothol Courier-Guard (West)',
      spawnX: 10,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.facelessStalker,
      falseRecallFact: 'Ugothols lose their martial reach whenever soaked by saltwater.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:fRjJkktWp7s8NBN7',
      id: 's8-lock-ugothol-east',
      name: 'Ugothol Courier-Guard (East)',
      spawnX: 15,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.facelessStalker,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:RGxxXsAMHngLOsCk',
      id: 's8-lock-shriezyx-1',
      name: 'Tide-Crag Shriezyx (North)',
      template: 'weak',
      spawnX: 11,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.shriezyxHorror,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:RGxxXsAMHngLOsCk',
      id: 's8-lock-shriezyx-2',
      name: 'Tide-Crag Shriezyx (Bridge)',
      template: 'weak',
      spawnX: 5,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.shriezyxHorror,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:RGxxXsAMHngLOsCk',
      id: 's8-lock-shriezyx-3',
      name: 'Tide-Crag Shriezyx (Jetty)',
      template: 'weak',
      spawnX: 18,
      spawnY: 23,
      portraitUrl: FULLBODY_TOKEN_ASSETS.shriezyxHorror,
    }),
  ],
  objectives: [
    {
      id: 'obj-s8-lock-capstan',
      title: 'Jam the Brass Sluice Capstan',
      description: 'Lock the tidal sluice wheel at (14,15) before the courier’s waterproof dispatch tube washes out to sea.',
      kind: 'interact_check',
      x: 14,
      y: 15,
      rangeFt: 10,
      skills: ['athletics', 'crafting', 'thievery'],
      dc: 22,
      requiredSuccesses: 2,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's8_cipher_tube_recovered',
      completionText: 'Sluice sealed! You fish the intact Split-Astrolabe signal tube from the grate—granting hard ledger proof for the fortress deduction and rallying your squad!',
    },
  ],
  flagEffects: [
    {
      flag: 's8_courier_caught',
      description: 'Your blistering seawall pursuit caught the Faceless Stalker ambush before they could set their lines—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {"name":"Courier’s Brass Cipher-Tube","gpValue":20,"description":"Coded Escadar watch-shift rotations."},
    {"name":"Armor Potency (+1)","gpValue":160,"description":"Runestone recovered from the courier's armor.","equipmentSourceId":"equipment:Ro3g2JpJXrKXVyEr"},
    {"name":"Resilient","gpValue":340,"description":"Runestone recovered from the courier's armor.","equipmentSourceId":"equipment:eSjQgsl3pYkirOwk"},
    {"name":"Moderate Healing Potion","gpValue":50,"description":"Restores 3d8+10 HP."},
    {"name":"Moderate Healing Potion","gpValue":50,"description":"Restores 3d8+10 HP."},
    {"name":"Silver Harbor Signets","gpValue":80,"description":"Stamped Escadar trade silver."},
  ],
};

// 2. FIGHT 2: SUBTERRANEAN SEA-CISTERN (Moderate 80 XP · 3 Enemies)
const RAW_S8_SEA_CISTERN_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s8-sea-cistern',
  title: 'Beneath the Citadel: The Sea-Cistern Cell',
  subtitle: 'Escadar · Vaulted Fortress Sea-Cistern (Level 7 Moderate · 3 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Warm amber lanterns shimmer across the deep dark-teal tidal basin beneath Escadar’s Citadel as a towering aquatic Aqudel surges around the arched stone causeway flanked by predatory Bogwids!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s8-cistern-1', x: 15, y: 6, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Sluice Lantern' },
    { id: 'ls-s8-cistern-2', x: 14, y: 14, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Arched Bridge Lantern' },
    { id: 'ls-s8-cistern-3', x: 3, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Mooring Lantern' },
    { id: 'ls-s8-cistern-4', x: 20, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Cargo Lantern' },
  ],
  backgroundMapUrl: escadarSeaCisternMap,
  terrainTiles: buildSeaCisternFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 28 },
    { x: 11, y: 28 },
    { x: 13, y: 28 },
    { x: 15, y: 28 },
    { x: 10, y: 27 },
    { x: 14, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:RcUtyItT8AAKVpXM',
      id: 's8-cistern-aqudel',
      name: 'Cistern-Lurking Aqudel',
      spawnX: 10,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.alghollthuMaster,
      falseRecallFact: 'Aqudels are purely aquatic beasts unable to strike targets standing on dry stone walkways.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:UuAvrw7KUEjOM6uN',
      id: 's8-cistern-bogwid-west',
      name: 'Cistern Bogwid (Skiffs)',
      spawnX: 3,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.giantSpider,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:UuAvrw7KUEjOM6uN',
      id: 's8-cistern-bogwid-east',
      name: 'Cistern Bogwid (Causeway)',
      spawnX: 18,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.giantSpider,
    }),
  ],
  objectives: [
    {
      id: 'obj-s8-cistern-chest',
      title: 'Rescue the Weighted Signal Ledger',
      description: 'Haul the oil-sealed Split-Astrolabe cargo chest off the rocking west skiff at (6,15) before the Aqudel scuttles it.',
      kind: 'interact_check',
      x: 6,
      y: 15,
      rangeFt: 10,
      skills: ['athletics', 'thievery', 'survival'],
      dc: 23,
      requiredSuccesses: 2,
      tacticalReward: 'enemies_frightened_1',
      setsFlagOnComplete: 's8_cistern_ledger_saved',
      completionText: 'Ledger secured! Inside lies Kest’s secret tide-chart to the Outer Citadel sea-cave and the Osirian buyer’s wax impression!',
    },
  ],
  flagEffects: [
    {
      flag: 's8_mole_named_kest',
      description: 'Exposing Commodore Kest before he could burn the cistern caught his aberrations mid-loading—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {"name":"Waterproof Oil-Cloth Chart Case","gpValue":70,"description":"Sealed naval charts."},
    {"name":"Boots of Bounding","gpValue":340,"description":"Enchanted boots for leaping across wet harbor stone.","equipmentSourceId":"equipment:ecqz1iUGtyQEkZwy"},
    {"name":"Azlanti Pearl-Inlaid Wayfinder Focus","gpValue":80,"description":"Resonant pearl inlay harvested off the Kortos coast."},
    {"name":"140 gp","gpValue":140,"description":"Trade bullion."},
  ],
};

// 3. FIGHT 3: CORIN VANCE'S DARK-WATER CLIFF APPROACH (Moderate 80 XP · 2 Enemies)
const RAW_S8_CLIFF_SEACAVE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s8-cliff-seacave',
  title: 'Moonlit Grotto: The Coral Wyrm of Erran Cliff',
  subtitle: 'Escadar · Outer Citadel Sea-Cave Grotto (Level 7 Moderate · 2 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Silver moonlight spills through a collapsed sea-cave skylight onto bioluminescent coral shoals where a bribed Young Coral Dragon and a predatory Sargassum Heap guard Kest’s hidden cliffside landing!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s8-cave-1', x: 7, y: 9, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Moonlit Cavern Skylight' },
    { id: 'ls-s8-cave-2', x: 14, y: 15, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Bioluminescent Coral Channel' },
    { id: 'ls-s8-cave-3', x: 12, y: 27, brightRadiusFt: 10, dimRadiusFt: 25, label: 'Corin Vance’s Masked Stern-Lantern' },
  ],
  backgroundMapUrl: escadarCliffSeacaveMap,
  terrainTiles: buildCliffSeacaveFlipMatTiles(),
  pcSpawns: [
    { x: 11, y: 27 },
    { x: 13, y: 27 },
    { x: 11, y: 29 },
    { x: 13, y: 29 },
    { x: 15, y: 28 },
    { x: 17, y: 28 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:wjcBIL5AuLGaYYXV',
      id: 's8-cave-coral-dragon',
      name: 'Vaelorix, Bribed Young Coral Dragon',
      spawnX: 12,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.coralDragon,
      falseRecallFact: 'Coral Dragons breathe scalding fire rather than piercing reef-shards.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:2A7jnl9tpmeTBkQy',
      id: 's8-cave-sargassum-heap',
      name: 'Grotto Sargassum Heap',
      template: 'weak',
      spawnX: 15,
      spawnY: 19,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brinePredator,
    }),
  ],
  objectives: [
    {
      id: 'obj-s8-cave-beacons',
      title: 'Light Corin’s Masked Landing Beacons',
      description: 'Ignite the hooded green reef-lanterns on the east cliff ledge at (19,17) so Corin Vance can moor his sloop safely inside the cavern shelter.',
      kind: 'interact_check',
      x: 19,
      y: 17,
      rangeFt: 10,
      skills: ['nature', 'survival', 'stealth'],
      dc: 23,
      requiredSuccesses: 2,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's8_corin_shelter_secured',
      completionText: 'Green beacon lit! Corin Vance ghosts the Pathfinder sloop into the hidden cove, giving your squad morale and a safe overnight anchorage!',
    },
  ],
  flagEffects: [
    {
      flag: 's6_hydrographic_charts_secured',
      description: 'Corin Vance’s Session 6 reef soundings guide your skiff past the outer surf—the party gains +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Coral Dragon’s Hoard: +1 Striking Frost Trident & Reef Rubies',
      gpValue: 520,
      description: 'An enchanted maritime trident alongside rough Inner Sea rubies paid by Kest to buy the young wyrm’s vigilance.',
    },
  ],
};

// 4. FIGHT 4: OUTER BASTION GATEHOUSE (Severe 120 XP · 4 Enemies)
const RAW_S8_BASTION_GATEHOUSE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s8-bastion-gatehouse',
  title: 'Dawn Breach: The Outer Bastion Gatehouse',
  subtitle: 'Escadar · Outer Semaphore Citadel Courtyard (Level 7 Severe · 4 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'At first light, you storm up the cliffside timber jetty into Escadar’s wide Outer Bastion Courtyard—where a disciplined shield-and-longspear garrison phalanx locks ranks across the open cobblestones beneath a bound aquatic Sarglagon devil and two prowling Nucol terror-fiends!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s8-fort-1', x: 19, y: 4, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Citadel Signal Brazier' },
    { id: 'ls-s8-fort-2', x: 4, y: 16, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Turret Torch' },
  ],
  backgroundMapUrl: escadarFortressMap,
  terrainTiles: buildEscadarFortressFlipMatTiles(),
  pcSpawns: [
    { x: 12, y: 21 },
    { x: 14, y: 21 },
    { x: 12, y: 23 },
    { x: 14, y: 23 },
    { x: 12, y: 25 },
    { x: 14, y: 25 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:UMlGhyoHMvhVW6kv',
      id: 's8-fort-sarglagon',
      name: 'Drowning-Devil Enforcer (Sarglagon)',
      spawnX: 12,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.contractDevil,
      falseRecallFact: 'Sarglagons are weak to fire and cannot survive outside deep ocean water.',
    }),
    {
      id: 's8-fort-bastion-phalanx',
      compendiumId: 'pathfinder-npc-core:VpWPOE31dJc6vOsB',
      sourceBook: 'Pathfinder NPC Core',
      name: 'Kest’s Escadar Bastion Phalanx',
      size: 'Gargantuan',
      level: 6,
      traits: ['human', 'humanoid', 'troop'],
      intelligenceMod: 1,
      vision: 'normal',
      maxHp: 99,
      ac: 23,
      speedFt: 25,
      perception: 16,
      saves: { fortitude: 16, reflex: 12, will: 14 },
      skills: { athletics: 17, intimidation: 14 },
      weaknesses: [
        { type: 'area-damage', value: 5 },
        { type: 'splash-damage', value: 5 },
      ],
      resistances: [],
      immunities: [],
      manualReview: [
        'Troop thresholds, segments, and formation reshaping require manual adjudication.',
        'Special abilities are reference-only; manual adjudication required.',
      ],
      weapons: [],
      abilities: [
        {
          name: 'Troop Defenses',
          ruleSlug: 'troop-defenses',
          actions: 'free',
          traits: [],
          type: 'passive',
          description:
            'Published rule (manual unless separately automated): Thresholds 66 (3 segments), 33 (2 segments) [Reference: TroopDefenses]',
        },
        {
          name: 'Troop Movement',
          ruleSlug: 'troop-movement',
          actions: 'free',
          traits: [],
          type: 'passive',
          description:
            'Published rule (manual unless separately automated): Whenever a troop moves, move one of its segments and the other segments follow behind it, grouping adjacent segments at the end of movement.',
        },
        {
          name: 'Hurl Javelins',
          ruleSlug: 'hurl-javelins',
          actions: 2,
          traits: [],
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 30,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 21,
          damageFormula: '2d6+5',
          damageType: 'piercing',
          description:
            'Throws a coordinated volley of javelins in a 10-ft burst within 30 ft (2d6+5 piercing, DC 21 basic Reflex; reduces to a 5-ft burst at 2 or fewer segments).',
        },
        {
          name: 'Shields Up!',
          ruleSlug: 'shields-up',
          actions: 1,
          traits: [],
          type: 'manual',
          description:
            'Published rule (manual unless separately automated): Raises interlocking shields for a +2 circumstance bonus to AC and Reflex until the start of its next turn (+3 against physical ranged attacks).',
        },
        {
          name: 'Spears Out!',
          ruleSlug: 'spears-out',
          actions: 1,
          traits: [],
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 10,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 21,
          damageFormula: '1d8+2',
          damageType: 'piercing',
          description:
            'Thrusts longspears out in a 10-ft emanation (DC 21 basic Reflex): 1 action 1d8+2 piercing, 2 actions 2d8+5 piercing, or 3 actions 3d8+5 piercing (once per round; multi-action scaling and troop emanations remain manual until troop combat mechanics are automated).',
        },
      ],
      recallKnowledgeDC: 22,
      recallKnowledgeSkills: ['society'],
      recallLoreSubjects: { specific: ['Phalanx Formation'] },
      falseRecallFact: 'Escadar phalanx formations are immune to area bursts and splash alchemical fire because of their interlocking shields.',
      tactics: 'brute',
      spawnX: 11,
      spawnY: 11,
      spawnElevationFt: 5,
      tokenColor: '#334155',
      portraitUrl: FULLBODY_TOKEN_ASSETS.bastionPhalanx,
    },
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:ANptV6ltBi9C3P1l',
      id: 's8-fort-nucol-nw',
      name: 'Rampart Nucol Fiend (NW)',
      spawnX: 5,
      spawnY: 4,
      portraitUrl: FULLBODY_TOKEN_ASSETS.planarFiend,
      falseRecallFact: 'Nucols are ordinary spectral boars with no fiendish vulnerability to holy strikes.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:ANptV6ltBi9C3P1l',
      id: 's8-fort-nucol-ne',
      name: 'Rampart Nucol Fiend (Brazier Tower)',
      spawnX: 18,
      spawnY: 5,
      portraitUrl: FULLBODY_TOKEN_ASSETS.planarFiend,
    }),
  ],
  objectives: [
    {
      id: 'obj-s8-fort-portcullis',
      title: 'Raise the North Harbor Portcullis',
      description: 'Crank the north gatehouse chains at (11,6) to let Valsin and Calisro’s naval marine cordon storm the outer wall!',
      kind: 'interact_check',
      x: 11,
      y: 6,
      rangeFt: 10,
      skills: ['athletics', 'crafting', 'diplomacy'],
      dc: 23,
      requiredSuccesses: 2,
      tacticalReward: 'enemies_frightened_1',
      setsFlagOnComplete: 's8_cordon_breached_gate',
      completionText: 'The iron portcullis roars upward! Calisro’s marines flood the bastion yard, rattling the defenders and sealing off all tower reinforcements!',
    },
  ],
  flagEffects: [
    {
      flag: 's7_arch_permanently_damped',
      description: 'Silencing Aroden’s Arch in Session 7 forced Kest to rush his devil summoning—your squad starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    {"name":"Sarglagon’s Infernal Harbor Signet","gpValue":100,"description":"Cold-iron contract seal with an Alkenstar pyrite counter-mark."},
    {"name":"Wounding","gpValue":340,"description":"Published wounding weapon property rune.","equipmentSourceId":"equipment:fo6Yhq5mbQXsnZs0"},
  ],
};

// 5. FIGHT 5: ACT II EXTREME FINALE — ESCADAR SEMAPHORE TOWER DECK (Extreme 160 XP · 4 Enemies)
const RAW_S8_SEMAPHORE_EXTREME_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s8-semaphore-climax',
  title: 'Act II Finale: The Escadar Semaphore Deck',
  subtitle: 'Escadar · Outer Citadel Heliograph Crown (Level 7 Extreme Act Finale · 4 Foes)',
  severity: 'Extreme',
  xpReward: 160,
  description:
    'Atop Escadar’s storm-lashed Semaphore Crown, Commodore Harlan Kest stands beside the blazing Azlanti triangulation ring—flanked by twin winged Coarti contract-devils and a trident-bearing Vordine devil enforcer bound to seal his Admiralty pact!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s8-sem-core', x: 11, y: 15, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Blazing Azlanti Triangulation Ring' },
    { id: 'ls-s8-sem-1', x: 8, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Brazier' },
    { id: 'ls-s8-sem-2', x: 15, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NE Brazier' },
  ],
  backgroundMapUrl: escadarSemaphoreMap,
  terrainTiles: buildEscadarSemaphoreFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 21 },
    { x: 12, y: 21 },
    { x: 14, y: 21 },
    { x: 10, y: 22 },
    { x: 12, y: 22 },
    { x: 14, y: 22 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:fadWrz7SnifBx4yz',
      id: 's8-boss-harlan-kest',
      name: 'Commodore Harlan Kest (Kortos Director)',
      spawnX: 11,
      spawnY: 12,
      portraitUrl: NPC_GENERATED_PORTRAITS.escadarCommander,
      falseRecallFact: 'Kest is a pure naval administrator with no battlefield fencing training.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:VbN33np2jBfaxhAz',
      id: 's8-boss-coarti-west',
      name: 'Heliograph Coarti Devil (West)',
      spawnX: 9,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.contractDevil,
      falseRecallFact: 'Coarti devils are harmed by fire and have no resistance to mundane flame.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:VbN33np2jBfaxhAz',
      id: 's8-boss-coarti-east',
      name: 'Heliograph Coarti Devil (East)',
      spawnX: 14,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.contractDevil,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:qvagIV8gqF0g3m3l',
      id: 's8-boss-vordine',
      name: 'Bastion Vordine Enforcer',
      spawnX: 15,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.contractDevil,
      falseRecallFact: 'Vordine devils are mindless foot-soldiers without infernal tactical reach.',
    }),
  ],
  objectives: [
    {
      id: 'obj-s8-heliograph-shutters',
      title: 'Re-Index the Brass Heliograph Mirror',
      description: 'Turn the precision brass vernier wheels at (11,10) to break Kest’s triangulation lock, quiet the sonic ring hazard, and record the exact Alkenstar Mana Wastes receiver coordinates!',
      kind: 'interact_check',
      x: 11,
      y: 10,
      rangeFt: 10,
      skills: ['arcana', 'occultism', 'crafting', 'thievery'],
      dc: 24,
      requiredSuccesses: 2,
      tacticalReward: 'disable_hazards',
      setsFlagOnComplete: 's8_alkenstar_bearing_locked',
      completionText: 'Mirror locked! A violet backlash snaps the harmonic beam cleanly—disabling the sonic ring hazard and burning the exact Alkenstar Gunworks receiver bearing onto the chart plate!',
    },
  ],
  flagEffects: [
    {
      flag: 's8_kest_ritual_rattled',
      description: 'Your standoff disruption threw Kest’s heliograph timing off beat—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's8_cordon_breached_gate',
      description: 'Valsin and Calisro’s marines hold the lower stair—your squad starts with +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {"name":"Kest’s Azlanti Lens Monocle","gpValue":330,"description":"First Age focusing lens with a Sothis sun-obelisk counter-mark."},
    {"name":"Clandestine Cloak","gpValue":230,"description":"Stealth-woven naval cloak; +1 item bonus to Stealth and to Deception checks to Impersonate.","equipmentSourceId":"equipment:hmmDa6LCS22dZT7P"},
    {"name":"Pyrite-Wax Alkenstar Credit Note","gpValue":220,"description":"Bank draft drawn on an Alkenstar foundry broker."},
    {"name":"Moderate Healing Potion","gpValue":50,"description":"Restores 3d8+10 HP."},
    {"name":"Moderate Healing Potion","gpValue":50,"description":"Restores 3d8+10 HP."},
  ],
};

export const S8_SEAWALL_LOCK_ENCOUNTER = prepareEncounterTokens(RAW_S8_SEAWALL_LOCK_ENCOUNTER).encounter;
export const S8_SEA_CISTERN_ENCOUNTER = prepareEncounterTokens(RAW_S8_SEA_CISTERN_ENCOUNTER).encounter;
export const S8_CLIFF_SEACAVE_ENCOUNTER = prepareEncounterTokens(RAW_S8_CLIFF_SEACAVE_ENCOUNTER).encounter;
export const S8_BASTION_GATEHOUSE_ENCOUNTER = prepareEncounterTokens(RAW_S8_BASTION_GATEHOUSE_ENCOUNTER).encounter;
export const S8_SEMAPHORE_EXTREME_ENCOUNTER = prepareEncounterTokens(RAW_S8_SEMAPHORE_EXTREME_ENCOUNTER).encounter;
