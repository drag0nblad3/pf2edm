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
      ...tileRect(0, 0, 4, 3, { terrain: 'difficult', movementTerrainCause: 'underbrush', label: 'Dense pine verge' }),
      ...tileRect(15, 0, 5, 3, { terrain: 'difficult', movementTerrainCause: 'underbrush', label: 'Dense pine verge' }),
      ...tileRect(0, 11, 4, 3, { terrain: 'difficult', movementTerrainCause: 'underbrush', label: 'Roadside ditch brambles' }),
      ...tileRect(7, 5, 3, 2, { terrain: 'cover', floorMaterial: 'wood', label: 'Splintered cargo cart' }),
      ...tileRect(12, 5, 2, 2, { terrain: 'cover', floorMaterial: 'stone', label: 'Weathered border milestone' }),
    ],
    lightSources: [
      { id: 'ls-s1a-lantern', x: 3, y: 7, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Squad Road-Lantern' },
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
      },
      {
        id: 'ashes-s1a-wolf-1',
        compendiumId: 'pathfinder-monster-core-2:MTEuAbMboUe33rw1', // Wolf Skeleton L0 (20 XP)
        name: 'Road-Pack Wolf Skeleton',
        spawnX: 13,
        spawnY: 4,
      },
      {
        id: 'ashes-s1a-wolf-2',
        compendiumId: 'pathfinder-monster-core-2:MTEuAbMboUe33rw1', // Wolf Skeleton L0 (20 XP)
        name: 'Road-Pack Wolf Skeleton',
        spawnX: 13,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s1a-elixir-minor',
        name: 'Elixir of Life (Minor)',
        gpValue: 3,
        equipmentSourceId: 'equipment:hDLbR56Id2OtU318',
        description: 'Tucked in a salvaged Pharasmin saddlebag dropped near the milestone ditch.',
      },
      {
        id: 'loot-s1a-holy-water',
        name: 'Holy Water',
        gpValue: 3,
        equipmentSourceId: 'equipment:z9T4c1hXwOotsMCp',
        description: 'Wax-sealed Pharasmin flask recovered from the roadside shrine shelf.',
      },
    ],
  },

  s1RidgePursuit: {
    id: 'ashes-enc-s1c-ridge-pursuit',
    title: 'Ghouls on the Salt-Wagon Trail',
    subtitle: 'Lantern Watch Southern Approach · Dusk Rearguard (Level 2)',
    description:
      'As you haul the recovered salt casks back toward Lantern Watch at twilight, a hungry ghoul hunting pair and a mire-hardened shambler close on the outer ridge gate to cut off the convoy.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.gateCourtyard.gridWidth,
    gridHeight: ASHES_MAPS.gateCourtyard.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.gateCourtyard.url,
    naturalRegion: 'plains',
    terrainTiles: [
      ...tileRect(0, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'West rampart wall' }),
      ...tileRect(14, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East rampart wall' }),
      ...tileRect(4, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'West courtyard parapet' }),
      ...tileRect(9, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'East courtyard parapet' }),
      ...tileRect(5, 10, 6, 1, { terrain: 'difficult', movementTerrainCause: 'mud', label: 'Churning salt-line mud trench' }),
    ],
    lightSources: [
      { id: 'ls-s1c-brazier-w', x: 6, y: 9, brightRadiusFt: 20, dimRadiusFt: 40, label: 'West Gate Brazier' },
      { id: 'ls-s1c-brazier-e', x: 9, y: 9, brightRadiusFt: 20, dimRadiusFt: 40, label: 'East Gate Brazier' },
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
      },
      {
        id: 'ashes-s1c-ghoul-2',
        compendiumId: 'pathfinder-monster-core:iLkQt8A99nQWUI8k', // Ghoul Stalker L1 (30 XP)
        name: 'Ridge-Pack Ghoul Stalker',
        spawnX: 10,
        spawnY: 9,
      },
      {
        id: 'ashes-s1c-shambler-1',
        compendiumId: 'pathfinder-monster-core:Xo4IGzw28hivgMmM', // Elite Zombie Shambler L0 (20 XP -> 80 XP Moderate)
        name: 'Mire-Hardened Shambler',
        template: 'elite',
        spawnX: 7,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s1c-soothing-tonic',
        name: 'Soothing Tonic (Lesser)',
        gpValue: 7,
        equipmentSourceId: 'equipment:zA2UPGE9RYwlLPZJ',
        description: 'Vial of herbal restorative handed down by the grateful Tamrivena carters.',
      },
      {
        id: 'loot-s1c-ghost-charge',
        name: 'Ghost Charge (Lesser)',
        gpValue: 3,
        equipmentSourceId: 'equipment:LNd5u19GqC51ngby',
        description: 'Spare vitality bomb pulled from the watchtower gatehouse locker.',
      },
    ],
  },

  // Session 2 (Level 2) — Haunted Parish & Catacomb Crawl (4 combats total)
  s2ChurchyardGate: {
    id: 'ashes-enc-s2a-churchyard-gate',
    title: 'Watchers in the Parish Yews',
    subtitle: 'Sallowfield Chapel Yard · Outer Burial Wall (Level 2)',
    description:
      'Beyond the iron lychgate, a bloated gravedigger corpse and an iron-helm burial guard tear loose from fresh earthen mounds to block the chapel steps.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Low',
    gridWidth: ASHES_MAPS.gateCourtyard.gridWidth,
    gridHeight: ASHES_MAPS.gateCourtyard.gridHeight,
    ambientLight: 'dim',
    backgroundMapUrl: ASHES_MAPS.gateCourtyard.url,
    terrainTiles: [
      ...tileRect(0, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'West churchyard wall' }),
      ...tileRect(14, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East churchyard wall' }),
      ...tileRect(4, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Mossy headstone row' }),
      ...tileRect(9, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Mossy headstone row' }),
      ...tileRect(6, 7, 4, 1, { terrain: 'difficult', movementTerrainCause: 'mud', label: 'Freshly dug burial earth' }),
    ],
    lightSources: [
      { id: 'ls-s2a-chapel', x: 7, y: 2, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Chapel Porch Lantern' },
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
      },
      {
        id: 'ashes-s2a-skel-1',
        compendiumId: 'pathfinder-monster-core:trchDxbDR2TiPMxT', // Elite Skeleton Guard L0 (20 XP -> 60 XP Low)
        name: 'Iron-Helm Parish Skeleton',
        template: 'elite',
        spawnX: 5,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s2a-antidote',
        name: 'Antidote (Lesser)',
        gpValue: 3,
        equipmentSourceId: 'equipment:ktjFOp3U0wQD9t0Z',
        description: 'Sexton’s emergency apothecary flask found in the lychgate niche.',
      },
      {
        id: 'loot-s2a-healing-minor',
        name: 'Healing Potion (Minor)',
        gpValue: 4,
        equipmentSourceId: 'equipment:2RuepCemJhrpKKao',
        description: 'Ruby parish tonic kept for frostbitten bell-ringers.',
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
    terrainTiles: [
      ...tileRect(0, 0, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'North nave wall' }),
      ...tileRect(0, 1, 1, 16, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'West nave wall' }),
      ...tileRect(17, 1, 1, 16, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East nave wall' }),
      ...tileRect(3, 3, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Belfry stone column' }),
      ...tileRect(13, 3, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Belfry stone column' }),
      ...tileRect(5, 11, 3, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Splintered oak pews' }),
      ...tileRect(10, 11, 3, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Splintered oak pews' }),
      ...tileRect(7, 8, 4, 2, { terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Fallen belfry plaster & planks' }),
    ],
    lightSources: [
      { id: 'ls-s2b-skull', x: 9, y: 5, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Burning Belfry Skull' },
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
      },
      {
        id: 'ashes-s2b-wolf-1',
        compendiumId: 'pathfinder-monster-core-2:MTEuAbMboUe33rw1', // Wolf Skeleton L0 (20 XP)
        name: 'Nave Bone-Hound',
        spawnX: 6,
        spawnY: 8,
      },
      {
        id: 'ashes-s2b-wolf-2',
        compendiumId: 'pathfinder-monster-core-2:MTEuAbMboUe33rw1', // Wolf Skeleton L0 (20 XP)
        name: 'Nave Bone-Hound',
        spawnX: 11,
        spawnY: 8,
      },
    ],
    objectives: [
      {
        id: 'obj-s2b-toll-parish-bell',
        title: 'Toll the Consecrated Belfry Rope',
        description:
          'Haul the silver-threaded bell-rope beside the north chancel steps to ring a resonant Pharasmin peal that rattles the undead (Athletics or Religion DC 16).',
        kind: 'interact_check',
        x: 9,
        y: 3,
        rangeFt: 10,
        skills: ['athletics', 'religion'],
        dc: 16,
        actions: 1,
        requiredSuccesses: 1,
        tacticalReward: 'enemies_frightened_1',
        setsFlagOnComplete: 'ashes_s2_belfry_rung',
        completionText:
          'The bronze bell shudders overhead with a silver-clear chime, jarring cinders loose from the Flaming Skull!',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s2b-oil-of-potency',
        name: 'Oil of Potency',
        gpValue: 7,
        equipmentSourceId: 'equipment:j2CHumvbjmlLQX2i',
        description: 'Consecrated weapon oil tucked beneath the cracked choir lectern.',
      },
    ],
  },

  s2OssuaryGallery: {
    id: 'ashes-enc-s2c-ossuary-gallery',
    title: 'Charnel Alcove Scrabblers',
    subtitle: 'Sallowfield Undercroft · Outer Ossuary Passage (Level 2)',
    description:
      'Halfway down the limestone vault, an armored ghoul raider, a blistered festrog, and a swollen severed hand erupt from cracked burial niches before you reach the inner consecration chamber.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: ASHES_MAPS.sallowfieldCrypt.gridWidth,
    gridHeight: ASHES_MAPS.sallowfieldCrypt.gridHeight,
    ambientLight: 'dark',
    backgroundMapUrl: ASHES_MAPS.sallowfieldCrypt.url,
    naturalRegion: 'underground',
    terrainTiles: [
      ...tileRect(0, 0, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'North ossuary wall' }),
      ...tileRect(0, 13, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'South ossuary wall' }),
      ...tileRect(17, 1, 1, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East vault archway' }),
      ...tileRect(4, 3, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' }),
      ...tileRect(4, 9, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' }),
      ...tileRect(8, 3, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' }),
      ...tileRect(8, 9, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' }),
      ...tileRect(11, 3, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' }),
      ...tileRect(11, 9, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Bone-alcove pillar' }),
    ],
    lightSources: [
      { id: 'ls-s2c-torch', x: 3, y: 6, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Stairwell Brazier' },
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
      },
      {
        id: 'ashes-s2c-festrog',
        compendiumId: 'pathfinder-monster-core-2:NQlPvg8SaIb9jzDl', // Festrog L1 (30 XP at Party L2)
        name: 'Charnel Festrog',
        spawnX: 9,
        spawnY: 8,
      },
      {
        id: 'ashes-s2c-hand',
        compendiumId: 'pathfinder-monster-core:KH1GkazaI59zftst', // Elite Crawling Hand L0 (20 XP -> 80 XP Moderate)
        name: 'Reliquary Strangler Hand',
        template: 'elite',
        spawnX: 7,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s2c-silver-salve',
        name: 'Silver Salve',
        gpValue: 6,
        equipmentSourceId: 'equipment:8fbsKEEbZ0CfBMIr',
        description: 'Tin of alchemical silver paste prized for facing Shudderwood lycanthropes and devils.',
      },
      {
        id: 'loot-s2c-darkvision-lesser',
        name: 'Darkvision Elixir (Lesser)',
        gpValue: 6,
        equipmentSourceId: 'equipment:88pGCHV0uKMskTVO',
        description: 'Crypt-warden night-sight phial salvaged from a fallen Pharasmin niche.',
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
      ...tileRect(16, 0, 4, 16, { terrain: 'water', shallowWater: true, floorMaterial: 'stone', label: 'Shallow Shudderwood brook' }),
      ...tileRect(9, 6, 4, 3, { terrain: 'cover', floorMaterial: 'wood', label: 'Fallen lightning-split spruce' }),
      ...tileRect(5, 3, 3, 2, { terrain: 'difficult', movementTerrainCause: 'underbrush', label: 'Tangled fern & snare brush' }),
      ...tileRect(5, 11, 3, 2, { terrain: 'difficult', movementTerrainCause: 'underbrush', label: 'Tangled fern & snare brush' }),
    ],
    lightSources: [
      { id: 'ls-s3a-moon', x: 10, y: 7, brightRadiusFt: 15, dimRadiusFt: 35, label: 'Moonlit Timber Break' },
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
      },
      {
        id: 'ashes-s3a-cacodaemon',
        compendiumId: 'pathfinder-monster-core:9Bl1ua3uLqodv47s', // Cacodaemon L1 (20 XP)
        name: 'Soul-Snare Cacodaemon',
        spawnX: 15,
        spawnY: 4,
      },
      {
        id: 'ashes-s3a-festrog',
        compendiumId: 'pathfinder-monster-core-2:NQlPvg8SaIb9jzDl', // Festrog L1 (20 XP)
        name: 'Blister-Skinned Trail Hound',
        spawnX: 11,
        spawnY: 10,
      },
      {
        id: 'ashes-s3a-skel',
        compendiumId: 'pathfinder-monster-core:trchDxbDR2TiPMxT', // Skeleton Guard L-1 (10 XP)
        name: 'Snare-Line Skeleton',
        spawnX: 11,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s3a-healing-lesser',
        name: 'Healing Potion (Lesser)',
        gpValue: 12,
        equipmentSourceId: 'equipment:e0vSAQfxhHauiAoD',
        description: 'Woven willow-cased healing draught recovered from a trapped Shudderwood scout’s pack.',
      },
      {
        id: 'loot-s3a-wayfinder',
        name: 'Wayfinder',
        gpValue: 28,
        equipmentSourceId: 'equipment:gbwr57aT9ou8yKWT',
        description: 'Silver-chased border compass engraved with Lastwall’s star-and-lantern crest.',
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
    terrainTiles: [
      ...tileRect(0, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'West cloister wall' }),
      ...tileRect(14, 0, 2, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East cloister wall' }),
      ...tileRect(4, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'West cloister balustrade' }),
      ...tileRect(9, 5, 3, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'East cloister balustrade' }),
    ],
    lightSources: [
      { id: 'ls-s4a-brazier-1', x: 6, y: 9, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Green-Salted Brazier' },
      { id: 'ls-s4a-brazier-2', x: 9, y: 9, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Green-Salted Brazier' },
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
      },
      {
        id: 'ashes-s4a-cult-1',
        compendiumId: 'pathfinder-npc-core:GbPDSJeXjHc1VRN2', // Cultist L1 (15 XP)
        name: 'Whispering Way Cloister Picket',
        spawnX: 5,
        spawnY: 5,
      },
      {
        id: 'ashes-s4a-cult-2',
        compendiumId: 'pathfinder-npc-core:GbPDSJeXjHc1VRN2', // Cultist L1 (15 XP)
        name: 'Whispering Way Cloister Picket',
        spawnX: 10,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s4a-alchemists-fire-mod',
        name: "Alchemist's Fire (Moderate)",
        gpValue: 10,
        equipmentSourceId: 'equipment:gWr4q4HiyGhETA8H',
        description: 'Paired fire-flasks confiscated from the cloister pickets’ satchel.',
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
      ...tileRect(0, 0, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'North refectory wall' }),
      ...tileRect(0, 13, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'South refectory wall' }),
      ...tileRect(17, 1, 1, 12, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East stair bulkhead' }),
      ...tileRect(4, 3, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Refectory vault pillar' }),
      ...tileRect(4, 9, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Refectory vault pillar' }),
      ...tileRect(8, 3, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Refectory vault pillar' }),
      ...tileRect(8, 9, 1, 2, { terrain: 'cover', floorMaterial: 'stone', blocksLight: true, label: 'Refectory vault pillar' }),
      ...tileRect(6, 6, 4, 2, { terrain: 'difficult', movementTerrainCause: 'mud', label: 'Ankle-deep cellar floodwater' }),
    ],
    lightSources: [
      { id: 'ls-s4b-skull', x: 13, y: 6, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Refectory Flaming Skull' },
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
      },
      {
        id: 'ashes-s4b-wight-2',
        compendiumId: 'pathfinder-monster-core:DBTbqI9QQRtlJwWh', // Wight L3 (30 XP)
        name: 'Refectory Cloister Wight',
        spawnX: 10,
        spawnY: 8,
      },
      {
        id: 'ashes-s4b-skull',
        compendiumId: 'pathfinder-monster-core-2:UfiWHXnDg13Gqyyu', // Flaming Skull L2 (20 XP)
        name: 'Censer-Flame Skull',
        spawnX: 13,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-s4b-mistform-lesser',
        name: 'Mistform Elixir (Lesser)',
        gpValue: 18,
        equipmentSourceId: 'equipment:GyO89RBVjAKFxsFm',
        description: 'Smoky alchemical flask sealed inside the flooded monastery pantry.',
      },
      {
        id: 'loot-s4b-darkvision-mod',
        name: 'Darkvision Elixir (Moderate)',
        gpValue: 11,
        equipmentSourceId: 'equipment:Y8115p3cmQJBqk5d',
        description: 'Cloister night-watch elixir ready for the chancel storm.',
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
    terrainTiles: [
      ...tileRect(0, 0, 18, 1, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'North sacristy wall' }),
      ...tileRect(0, 1, 1, 16, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'West sacristy wall' }),
      ...tileRect(17, 1, 1, 16, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'East sacristy wall' }),
      ...tileRect(3, 3, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Sacristy column' }),
      ...tileRect(13, 3, 2, 2, { terrain: 'wall', floorMaterial: 'stone', blocksLight: true, label: 'Sacristy column' }),
      ...tileRect(5, 11, 3, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Packed reliquary shipping crates' }),
      ...tileRect(10, 11, 3, 1, { terrain: 'cover', floorMaterial: 'wood', label: 'Packed reliquary shipping crates' }),
    ],
    lightSources: [
      { id: 'ls-s4c-conduit', x: 9, y: 3, brightRadiusFt: 15, dimRadiusFt: 35, label: 'Emerald Chancel Glow' },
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
      },
      {
        id: 'ashes-s4c-ghoul-1',
        compendiumId: 'pathfinder-monster-core:2KUe0AMwqswKivRo', // Ghoul Soldier L2 (20 XP)
        name: 'Sacristy Ghoul Porter',
        spawnX: 6,
        spawnY: 7,
      },
      {
        id: 'ashes-s4c-ghoul-2',
        compendiumId: 'pathfinder-monster-core:2KUe0AMwqswKivRo', // Ghoul Soldier L2 (20 XP)
        name: 'Sacristy Ghoul Porter',
        spawnX: 11,
        spawnY: 7,
      },
    ],
    objectives: [
      {
        id: 'obj-s4c-seize-manifest',
        title: 'Seize the Sealed Caliphas Shipping Crate',
        description:
          'Wrench Evelina’s crimson-waxed dispatch lock open before the courier can burn the ledger inside (Thievery, Athletics, or Society DC 19).',
        kind: 'interact_check',
        x: 9,
        y: 4,
        rangeFt: 10,
        skills: ['thievery', 'athletics', 'society'],
        dc: 19,
        actions: 1,
        requiredSuccesses: 1,
        tacticalReward: 'pc_blessed',
        setsFlagOnComplete: 'ashes_s4_caliphas_manifest_seized',
        completionText:
          'You snatch the embossed Caliphas customs seal intact, steady your breathing, and press straight toward the chancel curtain!',
      },
    ],
    lootDrops: [
      {
        id: 'loot-s4c-ghost-touch',
        name: 'Ghost Touch',
        gpValue: 75,
        equipmentSourceId: 'equipment:JQdwHECogcTzdd8R',
        description: 'Silver-etched Ghost Touch weapon runestone packed inside the stolen Pharasmin crate—invaluable against the chancel Shade ahead.',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const ASHES_ACT1_EXPANDED_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  ASHES_ACT1_EXPANDED_ENCOUNTER_MAP,
);
