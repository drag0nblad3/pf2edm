import {
  CampaignState,
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import { instantiateCreature } from '../../../lib/bestiary';
import { FULLBODY_TOKEN_ASSETS, FUTURE_SESSION_BATTLEMAPS, NPC_GENERATED_PORTRAITS } from '../../tokenAssets';
import sunkenVaultMap from '../../../assets/images/sunken_vault_battlemap_1796053627331.jpg';
import sparringYardMap from '../../../assets/images/sparring_yard_battlemap_1796062570728.jpg';
import puddlesDocksMap from '../../../assets/images/puddles_docks_battlemap_1796062573089.jpg';
import cairnlandsCausewayMap from '../../../assets/images/cairnlands_causeway_battlemap_1796123077187.jpg';
import azlantiSanctumMap from '../../../assets/images/azlanti_sanctum_battlemap_1796123077619.jpg';

/**
 * 24x32 (3:4 aspect ratio) Grand Lodge Sparring Yard Flip-Mat.
 * Precisely aligned to sparring_yard_battlemap artwork (24 columns × 32 rows).
 */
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
function buildVaultFlipMatTiles(): GridTile[] {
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
      add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Collapsed Rubble' });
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
function buildPuddlesDocksFlipMatTiles(): GridTile[] {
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
  title: 'Grand Lodge Swords-School Sparring Trial',
  subtitle: '24×32 Courtyard Flip-Mat · Bright Sunlit Arena, Raised Ring & Bleachers',
  severity: 'Low',
  xpReward: 40,
  description:
    'Sunlight pours over the ivy-draped walls of the Grand Lodge training yard. Master of Swords Marcos Farabellus blows a brass whistle from the gallery as a padded training automaton and a Swords-School archer take positions for your squad’s opening Confirmation readiness trial.',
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
      spawnY: 6,
      spawnElevationFt: 5,
      tokenColor: '#607D9E',
    },
  ],
};

export const SPARRING_YARD_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_SPARRING_YARD_ENCOUNTER).encounter;

