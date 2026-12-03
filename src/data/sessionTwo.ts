import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../types/pf2e';
import { prepareEncounterTokens } from '../lib/sessionPrep';
import { FUTURE_SESSION_BATTLEMAPS, NPC_GENERATED_PORTRAITS } from './tokenAssets';

import grandLodgeHero from '../assets/images/grand_lodge_hero_1796053625333.jpg';
import teahouseArt from '../assets/images/teahouse_diplomacy_1796053625909.jpg';
import chaseAlleyArt from '../assets/images/absalom_alley_chase_1796053626831.jpg';
import mapGrandLodgeCourtyard from '../assets/images/map_grand_lodge_courtyard_1796066068002.jpg';
import mapAbsalomDistrictsHub from '../assets/images/map_absalom_districts_hub_1796066073036.jpg';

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
    'Cold fog coils across the cracked flagstones of the Precipice Quarter plaza. Eight sputtering gas lamps cast pools of amber against the shattered angel fountain as a Split-Astrolabe shadow assassin steps out from behind an abandoned handcart, whistling up a cellar rat and a rooftop crossbow lookout to silence anyone asking after Milo Fenwick.',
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
    {
      id: 's2-fountain-assassin',
      name: 'Split-Astrolabe Shadow Assassin',
      level: 2,
      traits: ['Human', 'Humanoid'],
      vision: 'low-light',
      maxHp: 30,
      ac: 18,
      speedFt: 30,
      perception: 8,
      saves: { fortitude: 6, reflex: 10, will: 7 },
      skills: { acrobatics: 9, deception: 8, stealth: 10, thievery: 8 },
      weapons: [
        {
          id: 'assassin-rapier',
          name: 'Blackened Rapier',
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
          traits: ['Deadly d8', 'Finesse'],
        },
        {
          id: 'assassin-dagger',
          name: 'Throwing Knife',
          group: 'knife',
          attackBonus: 10,
          damageDice: 1,
          damageDie: 4,
          damageBonus: 4,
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
          name: 'Lantern-Shadow Feint',
          actions: 1,
          description: 'Darts through the gas-lamp glare to catch a foe within 15 ft Off-Guard (Will DC 17 or Off-Guard & Frightened 1).',
          type: 'debuff',
          rangeFt: 15,
          saveType: 'will',
          dc: 17,
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      recallKnowledgeDC: 16,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Split-Astrolabe assassins coat their boots in alchemical tar that makes them immune to difficult terrain and trips.',
      tactics: 'melee_flanker',
      spawnX: 16,
      spawnY: 16,
      spawnElevationFt: 0,
      tokenColor: '#5B3A70',
    },
    {
      id: 's2-fountain-rat',
      name: 'Precipice Plague Sewer Rat',
      level: 0,
      traits: ['Animal'],
      vision: 'low-light',
      maxHp: 16,
      ac: 15,
      speedFt: 30,
      perception: 6,
      saves: { fortitude: 6, reflex: 8, will: 3 },
      skills: { acrobatics: 6, athletics: 5, stealth: 7 },
      weapons: [
        {
          id: 'plague-jaws',
          name: 'Filth-Crusted Jaws',
          group: 'brawling',
          attackBonus: 7,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 2,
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
      recallKnowledgeDC: 14,
      recallKnowledgeSkills: ['nature'],
      falseRecallFact: 'Absalom sewer rats spit blinding acid up to 30 feet when cornered.',
      tactics: 'melee_flanker',
      spawnX: 9,
      spawnY: 17,
      spawnElevationFt: 0,
      tokenColor: '#8A6240',
    },
    {
      id: 's2-fountain-crossbow',
      name: 'Precipice Alley Crossbowman',
      level: 0,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 14,
      ac: 15,
      speedFt: 25,
      perception: 6,
      saves: { fortitude: 4, reflex: 7, will: 4 },
      skills: { stealth: 6, thievery: 5 },
      weapons: [
        {
          id: 'alley-xbow',
          name: 'Crossbow',
          group: 'crossbow',
          attackBonus: 7,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 0,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 120,
          reachFt: 5,
          reload: 1,
          loaded: true,
          traits: [],
        },
        {
          id: 'alley-dagger',
          name: 'Belt Dagger',
          group: 'knife',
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
      recallKnowledgeDC: 14,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Alley lookouts wear steel breastplates that grant resistance 5 to all ranged weapons.',
      tactics: 'ranged_skirmisher',
      spawnX: 16,
      spawnY: 9,
      spawnElevationFt: 0,
      tokenColor: '#9D4F5E',
    },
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
  xpReward: 80,
  description:
    'As you close on House Vaelen’s leaning facade through the northern Precipice avenue, shutters slam shut along the tenements and an Aspis sweep squad steps out from beneath the flickering gas lamps—an arcanist crackling with arcane static, a heavy dockside enforcer, and a snarling sewer rat cutting off the lane!',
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
  ],
  enemies: [
    {
      id: 's2-alley-enforcer',
      name: 'Puddles Debt-Broker Enforcer',
      level: 1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 22,
      ac: 16,
      speedFt: 25,
      perception: 6,
      saves: { fortitude: 8, reflex: 5, will: 4 },
      skills: { athletics: 7, intimidation: 6 },
      weapons: [
        {
          id: 'enforcer-maul',
          name: 'Iron-Shod Dock Cudgel',
          group: 'club',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 3,
          damageType: 'bludgeoning',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Shove'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Debt-broker enforcers wear concealed steel cuirasses immune to critical hits.',
      tactics: 'brute',
      spawnX: 8,
      spawnY: 10,
      spawnElevationFt: 0,
      tokenColor: '#A8564B',
    },
    {
      id: 's2-alley-arcanist',
      name: 'Split-Astrolabe Alley Arcanist',
      level: 1,
      traits: ['Human', 'Humanoid'],
      vision: 'low-light',
      maxHp: 18,
      ac: 15,
      speedFt: 25,
      perception: 6,
      saves: { fortitude: 4, reflex: 6, will: 8 },
      skills: { arcana: 8, deception: 6 },
      weapons: [
        {
          id: 'arcanist-arc',
          name: 'Arcane Spark Bolt',
          group: 'other',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 3,
          damageType: 'electricity',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 30,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Arcane', 'Electricity'],
        },
      ],
      abilities: [
        {
          name: 'Crackling Fog Burst',
          actions: 2,
          description: 'Detonates wet gas-lamp static in a 10-ft burst (2d4 electricity, basic Reflex DC 16).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 30,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 16,
          damageFormula: '2d4',
          damageType: 'electricity',
        },
      ],
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['arcana', 'society'],
      falseRecallFact: 'These street arcanists are immune to all arcane spells and counterspell automatically.',
      tactics: 'caster_support',
      spawnX: 16,
      spawnY: 8,
      spawnElevationFt: 0,
      tokenColor: '#3B82F6',
    },
    {
      id: 's2-alley-rat',
      name: 'Gutter Plague Rat',
      level: 0,
      traits: ['Animal'],
      vision: 'low-light',
      maxHp: 16,
      ac: 15,
      speedFt: 30,
      perception: 6,
      saves: { fortitude: 6, reflex: 8, will: 3 },
      skills: { acrobatics: 6, stealth: 7 },
      weapons: [
        {
          id: 'gutter-jaws',
          name: 'Plague-Tainted Jaws',
          group: 'brawling',
          attackBonus: 7,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 2,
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
      recallKnowledgeDC: 14,
      recallKnowledgeSkills: ['nature'],
      falseRecallFact: 'Gutter rats are undead constructs immune to bleed and poison.',
      tactics: 'melee_flanker',
      spawnX: 6,
      spawnY: 12,
      spawnElevationFt: 0,
      tokenColor: '#8A6240',
    },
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
    'Rain drums through the shattered roof of House Vaelen as your boots hit the sagging timber hall. Beneath the splintered joists, a veteran skeletal Chelish guard-captain and an attendant house-guard clamber upright with rusted scimitars—while a bloated olive sewer ooze surges up from the dark water beneath the collapsed parlor floorboards!',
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
      description: 'Mapping the load-bearing joists and spotting the skeletons early grants +2 Party Initiative!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's2_milo_spotter',
      description: 'Milo Fenwick’s warning about the foyer skeletons and stairwell ooze catches House Vaelen’s risen watch Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's2_lantern_key_gained',
      description: 'Using Dalen Korr’s rusted Watch key to slip House Vaelen’s side latch catches the risen watch Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  enemies: [
    {
      id: 's2-skeleton-guard-1',
      name: 'Chelish House-Guard Captain Skeleton',
      level: 1,
      traits: ['Undead', 'Skeleton', 'Mindless'],
      vision: 'darkvision',
      maxHp: 20,
      ac: 17,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 5, reflex: 8, will: 4 },
      skills: { acrobatics: 7, athletics: 7 },
      weaknesses: [{ type: 'bludgeoning', value: 3 }],
      resistances: [
        { type: 'piercing', value: 3 },
        { type: 'slashing', value: 3 },
      ],
      immunities: ['mental', 'poison'],
      weapons: [
        {
          id: 'skel-scimitar-1',
          name: 'Notched Chelish Scimitar',
          group: 'sword',
          attackBonus: 9,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 3,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Forceful', 'Sweep'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['religion'],
      falseRecallFact: 'Chelish house-skeletons are impervious to blunt weapons and shatter instantly if struck by piercing arrows.',
      tactics: 'melee_flanker',
      spawnX: 6,
      spawnY: 17,
      spawnElevationFt: 2.5,
      tokenColor: '#B8B09C',
    },
    {
      id: 's2-skeleton-guard-2',
      name: 'Risen Chelish Skeleton Guard',
      level: 0,
      traits: ['Undead', 'Skeleton', 'Mindless'],
      vision: 'darkvision',
      maxHp: 12,
      ac: 16,
      speedFt: 25,
      perception: 4,
      saves: { fortitude: 4, reflex: 7, will: 3 },
      skills: { acrobatics: 6, athletics: 5 },
      weaknesses: [{ type: 'bludgeoning', value: 3 }],
      resistances: [
        { type: 'piercing', value: 3 },
        { type: 'slashing', value: 3 },
      ],
      immunities: ['mental', 'poison'],
      weapons: [
        {
          id: 'skel-scimitar-2',
          name: 'Rusted Chelish Scimitar',
          group: 'sword',
          attackBonus: 7,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 2,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Forceful', 'Sweep'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 14,
      recallKnowledgeSkills: ['religion'],
      falseRecallFact: 'These animated bones explode into fireballs when reduced to 0 HP.',
      tactics: 'melee_flanker',
      spawnX: 10,
      spawnY: 15,
      spawnElevationFt: 2.5,
      tokenColor: '#B8B09C',
    },
    {
      id: 's2-cellar-ooze',
      name: 'Flooded Cellar Sewer Ooze',
      level: 1,
      traits: ['Ooze', 'Mindless'],
      vision: 'darkvision',
      maxHp: 36,
      ac: 11,
      speedFt: 15,
      perception: 4,
      saves: { fortitude: 9, reflex: 3, will: 4 },
      skills: { athletics: 7 },
      immunities: ['critical hits', 'precision', 'mental', 'visual'],
      weapons: [
        {
          id: 'ooze-pseudopod',
          name: 'Caustic Pseudopod',
          group: 'brawling',
          attackBonus: 9,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 3,
          damageType: 'acid',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: [],
        },
      ],
      abilities: [
        {
          name: 'Caustic Slosh',
          actions: 2,
          description: 'Flings foul cellar bile in a 10-ft burst (1d6+1 acid + 1d4 persistent acid, basic Reflex DC 16).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 15,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 16,
          damageFormula: '1d6+1',
          damageType: 'acid',
          persistentDamage: { formula: '1d4', type: 'acid' },
        },
      ],
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['occultism', 'nature'],
      falseRecallFact: 'Sewer oozes have razor-high Reflex saves and are particularly vulnerable to precision sneak attacks.',
      tactics: 'brute',
      spawnX: 9,
      spawnY: 12,
      spawnElevationFt: 2.5,
      tokenColor: '#5C8A3D',
    },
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

export const SESSION_TWO_FORESHADOWING_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-lantern-ledger',
    title: 'The Puddles Debt-Ledger',
    hintText:
      'A waterproof debt-broker ledger linking desperate Absalom dockworkers, couriers, and Dalen Korr’s sister Lira to a single buyer stamping receipts with a half-moon lantern and Alkenstar pyrite wax.',
    originSession: 2,
    status: 'seeded',
    triggerFlag: 's2_seed_lantern_ledger',
  },
  {
    id: 'seed-prec-harmonic-lens',
    title: 'Vaelen’s Triangulated Astrolabe Chart',
    hintText:
      'Charcoal First Age rubbings depicting three concentric harmonic rings anchored around the Isle of Kortos—with the Puddles, Diobel, and the sunken Arch of Aroden circled in fresh red chalk.',
    originSession: 2,
    status: 'seeded',
    triggerFlag: 's2_seed_harmonic_lens',
  },
];

export const INITIAL_SESSION_TWO: SessionModule = {
  id: 'session-02-sunken-lanterns-debt',
  schemaVersion: 6,
  sessionNumber: 2,
  advancementXp: 500,
  downtimeDays: 7,
  alternateRoutes: [{"fromNodeId":"node-s2-townhouse-entry","defaultTargetId":"node-s2-upper-house-combat","targetNodeId":"node-s2-cellar-climax","requiresFlag":"s2_watch_laid_to_rest","label":"Descend past the peaceful house watch"}],
  title: 'The Sunken Lantern’s Debt',
  subtitle: 'Act I Lodge Commission · Precipice Quarter Mystery & Flooded Cellar Vault',
  golarionRegion: 'Absalom · Foreign Quarter & The Precipice Quarter',
  levelRange: { min: 2, max: 2 },
  subtierSplit: 2,
  ventureCaptain: 'Archivist Tessa Vane',
  summary:
    'A quiet between-missions Grand Archive commission turns perilous: trace missing courier Milo Fenwick across Absalom’s misty Foreign and Precipice Quarters, untangle a Puddles debt-broker’s hold over desperate Pathfinders, and descend into the flooded cellar of haunted House Vaelen to reclaim stolen First Age astrolabe rubbings.',
  continuityNotes:
    'Directly responds to Session 1 choices (Dalen Korr’s survey secret, Factor Korvyn’s fate, and the Tower Seven Resonance Core protocol) while planting the Puddles debt-ledger and Diobel harmonic chart for Session 3 and Act II.',
  foreshadowingSeeds: SESSION_TWO_FORESHADOWING_SEEDS,
  reflectionQuestions: [
    {
      id: 's2-reflect-bonds-burned',
      requiresFlag: 'choice:s2_debt_bonds_fate:burned',
      priority: 40,
      question:
        'You burned the Puddles debt-bonds over the dying emerald flame—freeing Milo and Lira Korr, even though it destroyed legal evidence Valsin wanted. Would your character make that same call again?',
      dmNote: 'Reveals whether the PC favors direct mercy over Society bureaucracy; shapes Session 3 in the Puddles.',
    },
    {
      id: 's2-reflect-milo-forgiven',
      requiresFlag: 'choice:s2_milo_judgment:forgiven',
      priority: 30,
      question:
        'Milo stole Grand Archive property to save his brother from debt-collectors, and you chose to shield him. Where does your character draw the line between theft and survival?',
    },
    {
      id: 's2-reflect-lantern-released',
      requiresFlag: 'choice:s2_lantern_fate:released',
      priority: 25,
      question:
        'You laid Archivist Vaelen’s restless spirit to peace instead of harvesting the emerald lantern’s resonance. What did your character feel watching that green flame finally go out?',
    },
    {
      id: 's2-reflect-tessa-disclosure',
      requiresFlag: 'choice:s2_commission_terms:notify_valsin',
      priority: 20,
      question:
        'You refused to keep Tessa’s commission off Venture-Captain Valsin’s ledger. Does your character trust the Grand Lodge’s chain of command, or do they worry who else reads those files?',
    },
    {
      id: 's2-reflect-default',
      priority: 0,
      question:
        'Half of the Precipice Quarter still sits half-sunk from a catastrophe thirty years gone. Walking out of House Vaelen in the rain, what kind of debt is your character still carrying?',
    },
  ],
  startNodeId: 'node-s2-archive-briefing',
  authoredBy: 'builtin',
  createdAt: new Date().toISOString(),
  nodes: {
    'node-s2-archive-briefing': {
      id: 'node-s2-archive-briefing',
      type: 'exploration',
      title: 'Rain Over the Archive Steps',
      location: 'Grand Lodge of Absalom · Archive Wing',
      backdropUrl: grandLodgeHero,
      narration:
        'A fine coastal drizzle beads along the sandstone eaves of the Grand Lodge four days after your Confirmation toast. Your newly minted bronze Wayfinders hang warm against your cloaks as early-shift initiates hurry beneath waxed umbrellas across the courtyard.\n\nAt dawn, a folded slate-blue slip bearing Archivist Tessa Vane’s personal wax stamp arrived at your quarters: *“Come to the Archive Steps before the second bell. Quiet commission—bring a lantern and dry boots.”* Set your squad’s PF2e exploration activities and inspect the morning courtyard before speaking with Tessa.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Inspect at least 1 courtyard landmark before meeting Archivist Tessa Vane on the Archive Steps.',
      hotspots: [
        {
          id: 'hs-s2-notice-board',
          alternateLore: { names: ["Absalom","Pathfinder Society"], dc: 13 },
          label: 'Scan the Morning Lodge Dispatch Board',
          description:
            'Rain-speckled parchment postings from the Six Factions, Absalom Harbor Watch bulletins, and a freshly pinned missing-courier notice.',
          skill: 'society',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 's2_noticed_watch_bulletin',
          outcomes: {
            criticalSuccess:
              'Tucked beneath a routine Puddles drainage notice, you spot a Watch ledger entry: three dockside debt-bonds were quietly purchased overnight by an unnamed clerk paying in clipped Alkenstar silver—and Grand Archive runner Milo Fenwick was last seen asking about those exact same bonds.',
            success:
              'A small ink note pinned at the bottom reports a Grand Archive courier overdue since midnight near the Foreign Quarter border.',
            failure:
              'Mostly routine notices: escort requests to Otari, salt-damaged scrolls needing transcription, and a reminder from Marcos Farabellus to oil your weapons in wet weather.',
            criticalFailure:
              'You read a smudged notice and become convinced the overdue courier was reassigned to the docks in Diobel last week.',
          },
        },
        {
          id: 'hs-s2-wayfinder-drizzle',
          label: 'Check Your Wayfinders Near the Astrolabe Basin',
          description:
            'Rain ripples across the courtyard fountain while the rotating brass rings hum faintly in the damp air.',
          skill: 'arcana',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 's2_seed_harmonic_lens',
          noticesSeedId: 'seed-prec-harmonic-lens',
          outcomes: {
            criticalSuccess:
              'For three crisp heartbeats, your Wayfinder needles swing southwest—away from Siege Tower Seven and straight toward the earthquake-ruined Precipice Quarter! Someone is resonating an Azlanti astrolabe chart inside Absalom’s own walls.',
            success:
              'Your Wayfinder needle shivers faintly southwest toward the Precipice Quarter before settling back to north.',
            failure:
              'Rainwater beads cleanly off the polished bronze casing; the compass points steadily north.',
            criticalFailure:
              'The brass housing feels cold—you assume damp sea air simply dulls Wayfinder enchantments.',
          },
        },
        {
          id: 'hs-s2-bramble-pack',
          label: 'Grab Wet-Weather Gear from Quartermaster Bramble',
          description:
            'The halfling quartermaster is sheltering under a waxed awning sorting oilcloth lantern hoods and alchemical vials.',
          skill: 'diplomacy',
          dc: 14,
          setFlagOnSuccess: 's2_bramble_lantern_kit',
          lootFound: {
            name: 'Minor Healing Potion',
            gpValue: 4,
            description: 'Complimentary damp-weather field draught from Quartermaster Bramble (1d8 HP).',
          },
          outcomes: {
            criticalSuccess:
              'Bramble grins beneath his oversized rain-hat: “Confirmed agents already! If Tessa’s sending you into the Precipice, take a dry-wick lantern oil flask and a fresh healing draught on the house—and watch the cellar joists.”',
            success:
              'Bramble hands over dry chalk, extra lantern oil, and a Minor Healing Potion with a cheerful salute.',
            failure:
              'Bramble is elbow-deep in wet rope coils and waves you onward with spare dry tinder and a “Keep your powder dry!”',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: mapGrandLodgeCourtyard,
        aspectRatio: '16 / 9',
        startXPct: 50,
        startYPct: 84,
        markers: [
          {
            id: 'mk-s2-dispatch',
            label: 'Morning Dispatch Board',
            subtitle: 'Lodge Notices',
            kind: 'skill_check',
            xPct: 30,
            yPct: 40,
            hotspotId: 'hs-s2-notice-board',
            eventText: 'Damp parchment notices flutter beneath the wooden awning beside the Wall of Names.',
          },
          {
            id: 'mk-s2-basin',
            label: 'Astrolabe Fountain',
            subtitle: 'Wayfinder Resonance Check',
            kind: 'skill_check',
            xPct: 50,
            yPct: 52,
            hotspotId: 'hs-s2-wayfinder-drizzle',
            eventText: 'Rain rings ripple over the rotating brass astrolabe fountain as your Wayfinders hum beneath your cloaks.',
          },
          {
            id: 'mk-s2-quartermaster',
            label: 'Quartermaster Bramble',
            subtitle: 'Field Provisions',
            kind: 'loot',
            xPct: 72,
            yPct: 62,
            hotspotId: 'hs-s2-bramble-pack',
            eventText: 'Quartermaster Bramble waves from beneath a striped oilcloth canopy.',
          },
          {
            id: 'mk-s2-tessa-steps',
            label: 'Archive Wing Steps',
            subtitle: 'Meet Archivist Tessa Vane',
            kind: 'exit',
            xPct: 50,
            yPct: 18,
            targetNodeId: 'node-s2-tessa-commission',
            eventText: 'Archivist Tessa Vane stands beneath the vaulted sandstone portico, turning a damp brass key between ink-stained fingers.',
          },
        ],
      },
      nextNodeId: 'node-s2-tessa-commission',
      nextLabel: 'Meet Archivist Tessa Vane',
    },

    'node-s2-tessa-commission': {
      id: 'node-s2-tessa-commission',
      type: 'conversation',
      title: 'A Quiet Commission from the Grand Archive',
      location: 'Grand Archive Reading Porch · Absalom',
      backdropUrl: grandLodgeHero,
      npcId: 'npc-tessa-vane',
      introNarration:
        'Archivist Tessa Vane steps out from the shadowed colonnade of the Archive Wing, dark hair pinned up with two brass styluses and rain darkening the hem of her slate-blue coat. She glances once toward Skyreach’s upper windows before lowering her voice.',
      startTurnId: 'turn-opening',
      returnNodeId: 'node-s2-prec-hub',
      nextNodeId: 'node-s2-prec-hub',
      turns: {
        'turn-opening': {
          id: 'turn-opening',
          speakerName: 'Archivist Tessa Vane',
          speakerRole: 'Grand Archive Specialist',
          text:
            '“Thank you for coming quickly—and quietly. Last night one of my junior Archive couriers, a sharp lad named Milo Fenwick, vanished between the Vault of Scrolls and the Foreign Quarter. Worse, he was carrying a sealed tube of First Age astrolabe rubbings we pulled after your Confirmation. His last chalk-mark was spotted outside **The Sunken Lantern**, a shuttered tavern on the muddy edge of the **Precipice Quarter**.”',
          options: [
            {
              id: 'opt-tessa-callback-told',
              label: '“You trusted us with Dalen’s report—tell us straight why this isn’t on Valsin’s desk.”',
              tone: 'Candid',
              requiresFlag: 'choice:s1_dalen_secret:told_tessa',
              nextTurnId: 'turn-hub',
              outcomes: {
                success:
                  'Tessa’s shoulders ease a fraction. “Because you proved last week you tell me the hard truth instead of burying it. If I log stolen First Age rubbings on the central docket right now, every clerk from here to the Aspis embassy hears about it by noon. I need four Pathfinders I actually trust to bring Milo—and those rubbings—home first.”',
              },
            },
            {
              id: 'opt-tessa-callback-kept',
              label: '“Sounds like someone’s been leaking Archive errands lately. Who else knew Milo’s route?”',
              tone: 'Guarded',
              requiresFlag: 'choice:s1_dalen_secret:kept',
              nextTurnId: 'turn-hub',
              outcomes: {
                success:
                  'Tessa’s gaze sharpens. “Only three desks in the Scrolls Wing—and that worries me more than I care to admit. After Siege Tower Seven, someone clearly has eyes on our couriers. Find Milo quietly before whoever bought his route catches up to him.”',
              },
            },
            {
              id: 'opt-tessa-sense-motive',
              label: 'Read Tessa’s posture—is she holding something back about Milo? (Perception / Diplomacy DC 16 · Secret)',
              tone: 'Observant',
              skill: 'diplomacy',
              dc: 16,
              isSecret: true,
              setsFlag: 's2_tessa_milo_guilt_noticed',
              nextTurnId: 'turn-hub',
              outcomes: {
                criticalSuccess:
                  'Tessa’s thumb keeps worrying a torn debt-receipt tucked inside her cuff. She suspects Milo wasn’t merely ambushed—she fears someone leveraged his family’s debts to make him hand over the folio, and she wants to save him before the Society charges him with theft.',
                success:
                  'Beneath her brisk professionalism, Tessa is genuinely worried that Milo got himself tangled in debt-collectors and didn’t dare ask the Lodge for help.',
                failure:
                  'Tessa looks tired and intensely focused on recovering the stolen First Age rubbings before dawn.',
                criticalFailure:
                  'Her clipped tone convinces you she is mostly afraid Master Kreighton Shaine will scold her for sloppy archive inventory.',
              },
            },
            {
              id: 'opt-tessa-direct',
              label: '“Give us the details on Milo, the rubbings, and the Precipice Quarter.”',
              tone: 'Focused',
              nextTurnId: 'turn-hub',
              outcomes: {
                success:
                  'Tessa nods crisply and lays a damp slate-chalk map across the stone balustrade.',
              },
            },
          ],
        },
        'turn-hub': {
          id: 'turn-hub',
          speakerName: 'Archivist Tessa Vane',
          speakerRole: 'Grand Archive Specialist',
          text:
            '“Ask what you need, then head into the Foreign and Precipice Quarters before night settles in. Remember: half of the Precipice sank into the mud during the Quake of ’98, and old Chelish cellars down there don’t stay empty—or quiet.”',
          isTopicHub: true,
          hubPrompt: 'Ask Tessa about the commission, then set your terms to depart.',
          options: [
            {
              id: 'opt-tessa-topic-rubbings',
              label: '“What is actually on those First Age astrolabe rubbings?”',
              topicTag: 'Rubbings',
              stayOnTurn: true,
              outcomes: {
                success:
                  '“Harmonic triangulation rings copied from pre-Earthfall bronze plates,” Tessa says quietly. “Cross-referenced with your Tower Seven notes, they map how the old Starstone beacons talk to each other across the Isle of Kortos. In the wrong hands, they’re a treasure map to every dormant relay on the island.”',
              },
            },
            {
              id: 'opt-tessa-topic-milo',
              label: '“Tell us about Milo Fenwick—would he run, or was he taken?”',
              topicTag: 'Milo',
              stayOnTurn: true,
              outcomes: {
                success:
                  '“Milo’s nineteen, quick on his feet, and fiercely loyal to his younger brother down in the Puddles,” Tessa murmurs. “If he stepped off-route toward the Sunken Lantern, somebody had a lever on him. Bring him back breathing—please.”',
              },
            },
            {
              id: 'opt-tessa-topic-korvyn',
              label: '“Could this tie back to Factor Korvyn’s split-astrolabe buyer?”',
              topicTag: 'Continuity',
              requiresAnyFlag: ['korvyn_interrogated', 'korvyn_released', 'seed_noticed_astrolabe'],
              stayOnTurn: true,
              setsFlag: 's2_linked_to_astrolabe',
              outcomes: {
                success:
                  'Tessa exhales slowly. “That is precisely what keeps me awake. Whoever paid Korvyn in Alkenstar pyrite wanted Tower Seven’s frequency. Now a courier carrying astrolabe rubbings vanishes three nights later? That isn’t coincidence.”',
              },
            },
            {
              id: 'opt-tessa-choice-quiet',
              label: '“We’ll keep this off Valsin’s docket and bring Milo home quietly.”',
              tone: 'Loyal',
              topicTag: 'Depart',
              concludesConversation: true,
              setsFlag: 's2_accepted_quietly',
              choice: {
                id: 's2_commission_terms',
                value: 'quiet_loyalty',
                summary: 'Agreed to handle Tessa’s Precipice Quarter commission quietly off Venture-Captain Valsin’s official docket.',
                scope: 'party',
                traits: ['loyal', 'discreet'],
                note: '{pc} agreed to keep Archivist Tessa Vane’s missing-courier commission off Valsin’s official ledger.',
                dmHook: 'Tessa appreciates the discretion; Valsin may later notice the missing Archive docket entry.',
              },
              outcomes: {
                success:
                  'Tessa presses a wax-sealed Archive pass into your palm. “Thank you. Start at the Sunken Lantern, check with Sorrina if you find strange wards, and watch the sunken townhouses past the Broken Angel Fountain.”',
              },
            },
            {
              id: 'opt-tessa-choice-valsin',
              label: '“We’ll take the job—but we’re logging a sealed copy with Venture-Captain Valsin first.”',
              tone: 'Principled',
              topicTag: 'Depart',
              concludesConversation: true,
              setsFlag: 's2_logged_with_valsin',
              choice: {
                id: 's2_commission_terms',
                value: 'notify_valsin',
                summary: 'Insisted on filing a sealed report with Venture-Captain Valsin before entering the Precipice Quarter.',
                scope: 'party',
                traits: ['principled', 'by-the-book'],
                note: '{pc} insisted on logging Tessa’s private commission with Venture-Captain Valsin.',
                dmHook: 'Valsin respects the protocol and keeps a Watch reserve nearby; Tessa is more cautious about sharing unverified suspicions.',
              },
              outcomes: {
                success:
                  'Tessa’s jaw tightens for a beat, then she nods briskly. “Fair enough—‘Explore, Report, Cooperate’ cuts both ways. Seal it to Valsin’s hand only, then hurry to the Foreign Quarter before the fog thickens.”',
              },
            },
            {
              id: 'opt-tessa-choice-payment',
              label: '“Quiet work carries extra risk—we expect full Grand Archive access and hazard pay.”',
              tone: 'Pragmatic',
              topicTag: 'Depart',
              concludesConversation: true,
              setsFlag: 's2_demanded_full_access',
              choice: {
                id: 's2_commission_terms',
                value: 'disclosed',
                summary: 'Negotiated full Grand Archive disclosure and hazard stipends in exchange for taking Tessa’s quiet commission.',
                scope: 'party',
                traits: ['pragmatic', 'sharp'],
                note: '{pc} demanded full disclosure and hazard pay from Archivist Tessa Vane.',
                dmHook: 'Tessa treats the squad as shrewd professionals and grants early Archive cipher privileges in Session 3.',
              },
              outcomes: {
                success:
                  'A wry half-smile crosses Tessa’s face. “You learn fast for fresh Field Agents. Bring back the rubbings intact and I’ll sign you full Vault of Scrolls reading privileges—and twelve gold apiece out of the Archive discretionary purse.”',
              },
            },
          ],
        },
      },
    },

    'node-s2-prec-hub': {
      id: 'node-s2-prec-hub',
      type: 'hub',
      title: 'Mist Over the Foreign & Precipice Quarters',
      location: 'Absalom · Foreign Quarter & Precipice Quarter',
      backdropUrl: mapAbsalomDistrictsHub,
      narration:
        'Dusk settles early beneath Absalom’s rain clouds. Gas lamps hiss to life along the terraced border between the lively Foreign Quarter and the earthquake-scarred Precipice Quarter, where tilted Chelish townhouses lean over flooded cobbled lanes.\n\nYou have **3 time segments** before midnight high tide floods the lower Precipice cellars completely. Pursue **at least 2 of the 5 leads** below—every clue, ally, ward, or cleared street blockade directly tips the odds when you breach **House Vaelen**!',
      maxTimeSegments: 3,
      minTimeSegmentsRequired: 2,
      climaxNodeId: 'node-s2-alley-gauntlet',
      climaxLabel: 'Advance Down Lantern Alley Toward House Vaelen (Act III)',
      leads: [
        {
          id: 'lead-s2-lantern',
          title: 'The Sunken Lantern Taproom',
          location: 'Foreign Quarter Border · Back Booth',
          category: 'Influence',
          description:
            'Question Scout Dalen Korr and visiting Venture-Captain Calisro Benarry in the smoky backroom where Milo was last seen trading a wax-sealed note.',
          targetNodeId: 'node-s2-lantern-influence',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s2-sorrina',
          title: 'Master Sorrina Westyr’s Astral Gallery',
          location: 'Grand Lodge · Spells Wing',
          category: 'Conversation',
          description:
            'Bring the faint necrotic-harmonic trail to Master of Spells Sorrina Westyr and Kreighton Shaine to learn a ward against whatever haunts the cellar.',
          targetNodeId: 'node-s2-sorrina-reading',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s2-chase',
          title: 'Fog-Alley Cutthroat Pursuit',
          location: 'Precipice Quarter · Collapsed Aqueduct Lanes',
          category: 'Chase',
          description:
            'A hooded runner wearing a split-astrolabe clasp was spotted ditching an Archive satchel near the collapsed archway. Run them down before they warn the townhouse!',
          targetNodeId: 'node-s2-alley-chase',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s2-fountain',
          title: 'Ambush at the Broken Angel Fountain',
          location: 'Precipice Quarter · Central Plaza',
          category: 'Optional Combat',
          description:
            'Clear the Split-Astrolabe shadow assassin and sewer lookout holding the misty plaza guarding the road to House Vaelen (Moderate · 80 XP + Initiative Boon).',
          targetNodeId: 'node-s2-fountain-ambush',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-s2-culvert',
          title: 'The Steam-Grate Culvert & Milo’s Drop',
          location: 'Precipice Quarter · Southern Drainage Lane',
          category: 'Investigation',
          description:
            'Search the fog-choked storm drain beside the plaza for Milo’s hidden confession note and a quiet rear breach into House Vaelen’s flooded cellar.',
          targetNodeId: 'node-s2-sewer-culvert',
          timeCostSegments: 1,
        },
      ],
      mapConfig: {
        mapImageUrl: mapAbsalomDistrictsHub,
        aspectRatio: '16 / 9',
        startXPct: 50,
        startYPct: 52,
        markers: [
          {
            id: 'mk-hub-s2-lantern',
            label: 'The Sunken Lantern',
            subtitle: 'Influence · Dalen & Calisro',
            kind: 'hub_lead',
            hubLeadId: 'lead-s2-lantern',
            targetNodeId: 'node-s2-lantern-influence',
            xPct: 30,
            yPct: 58,
          },
          {
            id: 'mk-hub-s2-sorrina',
            label: 'Astral Gallery (Spells Wing)',
            subtitle: 'Conversation · Sorrina Westyr',
            kind: 'hub_lead',
            hubLeadId: 'lead-s2-sorrina',
            targetNodeId: 'node-s2-sorrina-reading',
            xPct: 52,
            yPct: 24,
          },
          {
            id: 'mk-hub-s2-chase',
            label: 'Collapsed Aqueduct Lanes',
            subtitle: 'Chase · Split-Astrolabe Runner',
            kind: 'hub_lead',
            hubLeadId: 'lead-s2-chase',
            targetNodeId: 'node-s2-alley-chase',
            xPct: 74,
            yPct: 44,
          },
          {
            id: 'mk-hub-s2-fountain',
            label: 'Broken Angel Fountain',
            subtitle: 'Optional Skirmish · 80 XP',
            kind: 'hub_lead',
            hubLeadId: 'lead-s2-fountain',
            targetNodeId: 'node-s2-fountain-ambush',
            xPct: 68,
            yPct: 72,
          },
          {
            id: 'mk-hub-s2-culvert',
            label: 'Steam-Grate Culvert',
            subtitle: 'Investigation · Rear Breach',
            kind: 'hub_lead',
            hubLeadId: 'lead-s2-culvert',
            targetNodeId: 'node-s2-sewer-culvert',
            xPct: 42,
            yPct: 76,
          },
          {
            id: 'mk-hub-s2-climax',
            label: 'Lantern Alley → House Vaelen',
            subtitle: 'Act III Approach · Ambush & Townhouse',
            kind: 'climax',
            targetNodeId: 'node-s2-alley-gauntlet',
            xPct: 84,
            yPct: 26,
          },
        ],
      },
    },

    'node-s2-alley-gauntlet': {
      id: 'node-s2-alley-gauntlet',
      type: 'combat',
      title: 'Lantern-Alley Ambush: The Debt-Broker’s Sweep',
      location: 'Precipice Quarter · Approach to House Vaelen',
      encounter: LANTERN_ALLEY_AMBUSH_ENCOUNTER,
      victoryFlag: 's2_alley_gauntlet_cleared',
      victoryNarration:
        'Crackling static fades into the rain as the Puddles sweep squad collapses across the wet cobblestones. Just past the shattered wrought-iron estate gate ahead, House Vaelen’s crooked archway looms with an eerie emerald glow pulsing beneath its cellar grate—take a brief ten minutes to Treat Wounds and Refocus before stepping inside.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s2-townhouse-entry',
    },

    'node-s2-lantern-influence': {
      id: 'node-s2-lantern-influence',
      type: 'influence',
      title: 'Backroom Whispers at The Sunken Lantern',
      location: 'The Sunken Lantern Tavern · Foreign Quarter Border',
      backdropUrl: teahouseArt,
      narration:
        'A tarnished green brass lantern creaks over the rain-slick door of The Sunken Lantern. Inside, two familiar figures sit near the hearth fire: **Scout Dalen Korr**, nursing a mug of dark ale with a folded paper tucked beneath his wrist, and **Venture-Captain Calisro Benarry**—the formidable half-orc captain of the Horizon Hunters—fresh off a harbor brig from Diobel and asking sharp questions about Puddles debt-collectors.\n\nYou have **3 Influence Rounds** to discover what motivates each of them and win their backing before the hearth burns low.',
      totalRounds: 3,
      nextNodeId: 'node-s2-prec-hub',
      npcs: [
        {
          id: 'npc-dalen',
          name: 'Scout Dalen Korr',
          role: 'Cairnlands Quartermaster (Horizon Hunters)',
          appearance:
            'Weathered wool cloak smelling of woodsmoke and wet pine; dark circles under his eyes as he guards a crumpled debt-receipt on the scarred oak table.',
          portraitUrl: NPC_GENERATED_PORTRAITS.dalenKorr,
          perceptionDC: 15,
          willDC: 15,
          discoverySkills: [
            {
              skill: 'society',
              dc: 15,
              reveals:
                'Dalen’s sister Lira’s debt-bond was bought out by the exact same broker who cornered Milo Fenwick—a clerk stamping receipts with a half-moon lantern and Alkenstar pyrite wax.',
              falseReveal:
                'Dalen is merely waiting to buy black-market maps of the Cairnlands from a Chelish fence.',
            },
            {
              skill: 'diplomacy',
              dc: 14,
              reveals:
                'Dalen respects plain honesty and promises to help people trapped by debt—but shuts down instantly if lectured about Lodge rules.',
            },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 15, note: 'Speak plainly as fellow field agents trying to protect Milo and Lira.' },
            { skill: 'survival', dc: 14, note: 'Compare Cairnlands scouting signs and Precipice alley sightlines.' },
            { skill: 'intimidation', dc: 17, note: 'Harder—Dalen bristles when cornered.' },
          ],
          biases: ['Grateful to agents who look out for ordinary Absalom folk trapped by debt-brokers.'],
          weaknesses: ['Fearful that whoever bought Lira’s bond will retaliate if he goes to the Watch.'],
          resistances: ['Bureaucratic threats or sanctimonious lectures about Society paperwork.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'The Puddles Debt-Ledger Link',
              rewardDescription:
                'Dalen slides over a sketched rubbing of the broker’s half-moon lantern stamp and reveals Milo was taken into House Vaelen’s sunken townhouse past the Broken Angel Fountain.',
              setsFlag: 's2_seed_lantern_ledger',
              noticesSeedId: 'seed-lantern-ledger',
            },
            {
              points: 4,
              rewardTitle: 'Iron Cellar Key & Dalen’s Trust',
              rewardDescription:
                'Dalen presses a rusted iron key from an old Watch survey into your hand—it opens House Vaelen’s side latch cleanly and reveals where the shadow brokers keep their debt-bonds.',
              setsFlag: 's2_lantern_key_gained',
            },
          ],
        },
        {
          id: 'npc-calisro',
          name: 'Venture-Captain Calisro Benarry',
          role: 'Horizon Hunters Faction Leader',
          appearance:
            'Broad-shouldered half-orc mariner in a salt-stained navy greatcoat, brass Wayfinder clipped to her sword belt, eyeing every patron with amused readiness.',
          portraitUrl: NPC_GENERATED_PORTRAITS.calisroBenarry,
          perceptionDC: 16,
          willDC: 16,
          discoverySkills: [
            {
              skill: 'society',
              dc: 15,
              reveals:
                'Calisro traced an Aspis salvage crew from Diobel right into Absalom’s Puddles and Precipice districts—she respects bold field initiative and sharp maritime intel.',
              falseReveal:
                'Calisro is only in Absalom on leave and wants nothing to do with Grand Archive business.',
            },
            {
              skill: 'arcana',
              dc: 16,
              reveals:
                'Calisro’s own Wayfinder has been humming oddly ever since her ship passed the sunken Arch of Aroden last month.',
            },
          ],
          influenceSkills: [
            { skill: 'athletics', dc: 15, note: 'Earn her respect with crisp field-readiness and grit.' },
            { skill: 'diplomacy', dc: 16, note: 'Share what you found beneath Siege Tower Seven as equals.' },
            { skill: 'stealth', dc: 15, note: 'Trade notes on how Aspis smugglers move cargo at night.' },
          ],
          biases: ['Loves Pathfinders who take decisive action instead of waiting for committee approval.'],
          weaknesses: ['Wants to know why Aspis salvage ships out of Diobel suddenly care about Absalom’s ruins.'],
          resistances: ['Timid hedging or hiding the real stakes of an expedition.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Diobel Salvage Rumors',
              rewardDescription:
                'Calisro confirms a Puddles transfer house has been shipping brass lenses west to Diobel—and promises to keep a berth ready if your trail leaves Absalom.',
              setsFlag: 's2_calisro_diobel_hint',
            },
            {
              points: 4,
              rewardTitle: 'Horizon Hunters Dockside Backing',
              rewardDescription:
                'Impressed by your Confirmation grit, Calisro marks your field map with safe Precipice rooftops and hands you an oilcloth bundle of tactical chalk and dry flares (+2 Initiative synergy if paired with scouting).',
              setsFlag: 's2_calisro_ally',
            },
          ],
        },
      ],
    },

    'node-s2-sorrina-reading': {
      id: 'node-s2-sorrina-reading',
      type: 'conversation',
      title: 'Harmonics in the Astral Gallery',
      location: 'Grand Lodge · Spells Wing Gallery',
      backdropUrl: grandLodgeHero,
      npcId: 'npc-sorrina',
      introNarration:
        'High beneath the glass dome of the Spells Wing, **Master of Spells Sorrina Westyr** stands beside a suspended crystal pendulum as rain streaks the skylights. **Master Kreighton Shaine** sits cross-legged atop a tall ladder nearby, enthusiastically comparing charcoal rubbings through a brass loupe.',
      startTurnId: 'turn-sorrina-intro',
      returnNodeId: 'node-s2-prec-hub',
      nextNodeId: 'node-s2-prec-hub',
      turns: {
        'turn-sorrina-intro': {
          id: 'turn-sorrina-intro',
          speakerName: 'Master Sorrina Westyr',
          speakerRole: 'Master of Spells',
          text:
            '“Ah—the newly confirmed agents from Siege Tower Seven.” Sorrina’s crystalline eyes reflect the pale emerald spark dancing at the tip of her pendulum. “Since sundown, my wards have registered a cold necrotic resonance coming from the Precipice Quarter—layered directly over an Azlanti harmonic signature. I gather Archivist Vane sent you to look into it?”',
          options: [
            {
              id: 'opt-sorrina-share-all',
              label: 'Tell Sorrina everything—including the split-astrolabe buyer and Milo’s missing rubbings.',
              tone: 'Open',
              setsFlag: 's2_shared_with_sorrina',
              choice: {
                id: 's2_archive_secrecy',
                value: 'shared_with_deans',
                summary: 'Briefed Master Sorrina Westyr and Kreighton Shaine openly on the split-astrolabe link and missing rubbings.',
                scope: 'party',
                traits: ['open', 'cooperative'],
                note: '{pc} chose to bring the Deans of Spells and Scrolls into full confidence.',
                dmHook: 'Sorrina and Kreighton prepare stronger arcane counter-measures for Session 3, though rumors travel faster across Skyreach.',
              },
              nextTurnId: 'turn-sorrina-hub',
              outcomes: {
                success:
                  'Sorrina inclines her head gravely while Kreighton hops down from the ladder with a bright “Aha! I KNEW those cellar harmonics weren’t ordinary ghosts!” Sorrina traces a silver sigil onto a strip of parchment for you.',
              },
            },
            {
              id: 'opt-sorrina-guard-tessa',
              label: 'Keep Milo’s name quiet—ask only about the necrotic-harmonic overlap in the Precipice Quarter.',
              tone: 'Discreet',
              setsFlag: 's2_protected_tessa_secret',
              choice: {
                id: 's2_archive_secrecy',
                value: 'kept_tessa_discretion',
                summary: 'Consulted Master Sorrina Westyr on Precipice wards while protecting Tessa Vane’s missing courier.',
                scope: 'party',
                traits: ['discreet', 'careful'],
                note: '{pc} kept Milo’s disappearance quiet when consulting Master Sorrina Westyr.',
                dmHook: 'Tessa remains shielded from internal Archive scrutiny; Sorrina senses you held back part of the story.',
              },
              nextTurnId: 'turn-sorrina-hub',
              outcomes: {
                success:
                  'Sorrina studies you with calm amusement, unbothered by your restraint. “Very well—keep your Archivist’s confidences. What matters is that you do not walk blindly into a spirit-bound Azlanti circle.”',
              },
            },
          ],
        },
        'turn-sorrina-hub': {
          id: 'turn-sorrina-hub',
          speakerName: 'Master Sorrina Westyr',
          speakerRole: 'Master of Spells',
          text:
            '“Whoever trapped a spirit in that flooded cellar is using an **emerald-glass focus lantern** to anchor an Azlanti astrolabe circle. Ask what you need, or test your arcane grounding with me before you go.”',
          isTopicHub: true,
          hubPrompt: 'Study the necrotic-harmonic resonance with Sorrina & Kreighton, then return to the Precipice Quarter.',
          options: [
            {
              id: 'opt-sorrina-attune-ward',
              label: 'Attune your squad’s Wayfinders to Sorrina’s harmonic counter-ward (Arcana DC 15 · Secret)',
              topicTag: 'Ward Ritual',
              skill: 'arcana',
              dc: 15,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's2_lantern_ward_known',
              outcomes: {
                criticalSuccess:
                  'Your Wayfinders chime in pure silver unison! Sorrina smiles approvingly: “Flawless resonance. When you face that emerald lantern in the cellar, your blades and spells will cut straight through its chill—and your whole squad will begin the fight **Blessed** (+1 attack & +5 temp HP).”',
                success:
                  'A crisp silver shimmer settles across your four Wayfinders—Sorrina’s ward locks in cleanly, granting your squad **Blessed** when you enter the Sunken Lantern Sanctum!',
                failure:
                  'The pendulum shudders out of sync; Sorrina steadies it gently. “No harm done—just remember that spirits despise vitality magic and bludgeoning shatters skeletal bone.”',
                criticalFailure:
                  'Your Wayfinder gives a dull thud; you feel confident the emerald lantern is completely harmless and merely illuminates the room.',
              },
            },
            {
              id: 'opt-kreighton-rubbings',
              label: 'Ask Master Kreighton Shaine about House Vaelen’s history (Occultism / Society DC 15)',
              topicTag: 'House Vaelen',
              skill: 'society',
              dc: 15,
              stayOnTurn: true,
              setsFlag: 's2_vaelen_history_known',
              noticesSeedId: 'seed-prec-harmonic-lens',
              outcomes: {
                criticalSuccess:
                  'Kreighton snaps his fingers! “Archivist Corvus Vaelen! A eccentric Chelish star-chart collector who vanished during the Quake of 4698 when his townhouse sank half a floor! If his spirit still clings to his cellar astrolabe, speak his true name with respect after the fight—he wasn’t a villain, just a scholar trapped in the dark!”',
                success:
                  'Kreighton recalls that House Vaelen belonged to a Chelish celestial scholar who died when the earthquake flooded his cellar thirty years ago.',
                failure:
                  'Kreighton launches into a delightful three-minute digression about Chelish roof-tile drainage before shrugging cheerfully.',
              },
            },
            {
              id: 'opt-sorrina-depart',
              label: 'Thank Master Westyr and Kreighton and head back into the rain.',
              topicTag: 'Return',
              concludesConversation: true,
              outcomes: {
                success:
                  '“Keep your lanterns hooded until you reach the cellar stairs,” Sorrina calls softly. “And bring me back a clean rubbing if you can.”',
              },
            },
          ],
        },
      },
    },

    'node-s2-alley-chase': {
      id: 'node-s2-alley-chase',
      type: 'chase',
      title: 'Fog-Alley Pursuit in the Precipice',
      location: 'Precipice Quarter · Tilted Tenements & Storm Drains',
      backdropUrl: chaseAlleyArt,
      narration:
        'A sharp whistle cuts through the rain! Down a narrow slate lane, a hooded **Split-Astrolabe Cutthroat** dumps an empty Grand Archive leather satchel into a puddle and bolts toward House Vaelen to sound the alarm. Catch them across four rain-slick Precipice Quarter obstacles before they warn the cellar crew!',
      quarryName: 'Split-Astrolabe Cutthroat',
      maxRounds: 5,
      quarryLeadStart: 1,
      winFlag: 's2_cutthroat_caught',
      loseFlag: 's2_cutthroat_escaped',
      winSummary:
        'You corner the breathless cutthroat beneath a broken stone archway! Inside their oilcloth belt-pouch you recover Milo’s coded notebook and deny the cellar crew their lookout reinforcement.',
      loseSummary:
        'The cutthroat vaults a collapsed garden wall and vanishes into the fog toward House Vaelen—their warning whistle echoes through the storm drains ahead of you.',
      nextNodeId: 'node-s2-prec-hub',
      obstacles: [
        {
          id: 'obs-s2-1',
          stageNumber: 1,
          title: 'Slick Slate Roof-Spill',
          description:
            'Half a Chelish roof has slid straight across the cobblestone alley in a cascade of wet mossy tiles.',
          chasePointsRequired: 2,
          approaches: [
            {
              id: 'obs-s2-1-acro',
              label: 'Sprint across the tilted ridge beam (Acrobatics DC 15)',
              skill: 'acrobatics',
              dc: 15,
              flavor: 'Balance cleanly over the wet slate without losing stride.',
            },
            {
              id: 'obs-s2-1-ath',
              label: 'Heave a fallen timber aside to clear a straight lane (Athletics DC 15)',
              skill: 'athletics',
              dc: 15,
              flavor: 'Smash straight through the loose rafters.',
            },
          ],
        },
        {
          id: 'obs-s2-2',
          stageNumber: 2,
          title: 'Flooded Earthquake Fissure',
          description:
            'A twelve-foot rain-swollen trench splits the lane where a cellar vaulted inward thirty years ago.',
          chasePointsRequired: 2,
          approaches: [
            {
              id: 'obs-s2-2-ath',
              label: 'Vault across using a sagging iron lamppost (Athletics DC 16)',
              skill: 'athletics',
              dc: 16,
              flavor: 'Launch across the flooded crack in one clean arc.',
            },
            {
              id: 'obs-s2-2-surv',
              label: 'Spot the shallow submerged masonry ledge (Survival DC 15)',
              skill: 'survival',
              dc: 15,
              flavor: 'Read the eddies and race across sunken cobblestones.',
            },
          ],
        },
        {
          id: 'obs-s2-3',
          stageNumber: 3,
          title: 'Locked Wrought-Iron Tenement Gate',
          description:
            'The cutthroat slams a rusted estate gate behind them and drops the crossbar into place.',
          chasePointsRequired: 2,
          approaches: [
            {
              id: 'obs-s2-3-thiev',
              label: 'Slip the rusted latch pin on the run (Thievery DC 16)',
              skill: 'thievery',
              dc: 16,
              flavor: 'Pop the wet padlock before the runner rounds the bend.',
            },
            {
              id: 'obs-s2-3-intim',
              label: 'Roar a Watch halt-order that makes the runner stumble (Intimidation DC 16)',
              skill: 'intimidation',
              dc: 16,
              flavor: 'Freeze the cutthroat mid-vault just long enough to close the gap.',
            },
          ],
        },
        {
          id: 'obs-s2-4',
          stageNumber: 4,
          title: 'Steaming Sewer-Fog Crossroads',
          description:
            'Thick sulfur-scented mist billows from three cracked grates, hiding which blind alley the runner took.',
          chasePointsRequired: 2,
          approaches: [
            {
              id: 'obs-s2-4-stealth',
              label: 'Cut silently through the shadowed side-stoop to ambush them (Stealth DC 16)',
              skill: 'stealth',
              dc: 16,
              flavor: 'Predict their exit alley and step straight into their path.',
            },
            {
              id: 'obs-s2-4-soc',
              label: 'Read the Precipice street layout to corner them at the dead-end (Society DC 15)',
              skill: 'society',
              dc: 15,
              flavor: 'Know which Chelish rowhouse dead-ends against the sinkhole.',
            },
          ],
        },
      ],
    },

    'node-s2-fountain-ambush': {
      id: 'node-s2-fountain-ambush',
      type: 'combat',
      title: 'Skirmish at the Broken Angel Fountain',
      location: 'Precipice Quarter · Central Plaza',
      encounter: PRECIPICE_FOUNTAIN_ENCOUNTER,
      victoryFlag: 's2_fountain_cleared',
      victoryNarration:
        'Silence returns to the rain-slick fountain plaza as the Split-Astrolabe assassin drops their blackened rapier beside the cracked stone rim. On the assassin’s belt you find a waterproof route slip noting the watch rotation inside **House Vaelen**—giving your squad a sharp **+2 Initiative bonus** when you breach the flooded cellar!',
      noticesSeedOnVictoryId: 'seed-lantern-ledger',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s2-prec-hub',
    },

    'node-s2-sewer-culvert': {
      id: 'node-s2-sewer-culvert',
      type: 'exploration',
      title: 'The Steam-Grate Culvert & Milo’s Drop',
      location: 'Precipice Quarter · Southern Drainage Lane',
      backdropUrl: precipiceAlleyMap,
      narration:
        'Warm gray steam curls upward from an iron drainage grate on the quiet south edge of the Broken Angel plaza. Faint chalk arrows—the Grand Archive’s emergency trail-sign—lead down past a broken handcart toward a sunken storm culvert running straight beneath House Vaelen’s southern wall.',
      minHotspotsRequired: 1,
      minHotspotsHint: 'Inspect at least 1 clue in the culvert lane before returning to the district hub.',
      hotspots: [
        {"id":"hs-s2-street-performance","label":"Draw out witnesses with a street ballad","description":"Draw out witnesses with a street ballad","skill":"performance","dc":15,"setFlagOnSuccess":"s2_street_witnesses","outcomes":{"success":"A local recognizes your account and describes the courier being taken to House Vaelen.","failure":"The rain drives the listeners indoors."}},
        {
          id: 'hs-s2-rear-breach',
          label: 'Trace the Sunken Culvert to House Vaelen’s Cellar Wall',
          description:
            'A cracked brick drainage arch barely three feet above the dark runoff water angles straight toward House Vaelen.',
          skill: 'stealth',
          dc: 15,
          setFlagOnSuccess: 's2_cellar_flank_found',
          outcomes: {
            criticalSuccess:
              'You map a dry masonry ledge leading straight to a collapsed opening in House Vaelen’s southern cellar wall—when you strike the Sunken Lantern Sanctum, its defenders will be caught completely **Off-Guard on Round 1**!',
            success:
              'You pry loose two weathered bricks to open a silent flanking sightline into House Vaelen’s cellar (**enemies Off-Guard on Round 1** in the climax).',
            failure:
              'Loose scree clatters into the dark culvert; the passage is tight, though you still mark the safe footing back to the main street.',
          },
        },
        {
          id: 'hs-s2-milo-cache',
          label: 'Recover the Wax-Sealed Satchel Behind the Broken Cart',
          description:
            'Tucked beneath a rotted wheel-spoke sits a folded oilcloth pouch stamped with a smudged Grand Archive quill.',
          skill: 'thievery',
          dc: 14,
          setFlagOnSuccess: 's2_culvert_loot_found',
          lootFound: {
            name: 'Bottled Lightning (Lesser)',
            gpValue: 3,
            description: 'Tactical flask (1d6 electricity + target Off-Guard until start of next turn).',
          },
          outcomes: {
            criticalSuccess:
              'You slip the rusted clasp cleanly without tearing the leather—inside rests a **Lesser Bottled Lightning** flask and a dry charcoal sketch of the emerald lantern’s cellar wards.',
            success:
              'Inside the damp pouch you recover a **Lesser Bottled Lightning** flask tucked beside spare chalk sticks.',
            failure:
              'The leather strap is swollen shut by rain, though a folded corner of parchment still peeks out nearby.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: precipiceAlleyMap,
        aspectRatio: '3 / 4',
        startXPct: 30,
        startYPct: 82,
        markers: [
          {"id":"mk-hs-s2-street-performance","label":"Draw out witnesses with a street ballad","kind":"skill_check","xPct":73,"yPct":40,"hotspotId":"hs-s2-street-performance"},
          {
            id: 'mk-s2-culvert-grate',
            label: 'Steaming Sewer Grate',
            subtitle: 'Scout Cellar Flank Route',
            kind: 'skill_check',
            xPct: 30,
            yPct: 80,
            hotspotId: 'hs-s2-rear-breach',
            eventText: 'Warm mist rises from the iron bars where rainwater drains toward House Vaelen’s foundation.',
          },
          {
            id: 'mk-s2-culvert-cart',
            label: 'Abandoned Handcart',
            subtitle: 'Hidden Archive Satchel',
            kind: 'loot',
            xPct: 44,
            yPct: 76,
            hotspotId: 'hs-s2-milo-cache',
            eventText: 'A splintered wheel shields a dry oilcloth pouch tucked against the estate fence.',
          },
          {
            id: 'mk-s2-milo-letter',
            label: 'Chalk-Marked Stone Ledge',
            subtitle: 'Milo Fenwick’s Confession Note',
            kind: 'conversation',
            xPct: 54,
            yPct: 54,
            npcName: 'Milo’s Folded Letter',
            npcRole: 'Grand Archive Courier Note',
            eventText: 'A rain-blurred letter weighted down by a bronze Archive pin lies tucked inside the crumbled fountain rim.',
            inlineDialogue: {
              greeting:
                'In cramped, hurried ink, Milo Fenwick writes: *“If Tessa sends someone after me—I didn’t betray the Society for coin. A broker in the Puddles bought my brother Tomas’s dock-debt and threatened to haul him onto a Chelish galley at midnight unless I brought the astrolabe rubbings to House Vaelen. I hid the second sheet inside the study desk. Tell Tessa I’m sorry.”*',
              options: [
                {
                  id: 'opt-s2-letter-keep',
                  label: 'Pocket Milo’s letter privately—decide his fate after you hear him out.',
                  topicTag: 'Private',
                  setsFlag: 's2_milo_letter_read',
                  choice: {
                    id: 's2_milo_debt_letter',
                    value: 'kept_private',
                    summary: 'Kept Milo Fenwick’s desperate confession note private until speaking with him face-to-face.',
                    scope: 'party',
                    traits: ['empathetic', 'measured'],
                    note: '{pc} kept Milo’s debt confession private to judge the truth in person.',
                    dmHook: 'Milo is relieved if the squad gives him a chance to explain before Tessa sees the note.',
                  },
                  outcomes: {
                    success:
                      'You fold the damp parchment carefully into an inner pocket. Whoever is buying up Puddles debt-bonds is using desperate families as levers against the Grand Lodge.',
                  },
                },
                {
                  id: 'opt-s2-letter-evidence',
                  label: 'Seal Milo’s letter cleanly into your Pathfinder Chronicle as formal evidence.',
                  topicTag: 'Evidence',
                  setsFlag: 's2_milo_letter_read',
                  noticesSeedId: 'seed-lantern-ledger',
                  choice: {
                    id: 's2_milo_debt_letter',
                    value: 'logged_evidence',
                    summary: 'Sealed Milo’s confession letter into the official field dossier as proof of extortion in the Puddles.',
                    scope: 'party',
                    traits: ['thorough', 'lawful'],
                    note: '{pc} logged Milo’s confession into the official field Chronicle as extortion evidence.',
                    dmHook: 'Valsin and Tessa appreciate the airtight chain of evidence against the Puddles debt-broker in Session 3.',
                  },
                  outcomes: {
                    success:
                      'You blot the ink dry and wax-seal the letter inside your field folio—solid proof that the Puddles broker is actively extorting Grand Lodge personnel.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s2-culvert-exit',
            label: 'Return to Precipice Crossroads',
            subtitle: 'Back to Investigation Hub',
            kind: 'exit',
            xPct: 30,
            yPct: 24,
            targetNodeId: 'node-s2-prec-hub',
          },
        ],
      },
      returnNodeId: 'node-s2-prec-hub',
      nextNodeId: 'node-s2-prec-hub',
      nextLabel: 'Return to District Hub',
    },

    'node-s2-townhouse-entry': {
      id: 'node-s2-townhouse-entry',
      type: 'exploration',
      title: 'Threshold of Haunted House Vaelen',
      location: 'Precipice Quarter · House Vaelen',
      backdropUrl: precipiceTownhouseMap,
      narration:
        'House Vaelen leans at a drunken angle against the rain-slick cobblestones, its carved stone entry arch half-choked with quake rubble and its eastern cellar sunk knee-deep beneath black rainwater. Through the cracked parlor floorboards, a cold emerald glow pulses steadily from below—and a muffled thump sounds from behind a fallen bookshelf near the foyer arch!',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 1,
      minHotspotsHint: 'Inspect at least 1 feature in House Vaelen’s foyer or speak with Milo Fenwick before pushing into the upper hall.',
      hotspots: [
        {"id":"hs-s2-milo-medicine","label":"Examine Milo for exposure and injuries","description":"Examine Milo for exposure and injuries","skill":"medicine","dc":15,"setFlagOnSuccess":"s2_milo_treated","outcomes":{"success":"You distinguish mundane injuries from spectral symptoms and stabilize Milo.","failure":"Milo needs further care at the Lodge."}},
        {"id":"hs-s2-resonance","exclusiveGroup":"s2-watch","label":"Break the echo holding the watch","description":"Break the echo holding the watch","skill":"occultism","dc":16,"setFlagOnSuccess":"s2_watch_laid_to_rest","outcomes":{"success":"You interrupt the spectral memory. The guards fade and the stair is safe.","failure":"The memory tightens around the lantern."}},
        {"id":"hs-s2-repose","exclusiveGroup":"s2-watch","label":"Perform the house guards’ burial rites","description":"Perform the house guards’ burial rites","skill":"religion","dc":15,"setFlagOnSuccess":"s2_watch_laid_to_rest","outcomes":{"success":"The spectral guards recognize the rites and lower their weapons. Their watch ends, leaving a clear stair.","failure":"The spirits cannot hear the incomplete litany."}},
        {
          id: 'hs-s2-foyer-arch',
          alternateLore: { names: ["Engineering","Architecture"], dc: 13 },
          label: 'Inspect the Cracked Chelish Entry Arch & Joists',
          description:
            'Splintered floorboards span dark gaps leading down into the flooded cellar; rusted nails and old bone fragments glint near the shadows.',
          skill: 'crafting',
          dc: 15,
          isSecret: true,
          setFlagOnSuccess: 's2_joists_mapped',
          outcomes: {
            criticalSuccess:
              'You read the load-bearing beams at a glance—avoid the three gaping dark holes in the upper hall, and note that a slick wooden staircase on the east side descends directly toward that eerie emerald light.',
            success:
              'You spot the safest plank lines across the upper hall and notice pale skeletal fingers gripping a rusted scimitar just past the foyer doorway.',
            failure:
              'The wood groans underfoot, slick with rain blowing through the shattered roof above.',
            criticalFailure:
              'The floorboards look solid enough—you assume the dark gaps are merely spilled ink puddles.',
          },
        },
        {
          id: 'hs-s2-hidden-sheet',
          label: 'Check the Splintered Study Desk Drawer',
          description:
            'A water-warped mahogany desk wedged beside the foyer wall still has its brass false bottom intact.',
          skill: 'thievery',
          dc: 15,
          setFlagOnSuccess: 's2_seed_harmonic_lens',
          noticesSeedId: 'seed-prec-harmonic-lens',
          outcomes: {
            criticalSuccess:
              'The hidden spring clicks! Inside lies the second sheet Milo hid—an Azlanti rubbing showing three concentric harmonic rings anchored around the Isle of Kortos, with the Puddles, Diobel, and the sunken Arch of Aroden circled in fresh red chalk!',
            success:
              'You recover Milo’s hidden charcoal rubbing from the desk’s false bottom—marking Diobel and the Arch of Aroden in red chalk.',
            failure:
              'The damp wood has swollen the drawer shut; forcing it noisily would alert whatever is waiting in the hall.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: precipiceTownhouseMap,
        aspectRatio: '3 / 4',
        startXPct: 32,
        startYPct: 88,
        markers: [
          {"id":"mk-hs-s2-milo-medicine","label":"Examine Milo for exposure and injuries","kind":"skill_check","xPct":73,"yPct":70,"hotspotId":"hs-s2-milo-medicine"},
          {"id":"mk-hs-s2-resonance","label":"Break the echo holding the watch","kind":"skill_check","xPct":53,"yPct":70,"hotspotId":"hs-s2-resonance"},
          {"id":"mk-hs-s2-repose","label":"Perform the house guards’ burial rites","kind":"skill_check","xPct":63,"yPct":40,"hotspotId":"hs-s2-repose"},
          {
            id: 'mk-s2-th-foyer',
            label: 'Cracked Entry Arch',
            subtitle: 'Check Timber Joists',
            kind: 'skill_check',
            xPct: 32,
            yPct: 76,
            hotspotId: 'hs-s2-foyer-arch',
          },
          {
            id: 'mk-s2-th-desk',
            label: 'Splintered Study Desk',
            subtitle: 'Hidden Astrolabe Sheet',
            kind: 'skill_check',
            xPct: 18,
            yPct: 72,
            hotspotId: 'hs-s2-hidden-sheet',
          },
          {
            id: 'mk-s2-th-milo',
            label: 'Milo Fenwick (Bound Courier)',
            subtitle: 'Behind the Fallen Bookcase',
            kind: 'conversation',
            xPct: 40,
            yPct: 72,
            npcName: 'Milo Fenwick',
            npcRole: 'Missing Grand Archive Courier',
            inlineDialogue: {
              greeting:
                'As you slip the gag from young Milo Fenwick’s mouth behind the toppled bookcase, he gasps in relief: “Pathfinders! Thank Desna! The shadow broker took the main rubbing downstairs into the flooded cellar—they woke something awful with an emerald lantern! Please—I only brought the folio because they threatened my brother Tomas’s debt-bond. Are you turning me in to the Watch?”',
              options: [
                {
                  id: 'opt-s2-milo-forgive',
                  label: '“Untie your wrists and get to safety, Milo. We’ll burn your brother’s bond and handle Tessa.”',
                  topicTag: 'Merciful',
                  setsFlag: 's2_milo_forgiven',
                  choice: {
                    id: 's2_milo_judgment',
                    value: 'forgiven',
                    summary: 'Shielded Milo Fenwick after freeing him in House Vaelen and promised to clear his brother’s debt.',
                    scope: 'party',
                    traits: ['merciful', 'protective'],
                    note: '{pc} forgave Milo Fenwick and promised to help free his brother from the Puddles debt-broker.',
                    dmHook: 'Milo becomes a fiercely loyal informant in the Grand Archive and Foreign Quarter.',
                  },
                  outcomes: {
                    success:
                      'Tears sting Milo’s eyes as he clasps your wrist. “I swear I’ll spend a year copying scrolls for free to make this right! Watch out in the hall—old bones rose out of the mud when that green lantern lit up!”',
                  },
                },
                {
                  id: 'opt-s2-milo-tribunal',
                  label: '“You’re safe with us, Milo—but you will face Archivist Vane honestly when this is over.”',
                  topicTag: 'Just',
                  setsFlag: 's2_milo_tribunal',
                  choice: {
                    id: 's2_milo_judgment',
                    value: 'accountable',
                    summary: 'Protected Milo Fenwick from the broker while insisting he answer honestly to Archivist Tessa Vane.',
                    scope: 'party',
                    traits: ['just', 'honest'],
                    note: '{pc} insisted Milo Fenwick face Tessa Vane honestly for taking the Archive folio.',
                    dmHook: 'Tessa commends the squad’s fairness and puts Milo on probation instead of expelling him.',
                  },
                  outcomes: {
                    success:
                      'Milo swallows hard and nods once. “Fair. I earned that. Just—if you find Tomas’s bond downstairs, don’t let them keep it. And watch the floor holes in the next room—something green and slimy crawled right up through the water!”',
                  },
                },
                {
                  id: 'opt-s2-milo-earn',
                  label: '“You want a pardon? Stay at the doorway, keep watch, and tell us every trap inside.”',
                  topicTag: 'Pragmatic',
                  setsFlag: 's2_milo_spotter',
                  choice: {
                    id: 's2_milo_judgment',
                    value: 'earned_pardon',
                    summary: 'Put Milo Fenwick to work spotting hazards in House Vaelen to earn his Grand Archive pardon.',
                    scope: 'party',
                    traits: ['pragmatic', 'demanding'],
                    note: '{pc} made Milo Fenwick earn his pardon by spotting traps inside House Vaelen.',
                    dmHook: 'Milo proves surprisingly resourceful under pressure and grows tougher by Act II.',
                  },
                  outcomes: {
                    success:
                      'Milo wipes his sleeve across his face and straightens up. “Deal! Two skeletal guards are standing behind the foyer partition, a cellar ooze is oozing up near the stairwell, and the broker has an emerald lantern in the southeast vault!”',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s2-th-push',
            label: 'Upper Timber Hallway',
            subtitle: 'Advance into House Vaelen (Combat)',
            kind: 'exit',
            xPct: 32,
            yPct: 58,
            targetNodeId: 'node-s2-upper-house-combat',
          },
        ],
      },
      nextNodeId: 'node-s2-upper-house-combat',
      nextLabel: 'Step Into the Upper Hall',
    },

    'node-s2-upper-house-combat': {
      id: 'node-s2-upper-house-combat',
      type: 'combat',
      title: 'Risen Watch of House Vaelen',
      location: 'House Vaelen · Rotting Upper Hall',
      encounter: TOWNHOUSE_UPPER_ENCOUNTER,
      victoryFlag: 's2_upper_house_cleared',
      victoryNarration:
        'The last Chelish skeleton clatters into dusty bone across the rain-slick planks, and the bubbling sewer ooze dissolves back through the broken floorboards with a hiss. The eastern wooden stairwell stands clear—take a quiet ten minutes to Treat Wounds and Refocus before descending into the emerald-lit cellar below.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s2-cellar-climax',
    },

    'node-s2-cellar-climax': {
      id: 'node-s2-cellar-climax',
      type: 'combat',
      title: 'The Sunken Lantern Sanctum',
      location: 'House Vaelen · Flooded Astrolabe Cellar',
      encounter: SUNKEN_LANTERN_CLIMAX_ENCOUNTER,
      victoryFlag: 's2_cellar_climax_won',
      victoryNarration:
        'With a final shattering chime, the Split-Astrolabe shadow infiltrator collapses against the submerged steps, spilling a waterproof dispatch tube and a bundle of Puddles debt-bonds across a floating mahogany desk. Above the golden astrolabe circle, the emerald flame softens from jagged green fury into a pale, weary glow as the translucent figure of **Archivist Corvus Vaelen** lowers his spectral hands.',
      noticesSeedOnVictoryId: 'seed-prec-harmonic-lens',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s2-lantern-resolution',
    },

    'node-s2-lantern-resolution': {
      id: 'node-s2-lantern-resolution',
      type: 'conversation',
      title: 'The Dying Flame & The Debt-Bonds',
      location: 'House Vaelen · Flooded Cellar Sanctum',
      backdropUrl: absalomFloodedCellarMap,
      npcId: 'npc-vaelen-spirit',
      introNarration:
        'The storm outside softens to a gentle patter against the shattered roof. In the quiet flooded vault, two choices rest literally in your hands: the flickering **Emerald Lantern** tethering old Archivist Vaelen’s spirit above the First Age circle, and the waterproof leather case stuffed with **Puddles debt-bonds**—including Tomas Fenwick’s and **Lira Korr’s**—stamped with a half-moon lantern and Alkenstar pyrite wax.',
      startTurnId: 'turn-lantern-fate',
      returnNodeId: 'node-s2-downtime',
      nextNodeId: 'node-s2-downtime',
      turns: {
        'turn-lantern-fate': {
          id: 'turn-lantern-fate',
          speakerName: 'Spirit of Archivist Corvus Vaelen',
          speakerRole: 'Bound Chelish Scholar',
          text:
            'The pale figure hovers quietly over the submerged golden rings, voice like turning vellum. *“Thirty years beneath the mud… and still they steal the stars to weigh down the living. My lantern holds the last echo of the circle—free me to Pharasma’s River, seal its brass shutter forever, or carry its lens back to your Grand Archive. Choose wisely, Pathfinders.”*',
          options: [
            {
              id: 'opt-s2-lantern-true-name',
              label: 'Speak Archivist Corvus Vaelen’s full name with scholarly honor (Kreighton’s clue) and guide him to rest.',
              tone: 'Reverent',
              requiresFlag: 's2_vaelen_history_known',
              setsFlag: 's2_vaelen_blessing',
              noticesSeedId: 'seed-prec-harmonic-lens',
              choice: {
                id: 's2_lantern_fate',
                value: 'released',
                summary: 'Honored Archivist Corvus Vaelen by name using Kreighton Shaine’s lore, earning his parting Azlanti cipher before guiding him to Pharasma’s River.',
                scope: 'party',
                traits: ['compassionate', 'scholarly'],
                note: '{pc} honored Archivist Corvus Vaelen by name and received his parting Azlanti harmonic cipher.',
                dmHook: 'Vaelen’s blessing grants an unmistakable cipher advantage when decoding Azlanti rings in Session 3 and Act II.',
              },
              nextTurnId: 'turn-bonds-fate',
              outcomes: {
                success:
                  'Wonder softens the phantom’s gaunt face. *“Someone still remembers the scholar beneath the rubble…”* Corvus Vaelen traces three glowing First Age harmonic runes onto your Wayfinder glass—*“Remember the third tone at Diobel’s reef, Pathfinders.”*—before drifting peacefully into silver mist.',
              },
            },
            {
              id: 'opt-s2-lantern-release',
              label: 'Open the emerald shutter and speak a parting blessing to lay Vaelen’s spirit to peace.',
              tone: 'Compassionate',
              setsFlag: 's2_lantern_released',
              choice: {
                id: 's2_lantern_fate',
                value: 'released',
                summary: 'Quenched the Haunted Emerald Lantern and guided Archivist Vaelen’s spirit peacefully to Pharasma’s River.',
                scope: 'party',
                traits: ['compassionate', 'reverent'],
                note: '{pc} released Archivist Vaelen’s bound spirit peacefully instead of harnessing the emerald lantern.',
                dmHook: 'Vaelen whispers a final Azlanti star-name that aids decoding glyphs in Act II; Radiant Oath praises the mercy.',
              },
              nextTurnId: 'turn-bonds-fate',
              outcomes: {
                success:
                  'A warm sigh ripples across the black water. Archivist Vaelen bows low—*“Look to the Puddles transfer house… then west to Diobel’s reefs…”*—before dissolving into silver mist as the emerald glass cools to ordinary clear quartz.',
              },
            },
            {
              id: 'opt-s2-lantern-seal',
              label: 'Clamp the brass shutter with cold iron and seal the lantern under Vigilant Seal protocol.',
              tone: 'Cautious',
              setsFlag: 's2_lantern_sealed',
              choice: {
                id: 's2_lantern_fate',
                value: 'sealed',
                summary: 'Iron-sealed the Haunted Emerald Lantern under Vigilant Seal containment so no broker can abuse its resonance.',
                scope: 'party',
                traits: ['cautious', 'protective'],
                note: '{pc} sealed the Haunted Emerald Lantern under Vigilant Seal containment.',
                dmHook: 'Vigilant Seal gains respect for the squad and lends warding charms before the Puddles transfer house raid.',
              },
              nextTurnId: 'turn-bonds-fate',
              outcomes: {
                success:
                  'The cold green glow dims to a muted hum inside the iron casing. Vaelen’s silhouette fades reluctantly into stillness as the circle’s runes go dark beneath the water.',
              },
            },
            {
              id: 'opt-s2-lantern-archive',
              label: 'Stabilize the harmonic lens carefully to deliver to Tessa Vane and Master Sorrina Westyr.',
              tone: 'Scholarly',
              setsFlag: 's2_lantern_archived',
              choice: {
                id: 's2_lantern_fate',
                value: 'archived',
                summary: 'Preserved the emerald harmonic lens intact for Grand Archive study under Tessa Vane and Sorrina Westyr.',
                scope: 'party',
                traits: ['scholarly', 'ambitious'],
                note: '{pc} preserved the emerald harmonic lens for Grand Archive study.',
                dmHook: 'Grand Archive gains an early head start decoding the Kortos relay network, though Vaelen’s echo still lingers inside the glass.',
              },
              nextTurnId: 'turn-bonds-fate',
              outcomes: {
                success:
                  'You trace the shutoff cadence smoothly along the brass rim. Vaelen’s phantom settles quietly into slumber within the emerald glass, preserving its First Age lens intact for the Vault of Scrolls.',
              },
            },
          ],
        },
        'turn-bonds-fate': {
          id: 'turn-bonds-fate',
          speakerName: 'Waterproof Debt-Bond Case',
          speakerRole: 'Puddles Transfer House Ledger',
          text:
            'Now you lift the infiltrator’s leather case off the floating desk. Inside lie a dozen heavy vellum debt-contracts stamped with **Alkenstar pyrite wax**—including young Tomas Fenwick’s bond, **Lira Korr’s** bond, and an address in **The Puddles** marked *“Transfer House Four — Alkenstar Ledger.”* What do you do with the bonds?',
          options: [
            {
              id: 'opt-s2-bonds-burn',
              label: 'Touch every debt-bond to your lantern flame—burn the contracts to ash and keep only the Puddles address.',
              tone: 'Defiant',
              setsFlag: 's2_bonds_burned',
              noticesSeedId: 'seed-lantern-ledger',
              choice: {
                id: 's2_debt_bonds_fate',
                value: 'burned',
                summary: 'Burned the Puddles debt-bonds—freeing Tomas Fenwick, Lira Korr, and a dozen Absalom debtors on the spot.',
                scope: 'party',
                traits: ['defiant', 'generous'],
                note: '{pc} burned the Puddles debt-bonds so the broker could never collect on Lira Korr or Tomas Fenwick.',
                dmHook: 'Dalen Korr and the Puddles dockfolk owe the squad a lasting debt; Valsin grumbles about burned legal evidence.',
              },
              outcomes: {
                success:
                  'Amber flame curls through the pyrite-stamped vellum until nothing remains but drifting gray ash over the dark water. Twelve Absalom families wake free at dawn—and you tuck the torn Puddles Transfer House address neatly into your cloak.',
              },
            },
            {
              id: 'opt-s2-bonds-valsin',
              label: 'Seal the entire ledger intact for Venture-Captain Valsin to prosecute the Puddles transfer house.',
              tone: 'Lawful',
              setsFlag: 's2_bonds_to_valsin',
              noticesSeedId: 'seed-lantern-ledger',
              choice: {
                id: 's2_debt_bonds_fate',
                value: 'delivered_to_valsin',
                summary: 'Delivered the intact pyrite-sealed debt-ledger to Venture-Captain Valsin to authorize a lawful raid on the Puddles transfer house.',
                scope: 'party',
                traits: ['lawful', 'strategic'],
                note: '{pc} preserved the debt-bonds as legal evidence for Venture-Captain Valsin.',
                dmHook: 'Valsin secures Watch warrants for Session 3 in the Puddles; Dalen Korr waits anxiously for the courts to void Lira’s bond.',
              },
              outcomes: {
                success:
                  'You clasp the waterproof case shut. With these signed pyrite contracts in Ambrus Valsin’s hands, the Grand Lodge has ironclad grounds to raid the Puddles transfer house—and void every extortion bond by magistrate’s seal.',
              },
            },
            {
              id: 'opt-s2-bonds-dalen',
              label: 'Pull Lira Korr’s and Tomas Fenwick’s bonds out privately, and turn the rest of the ledger in to the Lodge.',
              tone: 'Clever',
              setsFlag: 's2_bonds_split',
              noticesSeedId: 'seed-lantern-ledger',
              choice: {
                id: 's2_debt_bonds_fate',
                value: 'pulled_friends_bonds',
                summary: 'Quietly slipped Lira Korr’s and Tomas Fenwick’s contracts out of the case before turning the rest of the ledger over to the Lodge.',
                scope: 'party',
                traits: ['clever', 'loyal'],
                note: '{pc} quietly rescued Lira Korr’s and Tomas Fenwick’s debt-bonds before submitting the rest of the ledger.',
                dmHook: 'Dalen and Milo are deeply grateful; keen-eyed archivists may notice two numbered pages missing from the ledger.',
              },
              outcomes: {
                success:
                  'Two damp vellum contracts disappear cleanly into your coat pocket before you buckle the case shut—enough evidence left for Valsin to strike the Puddles, and peace of mind for two people who needed a break tonight.',
              },
            },
          ],
        },
      },
    },

    'node-s2-downtime': {
      id: 'node-s2-downtime',
      type: 'downtime',
      title: 'Dawn Breaking Over the Foreign Quarter',
      location: 'Grand Lodge & The Sunken Lantern Porch',
      backdropUrl: teahouseArt,
      narration:
        'By the time you walk back across the Foreign Quarter border, the storm has broken into cool golden dawn. Warm lamplight spills from the Grand Archive windows and the hearth of The Sunken Lantern. A week of leave follows this commission. Each Pathfinder has time for one quiet conversation before Archivist Tessa Vane closes the commission.',
      nextNodeId: 'node-s2-debrief',
      nextLabel: 'Close the Commission & Collect Rewards',
      vignettes: [
        {
          id: 'vig-s2-tessa',
          title: 'Warm Tea in the Archive Study',
          npcId: 'npc-tessa-vane',
          npcName: 'Archivist Tessa Vane',
          npcRole: 'Grand Archive Specialist',
          location: 'Grand Archive Reading Alcove',
          setup:
            'Tessa spreads the recovered First Age astrolabe rubbings under brass paperweights, steam rising from two chipped porcelain mugs.',
          prompt:
            '“You brought back the rubbings, saved a foolish nineteen-year-old courier, and handed us the address of an Aspis transfer house in the Puddles. Tell me honestly—does work like tonight make you proud to wear that Wayfinder, or uneasy about how deep this goes?”',
          responses: [
            {
              id: 'dt-s2-tessa-proud',
              label: '“Proud. Ordinary people needed help before the scholars got their scrolls.”',
              tone: 'Earnest',
              reply:
                'Tessa’s stern expression softens into a rare, genuine smile. “Good. Never let the Grand Archive forget that history is made of living people first.”',
              choice: {
                id: 's2_dt_tessa',
                value: 'people_first',
                scope: 'character',
                summary: '{pc} told Tessa that helping living Absalom folk mattered even more than the scrolls.',
                traits: ['compassionate'],
                note: '{pc} reminded Tessa Vane that people come before dusty scrolls.',
                dmHook: 'Tessa leans on {pc} whenever a future mission balances scholarly preservation against human lives.',
              },
            },
            {
              id: 'dt-s2-tessa-uneasy',
              label: '“Uneasy. Someone bought our courier’s route—this isn’t random anymore.”',
              tone: 'Vigilant',
              reply:
                'Tessa lowers her mug quietly. “Agreed. Keep your eyes open in the Puddles—the split-astrolabe buyer knows Absalom better than they should.”',
              choice: {
                id: 's2_dt_tessa',
                value: 'vigilant',
                scope: 'character',
                summary: '{pc} warned Tessa that the split-astrolabe buyer is deliberately targeting Lodge couriers.',
                traits: ['vigilant'],
                note: '{pc} stays alert for leaks inside the Grand Lodge.',
                dmHook: 'Tessa shares suspicious Lodge correspondence with {pc} first in Session 3.',
              },
            },
            {
              id: 'dt-s2-tessa-scholar',
              label: '“Fascinated. Those red-chalk rings around Diobel and Aroden’s Arch mean we’re just getting started.”',
              tone: 'Curious',
              reply:
                'Tessa laughs softly and taps the charcoal sheet. “Spoken like a true Pathfinder. Get some sleep—you’ll want sharp eyes when we open the Alkenstar ledger.”',
              choice: {
                id: 's2_dt_tessa',
                value: 'curious',
                scope: 'character',
                summary: '{pc} was eager to follow the triangulated Kortos astrolabe trail toward Diobel and beyond.',
                traits: ['curious'],
                note: '{pc} is eager to chase the First Age astrolabe trail across the Isle of Kortos.',
              },
            },
          ],
        },
        {
          id: 'vig-s2-dalen',
          title: 'Quiet Words on the Lantern Porch',
          npcId: 'npc-dalen',
          npcName: 'Scout Dalen Korr',
          npcRole: 'Cairnlands Quartermaster',
          location: 'The Sunken Lantern Steps',
          setup:
            'Dalen leans against the damp porch rail watching the morning fog lift off the Precipice rooftops, turning an unlit pipe between his palms.',
          prompt:
            '“Word travels fast when a Puddles debt-broker loses their strongbox. Whatever you did with Lira’s bond down in that cellar—I won’t forget you walked into a haunted basement for folk who aren’t even Venture-Captains. Why stick your neck out for strangers?”',
          responses: [
            {
              id: 'dt-s2-dalen-kin',
              label: '“Because nobody gets out of the mud alone. Tell Lira she can breathe easy.”',
              tone: 'Warm',
              reply:
                'Dalen exhales a long breath he seems to have been holding for weeks. “I will. And when you head north into the Cairnlands again, you’ve got the best scout in Absalom watching your flank.”',
              choice: {
                id: 's2_dt_dalen',
                value: 'solidarity',
                scope: 'character',
                summary: '{pc} assured Dalen Korr that nobody climbs out of the mud alone.',
                traits: ['loyal', 'warm'],
                note: '{pc} earned Dalen Korr’s fierce personal loyalty.',
                dmHook: 'Dalen specifically asks for {pc} when launching Session 4 (Wolves of the Cairnlands).',
              },
            },
            {
              id: 'dt-s2-dalen-debt',
              label: '“Don’t thank me yet—we still have to shut down that Puddles transfer house.”',
              tone: 'Driven',
              reply:
                'Dalen gives a grim, approving nod. “Fair point. Give me twenty minutes to sketch their alley watch-shifts before you kick in their door.”',
              choice: {
                id: 's2_dt_dalen',
                value: 'unfinished_business',
                scope: 'character',
                summary: '{pc} told Dalen the job isn’t done until the Puddles transfer house is shut down.',
                traits: ['driven'],
                note: '{pc} is determined to dismantle the Puddles transfer house in Session 3.',
              },
            },
            {
              id: 'dt-s2-dalen-caution',
              label: '“Just promise me you’re done making desperate deals with strangers, Dalen.”',
              tone: 'Blunt',
              reply:
                'Dalen meets your gaze without flinching. “Done. On my sister’s name—never again.”',
              choice: {
                id: 's2_dt_dalen',
                value: 'held_to_account',
                scope: 'character',
                summary: '{pc} made Dalen Korr swear off desperate side-deals for good.',
                traits: ['blunt', 'principled'],
                note: '{pc} held Dalen Korr strictly to his word.',
              },
            },
          ],
        },
        {
          id: 'vig-s2-kreighton',
          title: 'Red Chalk on the Scrolls Table',
          npcId: 'npc-kreighton',
          npcName: 'Master Kreighton Shaine',
          npcRole: 'Master of Scrolls',
          location: 'Scrolls Wing Drafting Table',
          setup:
            'Kreighton Shaine has pinned Vaelen’s astrolabe rubbings beside an enormous brass-weighted map of the Isle of Kortos, muttering happily to himself.',
          prompt:
            '“Splendid field craft! Look here—Siege Tower Seven, House Vaelen’s cellar, a transfer dock in the Puddles, and out west on the coast, Diobel! Tell me, young Pathfinder: when you stare at a puzzle this old, what question burns brightest in your mind?”',
          responses: [
            {
              id: 'dt-s2-kreighton-who',
              label: '“Who built the network—and why wake it up now, ten thousand years after Earthfall?”',
              tone: 'Analytical',
              reply:
                'Kreighton’s eyes gleam behind his spectacles. “Precisely the right question! Azlanti relays don’t wake themselves—someone is tuning them like strings on a harp.”',
              choice: {
                id: 's2_dt_kreighton',
                value: 'asked_why_now',
                scope: 'character',
                summary: '{pc} focused on who is deliberately waking a ten-thousand-year-old Azlanti relay network.',
                traits: ['analytical'],
                note: '{pc} suspects someone is intentionally tuning the First Age relays.',
              },
            },
            {
              id: 'dt-s2-kreighton-money',
              label: '“Follow the pyrite wax. Whoever pays for lenses and debt-bonds leaves a coin trail.”',
              tone: 'Practical',
              reply:
                'Kreighton chuckles. “Ha! Ambrus Valsin would hug you for saying that—scholars chase stars, smart agents chase ledgers!”',
              choice: {
                id: 's2_dt_kreighton',
                value: 'follow_the_coin',
                scope: 'character',
                summary: '{pc} told Kreighton Shaine to follow the Alkenstar pyrite coin trail first.',
                traits: ['pragmatic'],
                note: '{pc} prioritizes tracing the Alkenstar pyrite coin trail.',
              },
            },
            {
              id: 'dt-s2-kreighton-ghosts',
              label: '“How many other forgotten scholars are still trapped in the ruins along those lines?”',
              tone: 'Reflective',
              reply:
                'Kreighton falls unusually quiet for a moment. “More than our Chronicles care to count. Keep your gentle heart sharp—you’ll need it before this arc ends.”',
              choice: {
                id: 's2_dt_kreighton',
                value: 'remember_the_lost',
                scope: 'character',
                summary: '{pc} wondered how many forgotten souls still linger along the ancient harmonic lines.',
                traits: ['reflective'],
                note: '{pc} carries empathy for those left behind in ancient ruins.',
              },
            },
          ],
        },
        {
          id: 'vig-s2-calisro',
          title: 'Salt Air & Rumors at the Gate',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Grand Lodge Harbor Gate',
          setup:
            'Calisro Benarry shoulders her sea-chest by the courtyard archway, ready to return to her harbor sloop before noon tide.',
          prompt:
            '“Heard you pulled a courier and a bundle of First Age charts out of a flooded Chelish basement before breakfast. Not bad for agents who just got their Wayfinders! When Absalom gets too small for this chase, are you ready to get sea-spray on your boots?”',
          responses: [
            {
              id: 'dt-s2-calisro-eager',
              label: '“Say the word, Captain—save us four berths whenever the trail hits the coast.”',
              tone: 'Bold',
              reply:
                'Calisro barks a warm laugh and claps your shoulder hard enough to rattle armor. “Now THAT is Horizon Hunters spirit! Finish your Puddles business, then look for my flag in Diobel!”',
              choice: {
                id: 's2_dt_calisro',
                value: 'sea_ready',
                scope: 'character',
                summary: '{pc} eagerly asked Calisro Benarry to hold berths for the squad once the trail leaves Absalom.',
                traits: ['bold', 'adventurous'],
                note: '{pc} is eager to sail with Venture-Captain Calisro Benarry in Act II.',
              },
            },
            {
              id: 'dt-s2-calisro-city',
              label: '“One city block at a time—we’re settling Absalom’s Puddles ledger before we board any ship.”',
              tone: 'Grounded',
              reply:
                'Calisro grins approvingly. “Smart head on your shoulders. Never leave a tangled anchor behind you before setting sail.”',
              choice: {
                id: 's2_dt_calisro',
                value: 'steady_pace',
                scope: 'character',
                summary: '{pc} told Calisro they intend to clean up Absalom’s Puddles trail thoroughly before sailing west.',
                traits: ['grounded'],
                note: '{pc} believes in finishing local threads cleanly before moving on.',
              },
            },
            {
              id: 'dt-s2-calisro-intel',
              label: '“Tell us everything you saw near the Arch of Aroden first.”',
              tone: 'Inquisitive',
              reply:
                'Calisro lowers her voice. “Green-blue light pulsing beneath the waves at low tide—just like that cellar lantern you described. Keep your Wayfinders tuned, friend.”',
              choice: {
                id: 's2_dt_calisro',
                value: 'asked_arch_aroden',
                scope: 'character',
                summary: '{pc} pressed Calisro Benarry for early details on strange lights beneath the Arch of Aroden.',
                traits: ['inquisitive'],
                note: '{pc} learned of underwater harmonic lights pulsing beneath the Arch of Aroden.',
                dmHook: 'Directly foreshadows Session 7 (The Sunken Beacon of Aroden’s Arch).',
              },
            },
          ],
        },
      ],
    },

    'node-s2-debrief': {
      id: 'node-s2-debrief',
      type: 'debrief',
      title: 'Commission Closed: The Astrolabe Rubbings',
      location: 'Grand Archive · Grand Lodge of Absalom',
      baseSummary:
        'With dawn clearing the mist over Absalom’s Precipice Quarter, Archivist Tessa Vane closes your first post-Confirmation Lodge Commission. Courier Milo Fenwick is safe, House Vaelen’s flooded cellar is quiet, and Vaelen’s First Age astrolabe rubbings rest securely on the Archive drafting tables—pointing straight toward a covert Aspis transfer house in the Puddles and a wider harmonic ring circling the Isle of Kortos!',
      xpAward: 500,
      goldAwardPerPc: 12,
      reputationAward: 4,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'With 1,000 total XP earned, your squad is ready to Level Up to Level 3—and follow the pyrite-wax debt ledger into the Puddles and Clockwork Quarter in Session 3: The Alkenstar Ledger!',
    },
  },
};
