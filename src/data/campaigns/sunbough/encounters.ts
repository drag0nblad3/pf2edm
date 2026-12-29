import { acceptSurrender, calmFoes } from './fightObjectives';
import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { SUNBOUGH_MAPS } from './maps';
import { enrichSunboughEncounterTerrain } from './mapTerrain';

/**
 * Single source of truth for all Book 1 tactical encounters in
 * Canopy of a Thousand Voices. Every spec uses pinned Foundry Monster Core IDs
 * and exact grid dimensions matching the bundled VTT battlemaps in SUNBOUGH_MAPS.
 */
const RAW_SUNBOUGH_BOOK1_ENCOUNTER_MAP = {
  dormBath: {
    id: 'sunbough-b1-dorm-bath',
    title: 'East Bathhouse Skirmish',
    subtitle: 'Chapter 1 · Spire Dormitory Orientation',
    description:
      'Two skeins of living spell-light tumble through the steam of the eastern bathhouse, leftover magic from an old lesson that lashes out at anyone who startles it.',
    intendedPartyLevel: 1,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_MAPS.spireDormitory.gridWidth,
    gridHeight: SUNBOUGH_MAPS.spireDormitory.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.spireDormitory.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 27, y: 3, terrain: 'difficult', label: 'Steaming bath pool' },
      { x: 28, y: 3, terrain: 'difficult', label: 'Steaming bath pool' },
      { x: 27, y: 4, terrain: 'difficult', label: 'Steaming bath pool' },
      { x: 28, y: 4, terrain: 'difficult', label: 'Steaming bath pool' },
      { x: 25, y: 8, terrain: 'difficult', label: 'Wet mosaic tiles' },
    ],
    pcSpawns: [
      { x: 24, y: 10 },
      { x: 25, y: 10 },
      { x: 26, y: 10 },
      { x: 27, y: 10 },
    ],
    objectives: [
      acceptSurrender({
        id: 'scatter-spellskeins',
        title: 'Unravel the Skeins',
        level: 0,
        skills: ['intimidation', 'diplomacy'],
        description: 'Once the skeins fray, a steady voice or a sharp shout sends them slipping down the drain.',
        completionText: 'The last threads of light unwind and slip away through the drain grate.',
      }, 30),
    ],
    creatures: [
      {
        id: 'dorm-spellskein-1',
        compendiumId: 'strength-of-thousands-bestiary:TAUFXoZgSrZwQsor',
        spawnX: 28,
        spawnY: 5,
      },
      {
        id: 'dorm-spellskein-2',
        compendiumId: 'strength-of-thousands-bestiary:TAUFXoZgSrZwQsor',
        spawnX: 29,
        spawnY: 7,
      },
    ],
    lootDrops: [
      {
        id: 'loot-bathhouse-handwraps',
        name: 'Handwraps of Mighty Blows +1',
        gpValue: 35,
        description: 'Forgotten on a towel hook by a student who has long since graduated.',
        equipmentSourceId: 'equipment:FNDq4NFSN0g2HKWO',
      },
    ],
  },

  storageBarn: {
    id: 'sunbough-b1-storage-barn',
    title: 'Storage Barn Gremlins',
    subtitle: 'Chapter 1 · Tempest-Sun Mages Perquisite',
    description:
      'Four pugwampi gremlins have nested across the three raised timber loading platforms above the glowing containment circle. Nonlethal takedowns, silver-bell intimidation, or peer diplomacy can end the skirmish peacefully.',
    intendedPartyLevel: 1,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_MAPS.storageBarn.gridWidth,
    gridHeight: SUNBOUGH_MAPS.storageBarn.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.storageBarn.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 4, y: 4, terrain: 'difficult', label: 'Glowing containment circle' },
      { x: 5, y: 4, terrain: 'difficult', label: 'Glowing containment circle' },
      { x: 1, y: 7, terrain: 'difficult', label: 'Stone water basin' },
      { x: 4, y: 2, terrain: 'difficult', label: 'Northwest loading platform' },
      { x: 9, y: 2, terrain: 'difficult', label: 'Northeast loading platform' },
      { x: 8, y: 12, terrain: 'difficult', label: 'Southeast supply deck' },
    ],
    pcSpawns: [
      { x: 10, y: 6 },
      { x: 10, y: 7 },
      { x: 10, y: 8 },
      { x: 9, y: 7 },
    ],
    objectives: [
      calmFoes({
        id: 'rattle-gremlins',
        title: 'Rattle the Gremlins',
        level: 0,
        skills: ['intimidation', 'diplomacy'],
        description: 'Scare the pugwampis off or haggle them into leaving.',
        completionText: 'The pugwampis clap their paws over their ears and scramble out through the rafters!',
      }),
    ],
    creatures: [
      {
        id: 'barn-pug-1',
        compendiumId: 'strength-of-thousands-bestiary:gOiaU4B29galdmu2',
        name: 'Pugwampi',
        spawnX: 4,
        spawnY: 2,
      },
      {
        id: 'barn-pug-2',
        compendiumId: 'strength-of-thousands-bestiary:gOiaU4B29galdmu2',
        name: 'Pugwampi',
        spawnX: 9,
        spawnY: 2,
      },
      {
        id: 'barn-pug-3',
        compendiumId: 'strength-of-thousands-bestiary:gOiaU4B29galdmu2',
        name: 'Pugwampi',
        spawnX: 8,
        spawnY: 12,
      },
      {
        id: 'barn-pug-4',
        compendiumId: 'strength-of-thousands-bestiary:gOiaU4B29galdmu2',
        name: 'Pugwampi',
        spawnX: 3,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-tarnished-silver-handbell',
        name: 'Tarnished Silver Handbell',
        gpValue: 4,
        description: 'A Magaambya watch-bell the gremlins tried to bury under grain sacks.',
      },
    ],
  },

  scarletClearing: {
    id: 'sunbough-b1-scarlet-clearing',
    title: 'Scarlet Cap Clearing',
    subtitle: 'Chapter 1 · Cascade Bearers Perquisite',
    description:
      'Umbo, a wandering toadstool-keeper who has claimed the scarlet caps as family, rises from the banyan roots and bars your cohort from the harvest.',
    intendedPartyLevel: 1,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_MAPS.scarletCaps.gridWidth,
    gridHeight: SUNBOUGH_MAPS.scarletCaps.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.scarletCaps.url,
    ambientLight: 'bright',
    naturalRegion: 'forest',
    terrainTiles: [
      { x: 6, y: 9, terrain: 'difficult', label: 'Gnarled banyan roots' },
      { x: 7, y: 9, terrain: 'difficult', label: 'Gnarled banyan roots' },
      { x: 8, y: 9, terrain: 'difficult', label: 'Gnarled banyan roots' },
      { x: 6, y: 10, terrain: 'difficult', label: 'Gnarled banyan roots' },
      { x: 7, y: 10, terrain: 'difficult', label: 'Gnarled banyan roots' },
      { x: 8, y: 10, terrain: 'difficult', label: 'Gnarled banyan roots' },
      { x: 5, y: 12, terrain: 'difficult', label: 'Scarlet cap spore patch' },
      { x: 10, y: 12, terrain: 'difficult', label: 'Scarlet cap spore patch' },
    ],
    pcSpawns: [
      { x: 6, y: 16 },
      { x: 7, y: 16 },
      { x: 8, y: 16 },
      { x: 7, y: 17 },
    ],
    creatures: [
      {
        id: 'clearing-myceloid-1',
        compendiumId: 'strength-of-thousands-bestiary:QkT3Yr6mdnhVNJE8',
        name: 'Umbo the Toadstool-Keeper',
        spawnX: 7,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-umbo-hand',
        name: 'Hand of the Mage',
        description: 'A mummified elf hand on a cord, tucked under the biggest scarlet cap.',
        gpValue: 30,
        equipmentSourceId: 'equipment:r1hgg2rweqGL1LBl',
      },
      {
        id: 'loot-umbo-holly',
        name: 'Holly Bush Feather Token',
        description: 'A green feather that smells of winter.',
        gpValue: 6,
        equipmentSourceId: 'equipment:cwurQLvQaqjK70UI',
      },
      {
        id: 'loot-umbo-fang',
        name: 'Wolf Fang',
        description: 'A yellowed canine wrapped in red thread.',
        gpValue: 4,
        equipmentSourceId: 'equipment:clyXfh0aVXgij2Hb',
      },
      {
        id: 'loot-vial-of-scarlet-cap-ritual-oil',
        name: 'Vial of Scarlet-Cap Ritual Oil',
        gpValue: 12,
        description: 'Luminous botanical oil prized by Cascade Bearer alchemists.',
      },
    ],
  },

  introCeremony: {
    id: 'sunbough-b1-intro-ceremony',
    title: 'Sabotage on the Keyhole Dais',
    subtitle: 'Chapter 1 Finale · Introduction Ceremony',
    description:
      'As initiates step onto the sunburst mosaic terrace to swear their pledge, the gremlin trickster Kurshkin springs from behind the curved wall with her snap-happy tinkerer Havvix to turn the ceremony into a prank.',
    intendedPartyLevel: 1,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_MAPS.introductionCeremony.gridWidth,
    gridHeight: SUNBOUGH_MAPS.introductionCeremony.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.introductionCeremony.url,
    ambientLight: 'bright',
    hasSpectators: true,
    terrainTiles: [
      { x: 2, y: 10, terrain: 'difficult', label: 'West star-carved plinth' },
      { x: 9, y: 10, terrain: 'difficult', label: 'East star-carved plinth' },
      { x: 5, y: 2, terrain: 'difficult', label: 'Curved north terrace wall' },
      { x: 6, y: 2, terrain: 'difficult', label: 'Curved north terrace wall' },
    ],
    pcSpawns: [
      { x: 4, y: 12 },
      { x: 5, y: 12 },
      { x: 6, y: 12 },
      { x: 7, y: 12 },
    ],
    objectives: [
      acceptSurrender({
        id: 'rout-kurshkin',
        title: 'Rout the Pranksters',
        level: 3,
        skills: ['intimidation', 'diplomacy'],
        description: 'Once the pranksters are hurting, a loud enough threat sends them running.',
        completionText: 'Kurshkin shrieks that the stone-walker will hear about this, and both gremlins bolt over the wall!',
      }, 30),
    ],
    creatures: [
      {
        id: 'ceremony-kurshkin',
        compendiumId: 'strength-of-thousands-bestiary:zgd9SvS7CyWTHlBs',
        name: 'Kurshkin',
        spawnX: 6,
        spawnY: 5,
      },
      {
        id: 'ceremony-havvix',
        compendiumId: 'feybound-bestiary:BbIyNJDPkGKLK0Rt',
        name: 'Havvix',
        spawnX: 3,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-etched-brass-snare-chime',
        name: 'Etched Brass Snare-Chime',
        gpValue: 15,
        description: 'A strange dwarven-style brass token stamped with subterranean tunnel marks.',
      },
    ],
  },

  kitchenPests: {
    id: 'sunbough-b1-kitchen-pests',
    title: 'Dining Hall Kitchen Infestation',
    subtitle: 'Chapter 2 · Campus Pest Investigation',
    description:
      'A carpet of centipedes boils out from beneath the warm brick baking oven and rolls across the kitchen floor toward the midday stew cauldrons.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_MAPS.kitchen.gridWidth,
    gridHeight: SUNBOUGH_MAPS.kitchen.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.kitchen.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 5, y: 7, terrain: 'difficult', label: 'Central prep table' },
      { x: 6, y: 7, terrain: 'difficult', label: 'Central prep table' },
      { x: 5, y: 8, terrain: 'difficult', label: 'Central prep table' },
      { x: 6, y: 8, terrain: 'difficult', label: 'Central prep table' },
      { x: 2, y: 6, terrain: 'difficult', label: 'Simmering soup cauldron' },
      { x: 5, y: 13, terrain: 'difficult', label: 'Spilled produce crates' },
    ],
    pcSpawns: [
      { x: 9, y: 6 },
      { x: 9, y: 7 },
      { x: 9, y: 8 },
      { x: 9, y: 9 },
    ],
    creatures: [
      {
        id: 'kitchen-centipede-swarm',
        compendiumId: 'pathfinder-monster-core:sldauWtSyK4JEiRl',
        spawnX: 3,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-kitchen-water-breathing',
        name: 'Potion of Water Breathing',
        gpValue: 11,
        description: 'The cooks used it to scrub the deep cisterns, and they insist you take it.',
        equipmentSourceId: 'equipment:WQhnfj1LbrEzvh8z',
      },
      {
        id: 'loot-kitchen-cats-eye-1',
        name: 'Cat’s Eye Elixir',
        gpValue: 7,
        description: 'One of two vials kept for hunting mice after dark.',
        equipmentSourceId: 'equipment:bQPRKEpnLakJBAAh',
      },
      {
        id: 'loot-kitchen-cats-eye-2',
        name: 'Cat’s Eye Elixir',
        gpValue: 7,
        description: 'One of two vials kept for hunting mice after dark.',
        equipmentSourceId: 'equipment:bQPRKEpnLakJBAAh',
      },
    ],
  },

  libraryRaiders: {
    id: 'sunbough-b1-library-raiders',
    title: 'Tree-Stump Library Book-Raiders',
    subtitle: 'Chapter 2 · After-Hours Archive Ambush',
    description:
      'Four scrits, ink-fingered gremlins who hate the written word, are tearing botanical folios to ribbons around the central stacks.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_MAPS.treeStumpLibrary.gridWidth,
    gridHeight: SUNBOUGH_MAPS.treeStumpLibrary.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.treeStumpLibrary.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 10, y: 7, terrain: 'difficult', label: 'Curved archive stacks' },
      { x: 11, y: 7, terrain: 'difficult', label: 'Curved archive stacks' },
      { x: 12, y: 7, terrain: 'difficult', label: 'Curved archive stacks' },
      { x: 13, y: 7, terrain: 'difficult', label: 'Curved archive stacks' },
      { x: 7, y: 4, terrain: 'difficult', label: 'Cobwebbed root alcove' },
    ],
    pcSpawns: [
      { x: 10, y: 13 },
      { x: 11, y: 13 },
      { x: 12, y: 13 },
      { x: 13, y: 13 },
    ],
    objectives: [
      acceptSurrender({
        id: 'rout-scrits',
        title: 'Break the Scrits’ Nerve',
        level: 0,
        skills: ['intimidation', 'diplomacy'],
        description: 'When half the scrits are down, the rest will run from a good fright.',
        completionText: 'The surviving scrits drop their torn pages and scamper up into the rafters!',
      }, 30),
    ],
    creatures: [
      {
        id: 'library-scrit-1',
        compendiumId: 'strength-of-thousands-bestiary:91gGjbogGut3S3pg',
        spawnX: 9,
        spawnY: 5,
      },
      {
        id: 'library-scrit-2',
        compendiumId: 'strength-of-thousands-bestiary:91gGjbogGut3S3pg',
        spawnX: 15,
        spawnY: 5,
      },
      {
        id: 'library-scrit-3',
        compendiumId: 'strength-of-thousands-bestiary:91gGjbogGut3S3pg',
        spawnX: 12,
        spawnY: 4,
      },
      {
        id: 'library-scrit-4',
        compendiumId: 'strength-of-thousands-bestiary:91gGjbogGut3S3pg',
        spawnX: 13,
        spawnY: 7,
      },
    ],
    lootDrops: [
      {
        id: 'loot-scrit-bracers',
        name: 'Bracers of Missile Deflection',
        gpValue: 52,
        description: 'One of the pair of bracers a scrit was wearing as anklets.',
        equipmentSourceId: 'equipment:eurAnvH8bK0ZctOR',
      },
      {
        id: 'loot-scrit-garland',
        name: 'Pressed-Gold Garland',
        gpValue: 10,
        description: 'A library prize for scholarship, slightly chewed.',
      },
    ],
  },

  librarySilverfish: {
    id: 'sunbough-b1-library-silverfish',
    title: 'The Scroll Room Swarm',
    subtitle: 'Chapter 2 · Tree-Stump Library Workrooms',
    description:
      'Silver bodies pour out of the scroll racks in the northeast reading room: a seething swarm of silverfish and one the size of a hound.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Trivial',
    gridWidth: SUNBOUGH_MAPS.treeStumpLibrary.gridWidth,
    gridHeight: SUNBOUGH_MAPS.treeStumpLibrary.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.treeStumpLibrary.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 14, y: 3, terrain: 'difficult', label: 'Toppled scroll rack' },
      { x: 16, y: 3, terrain: 'difficult', label: 'Toppled scroll rack' },
    ],
    pcSpawns: [
      { x: 11, y: 3 },
      { x: 12, y: 3 },
      { x: 11, y: 4 },
      { x: 12, y: 4 },
    ],
    creatures: [
      {
        id: 'scrollroom-swarm',
        compendiumId: 'strength-of-thousands-bestiary:rSCb5qmvljAHZ65d',
        spawnX: 14,
        spawnY: 4,
      },
      {
        id: 'scrollroom-silverfish',
        compendiumId: 'strength-of-thousands-bestiary:z5hb3oj58QKMfGPk',
        spawnX: 18,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-silverfish-notes',
        name: 'Rare Marginal Notes',
        gpValue: 50,
        description: 'Scholars’ notes the silverfish had not reached yet. The library pays for their return.',
      },
    ],
  },

  libraryStudy: {
    id: 'sunbough-b1-library-study',
    title: 'Hunger in the Sleeping Nook',
    subtitle: 'Chapter 2 · Tree-Stump Library Workrooms',
    description:
      'Two giant silverfish have gnawed the mattresses of the southeast sleeping nook hollow, and they do not want to share.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Trivial',
    gridWidth: SUNBOUGH_MAPS.treeStumpLibrary.gridWidth,
    gridHeight: SUNBOUGH_MAPS.treeStumpLibrary.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.treeStumpLibrary.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 13, y: 12, terrain: 'difficult', label: 'Hollowed bed' },
      { x: 17, y: 12, terrain: 'difficult', label: 'Hollowed bed' },
    ],
    pcSpawns: [
      { x: 11, y: 11 },
      { x: 12, y: 11 },
      { x: 11, y: 12 },
      { x: 12, y: 12 },
    ],
    creatures: [
      {
        id: 'nook-silverfish-1',
        compendiumId: 'strength-of-thousands-bestiary:z5hb3oj58QKMfGPk',
        spawnX: 15,
        spawnY: 12,
      },
      {
        id: 'nook-silverfish-2',
        compendiumId: 'strength-of-thousands-bestiary:z5hb3oj58QKMfGPk',
        spawnX: 18,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-nook-staff',
        name: 'Animal Staff',
        description: 'A staff carved with every beast its last owner ever sketched, forgotten behind an armchair.',
        gpValue: 90,
        equipmentSourceId: 'equipment:WcuknnE3xYfSdbhm',
      },
      {
        id: 'loot-nook-bracelet',
        name: 'Bracelet of Dashing',
        gpValue: 58,
        description: 'Lost under a pillow by a courier who studied here between runs.',
        equipmentSourceId: 'equipment:BKdzb8hu3kZtKH3Z',
      },
    ],
  },

  stardayArena: {
    id: 'sunbough-b1-starday-arena',
    title: 'Starday Tournament: First Bout',
    subtitle: 'Chapter 2 · Sparring Field Construct Bout',
    description:
      'Coach Mafika rings the brass gong and a leshy-piloted shieldbearer of woven branches stamps into the chalk ring. Two of your team may face it.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Trivial',
    gridWidth: SUNBOUGH_MAPS.stardayTournament.gridWidth,
    gridHeight: SUNBOUGH_MAPS.stardayTournament.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.stardayTournament.url,
    ambientLight: 'bright',
    hasSpectators: true,
    maxHeroes: 2,
    terrainTiles: [
      { x: 3, y: 3, terrain: 'difficult', label: 'Viewing benches' },
      { x: 4, y: 3, terrain: 'difficult', label: 'Viewing benches' },
      { x: 2, y: 16, terrain: 'difficult', label: 'Practice weapon racks' },
      { x: 12, y: 10, terrain: 'difficult', label: 'Palm treeline edge' },
    ],
    pcSpawns: [
      { x: 4, y: 9 },
      { x: 4, y: 10 },
      { x: 5, y: 9 },
      { x: 5, y: 10 },
    ],
    objectives: [
      acceptSurrender({
        id: 'win-bout',
        title: 'Call for the Yield',
        level: 2,
        skills: ['athletics', 'intimidation', 'diplomacy'],
        description: 'Once the constructs are nearly spent, invite their leshy pilots to yield.',
        completionText: 'The leshy pilots pop out of their constructs and bow. Coach Mafika strikes the brass gong!',
      }, 25),
    ],
    creatures: [
      {
        id: 'starday-shieldbearer-1',
        compendiumId: 'strength-of-thousands-bestiary:rGZsMD3loampnRRo',
        spawnX: 9,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-starday-ribbon-1',
        name: 'Woven Bout Ribbon',
        gpValue: 1,
        description: 'A green ribbon for a first bout won.',
      },
    ],
  },

  stardayArena2: {
    id: 'sunbough-b1-starday-arena-2',
    title: 'Starday Tournament: Second Bout',
    subtitle: 'Chapter 2 · Sparring Field Construct Bout',
    description:
      'The shieldbearer returns, and this time a lean construct with curved wooden blades for hands circles in from the hedge to trip up whoever steps into the ring.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_MAPS.stardayTournament.gridWidth,
    gridHeight: SUNBOUGH_MAPS.stardayTournament.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.stardayTournament.url,
    ambientLight: 'bright',
    hasSpectators: true,
    maxHeroes: 2,
    terrainTiles: [
      { x: 3, y: 3, terrain: 'difficult', label: 'Viewing benches' },
      { x: 4, y: 3, terrain: 'difficult', label: 'Viewing benches' },
      { x: 2, y: 16, terrain: 'difficult', label: 'Practice weapon racks' },
      { x: 12, y: 10, terrain: 'difficult', label: 'Palm treeline edge' },
    ],
    pcSpawns: [
      { x: 4, y: 9 },
      { x: 4, y: 10 },
      { x: 5, y: 9 },
      { x: 5, y: 10 },
    ],
    objectives: [
      acceptSurrender({
        id: 'win-bout',
        title: 'Call for the Yield',
        level: 2,
        skills: ['athletics', 'intimidation', 'diplomacy'],
        description: 'Once the constructs are nearly spent, invite their leshy pilots to yield.',
        completionText: 'The leshy pilots pop out of their constructs and bow. Coach Mafika strikes the brass gong!',
      }, 25),
    ],
    creatures: [
      {
        id: 'starday-shieldbearer-2',
        compendiumId: 'strength-of-thousands-bestiary:rGZsMD3loampnRRo',
        spawnX: 9,
        spawnY: 9,
      },
      {
        id: 'starday-sicklehand-1',
        compendiumId: 'strength-of-thousands-bestiary:NufNRseaGG62SrjR',
        spawnX: 10,
        spawnY: 12,
      },
    ],
    lootDrops: [
      {
        id: 'loot-starday-ribbon-2',
        name: 'Woven Bout Ribbon',
        gpValue: 1,
        description: 'A gold ribbon for a second bout won.',
      },
    ],
  },

  stardayArena3: {
    id: 'sunbough-b1-starday-arena-3',
    title: 'Starday Tournament: Final Bout',
    subtitle: 'Chapter 2 · Sparring Field Construct Bout',
    description:
      'The hedge parts for the bramble champion, a towering construct with a great wooden maul, and three sicklehands fan out around it.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_MAPS.stardayTournament.gridWidth,
    gridHeight: SUNBOUGH_MAPS.stardayTournament.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.stardayTournament.url,
    ambientLight: 'bright',
    hasSpectators: true,
    maxHeroes: 2,
    terrainTiles: [
      { x: 3, y: 3, terrain: 'difficult', label: 'Viewing benches' },
      { x: 4, y: 3, terrain: 'difficult', label: 'Viewing benches' },
      { x: 2, y: 16, terrain: 'difficult', label: 'Practice weapon racks' },
      { x: 12, y: 10, terrain: 'difficult', label: 'Palm treeline edge' },
    ],
    pcSpawns: [
      { x: 4, y: 9 },
      { x: 4, y: 10 },
      { x: 5, y: 9 },
      { x: 5, y: 10 },
    ],
    objectives: [
      acceptSurrender({
        id: 'win-bout',
        title: 'Call for the Yield',
        level: 3,
        skills: ['athletics', 'intimidation', 'diplomacy'],
        description: 'Once the constructs are nearly spent, invite their leshy pilots to yield.',
        completionText: 'The leshy pilots pop out of their constructs and bow. Coach Mafika strikes the brass gong!',
      }, 25),
    ],
    creatures: [
      {
        id: 'starday-champion',
        compendiumId: 'strength-of-thousands-bestiary:LZTr8YH6JGRGc8Fz',
        spawnX: 9,
        spawnY: 9,
      },
      {
        id: 'starday-sicklehand-2',
        compendiumId: 'strength-of-thousands-bestiary:NufNRseaGG62SrjR',
        spawnX: 10,
        spawnY: 7,
      },
      {
        id: 'starday-sicklehand-3',
        compendiumId: 'strength-of-thousands-bestiary:NufNRseaGG62SrjR',
        spawnX: 10,
        spawnY: 12,
      },
      {
        id: 'starday-sicklehand-4',
        compendiumId: 'strength-of-thousands-bestiary:NufNRseaGG62SrjR',
        spawnX: 11,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-starday-onyx-dog',
        name: 'Wondrous Figurine (Onyx Dog)',
        gpValue: 34,
        description: 'The monthly tournament prize, a palm-sized hound of black stone.',
        equipmentSourceId: 'equipment:BANLXq8FhwqsDu0v',
      },
    ],
  },

  maskingHall: {
    id: 'sunbough-b1-masking-hall',
    title: 'First Masking Ceremony Ambush',
    subtitle: 'Chapter 2 Finale · Tireless Auditorium',
    description:
      'Moments after your cohort dons its freshly carved spirit masks, burrowing giant beetles and venomous centipedes erupt across the octagonal auditorium while faculty guide initiates toward the side exits.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_MAPS.auditorium.gridWidth,
    gridHeight: SUNBOUGH_MAPS.auditorium.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.auditorium.url,
    ambientLight: 'bright',
    hasSpectators: true,
    terrainTiles: [
      { x: 5, y: 11, terrain: 'difficult', label: 'Curved timber pews' },
      { x: 6, y: 11, terrain: 'difficult', label: 'Curved timber pews' },
      { x: 11, y: 11, terrain: 'difficult', label: 'Curved timber pews' },
      { x: 12, y: 11, terrain: 'difficult', label: 'Curved timber pews' },
      { x: 8, y: 18, terrain: 'difficult', label: 'Ceremonial dais steps' },
      { x: 9, y: 18, terrain: 'difficult', label: 'Ceremonial dais steps' },
    ],
    pcSpawns: [
      { x: 7, y: 17 },
      { x: 8, y: 17 },
      { x: 9, y: 17 },
      { x: 10, y: 17 },
    ],
    creatures: [
      {
        id: 'hall-goliath',
        compendiumId: 'strength-of-thousands-bestiary:TQyF26t10xdoqPWp',
        spawnX: 9,
        spawnY: 7,
      },
      {
        id: 'hall-flash-1',
        compendiumId: 'pathfinder-monster-core:E2XL2egIA3QaSDBM',
        spawnX: 6,
        spawnY: 9,
      },
      {
        id: 'hall-flash-2',
        compendiumId: 'pathfinder-monster-core:E2XL2egIA3QaSDBM',
        spawnX: 12,
        spawnY: 9,
      },
      {
        id: 'hall-cent-1',
        compendiumId: 'pathfinder-monster-core:NRBgcu0LkXXp8mtp',
        spawnX: 5,
        spawnY: 13,
      },
      {
        id: 'hall-cent-2',
        compendiumId: 'pathfinder-monster-core:NRBgcu0LkXXp8mtp',
        spawnX: 13,
        spawnY: 13,
      },
    ],
    lootDrops: [
      {
        id: 'loot-iridescent-carapace-amber-gland',
        name: 'Iridescent Carapace & Amber Gland',
        gpValue: 25,
        description: 'Rare alchemical trophy and proof the insects were driven up from below.',
      },
    ],
  },

  cavernSpring: {
    id: 'sunbough-b1-cavern-spring',
    title: 'The Droning Stairhead',
    subtitle: 'Chapter 3 · Under-Library Caverns Entry',
    description:
      'A deep drone swells from the tunnels, and two giant mining bees, whipped half mad by their gremlin drivers, burst into the timber staging room at the foot of the library stairs.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_MAPS.infestedCaverns.gridWidth,
    gridHeight: SUNBOUGH_MAPS.infestedCaverns.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.infestedCaverns.url,
    ambientLight: 'dim',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 2, y: 5, terrain: 'difficult', label: 'Stacked barrels' },
      { x: 8, y: 5, terrain: 'difficult', label: 'Supply sacks' },
    ],
    pcSpawns: [
      { x: 4, y: 3 },
      { x: 5, y: 3 },
      { x: 6, y: 3 },
      { x: 5, y: 4 },
    ],
    creatures: [
      {
        id: 'stairhead-bee-1',
        compendiumId: 'strength-of-thousands-bestiary:U6LMDSZqlzAap72K',
        spawnX: 3,
        spawnY: 5,
      },
      {
        id: 'stairhead-bee-2',
        compendiumId: 'strength-of-thousands-bestiary:U6LMDSZqlzAap72K',
        spawnX: 7,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-drowned-gremlin-ring',
        name: 'Silver Ring',
        gpValue: 40,
        description: 'Taken from the wrist of a drowned gremlin in a puddle just past the stairs.',
      },
    ],
  },

  cavernMine: {
    id: 'sunbough-b1-cavern-mine',
    title: 'The Gnawed Tunnels',
    subtitle: 'Chapter 3 · Gremlin Diggings',
    description:
      'Two gnagrifs, tunnel-chewing gremlins with teeth like chisels, are gnawing a new passage toward the campus cellars while an exhausted mining bee hides behind the spoil heap.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_MAPS.infestedCaverns.gridWidth,
    gridHeight: SUNBOUGH_MAPS.infestedCaverns.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.infestedCaverns.url,
    ambientLight: 'dim',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 12, y: 3, terrain: 'difficult', label: 'Heaped bee carapaces' },
      { x: 15, y: 3, terrain: 'difficult', label: 'Heaped bee carapaces' },
    ],
    pcSpawns: [
      { x: 13, y: 6 },
      { x: 14, y: 6 },
      { x: 13, y: 7 },
      { x: 14, y: 7 },
    ],
    creatures: [
      {
        id: 'mine-gnagrif-1',
        compendiumId: 'strength-of-thousands-bestiary:u9QNYbml4fF3htyZ',
        spawnX: 12,
        spawnY: 4,
      },
      {
        id: 'mine-gnagrif-2',
        compendiumId: 'strength-of-thousands-bestiary:u9QNYbml4fF3htyZ',
        spawnX: 15,
        spawnY: 4,
      },
      {
        id: 'mine-bee',
        compendiumId: 'strength-of-thousands-bestiary:U6LMDSZqlzAap72K',
        spawnX: 14,
        spawnY: 2,
      },
    ],
    lootDrops: [
      {
        id: 'loot-gremlin-nest-coins',
        name: 'Gremlin Nest Hoard',
        gpValue: 22,
        description: 'Coins, buttons and stolen spoons from the nests along the tunnel.',
      },
    ],
  },

  cavernOoze: {
    id: 'sunbough-b1-cavern-ooze',
    title: 'The Wrong Puddle',
    subtitle: 'Chapter 3 · Flooded Hollow',
    description:
      'Shallow pools cover the cavern floor around a pillar furred with cold brown mold. One of the pools is not water.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_MAPS.infestedCaverns.gridWidth,
    gridHeight: SUNBOUGH_MAPS.infestedCaverns.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.infestedCaverns.url,
    ambientLight: 'dim',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 8, y: 15, terrain: 'difficult', label: 'Slick stone rim' },
      { x: 3, y: 15, terrain: 'difficult', label: 'Slick stone rim' },
    ],
    pcSpawns: [
      { x: 8, y: 17 },
      { x: 9, y: 17 },
      { x: 8, y: 18 },
      { x: 9, y: 18 },
    ],
    creatures: [
      {
        id: 'puddle-gray-ooze',
        compendiumId: 'pathfinder-bestiary-2:V6OBYa51VcehPj22',
        spawnX: 7,
        spawnY: 14,
      },
    ],
    lootDrops: [
      {
        id: 'loot-ooze-etched-coins',
        name: 'Acid-Etched Coins',
        gpValue: 8,
        description: 'All that is left of somebody’s belt pouch.',
      },
    ],
  },

  cavernHive: {
    id: 'sunbough-b1-cavern-hive',
    title: 'The Honeyed Hollow',
    subtitle: 'Chapter 3 · Mining Bee Hive',
    description:
      'Three giant mining bees guard a hollow whose walls run with half-set honey. Until they are dealt with, their drone fills every tunnel.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_MAPS.infestedCaverns.gridWidth,
    gridHeight: SUNBOUGH_MAPS.infestedCaverns.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.infestedCaverns.url,
    ambientLight: 'dim',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 18, y: 5, terrain: 'difficult', label: 'Half-set honey' },
      { x: 19, y: 4, terrain: 'difficult', label: 'Half-set honey' },
      { x: 21, y: 6, terrain: 'difficult', label: 'Half-set honey' },
    ],
    pcSpawns: [
      { x: 18, y: 7 },
      { x: 17, y: 7 },
      { x: 18, y: 8 },
      { x: 19, y: 8 },
    ],
    creatures: [
      {
        id: 'hive-bee-1',
        compendiumId: 'strength-of-thousands-bestiary:U6LMDSZqlzAap72K',
        spawnX: 19,
        spawnY: 5,
      },
      {
        id: 'hive-bee-2',
        compendiumId: 'strength-of-thousands-bestiary:U6LMDSZqlzAap72K',
        spawnX: 20,
        spawnY: 6,
      },
      {
        id: 'hive-bee-3',
        compendiumId: 'strength-of-thousands-bestiary:U6LMDSZqlzAap72K',
        spawnX: 21,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-hive-honeycomb',
        name: 'Blue Honeycomb',
        gpValue: 12,
        description: 'A slab of glowing comb the campus kitchens will happily buy.',
      },
    ],
  },

  cavernWarRoom: {
    id: 'sunbough-b1-cavern-warroom',
    title: 'The Gremlin War Council',
    subtitle: 'Chapter 3 · Subterranean Hive Checkpoint',
    description:
      'Around a table heaped with stolen maps, a gnagrif foreman, a jinkin and three mitflits are arguing over which building to collapse next, while a tiny clerk hides beneath the table.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_MAPS.infestedCaverns.gridWidth,
    gridHeight: SUNBOUGH_MAPS.infestedCaverns.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.infestedCaverns.url,
    ambientLight: 'dim',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 9, y: 14, terrain: 'difficult', label: 'Timber war-table debris' },
      { x: 10, y: 14, terrain: 'difficult', label: 'Timber war-table debris' },
      { x: 13, y: 16, terrain: 'difficult', label: 'Fallen limestone rubble' },
      { x: 14, y: 16, terrain: 'difficult', label: 'Fallen limestone rubble' },
    ],
    pcSpawns: [
      { x: 9, y: 11 },
      { x: 10, y: 11 },
      { x: 11, y: 11 },
      { x: 10, y: 12 },
    ],
    creatures: [
      {
        id: 'council-gnagrif',
        compendiumId: 'strength-of-thousands-bestiary:u9QNYbml4fF3htyZ',
        spawnX: 11,
        spawnY: 15,
      },
      {
        id: 'council-jinkin',
        compendiumId: 'pathfinder-monster-core:lFDYJOIp2knQ0IRY',
        spawnX: 13,
        spawnY: 14,
      },
      {
        id: 'council-mitflit-1',
        compendiumId: 'pathfinder-monster-core:kkAllKGsVCZVGFpf',
        spawnX: 10,
        spawnY: 15,
      },
      {
        id: 'council-mitflit-2',
        compendiumId: 'pathfinder-monster-core:kkAllKGsVCZVGFpf',
        spawnX: 12,
        spawnY: 16,
      },
      {
        id: 'council-mitflit-3',
        compendiumId: 'pathfinder-monster-core:kkAllKGsVCZVGFpf',
        spawnX: 9,
        spawnY: 14,
      },
    ],
    lootDrops: [
      {
        id: 'loot-council-potency',
        name: 'Weapon Potency Rune (+1)',
        description: 'Etched on a spiked club far too heavy for the gremlin who carried it.',
        gpValue: 35,
        equipmentSourceId: 'equipment:DKWuJb2rSgiotOG7',
      },
      {
        id: 'loot-council-amber',
        name: 'Polished Amber',
        gpValue: 35,
        description: 'A lump of amber used as a paperweight.',
      },
      {
        id: 'loot-council-potion-1',
        name: 'Healing Potion (Lesser)',
        gpValue: 12,
        description: 'One of three stoppered vials hidden behind the map rack.',
        equipmentSourceId: 'equipment:e0vSAQfxhHauiAoD',
      },
      {
        id: 'loot-council-potion-2',
        name: 'Healing Potion (Lesser)',
        gpValue: 12,
        description: 'One of three stoppered vials hidden behind the map rack.',
        equipmentSourceId: 'equipment:e0vSAQfxhHauiAoD',
      },
      {
        id: 'loot-council-potion-3',
        name: 'Healing Potion (Lesser)',
        gpValue: 12,
        description: 'One of three stoppered vials hidden behind the map rack.',
        equipmentSourceId: 'equipment:e0vSAQfxhHauiAoD',
      },
    ],
  },

  cavernBeastmaster: {
    id: 'sunbough-b1-cavern-beastmaster',
    title: 'The Beast-Driver’s Den',
    subtitle: 'Chapter 3 · Vermin Pens',
    description:
      'Urbel, the gremlin who whips the giant insects into line, sits astride a crate beside his half-starved tsetse fly. The fly hates him more than it hates you.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_MAPS.infestedCaverns.gridWidth,
    gridHeight: SUNBOUGH_MAPS.infestedCaverns.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.infestedCaverns.url,
    ambientLight: 'dim',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 3, y: 28, terrain: 'difficult', label: 'Splintered crates' },
      { x: 5, y: 28, terrain: 'difficult', label: 'Sacks and crates' },
    ],
    pcSpawns: [
      { x: 5, y: 25 },
      { x: 6, y: 25 },
      { x: 5, y: 24 },
      { x: 6, y: 24 },
    ],
    creatures: [
      {
        id: 'pens-urbel',
        compendiumId: 'strength-of-thousands-bestiary:FlnxHvFneYttMJ7y',
        name: 'Urbel the Beast-Driver',
        spawnX: 4,
        spawnY: 27,
      },
      {
        id: 'pens-tsetse',
        compendiumId: 'strength-of-thousands-bestiary:CUkPnLXw1H0e5NMe',
        spawnX: 5,
        spawnY: 27,
      },
    ],
    lootDrops: [
      {
        id: 'loot-urbel-potency',
        name: 'Weapon Potency Rune (+1)',
        description: 'Etched on the head of Urbel’s pick.',
        gpValue: 35,
        equipmentSourceId: 'equipment:DKWuJb2rSgiotOG7',
      },
      {
        id: 'loot-urbel-striking',
        name: 'Striking Rune',
        description: 'Etched beside the first rune on Urbel’s pick.',
        gpValue: 65,
        equipmentSourceId: 'equipment:DxCuJKynlnMQZHgp',
      },
      {
        id: 'loot-urbel-pouch',
        name: 'Spacious Pouch (Type I)',
        gpValue: 75,
        description: 'Urbel’s whole larder was stuffed inside.',
        equipmentSourceId: 'equipment:jaEEvuQ32GjAa8jy',
      },
      {
        id: 'loot-urbel-beak',
        name: 'Bloodseeker Beak',
        gpValue: 20,
        description: 'Worn on a cord around Urbel’s neck.',
        equipmentSourceId: 'equipment:k6D64EAjcKMf8NZB',
      },
    ],
  },

  cavernSanctum: {
    id: 'sunbough-b1-cavern-sanctum',
    title: 'Sanctum of the Basalt Shade',
    subtitle: 'Chapter 3 Climax · Furnished Stone Chamber',
    description:
      'In a furnished vault at the end of the caverns, the embittered earth-shaper known as the Basalt Shade steps out of the rock wall itself while two jinkin lookouts slink in from the corners.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_MAPS.infestedCaverns.gridWidth,
    gridHeight: SUNBOUGH_MAPS.infestedCaverns.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.infestedCaverns.url,
    ambientLight: 'dim',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 14, y: 27, terrain: 'difficult', label: 'Carved study table' },
      { x: 15, y: 27, terrain: 'difficult', label: 'Carved study table' },
      { x: 18, y: 25, terrain: 'difficult', label: 'Stone washbasin & rug' },
      { x: 16, y: 29, terrain: 'difficult', label: 'Cracked basalt pillar' },
    ],
    pcSpawns: [
      { x: 11, y: 25 },
      { x: 11, y: 26 },
      { x: 12, y: 25 },
      { x: 12, y: 26 },
    ],
    creatures: [
      {
        id: 'sanctum-basalt-shade',
        compendiumId: 'strength-of-thousands-bestiary:caOhluoshxMJwGoE',
        name: 'The Basalt Shade',
        spawnX: 17,
        spawnY: 27,
      },
      {
        id: 'sanctum-jinkin-1',
        compendiumId: 'pathfinder-monster-core:lFDYJOIp2knQ0IRY',
        spawnX: 14,
        spawnY: 29,
      },
      {
        id: 'sanctum-jinkin-2',
        compendiumId: 'pathfinder-monster-core:lFDYJOIp2knQ0IRY',
        spawnX: 18,
        spawnY: 29,
      },
    ],
    lootDrops: [
      {
        id: 'loot-sanctum-hare-mask',
        name: 'Mask of Mercy',
        description: 'A cedar hare mask, mended many times over by somebody who could not throw it away.',
        gpValue: 100,
        equipmentSourceId: 'equipment:NUEwFlFb7RJnLD4w',
      },
      {
        id: 'loot-rhinoceros-mask',
        name: 'Rhinoceros Mask',
        gpValue: 90,
        description: 'Horned and scowling, it hung over the vault door.',
        equipmentSourceId: 'equipment:UNOHV2dnRphyNJFw',
      },
      {
        id: 'loot-sanctum-rug',
        name: 'Fine Hide Rug',
        gpValue: 30,
        description: 'Heavy, warm and worth carrying out.',
      },
    ],
  },

  welcomeGriffons: {
    id: 'sunbough-b1-welcome-griffons',
    title: 'Welcome Walk Griffon Defense',
    subtitle: 'Chapter 3 Finale · Allied Campus Battle',
    description:
      'Three starving griffons dive onto the stepped mosaic plaza of Welcome Walk as visiting diplomats arrive. Faculty mentors and allied seekers fight shoulder to shoulder with your cohort.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Extreme',
    gridWidth: SUNBOUGH_MAPS.welcomeWalk.gridWidth,
    gridHeight: SUNBOUGH_MAPS.welcomeWalk.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.welcomeWalk.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 7, y: 3, terrain: 'difficult', label: 'Carved plaza pillar' },
      { x: 10, y: 3, terrain: 'difficult', label: 'Carved plaza pillar' },
      { x: 13, y: 3, terrain: 'difficult', label: 'Carved plaza pillar' },
      { x: 7, y: 10, terrain: 'difficult', label: 'Carved plaza pillar' },
      { x: 10, y: 10, terrain: 'difficult', label: 'Carved plaza pillar' },
      { x: 13, y: 10, terrain: 'difficult', label: 'Carved plaza pillar' },
    ],
    pcSpawns: [
      { x: 3, y: 5 },
      { x: 3, y: 6 },
      { x: 3, y: 7 },
      { x: 3, y: 8 },
      { x: 2, y: 5 },
      { x: 2, y: 6 },
      { x: 2, y: 7 },
      { x: 2, y: 8 },
    ],
    creatures: [
      {
        id: 'plaza-griffon-1',
        compendiumId: 'pathfinder-monster-core:gWgMg7cARqOe82O6',
        spawnX: 16,
        spawnY: 4,
      },
      {
        id: 'plaza-griffon-2',
        compendiumId: 'pathfinder-monster-core:gWgMg7cARqOe82O6',
        spawnX: 16,
        spawnY: 7,
      },
      {
        id: 'plaza-griffon-3',
        compendiumId: 'pathfinder-monster-core:gWgMg7cARqOe82O6',
        spawnX: 16,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-envoy-scarf',
        name: 'Dancing Scarf',
        description: 'A long silk scarf, given by the grateful envoys, that never quite hangs still.',
        gpValue: 60,
        equipmentSourceId: 'equipment:Epc1e1Q9M9bcwOR0',
      },
      {
        id: 'loot-collegium-commendation-medallion',
        name: 'Collegium Commendation Medallion',
        gpValue: 40,
        description: 'Awarded by the Council of Five Houses for defending Welcome Walk.',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const SUNBOUGH_BOOK1_ENCOUNTER_MAP: {
  readonly [K in keyof typeof RAW_SUNBOUGH_BOOK1_ENCOUNTER_MAP]: AdventurePathEncounterSpec;
} = Object.fromEntries(
  Object.entries(RAW_SUNBOUGH_BOOK1_ENCOUNTER_MAP).map(([key, spec]) => [
    key,
    enrichSunboughEncounterTerrain(spec),
  ]),
) as unknown as {
  readonly [K in keyof typeof RAW_SUNBOUGH_BOOK1_ENCOUNTER_MAP]: AdventurePathEncounterSpec;
};

export const SUNBOUGH_BOOK1_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  SUNBOUGH_BOOK1_ENCOUNTER_MAP,
);
