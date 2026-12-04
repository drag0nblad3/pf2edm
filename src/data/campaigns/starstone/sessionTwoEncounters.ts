import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import { instantiateCreature } from '../../../lib/bestiary';
import { FULLBODY_TOKEN_ASSETS, FUTURE_SESSION_BATTLEMAPS, NPC_GENERATED_PORTRAITS } from '../../tokenAssets';

const precipiceAlleyMap = FUTURE_SESSION_BATTLEMAPS.precipiceAlleyMap;
const precipiceTownhouseMap = FUTURE_SESSION_BATTLEMAPS.precipiceTownhouseMap;
const absalomFloodedCellarMap = FUTURE_SESSION_BATTLEMAPS.absalomFloodedCellarMap;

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
      add({ x, y, terrain: 'difficult', elevationFt: 0, label: 'Quake Rubble' });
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
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Collapsed Courtyard Rubble' });
  }

  // Abandoned wooden handcarts & crate stacks (Low Cover +2 AC)
  for (const [cx, cy] of [
    [6, 3], [7, 3], [6, 4],
    [5, 12], [5, 13], [5, 17], [5, 18],
    [19, 13], [19, 14], [19, 17], [19, 18],
    [10, 24], [11, 24], [10, 25], [11, 25],
    [11, 21], [11, 22], [10, 28], [11, 28], [10, 30], [11, 30],
    [14, 29], [15, 29], [21, 29], [22, 29],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Abandoned Cart & Crates' });
  }

  // Steaming Sewer Grate in the southern avenue
  add({ x: 7, y: 26, terrain: 'difficult', elevationFt: 0, label: 'Steaming Sewer Grate' });

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Haunted Chelish Townhouse & Flooded Astrolabe Cellar Flip-Mat.
 * Aligned to precipice_townhouse_battlemap artwork (24 columns x 32 rows).
 */
function buildPrecipiceTownhouseFlipMatTiles(): GridTile[] {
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
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Collapsed Masonry Rubble' });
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
    'Cold fog coils across the cracked flagstones of the Precipice Quarter plaza. Eight sputtering gas lamps cast pools of amber against the shattered angel fountain as a Split-Astrolabe shadow blade, a gutter lookout, and two plague-ridden cellar rats converge from the broken stonework!',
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
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s2-fountain-crossbow',name:'Precipice Alley Lookout',spawnX:16,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.aspisCrossbowman,tokenColor:'#9D4F5E'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:iIJPJcDT8wlJ8z5M',id:'s2-fountain-rat-1',name:'Precipice Plague Sewer Rat (West)',spawnX:9,spawnY:17,portraitUrl:FULLBODY_TOKEN_ASSETS.giantRat,tokenColor:'#8A6240'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:iIJPJcDT8wlJ8z5M',id:'s2-fountain-rat-2',name:'Precipice Plague Sewer Rat (East)',spawnX:14,spawnY:18,portraitUrl:FULLBODY_TOKEN_ASSETS.giantRat,tokenColor:'#8A6240'}),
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
    { id: 'la-l1', x: 5, y: 6, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NW Corner Gas Lamp' },
    { id: 'la-l2', x: 10, y: 6, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Avenue Lamp' },
    { id: 'la-l3', x: 20, y: 6, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NE Ruin Lamp' },
    { id: 'la-l4', x: 5, y: 11, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Plaza Lamp' },
    { id: 'la-l5', x: 20, y: 11, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Plaza Lamp' },
    { id: 'la-l6', x: 5, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'SW Alley Lamp' },
    { id: 'la-l7', x: 10, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Fountain Lamp' },
    { id: 'la-l8', x: 20, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Estate Gate Lamp' },
  ],
  darknessZones: [],
  backgroundMapUrl: precipiceAlleyMap,
  terrainTiles: buildPrecipiceAlleyFlipMatTiles(),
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
    instantiateCreature({compendiumId:'pathfinder-monster-core:FWLTPQZzrVsokXHb',id:'s2-alley-enforcer',name:'Puddles Street-Spotter Lead',spawnX:8,spawnY:10,portraitUrl:FULLBODY_TOKEN_ASSETS.dockBruiser,tokenColor:'#A8564B'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:FWLTPQZzrVsokXHb',id:'s2-alley-spotter-2',name:'Alley Lantern-Runner',spawnX:10,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.aspisCrossbowman,tokenColor:'#9D4F5E',conditionalFlag:'s2_street_witnesses',spawnOnlyIfFlag:false}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:KHTYbQgR5hnFZdGL',id:'s2-alley-hound-1',name:'Alley Guard Hound (West)',spawnX:6,spawnY:11,portraitUrl:FULLBODY_TOKEN_ASSETS.guardMastiff,tokenColor:'#B57A42'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:KHTYbQgR5hnFZdGL',id:'s2-alley-hound-2',name:'Alley Guard Hound (East)',spawnX:12,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.guardMastiff,tokenColor:'#B57A42',conditionalFlag:'s2_street_witnesses',spawnOnlyIfFlag:false}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:iIJPJcDT8wlJ8z5M',id:'s2-alley-rat-1',name:'Gutter Plague Rat (North)',spawnX:15,spawnY:8,portraitUrl:FULLBODY_TOKEN_ASSETS.giantRat,tokenColor:'#8A6240'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:iIJPJcDT8wlJ8z5M',id:'s2-alley-rat-2',name:'Gutter Plague Rat (East)',spawnX:17,spawnY:10,portraitUrl:FULLBODY_TOKEN_ASSETS.giantRat,tokenColor:'#8A6240'}),
  ],
};

export const LANTERN_ALLEY_AMBUSH_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_LANTERN_ALLEY_AMBUSH_ENCOUNTER).encounter;

const RAW_TOWNHOUSE_UPPER_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s2-townhouse-upper',
  title: 'Risen Watch of House Vaelen',
  subtitle: '24×32 Haunted Chelish Townhouse · Rotting Joists, Floor Pits & Creeping Sewer Slime',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Rain drums through the shattered roof of House Vaelen as the sconces dim to icy blue. Rising solo from the drowned parlor stairwell is a terrifying Drowned Cellar-Shadow—a hungry, incorporeal remnant of House Vaelen’s fallen watch stretching clawed silhouettes across the rotting joists!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'th-s1', x: 8, y: 3, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NW Parlor Sconce' },
    { id: 'th-s2', x: 16, y: 3, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NE Gallery Sconce' },
    { id: 'th-s3', x: 20, y: 9, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Study Sconce' },
    { id: 'th-s4', x: 3, y: 13, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Hall Sconce' },
    { id: 'th-s5', x: 10, y: 16, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Stairwell Sconce' },
    { id: 'th-s6', x: 10, y: 23, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Foyer Sconce' },
    { id: 'th-emerald', x: 16, y: 22, brightRadiusFt: 15, dimRadiusFt: 25, label: 'Sunken Emerald Lantern' },
  ],
  darknessZones: [],
  backgroundMapUrl: precipiceTownhouseMap,
  terrainTiles: buildPrecipiceTownhouseFlipMatTiles(),
  pcSpawns: [
    { x: 6, y: 23 },
    { x: 7, y: 23 },
    { x: 8, y: 23 },
    { x: 7, y: 24 },
  ],
  lootDrops: [
    { name: 'Minor Healing Potion', gpValue: 4, description: 'Tucked into a waterproof leather satchel by the foyer arch (1d8 HP).' },
    { name: 'Silvered Chelish Signet & 8 gp', gpValue: 8, description: 'Bears the cracked crest of House Vaelen.' },
  ],
  flagEffects: [
    {
      flag: 's2_joists_mapped',
      description: 'Mapping the load-bearing joists and spotting the haunt early grants +2 Party Initiative!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's2_milo_spotter',
      description: 'Milo Fenwick’s warning about the stairwell haunt catches the Drowned Cellar-Shadow Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's2_lantern_key_gained',
      description: 'Using Dalen Korr’s rusted Watch key to slip House Vaelen’s side latch catches the haunt Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-monster-core:VotlWUsFKdOrHWF6',id:'s2-cellar-shadow-boss',name:'Drowned Cellar-Shadow of House Vaelen',spawnX:9,spawnY:15,portraitUrl:FULLBODY_TOKEN_ASSETS.undeadSpecter,tokenColor:'#312E81',falseRecallFact:'House Vaelen’s cellar shadow is corporeal and vulnerable only to nonmagical iron blades.'}),
  ],
};

export const TOWNHOUSE_UPPER_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_TOWNHOUSE_UPPER_ENCOUNTER).encounter;

const RAW_SUNKEN_LANTERN_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s2-sunken-lantern-climax',
  title: 'Climax: The Sunken Lantern Sanctum',
  subtitle: '24×32 Flooded Cellar Flip-Mat · Emerald Lantern Glow, Golden Astrolabe Circle & Floating Cover',
  severity: 'Severe',
  xpReward: 115,
  description:
    'Knee-deep black water laps against floating desks and rotting wine casks at the foot of the townhouse stairs. In the southern vault, an eerie emerald-green lantern floats inches above a golden Azlanti astrolabe circle etched into the stone floor. Bound to its cold flame, the spectral shade of Archivist Vaelen wails in harmonic dissonance while a Split-Astrolabe shadow infiltrator scrambles to finish copying the final cipher!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dark',
  lightSources: [
    { id: 'cl-s1', x: 10, y: 16, brightRadiusFt: 10, dimRadiusFt: 25, label: 'Stairwell Sconce' },
    { id: 'cl-s2', x: 20, y: 17, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Cellar Sconce' },
    { id: 'cl-emerald', x: 16, y: 22, brightRadiusFt: 20, dimRadiusFt: 35, label: 'Haunted Emerald Lantern' },
  ],
  darknessZones: [],
  backgroundMapUrl: precipiceTownhouseMap,
  terrainTiles: buildPrecipiceTownhouseFlipMatTiles(),
  pcSpawns: [
    { x: 12, y: 14 },
    { x: 13, y: 14 },
    { x: 12, y: 15 },
    { x: 13, y: 15 },
  ],
  lootDrops: [
    { name: '+1 Silvered Dagger (Potency Rune)', gpValue: 35, description: 'Etched with a clean +1 weapon potency rune; bypasses spectral defenses.' },
    { name: 'Vaelen’s Azlanti Astrolabe Rubbings', gpValue: 20, description: 'First Age harmonic chart linking Absalom, Diobel, and the Arch of Aroden.' },
    { name: 'Lesser Healing Potion', gpValue: 12, description: 'Recovered from the infiltrator’s waterproof satchel (2d8+5 HP).' },
  ],
  flagEffects: [
    {
      flag: 's2_cellar_flank_found',
      description: 'Entering quietly via the culvert breach catches the cellar infiltrator & guards Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's2_fountain_cleared',
      description: 'Defeating the fountain lookout squad grants +2 Party Initiative in the cellar!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's2_lantern_ward_known',
      description: 'Master Sorrina Westyr’s harmonic ward grants every Pathfinder Blessed (+1 attack & +5 temp HP)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's2_cutthroat_caught',
      description: 'Capturing the alley cutthroat prevents their cellar vermin reinforcement from arriving.',
      effectType: 'enemy_reinforcement_removed',
    },
  ],
  objectives: [
    {
      id: 'obj-s2-pacify-lantern',
      title: 'Pacify the Haunted Emerald Lantern',
      description: 'Move within 10 ft of the floating Emerald Lantern (16, 22) and calm its resonant dissonance twice to break its hold on Vaelen’s shade.',
      kind: 'interact_check',
      x: 16,
      y: 22,
      requiredSuccesses: 2,
      actions: 1,
      skills: ['religion', 'occultism', 'thievery'],
      dc: 16,
      tacticalReward: 'enemies_frightened_1',
      setsFlagOnComplete: 's2_lantern_calmed',
      completionText: 'The emerald flame softens—rattling all foes (Frightened 1) and leaving a Quelled Emerald Wick-Charm!',
      bonusLoot: {
        name: 'Quelled Emerald Wick-Charm',
        gpValue: 10,
        description: 'A spirit-calmed brass lantern talisman recovered from House Vaelen’s flooded cellar.',
      },
    },
  ],
  enemies: [
    {
      id: 's2-vaelen-specter',
      name: 'Lantern-Bound Archivist Vaelen',
      level: 3,
      traits: ['Undead', 'Spirit', 'Incorporeal'],
      vision: 'darkvision',
      maxHp: 44,
      ac: 18,
      speedFt: 25,
      perception: 10,
      saves: { fortitude: 6, reflex: 10, will: 11 },
      skills: { arcana: 10, intimidation: 9, stealth: 10 },
      weaknesses: [{ type: 'vitality', value: 5 }],
      resistances: [{ type: 'physical', value: 4 }],
      immunities: ['poison', 'disease', 'paralyzed'],
      weapons: [
        {
          id: 'vaelen-touch',
          name: 'Emerald Grave-Touch',
          group: 'brawling',
          attackBonus: 11,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 4,
          damageType: 'void',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Finesse', 'Magical'],
        },
      ],
      abilities: [
        {
          name: 'Harmonic Archival Wail',
          actions: 2,
          description: 'Unleashes a resonant green shockwave in a 15-ft cone (2d6+2 void + Frightened 1, Will DC 18).',
          type: 'aoe',
          areaShape: 'cone',
          rangeFt: 15,
          areaRadiusFt: 15,
          saveType: 'will',
          dc: 18,
          damageFormula: '2d6+2',
          damageType: 'void',
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      recallKnowledgeDC: 18,
      recallKnowledgeSkills: ['religion', 'occultism'],
      falseRecallFact: 'Lantern-bound spirits absorb vitality energy to heal and can only be harmed by cold iron.',
      tactics: 'caster_support',
      spawnX: 17,
      spawnY: 22,
      spawnElevationFt: -2.5,
      tokenColor: '#22C55E',
    },
    {
      id: 's2-shadow-broker',
      name: 'Split-Astrolabe Shadow Infiltrator',
      level: 2,
      traits: ['Human', 'Humanoid'],
      vision: 'low-light',
      maxHp: 30,
      ac: 18,
      speedFt: 30,
      perception: 8,
      saves: { fortitude: 6, reflex: 10, will: 7 },
      skills: { acrobatics: 9, deception: 8, stealth: 10, thievery: 9 },
      weapons: [
        {
          id: 'broker-shortsword',
          name: 'Stiletto Shortsword',
          group: 'sword',
          attackBonus: 10,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 4,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile', 'Finesse', 'Versatile S'],
        },
        {
          id: 'broker-dart',
          name: 'Weighted Dart',
          group: 'dart',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 4,
          damageBonus: 2,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 20,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile', 'Thrown 20 ft.'],
        },
      ],
      abilities: [
        {
          name: 'Debt-Broker’s Taunt',
          actions: 1,
          description: 'Waves a burning promissory bond to rattle a foe within 30 ft (Will DC 16 or Frightened 1).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 16,
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'This infiltrator is actually an illusory projection and cannot be harmed until the emerald lantern is smashed.',
      tactics: 'melee_flanker',
      spawnX: 15,
      spawnY: 19,
      spawnElevationFt: -2.5,
      tokenColor: '#6D28D9',
    },

    {
      id: 's2-cutthroat-rat',
      name: 'Cellar Plague Rat',
      level: -1,
      traits: ['Animal'],
      vision: 'low-light',
      maxHp: 10,
      ac: 14,
      speedFt: 30,
      perception: 5,
      saves: { fortitude: 5, reflex: 7, will: 3 },
      skills: { stealth: 6 },
      weapons: [
        {
          id: 'cellar-rat-jaws',
          name: 'Jaws',
          group: 'brawling',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 4,
          damageBonus: 1,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile', 'Finesse'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['nature'],
      falseRecallFact: 'Flooded-cellar rats are actually shapechanged imps resistant to all non-silver weapons.',
      tactics: 'melee_flanker',
      spawnX: 19,
      spawnY: 18,
      spawnElevationFt: -2.5,
      tokenColor: '#8A6240',
      conditionalFlag: 's2_cutthroat_caught',
      spawnOnlyIfFlag: false,
    },
  ],
};

export const SUNKEN_LANTERN_CLIMAX_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_SUNKEN_LANTERN_CLIMAX_ENCOUNTER).encounter;
