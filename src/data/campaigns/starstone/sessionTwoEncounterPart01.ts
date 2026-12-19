import {
  CombatEncounterData,
  GridTile,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import { instantiateCreature } from '../../../lib/bestiary';
import { FULLBODY_TOKEN_ASSETS, FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';

const precipiceAlleyMap = FUTURE_SESSION_BATTLEMAPS.precipiceAlleyMap;
const lanternAlleyMap = FUTURE_SESSION_BATTLEMAPS.lanternAlleyMap;
export const precipiceTownhouseMap = FUTURE_SESSION_BATTLEMAPS.precipiceTownhouseMap;

/**
 * 24x32 (3:4 portrait) Precipice Quarter Broken Angel Fountain & Night Alley Flip-Mat.
 * Aligned to precipice_alley_battlemap artwork (24 columns x 32 rows).
 */
function buildPrecipiceAlleyFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // NW townhouse block
  for (let x = 0; x <= 4; x++) {
    for (let y = 0; y <= 6; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Collapsed Townhouse' });
    }
  }

  // North-center ruined house
  for (let x = 10; x <= 15; x++) {
    for (let y = 0; y <= 6; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Shuttered Tenement' });
    }
  }

  // NE collapsed stone ruins & walls
  for (let x = 18; x <= 23; x++) {
    for (let y = 0; y <= 5; y++) {
      if (x >= 18 && x <= 20 && y >= 3 && y <= 5) {
        add({ x, y, terrain: 'difficult', elevationFt: 0, label: 'Fallen Masonry' });
      } else {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Ruined Masonry Wall' });
      }
    }
  }
  for (let x = 16; x <= 17; x++) {
    for (let y = 1; y <= 4; y++) {
      add({ x, y, terrain: 'difficult', elevationFt: 0, movementTerrainCause: 'rubble', label: 'Quake Rubble' });
    }
  }

  // West building facade (runs along western street edge)
  for (let x = 0; x <= 4; x++) {
    for (let y = 10; y <= 23; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Slate-Roofed Tenement' });
    }
  }
  // SW collapsed corner ruin
  for (let x = 0; x <= 4; x++) {
    for (let y = 27; y <= 31; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Shattered Tenement Corner' });
    }
  }

  // East building facade
  for (let x = 20; x <= 23; x++) {
    for (let y = 10; y <= 20; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Chelish Rowhouse' });
    }
  }

  // Central Broken Angel Fountain (statue blocks LoS; basin is shallow water -2.5 ft)
  add({ x: 13, y: 14, terrain: 'wall', blocksLight: true, label: 'Broken Angel Statue' });
  for (let x = 11; x <= 15; x++) {
    for (let y = 12; y <= 16; y++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Stagnant Fountain Basin' });
    }
  }
  // Crumbled fountain rim & fallen stonework (Low Cover +2 AC)
  const fountainCover: Array<[number, number]> = [
    [10, 15], [11, 16], [11, 17], [12, 17], [15, 11], [16, 12],
  ];
  for (const [cx, cy] of fountainCover) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Crumbled Fountain Rim' });
  }

  // SE iron-gated estate courtyard (fence walls except open double gate at x=16..18)
  for (let x = 12; x <= 23; x++) {
    if (x >= 16 && x <= 18) continue;
    add({ x, y: 21, terrain: 'wall', blocksLight: false, label: 'Wrought-Iron Estate Fence' });
  }
  for (let y = 22; y <= 31; y++) {
    add({ x: 12, y, terrain: 'wall', blocksLight: false, label: 'Wrought-Iron Estate Fence' });
  }
  // Courtyard interior quake rubble (Difficult Terrain)
  for (const [rx, ry] of [
    [13, 23], [14, 23], [15, 23], [13, 24], [14, 24], [15, 24], [13, 25], [14, 25],
    [19, 24], [20, 24], [21, 24], [22, 24], [19, 25], [20, 25], [21, 25], [22, 25], [20, 26], [21, 26],
  ] as Array<[number, number]>) {
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, movementTerrainCause: 'rubble', label: 'Collapsed Courtyard Rubble' });
  }

  // Abandoned wooden handcarts & crate stacks (Low Cover +2 AC).
  // Individual ground-level crates are liftable; the remaining mixed cart/stack tiles are not.
  const liftableCrates = new Set(['5,12', '5,17', '19,13', '19,14', '19,17', '19,18']);
  for (const [cx, cy] of [
    [6, 3], [7, 3], [6, 4],
    [5, 12], [5, 13], [5, 17], [5, 18],
    [19, 13], [19, 14], [19, 17], [19, 18],
    [10, 24], [11, 24], [10, 25], [11, 25],
    [11, 21], [11, 22], [10, 28], [11, 28], [10, 30], [11, 30],
    [14, 29], [15, 29], [21, 29], [22, 29],
  ] as Array<[number, number]>) {
    const liftable = liftableCrates.has(`${cx},${cy}`);
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: liftable ? 'Liftable merchant crate' : 'Abandoned Cart & Crates', ...(liftable ? {objectKind:'crate' as const} : {}) });
  }

  // Two separate merchant crates beside the lookout's starting position.
  for (const [x, y] of [[17, 9], [17, 10]]) {
    add({ x, y, terrain:'cover', blocksLight:false, label:'Liftable merchant crate', objectKind:'crate' });
  }

  // Steaming Sewer Grate in the southern avenue
  add({ x: 7, y: 26, terrain: 'difficult', elevationFt: 0, label: 'Steaming Sewer Grate' });

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Rain-Slick Precipice Lantern-Alley & Estate Gatehouse Flip-Mat.
 * Aligned to lantern_alley_battlemap artwork (24 columns x 32 rows).
 */
function buildLanternAlleyFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // West slate-roofed tenements (north block y=0..13, south block y=17..31; cross-alley open y=14..16)
  for (let x = 0; x <= 5; x++) {
    for (let y = 0; y <= 13; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Slate-Roofed Tenement' });
    }
    for (let y = 17; y <= 31; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Chelish Rowhouse' });
    }
  }

  // East slate-roofed tenements (north block y=0..14; cross-alley open y=15..17)
  for (let x = 18; x <= 23; x++) {
    for (let y = 0; y <= 14; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Shuttered Tenement' });
    }
  }

  // SE wrought-iron estate gatehouse & courtyard fence (double gate open at x=18, y=23..26)
  for (let x = 18; x <= 23; x++) {
    add({ x, y: 18, terrain: 'wall', blocksLight: false, label: 'Wrought-Iron Estate Fence' });
  }
  for (let y = 19; y <= 31; y++) {
    if (y >= 23 && y <= 26) continue;
    add({ x: 18, y, terrain: 'wall', blocksLight: false, label: 'Wrought-Iron Estate Fence' });
  }
  for (let x = 21; x <= 23; x++) {
    for (let y = 28; y <= 31; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Estate Gatehouse Wing' });
    }
  }

  // Overturned wooden handcarts & sidewalk crate stacks (Low Cover +2 AC)
  for (const [cx, cy, label] of [
    [8, 6, 'Abandoned Handcart'], [9, 6, 'Abandoned Handcart'], [8, 7, 'Abandoned Handcart'], [9, 7, 'Abandoned Handcart'],
    [16, 2, 'Merchant Crates & Barrels'], [17, 2, 'Merchant Crates & Barrels'],
    [16, 3, 'Merchant Crates & Barrels'], [17, 3, 'Merchant Crates & Barrels'],
    [17, 11, 'Stacked Provisions'], [17, 12, 'Stacked Provisions'], [17, 13, 'Stacked Provisions'],
    [6, 19, 'Sidewalk Crates'], [6, 20, 'Sidewalk Crates'], [6, 21, 'Sidewalk Crates'],
    [17, 19, 'Gatehouse Crate Stack'], [17, 20, 'Gatehouse Crate Stack'], [17, 21, 'Gatehouse Crate Stack'],
    [8, 24, 'Overturned Handcart'], [9, 24, 'Overturned Handcart'], [8, 25, 'Overturned Handcart'], [9, 25, 'Overturned Handcart'],
    [8, 28, 'Overturned Handcart'], [9, 28, 'Overturned Handcart'], [8, 29, 'Overturned Handcart'], [9, 29, 'Overturned Handcart'],
    [17, 28, 'Sidewalk Barrels'], [17, 29, 'Sidewalk Barrels'], [17, 30, 'Sidewalk Barrels'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Steaming sewer grates & rain-slick puddles (Difficult Terrain)
  for (const [dx, dy, label] of [
    [14, 3, 'North Storm Grate'],
    [9, 15, 'Steaming Sewer Grate'],
    [9, 16, 'Steaming Sewer Grate'],
    [15, 7, 'Rain-Slick Gutter Puddle'],
    [15, 22, 'Rain-Slick Gutter Puddle'],
  ] as Array<[number, number, string]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label });
  }

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Haunted Chelish Townhouse & Flooded Astrolabe Cellar Flip-Mat.
 * Aligned to precipice_townhouse_battlemap artwork (24 columns x 32 rows).
 */
export function buildPrecipiceTownhouseFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Outer townhouse perimeter masonry walls (x=2, x=21, y=2, y=26)
  for (let x = 2; x <= 21; x++) {
    add({ x, y: 2, terrain: 'wall', blocksLight: true, label: 'Townhouse Masonry Wall' });
    // Keep foyer arched entry (x=6..9) and breached southern cellar wall (x=14..15) open
    if ((x >= 6 && x <= 9) || (x >= 14 && x <= 15)) continue;
    add({ x, y: 26, terrain: 'wall', blocksLight: true, label: 'Townhouse Masonry Wall' });
  }
  for (let y = 3; y <= 25; y++) {
    add({ x: 2, y, terrain: 'wall', blocksLight: true, label: 'Townhouse Masonry Wall' });
    add({ x: 21, y, terrain: 'wall', blocksLight: true, label: 'Townhouse Masonry Wall' });
  }

  // Interior partition walls matching exact room layout
  for (let y = 3; y <= 10; y++) {
    add({ x: 9, y, terrain: 'wall', blocksLight: true, label: 'Interior Stone Partition' });
    add({ x: 15, y, terrain: 'wall', blocksLight: true, label: 'Interior Stone Partition' });
  }
  // Upper-to-mid horizontal wall (doorway open at x=12..13)
  for (let x = 3; x <= 15; x++) {
    if (x === 12 || x === 13) continue;
    add({ x, y: 10, terrain: 'wall', blocksLight: true, label: 'Timber & Plaster Partition' });
  }
  // Wall dividing upper-east bedroom from flooded cellar
  for (let x = 15; x <= 20; x++) {
    add({ x, y: 12, terrain: 'wall', blocksLight: true, label: 'Cellar Retaining Wall' });
  }
  // Central N-S spine wall dividing western foyer/hall from eastern cellar stairs & water
  for (let y = 13; y <= 25; y++) {
    if (y === 13 || y === 14) continue; // Top landing opening onto cellar stairs
    add({ x: 11, y, terrain: 'wall', blocksLight: true, label: 'Central Masonry Spine' });
  }
  // Foyer-to-hall stone divider (doorway open at x=7..8)
  for (let x = 3; x <= 10; x++) {
    if (x === 7 || x === 8) continue;
    add({ x, y: 20, terrain: 'wall', blocksLight: true, label: 'Foyer Arch Partition' });
  }
  // Short wall partitioning flooded cellar study from emerald astrolabe sanctum
  for (let x = 16; x <= 20; x++) {
    add({ x, y: 20, terrain: 'wall', blocksLight: true, label: 'Cellar Vault Partition' });
  }

  // Upper floor gaping collapse holes (water-filled drops -2.5 ft)
  const addCollapsePit = (x0: number, x1: number, y0: number, y1: number) => {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Collapsed Floorboard Pit' });
      }
    }
  };
  addCollapsePit(11, 13, 6, 9);
  addCollapsePit(5, 8, 13, 15);
  addCollapsePit(17, 19, 8, 11);

  // Wooden cellar stairs descending from upper hall (+2.5 ft -> 0 -> -2.5 ft)
  for (let x = 12; x <= 13; x++) {
    add({ x, y: 13, terrain: 'open', elevationFt: 2.5, label: 'Top of Cellar Stairs' });
    add({ x, y: 14, terrain: 'open', elevationFt: 0, label: 'Slick Wooden Stairs' });
    add({ x, y: 15, terrain: 'open', elevationFt: 0, label: 'Slick Wooden Stairs' });
    add({ x, y: 16, terrain: 'open', elevationFt: -2.5, label: 'Submerged Lower Steps' });
  }

  // Flooded Cellar & Emerald Astrolabe Sanctum (-2.5 ft knee-deep black water)
  for (let x = 12; x <= 20; x++) {
    for (let y = 13; y <= 25; y++) {
      // Floating desks, upturned benches & wine barrels provide Low Cover (+2 AC)
      const isCover =
        (x === 17 && y === 15) ||
        (x === 18 && y === 15) ||
        (x === 18 && y === 16) ||
        (x === 15 && y === 17) ||
        (x === 17 && y === 19) ||
        (x === 18 && y === 19) ||
        (x === 12 && y === 21) ||
        (x === 12 && y === 23) ||
        (x === 12 && y === 24);
      if (isCover) {
        add({ x, y, terrain: 'cover', elevationFt: -2.5, blocksLight: false, label: 'Floating Desk / Cellar Casks' });
      } else {
        add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Flooded Cellar Water' });
      }
    }
  }

  // Collapsed foyer rubble & breached southern cellar rubble (Difficult Terrain)
  for (const [rx, ry] of [
    [3, 18], [4, 18], [5, 18], [3, 19], [4, 19], [5, 19],
    [3, 22], [4, 22], [3, 23], [4, 23], [4, 24],
    [14, 26], [15, 26], [14, 27], [15, 27],
  ] as Array<[number, number]>) {
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, movementTerrainCause: 'rubble', label: 'Collapsed Masonry Rubble' });
  }

  // Upper floor elevated sagging timber floorboards (+2.5 ft)
  for (let x = 3; x <= 20; x++) {
    for (let y = 3; y <= 19; y++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Rotting Timber Floor' });
    }
  }

  return tiles;
}

