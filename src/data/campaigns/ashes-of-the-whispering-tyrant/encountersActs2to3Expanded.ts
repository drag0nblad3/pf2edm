import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { ASHES_MAPS, tileRect } from './mapsAndEncounters';

/**
 * Additional multi-encounter adventuring-day combat specs for Acts II & III (Sessions 5-12, Levels 5-10).
 * Thematic day-length variation:
 *  - S5 (2 combats): Palatine intrigue + short sharp midnight vault raid
 *  - S6 (3 combats): Haunted silver-glass foundry clear
 *  - S7 (3 combats): Gothic estate infiltration at House Evelina
 *  - S8 (4 combats): Deep Carrion Hill catacomb & manufactory crawl (Act II Climax)
 *  - S9 (3 combats): Deadland border march past the Ash-Mark
 *  - S10 (3 combats): Fogbound Fangwood river crossing
 *  - S11 (4 combats): Buried Ozem scriptorium dungeon crawl
 *  - S12 (4 combats): Fortified Broken Bridge assault against Sir Malrik (Act III Climax)
 */

export const ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP = {
  // === ACT II (Levels 5-7) ===
  s5AlleyWatchers: {
    id: 'ashes-enc-s5a-alley-watchers',
    title: 'Lepidstadt Fog-Alley Sentries',
    subtitle: 'Lepidstadt Palatine Annex · Rear Courtyard Alley (Level 5)',
    description:
      'Before you slip into the midnight auction cellar, two shadow-bound lookouts detach from the gas-lit brickwork to silence anyone carrying Lady Dracov’s warrant.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Low',
    gridWidth: ASHES_MAPS.gateCourtyard.gridWidth,
    gridHeight: ASHES_MAPS.gateCourtyard.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.gateCourtyard.url,
    naturalRegion: 'urban',
    terrainTiles: [
      ...tileRect(4, 5, 6, 5, 'cover'),
      ...tileRect(9, 5, 11, 5, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s5a-lamp', x: 7, y: 9, brightRadius: 3, dimRadius: 7, label: 'Alley Gas-Lamp' },
    ],
    pcSpawns: [
      { x: 6, y: 10 },
      { x: 7, y: 10 },
      { x: 8, y: 10 },
      { x: 9, y: 10 },
    ],
    creatures: [
      {
        id: 'ashes-s5a-shadow-1',
        compendiumId: 'pathfinder-monster-core:clzHAfegb9Rn6DOe', // Shadow Spawn L4 (30 XP)
        name: 'Broker’s Alley Shadow-Spawn',
        spawnX: 5,
        spawnY: 4,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s5a-shadow-2',
        compendiumId: 'pathfinder-monster-core:clzHAfegb9Rn6DOe', // Shadow Spawn L4 (30 XP)
        name: 'Broker’s Alley Shadow-Spawn',
        spawnX: 10,
        spawnY: 4,
        tacticalRole: 'flanker',
      },
    ],
  },

  s6FoundryYard: {
    id: 'ashes-enc-s6a-foundry-yard',
    title: 'Ash-Caked Kiln Hounds',
    subtitle: 'Old Silver-Glass Foundry · Slag Courtyard (Level 5)',
    description:
      'Cinders hiss across the rain-wet slag yard as three brimstone-breathing hell hounds leap from the cold quenching troughs.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Low',
    gridWidth: ASHES_MAPS.gateCourtyard.gridWidth,
    gridHeight: ASHES_MAPS.gateCourtyard.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.gateCourtyard.url,
    naturalRegion: 'urban',
    terrainTiles: [
      ...tileRect(4, 5, 6, 5, 'cover'),
      ...tileRect(9, 5, 11, 5, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s6a-furnace', x: 7, y: 2, brightRadius: 4, dimRadius: 8, label: 'Smoldering Slag Pit' },
    ],
    pcSpawns: [
      { x: 6, y: 10 },
      { x: 7, y: 10 },
      { x: 8, y: 10 },
      { x: 9, y: 10 },
    ],
    creatures: [
      {
        id: 'ashes-s6a-hound-1',
        compendiumId: 'pathfinder-monster-core:RTviEfjYnsXa0wkT', // Hell Hound L3 (20 XP)
        name: 'Foundry Cinder-Hound',
        spawnX: 5,
        spawnY: 4,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s6a-hound-2',
        compendiumId: 'pathfinder-monster-core:RTviEfjYnsXa0wkT', // Hell Hound L3 (20 XP)
        name: 'Foundry Cinder-Hound',
        spawnX: 8,
        spawnY: 3,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s6a-hound-3',
        compendiumId: 'pathfinder-monster-core:RTviEfjYnsXa0wkT', // Hell Hound L3 (20 XP)
        name: 'Foundry Cinder-Hound',
        spawnX: 11,
        spawnY: 4,
        tacticalRole: 'flanker',
      },
    ],
  },

  s6AnnealingHall: {
    id: 'ashes-enc-s6b-annealing-hall',
    title: 'Spectral Guards of the Annealing Floor',
    subtitle: 'Old Silver-Glass Foundry · Lower Annealing Vault (Level 5)',
    description:
      'Between the brick cooling arches, two spectral phantom knights and a soot-blackened foreman wight bar the stair to Master Brek’s lens rack.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.sallowfieldCrypt.gridWidth,
    gridHeight: ASHES_MAPS.sallowfieldCrypt.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.sallowfieldCrypt.url,
    naturalRegion: 'underground',
    terrainTiles: [
      ...tileRect(4, 3, 4, 4, 'cover'),
      ...tileRect(4, 9, 4, 10, 'cover'),
      ...tileRect(8, 3, 8, 4, 'cover'),
      ...tileRect(8, 9, 8, 10, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s6b-kiln', x: 14, y: 6, brightRadius: 4, dimRadius: 8, label: 'Annealing Kiln Vent' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s6b-knight-1',
        compendiumId: 'pathfinder-monster-core:9VMoTqyVaKc4ZR4H', // Phantom Knight L4 (30 XP)
        name: 'Annealing Vault Phantom',
        spawnX: 10,
        spawnY: 5,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s6b-knight-2',
        compendiumId: 'pathfinder-monster-core:9VMoTqyVaKc4ZR4H', // Phantom Knight L4 (30 XP)
        name: 'Annealing Vault Phantom',
        spawnX: 10,
        spawnY: 8,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s6b-wight',
        compendiumId: 'pathfinder-monster-core:DBTbqI9QQRtlJwWh', // Wight L3 (20 XP)
        name: 'Kiln-Foreman Wight',
        spawnX: 13,
        spawnY: 6,
        tacticalRole: 'brute',
      },
    ],
  },

  s7EstateGatehouse: {
    id: 'ashes-enc-s7a-estate-gatehouse',
    title: 'Crimson Coach-Yard Thralls',
    subtitle: 'House Evelina · Caliphas Iron Gatehouse (Level 6)',
    description:
      'Three livery-clad vampire servitors drop from the manor’s iron balustrade to seal the coach-yard before dawn breaks.',
    intendedPartyLevel: 6,
    expectedSeverity: 'Low',
    gridWidth: ASHES_MAPS.gateCourtyard.gridWidth,
    gridHeight: ASHES_MAPS.gateCourtyard.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.gateCourtyard.url,
    naturalRegion: 'urban',
    terrainTiles: [
      ...tileRect(4, 5, 6, 5, 'cover'),
      ...tileRect(9, 5, 11, 5, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s7a-coach', x: 7, y: 3, brightRadius: 4, dimRadius: 8, label: 'Manor Porch Sconces' },
    ],
    pcSpawns: [
      { x: 6, y: 10 },
      { x: 7, y: 10 },
      { x: 8, y: 10 },
      { x: 9, y: 10 },
    ],
    creatures: [
      {
        id: 'ashes-s7a-vamp-1',
        compendiumId: 'pathfinder-monster-core:dFzTXkrpoOOdbzuW', // Vampire Servitor L4 (20 XP)
        name: 'House Evelina Gate-Thrall',
        spawnX: 5,
        spawnY: 4,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s7a-vamp-2',
        compendiumId: 'pathfinder-monster-core:dFzTXkrpoOOdbzuW', // Vampire Servitor L4 (20 XP)
        name: 'House Evelina Gate-Thrall',
        spawnX: 8,
        spawnY: 4,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s7a-vamp-3',
        compendiumId: 'pathfinder-monster-core:dFzTXkrpoOOdbzuW', // Vampire Servitor L4 (20 XP)
        name: 'House Evelina Gate-Thrall',
        spawnX: 11,
        spawnY: 4,
        tacticalRole: 'flanker',
      },
    ],
  },

  s7PortraitGallery: {
    id: 'ashes-enc-s7b-portrait-gallery',
    title: 'Blood-Knights of the Velvet Gallery',
    subtitle: 'House Evelina · Ancestral Portrait Hall (Level 6)',
    description:
      'A cursed Graveknight Captain in crimson-lacquered plate steps down from an empty armor plinth while two gallery shadows peel free from the painted frames.',
    intendedPartyLevel: 6,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.sallowfieldCrypt.gridWidth,
    gridHeight: ASHES_MAPS.sallowfieldCrypt.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.sallowfieldCrypt.url,
    naturalRegion: 'urban',
    terrainTiles: [
      ...tileRect(4, 3, 4, 4, 'cover'),
      ...tileRect(4, 9, 4, 10, 'cover'),
      ...tileRect(8, 3, 8, 4, 'cover'),
      ...tileRect(8, 9, 8, 10, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s7b-candelabra', x: 10, y: 6, brightRadius: 3, dimRadius: 7, label: 'Velvet Gallery Candelabra' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s7b-captain',
        compendiumId: 'pathfinder-monster-core-2:AfubOmkdmPRctnLX', // Graveknight Captain L6 (40 XP)
        name: 'Evelina’s Household Graveknight',
        spawnX: 12,
        spawnY: 6,
        tacticalRole: 'boss',
      },
      {
        id: 'ashes-s7b-shadow-1',
        compendiumId: 'pathfinder-monster-core:VotlWUsFKdOrHWF6', // Shadow L4 (20 XP)
        name: 'Portrait-Frame Shadow',
        spawnX: 8,
        spawnY: 4,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s7b-shadow-2',
        compendiumId: 'pathfinder-monster-core:VotlWUsFKdOrHWF6', // Shadow L4 (20 XP)
        name: 'Portrait-Frame Shadow',
        spawnX: 8,
        spawnY: 9,
        tacticalRole: 'flanker',
      },
    ],
  },

  s8SinkingTunnels: {
    id: 'ashes-enc-s8a-sinking-tunnels',
    title: 'Stitched Tunnel Scavengers',
    subtitle: 'Carrion Hill Catacombs · Upper Sinking Shaft (Level 7)',
    description:
      'Down the slimy limestone shafts beneath Carrion Hill, two giant crawling hands and a bloated skaveling ghoul-bat drop from the dripping ceiling arches.',
    intendedPartyLevel: 7,
    expectedSeverity: 'Low',
    gridWidth: ASHES_MAPS.sallowfieldCrypt.gridWidth,
    gridHeight: ASHES_MAPS.sallowfieldCrypt.gridHeight,
    ambientLight: 'dark',
    backgroundMapUrl: ASHES_MAPS.sallowfieldCrypt.url,
    naturalRegion: 'underground',
    terrainTiles: [
      ...tileRect(4, 3, 4, 4, 'cover'),
      ...tileRect(4, 9, 4, 10, 'cover'),
      ...tileRect(8, 3, 8, 4, 'cover'),
      ...tileRect(8, 9, 8, 10, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s8a-lantern', x: 2, y: 6, brightRadius: 4, dimRadius: 8, label: 'Catacomb Bullseye Lantern' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s8a-skaveling',
        compendiumId: 'pathfinder-monster-core-2:C0ZmzdUNtEdXdGcL', // Skaveling L5 (20 XP)
        name: 'Carrion Shaft Skaveling',
        spawnX: 12,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s8a-hand-1',
        compendiumId: 'pathfinder-monster-core:TlDmc2ZKeIAJuD5v', // Giant Crawling Hand L5 (20 XP)
        name: 'Graft-Pit Giant Hand',
        spawnX: 9,
        spawnY: 4,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s8a-hand-2',
        compendiumId: 'pathfinder-monster-core:TlDmc2ZKeIAJuD5v', // Giant Crawling Hand L5 (20 XP)
        name: 'Graft-Pit Giant Hand',
        spawnX: 9,
        spawnY: 9,
        tacticalRole: 'brute',
      },
    ],
  },

  s8BoneChute: {
    id: 'ashes-enc-s8b-bone-chute',
    title: 'Charnel Chute Wraith-Watch',
    subtitle: 'Carrion Hill Catacombs · Bone-Chute Crossroads (Level 7)',
    description:
      'Where the old burial chutes meet the Whispering Way tunnel works, two silent wraiths and a chain-rattling poltergeist ambush intruders in the dark.',
    intendedPartyLevel: 7,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.sallowfieldCrypt.gridWidth,
    gridHeight: ASHES_MAPS.sallowfieldCrypt.gridHeight,
    ambientLight: 'dark',
    backgroundMapUrl: ASHES_MAPS.sallowfieldCrypt.url,
    naturalRegion: 'underground',
    terrainTiles: [
      ...tileRect(4, 3, 4, 4, 'cover'),
      ...tileRect(4, 9, 4, 10, 'cover'),
      ...tileRect(11, 3, 11, 4, 'cover'),
      ...tileRect(11, 9, 11, 10, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s8b-brazier', x: 13, y: 6, brightRadius: 3, dimRadius: 7, label: 'Green Tallow Brazier' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s8b-wraith-1',
        compendiumId: 'pathfinder-monster-core:Gu0cJHGwPd547OtC', // Wraith L6 (30 XP)
        name: 'Bone-Chute Wraith',
        spawnX: 10,
        spawnY: 5,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s8b-wraith-2',
        compendiumId: 'pathfinder-monster-core:Gu0cJHGwPd547OtC', // Wraith L6 (30 XP)
        name: 'Bone-Chute Wraith',
        spawnX: 10,
        spawnY: 8,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s8b-poltergeist',
        compendiumId: 'pathfinder-monster-core:zpd6b6UPP72ZELCj', // Poltergeist L5 (20 XP)
        name: 'Chain-Rattling Poltergeist',
        spawnX: 13,
        spawnY: 6,
        tacticalRole: 'controller',
      },
    ],
  },

  s8GraftingLab: {
    id: 'ashes-enc-s8c-grafting-lab',
    title: 'Flesh-Graft Foundry Guards',
    subtitle: 'Carrion Hill Manufactory · Outer Stitched Forge (Level 7)',
    description:
      'Outside the iron cage holding the captive Lastwall smiths, a Whispering Way necromancer unleashes a hulking zombie brute and a blistered sulfur zombie—alarms ring through the archway beyond!',
    intendedPartyLevel: 7,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.abbeyChancel.gridWidth,
    gridHeight: ASHES_MAPS.abbeyChancel.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.abbeyChancel.url,
    naturalRegion: 'underground',
    terrainTiles: [
      ...tileRect(4, 5, 5, 11, 'cover'),
      ...tileRect(12, 5, 13, 11, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s8c-forge', x: 9, y: 4, brightRadius: 4, dimRadius: 8, label: 'Alchemical Brimstone Vat' },
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'ashes-s8c-hulk',
        compendiumId: 'pathfinder-monster-core:EDYKUdYmilw3rgJg', // Zombie Hulk L6 (30 XP)
        name: 'Stitched Forge-Hulk',
        spawnX: 8,
        spawnY: 6,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s8c-sulfur',
        compendiumId: 'pathfinder-monster-core-2:ekC1VHJtexh3AgVv', // Sulfur Zombie L6 (30 XP)
        name: 'Brimstone-Vented Zombie',
        spawnX: 10,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s8c-necro',
        compendiumId: 'pathfinder-npc-core:BcSzGmSxCn0uWkxU', // Necromancer L5 (20 XP)
        name: 'Cabal Grafting Overseer',
        spawnX: 9,
        spawnY: 3,
        tacticalRole: 'controller',
      },
    ],
  },

  // === ACT III (Levels 8-10) ===
  s9CairnOutriders: {
    id: 'ashes-enc-s9a-cairn-outriders',
    title: 'Ash-Cairn Bone-Outriders',
    subtitle: 'Eastern Gravelands · Scorched Border Cairns (Level 8)',
    description:
      'The instant your supply column rolls past the scorched Lastwall border cairns, two flame-hoofed nightmares and a relentless revenant charge through the grey ash-squall.',
    intendedPartyLevel: 8,
    expectedSeverity: 'Low',
    gridWidth: ASHES_MAPS.milestoneCrossroads.gridWidth,
    gridHeight: ASHES_MAPS.milestoneCrossroads.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.milestoneCrossroads.url,
    naturalRegion: 'plains',
    terrainTiles: [
      ...tileRect(7, 5, 9, 7, 'cover'),
      ...tileRect(12, 5, 13, 6, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s9a-cairn', x: 12, y: 6, brightRadius: 3, dimRadius: 7, label: 'Smoldering Border Cairn' },
    ],
    pcSpawns: [
      { x: 2, y: 6 },
      { x: 2, y: 7 },
      { x: 3, y: 5 },
      { x: 3, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s9a-nm-1',
        compendiumId: 'pathfinder-monster-core:qRUqoezeEnQ2KdyT', // Nightmare L6 (20 XP)
        name: 'Ash-Mark Nightmare Charger',
        spawnX: 15,
        spawnY: 4,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s9a-nm-2',
        compendiumId: 'pathfinder-monster-core:qRUqoezeEnQ2KdyT', // Nightmare L6 (20 XP)
        name: 'Ash-Mark Nightmare Charger',
        spawnX: 15,
        spawnY: 10,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s9a-revenant',
        compendiumId: 'pathfinder-monster-core:bsrQp0pLgvjJr6mC', // Revenant L6 (20 XP)
        name: 'Vengeful Border Revenant',
        spawnX: 16,
        spawnY: 7,
        tacticalRole: 'brute',
      },
    ],
  },

  s9WitheredMilestone: {
    id: 'ashes-enc-s9b-withered-milestone',
    title: 'Withered Milestone Ambush',
    subtitle: 'Old Crusader Road · Shattered Way-Cross (Level 8)',
    description:
      'Two towering skeletal hulks rise from collapsed trench-ditches along the road while a wailing hungry ghost sweeps through the convoy wagons.',
    intendedPartyLevel: 8,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.milestoneCrossroads.gridWidth,
    gridHeight: ASHES_MAPS.milestoneCrossroads.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.milestoneCrossroads.url,
    naturalRegion: 'plains',
    terrainTiles: [
      ...tileRect(7, 5, 9, 7, 'cover'),
      ...tileRect(12, 5, 13, 6, 'cover'),
      ...tileRect(0, 0, 4, 3, 'difficult'),
    ],
    lightSources: [
      { id: 'ls-s9b-wagon', x: 8, y: 6, brightRadius: 4, dimRadius: 8, label: 'Consecrated Supply Lantern' },
    ],
    pcSpawns: [
      { x: 3, y: 6 },
      { x: 3, y: 7 },
      { x: 4, y: 5 },
      { x: 4, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s9b-hulk-1',
        compendiumId: 'pathfinder-monster-core:V4rVnbjJbcOIdC4Z', // Skeletal Hulk L7 (30 XP)
        name: 'Trench-Bound Skeletal Hulk',
        spawnX: 14,
        spawnY: 4,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s9b-hulk-2',
        compendiumId: 'pathfinder-monster-core:V4rVnbjJbcOIdC4Z', // Skeletal Hulk L7 (30 XP)
        name: 'Trench-Bound Skeletal Hulk',
        spawnX: 14,
        spawnY: 10,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s9b-ghost',
        compendiumId: 'pathfinder-monster-core-2:KLMu7hWQWnc0Plt0', // Hungry Ghost L6 (20 XP)
        name: 'Starved Road-Ghost',
        spawnX: 16,
        spawnY: 7,
        tacticalRole: 'controller',
      },
    ],
  },

  s10DocksideCallers: {
    id: 'ashes-enc-s10a-dockside-callers',
    title: 'Fog-Bank Plague-Callers',
    subtitle: 'Fangwood River Ford · Western Reed Bank (Level 9)',
    description:
      'Before launching across the fog-choked ford, two skin-stealing totenmaskes disguised as Nirmathi scouts and a greater shadow spring from the riverbank reeds.',
    intendedPartyLevel: 9,
    expectedSeverity: 'Low',
    gridWidth: ASHES_MAPS.shudderwoodClearing.gridWidth,
    gridHeight: ASHES_MAPS.shudderwoodClearing.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.shudderwoodClearing.url,
    naturalRegion: 'forest',
    terrainTiles: [
      ...tileRect(18, 0, 20, 15, 'water'),
      ...tileRect(9, 6, 12, 8, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s10a-pier', x: 16, y: 7, brightRadius: 3, dimRadius: 7, label: 'Green Ferry Signal Lamp' },
    ],
    pcSpawns: [
      { x: 2, y: 7 },
      { x: 2, y: 8 },
      { x: 3, y: 6 },
      { x: 3, y: 9 },
    ],
    creatures: [
      {
        id: 'ashes-s10a-toten-1',
        compendiumId: 'pathfinder-monster-core-2:Bg9QWIRHTPIsKKyy', // Totenmaske L7 (20 XP)
        name: 'False-Ranger Totenmaske',
        spawnX: 14,
        spawnY: 5,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s10a-toten-2',
        compendiumId: 'pathfinder-monster-core-2:Bg9QWIRHTPIsKKyy', // Totenmaske L7 (20 XP)
        name: 'False-Ranger Totenmaske',
        spawnX: 14,
        spawnY: 10,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s10a-shadow',
        compendiumId: 'pathfinder-monster-core:5meW7DytYnF7Iq2V', // Greater Shadow L7 (20 XP)
        name: 'Reed-Mist Greater Shadow',
        spawnX: 16,
        spawnY: 7,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  s10RiverBoarding: {
    id: 'ashes-enc-s10b-river-boarding',
    title: 'Mid-Current Barge Boarders',
    subtitle: 'Fangwood River · Grappled Ferry Barge (Level 9)',
    description:
      'Mid-crossing, an iron-shod black skiff rams your supply barge—spilling two gaunt nosferatu thralls and a headless dullahan across the wet planks!',
    intendedPartyLevel: 9,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.encarthanFlotilla.gridWidth,
    gridHeight: ASHES_MAPS.encarthanFlotilla.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.encarthanFlotilla.url,
    naturalRegion: 'aquatic',
    terrainTiles: [
      ...tileRect(0, 0, 23, 2, 'water'),
      ...tileRect(0, 13, 23, 15, 'water'),
      ...tileRect(10, 3, 13, 5, 'water'),
      ...tileRect(10, 10, 13, 12, 'water'),
    ],
    lightSources: [
      { id: 'ls-s10b-stern', x: 4, y: 7, brightRadius: 4, dimRadius: 8, label: 'Ferry Stern Lantern' },
    ],
    pcSpawns: [
      { x: 5, y: 6 },
      { x: 5, y: 8 },
      { x: 6, y: 7 },
      { x: 7, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s10b-thrall-1',
        compendiumId: 'pathfinder-monster-core-2:nzlBAi0k8n5Mzbzk', // Nosferatu Thrall L8 (30 XP)
        name: 'Black-Skiff Nosferatu Thrall',
        spawnX: 15,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s10b-thrall-2',
        compendiumId: 'pathfinder-monster-core-2:nzlBAi0k8n5Mzbzk', // Nosferatu Thrall L8 (30 XP)
        name: 'Black-Skiff Nosferatu Thrall',
        spawnX: 15,
        spawnY: 9,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s10b-dullahan',
        compendiumId: 'pathfinder-monster-core:GNwLVbfFx8EPz7xO', // Dullahan L7 (20 XP)
        name: 'River-Mist Dullahan',
        spawnX: 17,
        spawnY: 7,
        tacticalRole: 'brute',
      },
    ],
  },

  s11OuterScriptorium: {
    id: 'ashes-enc-s11a-outer-scriptorium',
    title: 'Ash-Buried Cloister Sentries',
    subtitle: 'Buried Ozem Command Vault · Sunken Courtyard (Level 9)',
    description:
      'Outside the bronze vault doors, two headless dullahans and a blighted arboreal reaper guard the ash-choked steps.',
    intendedPartyLevel: 9,
    expectedSeverity: 'Low',
    gridWidth: ASHES_MAPS.gateCourtyard.gridWidth,
    gridHeight: ASHES_MAPS.gateCourtyard.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.gateCourtyard.url,
    naturalRegion: 'plains',
    terrainTiles: [
      ...tileRect(4, 5, 6, 5, 'cover'),
      ...tileRect(9, 5, 11, 5, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s11a-brazier', x: 7, y: 2, brightRadius: 3, dimRadius: 7, label: 'Vault Door Brazier' },
    ],
    pcSpawns: [
      { x: 6, y: 10 },
      { x: 7, y: 10 },
      { x: 8, y: 10 },
      { x: 9, y: 10 },
    ],
    creatures: [
      {
        id: 'ashes-s11a-dull-1',
        compendiumId: 'pathfinder-monster-core:GNwLVbfFx8EPz7xO', // Dullahan L7 (20 XP)
        name: 'Vault-Step Dullahan',
        spawnX: 5,
        spawnY: 4,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s11a-dull-2',
        compendiumId: 'pathfinder-monster-core:GNwLVbfFx8EPz7xO', // Dullahan L7 (20 XP)
        name: 'Vault-Step Dullahan',
        spawnX: 10,
        spawnY: 4,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s11a-reaper',
        compendiumId: 'pathfinder-monster-core-2:9Gex7SavD3YJDPBs', // Arboreal Reaper L7 (20 XP)
        name: 'Charred Ozem Reaper-Tree',
        spawnX: 8,
        spawnY: 3,
        tacticalRole: 'controller',
      },
    ],
  },

  s11WhisperingStacks: {
    id: 'ashes-enc-s11b-whispering-stacks',
    title: 'Shadows of the Map-Stacks',
    subtitle: 'Buried Ozem Vault · Tactical Map Hall (Level 9)',
    description:
      'Between the iron map-racks, a nightmare-born animate dream, a prowling phantom beast, and a greater shadow twist the old battle plans into waking terror.',
    intendedPartyLevel: 9,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.abbeyChancel.gridWidth,
    gridHeight: ASHES_MAPS.abbeyChancel.gridHeight,
    ambientLight: 'dark',
    backgroundMapUrl: ASHES_MAPS.abbeyChancel.url,
    naturalRegion: 'underground',
    terrainTiles: [
      ...tileRect(4, 5, 5, 11, 'cover'),
      ...tileRect(12, 5, 13, 11, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s11b-desk', x: 9, y: 4, brightRadius: 3, dimRadius: 7, label: 'Ghostly Table Lamp' },
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'ashes-s11b-dream',
        compendiumId: 'pathfinder-monster-core-2:r3PNRpEir4BVjnCC', // Animate Dream L8 (30 XP)
        name: 'Vigil-Fall Animate Dream',
        spawnX: 9,
        spawnY: 5,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s11b-beast',
        compendiumId: 'pathfinder-monster-core:YAGc6gQ5VrvWyR37', // Phantom Beast L8 (30 XP)
        name: 'Stack-Stalking Phantom Beast',
        spawnX: 6,
        spawnY: 7,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s11b-shadow',
        compendiumId: 'pathfinder-monster-core:5meW7DytYnF7Iq2V', // Greater Shadow L7 (20 XP)
        name: 'Ink-Dark Greater Shadow',
        spawnX: 11,
        spawnY: 7,
        tacticalRole: 'flanker',
      },
    ],
  },

  s11InkVaultWardens: {
    id: 'ashes-enc-s11c-ink-vault-wardens',
    title: 'Wardens of the Sealed Cylinder',
    subtitle: 'Buried Ozem Vault · Inner Cipher Antechamber (Level 9)',
    description:
      'Guarding the final iron bulkhead to the blueprint chamber stand a Whispering Way bone prophet, a greater herexen, and an armored skeletal hulk.',
    intendedPartyLevel: 9,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.sallowfieldCrypt.gridWidth,
    gridHeight: ASHES_MAPS.sallowfieldCrypt.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.sallowfieldCrypt.url,
    naturalRegion: 'underground',
    terrainTiles: [
      ...tileRect(4, 3, 4, 4, 'cover'),
      ...tileRect(4, 9, 4, 10, 'cover'),
      ...tileRect(11, 3, 11, 4, 'cover'),
      ...tileRect(11, 9, 11, 10, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s11c-brazier', x: 13, y: 6, brightRadius: 4, dimRadius: 8, label: 'Crimson Vault Brazier' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s11c-prophet',
        compendiumId: 'pathfinder-monster-core:SMLMW81mKN5VlcVV', // Bone Prophet L8 (30 XP)
        name: 'Archive Bone Prophet',
        spawnX: 13,
        spawnY: 5,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s11c-herexen',
        compendiumId: 'pathfinder-monster-core:ZlAzJNsHYz1ZtMVK', // Greater Herexen L8 (30 XP)
        name: 'Cipher-Guard Greater Herexen',
        spawnX: 13,
        spawnY: 8,
        tacticalRole: 'artillery',
      },
      {
        id: 'ashes-s11c-hulk',
        compendiumId: 'pathfinder-monster-core:V4rVnbjJbcOIdC4Z', // Skeletal Hulk L7 (20 XP)
        name: 'Bulkhead Skeletal Hulk',
        spawnX: 9,
        spawnY: 6,
        tacticalRole: 'brute',
      },
    ],
  },

  s12SouthAbutment: {
    id: 'ashes-enc-s12a-south-abutment',
    title: 'Abutment Ash-Pickets',
    subtitle: 'Broken Bridge to Vigil · Western Approach Barricade (Level 10)',
    description:
      'Sir Malrik’s forward pickets—two nosferatu thralls and a Whispering Way assassin perched behind scorched Ozem shields—challenge your approach onto the gorge span.',
    intendedPartyLevel: 10,
    expectedSeverity: 'Low',
    gridWidth: ASHES_MAPS.brokenBridgeVigil.gridWidth,
    gridHeight: ASHES_MAPS.brokenBridgeVigil.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.brokenBridgeVigil.url,
    naturalRegion: 'mountain',
    terrainTiles: [
      ...tileRect(0, 0, 25, 2, 'pit'),
      ...tileRect(0, 11, 25, 13, 'pit'),
      ...tileRect(7, 4, 8, 9, 'cover'),
      ...tileRect(15, 4, 16, 9, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s12a-crater', x: 12, y: 6, brightRadius: 4, dimRadius: 8, label: 'Scorched Ember Crater' },
    ],
    pcSpawns: [
      { x: 2, y: 5 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
      { x: 2, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s12a-thrall-1',
        compendiumId: 'pathfinder-monster-core-2:nzlBAi0k8n5Mzbzk', // Nosferatu Thrall L8 (20 XP)
        name: 'Bridge-Picket Thrall',
        spawnX: 11,
        spawnY: 5,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s12a-thrall-2',
        compendiumId: 'pathfinder-monster-core-2:nzlBAi0k8n5Mzbzk', // Nosferatu Thrall L8 (20 XP)
        name: 'Bridge-Picket Thrall',
        spawnX: 11,
        spawnY: 8,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s12a-assassin',
        compendiumId: 'pathfinder-npc-core:jOASgCgSyk3enLfP', // Assassin L8 (20 XP)
        name: 'Whispering Way Bridge-Sniper',
        spawnX: 16,
        spawnY: 6,
        tacticalRole: 'artillery',
      },
    ],
  },

  s12ShatteredSpan: {
    id: 'ashes-enc-s12b-shattered-span',
    title: 'Hounds of the Scorched Span',
    subtitle: 'Broken Bridge to Vigil · Timber Crossing Ribs (Level 10)',
    description:
      'Halfway across the mist-choked chasm, a bone prophet unleashes two greater hell hounds across the narrow stone bridge-ribs.',
    intendedPartyLevel: 10,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.brokenBridgeVigil.gridWidth,
    gridHeight: ASHES_MAPS.brokenBridgeVigil.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.brokenBridgeVigil.url,
    naturalRegion: 'mountain',
    terrainTiles: [
      ...tileRect(0, 0, 25, 2, 'pit'),
      ...tileRect(0, 11, 25, 13, 'pit'),
      ...tileRect(7, 4, 8, 9, 'cover'),
      ...tileRect(15, 4, 16, 9, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s12b-crater', x: 13, y: 6, brightRadius: 4, dimRadius: 8, label: 'Blazing Ash Crater' },
    ],
    pcSpawns: [
      { x: 3, y: 5 },
      { x: 3, y: 6 },
      { x: 3, y: 7 },
      { x: 3, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s12b-hound-1',
        compendiumId: 'pathfinder-monster-core:15TyWlbDQWNjMKeL', // Greater Hell Hound L9 (30 XP)
        name: 'Cinder-Sworn Hell Hound',
        spawnX: 13,
        spawnY: 5,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s12b-hound-2',
        compendiumId: 'pathfinder-monster-core:15TyWlbDQWNjMKeL', // Greater Hell Hound L9 (30 XP)
        name: 'Cinder-Sworn Hell Hound',
        spawnX: 13,
        spawnY: 8,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s12b-prophet',
        compendiumId: 'pathfinder-monster-core:SMLMW81mKN5VlcVV', // Bone Prophet L8 (20 XP)
        name: 'Span-Keeper Bone Prophet',
        spawnX: 18,
        spawnY: 6,
        tacticalRole: 'controller',
      },
    ],
  },

  s12CinderVanguard: {
    id: 'ashes-enc-s12c-cinder-vanguard',
    title: 'Malrik’s Cinder-Oath Vanguard',
    subtitle: 'Broken Bridge to Vigil · Inner Barricade Approach (Level 10)',
    description:
      'Before Sir Malrik steps forward to parley in person, his vanguard—a rotting zombie dragon, a cursed mummy pharaoh relic-bearer, and a greater herexen—tests whether your squad deserves to cross.',
    intendedPartyLevel: 10,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.brokenBridgeVigil.gridWidth,
    gridHeight: ASHES_MAPS.brokenBridgeVigil.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.brokenBridgeVigil.url,
    naturalRegion: 'mountain',
    terrainTiles: [
      ...tileRect(0, 0, 25, 2, 'pit'),
      ...tileRect(0, 11, 25, 13, 'pit'),
      ...tileRect(7, 4, 8, 9, 'cover'),
      ...tileRect(15, 4, 16, 9, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s12c-violet', x: 18, y: 6, brightRadius: 4, dimRadius: 8, label: 'Malrik’s Violet Beacon' },
    ],
    pcSpawns: [
      { x: 3, y: 5 },
      { x: 3, y: 6 },
      { x: 3, y: 7 },
      { x: 3, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s12c-zdragon',
        compendiumId: 'pathfinder-monster-core-2:fCsCDQAH23UOtECx', // Zombie Dragon L9 (30 XP)
        name: 'Gorge-Roost Zombie Dragon',
        spawnX: 14,
        spawnY: 6,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s12c-mummy',
        compendiumId: 'pathfinder-monster-core:Ro49rEZwBLkkoEKE', // Mummy Pharaoh L9 (30 XP)
        name: 'Cinder-Wrapped Reliquary Lord',
        spawnX: 17,
        spawnY: 5,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s12c-herexen',
        compendiumId: 'pathfinder-monster-core:ZlAzJNsHYz1ZtMVK', // Greater Herexen L8 (20 XP)
        name: 'Oath-Breaker Herexen',
        spawnX: 17,
        spawnY: 8,
        tacticalRole: 'artillery',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const ASHES_ACTS2TO3_EXPANDED_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP,
);
