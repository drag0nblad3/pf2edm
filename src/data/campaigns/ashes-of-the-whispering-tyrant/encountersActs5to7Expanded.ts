import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { ASHES_MAPS, tileRect } from './mapsAndEncounters';

/**
 * Additional multi-encounter adventuring-day combat specs for Acts V, VI, and VII
 * (Sessions 17-24, Levels 14-20).
 * Thematic day-length variation:
 *  - S17 (3 combats): Naval boarding run across Lake Encarthan
 *  - S18 (3 combats): Storm-lashed sea-beacon tower climb (Consecration Site 4)
 *  - S19 (4 combats): Isle of Terror soul-distillery beachhead assault
 *  - S20 (3 combats): Adorak outer ash-ring seal push (Consecration Site 5)
 *  - S21 (2 combats): Focused surgical raid on the Skulltaker's Trophy Hall
 *  - S22 (5 combats): Flagship Gallowspire Eclipse-Engine Ramparts Gauntlet!
 *  - S23 (3 combats): Sub-Sanctum descent into the Choir of the Ash Vault
 *  - S24 (4 combats): Final Crucible Ascent to Snuff the Second Fire!
 */

export const ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP = {
  // === ACT V (Levels 14-16) ===
  s17GrapplingLine: {
    id: 'ashes-enc-s17a-grappling-line',
    title: 'Black-Sail Line-Cutters',
    subtitle: 'Lake Encarthan · Allied Flotilla Forecastle (Level 14)',
    description:
      'Iron grappling hooks bite into Lantern’s Resolve as a Whispering Way Lich and two velstrac interlocutors drop through the freezing fog to sever your steering chains.',
    intendedPartyLevel: 14,
    expectedSeverity: 'Low',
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
      { id: 'ls-s17a-prow', x: 5, y: 7, brightRadius: 4, dimRadius: 8, label: 'Silvered Prow Lantern' },
    ],
    pcSpawns: [
      { x: 4, y: 6 },
      { x: 4, y: 8 },
      { x: 5, y: 7 },
      { x: 6, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s17a-lich',
        compendiumId: 'pathfinder-monster-core:smItqlbr0iuDJ8nL', // Lich L12 (20 XP)
        name: 'Black-Sail Navigator Lich',
        spawnX: 17,
        spawnY: 7,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s17a-inter-1',
        compendiumId: 'pathfinder-monster-core-2:2qAd4TmEu5wexX7U', // Interlocutor L12 (20 XP)
        name: 'Chain-Hook Interlocutor',
        spawnX: 14,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s17a-inter-2',
        compendiumId: 'pathfinder-monster-core-2:2qAd4TmEu5wexX7U', // Interlocutor L12 (20 XP)
        name: 'Chain-Hook Interlocutor',
        spawnX: 14,
        spawnY: 9,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  s17GunwaleSkirmish: {
    id: 'ashes-enc-s17b-gunwale-skirmish',
    title: 'Boarding the Drowned Gunwale',
    subtitle: 'Lake Encarthan · Mid-Deck Boarding Planks (Level 14)',
    description:
      'Counter-boarding the enemy war-galley across slick timber planks, you clash with twin thanadaemon oar-reapers and a deck interlocutor.',
    intendedPartyLevel: 14,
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
      { id: 'ls-s17b-mast', x: 15, y: 7, brightRadius: 4, dimRadius: 8, label: 'Green Mast-Lantern' },
    ],
    pcSpawns: [
      { x: 5, y: 6 },
      { x: 5, y: 8 },
      { x: 6, y: 7 },
      { x: 7, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s17b-thana-1',
        compendiumId: 'pathfinder-monster-core-2:YMiDUjk65e52z1mU', // Thanadaemon L13 (30 XP)
        name: 'Drowned-Deck Thanadaemon',
        spawnX: 15,
        spawnY: 6,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s17b-thana-2',
        compendiumId: 'pathfinder-monster-core-2:YMiDUjk65e52z1mU', // Thanadaemon L13 (30 XP)
        name: 'Drowned-Deck Thanadaemon',
        spawnX: 15,
        spawnY: 9,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s17b-inter',
        compendiumId: 'pathfinder-monster-core-2:2qAd4TmEu5wexX7U', // Interlocutor L12 (20 XP)
        name: 'Rigging Velstrac',
        spawnX: 18,
        spawnY: 7,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  s18SeaCaveLanding: {
    id: 'ashes-enc-s18a-sea-cave-landing',
    title: 'Ash-Shingle Cave Warders',
    subtitle: 'Isle of Terror · Lighthouse Sea-Cave Undercroft (Level 15)',
    description:
      'Climbing out of the black surf beneath the headland, you encounter two shadow giants and a creeping vanyver barring the lighthouse service shaft.',
    intendedPartyLevel: 15,
    expectedSeverity: 'Low',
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
      { id: 'ls-s18a-lantern', x: 2, y: 6, brightRadius: 4, dimRadius: 8, label: 'Storm-Hooded Lantern' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s18a-giant-1',
        compendiumId: 'pathfinder-monster-core:JSKZryHwf0Ggq8KR', // Shadow Giant L13 (20 XP)
        name: 'Headland Shadow Giant',
        spawnX: 11,
        spawnY: 5,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s18a-giant-2',
        compendiumId: 'pathfinder-monster-core:JSKZryHwf0Ggq8KR', // Shadow Giant L13 (20 XP)
        name: 'Headland Shadow Giant',
        spawnX: 11,
        spawnY: 8,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s18a-vanyver',
        compendiumId: 'pathfinder-monster-core-2:eLoVtQhKwPBUDSRr', // Vanyver L13 (20 XP)
        name: 'Sea-Cave Vanyver',
        spawnX: 14,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  s18LanternStair: {
    id: 'ashes-enc-s18b-lantern-stair',
    title: 'Spiral of the Extinguished Wick',
    subtitle: 'Isle of Terror · Lighthouse Oil-Gallery (Level 15)',
    description:
      'Halfway up the storm-lashed masonry stair, two graveknight warmasters and an owb prophet guard the cracked bronze oil-cisterns.',
    intendedPartyLevel: 15,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.abbeyChancel.gridWidth,
    gridHeight: ASHES_MAPS.abbeyChancel.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.abbeyChancel.url,
    naturalRegion: 'urban',
    terrainTiles: [
      ...tileRect(4, 5, 5, 11, 'cover'),
      ...tileRect(12, 5, 13, 11, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s18b-wick', x: 9, y: 4, brightRadius: 3, dimRadius: 7, label: 'Cold Necrotic Brazier' },
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'ashes-s18b-gk-1',
        compendiumId: 'pathfinder-monster-core-2:EH61wr2iEKooAzgQ', // Graveknight Warmaster L14 (30 XP)
        name: 'Beacon-Guard Warmaster',
        spawnX: 7,
        spawnY: 6,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s18b-gk-2',
        compendiumId: 'pathfinder-monster-core-2:EH61wr2iEKooAzgQ', // Graveknight Warmaster L14 (30 XP)
        name: 'Beacon-Guard Warmaster',
        spawnX: 10,
        spawnY: 6,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s18b-owb',
        compendiumId: 'pathfinder-monster-core-2:4NXlXj2looUjPJY1', // Owb Prophet L13 (20 XP)
        name: 'Frost-Lantern Owb Prophet',
        spawnX: 9,
        spawnY: 3,
        tacticalRole: 'controller',
      },
    ],
  },

  s19ShorePerimeter: {
    id: 'ashes-enc-s19a-shore-perimeter',
    title: 'Distillery Ash-Trench Pickets',
    subtitle: 'Isle of Terror · Inland Refinery Approach (Level 16)',
    description:
      'Marching inland from the lit sea-beacon, your vanguard smashes into two ravener husks and a graveknight warmaster patrolling the outer bone-trenches.',
    intendedPartyLevel: 16,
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
      { id: 'ls-s19a-trench', x: 12, y: 6, brightRadius: 4, dimRadius: 8, label: 'Green Sluice Vent' },
    ],
    pcSpawns: [
      { x: 2, y: 6 },
      { x: 2, y: 7 },
      { x: 3, y: 5 },
      { x: 3, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s19a-husk-1',
        compendiumId: 'pathfinder-monster-core-2:OK7Gl2rBDDBvICvh', // Ravener Husk L14 (20 XP)
        name: 'Trench-Patrol Ravener Husk',
        spawnX: 14,
        spawnY: 4,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s19a-husk-2',
        compendiumId: 'pathfinder-monster-core-2:OK7Gl2rBDDBvICvh', // Ravener Husk L14 (20 XP)
        name: 'Trench-Patrol Ravener Husk',
        spawnX: 14,
        spawnY: 10,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s19a-gk',
        compendiumId: 'pathfinder-monster-core-2:EH61wr2iEKooAzgQ', // Graveknight Warmaster L14 (20 XP)
        name: 'Refinery Picket Warmaster',
        spawnX: 16,
        spawnY: 7,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  s19TrenchBreach: {
    id: 'ashes-enc-s19b-trench-breach',
    title: 'Sluice-Gate Soul-Feeders',
    subtitle: 'Isle of Terror · Obsidian Causeway Sluice (Level 16)',
    description:
      'Two blight-draped sordesdaemons and a ravener husk hold the causeway bridge feeding green soul-mist into the main distillery.',
    intendedPartyLevel: 16,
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
      { id: 'ls-s19b-sluice', x: 14, y: 6, brightRadius: 4, dimRadius: 8, label: 'Soul-Mist Sluice' },
    ],
    pcSpawns: [
      { x: 2, y: 5 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
      { x: 2, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s19b-sordes-1',
        compendiumId: 'pathfinder-monster-core-2:4yd4WNkSclwnNvJL', // Sordesdaemon L15 (30 XP)
        name: 'Sluice-Gate Sordesdaemon',
        spawnX: 14,
        spawnY: 5,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s19b-sordes-2',
        compendiumId: 'pathfinder-monster-core-2:4yd4WNkSclwnNvJL', // Sordesdaemon L15 (30 XP)
        name: 'Sluice-Gate Sordesdaemon',
        spawnX: 14,
        spawnY: 8,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s19b-husk',
        compendiumId: 'pathfinder-monster-core-2:OK7Gl2rBDDBvICvh', // Ravener Husk L14 (20 XP)
        name: 'Causeway Ravener Husk',
        spawnX: 17,
        spawnY: 6,
        tacticalRole: 'brute',
      },
    ],
  },

  s19CatapultRidge: {
    id: 'ashes-enc-s19c-catapult-ridge',
    title: 'Bone-Catapult Ridge Commanders',
    subtitle: 'Isle of Terror · Distillery Outer Rim (Level 16)',
    description:
      'Right outside the refinery core, a graveknight champion, a nosferatu overlord, and a graveknight warmaster lock shields to buy time for the Warsworn amalgam to awaken.',
    intendedPartyLevel: 16,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.gallowspireCrucible.gridWidth,
    gridHeight: ASHES_MAPS.gallowspireCrucible.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.gallowspireCrucible.url,
    naturalRegion: 'mountain',
    terrainTiles: [
      ...tileRect(10, 10, 13, 13, 'pit'),
      ...tileRect(7, 7, 8, 8, 'cover'),
      ...tileRect(15, 7, 16, 8, 'cover'),
      ...tileRect(7, 15, 8, 16, 'cover'),
      ...tileRect(15, 15, 16, 16, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s19c-core', x: 12, y: 12, brightRadius: 5, dimRadius: 10, label: 'Distillery Resonance Flare' },
    ],
    pcSpawns: [
      { x: 10, y: 20 },
      { x: 11, y: 20 },
      { x: 12, y: 20 },
      { x: 13, y: 20 },
    ],
    creatures: [
      {
        id: 'ashes-s19c-champ',
        compendiumId: 'pathfinder-monster-core-2:qStWCL0wtOuQlqVy', // Graveknight Champion L15 (30 XP)
        name: 'Distillery Rim Graveknight Champion',
        spawnX: 11,
        spawnY: 6,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s19c-nosf',
        compendiumId: 'pathfinder-monster-core-2:pMNBNo8VMAJdlhN3', // Nosferatu Overlord L15 (30 XP)
        name: 'Refinery Overseer Overlord',
        spawnX: 13,
        spawnY: 6,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s19c-warmaster',
        compendiumId: 'pathfinder-monster-core-2:EH61wr2iEKooAzgQ', // Graveknight Warmaster L14 (20 XP)
        name: 'Rim-Guard Warmaster',
        spawnX: 9,
        spawnY: 8,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  // === ACT VI (Levels 17-19) ===
  s20AshGateSentries: {
    id: 'ashes-enc-s20a-ash-gate-sentries',
    title: 'Adorak Ash-Gate Sentries',
    subtitle: 'Adorak Plains · Shattered Frontier Gate (Level 17)',
    description:
      'Entering the ghost-city outskirts of Adorak, two nosferatu overlords and a corpse-riding dybbuk ambush your flank between ruined watchtowers.',
    intendedPartyLevel: 17,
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
      { id: 'ls-s20a-gate', x: 7, y: 2, brightRadius: 4, dimRadius: 8, label: 'Green Ash-Gate Brazier' },
    ],
    pcSpawns: [
      { x: 6, y: 10 },
      { x: 7, y: 10 },
      { x: 8, y: 10 },
      { x: 9, y: 10 },
    ],
    creatures: [
      {
        id: 'ashes-s20a-nosf-1',
        compendiumId: 'pathfinder-monster-core-2:pMNBNo8VMAJdlhN3', // Nosferatu Overlord L15 (20 XP)
        name: 'Adorak Gate Nosferatu Overlord',
        spawnX: 5,
        spawnY: 4,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s20a-nosf-2',
        compendiumId: 'pathfinder-monster-core-2:pMNBNo8VMAJdlhN3', // Nosferatu Overlord L15 (20 XP)
        name: 'Adorak Gate Nosferatu Overlord',
        spawnX: 10,
        spawnY: 4,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s20a-dybbuk',
        compendiumId: 'pathfinder-monster-core:IrssIkWkW6fsbHJL', // Dybbuk L15 (20 XP)
        name: 'Ash-Gate Dybbuk',
        spawnX: 8,
        spawnY: 3,
        tacticalRole: 'controller',
      },
    ],
  },

  s20RuinedNave: {
    id: 'ashes-enc-s20b-ruined-nave',
    title: 'Choir of the Shattered Monoliths',
    subtitle: 'Adorak · Fallen Crusade Shrine (Level 17)',
    description:
      'Before reaching the fifth seal-stone circle, twin grim-hooded lesser deaths and a keening sykever descend through the broken nave roof.',
    intendedPartyLevel: 17,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.abbeyChancel.gridWidth,
    gridHeight: ASHES_MAPS.abbeyChancel.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.abbeyChancel.url,
    naturalRegion: 'urban',
    terrainTiles: [
      ...tileRect(4, 5, 5, 11, 'cover'),
      ...tileRect(12, 5, 13, 11, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s20b-seal', x: 9, y: 4, brightRadius: 4, dimRadius: 8, label: 'Fading Starfire Monolith' },
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'ashes-s20b-death-1',
        compendiumId: 'pathfinder-monster-core:WoICHri7raCYv1wU', // Lesser Death L16 (30 XP)
        name: 'Monolith Scythe-Reaper',
        spawnX: 7,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s20b-death-2',
        compendiumId: 'pathfinder-monster-core:WoICHri7raCYv1wU', // Lesser Death L16 (30 XP)
        name: 'Monolith Scythe-Reaper',
        spawnX: 10,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s20b-sykever',
        compendiumId: 'pathfinder-monster-core-2:cWlkWTHhSUtF50ED', // Sykever L15 (20 XP)
        name: 'Choir-Wailing Sykever',
        spawnX: 9,
        spawnY: 3,
        tacticalRole: 'controller',
      },
    ],
  },

  // Session 21 (Level 18 — Tight 2-combat surgical raid!)
  s21GalleryDoorWardens: {
    id: 'ashes-enc-s21a-gallery-door-wardens',
    title: 'Obsidian Reliquary Door-Wardens',
    subtitle: 'Outer Gallowspire · Trophy Gallery Lock-Room (Level 18)',
    description:
      'Guarding the locked obsidian gallery doors on this tight surgical strike are a dread phasmadaemon, a towering ximtal sahkil, and a soul-devouring astradaemon.',
    intendedPartyLevel: 18,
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
      { id: 'ls-s21a-lock', x: 13, y: 6, brightRadius: 4, dimRadius: 8, label: 'Obsidian Lock-Ward' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s21a-phasma',
        compendiumId: 'pathfinder-monster-core-2:kqbvkWsmrnlziWNp', // Phasmadaemon L17 (30 XP)
        name: 'Gallery-Door Phasmadaemon',
        spawnX: 11,
        spawnY: 5,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s21a-ximtal',
        compendiumId: 'pathfinder-monster-core-2:FlrIq6SquIYb9REJ', // Ximtal L17 (30 XP)
        name: 'Terror-Bound Ximtal',
        spawnX: 11,
        spawnY: 8,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s21a-astra',
        compendiumId: 'pathfinder-monster-core:hSSe2FxlXKvjKsEw', // Astradaemon L16 (20 XP)
        name: 'Lock-Vault Astradaemon',
        spawnX: 14,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  // Session 22 (Level 19 — 5-Combat Gallowspire Ramparts Gauntlet!)
  s22OuterCauseway: {
    id: 'ashes-enc-s22a-outer-causeway',
    title: 'Gallowspire Outer Causeway Breach',
    subtitle: 'Gallowspire Approach · Lower Obsidian Bridge (Level 19)',
    description:
      'As the allied host draws fire along the plains below, your strike team storms the obsidian causeway through two phasmadaemons and a ximtal guardian.',
    intendedPartyLevel: 19,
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
      { id: 'ls-s22a-beacon', x: 14, y: 6, brightRadius: 4, dimRadius: 8, label: 'Obsidian Causeway Brazier' },
    ],
    pcSpawns: [
      { x: 2, y: 5 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
      { x: 2, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s22a-phasma-1',
        compendiumId: 'pathfinder-monster-core-2:kqbvkWsmrnlziWNp', // Phasmadaemon L17 (20 XP)
        name: 'Causeway Phasmadaemon',
        spawnX: 13,
        spawnY: 5,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s22a-phasma-2',
        compendiumId: 'pathfinder-monster-core-2:kqbvkWsmrnlziWNp', // Phasmadaemon L17 (20 XP)
        name: 'Causeway Phasmadaemon',
        spawnX: 13,
        spawnY: 8,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s22a-ximtal',
        compendiumId: 'pathfinder-monster-core-2:FlrIq6SquIYb9REJ', // Ximtal L17 (20 XP)
        name: 'Spire-Bridge Ximtal',
        spawnX: 17,
        spawnY: 6,
        tacticalRole: 'brute',
      },
    ],
  },

  s22CurtainWall: {
    id: 'ashes-enc-s22b-curtain-wall',
    title: 'Curtain-Wall Scythe-Crossfire',
    subtitle: 'Gallowspire · First Terraced Parapet (Level 19)',
    description:
      'On the first blackened terrace, two towering urveth void-wardens and a phasmadaemon rain necrotic fire down the causeway.',
    intendedPartyLevel: 19,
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
      { id: 'ls-s22b-flare', x: 16, y: 6, brightRadius: 4, dimRadius: 8, label: 'Green Curtain-Wall Brazier' },
    ],
    pcSpawns: [
      { x: 2, y: 5 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
      { x: 2, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s22b-urveth-1',
        compendiumId: 'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c', // Urveth L18 (30 XP)
        name: 'Parapet Urveth Sentinel',
        spawnX: 14,
        spawnY: 5,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s22b-urveth-2',
        compendiumId: 'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c', // Urveth L18 (30 XP)
        name: 'Parapet Urveth Sentinel',
        spawnX: 14,
        spawnY: 8,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s22b-phasma',
        compendiumId: 'pathfinder-monster-core-2:kqbvkWsmrnlziWNp', // Phasmadaemon L17 (20 XP)
        name: 'Parapet Dread-Weaver',
        spawnX: 18,
        spawnY: 6,
        tacticalRole: 'controller',
      },
    ],
  },

  s22SoulConduitAlcove: {
    id: 'ashes-enc-s22c-soul-conduit-alcove',
    title: 'Soul-Conduit Alcove Keepers',
    subtitle: 'Gallowspire · Rampart Conduit Gallery (Level 19)',
    description:
      'Inside the rampart’s vaulted conduit alcove, twin skulltakers and a ximtal guard the auxiliary anchor-chains feeding the Eclipse-Engine above.',
    intendedPartyLevel: 19,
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
      { id: 'ls-s22c-chain', x: 14, y: 6, brightRadius: 4, dimRadius: 8, label: 'Pulsing Anchor-Chain' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s22c-skull-1',
        compendiumId: 'pathfinder-monster-core:zkl6planCbeCuAdS', // Skulltaker L18 (30 XP)
        name: 'Conduit-Guard Skulltaker',
        spawnX: 11,
        spawnY: 5,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s22c-skull-2',
        compendiumId: 'pathfinder-monster-core:zkl6planCbeCuAdS', // Skulltaker L18 (30 XP)
        name: 'Conduit-Guard Skulltaker',
        spawnX: 11,
        spawnY: 8,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s22c-ximtal',
        compendiumId: 'pathfinder-monster-core-2:FlrIq6SquIYb9REJ', // Ximtal L17 (20 XP)
        name: 'Alcove-Chain Ximtal',
        spawnX: 14,
        spawnY: 6,
        tacticalRole: 'brute',
      },
    ],
  },

  s22InnerBastionKnights: {
    id: 'ashes-enc-s22d-inner-bastion',
    title: 'Inner Bastion Cinder-Wyrm',
    subtitle: 'Gallowspire · Upper Threshold Court (Level 19)',
    description:
      'Right below the Eclipse-Engine terrace, an ancient cinder dragon and two phasmadaemons roar down from the spire ribs—and the Obcisidaemon’s engines overhead are already firing!',
    intendedPartyLevel: 19,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.gallowspireCrucible.gridWidth,
    gridHeight: ASHES_MAPS.gallowspireCrucible.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.gallowspireCrucible.url,
    naturalRegion: 'mountain',
    terrainTiles: [
      ...tileRect(10, 10, 13, 13, 'pit'),
      ...tileRect(7, 7, 8, 8, 'cover'),
      ...tileRect(15, 7, 16, 8, 'cover'),
      ...tileRect(7, 15, 8, 16, 'cover'),
      ...tileRect(15, 15, 16, 16, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s22d-flame', x: 12, y: 12, brightRadius: 5, dimRadius: 10, label: 'Ash-Choked Abyss Vent' },
    ],
    pcSpawns: [
      { x: 10, y: 20 },
      { x: 11, y: 20 },
      { x: 12, y: 20 },
      { x: 13, y: 20 },
    ],
    creatures: [
      {
        id: 'ashes-s22d-dragon',
        compendiumId: 'pathfinder-monster-core-2:dbcJTXE93zLQQ3Vx', // Cinder Dragon (Ancient) L19 (40 XP)
        name: 'Spire-Roost Ancient Cinder Dragon',
        spawnX: 12,
        spawnY: 6,
        tacticalRole: 'boss',
      },
      {
        id: 'ashes-s22d-phasma-1',
        compendiumId: 'pathfinder-monster-core-2:kqbvkWsmrnlziWNp', // Phasmadaemon L17 (20 XP)
        name: 'Bastion Dread-Weaver',
        spawnX: 8,
        spawnY: 8,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s22d-phasma-2',
        compendiumId: 'pathfinder-monster-core-2:kqbvkWsmrnlziWNp', // Phasmadaemon L17 (20 XP)
        name: 'Bastion Dread-Weaver',
        spawnX: 15,
        spawnY: 8,
        tacticalRole: 'controller',
      },
    ],
  },

  // === ACT VII (Level 20) ===
  s23ThresholdChoir: {
    id: 'ashes-enc-s23a-threshold-choir',
    title: 'Sub-Sanctum Threshold Choir',
    subtitle: 'Gallowspire Sub-Sanctum · Descending Vault Landing (Level 20)',
    description:
      'At the foot of the disarmed scythe-gate stairs, two urveth void-wardens and a skulltaker executioner challenge your descent into the Ash Vault.',
    intendedPartyLevel: 20,
    expectedSeverity: 'Low',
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
      { id: 'ls-s23a-stair', x: 14, y: 6, brightRadius: 4, dimRadius: 8, label: 'Green Sub-Sanctum Glare' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s23a-urveth-1',
        compendiumId: 'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c', // Urveth L18 (20 XP)
        name: 'Sub-Sanctum Urveth',
        spawnX: 11,
        spawnY: 5,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s23a-urveth-2',
        compendiumId: 'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c', // Urveth L18 (20 XP)
        name: 'Sub-Sanctum Urveth',
        spawnX: 11,
        spawnY: 8,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s23a-skull',
        compendiumId: 'pathfinder-monster-core:zkl6planCbeCuAdS', // Skulltaker L18 (20 XP)
        name: 'Vault-Stair Skulltaker',
        spawnX: 14,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  s23ReliquaryPillars: {
    id: 'ashes-enc-s23b-reliquary-pillars',
    title: 'Gauntlet of the Chained Reliquaries',
    subtitle: 'Gallowspire Sub-Sanctum · Outer Bell-Ring (Level 20)',
    description:
      'Before the twin draconic guardians unfurl their wings, two star-blighted tzitzimitls and an urveth sentinel erupt from the obsidian pillar alcoves.',
    intendedPartyLevel: 20,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.gallowspireCrucible.gridWidth,
    gridHeight: ASHES_MAPS.gallowspireCrucible.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.gallowspireCrucible.url,
    naturalRegion: 'underground',
    terrainTiles: [
      ...tileRect(10, 10, 13, 13, 'pit'),
      ...tileRect(7, 7, 8, 8, 'cover'),
      ...tileRect(15, 7, 16, 8, 'cover'),
      ...tileRect(7, 15, 8, 16, 'cover'),
      ...tileRect(15, 15, 16, 16, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s23b-ring', x: 12, y: 12, brightRadius: 5, dimRadius: 10, label: 'Chained Reliquary Ring' },
    ],
    pcSpawns: [
      { x: 10, y: 20 },
      { x: 11, y: 20 },
      { x: 12, y: 20 },
      { x: 13, y: 20 },
    ],
    creatures: [
      {
        id: 'ashes-s23b-tzit-1',
        compendiumId: 'pathfinder-monster-core-2:Ws6554On4eh2Blq7', // Tzitzimitl L19 (30 XP)
        name: 'Eclipse-Pillar Tzitzimitl',
        spawnX: 9,
        spawnY: 6,
        tacticalRole: 'artillery',
      },
      {
        id: 'ashes-s23b-tzit-2',
        compendiumId: 'pathfinder-monster-core-2:Ws6554On4eh2Blq7', // Tzitzimitl L19 (30 XP)
        name: 'Eclipse-Pillar Tzitzimitl',
        spawnX: 14,
        spawnY: 6,
        tacticalRole: 'artillery',
      },
      {
        id: 'ashes-s23b-urveth',
        compendiumId: 'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c', // Urveth L18 (20 XP)
        name: 'Ring-Guard Urveth',
        spawnX: 12,
        spawnY: 8,
        tacticalRole: 'brute',
      },
    ],
  },

  s24LowerSpiral: {
    id: 'ashes-enc-s24a-lower-spiral',
    title: 'Lower Spiral Death-Guard',
    subtitle: 'Gallowspire Sub-Sanctum · Final Approach Spiral (Level 20)',
    description:
      'Three silent skulltaker honor guards step out from the Pale Regent’s obsidian archway to bleed your vanguard before you reach the Crucible bridge.',
    intendedPartyLevel: 20,
    expectedSeverity: 'Low',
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
      { id: 'ls-s24a-arch', x: 14, y: 6, brightRadius: 4, dimRadius: 8, label: 'Emerald Crucible Spill-Light' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s24a-skull-1',
        compendiumId: 'pathfinder-monster-core:zkl6planCbeCuAdS', // Skulltaker L18 (20 XP)
        name: 'Pale Regent Honor-Guard',
        spawnX: 11,
        spawnY: 4,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s24a-skull-2',
        compendiumId: 'pathfinder-monster-core:zkl6planCbeCuAdS', // Skulltaker L18 (20 XP)
        name: 'Pale Regent Honor-Guard',
        spawnX: 11,
        spawnY: 9,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s24a-skull-3',
        compendiumId: 'pathfinder-monster-core:zkl6planCbeCuAdS', // Skulltaker L18 (20 XP)
        name: 'Pale Regent Honor-Guard',
        spawnX: 14,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  s24ReliquaryBridge: {
    id: 'ashes-enc-s24b-reliquary-bridge',
    title: 'Bridge of the Second Fire',
    subtitle: 'Gallowspire Sub-Sanctum · Abyssal Conduit Span (Level 20)',
    description:
      'Spanning the chasm into the Resonance Crucible itself, two colossal obcisidaemons and an urveth block the obsidian causeway.',
    intendedPartyLevel: 20,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.brokenBridgeVigil.gridWidth,
    gridHeight: ASHES_MAPS.brokenBridgeVigil.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.brokenBridgeVigil.url,
    naturalRegion: 'underground',
    terrainTiles: [
      ...tileRect(0, 0, 25, 2, 'pit'),
      ...tileRect(0, 11, 25, 13, 'pit'),
      ...tileRect(7, 4, 8, 9, 'cover'),
      ...tileRect(15, 4, 16, 9, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s24b-span', x: 14, y: 6, brightRadius: 4, dimRadius: 8, label: 'Emerald Conduit Arc' },
    ],
    pcSpawns: [
      { x: 2, y: 5 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
      { x: 2, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s24b-obcisi-1',
        compendiumId: 'pathfinder-monster-core-2:5AafVmcECTFaicll', // Obcisidaemon L19 (30 XP)
        name: 'Crucible-Span Obcisidaemon',
        spawnX: 14,
        spawnY: 5,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s24b-obcisi-2',
        compendiumId: 'pathfinder-monster-core-2:5AafVmcECTFaicll', // Obcisidaemon L19 (30 XP)
        name: 'Crucible-Span Obcisidaemon',
        spawnX: 14,
        spawnY: 8,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s24b-urveth',
        compendiumId: 'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c', // Urveth L18 (20 XP)
        name: 'Abyssal-Span Urveth',
        spawnX: 18,
        spawnY: 6,
        tacticalRole: 'controller',
      },
    ],
  },

  s24CrucibleAntechamber: {
    id: 'ashes-enc-s24c-crucible-antechamber',
    title: 'Antechamber of the Pale Choir',
    subtitle: 'Gallowspire Sub-Sanctum · Outer Resonance Ring (Level 20)',
    description:
      'At the very rim of the chained emerald crystal, a kimenhul daemon-prince and two urveth wardens conduct the final ignition chant—break them to confront the Pale Regent!',
    intendedPartyLevel: 20,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.gallowspireCrucible.gridWidth,
    gridHeight: ASHES_MAPS.gallowspireCrucible.gridHeight,
    ambientLight: 'bright',
    backgroundMapUrl: ASHES_MAPS.gallowspireCrucible.url,
    naturalRegion: 'underground',
    terrainTiles: [
      ...tileRect(10, 10, 13, 13, 'pit'),
      ...tileRect(7, 7, 8, 8, 'cover'),
      ...tileRect(15, 7, 16, 8, 'cover'),
      ...tileRect(7, 15, 8, 16, 'cover'),
      ...tileRect(15, 15, 16, 16, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s24c-crystal', x: 12, y: 12, brightRadius: 8, dimRadius: 14, label: 'Blinding Emerald Beacon-Shard' },
    ],
    pcSpawns: [
      { x: 10, y: 20 },
      { x: 11, y: 20 },
      { x: 12, y: 20 },
      { x: 13, y: 20 },
    ],
    creatures: [
      {
        id: 'ashes-s24c-kimenhul',
        compendiumId: 'pathfinder-monster-core-2:dl5JB5ZgKPcbKEMw', // Kimenhul L20 (40 XP)
        name: 'Choir-Conductor Kimenhul',
        spawnX: 12,
        spawnY: 6,
        tacticalRole: 'boss',
      },
      {
        id: 'ashes-s24c-urveth-1',
        compendiumId: 'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c', // Urveth L18 (20 XP)
        name: 'Ignition-Ring Urveth',
        spawnX: 8,
        spawnY: 8,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s24c-urveth-2',
        compendiumId: 'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c', // Urveth L18 (20 XP)
        name: 'Ignition-Ring Urveth',
        spawnX: 15,
        spawnY: 8,
        tacticalRole: 'brute',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const ASHES_ACTS5TO7_EXPANDED_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  ASHES_ACTS5TO7_EXPANDED_ENCOUNTER_MAP,
);
