import { acceptSurrender, calmFoes } from './fightObjectives';
import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { SUNBOUGH_MAPS } from './maps';

/**
 * Single source of truth for all Book 1 tactical encounters in
 * Canopy of a Thousand Voices. Every spec uses pinned Foundry Monster Core IDs
 * and exact grid dimensions matching the bundled VTT battlemaps in SUNBOUGH_MAPS.
 */
export const SUNBOUGH_BOOK1_ENCOUNTER_MAP = {
  dormBath: {
    id: 'sunbough-b1-dorm-bath',
    title: 'East Bathhouse Skirmish',
    subtitle: 'Chapter 1 · Spire Dormitory Orientation',
    description:
      'Steamy mosaic tiles hide an oversized hunting spider and a giant centipede that slipped into the eastern bathhouse through the drain grate.',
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
    creatures: [
      {
        id: 'dorm-hunting-spider',
        compendiumId: 'pathfinder-monster-core:A4VgQIHsqJKssQOM',
        spawnX: 28,
        spawnY: 5,
      },
      {
        id: 'dorm-centipede',
        compendiumId: 'pathfinder-monster-core:NRBgcu0LkXXp8mtp',
        spawnX: 29,
        spawnY: 7,
      },
    ],
    lootDrops: [
      {
        id: 'loot-minor-antidote-vial',
        name: 'Minor Antidote Vial',
        gpValue: 3,
        description: 'Recovered from the bathhouse emergency shelf after driving out the vermin.',
      },
    ],
  },

  storageBarn: {
    id: 'sunbough-b1-storage-barn',
    title: 'Storage Barn Gremlins',
    subtitle: 'Chapter 1 · Sunstorm Wardens Perquisite',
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
        compendiumId: 'pathfinder-monster-core:aeOzCBpwnUVcpqxI',
        spawnX: 4,
        spawnY: 2,
      },
      {
        id: 'barn-pug-2',
        compendiumId: 'pathfinder-monster-core:aeOzCBpwnUVcpqxI',
        spawnX: 9,
        spawnY: 2,
      },
      {
        id: 'barn-pug-3',
        compendiumId: 'pathfinder-monster-core:aeOzCBpwnUVcpqxI',
        spawnX: 8,
        spawnY: 12,
      },
      {
        id: 'barn-pug-4',
        compendiumId: 'pathfinder-monster-core:aeOzCBpwnUVcpqxI',
        spawnX: 3,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-tarnished-silver-handbell',
        name: 'Tarnished Silver Handbell',
        gpValue: 4,
        description: 'A Sunbough watch-bell the gremlins tried to bury under grain sacks.',
      },
    ],
  },

  scarletClearing: {
    id: 'sunbough-b1-scarlet-clearing',
    title: 'Scarlet Cap Clearing',
    subtitle: 'Chapter 1 · Cascade Weavers Perquisite',
    description:
      'Beneath the sprawling roots of the grove’s central banyan, a territorial fungal guardian rises from rings of scarlet-capped mushrooms as your cohort harvests ritual oil.',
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
        compendiumId: 'pathfinder-monster-core-2:jWsHDhzrIOqOp29p',
        template: 'weak',
        spawnX: 7,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-vial-of-scarlet-cap-ritual-oil',
        name: 'Vial of Scarlet-Cap Ritual Oil',
        gpValue: 12,
        description: 'Luminous botanical oil prized by Cascade Weaver alchemists.',
      },
    ],
  },

  introCeremony: {
    id: 'sunbough-b1-intro-ceremony',
    title: 'Sabotage on the Keyhole Dais',
    subtitle: 'Chapter 1 Finale · Introduction Ceremony',
    description:
      'As initiates step onto the sunburst mosaic terrace to swear their first-year pledge, a sneering jinkin saboteur and two mitflit accomplices burst from behind the low curved stone wall to ruin the ceremony.',
    intendedPartyLevel: 1,
    expectedSeverity: 'Moderate',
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
    creatures: [
      {
        id: 'ceremony-jinkin-lead',
        compendiumId: 'pathfinder-monster-core:lFDYJOIp2knQ0IRY',
        spawnX: 6,
        spawnY: 5,
      },
      {
        id: 'ceremony-mitflit-1',
        compendiumId: 'pathfinder-monster-core:kkAllKGsVCZVGFpf',
        spawnX: 3,
        spawnY: 6,
      },
      {
        id: 'ceremony-mitflit-2',
        compendiumId: 'pathfinder-monster-core:kkAllKGsVCZVGFpf',
        spawnX: 8,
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
      'Giant centipedes spill from beneath the warm brick baking oven and overturned produce crates, threatening the midday stew cauldrons.',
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
        id: 'kitchen-cent-1',
        compendiumId: 'pathfinder-monster-core:NRBgcu0LkXXp8mtp',
        spawnX: 3,
        spawnY: 3,
      },
      {
        id: 'kitchen-cent-2',
        compendiumId: 'pathfinder-monster-core:NRBgcu0LkXXp8mtp',
        spawnX: 4,
        spawnY: 4,
      },
      {
        id: 'kitchen-cent-3',
        compendiumId: 'pathfinder-monster-core:NRBgcu0LkXXp8mtp',
        spawnX: 3,
        spawnY: 11,
      },
      {
        id: 'kitchen-cent-4',
        compendiumId: 'pathfinder-monster-core:NRBgcu0LkXXp8mtp',
        spawnX: 5,
        spawnY: 12,
      },
    ],
    lootDrops: [
      {
        id: 'loot-spiced-ginger-honey-elixirs-2',
        name: 'Spiced Ginger & Honey Elixirs (2)',
        gpValue: 10,
        description: 'Gratefully gifted by the dining hall cooks for saving the noon meal.',
      },
    ],
  },

  libraryRaiders: {
    id: 'sunbough-b1-library-raiders',
    title: 'Tree-Stump Library Book-Raiders',
    subtitle: 'Chapter 2 · After-Hours Archive Ambush',
    description:
      'Gremlins have crept up from a hollow root beneath the Tree-Stump Library, shredding botanical folios around the curved central book stacks.',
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
    creatures: [
      {
        id: 'library-jinkin-1',
        compendiumId: 'pathfinder-monster-core:lFDYJOIp2knQ0IRY',
        spawnX: 9,
        spawnY: 5,
      },
      {
        id: 'library-jinkin-2',
        compendiumId: 'pathfinder-monster-core:lFDYJOIp2knQ0IRY',
        spawnX: 15,
        spawnY: 5,
      },
      {
        id: 'library-pugwampi-1',
        compendiumId: 'pathfinder-monster-core:aeOzCBpwnUVcpqxI',
        spawnX: 12,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-torn-subterranean-survey-sketch',
        name: 'Torn Subterranean Survey Sketch',
        gpValue: 14,
        description: 'A charcoal map scrap hinting at old flooded cellars beneath the archives.',
      },
    ],
  },

  stardayArena: {
    id: 'sunbough-b1-starday-arena',
    title: 'Starday Sparring Exhibition',
    subtitle: 'Chapter 2 · Sparring Field Construct Bout',
    description:
      'Coach Mafika rings the brass gong for the Starday exhibition! Face a cedarwood sparring construct and a leshy-piloted arcane poppet across the chalked rings while classmates cheer from the northwest benches.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_MAPS.stardayTournament.gridWidth,
    gridHeight: SUNBOUGH_MAPS.stardayTournament.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.stardayTournament.url,
    ambientLight: 'bright',
    hasSpectators: true,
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
        title: 'Win the Bout on Points',
        level: 2,
        skills: ['athletics', 'performance'],
        description: 'Once your rivals are flagging, a clean finish ends the exhibition without further blows.',
        completionText: 'Coach Mafika strikes the brass gong. The bout is yours, and nobody is seriously hurt!',
      }),
    ],
    creatures: [
      {
        id: 'starday-cedar-construct',
        compendiumId: 'pathfinder-monster-core:CFlx1tkRxKC9qAC7',
        spawnX: 9,
        spawnY: 9,
      },
      {
        id: 'starday-poppet-caster',
        compendiumId: 'pathfinder-monster-core-2:Hc3WmoUIoGTKttiP',
        spawnX: 10,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-starday-laurel-ribbon-prize-purse',
        name: 'Starday Laurel Ribbon & Prize Purse',
        gpValue: 20,
        description: 'Woven gold-and-emerald ribbon honoring victory in the Sparring Field.',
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
        compendiumId: 'pathfinder-monster-core:MkupNnMKqDBElhhp',
        template: 'weak',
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
    title: 'Glowing Underground Spring',
    subtitle: 'Chapter 3 · Under-Library Caverns Entry',
    description:
      'Descending from the timber basement beneath the Tree-Stump Library, your cohort enters a red-clay chamber lit by a luminous subterranean spring where two giant ants guard freshly chewed supply crates.',
    intendedPartyLevel: 3,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_MAPS.infestedCaverns.gridWidth,
    gridHeight: SUNBOUGH_MAPS.infestedCaverns.gridHeight,
    backgroundMapUrl: SUNBOUGH_MAPS.infestedCaverns.url,
    ambientLight: 'dim',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 6, y: 7, terrain: 'difficult', label: 'Glowing underground spring' },
      { x: 7, y: 7, terrain: 'difficult', label: 'Glowing underground spring' },
      { x: 6, y: 8, terrain: 'difficult', label: 'Glowing underground spring' },
      { x: 7, y: 8, terrain: 'difficult', label: 'Glowing underground spring' },
      { x: 3, y: 6, terrain: 'difficult', label: 'Slick red-clay ledge' },
    ],
    pcSpawns: [
      { x: 4, y: 3 },
      { x: 5, y: 3 },
      { x: 6, y: 3 },
      { x: 5, y: 4 },
    ],
    creatures: [
      {
        id: 'cavern-ant-1',
        compendiumId: 'pathfinder-monster-core:mEZUTqNIgu0ASApu',
        spawnX: 6,
        spawnY: 10,
      },
      {
        id: 'cavern-ant-2',
        compendiumId: 'pathfinder-monster-core:mEZUTqNIgu0ASApu',
        spawnX: 9,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-sealed-sunbough-archive-satchel',
        name: 'Sealed Sunbough Archive Satchel',
        gpValue: 18,
        description: 'Stolen college ink flasks and an engraved copper vault key.',
      },
    ],
  },

  cavernWarRoom: {
    id: 'sunbough-b1-cavern-warroom',
    title: 'Timber War Room & Central Clay Galleries',
    subtitle: 'Chapter 3 · Subterranean Hive Checkpoint',
    description:
      'Beyond the timber war room where the saboteur mapped the campus foundations, a buzzing giant wasp and an armored cavern scorpion defend the central red-clay crossroads.',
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
        id: 'cavern-wasp-1',
        compendiumId: 'pathfinder-monster-core:6aaBmiOgqZ5h2IhW',
        spawnX: 11,
        spawnY: 17,
      },
      {
        id: 'cavern-scorpion-1',
        compendiumId: 'pathfinder-monster-core:BWm17BRQYGMLqtNe',
        spawnX: 14,
        spawnY: 18,
      },
    ],
    lootDrops: [
      {
        id: 'loot-annotated-campus-foundation-ledger',
        name: 'Annotated Campus Foundation Ledger',
        gpValue: 24,
        description: 'Detailed notes exposing every hidden breach beneath Tireless Auditorium and Spire Dormitory.',
      },
    ],
  },

  cavernSanctum: {
    id: 'sunbough-b1-cavern-sanctum',
    title: 'Sanctum of the Basalt Shade',
    subtitle: 'Chapter 3 Climax · Furnished Stone Chamber',
    description:
      'Inside the furnished limestone vault at the southeastern end of the caverns, the embittered earth-shaping mastermind—the Basalt Shade—commands a burrowing sod hound to collapse the tunnels around your cohort.',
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
        compendiumId: 'pathfinder-monster-core:nEB0UekUmP5L8Tj8',
        spawnX: 17,
        spawnY: 27,
      },
      {
        id: 'sanctum-sod-hound',
        compendiumId: 'pathfinder-monster-core:VQPzDz3xnCQGFOGL',
        spawnX: 15,
        spawnY: 26,
      },
    ],
    lootDrops: [
      {
        id: 'loot-earth-shapers-basalt-signet-spellbook',
        name: 'Earth-Shaper’s Basalt Signet & Spellbook',
        gpValue: 45,
        description: 'A runed stone signet and treatise on subterranean earth magic recovered from the mastermind’s desk.',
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
        id: 'loot-collegium-commendation-medallion',
        name: 'Collegium Commendation Medallion',
        gpValue: 40,
        description: 'Awarded by the Council of Five Houses for defending Welcome Walk.',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const SUNBOUGH_BOOK1_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  SUNBOUGH_BOOK1_ENCOUNTER_MAP,
);
