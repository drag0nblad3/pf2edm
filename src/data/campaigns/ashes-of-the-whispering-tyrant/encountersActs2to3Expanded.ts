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
    terrainTiles: [
      ...tileRect(0, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'West annex brickwork' }),
      ...tileRect(14, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East annex brickwork' }),
      ...tileRect(4, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Iron alley balustrade' }),
      ...tileRect(9, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Stacked courier crates' }),
    ],
    lightSources: [
      { id: 'ls-s5a-lamp', x: 7, y: 9, brightRadiusFt: 15, dimRadiusFt: 35, label: 'Alley Gas-Lamp' },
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
      },
      {
        id: 'ashes-s5a-shadow-2',
        compendiumId: 'pathfinder-monster-core:clzHAfegb9Rn6DOe', // Shadow Spawn L4 (30 XP)
        name: 'Broker’s Alley Shadow-Spawn',
        spawnX: 10,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s5a-soothing-mod',
        name: 'Soothing Tonic (Moderate)',
        gpValue: 28,
        equipmentSourceId: 'equipment:RM7WoJYfd2edlNZ8',
        description: 'Palatine Watch apothecary flask stashed behind the cellar stairwell grating.',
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
    terrainTiles: [
      ...tileRect(0, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'West foundry yard wall' }),
      ...tileRect(14, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East foundry yard wall' }),
      ...tileRect(4, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Iron quenching trough' }),
      ...tileRect(9, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Stacked refractory bricks' }),
      ...tileRect(6, 7, 4, 1, { terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Cooled glassy slag heaps' }),
    ],
    lightSources: [
      { id: 'ls-s6a-furnace', x: 7, y: 2, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Smoldering Slag Pit' },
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
      },
      {
        id: 'ashes-s6a-hound-2',
        compendiumId: 'pathfinder-monster-core:RTviEfjYnsXa0wkT', // Hell Hound L3 (20 XP)
        name: 'Foundry Cinder-Hound',
        spawnX: 8,
        spawnY: 3,
      },
      {
        id: 'ashes-s6a-hound-3',
        compendiumId: 'pathfinder-monster-core:RTviEfjYnsXa0wkT', // Hell Hound L3 (20 XP)
        name: 'Foundry Cinder-Hound',
        spawnX: 11,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s6a-cheetah-mod',
        name: "Cheetah's Elixir (Moderate)",
        gpValue: 25,
        equipmentSourceId: 'equipment:AqLxu3ir4UGzdOaz',
        description: 'Glass-blower’s quickstep tonic salvaged from the yard watch-box.',
      },
    ],
  },

  s6AnnealingHall: {
    id: 'ashes-enc-s6b-annealing-hall',
    title: 'Spectral Guards of the Annealing Floor',
    subtitle: 'Old Silver-Glass Foundry · Annealing Floor (Level 5)',
    description:
      'Between the glowing brick annealing kilns, two spectral phantom knights and a soot-blackened foreman wight bar the aisle to Master Brek’s lens rack.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.silverGlassFoundry.gridWidth,
    gridHeight: ASHES_MAPS.silverGlassFoundry.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.silverGlassFoundry.url,
    terrainTiles: [
      ...tileRect(0, 0, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'North foundry wall' }),
      ...tileRect(0, 13, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'South foundry wall' }),
      ...tileRect(17, 1, 1, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East window wall' }),
      ...tileRect(6, 4, 1, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Foundry brick pillar' }),
      ...tileRect(11, 4, 1, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Foundry brick pillar' }),
      ...tileRect(6, 8, 1, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Foundry brick pillar' }),
      ...tileRect(11, 8, 1, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Foundry brick pillar' }),
      ...tileRect(7, 5, 4, 4, { terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Shattered silver-glass floor' }),
      ...tileRect(13, 5, 2, 3, { terrain: 'cover', floorMaterial: 'wood', label: 'Brass lantern worktable' }),
    ],
    lightSources: [
      { id: 'ls-s6b-kiln-n', x: 9, y: 2, brightRadiusFt: 20, dimRadiusFt: 40, label: 'North Annealing Kiln Vent' },
      { id: 'ls-s6b-kiln-s', x: 9, y: 11, brightRadiusFt: 20, dimRadiusFt: 40, label: 'South Annealing Kiln Vent' },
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
        spawnY: 4,
      },
      {
        id: 'ashes-s6b-knight-2',
        compendiumId: 'pathfinder-monster-core:9VMoTqyVaKc4ZR4H', // Phantom Knight L4 (30 XP)
        name: 'Annealing Vault Phantom',
        spawnX: 10,
        spawnY: 9,
      },
      {
        id: 'ashes-s6b-wight',
        compendiumId: 'pathfinder-monster-core:DBTbqI9QQRtlJwWh', // Wight L3 (20 XP)
        name: 'Kiln-Foreman Wight',
        spawnX: 13,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s6b-ghost-charge-mod',
        name: 'Ghost Charge (Moderate)',
        gpValue: 10,
        equipmentSourceId: 'equipment:Wf94e8YNhZdIvWc9',
        description: 'Silver-casing vitality bomb packed on Master Brek’s workbench.',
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
    terrainTiles: [
      ...tileRect(0, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'West manor wall' }),
      ...tileRect(14, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East manor wall' }),
      ...tileRect(4, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Carved stone coach-yard wall' }),
      ...tileRect(9, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Carved stone coach-yard wall' }),
    ],
    lightSources: [
      { id: 'ls-s7a-coach', x: 7, y: 3, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Manor Porch Sconces' },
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
      },
      {
        id: 'ashes-s7a-vamp-2',
        compendiumId: 'pathfinder-monster-core:dFzTXkrpoOOdbzuW', // Vampire Servitor L4 (20 XP)
        name: 'House Evelina Gate-Thrall',
        spawnX: 8,
        spawnY: 4,
      },
      {
        id: 'ashes-s7a-vamp-3',
        compendiumId: 'pathfinder-monster-core:dFzTXkrpoOOdbzuW', // Vampire Servitor L4 (20 XP)
        name: 'House Evelina Gate-Thrall',
        spawnX: 11,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s7a-antidote-mod',
        name: 'Antidote (Moderate)',
        gpValue: 35,
        equipmentSourceId: 'equipment:AJ1dC7EtTIfBey0M',
        description: 'Gilded Caliphas vial carried by the gatehouse captain.',
      },
    ],
  },

  s7PortraitGallery: {
    id: 'ashes-enc-s7b-portrait-gallery',
    title: 'Blood-Knights of the Velvet Gallery',
    subtitle: 'House Evelina · Ancestral Portrait Hall (Level 6)',
    description:
      'A cursed Graveknight Captain in crimson-lacquered plate steps down from an ancestral marble dais while two gallery shadows peel free from the gilded portrait frames.',
    intendedPartyLevel: 6,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.evelinaSalon.gridWidth,
    gridHeight: ASHES_MAPS.evelinaSalon.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.evelinaSalon.url,
    terrainTiles: [
      ...tileRect(0, 0, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'North portrait wall' }),
      ...tileRect(0, 1, 1, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Western curtained windows' }),
      ...tileRect(17, 1, 1, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East portrait wall' }),
      { x: 6, y: 1, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Marble gallery pillar' },
      { x: 12, y: 1, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Marble gallery pillar' },
      { x: 6, y: 12, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Marble gallery pillar' },
      { x: 12, y: 12, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Marble gallery pillar' },
      ...tileRect(5, 6, 9, 2, { terrain: 'cover', floorMaterial: 'wood', label: 'Long velvet-draped gallery table' }),
    ],
    lightSources: [
      { id: 'ls-s7b-candelabra', x: 9, y: 6, brightRadiusFt: 15, dimRadiusFt: 35, label: 'Velvet Gallery Candelabra' },
    ],
    pcSpawns: [
      { x: 7, y: 11 },
      { x: 8, y: 11 },
      { x: 9, y: 11 },
      { x: 10, y: 11 },
    ],
    creatures: [
      {
        id: 'ashes-s7b-captain',
        compendiumId: 'pathfinder-monster-core-2:AfubOmkdmPRctnLX', // Graveknight Captain L6 (40 XP)
        name: 'Evelina’s Household Graveknight',
        spawnX: 9,
        spawnY: 3,
      },
      {
        id: 'ashes-s7b-shadow-1',
        compendiumId: 'pathfinder-monster-core:VotlWUsFKdOrHWF6', // Shadow L4 (20 XP)
        name: 'Portrait-Frame Shadow',
        spawnX: 4,
        spawnY: 5,
      },
      {
        id: 'ashes-s7b-shadow-2',
        compendiumId: 'pathfinder-monster-core:VotlWUsFKdOrHWF6', // Shadow L4 (20 XP)
        name: 'Portrait-Frame Shadow',
        spawnX: 14,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s7b-mistform-mod',
        name: 'Mistform Elixir (Moderate)',
        gpValue: 56,
        equipmentSourceId: 'equipment:Ax8XcBd0rRd1Z7hN',
        description: 'Velvet-wrapped estate alchemical draught displayed in a silver curio case.',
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
      ...tileRect(0, 0, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'North catacomb wall' }),
      ...tileRect(0, 13, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'South catacomb wall' }),
      ...tileRect(17, 1, 1, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East tunnel bulkhead' }),
      ...tileRect(4, 3, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Limestone tunnel pillar' }),
      ...tileRect(4, 9, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Limestone tunnel pillar' }),
      ...tileRect(8, 3, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Limestone tunnel pillar' }),
      ...tileRect(8, 9, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Limestone tunnel pillar' }),
    ],
    lightSources: [
      { id: 'ls-s8a-lantern', x: 2, y: 6, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Catacomb Bullseye Lantern' },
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
      },
      {
        id: 'ashes-s8a-hand-1',
        compendiumId: 'pathfinder-monster-core:TlDmc2ZKeIAJuD5v', // Giant Crawling Hand L5 (20 XP)
        name: 'Graft-Pit Giant Hand',
        spawnX: 9,
        spawnY: 4,
      },
      {
        id: 'ashes-s8a-hand-2',
        compendiumId: 'pathfinder-monster-core:TlDmc2ZKeIAJuD5v', // Giant Crawling Hand L5 (20 XP)
        name: 'Graft-Pit Giant Hand',
        spawnX: 9,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s8a-healing-mod',
        name: 'Healing Potion (Moderate)',
        gpValue: 50,
        equipmentSourceId: 'equipment:G7haQ5gDt30ftJLC',
        description: 'Pharasmin courier healing phial dropped near the upper shaft winch.',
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
      ...tileRect(0, 0, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'North bone-chute wall' }),
      ...tileRect(0, 13, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'South bone-chute wall' }),
      ...tileRect(17, 1, 1, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East chute grate' }),
      ...tileRect(4, 3, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Bone-chute masonry pillar' }),
      ...tileRect(4, 9, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Bone-chute masonry pillar' }),
      ...tileRect(11, 3, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Bone-chute masonry pillar' }),
      ...tileRect(11, 9, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Bone-chute masonry pillar' }),
    ],
    lightSources: [
      { id: 'ls-s8b-brazier', x: 13, y: 6, brightRadiusFt: 15, dimRadiusFt: 35, label: 'Green Tallow Brazier' },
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
      },
      {
        id: 'ashes-s8b-wraith-2',
        compendiumId: 'pathfinder-monster-core:Gu0cJHGwPd547OtC', // Wraith L6 (30 XP)
        name: 'Bone-Chute Wraith',
        spawnX: 10,
        spawnY: 8,
      },
      {
        id: 'ashes-s8b-poltergeist',
        compendiumId: 'pathfinder-monster-core:zpd6b6UPP72ZELCj', // Poltergeist L5 (20 XP)
        name: 'Chain-Rattling Poltergeist',
        spawnX: 13,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s8b-boots-bounding',
        name: 'Boots of Bounding',
        gpValue: 340,
        equipmentSourceId: 'equipment:ecqz1iUGtyQEkZwy',
        description: 'Reinforced Lastwall scout boots pried from an ossuary salvage crate.',
      },
    ],
  },

  s8GraftingLab: {
    id: 'ashes-enc-s8c-grafting-lab',
    title: 'Flesh-Graft Foundry Guards',
    subtitle: 'Carrion Hill Manufactory · Outer Stitched Forge (Level 7)',
    description:
      'Outside the northern iron cages holding the captive Lastwall smiths, a Whispering Way necromancer unleashes a hulking zombie brute and a blistered sulfur zombie between glowing alchemical vats—alarms ring through the archway beyond!',
    intendedPartyLevel: 7,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.carrionHillOssuary.gridWidth,
    gridHeight: ASHES_MAPS.carrionHillOssuary.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.carrionHillOssuary.url,
    naturalRegion: 'underground',
    terrainTiles: [
      ...tileRect(0, 0, 18, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'North bone wall & smith cages' }),
      ...tileRect(0, 12, 18, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'South bone wall' }),
      ...tileRect(17, 2, 1, 10, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East vault archway' }),
      { x: 4, y: 3, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Iron-chained stone pillar' },
      { x: 9, y: 3, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Iron-chained stone pillar' },
      { x: 13, y: 3, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Iron-chained stone pillar' },
      { x: 4, y: 10, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Iron-chained stone pillar' },
      { x: 9, y: 10, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Iron-chained stone pillar' },
      { x: 13, y: 10, terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Iron-chained stone pillar' },
      ...tileRect(5, 4, 2, 2, { terrain: 'cover', floorMaterial: 'stone', label: 'Emerald alchemical vat' }),
      ...tileRect(5, 8, 2, 2, { terrain: 'cover', floorMaterial: 'stone', label: 'Emerald alchemical vat' }),
      ...tileRect(8, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Iron surgical table' }),
      ...tileRect(8, 8, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Iron surgical table' }),
    ],
    lightSources: [
      { id: 'ls-s8c-forge', x: 6, y: 5, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Alchemical Brimstone Vat' },
      { id: 'ls-s8c-vat-s', x: 6, y: 8, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Alchemical Preservation Vat' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s8c-hulk',
        compendiumId: 'pathfinder-monster-core:EDYKUdYmilw3rgJg', // Zombie Hulk L6 (30 XP)
        name: 'Stitched Forge-Hulk',
        spawnX: 8,
        spawnY: 6,
      },
      {
        id: 'ashes-s8c-sulfur',
        compendiumId: 'pathfinder-monster-core-2:ekC1VHJtexh3AgVv', // Sulfur Zombie L6 (30 XP)
        name: 'Brimstone-Vented Zombie',
        spawnX: 11,
        spawnY: 7,
      },
      {
        id: 'ashes-s8c-necro',
        compendiumId: 'pathfinder-npc-core:BcSzGmSxCn0uWkxU', // Necromancer L5 (20 XP)
        name: 'Cabal Grafting Overseer',
        spawnX: 13,
        spawnY: 5,
      },
    ],
    objectives: [
      {
        id: 'obj-s8c-unbar-smith-cages',
        title: 'Unbar the Captive Smiths’ Cage Latch',
        description:
          'Wrench open the iron cage bar along the north alcove so the kidnapped Lastwall smiths can shelter behind your line (Thievery, Athletics, or Crafting DC 21).',
        kind: 'interact_check',
        x: 8,
        y: 2,
        rangeFt: 10,
        skills: ['thievery', 'athletics', 'crafting'],
        dc: 21,
        actions: 1,
        requiredSuccesses: 1,
        tacticalReward: 'pc_blessed',
        setsFlagOnComplete: 'ashes_s8_smiths_unbarred',
        completionText:
          'The iron lock snaps open and Master-Smith Brenna tosses you a consecrated whetstone-blessing before guiding her apprentices clear!',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s8c-elixir-lesser',
        name: 'Elixir of Life (Lesser)',
        gpValue: 30,
        equipmentSourceId: 'equipment:TZUskLT7yvP7N2co',
        description: 'Emergency forge-surgeon restorative tucked beneath the iron surgical table.',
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
    gridWidth: ASHES_MAPS.ashMarkRoadAbbey.gridWidth,
    gridHeight: ASHES_MAPS.ashMarkRoadAbbey.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.ashMarkRoadAbbey.url,
    naturalRegion: 'plains',
    terrainTiles: [
      ...tileRect(2, 4, 4, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Scorched border cairn row' }),
      ...tileRect(3, 8, 4, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Roadside stone cairns' }),
      ...tileRect(11, 11, 4, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Roadside stone cairns' }),
      ...tileRect(2, 10, 5, 4, { terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Smoldering southern craters' }),
      ...tileRect(8, 12, 7, 3, { terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Ash-choked crater field' }),
    ],
    lightSources: [
      { id: 'ls-s9a-cairn', x: 12, y: 7, brightRadiusFt: 15, dimRadiusFt: 35, label: 'Smoldering Border Cairn' },
    ],
    pcSpawns: [
      { x: 2, y: 6 },
      { x: 3, y: 6 },
      { x: 3, y: 7 },
      { x: 4, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s9a-nm-1',
        compendiumId: 'pathfinder-monster-core:qRUqoezeEnQ2KdyT', // Nightmare L6 (20 XP)
        name: 'Ash-Mark Nightmare Charger',
        spawnX: 14,
        spawnY: 5,
      },
      {
        id: 'ashes-s9a-nm-2',
        compendiumId: 'pathfinder-monster-core:qRUqoezeEnQ2KdyT', // Nightmare L6 (20 XP)
        name: 'Ash-Mark Nightmare Charger',
        spawnX: 15,
        spawnY: 10,
      },
      {
        id: 'ashes-s9a-revenant',
        compendiumId: 'pathfinder-monster-core:bsrQp0pLgvjJr6mC', // Revenant L6 (20 XP)
        name: 'Vengeful Border Revenant',
        spawnX: 16,
        spawnY: 8,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s9a-flaming-star-greater',
        name: 'Flaming Star (Greater)',
        gpValue: 425,
        equipmentSourceId: 'equipment:FMtUVzTDiTbxXMN9',
        description: 'Scorched Lastwall spellheart recovered from the fallen border revenant’s baldric.',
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
      ...tileRect(0, 0, 4, 3, { terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Collapsed roadside trench' }),
      ...tileRect(16, 0, 4, 3, { terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Collapsed roadside trench' }),
      ...tileRect(7, 5, 3, 2, { terrain: 'cover', floorMaterial: 'wood', label: 'Consecrated supply wagon' }),
      ...tileRect(12, 5, 2, 2, { terrain: 'cover', floorMaterial: 'stone', label: 'Shattered Ozem way-cross' }),
    ],
    lightSources: [
      { id: 'ls-s9b-wagon', x: 8, y: 6, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Consecrated Supply Lantern' },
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
      },
      {
        id: 'ashes-s9b-hulk-2',
        compendiumId: 'pathfinder-monster-core:V4rVnbjJbcOIdC4Z', // Skeletal Hulk L7 (30 XP)
        name: 'Trench-Bound Skeletal Hulk',
        spawnX: 14,
        spawnY: 10,
      },
      {
        id: 'ashes-s9b-ghost',
        compendiumId: 'pathfinder-monster-core-2:KLMu7hWQWnc0Plt0', // Hungry Ghost L6 (20 XP)
        name: 'Starved Road-Ghost',
        spawnX: 16,
        spawnY: 7,
      },
    ],
    objectives: [
      {
        id: 'obj-s9b-ignite-beacon',
        title: 'Ignite the Consecrated Wagon Signal-Beacon',
        description:
          'Strike the silver-salted signal flare atop the supply wagon so the convoy drivers rally their wards against the hungry ghost’s wail (Crafting, Religion, or Survival DC 23).',
        kind: 'interact_check',
        x: 8,
        y: 6,
        rangeFt: 10,
        skills: ['crafting', 'religion', 'survival'],
        dc: 23,
        actions: 1,
        requiredSuccesses: 1,
        tacticalReward: 'pc_blessed',
        setsFlagOnComplete: 'ashes_s9_wagon_beacon_lit',
        completionText:
          'Golden silver-salt sparks erupt above the wagon train, steadying the mules and emboldening your vanguard!',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s9b-healing-mod',
        name: 'Healing Potion (Moderate)',
        gpValue: 50,
        equipmentSourceId: 'equipment:G7haQ5gDt30ftJLC',
        description: 'Vanguard field-medic draught salvaged from an old Ozem way-cross cache.',
      },
      {
        id: 'loot-s9b-salve-antiparalysis',
        name: 'Salve of Antiparalysis',
        gpValue: 40,
        equipmentSourceId: 'equipment:ZEKmCg8K2hUHbmnT',
        description: 'Border apothecary balm issued for deep-Gravelands ghoul and wight patrols.',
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
      ...tileRect(17, 0, 5, 16, { terrain: 'water', shallowWater: true, floorMaterial: 'stone', label: 'Fangwood river edge' }),
      ...tileRect(9, 6, 4, 3, { terrain: 'cover', floorMaterial: 'wood', label: 'Overturned timber ferry hull' }),
    ],
    lightSources: [
      { id: 'ls-s10a-pier', x: 16, y: 7, brightRadiusFt: 15, dimRadiusFt: 35, label: 'Green Ferry Signal Lamp' },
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
      },
      {
        id: 'ashes-s10a-toten-2',
        compendiumId: 'pathfinder-monster-core-2:Bg9QWIRHTPIsKKyy', // Totenmaske L7 (20 XP)
        name: 'False-Ranger Totenmaske',
        spawnX: 14,
        spawnY: 10,
      },
      {
        id: 'ashes-s10a-shadow',
        compendiumId: 'pathfinder-monster-core:5meW7DytYnF7Iq2V', // Greater Shadow L7 (20 XP)
        name: 'Reed-Mist Greater Shadow',
        spawnX: 16,
        spawnY: 7,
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
      ...tileRect(0, 0, 24, 3, { terrain: 'water', floorMaterial: 'stone', label: 'Deep Fangwood current' }),
      ...tileRect(0, 13, 24, 3, { terrain: 'water', floorMaterial: 'stone', label: 'Deep Fangwood current' }),
      ...tileRect(10, 3, 4, 3, { terrain: 'water', floorMaterial: 'stone', label: 'Gap between grappled hulls' }),
      ...tileRect(10, 10, 4, 3, { terrain: 'water', floorMaterial: 'stone', label: 'Gap between grappled hulls' }),
    ],
    lightSources: [
      { id: 'ls-s10b-stern', x: 4, y: 7, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Ferry Stern Lantern' },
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
      },
      {
        id: 'ashes-s10b-thrall-2',
        compendiumId: 'pathfinder-monster-core-2:nzlBAi0k8n5Mzbzk', // Nosferatu Thrall L8 (30 XP)
        name: 'Black-Skiff Nosferatu Thrall',
        spawnX: 15,
        spawnY: 9,
      },
      {
        id: 'ashes-s10b-dullahan',
        compendiumId: 'pathfinder-monster-core:GNwLVbfFx8EPz7xO', // Dullahan L7 (20 XP)
        name: 'River-Mist Dullahan',
        spawnX: 17,
        spawnY: 7,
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
      ...tileRect(4, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Ash-buried parapet' }),
      ...tileRect(9, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Ash-buried parapet' }),
    ],
    lightSources: [
      { id: 'ls-s11a-brazier', x: 7, y: 2, brightRadiusFt: 15, dimRadiusFt: 35, label: 'Vault Door Brazier' },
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
      },
      {
        id: 'ashes-s11a-dull-2',
        compendiumId: 'pathfinder-monster-core:GNwLVbfFx8EPz7xO', // Dullahan L7 (20 XP)
        name: 'Vault-Step Dullahan',
        spawnX: 10,
        spawnY: 4,
      },
      {
        id: 'ashes-s11a-reaper',
        compendiumId: 'pathfinder-monster-core-2:9Gex7SavD3YJDPBs', // Arboreal Reaper L7 (20 XP)
        name: 'Charred Ozem Reaper-Tree',
        spawnX: 8,
        spawnY: 3,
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
      ...tileRect(4, 5, 2, 7, { terrain: 'cover', floorMaterial: 'wood', label: 'West iron map-stacks' }),
      ...tileRect(12, 5, 2, 7, { terrain: 'cover', floorMaterial: 'wood', label: 'East iron map-stacks' }),
    ],
    lightSources: [
      { id: 'ls-s11b-desk', x: 9, y: 4, brightRadiusFt: 15, dimRadiusFt: 35, label: 'Ghostly Table Lamp' },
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
      },
      {
        id: 'ashes-s11b-beast',
        compendiumId: 'pathfinder-monster-core:YAGc6gQ5VrvWyR37', // Phantom Beast L8 (30 XP)
        name: 'Stack-Stalking Phantom Beast',
        spawnX: 6,
        spawnY: 7,
      },
      {
        id: 'ashes-s11b-shadow',
        compendiumId: 'pathfinder-monster-core:5meW7DytYnF7Iq2V', // Greater Shadow L7 (20 XP)
        name: 'Ink-Dark Greater Shadow',
        spawnX: 11,
        spawnY: 7,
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
      ...tileRect(4, 3, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Vault support column' }),
      ...tileRect(4, 9, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Vault support column' }),
      ...tileRect(11, 3, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Vault support column' }),
      ...tileRect(11, 9, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Vault support column' }),
    ],
    lightSources: [
      { id: 'ls-s11c-brazier', x: 13, y: 6, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Crimson Vault Brazier' },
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
      },
      {
        id: 'ashes-s11c-herexen',
        compendiumId: 'pathfinder-monster-core:ZlAzJNsHYz1ZtMVK', // Greater Herexen L8 (30 XP)
        name: 'Cipher-Guard Greater Herexen',
        spawnX: 13,
        spawnY: 8,
      },
      {
        id: 'ashes-s11c-hulk',
        compendiumId: 'pathfinder-monster-core:V4rVnbjJbcOIdC4Z', // Skeletal Hulk L7 (20 XP)
        name: 'Bulkhead Skeletal Hulk',
        spawnX: 9,
        spawnY: 6,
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
      ...tileRect(0, 0, 26, 3, { terrain: 'hazard', label: 'Mist-choked north gorge drop' }),
      ...tileRect(0, 11, 26, 3, { terrain: 'hazard', label: 'Mist-choked south gorge drop' }),
      ...tileRect(7, 4, 2, 6, { terrain: 'cover', floorMaterial: 'stone', label: 'Scorched Lastwall barricade' }),
      ...tileRect(15, 4, 2, 6, { terrain: 'cover', floorMaterial: 'stone', label: 'Scorched Lastwall barricade' }),
    ],
    lightSources: [
      { id: 'ls-s12a-crater', x: 12, y: 6, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Scorched Ember Crater' },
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
      },
      {
        id: 'ashes-s12a-thrall-2',
        compendiumId: 'pathfinder-monster-core-2:nzlBAi0k8n5Mzbzk', // Nosferatu Thrall L8 (20 XP)
        name: 'Bridge-Picket Thrall',
        spawnX: 11,
        spawnY: 8,
      },
      {
        id: 'ashes-s12a-assassin',
        compendiumId: 'pathfinder-npc-core:jOASgCgSyk3enLfP', // Assassin L8 (20 XP)
        name: 'Whispering Way Bridge-Sniper',
        spawnX: 16,
        spawnY: 6,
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
      ...tileRect(0, 0, 26, 3, { terrain: 'hazard', label: 'Mist-choked north gorge drop' }),
      ...tileRect(0, 11, 26, 3, { terrain: 'hazard', label: 'Mist-choked south gorge drop' }),
      ...tileRect(7, 4, 2, 6, { terrain: 'cover', floorMaterial: 'stone', label: 'Scorched Lastwall barricade' }),
      ...tileRect(15, 4, 2, 6, { terrain: 'cover', floorMaterial: 'stone', label: 'Scorched Lastwall barricade' }),
    ],
    lightSources: [
      { id: 'ls-s12b-crater', x: 13, y: 6, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Blazing Ash Crater' },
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
      },
      {
        id: 'ashes-s12b-hound-2',
        compendiumId: 'pathfinder-monster-core:15TyWlbDQWNjMKeL', // Greater Hell Hound L9 (30 XP)
        name: 'Cinder-Sworn Hell Hound',
        spawnX: 13,
        spawnY: 8,
      },
      {
        id: 'ashes-s12b-prophet',
        compendiumId: 'pathfinder-monster-core:SMLMW81mKN5VlcVV', // Bone Prophet L8 (20 XP)
        name: 'Span-Keeper Bone Prophet',
        spawnX: 18,
        spawnY: 6,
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
      ...tileRect(0, 0, 26, 3, { terrain: 'hazard', label: 'Mist-choked north gorge drop' }),
      ...tileRect(0, 11, 26, 3, { terrain: 'hazard', label: 'Mist-choked south gorge drop' }),
      ...tileRect(7, 4, 2, 6, { terrain: 'cover', floorMaterial: 'stone', label: 'Scorched Lastwall barricade' }),
      ...tileRect(15, 4, 2, 6, { terrain: 'cover', floorMaterial: 'stone', label: 'Scorched Lastwall barricade' }),
    ],
    lightSources: [
      { id: 'ls-s12c-violet', x: 18, y: 6, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Malrik’s Violet Beacon' },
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
      },
      {
        id: 'ashes-s12c-mummy',
        compendiumId: 'pathfinder-monster-core:Ro49rEZwBLkkoEKE', // Mummy Pharaoh L9 (30 XP)
        name: 'Cinder-Wrapped Reliquary Lord',
        spawnX: 17,
        spawnY: 5,
      },
      {
        id: 'ashes-s12c-herexen',
        compendiumId: 'pathfinder-monster-core:ZlAzJNsHYz1ZtMVK', // Greater Herexen L8 (20 XP)
        name: 'Oath-Breaker Herexen',
        spawnX: 17,
        spawnY: 8,
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const ASHES_ACTS2TO3_EXPANDED_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  ASHES_ACTS2TO3_EXPANDED_ENCOUNTER_MAP,
);
