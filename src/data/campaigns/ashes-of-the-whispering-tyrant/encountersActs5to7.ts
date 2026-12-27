import type {
  AdventurePathEncounterSpec,
  AdventurePathHazardSpec,
  AdventurePathLootSpec,
} from '../../../lib/campaigns/apFramework/types';
import { ASHES_MAPS, tileRect } from './mapsAndEncounters';

/**
 * Playable Act V, Act VI, and Act VII encounters (Sessions 17-24, Levels 14-20),
 * pinned Foundry hazards, and pinned high-tier ORC rune/consumable loot for
 * Ashes of the Whispering Tyrant.
 */

export const ASHES_ACTS5TO7_ENCOUNTER_MAP = {
  // ACT V (Levels 14-16)
  encarthanBlockade: {
    id: 'ashes-enc-s17-encarthan-blockade',
    title: 'Black Sails on Lake Encarthan',
    subtitle: 'Session 17 · Act V Flagship · Grappled War-Galleys · Severe Threat (Level 14)',
    description:
      'Iron grappling chains slam across your flagship’s gunwale in thick Encarthan fog. A barnacle-crusted Graveknight Warmaster, a Ravener Husk wyrm-shell, and a Thanadaemon skiff-reaper storm across four creaking boarding planks.',
    intendedPartyLevel: 14,
    expectedSeverity: 'Severe',
    gridWidth: ASHES_MAPS.encarthanFlotilla.gridWidth,
    gridHeight: ASHES_MAPS.encarthanFlotilla.gridHeight,
    backgroundMapUrl: ASHES_MAPS.encarthanFlotilla.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-s17-stern-n', x: 21, y: 4, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Allied galley stern lantern' },
      { id: 'ls-s17-stern-s', x: 18, y: 11, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Black-sail ship lantern' },
    ],
    terrainTiles: [
      // Deep Lake Encarthan water north, center channel, and south
      ...tileRect(0, 0, 24, 2, { terrain: 'water', floorMaterial: 'water', label: 'Deep Lake Encarthan' }),
      ...tileRect(0, 14, 24, 2, { terrain: 'water', floorMaterial: 'water', label: 'Deep Lake Encarthan' }),
      ...tileRect(0, 7, 24, 2, { terrain: 'water', floorMaterial: 'water', label: 'Grappled channel water' }),
      // Four painted wooden boarding gangplanks spanning rows 7-8
      ...tileRect(6, 7, 1, 2, { terrain: 'open', floorMaterial: 'wood', label: 'West grappling gangplank' }),
      ...tileRect(9, 7, 1, 2, { terrain: 'open', floorMaterial: 'wood', label: 'Center-west rope plank' }),
      ...tileRect(15, 7, 1, 2, { terrain: 'open', floorMaterial: 'wood', label: 'Center-east boarding plank' }),
      ...tileRect(18, 7, 1, 2, { terrain: 'open', floorMaterial: 'wood', label: 'East rope gangplank' }),
      // Masts, cargo barrels, and cargo grates matching painted art
      { x: 13, y: 4, terrain: 'wall', floorMaterial: 'wood', blocksLight: true, label: 'Allied galley mainmast' },
      { x: 13, y: 11, terrain: 'wall', floorMaterial: 'wood', blocksLight: true, label: 'Undead galley mainmast' },
      ...tileRect(17, 4, 1, 2, { terrain: 'cover', floorMaterial: 'wood', label: 'Lashed powder & salt barrels' }),
      ...tileRect(17, 11, 1, 2, { terrain: 'cover', floorMaterial: 'wood', label: 'Lashed deck crates' }),
    ],
    pcSpawns: [
      { x: 7, y: 4 },
      { x: 8, y: 4 },
      { x: 11, y: 4 },
      { x: 12, y: 4 },
    ],
    creatures: [
      {
        id: 'ashes-s17-warmaster',
        compendiumId: 'pathfinder-monster-core-2:EH61wr2iEKooAzgQ',
        name: 'Marshal of the Drowned Watch',
        spawnX: 9,
        spawnY: 10,
        tokenColor: '#991b1b',
      },
      {
        id: 'ashes-s17-ravener-husk',
        compendiumId: 'pathfinder-monster-core-2:OK7Gl2rBDDBvICvh',
        name: 'Shattered Wyrm-Shell',
        spawnX: 16,
        spawnY: 11,
        tokenColor: '#15803d',
      },
      {
        id: 'ashes-s17-thanadaemon',
        compendiumId: 'pathfinder-monster-core-2:YMiDUjk65e52z1mU',
        name: 'Drowned Skiff-Reaper',
        spawnX: 6,
        spawnY: 11,
        tokenColor: '#581c87',
      },
    ],
    objectives: [
      {
        id: 'obj-s17-sever-chains',
        title: 'Sever the Necrotic Boarding Chains',
        description:
          'Shatter the iron anchor-grapples locking the black-sail flagship to your flotilla once the Marshal falls (Athletics, Crafting, or Thievery DC 32).',
        kind: 'interact_check',
        x: 10,
        y: 6,
        rangeFt: 10,
        skills: ['athletics', 'crafting', 'thievery'],
        dc: 32,
        actions: 1,
        requiredSuccesses: 2,
        tacticalReward: 'pc_blessed',
        setsFlagOnComplete: 'ashes_isle_landfall',
        completionText:
          'The rusted chains snap cleanly into Encarthan’s waves, clearing a straight wind to the Isle of Terror shoreline!',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s17-resilient-greater',
        name: 'Resilient (Greater)',
        gpValue: 3440,
        equipmentSourceId: 'equipment:fCdcyCkGlmp0c34A',
        description: 'Greater Resilient runestone salvaged from the Drowned Watch flagship locker.',
      },
      {
        id: 'loot-s17-vitalizing-greater',
        name: 'Vitalizing (Greater)',
        gpValue: 4300,
        equipmentSourceId: 'equipment:oVrVzML63VFvVfKk',
        description: 'Radiant Greater Vitalizing weapon rune consecrated for the Encarthan crossing.',
      },
    ],
  },

  possessedLighthouse: {
    id: 'ashes-enc-s18-possessed-lighthouse',
    title: 'The Possessed Sea-Beacon',
    subtitle: 'Session 18 · Isle of Terror (Side) · Consecration Site 4 · Moderate Threat (Level 15)',
    description:
      'Atop the storm-lashed Iomedaean sea-beacon overlooking the Isle of Terror, a Dybbuk puppeteering fallen armor and a Fog-Drowned Sykever smother the lighthouse prism in black mist.',
    intendedPartyLevel: 15,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.abbeyChancel.gridWidth,
    gridHeight: ASHES_MAPS.abbeyChancel.gridHeight,
    backgroundMapUrl: ASHES_MAPS.abbeyChancel.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-s18-beacon', x: 8, y: 3, brightRadiusFt: 20, dimRadiusFt: 40, magical: true, label: 'Choked Iomedaean beacon lens' },
    ],
    terrainTiles: [
      ...tileRect(3, 3, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Lighthouse buttress' }),
      ...tileRect(13, 3, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Lighthouse buttress' }),
      ...tileRect(7, 2, 4, 2, { terrain: 'cover', floorMaterial: 'stone', label: 'Iomedaean beacon lens pedestal' }),
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'ashes-s18-dybbuk',
        compendiumId: 'pathfinder-monster-core:IrssIkWkW6fsbHJL',
        name: 'Reliquary-Possessing Fiend',
        spawnX: 8,
        spawnY: 5,
        tokenColor: '#6d28d9',
      },
      {
        id: 'ashes-s18-sykever',
        compendiumId: 'pathfinder-monster-core-2:cWlkWTHhSUtF50ED',
        name: 'Fog-Drowned Beacon Shade',
        spawnX: 11,
        spawnY: 7,
        tokenColor: '#1e1b4b',
      },
    ],
    objectives: [
      {
        id: 'obj-s18-reignite-beacon',
        title: 'Reignite the Iomedaean Sea-Beacon',
        description:
          'Purge the necrotic soot from the brass mirror assembly to claim Consecration Site 4 (Religion, Crafting, or Occultism DC 34).',
        kind: 'interact_check',
        x: 8,
        y: 4,
        rangeFt: 10,
        skills: ['religion', 'crafting', 'occultism'],
        dc: 34,
        actions: 1,
        requiredSuccesses: 2,
        tacticalReward: 'strip_enemy_resistance',
        setsFlagOnComplete: 'ashes_consecration_site_4',
        completionText:
          'Golden starlight cuts across Lake Encarthan’s black waves—guiding allied relief barges ashore and purifying Consecration Site 4!',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s18-elixir-major',
        name: 'Elixir of Life (Major)',
        gpValue: 1300,
        equipmentSourceId: 'equipment:AmxSqEoFhRLMYd1W',
        description: 'High-potency beacon-warden healing elixir.',
      },
      {
        id: 'loot-s18-astral-greater',
        name: 'Astral (Greater)',
        gpValue: 6000,
        equipmentSourceId: 'equipment:hebf5k3cd7LO6luX',
        description: 'Greater Astral spirit runestone preserved inside the lighthouse lens housing.',
      },
    ],
  },

  massGraveSiege: {
    id: 'ashes-enc-s19-mass-grave-siege',
    title: 'Siege of the Isle Soul-Distillery',
    subtitle: 'Session 19 · Act V Climax · Isle of Terror · Severe Threat (Level 16)',
    description:
      'At the heart of the Isle of Terror’s bone-trench refinery, a colossal Warsworn amalgam formed from broken Lastwall banners stands before the ocean soul-feeder alongside an Astradaemon warder and a Sordesdaemon.',
    intendedPartyLevel: 16,
    expectedSeverity: 'Severe',
    gridWidth: ASHES_MAPS.gallowspireCrucible.gridWidth,
    gridHeight: ASHES_MAPS.gallowspireCrucible.gridHeight,
    backgroundMapUrl: ASHES_MAPS.gallowspireCrucible.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-s19-distillery', x: 11, y: 11, brightRadiusFt: 30, dimRadiusFt: 60, magical: true, label: 'Ocean soul-distillery core' },
    ],
    terrainTiles: [
      ...tileRect(10, 10, 4, 4, { terrain: 'pit', elevationFt: -30, label: 'Blazing necrotic refinery pit' }),
      ...tileRect(5, 11, 4, 2, { terrain: 'open', floorMaterial: 'stone', label: 'West crucible causeway' }),
      ...tileRect(15, 11, 4, 2, { terrain: 'open', floorMaterial: 'stone', label: 'East crucible causeway' }),
      ...tileRect(11, 5, 2, 4, { terrain: 'open', floorMaterial: 'stone', label: 'North crucible causeway' }),
      ...tileRect(11, 15, 2, 4, { terrain: 'open', floorMaterial: 'stone', label: 'South crucible causeway' }),
    ],
    pcSpawns: [
      { x: 10, y: 20 },
      { x: 11, y: 20 },
      { x: 12, y: 20 },
      { x: 13, y: 20 },
    ],
    creatures: [
      {
        id: 'ashes-s19-warsworn',
        compendiumId: 'pathfinder-monster-core:llSpQyOTaylpqgnW',
        name: 'Mass-Grave Siege Amalgam',
        spawnX: 11,
        spawnY: 7,
        tokenColor: '#7f1d1d',
      },
      {
        id: 'ashes-s19-astradaemon',
        compendiumId: 'pathfinder-monster-core:hSSe2FxlXKvjKsEw',
        name: 'Soul-Reaping Beacon Warder',
        spawnX: 16,
        spawnY: 11,
        tokenColor: '#581c87',
      },
      {
        id: 'ashes-s19-sordesdaemon',
        compendiumId: 'pathfinder-monster-core-2:4yd4WNkSclwnNvJL',
        name: 'Distillery Ash-Leech',
        spawnX: 7,
        spawnY: 11,
        tokenColor: '#4d7c0f',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s19-potency-3',
        name: 'Weapon Potency (+3)',
        gpValue: 8935,
        equipmentSourceId: 'equipment:rvItjGQaYT7Luwtm',
        description: 'Legendary +3 weapon potency runestone forged for Ozem’s high marshals.',
      },
      {
        id: 'loot-s19-truesight',
        name: 'Truesight Potion',
        gpValue: 1500,
        equipmentSourceId: 'equipment:CoMwPsQ8mPj5Evti',
        description: 'Clear-sight elixir essential for Adorak’s illusion-drenched outer seals.',
      },
    ],
  },

  // ACT VI (Levels 17-19)
  adorakOuterSeal: {
    id: 'ashes-enc-s20-adorak-outer-seal',
    title: 'The Outer Ash-Ring of Adorak',
    subtitle: 'Session 20 · Adorak Seal-Stones · Consecration Site 5 · Severe Threat (Level 17)',
    description:
      'Around the weathered seal-stones ringing Adorak’s ash plains, a Dread-Fog Phasmadaemon, a Pale Scythe-Herald Lesser Death, and twin Wailing Saints of Fallen Vigil guard the final consecration ring before Gallowspire.',
    intendedPartyLevel: 17,
    expectedSeverity: 'Severe',
    gridWidth: ASHES_MAPS.milestoneCrossroads.gridWidth,
    gridHeight: ASHES_MAPS.milestoneCrossroads.gridHeight,
    backgroundMapUrl: ASHES_MAPS.milestoneCrossroads.url,
    ambientLight: 'dim',
    terrainTiles: [
      ...tileRect(12, 3, 2, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Ancient Adorak seal-stone' }),
      ...tileRect(4, 4, 4, 2, { terrain: 'cover', floorMaterial: 'stone', label: 'Shattered seal-stone obelisk' }),
      ...tileRect(5, 9, 4, 3, { terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Drifting ash-ring craters' }),
    ],
    pcSpawns: [
      { x: 8, y: 11 },
      { x: 9, y: 11 },
      { x: 10, y: 11 },
      { x: 11, y: 11 },
    ],
    creatures: [
      {
        id: 'ashes-s20-phasmadaemon',
        compendiumId: 'pathfinder-monster-core-2:kqbvkWsmrnlziWNp',
        name: 'Dread-Fog Weaver',
        spawnX: 10,
        spawnY: 4,
        tokenColor: '#581c87',
      },
      {
        id: 'ashes-s20-lesser-death',
        compendiumId: 'pathfinder-monster-core:WoICHri7raCYv1wU',
        name: 'Pale Scythe-Herald',
        spawnX: 14,
        spawnY: 6,
        tokenColor: '#0f172a',
      },
      {
        id: 'ashes-s20-wailing-saint-1',
        compendiumId: 'pathfinder-monster-core-2:cWlkWTHhSUtF50ED',
        name: 'Wailing Saint of Fallen Vigil',
        spawnX: 6,
        spawnY: 6,
        tokenColor: '#312e81',
      },
      {
        id: 'ashes-s20-wailing-saint-2',
        compendiumId: 'pathfinder-monster-core-2:cWlkWTHhSUtF50ED',
        name: 'Wailing Saint of Fallen Vigil',
        spawnX: 12,
        spawnY: 8,
        tokenColor: '#312e81',
      },
    ],
    objectives: [
      {
        id: 'obj-s20-seal-stones',
        title: 'Awaken the Adorak Seal-Stone Ring',
        description:
          'Channel your Grand Crusader Relics through the ancient monoliths to claim Consecration Site 5 (Religion, Arcana, or Occultism DC 36).',
        kind: 'interact_check',
        x: 12,
        y: 5,
        rangeFt: 10,
        skills: ['religion', 'arcana', 'occultism'],
        dc: 36,
        actions: 1,
        requiredSuccesses: 2,
        tacticalReward: 'pc_blessed',
        setsFlagOnComplete: 'ashes_consecration_site_5',
        completionText:
          'All five Consecration Sites resonate across the Gravelands! Grand Relic Gifts flare awake as the outer ash-ring parts!',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s20-ghost-charge-major',
        name: 'Ghost Charge (Major)',
        gpValue: 2500,
        equipmentSourceId: 'equipment:i7bJcib5TUJKOd4Z',
        description: 'Major Pharasmin vitality siege charge.',
      },
    ],
  },

  skulltakerGallery: {
    id: 'ashes-enc-s21-skulltaker-gallery',
    title: 'Trophy Hall of the Skulltaker',
    subtitle: 'Session 21 · Outer Gallowspire (Side) · Moderate Threat (Level 18)',
    description:
      'Rows of stolen Lastwall hero-helmets line the obsidian gallery guarded by a Skulltaker collector and a towering Urveth shadow-warden. Reclaiming these reliquaries strips the Pale Regent’s final Crucible Warden.',
    intendedPartyLevel: 18,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.abbeyChancel.gridWidth,
    gridHeight: ASHES_MAPS.abbeyChancel.gridHeight,
    backgroundMapUrl: ASHES_MAPS.abbeyChancel.url,
    ambientLight: 'dim',
    terrainTiles: [
      ...tileRect(3, 3, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Obsidian trophy pillar' }),
      ...tileRect(13, 3, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Obsidian trophy pillar' }),
      ...tileRect(7, 2, 4, 2, { terrain: 'cover', floorMaterial: 'stone', label: 'Stolen Lastwall reliquary case' }),
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'ashes-s21-skulltaker',
        compendiumId: 'pathfinder-monster-core:zkl6planCbeCuAdS',
        name: 'Trophy-Collector of the Spire',
        spawnX: 8,
        spawnY: 5,
        tokenColor: '#991b1b',
      },
      {
        id: 'ashes-s21-urveth',
        compendiumId: 'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c',
        name: 'Gallery Shadow-Warden',
        spawnX: 11,
        spawnY: 8,
        tokenColor: '#1e1b4b',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s21-armor-potency-3',
        name: 'Armor Potency (+3)',
        gpValue: 20560,
        equipmentSourceId: 'equipment:6ELjUFY0sEJ7nZlZ',
        description: 'Legendary +3 armor potency runestone reclaimed from Vigil’s stolen standards.',
      },
      {
        id: 'loot-s21-healing-major',
        name: 'Healing Potion (Major)',
        gpValue: 5000,
        equipmentSourceId: 'equipment:p3ppzFSsZXFRe3H8',
        description: 'Major sanctified healing draught.',
      },
    ],
  },

  eclipseEngineRamparts: {
    id: 'ashes-enc-s22-eclipse-engine-ramparts',
    title: 'The Eclipse-Engine Ramparts',
    subtitle: 'Session 22 · Act VI Climax · Gallowspire Threshold · Severe Threat (Level 19)',
    description:
      'Green lightning arcs across Gallowspire’s terraced bridgehead as an Obcisidaemon executioner, a star-carved Tzitzimitl conduit, and an Urveth sentinel make their last stand outside the Sub-Sanctum doors.',
    intendedPartyLevel: 19,
    expectedSeverity: 'Severe',
    gridWidth: ASHES_MAPS.brokenBridgeVigil.gridWidth,
    gridHeight: ASHES_MAPS.brokenBridgeVigil.gridHeight,
    backgroundMapUrl: ASHES_MAPS.brokenBridgeVigil.url,
    ambientLight: 'dim',
    terrainTiles: [
      ...tileRect(0, 0, 26, 4, { terrain: 'pit', elevationFt: -60, label: 'Gallowspire outer abyss' }),
      ...tileRect(0, 10, 26, 4, { terrain: 'pit', elevationFt: -60, label: 'Gallowspire outer abyss' }),
      ...tileRect(14, 5, 3, 3, { terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Radiant Fire crater' }),
    ],
    pcSpawns: [
      { x: 3, y: 5 },
      { x: 3, y: 6 },
      { x: 3, y: 7 },
      { x: 3, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s22-obcisidaemon',
        compendiumId: 'pathfinder-monster-core-2:5AafVmcECTFaicll',
        name: 'Scythe of the Whispering Way',
        spawnX: 13,
        spawnY: 6,
        tokenColor: '#7f1d1d',
      },
      {
        id: 'ashes-s22-tzitzimitl',
        compendiumId: 'pathfinder-monster-core-2:Ws6554On4eh2Blq7',
        name: 'Eclipse-Engine Conduit',
        spawnX: 19,
        spawnY: 6,
        tokenColor: '#4f46e5',
      },
      {
        id: 'ashes-s22-urveth',
        compendiumId: 'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c',
        name: 'Rampart Umbral Sentinel',
        spawnX: 16,
        spawnY: 8,
        tokenColor: '#1e1b4b',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s22-striking-major',
        name: 'Striking (Major)',
        gpValue: 31065,
        equipmentSourceId: 'equipment:woxl2FrrgAcJDu0t',
        description: 'Mythic Major Striking runestone recovered from Gallowspire’s broken outer seal.',
      },
    ],
  },

  // ACT VII (Level 20 Finale)
  ashVaultChoir: {
    id: 'ashes-enc-s23-ash-vault-choir',
    title: 'Choir of the Ash Vault',
    subtitle: 'Session 23 · Gallowspire Sub-Sanctum · Severe Threat (Level 20)',
    description:
      'Beneath Gallowspire’s vaulted obsidian dome, funeral bells toll as Vaelorix the Requiem Dragon and Kharaz-Nul the Cinder-Sovereign Ravener descend across the four stone causeways.',
    intendedPartyLevel: 20,
    expectedSeverity: 'Severe',
    gridWidth: ASHES_MAPS.gallowspireCrucible.gridWidth,
    gridHeight: ASHES_MAPS.gallowspireCrucible.gridHeight,
    backgroundMapUrl: ASHES_MAPS.gallowspireCrucible.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-s23-well', x: 11, y: 11, brightRadiusFt: 35, dimRadiusFt: 70, magical: true, label: 'Outer vault resonance well' },
    ],
    terrainTiles: [
      ...tileRect(10, 10, 4, 4, { terrain: 'pit', elevationFt: -40, label: 'Chained Radiant Fire crystal pit' }),
      ...tileRect(5, 11, 4, 2, { terrain: 'open', floorMaterial: 'stone', label: 'West obsidian causeway' }),
      ...tileRect(15, 11, 4, 2, { terrain: 'open', floorMaterial: 'stone', label: 'East obsidian causeway' }),
      ...tileRect(11, 5, 2, 4, { terrain: 'open', floorMaterial: 'stone', label: 'North obsidian causeway' }),
      ...tileRect(11, 15, 2, 4, { terrain: 'open', floorMaterial: 'stone', label: 'South obsidian causeway' }),
    ],
    pcSpawns: [
      { x: 10, y: 20 },
      { x: 11, y: 20 },
      { x: 12, y: 20 },
      { x: 13, y: 20 },
    ],
    creatures: [
      {
        id: 'ashes-s23-vaelorix',
        compendiumId: 'pathfinder-monster-core-2:jYkywyKGULplBGla',
        name: 'Vaelorix, Choir-Dragon of the Ash Vault',
        spawnX: 7,
        spawnY: 7,
        tokenColor: '#312e81',
      },
      {
        id: 'ashes-s23-kharaz-nul',
        compendiumId: 'pathfinder-monster-core-2:iOYLNPBikuBfVBDu',
        name: 'Kharaz-Nul, Cinder-Sovereign',
        spawnX: 16,
        spawnY: 7,
        tokenColor: '#15803d',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s23-resilient-major',
        name: 'Resilient (Major)',
        gpValue: 49440,
        equipmentSourceId: 'equipment:WKcvvaZ0LxwYreb7',
        description: 'Peerless Major Resilient runestone drawn from the ancient Ozem seal-vault.',
      },
      {
        id: 'loot-s23-elixir-true',
        name: 'Elixir of Life (True)',
        gpValue: 8000,
        equipmentSourceId: 'equipment:qK964kZz1ALcysOa',
        description: 'True Elixir of Life held in reserve for the final descent.',
      },
    ],
  },

  paleRegentCrucible: {
    id: 'ashes-enc-s24-pale-regent-crucible',
    title: 'Snuffing the Second Fire',
    subtitle: 'Session 24 · Campaign Finale · Resonance Crucible · Extreme Threat (Severe if Reliquaries Reclaimed) (Level 20)',
    description:
      'Suspended over the blazing emerald beacon-shard crystal on four obsidian chains, the Pale Regent raises a bone-white scythe as the Second Radiant Fire nears detonation. Unless you reclaimed Vigil’s stolen hero-reliquaries in Session 21, a towering Nasurgeth Crucible Warden rises from the outer moat to shield the engine.',
    intendedPartyLevel: 20,
    expectedSeverity: 'Extreme',
    gridWidth: ASHES_MAPS.gallowspireCrucible.gridWidth,
    gridHeight: ASHES_MAPS.gallowspireCrucible.gridHeight,
    backgroundMapUrl: ASHES_MAPS.gallowspireCrucible.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-s24-core', x: 11, y: 11, brightRadiusFt: 40, dimRadiusFt: 80, magical: true, label: 'Second Radiant Fire crystal core' },
      { id: 'ls-s24-brazier-ne', x: 16, y: 3, brightRadiusFt: 15, dimRadiusFt: 30, magical: true, label: 'Northeast necrotic brazier' },
      { id: 'ls-s24-brazier-se', x: 19, y: 17, brightRadiusFt: 15, dimRadiusFt: 30, magical: true, label: 'Southeast necrotic brazier' },
      { id: 'ls-s24-brazier-sw', x: 3, y: 17, brightRadiusFt: 15, dimRadiusFt: 30, magical: true, label: 'Southwest necrotic brazier' },
    ],
    terrainTiles: [
      ...tileRect(10, 10, 4, 4, { terrain: 'pit', elevationFt: -50, label: 'Second Radiant Fire crystal abyss' }),
      ...tileRect(5, 11, 4, 2, { terrain: 'open', floorMaterial: 'stone', label: 'West resonance bridge' }),
      ...tileRect(15, 11, 4, 2, { terrain: 'open', floorMaterial: 'stone', label: 'East resonance bridge' }),
      ...tileRect(11, 5, 2, 4, { terrain: 'open', floorMaterial: 'stone', label: 'North resonance bridge' }),
      ...tileRect(11, 15, 2, 4, { terrain: 'open', floorMaterial: 'stone', label: 'South resonance bridge' }),
      // Six ring conduit pillars matching painted art
      { x: 8, y: 6, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Obsidian conduit pillar' },
      { x: 15, y: 6, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Obsidian conduit pillar' },
      { x: 6, y: 14, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Obsidian conduit pillar' },
      { x: 17, y: 14, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Obsidian conduit pillar' },
      { x: 9, y: 17, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Obsidian conduit pillar' },
      { x: 14, y: 17, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Obsidian conduit pillar' },
    ],
    pcSpawns: [
      { x: 10, y: 20 },
      { x: 11, y: 20 },
      { x: 12, y: 20 },
      { x: 13, y: 20 },
    ],
    creatures: [
      {
        id: 'ashes-s24-pale-regent',
        compendiumId: 'pathfinder-monster-core:kKFfigxrJ2vbJazp',
        name: 'The Pale Regent, Executor of the Second Fire',
        spawnX: 11,
        spawnY: 6,
        tokenColor: '#0f172a',
      },
      {
        id: 'ashes-s24-crucible-warden',
        compendiumId: 'pathfinder-monster-core-2:sz52sgsgCjOROtST',
        name: 'Crucible Ash-Warden',
        spawnX: 17,
        spawnY: 11,
        conditionalFlag: 'ashes_stolen_reliquaries_returned',
        spawnOnlyIfFlag: false,
        tokenColor: '#065f46',
      },
      {
        id: 'ashes-s24-reliquary-bearer',
        compendiumId: 'pathfinder-monster-core:zkl6planCbeCuAdS',
        name: 'Second Fire Reliquary-Bearer',
        spawnX: 6,
        spawnY: 11,
        tokenColor: '#991b1b',
      },
      {
        id: 'ashes-s24-eclipse-shade',
        compendiumId: 'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c',
        name: 'Crucible Eclipse-Shade',
        spawnX: 11,
        spawnY: 15,
        tokenColor: '#312e81',
      },
    ],
    objectives: [
      {
        id: 'obj-s24-quench-second-fire',
        title: 'Quench the Beacon-Shard Matrix',
        description:
          'Channel your awakened Level 20 Crusader Relics across the inner obsidian ring to invert and snuff the Second Radiant Fire (Religion, Arcana, or Occultism DC 40).',
        kind: 'interact_check',
        x: 11,
        y: 9,
        rangeFt: 15,
        skills: ['religion', 'arcana', 'occultism'],
        dc: 40,
        actions: 1,
        requiredSuccesses: 3,
        tacticalReward: 'strip_enemy_resistance',
        setsFlagOnComplete: 'ashes_second_fire_quenched',
        completionText:
          'Consecrated amber light floods the obsidian vault! The emerald crystal shatters into harmless silver ash—the Second Radiant Fire is quenched forever!',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const ASHES_ACTS5TO7_ENCOUNTERS: readonly AdventurePathEncounterSpec[] =
  Object.values(ASHES_ACTS5TO7_ENCOUNTER_MAP);

export const ASHES_ACTS5TO7_HAZARDS: readonly AdventurePathHazardSpec[] = [
  {
    id: 'ashes-haz-s19-dance-of-death',
    sourceId: 'hazards:ZUCGvc2dTJUlM9dC',
    name: 'Distillery Dirge-Floor (Dance of Death)',
    intendedPartyLevel: 16,
    locationKey: 'isle-of-terror-distillery',
    notes: 'Necrotic cadence haunt pulling intruders toward the soul-refinery core.',
  },
  {
    id: 'ashes-haz-s20-grasp-of-damned',
    sourceId: 'hazards:siylw0zIh1g4VnCW',
    name: 'Adorak Ash-Field Hands (Grasp of the Damned)',
    intendedPartyLevel: 17,
    locationKey: 'adorak-seal-stone-ring',
    notes: 'Spectral hands erupting through the outer ash-ring around Gallowspire.',
  },
  {
    id: 'ashes-haz-s21-banshees-symphony',
    sourceId: 'hazards:mMXHyWdmmAN0GPvG',
    name: 'Trophy Hall Requiem (Banshee’s Symphony)',
    intendedPartyLevel: 18,
    locationKey: 'gallowspire-skulltaker-gallery',
    notes: 'Shattering funerary chorus protecting the stolen Lastwall hero-reliquaries.',
  },
  {
    id: 'ashes-haz-s22-vorpal-executioner',
    sourceId: 'hazards:J4YChuob7MIPT5Mq',
    name: 'Sub-Sanctum Scythe-Gate (Vorpal Executioner)',
    intendedPartyLevel: 19,
    locationKey: 'gallowspire-sub-sanctum-doors',
    notes: 'Razor-edged necrotic pendulum sealing the descent into the Ash Vault.',
  },
];

export const ASHES_ACTS5TO7_LOOT_CATALOG: readonly AdventurePathLootSpec[] = [
  { id: 'ashes-loot-resilient-greater', name: 'Resilient (Greater)', gpValue: 3440, equipmentSourceId: 'equipment:fCdcyCkGlmp0c34A', description: 'Greater Resilient armor runestone.' },
  { id: 'ashes-loot-vitalizing-greater', name: 'Vitalizing (Greater)', gpValue: 4300, equipmentSourceId: 'equipment:oVrVzML63VFvVfKk', description: 'Greater Vitalizing anti-undead weapon rune.' },
  { id: 'ashes-loot-elixir-major', name: 'Elixir of Life (Major)', gpValue: 1300, equipmentSourceId: 'equipment:AmxSqEoFhRLMYd1W', description: 'Major alchemical healing elixir.' },
  { id: 'ashes-loot-astral-greater', name: 'Astral (Greater)', gpValue: 6000, equipmentSourceId: 'equipment:hebf5k3cd7LO6luX', description: 'Greater Astral spirit weapon rune.' },
  { id: 'ashes-loot-potency-3', name: 'Weapon Potency (+3)', gpValue: 8935, equipmentSourceId: 'equipment:rvItjGQaYT7Luwtm', description: 'Apex +3 weapon potency runestone.' },
  { id: 'ashes-loot-truesight', name: 'Truesight Potion', gpValue: 1500, equipmentSourceId: 'equipment:CoMwPsQ8mPj5Evti', description: 'High-tier potion piercing illusions and shadow shrouds.' },
  { id: 'ashes-loot-ghost-charge-major', name: 'Ghost Charge (Major)', gpValue: 2500, equipmentSourceId: 'equipment:i7bJcib5TUJKOd4Z', description: 'Major Pharasmin vitality siege bomb.' },
  { id: 'ashes-loot-armor-potency-3', name: 'Armor Potency (+3)', gpValue: 20560, equipmentSourceId: 'equipment:6ELjUFY0sEJ7nZlZ', description: 'Apex +3 armor potency runestone.' },
  { id: 'ashes-loot-healing-major', name: 'Healing Potion (Major)', gpValue: 5000, equipmentSourceId: 'equipment:p3ppzFSsZXFRe3H8', description: 'Major sanctified healing potion.' },
  { id: 'ashes-loot-striking-major', name: 'Striking (Major)', gpValue: 31065, equipmentSourceId: 'equipment:woxl2FrrgAcJDu0t', description: 'Apex Major Striking weapon runestone.' },
  { id: 'ashes-loot-resilient-major', name: 'Resilient (Major)', gpValue: 49440, equipmentSourceId: 'equipment:WKcvvaZ0LxwYreb7', description: 'Apex Major Resilient armor runestone.' },
  { id: 'ashes-loot-elixir-true', name: 'Elixir of Life (True)', gpValue: 8000, equipmentSourceId: 'equipment:qK964kZz1ALcysOa', description: 'Apex True Elixir of Life for Gallowspire.' },
];
