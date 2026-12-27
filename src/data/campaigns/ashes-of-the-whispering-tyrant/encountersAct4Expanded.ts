import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { ASHES_MAPS, tileRect } from './mapsAndEncounters';

/**
 * Additional multi-encounter adventuring-day combat specs for Act IV (Sessions 13-16, Levels 11-13).
 * Thematic day-length variation:
 *  - S13 (3 combats): Ruined city patrol into outer Vigil
 *  - S14 (3 combats): Vertical cathedral bell-tower rescue climb
 *  - S15 (4 combats): Deep subterranean lich phylactery vault delve
 *  - S16 (5 combats): Flagship Act IV Vigil Wall-Breaker Siege Gauntlet!
 */

export const ASHES_ACT4_EXPANDED_ENCOUNTER_MAP = {
  // === SESSION 13 (Level 11 — 3 combats) ===
  s13BarricadeScouts: {
    id: 'ashes-enc-s13a-barricade-scouts',
    title: 'Ash-Barricade Stalkers',
    subtitle: 'Ruins of Vigil · Outer East Gate Barricade (Level 11)',
    description:
      'As your vanguard crosses Vigil’s blasted outer curtain wall, a plague-bearing leukodaemon and two tattered zombie dragons drop from the broken parapets.',
    intendedPartyLevel: 11,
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
      { id: 'ls-s13a-brazier', x: 7, y: 9, brightRadius: 4, dimRadius: 8, label: 'Inverted Gate Brazier' },
    ],
    pcSpawns: [
      { x: 6, y: 10 },
      { x: 7, y: 10 },
      { x: 8, y: 10 },
      { x: 9, y: 10 },
    ],
    creatures: [
      {
        id: 'ashes-s13a-leuko',
        compendiumId: 'pathfinder-monster-core:bb5Z4z4EHb5LbCLK', // Leukodaemon L9 (20 XP)
        name: 'Vigil Gate Leukodaemon',
        spawnX: 8,
        spawnY: 3,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s13a-zdragon-1',
        compendiumId: 'pathfinder-monster-core-2:fCsCDQAH23UOtECx', // Zombie Dragon L9 (20 XP)
        name: 'Parapet Zombie Dragon',
        spawnX: 5,
        spawnY: 4,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s13a-zdragon-2',
        compendiumId: 'pathfinder-monster-core-2:fCsCDQAH23UOtECx', // Zombie Dragon L9 (20 XP)
        name: 'Parapet Zombie Dragon',
        spawnX: 11,
        spawnY: 4,
        tacticalRole: 'brute',
      },
    ],
  },

  s13CollapsedSquare: {
    id: 'ashes-enc-s13b-collapsed-square',
    title: 'Square of the Fallen Ozem',
    subtitle: 'Ruins of Vigil · Shattered Monument Plaza (Level 11)',
    description:
      'Around a toppled statue of Iomedae, two ash-blackened graveknights and a cursed mummy pharaoh marshal undead patrols sweeping the avenues.',
    intendedPartyLevel: 11,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.milestoneCrossroads.gridWidth,
    gridHeight: ASHES_MAPS.milestoneCrossroads.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.milestoneCrossroads.url,
    naturalRegion: 'urban',
    terrainTiles: [
      ...tileRect(7, 5, 9, 7, 'cover'),
      ...tileRect(12, 5, 13, 6, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s13b-plaza', x: 10, y: 6, brightRadius: 4, dimRadius: 8, label: 'Cracked Plaza Lantern' },
    ],
    pcSpawns: [
      { x: 2, y: 6 },
      { x: 2, y: 7 },
      { x: 3, y: 5 },
      { x: 3, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s13b-gk-1',
        compendiumId: 'pathfinder-monster-core:MCgSMT680ic6kr5k', // Graveknight L10 (30 XP)
        name: 'Fallen Vigil Graveknight',
        spawnX: 14,
        spawnY: 5,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s13b-gk-2',
        compendiumId: 'pathfinder-monster-core:MCgSMT680ic6kr5k', // Graveknight L10 (30 XP)
        name: 'Fallen Vigil Graveknight',
        spawnX: 14,
        spawnY: 8,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s13b-mummy',
        compendiumId: 'pathfinder-monster-core:Ro49rEZwBLkkoEKE', // Mummy Pharaoh L9 (20 XP)
        name: 'Ash-Crowned Plaza Warden',
        spawnX: 16,
        spawnY: 6,
        tacticalRole: 'controller',
      },
    ],
  },

  // === SESSION 14 (Level 12 — 3 combats) ===
  s14CloisterBase: {
    id: 'ashes-enc-s14a-cloister-base',
    title: 'Cathedral Steps Desecrators',
    subtitle: 'Vigil Cathedral · Base of the Belfry Tower (Level 12)',
    description:
      'At the base of the ringing bell-tower, two scheming nosferatu malefactors and a ghost mage hammer runes against the barred archivist doors.',
    intendedPartyLevel: 12,
    expectedSeverity: 'Low',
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
      { id: 'ls-s14a-bell', x: 9, y: 4, brightRadius: 4, dimRadius: 8, label: 'Cathedral Archway Torch' },
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'ashes-s14a-nosf-1',
        compendiumId: 'pathfinder-monster-core-2:rchfzUI2MVOVp56K', // Nosferatu Malefactor L10 (20 XP)
        name: 'Belfry Siege Nosferatu',
        spawnX: 6,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s14a-nosf-2',
        compendiumId: 'pathfinder-monster-core-2:rchfzUI2MVOVp56K', // Nosferatu Malefactor L10 (20 XP)
        name: 'Belfry Siege Nosferatu',
        spawnX: 11,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s14a-gmage',
        compendiumId: 'pathfinder-monster-core:LN7MXD38Zs2bDoW6', // Ghost Mage L10 (20 XP)
        name: 'Choir-Breaker Ghost Mage',
        spawnX: 9,
        spawnY: 4,
        tacticalRole: 'artillery',
      },
    ],
  },

  s14MidBelfry: {
    id: 'ashes-enc-s14b-mid-belfry',
    title: 'Belfry Stairway Horrors',
    subtitle: 'Vigil Cathedral · Mid-Tower Ringing Gallery (Level 12)',
    description:
      'Halfway up the stone spiral beneath the bronze bell-beams, two cursed unrisen crusaders and a ghost mage intercept your climb.',
    intendedPartyLevel: 12,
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
      { id: 'ls-s14b-slit', x: 9, y: 6, brightRadius: 3, dimRadius: 7, label: 'Belfry Arrow-Slit Light' },
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'ashes-s14b-unrisen-1',
        compendiumId: 'pathfinder-monster-core-2:n40ubwOuMGF7HHZ6', // Unrisen L11 (30 XP)
        name: 'Bell-Gallery Unrisen',
        spawnX: 7,
        spawnY: 6,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s14b-unrisen-2',
        compendiumId: 'pathfinder-monster-core-2:n40ubwOuMGF7HHZ6', // Unrisen L11 (30 XP)
        name: 'Bell-Gallery Unrisen',
        spawnX: 10,
        spawnY: 6,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s14b-gmage',
        compendiumId: 'pathfinder-monster-core:LN7MXD38Zs2bDoW6', // Ghost Mage L10 (20 XP)
        name: 'Ringing-Loft Ghost Mage',
        spawnX: 9,
        spawnY: 3,
        tacticalRole: 'artillery',
      },
    ],
  },

  // === SESSION 15 (Level 12 — 4 combats) ===
  s15RuneGallery: {
    id: 'ashes-enc-s15a-rune-gallery',
    title: 'Obsidian Rune-Gallery Watch',
    subtitle: 'Vorath’s Undercroft · Outer Seal Hall (Level 12)',
    description:
      'Past the locked scythe-track, two silent graveknights and a velstrac sacristan guard the obsidian rune-doors.',
    intendedPartyLevel: 12,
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
      { id: 'ls-s15a-rune', x: 13, y: 6, brightRadius: 4, dimRadius: 8, label: 'Green Phylactery Conduit' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s15a-gk-1',
        compendiumId: 'pathfinder-monster-core:MCgSMT680ic6kr5k', // Graveknight L10 (20 XP)
        name: 'Vorath’s Vault Graveknight',
        spawnX: 10,
        spawnY: 5,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s15a-gk-2',
        compendiumId: 'pathfinder-monster-core:MCgSMT680ic6kr5k', // Graveknight L10 (20 XP)
        name: 'Vorath’s Vault Graveknight',
        spawnX: 10,
        spawnY: 8,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s15a-sacristan',
        compendiumId: 'pathfinder-monster-core-2:Tf1eWEQJmFEtcCps', // Sacristan L10 (20 XP)
        name: 'Chain-Bound Vault Sacristan',
        spawnX: 13,
        spawnY: 6,
        tacticalRole: 'controller',
      },
    ],
  },

  s15BoneFoundry: {
    id: 'ashes-enc-s15b-bone-foundry',
    title: 'Vorath’s Soul-Furnace Stables',
    subtitle: 'Vorath’s Undercroft · Charnel Conduit Foundry (Level 12)',
    description:
      'In the blazing conduit annex feeding Magister Vorath’s relay, two greater nightmares and a nosferatu malefactor guard the soul-coils.',
    intendedPartyLevel: 12,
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
      { id: 'ls-s15b-coil', x: 14, y: 6, brightRadius: 4, dimRadius: 8, label: 'Necrotic Relay Coil' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s15b-nm-1',
        compendiumId: 'pathfinder-monster-core:WG4Tk2k9Lm21CEQv', // Greater Nightmare L11 (30 XP)
        name: 'Conduit-Bound Greater Nightmare',
        spawnX: 10,
        spawnY: 5,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s15b-nm-2',
        compendiumId: 'pathfinder-monster-core:WG4Tk2k9Lm21CEQv', // Greater Nightmare L11 (30 XP)
        name: 'Conduit-Bound Greater Nightmare',
        spawnX: 10,
        spawnY: 8,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s15b-nosf',
        compendiumId: 'pathfinder-monster-core-2:rchfzUI2MVOVp56K', // Nosferatu Malefactor L10 (20 XP)
        name: 'Furnace-Keeper Malefactor',
        spawnX: 13,
        spawnY: 6,
        tacticalRole: 'controller',
      },
    ],
  },

  s15ScryingChamber: {
    id: 'ashes-enc-s15c-scrying-chamber',
    title: 'Scrying-Lens Inquisitors',
    subtitle: 'Vorath’s Undercroft · Inner Scrying Antechamber (Level 12)',
    description:
      'Outside the Lich’s inner sanctum, a surgical velstrac interlocutor and two ghost mages strip vitality from captured beacons.',
    intendedPartyLevel: 12,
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
      { id: 'ls-s15c-lens', x: 9, y: 4, brightRadius: 4, dimRadius: 8, label: 'Emerald Scrying Basin' },
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'ashes-s15c-interlocutor',
        compendiumId: 'pathfinder-monster-core-2:2qAd4TmEu5wexX7U', // Interlocutor L12 (40 XP)
        name: 'Vorath’s Velstrac Surgeon',
        spawnX: 9,
        spawnY: 5,
        tacticalRole: 'boss',
      },
      {
        id: 'ashes-s15c-gmage-1',
        compendiumId: 'pathfinder-monster-core:LN7MXD38Zs2bDoW6', // Ghost Mage L10 (20 XP)
        name: 'Scrying-Basin Ghost Mage',
        spawnX: 6,
        spawnY: 6,
        tacticalRole: 'artillery',
      },
      {
        id: 'ashes-s15c-gmage-2',
        compendiumId: 'pathfinder-monster-core:LN7MXD38Zs2bDoW6', // Ghost Mage L10 (20 XP)
        name: 'Scrying-Basin Ghost Mage',
        spawnX: 11,
        spawnY: 6,
        tacticalRole: 'artillery',
      },
    ],
  },

  // === SESSION 16 (Level 13 — 5-Combat Siege Gauntlet!) ===
  s16BreachWave: {
    id: 'ashes-enc-s16a-breach-wave',
    title: 'First Wave at the Barricade',
    subtitle: 'Vigil Forward Bridgehead · Dawn Siege Wave 1 (Level 13)',
    description:
      'As war-horns boom out of the ash-mist, a famine meladaemon drives two unrisen vanguard warriors straight into your outer timber stakes.',
    intendedPartyLevel: 13,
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
      { id: 'ls-s16a-brazier', x: 7, y: 9, brightRadius: 4, dimRadius: 8, label: 'Camp Signal Brazier' },
    ],
    pcSpawns: [
      { x: 6, y: 3 },
      { x: 7, y: 3 },
      { x: 8, y: 3 },
      { x: 9, y: 3 },
    ],
    creatures: [
      {
        id: 'ashes-s16a-mela',
        compendiumId: 'pathfinder-monster-core-2:faZ3sXbvs51DFvrM', // Meladaemon L11 (20 XP)
        name: 'Siege-Wave Meladaemon',
        spawnX: 8,
        spawnY: 9,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s16a-unrisen-1',
        compendiumId: 'pathfinder-monster-core-2:n40ubwOuMGF7HHZ6', // Unrisen L11 (20 XP)
        name: 'Ash-Line Unrisen',
        spawnX: 5,
        spawnY: 8,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s16a-unrisen-2',
        compendiumId: 'pathfinder-monster-core-2:n40ubwOuMGF7HHZ6', // Unrisen L11 (20 XP)
        name: 'Ash-Line Unrisen',
        spawnX: 10,
        spawnY: 8,
        tacticalRole: 'brute',
      },
    ],
  },

  s16EastBastion: {
    id: 'ashes-enc-s16b-east-bastion',
    title: 'East Bastion Flank-Breakers',
    subtitle: 'Vigil Forward Bridgehead · Eastern Curtain Wall (Level 13)',
    description:
      'While Ser Halden holds the south gate, two velstrac interlocutors and a greater nightmare scale the east parapet to cut down your lantern-bearers.',
    intendedPartyLevel: 13,
    expectedSeverity: 'Moderate',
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
      { id: 'ls-s16b-lantern', x: 8, y: 4, brightRadius: 4, dimRadius: 8, label: 'East Bastion Silver Lantern' },
    ],
    pcSpawns: [
      { x: 6, y: 3 },
      { x: 7, y: 3 },
      { x: 8, y: 3 },
      { x: 9, y: 3 },
    ],
    creatures: [
      {
        id: 'ashes-s16b-inter-1',
        compendiumId: 'pathfinder-monster-core-2:2qAd4TmEu5wexX7U', // Interlocutor L12 (30 XP)
        name: 'East-Wall Velstrac Interlocutor',
        spawnX: 5,
        spawnY: 8,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s16b-inter-2',
        compendiumId: 'pathfinder-monster-core-2:2qAd4TmEu5wexX7U', // Interlocutor L12 (30 XP)
        name: 'East-Wall Velstrac Interlocutor',
        spawnX: 10,
        spawnY: 8,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s16b-nm',
        compendiumId: 'pathfinder-monster-core:WG4Tk2k9Lm21CEQv', // Greater Nightmare L11 (20 XP)
        name: 'Parapet-Leaping Nightmare',
        spawnX: 8,
        spawnY: 9,
        tacticalRole: 'flanker',
      },
    ],
  },

  s16SiegeRamp: {
    id: 'ashes-enc-s16c-siege-ramp',
    title: 'Cinder-Ramp Sappers',
    subtitle: 'Vigil Bridgehead Approach · Shattered Span (Level 13)',
    description:
      'Counter-charging onto the bridgehead approach to smash the enemy’s siege ramps, you collide with a towering shadow giant flanked by two unrisen guards.',
    intendedPartyLevel: 13,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.brokenBridgeVigil.gridWidth,
    gridHeight: ASHES_MAPS.brokenBridgeVigil.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.brokenBridgeVigil.url,
    naturalRegion: 'urban',
    terrainTiles: [
      ...tileRect(0, 0, 25, 2, 'pit'),
      ...tileRect(0, 11, 25, 13, 'pit'),
      ...tileRect(7, 4, 8, 9, 'cover'),
      ...tileRect(15, 4, 16, 9, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s16c-fire', x: 12, y: 6, brightRadius: 4, dimRadius: 8, label: 'Burning Siege-Ramp' },
    ],
    pcSpawns: [
      { x: 2, y: 5 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
      { x: 2, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s16c-sgiant',
        compendiumId: 'pathfinder-monster-core:JSKZryHwf0Ggq8KR', // Shadow Giant L13 (40 XP)
        name: 'Vigil Ramp-Breaker Shadow Giant',
        spawnX: 14,
        spawnY: 6,
        tacticalRole: 'boss',
      },
      {
        id: 'ashes-s16c-unrisen-1',
        compendiumId: 'pathfinder-monster-core-2:n40ubwOuMGF7HHZ6', // Unrisen L11 (20 XP)
        name: 'Sapper-Guard Unrisen',
        spawnX: 11,
        spawnY: 5,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s16c-unrisen-2',
        compendiumId: 'pathfinder-monster-core-2:n40ubwOuMGF7HHZ6', // Unrisen L11 (20 XP)
        name: 'Sapper-Guard Unrisen',
        spawnX: 11,
        spawnY: 8,
        tacticalRole: 'brute',
      },
    ],
  },

  s16BoneEngineers: {
    id: 'ashes-enc-s16d-bone-engineers',
    title: 'Siege-Engine Vanguard',
    subtitle: 'Vigil Bridgehead · Shadow of the Advancing Titan (Level 13)',
    description:
      'Thunderous bone footsteps shake the stone underfoot as an owb prophet and two meladaemons clear the bridgehead for the Skeletal Titan right behind them—no time to rest before the Colossus arrives!',
    intendedPartyLevel: 13,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.brokenBridgeVigil.gridWidth,
    gridHeight: ASHES_MAPS.brokenBridgeVigil.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.brokenBridgeVigil.url,
    naturalRegion: 'urban',
    terrainTiles: [
      ...tileRect(0, 0, 25, 2, 'pit'),
      ...tileRect(0, 11, 25, 13, 'pit'),
      ...tileRect(7, 4, 8, 9, 'cover'),
      ...tileRect(15, 4, 16, 9, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s16d-crater', x: 14, y: 6, brightRadius: 4, dimRadius: 8, label: 'Cold Necrotic Flare' },
    ],
    pcSpawns: [
      { x: 3, y: 5 },
      { x: 3, y: 6 },
      { x: 3, y: 7 },
      { x: 3, y: 8 },
    ],
    creatures: [
      {
        id: 'ashes-s16d-owb',
        compendiumId: 'pathfinder-monster-core-2:4NXlXj2looUjPJY1', // Owb Prophet L13 (40 XP)
        name: 'Titan-Herald Owb Prophet',
        spawnX: 15,
        spawnY: 6,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s16d-mela-1',
        compendiumId: 'pathfinder-monster-core-2:faZ3sXbvs51DFvrM', // Meladaemon L11 (20 XP)
        name: 'Vanguard Famine-Daemon',
        spawnX: 12,
        spawnY: 5,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s16d-mela-2',
        compendiumId: 'pathfinder-monster-core-2:faZ3sXbvs51DFvrM', // Meladaemon L11 (20 XP)
        name: 'Vanguard Famine-Daemon',
        spawnX: 12,
        spawnY: 8,
        tacticalRole: 'skirmisher',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const ASHES_ACT4_EXPANDED_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  ASHES_ACT4_EXPANDED_ENCOUNTER_MAP,
);