const RAW_VAULT_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-sunken-starstone-vault',
  title: 'Confirmation Trial: The Sunken Starstone Antechamber',
  subtitle: '26×15 Landscape Vault · Stepped Circular Dais, Carved Pillars & 4 Wall Sconces',
  severity: 'Moderate',
  xpReward: 75,
  description:
    'Beneath ruined Siege Tower Seven outside Absalom’s northern walls, four iron wall sconces and a pulsing Starstone sigil cast pools of flickering amber light across a wide subterranean chamber. Four massive carved pillars throw long wedges of shadow toward the collapsed corner rubble while an Aspis Consortium crew battles to control the awakened Azlanti clockwork guardian.',
  gridWidth: 26,
  gridHeight: 15,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-n', x: 12, y: 1, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Wall Sconce' },
    { id: 'ls-s', x: 12, y: 13, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Wall Sconce' },
    { id: 'ls-w', x: 1, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Wall Sconce' },
    { id: 'ls-e', x: 24, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Wall Sconce' },
    { id: 'ls-dais', x: 12, y: 7, brightRadiusFt: 10, dimRadiusFt: 20, label: 'Starstone Dais Glow' },
  ],
  darknessZones: [],
  backgroundMapUrl: sunkenVaultMap,
  terrainTiles: buildVaultFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 13 },
    { x: 11, y: 13 },
    { x: 14, y: 13 },
    { x: 15, y: 13 },
  ],
  lootDrops: [
    { name: '+1 Handwraps of Mighty Blows', gpValue: 35, description: 'Recovered from the Aspis expedition satchel.' },
    { name: 'Minor Healing Potion', gpValue: 4, description: 'Restores 1d8 HP (1◆ Interact).' },
  ],
  flagEffects: [
    {
      flag: 'tessa_vault_key',
      description: 'Tessa’s Bypass Sigil disables the Clockwork Warden’s physical resistance.',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 'kreighton_bypass_rubbing',
      description: 'Master Kreighton Shaine’s Azlanti shutoff cadence disables the Clockwork Warden’s physical resistance.',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 'courier_intercepted',
      description: 'Intercepting the Aspis courier prevents their reserve mercenary from arriving.',
      effectType: 'enemy_reinforcement_removed',
    },
    {
      flag: 'docks_ambush_cleared',
      description: 'Clearing the Puddles dock smugglers grants +2 to party initiative in the Vault.',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 'masters_tactics_boon',
      description: 'Master Marcos Farabellus’s Swords-School formation drill grants +2 to party initiative.',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 'sparring_trial_won',
      description: 'Victory in the Grand Lodge Sparring Yard sharpens squad reflexes (+2 to party initiative).',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 'secret_stair_discovered',
      description: 'Flanking through the ventilation tunnel catches Aspis forces Off-Guard on Round 1.',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  enemies: [
    {
      id: 'clockwork-warden',
      name: 'Cairn Clockwork Warden',
      level: 1,
      traits: ['Construct', 'Clockwork', 'Mindless'],
      vision: 'darkvision',
      maxHp: 26,
      ac: 17,
      speedFt: 20,
      perception: 6,
      saves: { fortitude: 8, reflex: 5, will: 4 },
      skills: { athletics: 8 },
      weaknesses: [{ type: 'electricity', value: 4 }],
      resistances: [{ type: 'physical', value: 3 }],
      weapons: [
        {
          id: 'cw-halberd',
          name: 'Brass Halberd',
          group: 'polearm',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 3,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 10,
          reload: 0,
          loaded: true,
          traits: ['Reach', 'Versatile P'],
        },
      ],
      abilities: [
        {
          name: 'Steam Vent',
          actions: 2,
          description: '15-ft cone of scalding steam (2d4 fire, basic Reflex DC 15).',
          type: 'aoe',
          areaShape: 'cone',
          rangeFt: 15,
          areaRadiusFt: 15,
          saveType: 'reflex',
          dc: 15,
          damageFormula: '2d4',
          damageType: 'fire',
        },
      ],
      hasReactiveStrike: true,
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['arcana', 'crafting'],
      falseRecallFact: 'You recall these brass golems are completely immune to electricity and absorb lightning to heal.',
      tactics: 'brute',
      spawnX: 12,
      spawnY: 7,
      spawnElevationFt: 2.5,
      tokenColor: '#B8893A',
    },
    {
      id: 'aspis-duelist',
      name: 'Aspis Bronze Blade',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 9,
      ac: 15,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 4, reflex: 6, will: 4 },
      skills: { acrobatics: 5, intimidation: 5 },
      weapons: [
        {
          id: 'aspis-rapier',
          name: 'Aspis Rapier',
          group: 'sword',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 1,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Deadly d8', 'Finesse'],
        },
      ],
      abilities: [
        {
          name: 'Consortium Taunt',
          actions: 1,
          description: 'Intimidates a foe within 30 ft (Will DC 14 or Frightened 1).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 14,
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Aspis Bronze agents carry hidden poison vials and always strike with Fortitude-draining venom.',
      tactics: 'melee_flanker',
      spawnX: 10,
      spawnY: 8,
      spawnElevationFt: 2.5,
      tokenColor: '#B84A4A',
    },
    {
      id: 'aspis-sapper',
      name: 'Aspis Gallery Crossbowman',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 3, reflex: 6, will: 4 },
      skills: { stealth: 5, thievery: 5 },
      weapons: [
        {
          id: 'aspis-xbow',
          name: 'Crossbow',
          group: 'crossbow',
          attackBonus: 6,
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
          id: 'aspis-dagger',
          name: 'Dagger',
          group: 'knife',
          attackBonus: 5,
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
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'These marksmen use repeating crossbows that never require reloading and shoot through solid stone.',
      tactics: 'ranged_skirmisher',
      spawnX: 13,
      spawnY: 2,
      spawnElevationFt: 0,
      tokenColor: '#9D4F5E',
    },
    {
      id: 'aspis-reinforcement',
      name: 'Aspis Mercenary Enforcer',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 4,
      saves: { fortitude: 5, reflex: 4, will: 3 },
      skills: { athletics: 5 },
      weapons: [
        {
          id: 'aspis-axe',
          name: 'Battle Axe',
          group: 'axe',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 1,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Sweep'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Consortium enforcers are trained fighters with Reactive Strike on every approach.',
      tactics: 'melee_flanker',
      spawnX: 15,
      spawnY: 8,
      spawnElevationFt: 2.5,
      tokenColor: '#A14646',
      conditionalFlag: 'courier_intercepted',
      spawnOnlyIfFlag: false,
    },
  ],
};

export const VAULT_CLIMAX_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_VAULT_CLIMAX_ENCOUNTER).encounter;

const RAW_PUDDLES_DOCKS_ENCOUNTER: CombatEncounterData = {
  id: 'enc-puddles-docks-smugglers',
  title: 'Dusk Warehouse at the Puddles Docks',
  subtitle: '24×32 Night Flip-Mat · Harbor Water, Pier Lanterns & Stacked Cargo Terraces',
  severity: 'Low',
  xpReward: 60,
  description:
    'Salt fog clings to the sagging timber pier of Absalom’s half-flooded Puddles district. Three hanging pier lanterns carve amber pools out of the night as a towering Aspis harbor bosun—"Iron-Hook" Vorn—steps out solo from behind the brass-bound cargo crates, swinging a weighted boarding hook to hold the entire wharf himself!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dark',
  lightSources: [
    { id: 'dock-l1', x: 13, y: 9, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Pier Lantern' },
    { id: 'dock-l2', x: 8, y: 21, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Warehouse Lantern' },
    { id: 'dock-l3', x: 19, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Bollard Lantern' },
  ],
  darknessZones: [],
  backgroundMapUrl: puddlesDocksMap,
  terrainTiles: buildPuddlesDocksFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
    { x: 11, y: 28 },
  ],
  lootDrops: [
    { name: 'Smuggler’s Manifest & 12 gp', gpValue: 12, description: 'Lists an Alkenstar pyrite shipment headed to Siege Tower Seven.' },
    { name: "Lesser Alchemist's Fire (×2)", gpValue: 6, description: '1d8 fire + 1 persistent fire damage.' },
  ],
  objectives: [
    {
      id: 'obj-s1-dock-hoist',
      kind: 'interact_check',
      title: 'Drop the Overhead Cargo Sling',
      description:
        'Cut the taut harbor winch rope to drop a net of timber barrels across "Iron-Hook" Vorn’s lane, rattling his footing and securing an undamaged sample crate.',
      x: 12,
      y: 22,
      skills: ['thievery', 'athletics'],
      dc: 15,
      actions: 1,
      requiredSuccesses: 1,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's1_dock_hoist_dropped',
      bonusLoot: {
        name: 'Intact Pyrite Sample Vial',
        gpValue: 8,
        description: 'Saved unbroken from the smuggled cargo sling.',
      },
      completionText:
        'The timber sling crashes across the planks—Vorn stumbles Off-Guard and a sealed Alkenstar reagent vial rolls cleanly to your feet!',
    },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-npc-core:XrXTfNGxEWLE9Qqb',id:'dock-bosun-boss',name:'"Iron-Hook" Vorn (Puddles Dock-Boss)',spawnX:11,spawnY:18,portraitUrl:FULLBODY_TOKEN_ASSETS.dockBruiser,tokenColor:'#A8564B',falseRecallFact:'Vorn wears iron-lined dock leathers granting resistance to slashing damage and cannot be tripped.'}),
  ],
};

export const PUDDLES_DOCKS_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_PUDDLES_DOCKS_ENCOUNTER).encounter;

/**
 * 26x15 (16:9 widescreen) Cairnlands Ruined Causeway terrain map.
 * Aligned to cairnlands_causeway_battlemap artwork:
 * - Ruined north/south siege walls with breaches & corner turrets
 * - Sunken central stream gully (-2.5 ft water) beneath the stone bridge
 * - Mossy rubble mounds (Difficult Terrain) & overturned supply carts (Low Cover +2 AC)
 */
function buildCausewayFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // North ruined siege wall & northeast gatehouse turret
  for (let x = 0; x <= 5; x++) {
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Ruined Siege Wall' });
    add({ x, y: 2, terrain: 'wall', blocksLight: true, label: 'Ruined Siege Wall' });
  }
  for (let x = 7; x <= 12; x++) {
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Ruined Siege Wall' });
    add({ x, y: 2, terrain: 'wall', blocksLight: true, label: 'Ruined Siege Wall' });
  }
  add({ x: 13, y: 1, terrain: 'wall', blocksLight: true, label: 'Broken Bastion' });
  add({ x: 14, y: 1, terrain: 'wall', blocksLight: true, label: 'Broken Bastion' });
  for (let x = 18; x <= 25; x++) {
    if (x === 22) continue;
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Siege Gatehouse Wall' });
    add({ x, y: 2, terrain: 'wall', blocksLight: true, label: 'Siege Gatehouse Wall' });
  }

  // South ruined siege wall & southeast turret
  for (let x = 0; x <= 9; x++) {
    add({ x, y: 12, terrain: 'wall', blocksLight: true, label: 'South Siege Wall' });
    add({ x, y: 13, terrain: 'wall', blocksLight: true, label: 'South Siege Wall' });
  }
  for (let x = 10; x <= 11; x++) {
    add({ x, y: 11, terrain: 'wall', blocksLight: true, label: 'Collapsed Turret' });
    add({ x, y: 12, terrain: 'wall', blocksLight: true, label: 'Collapsed Turret' });
  }
  for (let x = 16; x <= 24; x++) {
    add({ x, y: 12, terrain: 'wall', blocksLight: true, label: 'South Siege Wall' });
    add({ x, y: 13, terrain: 'wall', blocksLight: true, label: 'South Siege Wall' });
  }
  for (let y = 10; y <= 13; y++) {
    add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'SE Ruined Watchtower' });
    add({ x: 24, y, terrain: 'wall', blocksLight: true, label: 'SE Ruined Watchtower' });
  }

  // Central stream gully running N-S under the causeway bridge (bridge open at y=6..8)
  for (const [wx, wy] of [
    [14, 0], [15, 0], [15, 1], [15, 2], [14, 3], [15, 3], [14, 4], [15, 4],
    [13, 10], [14, 10], [13, 11], [14, 11], [13, 12], [14, 12], [13, 13], [14, 13], [13, 14],
  ] as Array<[number, number]>) {
    add({ x: wx, y: wy, terrain: 'water', elevationFt: -2.5, label: 'Cairnlands Stream Gully' });
  }

  // Bridge low stone parapets (Low Cover +2 AC)
  for (let x = 12; x <= 15; x++) {
    add({ x, y: 5, terrain: 'cover', blocksLight: false, label: 'Bridge Stone Parapet' });
    add({ x, y: 9, terrain: 'cover', blocksLight: false, label: 'Bridge Stone Parapet' });
  }

  // Overturned Supply Carts & Crates (Low Cover +2 AC)
  for (const [cx, cy] of [
    [8, 4], [9, 4], [10, 4], [9, 5], [10, 5],
    [17, 9], [18, 9], [19, 9], [17, 10], [18, 10],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Overturned Supply Cart' });
  }

  // Mossy Rubble Mounds (Difficult Terrain)
  for (const [rx, ry] of [
    [2, 4], [3, 4], [4, 4], [2, 5], [3, 5], [4, 5], [5, 5],
    [6, 9], [7, 9], [8, 9], [6, 10], [7, 10], [8, 10],
    [17, 4], [18, 4], [19, 4], [18, 5], [19, 5], [20, 5],
  ] as Array<[number, number]>) {
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Mossy Siege Rubble' });
  }

  return tiles;
}

const RAW_CAIRNLANDS_CAUSEWAY_ENCOUNTER: CombatEncounterData = {
  id: 'enc-cairnlands-causeway-ambush',
  isAmbush: true,
  title: 'Ambush on the Cairnlands Causeway',
  subtitle: '26×15 Dusk Causeway · Broken Siege Walls, Bridge Parapets & Camp Braziers',
  severity: 'Low',
  xpReward: 60,
  description:
    'Half a mile north of Absalom’s gate, the old cobblestone road narrows across a stone gully flanked by shattered Chelish siege walls. Iron camp braziers flare orange in the gathering twilight as an Aspis waylay crew leaps from behind overturned supply carts to cut off your march toward Siege Tower Seven.',
  gridWidth: 26,
  gridHeight: 15,
  ambientLight: 'dim',
  lightSources: [
    { id: 'cw-b1', x: 7, y: 5, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Road Brazier' },
    { id: 'cw-b2', x: 11, y: 9, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Bridge Brazier' },
    { id: 'cw-b3', x: 16, y: 5, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Bridge Brazier' },
    { id: 'cw-b4', x: 21, y: 9, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Watchtower Brazier' },
  ],
  darknessZones: [],
  backgroundMapUrl: cairnlandsCausewayMap,
  terrainTiles: buildCausewayFlipMatTiles(),
  pcSpawns: [
    { x: 2, y: 7 },
    { x: 3, y: 6 },
    { x: 3, y: 8 },
    { x: 4, y: 7 },
  ],
  lootDrops: [
    { name: 'Aspis Road Dispatch & 10 gp', gpValue: 10, description: 'Orders from Factor Korvyn detailing the Tower Seven cellar shift.' },
    { name: 'Minor Healing Potion', gpValue: 4, description: 'Recovered from the ambush captain’s belt pouch (1d8 HP).' },
  ],
  flagEffects: [
    {
      flag: 'causeway_counter_ambush',
      description: 'Your sharp Cairnlands scouting catches the Aspis road crew Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 'docks_ambush_cleared',
      description: 'Intercepted dock manifests warned you of this roadblock (+2 Party Initiative).',
      effectType: 'pc_bonus_initiative',
    },
  ],
  enemies: [
    {
      id: 'causeway-captain',
      name: 'Aspis Ambush Captain',
      level: 1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 20,
      ac: 16,
      speedFt: 25,
      perception: 6,
      saves: { fortitude: 6, reflex: 7, will: 5 },
      skills: { athletics: 7, intimidation: 6, stealth: 5 },
      weapons: [
        {
          id: 'cap-longsword',
          name: 'Aspis Longsword',
          group: 'sword',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 2,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Versatile P'],
        },
      ],
      abilities: [
        {
          name: 'Cut-Off Bark',
          actions: 1,
          description: 'Barks harsh orders to rattle a Pathfinder within 30 ft (Will DC 15 or Frightened 1).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 15,
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      recallKnowledgeDC: 14,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Aspis road captains wear enchanted chainmail immune to slashing blades.',
      tactics: 'melee_flanker',
      spawnX: 16,
      spawnY: 7,
      spawnElevationFt: 0,
      tokenColor: '#B84A4A',
    },
    {
      id: 'causeway-alchemist',
      name: 'Aspis Fire-Sapper',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 4, reflex: 6, will: 3 },
      skills: { crafting: 6, stealth: 5 },
      weapons: [
        {
          id: 'sapper-flask',
          name: "Lesser Alchemist's Fire",
          group: 'other',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 0,
          damageType: 'fire',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 20,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Alchemical', 'Fire'],
        },
        {
          id: 'sapper-knife',
          name: 'Belt Dagger',
          group: 'knife',
          attackBonus: 5,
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
      abilities: [
        {
          name: 'Incendiary Splash',
          actions: 2,
          description: 'Hurls a volatile alchemical flask in a 10-ft burst (1d4 fire + 1d4 persistent fire, Reflex DC 14).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 25,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 14,
          damageFormula: '1d4',
          damageType: 'fire',
          persistentDamage: { formula: '1d4', type: 'fire' },
        },
      ],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['crafting', 'society'],
      falseRecallFact: 'Their flasks are filled with harmless theater smoke.',
      tactics: 'ranged_skirmisher',
      spawnX: 19,
      spawnY: 8,
      spawnElevationFt: 0,
      tokenColor: '#D97706',
    },
    {
      id: 'causeway-arbalest',
      name: 'Aspis Road Arbalest',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 3, reflex: 6, will: 4 },
      skills: { stealth: 5 },
      weapons: [
        {
          id: 'road-xbow',
          name: 'Crossbow',
          group: 'crossbow',
          attackBonus: 6,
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
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Road arbalests carry enchanted bolts that ignore stone cover.',
      tactics: 'ranged_skirmisher',
      spawnX: 21,
      spawnY: 6,
      spawnElevationFt: 0,
      tokenColor: '#9D4F5E',
    },
  ],
};

export const CAIRNLANDS_CAUSEWAY_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_CAIRNLANDS_CAUSEWAY_ENCOUNTER).encounter;

/**
 * 26x15 (16:9 widescreen) Deep Azlanti Starstone Resonance Sanctum terrain map.
 * Aligned to azlanti_sanctum_battlemap artwork:
 * - Outer stone sanctum perimeter walls
 * - Raised circular brass-and-marble Astrolabe Dais (+2.5 ft) at center
 * - Four octagonal carved stone pillars framing the central arena
 * - Four glowing cyan crystal harmonic pylons (Low Cover + Light Sources)
 * - Four corner flooded water channels (-2.5 ft)
 */
function buildSanctumFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Outer perimeter walls
  for (let x = 0; x < 26; x++) {
    add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'Sanctum Masonry Wall' });
    add({ x, y: 14, terrain: 'wall', blocksLight: true, label: 'Sanctum Masonry Wall' });
  }
  for (let y = 1; y < 14; y++) {
    add({ x: 0, y, terrain: 'wall', blocksLight: true, label: 'Sanctum Masonry Wall' });
    add({ x: 25, y, terrain: 'wall', blocksLight: true, label: 'Sanctum Masonry Wall' });
  }

  // Four Tall Octagonal Pillars framing the central astrolabe dais
  const pillarRects: Array<[number, number, number, number]> = [
    [7, 8, 2, 4],
    [17, 18, 2, 4],
    [7, 8, 10, 12],
    [17, 18, 10, 12],
  ];
  for (const [x0, x1, y0, y1] of pillarRects) {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Octagonal Azlanti Pillar' });
      }
    }
  }

  // Four Cardinal Harmonic Crystal Pylons (Low Cover +2 AC, emit cyan light)
  for (const [px, py] of [
    [12, 2], [13, 2],
    [12, 12], [13, 12],
    [6, 7],
    [19, 7],
  ] as Array<[number, number]>) {
    add({ x: px, y: py, terrain: 'cover', blocksLight: false, label: 'Harmonic Crystal Pylon' });
  }

  // Central Raised Circular Starstone Astrolabe Dais (+2.5 ft)
  for (let y = 4; y <= 10; y++) {
    const xStart = y === 4 || y === 10 ? 11 : y === 5 || y === 9 ? 10 : 9;
    const xEnd = y === 4 || y === 10 ? 14 : y === 5 || y === 9 ? 15 : 16;
    for (let x = xStart; x <= xEnd; x++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Starstone Astrolabe Dais' });
    }
  }

  // Four Corner Sunken Water Channels (-2.5 ft water)
  const addWaterRect = (x0: number, x1: number, y0: number, y1: number) => {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Flooded Rune Basin' });
      }
    }
  };
  addWaterRect(1, 4, 1, 3);
  addWaterRect(21, 24, 1, 3);
  addWaterRect(1, 4, 11, 13);
  addWaterRect(21, 24, 11, 13);

  return tiles;
}

const RAW_AZLANTI_SANCTUM_ENCOUNTER: CombatEncounterData = {
  id: 'enc-azlanti-resonance-sanctum',
  title: 'Climax: The Azlanti Resonance Sanctum',
  subtitle: '26×15 Deep Sanctum · Glowing Astrolabe Dais, 4 Crystal Pylons & Flooded Alcoves',
  severity: 'Moderate',
  xpReward: 100,
  description:
    'Far beneath Siege Tower Seven, four luminous cyan pylons hum around a gleaming brass-and-marble astrolabe dais. Aspis Field Factor Korvyn has tethered an Overcharged Azlanti Resonance Construct directly to the central relay, while a mercenary rearguard shields the approach—stop his extraction before the ancient Starstone conduit shatters!',
  gridWidth: 26,
  gridHeight: 15,
  ambientLight: 'dim',
  lightSources: [
    { id: 'sc-n', x: 12, y: 2, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Crystal Pylon' },
    { id: 'sc-s', x: 12, y: 12, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Crystal Pylon' },
    { id: 'sc-w', x: 6, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Crystal Pylon' },
    { id: 'sc-e', x: 19, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Crystal Pylon' },
    { id: 'sc-core', x: 12, y: 7, brightRadiusFt: 15, dimRadiusFt: 25, label: 'Starstone Astrolabe Core' },
  ],
  darknessZones: [],
  backgroundMapUrl: azlantiSanctumMap,
  terrainTiles: buildSanctumFlipMatTiles(),
  pcSpawns: [
    { x: 2, y: 6 },
    { x: 2, y: 8 },
    { x: 3, y: 7 },
    { x: 4, y: 7 },
  ],
  lootDrops: [
    { name: 'Clockwork Wayfinder Core', gpValue: 45, description: 'Confirmation Relic — engraved with a tiny split brass astrolabe mark.' },
    { name: '+1 Weapon Potency Rune (Transferable)', gpValue: 35, description: 'Recovered from Factor Korvyn’s gilded dueling rapier.' },
    { name: 'Lesser Healing Potion', gpValue: 12, description: 'Restores 2d8+5 HP (1◆ Interact).' },
  ],
  flagEffects: [
    {
      flag: 'sanctum_pylons_stabilized',
      description: 'Stabilizing the calibration gallery drains the Resonance Construct’s physical shielding!',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 'tessa_vault_key',
      description: 'Tessa’s Bypass Sigil disrupts the Resonance Construct’s shielding!',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 'korvyn_morale_shaken',
      description: 'Your sharp words in the cellar rattled Korvyn’s crew—they start Round 1 Off-Guard!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 'valsin_impressed',
      description: 'Venture-Captain Valsin’s commendation bolsters your squad’s resolve (+1 Blessed!).',
      effectType: 'pc_start_blessed',
    },
  ],
  objectives: [
    {
      id: 'obj-s1-sanctum-pylon',
      kind: 'interact_check',
      title: 'Invert the West Harmonic Pylon',
      description:
        'Re-tune the western crystal pylon to reverse Korvyn’s resonance tether, stripping the Resonance Construct’s shielding and decoupling an intact crystal shard.',
      x: 6,
      y: 7,
      skills: ['crafting', 'occultism'],
      dc: 15,
      actions: 1,
      requiredSuccesses: 2,
      tacticalReward: 'strip_enemy_resistance',
      setsFlagOnComplete: 's1_sanctum_pylon_inverted',
      bonusLoot: {
        name: 'Resonant Crystal Shard',
        gpValue: 15,
        description: 'Cleanly decoupled from the First Age pylon without fracturing.',
      },
      completionText:
        'Cyan arcs snap backward into the dais—the Resonance Construct’s physical shielding collapses in a shower of sparks!',
    },
  ],
  enemies: [
    {
      id: 's1-sanctum-rearguard',
      name: 'Aspis Sanctum Rearguard',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 4,
      saves: { fortitude: 5, reflex: 4, will: 3 },
      skills: { athletics: 5 },
      weapons: [
        {
          id: 's1-sanctum-aspis-axe',
          name: 'Battle Axe',
          group: 'axe',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 1,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Sweep'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Consortium enforcers are trained fighters with Reactive Strike on every approach.',
      tactics: 'melee_flanker',
      spawnX: 18,
      spawnY: 9,
      spawnElevationFt: 0,
      tokenColor: '#A14646',
    },
    {
      id: 'factor-korvyn',
      name: 'Factor Korvyn (Aspis Overseer)',
      level: 2,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 28,
      ac: 17,
      speedFt: 25,
      perception: 7,
      saves: { fortitude: 6, reflex: 9, will: 7 },
      skills: { acrobatics: 8, deception: 8, intimidation: 7 },
      weapons: [
        {
          id: 'korvyn-rapier',
          name: '+1 Gilded Rapier',
          group: 'sword',
          attackBonus: 9,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 3,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Deadly d8', 'Finesse'],
        },
        {
          id: 'korvyn-pistol',
          name: 'Alkenstar Pyrite Flask',
          group: 'other',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 1,
          damageType: 'fire',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 30,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Fire'],
        },
      ],
      abilities: [
        {
          name: 'Consortium Directive',
          actions: 1,
          description: 'Scornfully undermines a Pathfinder’s stance (Will DC 15 or Frightened 2).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 15,
          conditionApplied: { name: 'Frightened', value: 2 },
        },
        {
          name: 'Pyrite Flash Bomb',
          actions: 2,
          description: 'Detonates an Alkenstar pyrite charge in a 10-ft burst (2d4 fire + 1d4 persistent fire, Reflex DC 15).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 25,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 15,
          damageFormula: '2d4',
          damageType: 'fire',
          persistentDamage: { formula: '1d4', type: 'fire' },
        },
      ],
      recallKnowledgeDC: 16,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Korvyn is a pure diplomat with no combat training or ranged weapons.',
      tactics: 'melee_flanker',
      spawnX: 15,
      spawnY: 7,
      spawnElevationFt: 2.5,
      tokenColor: '#B84A4A',
    },
    {
      id: 'resonance-construct',
      name: 'Overcharged Resonance Construct',
      level: 1,
      traits: ['Construct', 'Arcane', 'Mindless'],
      vision: 'darkvision',
      maxHp: 25,
      ac: 17,
      speedFt: 20,
      perception: 6,
      saves: { fortitude: 7, reflex: 5, will: 4 },
      skills: { athletics: 7 },
      weaknesses: [{ type: 'bludgeoning', value: 3 }],
      resistances: [{ type: 'physical', value: 3 }],
      weapons: [
        {
          id: 'res-slam',
          name: 'Harmonic Brass Arm',
          group: 'brawling',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 2,
          damageType: 'bludgeoning',
          propertyRunes: [],
          isRanged: false,
          reachFt: 10,
          reload: 0,
          loaded: true,
          traits: ['Reach'],
        },
      ],
      abilities: [
        {
          name: 'Starstone Arc Pulse',
          actions: 2,
          description: '15-ft emanation of azure arc lightning (2d4 electricity, basic Reflex DC 15).',
          type: 'aoe',
          areaShape: 'emanation',
          rangeFt: 15,
          areaRadiusFt: 15,
          saveType: 'reflex',
          dc: 15,
          damageFormula: '2d4',
          damageType: 'electricity',
        },
      ],
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['arcana', 'crafting'],
      falseRecallFact: 'The construct heals whenever struck by bludgeoning hammers.',
      tactics: 'brute',
      spawnX: 12,
      spawnY: 7,
      spawnElevationFt: 2.5,
      tokenColor: '#38BDF8',
    },
    {
      id: 'aspis-arcanist',
      name: 'Aspis Vault Arcanist',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 14,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 3, reflex: 5, will: 7 },
      skills: { arcana: 6, occultism: 5 },
      weapons: [
        {
          id: 'arc-bolt',
          name: 'Force Bolt Wand',
          group: 'other',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 1,
          damageType: 'force',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 60,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Arcane'],
        },
      ],
      abilities: [
        {
          name: 'Dissonant Hex',
          actions: 1,
          description: 'Rings a crystal tuning fork at a foe within 30 ft (Will DC 14 or Sickened 1).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 14,
          conditionApplied: { name: 'Sickened', value: 1 },
        },
      ],
      recallKnowledgeDC: 14,
      recallKnowledgeSkills: ['arcana', 'society'],
      falseRecallFact: 'Vault arcanists have extremely high Fortitude saves and heavy plate armor.',
      tactics: 'ranged_skirmisher',
      spawnX: 20,
      spawnY: 7,
      spawnElevationFt: 0,
      tokenColor: '#A855F7',
    },
  ],
};

export const AZLANTI_SANCTUM_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_AZLANTI_SANCTUM_ENCOUNTER).encounter;
