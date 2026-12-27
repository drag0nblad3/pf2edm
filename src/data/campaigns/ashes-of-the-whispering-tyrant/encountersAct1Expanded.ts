import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { ASHES_MAPS, tileRect } from './mapsAndEncounters';

/**
 * Additional multi-encounter adventuring-day combat specs for Act I (Sessions 1-4, Levels 2-4).
 * Designed with thematic adventuring-day variation:
 *  - S1 (3 combats): Fog-bound border road escort (vanguard -> crossroads ambush -> ridge pursuit)
 *  - S2 (4 combats): Haunted parish & catacomb crawl (churchyard -> belfry nave -> ossuary -> crypt climax)
 *  - S3 (2 combats): Tense Shudderwood hunt & alpha parley (soul-trapper trail ambush -> clearing climax)
 *  - S4 (4 combats): Midnight Abbey Siege (cloister -> refectory -> sacristy -> chancel climax)
 */

export const ASHES_ACT1_EXPANDED_ENCOUNTER_MAP = {
  // Session 1 (Level 2) — Road Escort Day (3 combats total)
  s1RoadsideVanguard: {
    id: 'ashes-enc-s1a-roadside-vanguard',
    title: 'Fog-Road Outriders',
    subtitle: 'Tamrivena Eastern Road · Bone-Marker Scout Line (Level 2)',
    description:
      'Half a mile west of the crossroads, skeletal wolf-packs and a hunched bone-scavenger lope out of the roadside pines to test anyone following the Whispering Way bone-markers.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Low',
    gridWidth: ASHES_MAPS.milestoneCrossroads.gridWidth,
    gridHeight: ASHES_MAPS.milestoneCrossroads.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.milestoneCrossroads.url,
    naturalRegion: 'forest',
    terrainTiles: [
      ...tileRect(0, 0, 4, 3, 'difficult'),
      ...tileRect(15, 0, 19, 3, 'difficult'),
      ...tileRect(7, 5, 9, 7, 'cover'),
      ...tileRect(12, 5, 13, 6, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s1a-lantern', x: 3, y: 7, brightRadius: 4, dimRadius: 8, label: 'Squad Road-Lantern' },
    ],
    pcSpawns: [
      { x: 2, y: 6 },
      { x: 2, y: 8 },
      { x: 3, y: 5 },
      { x: 3, y: 9 },
    ],
    creatures: [
      {
        id: 'ashes-s1a-scavenger',
        compendiumId: 'pathfinder-npc-core:8IVbWVMYUhBE4Yyc', // Bone Scavenger L0 (20 XP)
        name: 'Whispering Way Bone-Runner',
        spawnX: 15,
        spawnY: 7,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s1a-wolf-1',
        compendiumId: 'pathfinder-monster-core-2:MTEuAbMboUe33rw1', // Wolf Skeleton L0 (20 XP)
        name: 'Road-Pack Wolf Skeleton',
        spawnX: 13,
        spawnY: 4,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s1a-wolf-2',
        compendiumId: 'pathfinder-monster-core-2:MTEuAbMboUe33rw1', // Wolf Skeleton L0 (20 XP)
        name: 'Road-Pack Wolf Skeleton',
        spawnX: 13,
        spawnY: 10,
        tacticalRole: 'flanker',
      },
    ],
    lootDrops: [
      {
        name: 'Elixir of Life (Minor)',
        gpValue: 3,
        equipmentSourceId: 'equipment:hDLbR56Id2OtU318',
        description: 'Tucked in a salvaged Pharasmin saddlebag dropped near the milestone ditch.',
      },
    ],
  },

  s1RidgePursuit: {
    id: 'ashes-enc-s1c-ridge-pursuit',
    title: 'Ghouls on the Salt-Wagon Trail',
    subtitle: 'Lantern Watch Southern Approach · Dusk Rearguard (Level 2)',
    description:
      'As you haul the recovered salt casks back toward Lantern Watch at twilight, a hungry ghoul hunting pair and shambling border dead close on the outer ridge gate to cut off the convoy.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.gateCourtyard.gridWidth,
    gridHeight: ASHES_MAPS.gateCourtyard.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.gateCourtyard.url,
    naturalRegion: 'plains',
    terrainTiles: [
      ...tileRect(4, 5, 6, 5, 'cover'),
      ...tileRect(9, 5, 11, 5, 'cover'),
      ...tileRect(6, 10, 9, 10, 'difficult'),
    ],
    lightSources: [
      { id: 'ls-s1c-brazier-w', x: 6, y: 9, brightRadius: 4, dimRadius: 8, label: 'West Gate Brazier' },
      { id: 'ls-s1c-brazier-e', x: 9, y: 9, brightRadius: 4, dimRadius: 8, label: 'East Gate Brazier' },
    ],
    pcSpawns: [
      { x: 6, y: 3 },
      { x: 8, y: 3 },
      { x: 9, y: 3 },
      { x: 7, y: 4 },
    ],
    creatures: [
      {
        id: 'ashes-s1c-ghoul-1',
        compendiumId: 'pathfinder-monster-core:iLkQt8A99nQWUI8k', // Ghoul Stalker L1 (30 XP)
        name: 'Ridge-Pack Ghoul Stalker',
        spawnX: 5,
        spawnY: 9,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s1c-ghoul-2',
        compendiumId: 'pathfinder-monster-core:iLkQt8A99nQWUI8k', // Ghoul Stalker L1 (30 XP)
        name: 'Ridge-Pack Ghoul Stalker',
        spawnX: 10,
        spawnY: 9,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s1c-shambler-1',
        compendiumId: 'pathfinder-monster-core:Xo4IGzw28hivgMmM', // Zombie Shambler L-1 (15 XP at Party L2)
        name: 'Mire-Soaked Shambler',
        spawnX: 7,
        spawnY: 10,
        tacticalRole: 'brute',
      },
    ],
  },

  // Session 2 (Level 2) — Haunted Parish & Catacomb Crawl (4 combats total)
  s2ChurchyardGate: {
    id: 'ashes-enc-s2a-churchyard-gate',
    title: 'Watchers in the Parish Yews',
    subtitle: 'Sallowfield Chapel Yard · Outer Burial Wall (Level 2)',
    description:
      'Beyond the iron lychgate, a bloated gravedigger corpse and two rusted burial guards tear loose from fresh earthen mounds to block the chapel steps.',
    intendedPartyLevel: 2,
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
      { id: 'ls-s2a-chapel', x: 7, y: 2, brightRadius: 4, dimRadius: 8, label: 'Chapel Porch Lantern' },
    ],
    pcSpawns: [
      { x: 6, y: 10 },
      { x: 7, y: 10 },
      { x: 8, y: 10 },
      { x: 9, y: 10 },
    ],
    creatures: [
      {
        id: 'ashes-s2a-brute',
        compendiumId: 'pathfinder-monster-core:WioQ6rOeMRuTOliY', // Zombie Brute L2 (40 XP)
        name: 'Sallowfield Sexton Hulk',
        spawnX: 7,
        spawnY: 4,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s2a-skel-1',
        compendiumId: 'pathfinder-monster-core:trchDxbDR2TiPMxT', // Skeleton Guard L-1 (15 XP at Party L2)
        name: 'Churchyard Skeleton Guard',
        spawnX: 5,
        spawnY: 6,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  s2BelfryNave: {
    id: 'ashes-enc-s2b-belfry-nave',
    title: 'Risen Beneath the Cracked Belfry',
    subtitle: 'Sallowfield Chapel Nave · Shattered Pews (Level 2)',
    description:
      'Inside the cold stone nave, an ember-crowned skull spins down from the bell-rope rafters while two skeletal hounds leap across the splintered pews.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.abbeyChancel.gridWidth,
    gridHeight: ASHES_MAPS.abbeyChancel.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.abbeyChancel.url,
    naturalRegion: 'urban',
    terrainTiles: [
      ...tileRect(4, 5, 5, 11, 'cover'),
      ...tileRect(12, 5, 13, 11, 'cover'),
      ...tileRect(7, 8, 10, 9, 'difficult'),
    ],
    lightSources: [
      { id: 'ls-s2b-skull', x: 9, y: 5, brightRadius: 4, dimRadius: 8, label: 'Burning Belfry Skull' },
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'ashes-s2b-skull',
        compendiumId: 'pathfinder-monster-core-2:UfiWHXnDg13Gqyyu', // Flaming Skull L2 (40 XP)
        name: 'Belfry Cinder-Skull',
        spawnX: 9,
        spawnY: 5,
        tacticalRole: 'artillery',
      },
      {
        id: 'ashes-s2b-wolf-1',
        compendiumId: 'pathfinder-monster-core-2:MTEuAbMboUe33rw1', // Wolf Skeleton L0 (20 XP)
        name: 'Nave Bone-Hound',
        spawnX: 6,
        spawnY: 8,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s2b-wolf-2',
        compendiumId: 'pathfinder-monster-core-2:MTEuAbMboUe33rw1', // Wolf Skeleton L0 (20 XP)
        name: 'Nave Bone-Hound',
        spawnX: 11,
        spawnY: 8,
        tacticalRole: 'flanker',
      },
    ],
  },

  s2OssuaryGallery: {
    id: 'ashes-enc-s2c-ossuary-gallery',
    title: 'Charnel Alcove Scrabblers',
    subtitle: 'Sallowfield Undercroft · Outer Ossuary Passage (Level 2)',
    description:
      'Halfway down the limestone vault, an armored ghoul raider, a blistered festrog, and a severed crawling hand erupt from cracked burial niches before you reach the inner consecration chamber.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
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
      ...tileRect(11, 3, 11, 4, 'cover'),
      ...tileRect(11, 9, 11, 10, 'cover'),
    ],
    lightSources: [
      { id: 'ls-s2c-torch', x: 3, y: 6, brightRadius: 4, dimRadius: 8, label: 'Stairwell Brazier' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s2c-ghoul-stalker',
        compendiumId: 'pathfinder-monster-core:iLkQt8A99nQWUI8k', // Ghoul Stalker L1 (30 XP at Party L2)
        name: 'Ossuary Ghoul Despoiler',
        spawnX: 10,
        spawnY: 6,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s2c-festrog',
        compendiumId: 'pathfinder-monster-core-2:NQlPvg8SaIb9jzDl', // Festrog L1 (30 XP at Party L2)
        name: 'Charnel Festrog',
        spawnX: 9,
        spawnY: 8,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s2c-hand',
        compendiumId: 'pathfinder-monster-core:KH1GkazaI59zftst', // Crawling Hand L-1 (15 XP at Party L2)
        name: 'Reliquary Crawling Hand',
        spawnX: 7,
        spawnY: 5,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  // Session 3 (Level 3) — Short Wilderness Hunt & Parley Day (2 combats total)
  s3TrailSoulTrappers: {
    id: 'ashes-enc-s3a-trail-soul-trappers',
    title: 'Soul-Trappers on the Brook Trail',
    subtitle: 'Shudderwood Approach · Bone-Snare Ambush (Level 3)',
    description:
      'Before reaching the wolf pack’s clearing, a Whispering Way heretic, a grinning soul-catching cacodaemon, and their undead hounds spring from behind a fallen spruce beside the snare line.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.shudderwoodClearing.gridWidth,
    gridHeight: ASHES_MAPS.shudderwoodClearing.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.shudderwoodClearing.url,
    naturalRegion: 'forest',
    terrainTiles: [
      ...tileRect(18, 0, 20, 15, 'water'),
      ...tileRect(9, 6, 12, 8, 'cover'),
      ...tileRect(5, 3, 7, 4, 'difficult'),
      ...tileRect(5, 11, 7, 12, 'difficult'),
    ],
    lightSources: [
      { id: 'ls-s3a-moon', x: 10, y: 7, brightRadius: 3, dimRadius: 8, label: 'Moonlit Timber Break' },
    ],
    pcSpawns: [
      { x: 2, y: 7 },
      { x: 2, y: 8 },
      { x: 3, y: 6 },
      { x: 3, y: 9 },
    ],
    creatures: [
      {
        id: 'ashes-s3a-herexen',
        compendiumId: 'pathfinder-monster-core:oNR29GreK0AxLucN', // Herexen L2 (30 XP)
        name: 'Whispering Way Herexen Outrider',
        spawnX: 14,
        spawnY: 7,
        tacticalRole: 'controller',
      },
      {
        id: 'ashes-s3a-cacodaemon',
        compendiumId: 'pathfinder-monster-core:9Bl1ua3uLqodv47s', // Cacodaemon L1 (20 XP)
        name: 'Soul-Snare Cacodaemon',
        spawnX: 15,
        spawnY: 4,
        tacticalRole: 'skirmisher',
      },
      {
        id: 'ashes-s3a-festrog',
        compendiumId: 'pathfinder-monster-core-2:NQlPvg8SaIb9jzDl', // Festrog L1 (20 XP)
        name: 'Blister-Skinned Trail Hound',
        spawnX: 11,
        spawnY: 10,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s3a-skel',
        compendiumId: 'pathfinder-monster-core:trchDxbDR2TiPMxT', // Skeleton Guard L-1 (10 XP)
        name: 'Snare-Line Skeleton',
        spawnX: 11,
        spawnY: 4,
        tacticalRole: 'skirmisher',
      },
    ],
  },

  // Session 4 (Level 4) — Midnight Abbey Siege / Act I Climax (4 combats total)
  s4OuterCloister: {
    id: 'ashes-enc-s4a-outer-cloister',
    title: 'Cloister Lantern-Pickets',
    subtitle: 'Sallowfield Hilltop Abbey · Outer Gate Yard (Level 4)',
    description:
      'Under gathering thunderheads, two Whispering Way sentries and a towering skeletal giant guard the rain-slicked abbey cloister gate.',
    intendedPartyLevel: 4,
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
      { id: 'ls-s4a-brazier-1', x: 6, y: 9, brightRadius: 4, dimRadius: 8, label: 'Green-Salted Brazier' },
      { id: 'ls-s4a-brazier-2', x: 9, y: 9, brightRadius: 4, dimRadius: 8, label: 'Green-Salted Brazier' },
    ],
    pcSpawns: [
      { x: 6, y: 10 },
      { x: 7, y: 10 },
      { x: 8, y: 10 },
      { x: 9, y: 10 },
    ],
    creatures: [
      {
        id: 'ashes-s4a-giant',
        compendiumId: 'pathfinder-monster-core:sEgjgitJmwYYa4mV', // Skeletal Giant L3 (30 XP)
        name: 'Abbey Gate Skeletal Giant',
        spawnX: 8,
        spawnY: 4,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s4a-cult-1',
        compendiumId: 'pathfinder-npc-core:GbPDSJeXjHc1VRN2', // Cultist L1 (15 XP)
        name: 'Whispering Way Cloister Picket',
        spawnX: 5,
        spawnY: 5,
        tacticalRole: 'artillery',
      },
      {
        id: 'ashes-s4a-cult-2',
        compendiumId: 'pathfinder-npc-core:GbPDSJeXjHc1VRN2', // Cultist L1 (15 XP)
        name: 'Whispering Way Cloister Picket',
        spawnX: 10,
        spawnY: 5,
        tacticalRole: 'artillery',
      },
    ],
  },

  s4RefectoryWardens: {
    id: 'ashes-enc-s4b-refectory-wardens',
    title: 'Stitched Wardens of the Refectory',
    subtitle: 'Sallowfield Abbey · Undercroft Refectory (Level 4)',
    description:
      'Down in the flooded abbey refectory, two life-draining wights in tattered monk cowls and a hovering flaming skull block the back stair to the sacristy.',
    intendedPartyLevel: 4,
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
      { id: 'ls-s4b-skull', x: 13, y: 6, brightRadius: 4, dimRadius: 8, label: 'Refectory Flaming Skull' },
    ],
    pcSpawns: [
      { x: 1, y: 6 },
      { x: 1, y: 7 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
    ],
    creatures: [
      {
        id: 'ashes-s4b-wight-1',
        compendiumId: 'pathfinder-monster-core:DBTbqI9QQRtlJwWh', // Wight L3 (30 XP)
        name: 'Refectory Cloister Wight',
        spawnX: 10,
        spawnY: 5,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s4b-wight-2',
        compendiumId: 'pathfinder-monster-core:DBTbqI9QQRtlJwWh', // Wight L3 (30 XP)
        name: 'Refectory Cloister Wight',
        spawnX: 10,
        spawnY: 8,
        tacticalRole: 'brute',
      },
      {
        id: 'ashes-s4b-skull',
        compendiumId: 'pathfinder-monster-core-2:UfiWHXnDg13Gqyyu', // Flaming Skull L2 (20 XP)
        name: 'Censer-Flame Skull',
        spawnX: 13,
        spawnY: 6,
        tacticalRole: 'artillery',
      },
    ],
  },

  s4SacristyThieves: {
    id: 'ashes-enc-s4c-sacristy-thieves',
    title: 'Reliquary-Thieves in the Sacristy',
    subtitle: 'Sallowfield Abbey · Inner Sacristy Wing (Level 4)',
    description:
      'Just outside the chancel curtain, Countess Evelina’s pale vampiric envoy and two armored ghoul porters are crating stolen Lastwall reliquaries—no time for a full rest before Corvus finishes charging the conduit beyond!',
    intendedPartyLevel: 4,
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
      { id: 'ls-s4c-conduit', x: 9, y: 3, brightRadius: 3, dimRadius: 7, label: 'Emerald Chancel Glow' },
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'ashes-s4c-vamp-servitor',
        compendiumId: 'pathfinder-monster-core:dFzTXkrpoOOdbzuW', // Vampire Servitor L4 (40 XP)
        name: 'Evelina’s Reliquary Courier',
        spawnX: 9,
        spawnY: 5,
        tacticalRole: 'boss',
      },
      {
        id: 'ashes-s4c-ghoul-1',
        compendiumId: 'pathfinder-monster-core:2KUe0AMwqswKivRo', // Ghoul Soldier L2 (20 XP)
        name: 'Sacristy Ghoul Porter',
        spawnX: 6,
        spawnY: 7,
        tacticalRole: 'flanker',
      },
      {
        id: 'ashes-s4c-ghoul-2',
        compendiumId: 'pathfinder-monster-core:2KUe0AMwqswKivRo', // Ghoul Soldier L2 (20 XP)
        name: 'Sacristy Ghoul Porter',
        spawnX: 11,
        spawnY: 7,
        tacticalRole: 'flanker',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const ASHES_ACT1_EXPANDED_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  ASHES_ACT1_EXPANDED_ENCOUNTER_MAP,
);
