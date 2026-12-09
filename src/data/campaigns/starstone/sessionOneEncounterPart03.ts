import {
  CampaignState,
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import cairnlandsCausewayMap from '../../../assets/images/cairnlands_causeway_battlemap_1796123077187.jpg';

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
          group: 'bomb',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 0,
          damageType: 'fire',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 20,
          reachFt: 5,
          reload: 0,
          loaded: true,
          equipmentSourceId: 'equipment:yd3kEK21YknZLlcT',
          traits: ['Alchemical', 'Bomb', 'Consumable', 'Fire', 'Splash'],
          damageComponents: [
            { formula: '1d8', type: 'fire' },
            { formula: '1', type: 'fire', category: 'persistent' },
            { formula: '1', type: 'fire', category: 'splash' },
          ],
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
          frequency: { kind: 'scope', scope: 'encounter', limit: 2 },
          actions: 2,
          description: 'Hurls a volatile alchemical flask in a 10-ft burst (1d4 fire + 1 persistent fire on a failed basic Reflex DC 13 save). Two flasks per encounter.',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 25,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 13,
          damageFormula: '1d4',
          damageType: 'fire',
          persistentDamage: { formula: '1', type: 'fire' },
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
export function buildSanctumFlipMatTiles(): GridTile[] {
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