const RAW_PRECIPICE_FOUNTAIN_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s2-precipice-fountain',
  title: 'Night Skirmish at the Broken Angel Fountain',
  subtitle: '24×32 Precipice Quarter Night Flip-Mat · Gas Lamps, Fountain Basin & Steaming Sewer Grate',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Cold fog coils across the cracked flagstones of the Precipice Quarter plaza. Eight sputtering gas lamps cast pools of amber against the shattered angel fountain as a Split-Astrolabe shadow blade, a gutter lookout, and a pair of spiteful sewer mitflits converge from the broken stonework!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dark',
  lightSources: [
    { id: 'pf-l1', x: 5, y: 6, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NW Corner Gas Lamp' },
    { id: 'pf-l2', x: 10, y: 6, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Avenue Lamp' },
    { id: 'pf-l3', x: 20, y: 6, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NE Ruin Lamp' },
    { id: 'pf-l4', x: 5, y: 11, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Plaza Lamp' },
    { id: 'pf-l5', x: 20, y: 11, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Plaza Lamp' },
    { id: 'pf-l6', x: 5, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'SW Alley Lamp' },
    { id: 'pf-l7', x: 10, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Fountain Lamp' },
    { id: 'pf-l8', x: 20, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Estate Gate Lamp' },
  ],
  darknessZones: [],
  backgroundMapUrl: precipiceAlleyMap,
  terrainTiles: buildPrecipiceAlleyFlipMatTiles(),
  pcSpawns: [
    { x: 7, y: 23 },
    { x: 8, y: 23 },
    { x: 7, y: 24 },
    { x: 8, y: 24 },
  ],
  lootDrops: [
    { name: 'Ghost Charge (Lesser)', gpValue: 4, description: 'Alchemical bomb (1d8 vitality + enfeebled 1 to undead).' },
    { name: 'Debt-Broker’s Route Slip & 14 gp', gpValue: 14, description: 'Marks House Vaelen’s cellar schedule and an Aspis Puddles drop.' },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-npc-core:Aktz95gNNzfAiTzk',id:'s2-fountain-assassin',name:'Split-Astrolabe Shadow Blade',spawnX:16,spawnY:16,portraitUrl:FULLBODY_TOKEN_ASSETS.aspisAssassin,tokenColor:'#5B3A70'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s2-fountain-crossbow',name:'Precipice Alley Lookout',spawnX:16,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.precipiceAlleyLookout,tokenColor:'#9D4F5E'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:kkAllKGsVCZVGFpf',id:'s2-fountain-rat-1',name:'Precipice Sewer Mitflit (West)',spawnX:9,spawnY:17,portraitUrl:FULLBODY_TOKEN_ASSETS.sewerMitflit,tokenColor:'#8A6240'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:kkAllKGsVCZVGFpf',id:'s2-fountain-mitflit-2',name:'Precipice Sewer Mitflit (East)',spawnX:14,spawnY:18,portraitUrl:FULLBODY_TOKEN_ASSETS.sewerMitflit,tokenColor:'#8A6240'}),
  ],
};

export const PRECIPICE_FOUNTAIN_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_PRECIPICE_FOUNTAIN_ENCOUNTER).encounter;

const RAW_LANTERN_ALLEY_AMBUSH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s2-lantern-alley-ambush',
  isAmbush: true,
  title: 'Lantern-Alley Ambush: The Debt-Broker’s Sweep',
  subtitle: '24×32 Precipice Approach Flip-Mat · Rain-Slick Avenue, Gas Lamps & Estate Gatehouse',
  severity: 'Moderate',
  xpReward: 90,
  description:
    'As you close on House Vaelen’s leaning facade through the northern Precipice avenue, shutters slam shut along the tenements and a six-strong debt-broker street-pack—two lantern-runners loosing a brace of alley guard hounds and two foaming sewer rats—surges out beneath the flickering gas lamps to swarm the lane!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dark',
  lightSources: [
    { id: 'la-l1', x: 8, y: 2, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NW Avenue Gas Lamp' },
    { id: 'la-l2', x: 15, y: 1, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NE Avenue Gas Lamp' },
    { id: 'la-l3', x: 15, y: 10, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Mid-Avenue Lamp' },
    { id: 'la-l4', x: 15, y: 19, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Estate Gatehouse Lamp' },
    { id: 'la-l5', x: 8, y: 22, brightRadiusFt: 15, dimRadiusFt: 30, label: 'SW Avenue Gas Lamp' },
    { id: 'la-l6', x: 15, y: 30, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Avenue Lamp' },
  ],
  darknessZones: [],
  backgroundMapUrl: lanternAlleyMap,
  terrainTiles: buildLanternAlleyFlipMatTiles(),
  pcSpawns: [
    { x: 7, y: 5 },
    { x: 8, y: 5 },
    { x: 8, y: 4 },
    { x: 9, y: 4 },
  ],
  lootDrops: [
    { name: 'Oil of Potency', gpValue: 7, description: 'Coats a weapon for 1 minute as a +1 Striking weapon.' },
    { name: 'Spell Scroll (1st-Rank Soothe)', gpValue: 4, description: 'Restores 1d10+4 HP and grants +2 vs mental effects.' },
  ],
  flagEffects: [
    {
      flag: 's2_calisro_ally',
      description: 'Venture-Captain Calisro Benarry’s marked rooftop sightlines grant +2 Party Initiative!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's2_cutthroat_caught',
      description: 'Capturing the alley runner earlier catches the debt-broker’s sweep team Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's2_street_witnesses',
      description: 'Precipice neighbors rallied by your street ballad drove off two of the broker’s lookouts and hounds before the ambush (drops fight to 60 XP)!',
      effectType: 'enemy_reinforcement_removed',
    },
  ],
  objectives: [
    {
      id: 'obj-s2-alley-scatter',
      title: 'Scatter the Alley Pack',
      description: 'Once the six-strong street-pack drops below half combined HP, drive off the handlers and whistle the hounds down to break the ambush early.',
      kind: 'morale_surrender',
      requiredSuccesses: 1,
      actions: 1,
      skills: ['intimidation', 'nature', 'deception'],
      dc: 15,
      unlockWhenEnemyHpPctBelow: 55,
      endsCombatOnComplete: true,
      tacticalReward: 'enemies_frightened_1',
      setsFlagOnComplete: 's2_alley_pack_routed',
      completionText: 'The surviving handlers and alley hounds bolt down the fog lane immediately!',
    },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-monster-core:FWLTPQZzrVsokXHb',id:'s2-alley-enforcer',name:'Puddles Street-Spotter Lead',spawnX:8,spawnY:10,portraitUrl:FULLBODY_TOKEN_ASSETS.streetSpotterLead,tokenColor:'#A8564B'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:FWLTPQZzrVsokXHb',id:'s2-alley-spotter-2',name:'Alley Lantern-Runner',spawnX:10,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.alleyLanternRunner,tokenColor:'#9D4F5E',conditionalFlag:'s2_street_witnesses',spawnOnlyIfFlag:false}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:KHTYbQgR5hnFZdGL',id:'s2-alley-hound-1',name:'Alley Guard Hound (West)',spawnX:6,spawnY:11,portraitUrl:FULLBODY_TOKEN_ASSETS.guardMastiff,tokenColor:'#B57A42'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:KHTYbQgR5hnFZdGL',id:'s2-alley-hound-2',name:'Alley Guard Hound (East)',spawnX:12,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.guardMastiff,tokenColor:'#B57A42',conditionalFlag:'s2_street_witnesses',spawnOnlyIfFlag:false}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:iIJPJcDT8wlJ8z5M',id:'s2-alley-rat-1',name:'Gutter Plague Rat (North)',spawnX:15,spawnY:8,portraitUrl:FULLBODY_TOKEN_ASSETS.giantRat,tokenColor:'#8A6240'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:iIJPJcDT8wlJ8z5M',id:'s2-alley-rat-2',name:'Gutter Plague Rat (East)',spawnX:17,spawnY:10,portraitUrl:FULLBODY_TOKEN_ASSETS.giantRat,tokenColor:'#8A6240'}),
  ],
};

export const LANTERN_ALLEY_AMBUSH_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_LANTERN_ALLEY_AMBUSH_ENCOUNTER).encounter;
