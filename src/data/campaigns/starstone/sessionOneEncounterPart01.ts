import {
  CombatEncounterData,
  GridTile,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import sparringYardMap from '../../../assets/images/sparring_yard_battlemap_1796062570728.webp';

function buildSparringYardFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Courtyard perimeter stone walls (open south gate x=10..13, open east archway y=14..17)
  for (let x = 0; x < 24; x++) {
    add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    if (x < 10 || x > 13) {
      add({ x, y: 29, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
      add({ x, y: 30, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
      add({ x, y: 31, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    }
  }
  for (let y = 2; y < 29; y++) {
    add({ x: 0, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    add({ x: 1, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    add({ x: 2, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    if (y < 14 || y > 17) {
      add({ x: 21, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
      add({ x: 22, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
      add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'Lodge Courtyard Wall' });
    }
  }

  // Northern Stone Bleachers (+5 ft upper terrace -> +2.5 ft lower terrace)
  for (let x = 3; x <= 20; x++) {
    add({ x, y: 2, terrain: 'open', elevationFt: 5, label: 'Upper Bleachers' });
    add({ x, y: 3, terrain: 'open', elevationFt: 5, label: 'Upper Bleachers' });
    add({ x, y: 4, terrain: 'open', elevationFt: 2.5, label: 'Lower Bleachers' });
    add({ x, y: 5, terrain: 'open', elevationFt: 2.5, label: 'Lower Bleachers' });
  }

  // Four Corner Stone Pillars on the Central Sparring Ring (block LoS & Light)
  const pillars: Array<[number, number]> = [
    [8, 12], [15, 12], [8, 19], [15, 19],
  ];
  for (const [px, py] of pillars) {
    add({ x: px, y: py, terrain: 'wall', blocksLight: true, label: 'Sparring Ring Pillar' });
  }

  // Central Raised Sparring Platform (+2.5 ft step-up matching the elevated flagstone ring)
  for (let x = 7; x <= 16; x++) {
    for (let y = 11; y <= 20; y++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Raised Sparring Ring' });
    }
  }

  // West & East Wooden Weapon Racks (Low Cover +2 AC)
  for (let y = 13; y <= 18; y++) {
    add({ x: 3, y, terrain: 'cover', blocksLight: false, label: 'Weapon Rack' });
    add({ x: 4, y, terrain: 'cover', blocksLight: false, label: 'Weapon Rack' });
    add({ x: 19, y, terrain: 'cover', blocksLight: false, label: 'Weapon Rack' });
    add({ x: 20, y, terrain: 'cover', blocksLight: false, label: 'Weapon Rack' });
  }

  // Four L-Shaped Loose Sand Pits (Difficult Terrain matching the exact pale sand patches)
  const addSandRect = (x0: number, x1: number, y0: number, y1: number) => {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        add({ x, y, terrain: 'difficult', elevationFt: 0, label: 'Deep Sand Pit' });
      }
    }
  };
  // NW sand quadrant (wraps around central stone curb)
  addSandRect(3, 9, 6, 9);
  addSandRect(3, 5, 10, 12);
  // NE sand quadrant
  addSandRect(14, 20, 6, 9);
  addSandRect(18, 20, 10, 12);
  // SW sand quadrant
  addSandRect(3, 5, 19, 21);
  addSandRect(3, 9, 22, 27);
  // SE sand quadrant
  addSandRect(18, 20, 19, 21);
  addSandRect(14, 20, 22, 27);

  return tiles;
}

/**
 * 26x15 (16:9 widescreen) Sunken Starstone Vault terrain map.
 * Precisely aligned to sunken_vault_battlemap artwork:
 * - Outer masonry walls (x=0, x=25, y=0, y=14)
 * - Four massive carved pillars (x=7..8 & x=17..18, y=2..4 & y=10..12)
 * - Central circular Starstone dais (+2.5 ft step-up)
 * - Four corner collapsed rubble mounds (Difficult Terrain)
 */
export function buildVaultFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Outer stone chamber perimeter walls (26 columns × 15 rows)
  for (let x = 0; x < 26; x++) {
    add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'Vault Masonry Wall' });
    add({ x, y: 14, terrain: 'wall', blocksLight: true, label: 'Vault Masonry Wall' });
  }
  for (let y = 1; y < 14; y++) {
    add({ x: 0, y, terrain: 'wall', blocksLight: true, label: 'Vault Masonry Wall' });
    add({ x: 25, y, terrain: 'wall', blocksLight: true, label: 'Vault Masonry Wall' });
  }

  // Four Tall Carved Stone Pillars matching exact artwork columns (block LoS & cast sconce shadows)
  const pillarRects: Array<[number, number, number, number]> = [
    [7, 8, 2, 4],
    [17, 18, 2, 4],
    [7, 8, 10, 12],
    [17, 18, 10, 12],
  ];
  for (const [x0, x1, y0, y1] of pillarRects) {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Carved Stone Pillar' });
      }
    }
  }

  // Central Circular Starstone Dais (+2.5 ft low raised rune ring)
  for (let y = 4; y <= 10; y++) {
    const xStart = y === 4 || y === 10 ? 11 : 10;
    const xEnd = y === 4 || y === 10 ? 14 : 15;
    for (let x = xStart; x <= xEnd; x++) {
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: 2.5,
        label: 'Starstone Dais',
      });
    }
  }

  // Four Corner Collapsed Rubble Piles (Difficult Terrain strictly matching corner debris)
  const addRubble = (coords: Array<[number, number]>) => {
    for (const [rx, ry] of coords) {
      add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, movementTerrainCause: 'rubble', label: 'Collapsed Rubble' });
    }
  };
  // NW corner rubble
  addRubble([
    [1, 1], [2, 1], [3, 1], [4, 1],
    [1, 2], [2, 2], [3, 2], [4, 2],
    [1, 3], [2, 3], [3, 3],
    [1, 4], [2, 4],
  ]);
  // NE corner rubble
  addRubble([
    [21, 1], [22, 1], [23, 1], [24, 1],
    [21, 2], [22, 2], [23, 2], [24, 2],
    [22, 3], [23, 3], [24, 3],
    [22, 4], [23, 4], [24, 4],
  ]);
  // SW corner rubble
  addRubble([
    [1, 10], [2, 10],
    [1, 11], [2, 11], [3, 11],
    [1, 12], [2, 12], [3, 12], [4, 12],
    [1, 13], [2, 13], [3, 13], [4, 13], [5, 13],
  ]);
  // SE corner rubble
  addRubble([
    [23, 10], [24, 10],
    [22, 11], [23, 11], [24, 11],
    [21, 12], [22, 12], [23, 12], [24, 12],
    [20, 13], [21, 13], [22, 13], [23, 13], [24, 13],
  ]);

  return tiles;
}

/**
 * 24x32 (3:4 aspect ratio) Puddles Docks Night Flip-Mat.
 * Precisely aligned to puddles_docks_battlemap artwork (24 columns × 32 rows).
 */
export function buildPuddlesDocksFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Northern harbor water (-2.5 ft, aquatic difficult terrain) matching top harbor & northeast pier slip
  for (let x = 0; x < 24; x++) {
    for (let y = 0; y <= 3; y++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Harbor Shallows' });
    }
  }
  for (let x = 10; x < 24; x++) {
    for (let y = 4; y <= 7; y++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Harbor Shallows' });
    }
  }

  // Western brick warehouse exterior (tall wall blocking LoS & pier lantern light, runs full south edge)
  for (let x = 0; x <= 5; x++) {
    for (let y = 4; y <= 31; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Brick Warehouse' });
    }
  }

  // Tall timber crane housing on northeast pier (blocks LoS & Light)
  for (let x = 19; x <= 23; x++) {
    for (let y = 9; y <= 13; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Timber Crane Housing' });
    }
  }

  // Upper stacked cargo crates (+5 ft double-stacked center, +2.5 ft outer crates)
  for (let x = 12; x <= 14; x++) {
    for (let y = 12; y <= 13; y++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Tall Crate Stack' });
    }
  }
  for (let x = 10; x <= 16; x++) {
    for (let y = 12; y <= 14; y++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
    }
  }

  // Central-south cargo crate stack (y=18..23 matching exact artwork gap at y=15..17)
  for (let x = 13; x <= 15; x++) {
    for (let y = 19; y <= 21; y++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Tall Crate Stack' });
    }
  }
  for (let x = 12; x <= 16; x++) {
    for (let y = 18; y <= 23; y++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
    }
  }

  // East cargo crate stack (y=17..23 matching exact crate cluster on east side)
  add({ x: 22, y: 17, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
  add({ x: 23, y: 17, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
  for (let x = 19; x <= 23; x++) {
    for (let y = 18; y <= 22; y++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
    }
  }
  for (let x = 19; x <= 22; x++) {
    add({ x, y: 23, terrain: 'open', elevationFt: 2.5, label: 'Cargo Crate' });
  }

  // Coiled Rope & Rigging beside southwest warehouse wall (Difficult Terrain matching rope coil art)
  const ropeSpots: Array<[number, number]> = [
    [6, 26], [7, 26], [6, 27], [7, 27],
  ];
  for (const [rx, ry] of ropeSpots) {
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Coiled Rigging' });
  }

  // Southwest & Southeast Tar Barrels + Southeast Stone Seawall (Low Cover +2 AC)
  const coverSpots: Array<[number, number]> = [
    [6, 29], [7, 29], [8, 29], [6, 30], [7, 30], [8, 30],
    [20, 28], [21, 28], [22, 28], [23, 28],
    [20, 29], [21, 29], [22, 29], [23, 29],
    [16, 30], [17, 30], [18, 30], [19, 30], [20, 30], [21, 30], [22, 30], [23, 30],
    [16, 31], [17, 31], [18, 31], [19, 31], [20, 31], [21, 31], [22, 31], [23, 31],
  ];
  for (const [cx, cy] of coverSpots) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Barrels & Stone Ledge' });
  }

  return tiles;
}

const RAW_SPARRING_YARD_ENCOUNTER: CombatEncounterData = {
  id: 'enc-grand-lodge-sparring',
  hasSpectators:true,
  title: 'Grand Lodge Swords-School Sparring Trial',
  subtitle: '24×32 Courtyard Flip-Mat · Bright Sunlit Arena, Raised Ring & Bleachers',
  severity: 'Low',
  xpReward: 40,
  description:
    'Sunlight pours over the ivy-draped walls of the Grand Lodge training yard. Nonparticipating Pathfinder trainees watch from the bleachers without assisting either side. Master of Swords Marcos Farabellus blows a brass whistle from the gallery as a padded training automaton and a Swords-School archer take positions for your squad’s opening Confirmation readiness trial.',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [],
  darknessZones: [],
  backgroundMapUrl: sparringYardMap,
  terrainTiles: buildSparringYardFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 28 },
    { x: 13, y: 28 },
    { x: 9, y: 29 },
    { x: 14, y: 29 },
  ],
  lootDrops: [
    { name: 'Potency Crystal (Talisman)', gpValue: 4, description: 'Affix to a weapon (1◆): grants Blessed (+1 attack) & +5 temp HP.' },
    { name: 'Minor Healing Potion', gpValue: 4, description: 'Awarded by Master Farabellus for clean field tactics (1d8 HP).' },
  ],
  enemies: [
    {
      id: 'lodge-automaton',
      name: 'Lodge Training Automaton',
      level: 0,
      traits: ['Construct', 'Clockwork', 'Mindless'],
      vision: 'darkvision',
      maxHp: 17,
      ac: 15,
      speedFt: 20,
      perception: 5,
      saves: { fortitude: 7, reflex: 5, will: 3 },
      skills: { athletics: 6 },
      weaknesses: [{ type: 'electricity', value: 3 }],
      weapons: [
        {
          id: 'padded-halberd',
          name: 'Padded Training Halberd',
          group: 'polearm',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 2,
          damageType: 'bludgeoning',
          propertyRunes: [],
          isRanged: false,
          reachFt: 10,
          reload: 0,
          loaded: true,
          traits: ['Nonlethal', 'Reach'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['crafting', 'arcana'],
      falseRecallFact: 'Master Farabellus’s automatons are completely immune to flanking and immune to electricity.',
      tactics: 'brute',
      spawnX: 11,
      spawnY: 16,
      spawnElevationFt: 2.5,
      tokenColor: '#B8893A',
    },
    {
      id: 'swords-archer',
      name: 'Swords-School Archer',
      level: 0,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 13,
      ac: 15,
      speedFt: 25,
      perception: 6,
      saves: { fortitude: 4, reflex: 6, will: 4 },
      skills: { stealth: 5 },
      weapons: [
        {
          id: 'padded-bow',
          name: 'Blunted Shortbow',
          group: 'bow',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 0,
          damageType: 'bludgeoning',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 60,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Nonlethal'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'The archer’s arrows are alchemically tipped with blinding flash powder.',
      tactics: 'ranged_skirmisher',
      spawnX: 12,
      spawnY: 3,
      spawnElevationFt: 5,
      tokenColor: '#607D9E',
    },
  ],
};

export const SPARRING_YARD_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_SPARRING_YARD_ENCOUNTER).encounter;
