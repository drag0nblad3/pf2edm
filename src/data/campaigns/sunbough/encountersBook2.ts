import { acceptSurrender, calmFoes } from './fightObjectives';
import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { SUNBOUGH_BOOK2_MAPS } from './maps';
import { enrichSunboughEncounterTerrain } from './mapTerrain';

/**
 * Single source of truth for all 23 Book 2 tactical encounters in
 * Canopy of a Thousand Voices (Book 2: Voices on the Monsoon Wind, Levels 4–7).
 * Every spec uses verified pinned Foundry Monster Core / NPC Core creature IDs,
 * exact PF2e XP threat math, and calibrated coordinates matching the 10 uploaded
 * Book 2 VTT maps in SUNBOUGH_BOOK2_MAPS.
 */
const RAW_SUNBOUGH_BOOK2_ENCOUNTER_MAP = {
  // ── SESSION 4 · CHAPTER 1: THE LEARNED ONE RETURNS (LEVEL 4) ─────────────

  terracottaSentinels: {
    id: 'sunbough-b2-terracotta-sentinels',
    title: 'The Clay Guardian of the Kiln Annex',
    subtitle: 'Book 2, Chapter 1 · Old Storeroom Courtyard',
    description:
      'One of the two old clay guardians beside the storeroom stairs grinds upright, shakes off its dust and raises its sword. Vela, Koro and Sani shout advice about its animating magic from a safe distance.',
    intendedPartyLevel: 4,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.storeroomWing.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.storeroomWing.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.storeroomWing.url,
    ambientLight: 'bright',
    hasSpectators: true,
    terrainTiles: [
      { x: 16, y: 11, terrain: 'difficult', label: 'West flaming brazier' },
      { x: 21, y: 11, terrain: 'difficult', label: 'East flaming brazier' },
      { x: 18, y: 8, terrain: 'difficult', label: 'Stone laboratory stairs' },
      { x: 19, y: 8, terrain: 'difficult', label: 'Stone laboratory stairs' },
      { x: 10, y: 15, terrain: 'difficult', label: 'Botanical planter bed' },
    ],
    pcSpawns: [
      { x: 14, y: 14 },
      { x: 15, y: 14 },
      { x: 16, y: 14 },
      { x: 17, y: 14 },
    ],
    creatures: [
      {
        id: 'b2-terracotta-1',
        compendiumId: 'pathfinder-bestiary-3:ULfACJrDBnZLNBKj',
        spawnX: 15,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-terracotta-glaze',
        name: 'Runed Terracotta Kiln-Shard',
        gpValue: 28,
        description: 'Warm red-clay sigil etched with an older Magaambya animation ward that someone hastily altered.',
      },
    ],
  },

  storeroomCoilSpies: {
    id: 'sunbough-b2-storeroom-spies',
    title: 'Unmasked Coil Spies in the Urn Hall',
    subtitle: 'Book 2, Chapter 1 · Old Storeroom Wing',
    description:
      'Exposed by discrepancies in their student cover stories, two disguised serpentfolk Coil Spies hiss and shed their campus robes amid stacked amphorae and dust-choked storage jars.',
    intendedPartyLevel: 4,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.storeroomWing.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.storeroomWing.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.storeroomWing.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 8, y: 5, terrain: 'difficult', label: 'Clustered ceramic amphorae' },
      { x: 11, y: 5, terrain: 'difficult', label: 'Clustered ceramic amphorae' },
      { x: 8, y: 8, terrain: 'difficult', label: 'Stacked pottery urns' },
      { x: 11, y: 8, terrain: 'difficult', label: 'Stacked pottery urns' },
    ],
    pcSpawns: [
      { x: 9, y: 11 },
      { x: 10, y: 11 },
      { x: 9, y: 10 },
      { x: 10, y: 10 },
    ],
    creatures: [
      {
        id: 'b2-coil-spy-1',
        compendiumId: 'pathfinder-monster-core:y2w2jjs2O3gP0H5v',
        spawnX: 9,
        spawnY: 6,
      },
      {
        id: 'b2-coil-spy-2',
        compendiumId: 'pathfinder-monster-core:y2w2jjs2O3gP0H5v',
        spawnX: 10,
        spawnY: 7,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-spy-seals',
        name: 'Emerald Serpent-Knot Wax Stamp & Forged Student Passes',
        gpValue: 45,
        description: 'Matches the wax seal from Maren Stonevein’s letter—confirming serpentfolk agents have infiltrated campus.',
      },
    ],
  },

  woodConstruct: {
    id: 'sunbough-b2-wood-construct',
    title: 'The Scowling Woodpile',
    subtitle: 'Book 2, Chapter 1 · Old Storeroom Wing',
    description:
      'What looked like a heap of carved lumber climbs to its feet: broad wooden feet, muscled wooden arms and a beautifully carved scowl.',
    intendedPartyLevel: 4,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.storeroomWing.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.storeroomWing.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.storeroomWing.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 3, y: 5, terrain: 'difficult', label: 'Stacked cedar planks' },
      { x: 5, y: 5, terrain: 'difficult', label: 'Stacked cedar planks' },
      { x: 3, y: 7, terrain: 'difficult', label: 'Lumber pile' },
      { x: 5, y: 7, terrain: 'difficult', label: 'Lumber pile' },
    ],
    pcSpawns: [
      { x: 8, y: 6 },
      { x: 8, y: 7 },
      { x: 7, y: 6 },
      { x: 7, y: 7 },
    ],
    creatures: [
      {
        id: 'b2-wood-construct-1',
        compendiumId: 'pathfinder-bestiary-2:7UBCht1tQfeba2Ih',
        name: 'Scowling Wood Golem',
        spawnX: 3,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-wood-construct-sneaky-key',
        name: 'Sneaky Key',
        gpValue: 22,
        description: 'Half buried in a crate of dead reagents.',
        equipmentSourceId: 'equipment:1v1OK06JxdXn6MP4',
      },
      {
        id: 'loot-b2-wood-construct-feather-step-stone',
        name: 'Feather Step Stone',
        gpValue: 8,
        description: 'A river pebble as light as down.',
        equipmentSourceId: 'equipment:0CNSvLpeSM4aIfPJ',
      },
      {
        id: 'loot-b2-wood-construct-feather-step-stone-2',
        name: 'Feather Step Stone',
        gpValue: 8,
        description: 'A second pebble, floating just above the shelf.',
        equipmentSourceId: 'equipment:0CNSvLpeSM4aIfPJ',
      },
      {
        id: 'loot-b2-wood-construct-rhino-hide-brooch',
        name: 'Rhino Hide Brooch',
        gpValue: 28,
        description: 'A palm-sized square of grey hide on a pin.',
        equipmentSourceId: 'equipment:D2h1E7fXsQfyjFcv',
      },
      {
        id: 'loot-b2-carvers-mark',
        name: 'Cedar Joint Stamped with a Halfling Artisan’s Sun-Chisel',
        gpValue: 35,
        description: 'Distinctive craftsman’s stamp traceable later to Woodcarver Gona’s workshop in Nantambu.',
      },
    ],
  },

  sanctumVipers: {
    id: 'sunbough-b2-sanctum-vipers',
    title: 'Guardians of the Hidden Acid Lab',
    subtitle: 'Book 2, Chapter 1 · Old Storeroom North Wing',
    description:
      'Coiled near the murdered serpentfolk assistant outside the north workshop, a hooded Emperor Cobra and a Giant Viper flare defensively—though sharp naturalists can soothe or feed them without bloodshed.',
    intendedPartyLevel: 4,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.storeroomWing.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.storeroomWing.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.storeroomWing.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 4, y: 2, terrain: 'difficult', label: 'Alchemical workbench' },
      { x: 5, y: 2, terrain: 'difficult', label: 'Alchemical workbench' },
      { x: 2, y: 3, terrain: 'difficult', label: 'Acid-neutralizing solvent jars' },
    ],
    pcSpawns: [
      { x: 8, y: 4 },
      { x: 9, y: 4 },
      { x: 8, y: 3 },
      { x: 9, y: 3 },
    ],
    objectives: [
      calmFoes({
        id: 'soothe-vipers',
        title: 'Soothe the Serpents',
        level: 5,
        skills: ['nature', 'survival'],
        description: 'Calm or feed the snakes instead of killing them.',
        completionText: 'The cobra lowers its hood and both serpents glide away into the shade.',
      }),
    ],
    creatures: [
      {
        id: 'b2-lab-cobra-1',
        compendiumId: 'pathfinder-monster-core-2:pzCgOvNPish9QlTC',
        spawnX: 3,
        spawnY: 3,
      },
      {
        id: 'b2-lab-cobra-2',
        compendiumId: 'pathfinder-monster-core:AJ5LuNMVPLCydryP',
        spawnX: 4,
        spawnY: 1,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-sanctum-vipers-elixir-of-life-lesser',
        name: 'Elixir of Life (Lesser)',
        gpValue: 30,
        description: 'The only bottle on the shelf that has not gone cloudy.',
        equipmentSourceId: 'equipment:TZUskLT7yvP7N2co',
      },
      {
        id: 'loot-b2-sanctum-vipers-striking',
        name: 'Striking',
        gpValue: 65,
        description: 'A runestone nobody had noticed on the supply shelf.',
        equipmentSourceId: 'equipment:DxCuJKynlnMQZHgp',
      },
      {
        id: 'loot-b2-acid-notes',
        name: 'Formic Acid Sample & Neutralizing Solvent Flasks (2)',
        gpValue: 40,
        description: 'Evidence that infiltrators were extracting caustic insect-acid right next door to Instructor Koride’s domed lab.',
      },
    ],
  },

  menagerieTigers: {
    id: 'sunbough-b2-menagerie-tigers',
    title: 'Escaped Menagerie Tigers',
    subtitle: 'Book 2, Chapter 1 · Mada’s Wondrous Menagerie',
    description:
      'Saboteurs popped the latch on the northwest enclosure! Two terrified, snarling tigers pace between the watering trough and keeper shed—subduing them nonlethally wins Mada’s lasting respect.',
    intendedPartyLevel: 4,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.animalLot.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.animalLot.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.animalLot.url,
    ambientLight: 'bright',
    naturalRegion: 'plains',
    terrainTiles: [
      { x: 9, y: 4, terrain: 'difficult', label: 'Red-tiled keeper shed' },
      { x: 4, y: 7, terrain: 'difficult', label: 'Stone water trough' },
      { x: 3, y: 10, terrain: 'difficult', label: 'Timber hitching rail' },
    ],
    pcSpawns: [
      { x: 10, y: 10 },
      { x: 11, y: 10 },
      { x: 10, y: 11 },
      { x: 11, y: 11 },
    ],
    objectives: [
      acceptSurrender({
        id: 'pen-tigers',
        title: 'Herd the Tigers Home',
        level: 4,
        skills: ['nature', 'athletics'],
        description: 'Once the tigers tire, coax or wrestle them back into their enclosure.',
        completionText: 'Panting, the tigers pad back into their pen, and Mada latches the gate behind them.',
      }),
    ],
    creatures: [
      {
        id: 'b2-menagerie-tiger-1',
        compendiumId: 'pathfinder-monster-core:JGwKk83oX4gTGlqe',
        spawnX: 4,
        spawnY: 5,
      },
      {
        id: 'b2-menagerie-tiger-2',
        compendiumId: 'pathfinder-monster-core:JGwKk83oX4gTGlqe',
        spawnX: 7,
        spawnY: 7,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-menagerie-tigers-cheetah-s-elixir-moderate',
        name: 'Cheetah’s Elixir (Moderate)',
        gpValue: 25,
        description: 'Mada presses this on you once the pens are latched.',
        equipmentSourceId: 'equipment:AqLxu3ir4UGzdOaz',
      },
      {
        id: 'loot-b2-tiger-collar',
        name: 'Mada’s Calming Incense Pellets (2)',
        gpValue: 24,
        description: 'Aromatic beast-handling pellets dropped beside the broken northwest cage latch.',
      },
    ],
  },

  menagerieBasilisk: {
    id: 'sunbough-b2-menagerie-basilisk',
    title: 'Loose Basilisk in the East Pen',
    subtitle: 'Book 2, Chapter 1 · Mada’s Wondrous Menagerie',
    description:
      'A heavy-scaled basilisk lumbers out of the eastern circular enclosure, its pale gaze threatening to turn caretakers to stone. A polished mirror-shield and vials of preserved basilisk blood hang inside the nearby keeper shed!',
    intendedPartyLevel: 4,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK2_MAPS.animalLot.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.animalLot.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.animalLot.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 19, y: 9, terrain: 'difficult', label: 'Stone planter bed' },
      { x: 22, y: 8, terrain: 'difficult', label: 'Hitching post & trough' },
      { x: 26, y: 8, terrain: 'difficult', label: 'Hitching post & trough' },
    ],
    pcSpawns: [
      { x: 17, y: 9 },
      { x: 17, y: 10 },
      { x: 18, y: 9 },
      { x: 18, y: 10 },
    ],
    creatures: [
      {
        id: 'b2-menagerie-basilisk',
        compendiumId: 'pathfinder-monster-core:mX47c0W9rizbmMBM',
        spawnX: 24,
        spawnY: 8,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-basilisk-blood',
        name: 'Preserved Basilisk-Blood Antidote & Mirror Buckler',
        gpValue: 45,
        description: 'Emergency anti-petrification kit kept by Mada for basilisk husbandry.',
      },
    ],
  },

  menagerieStormBeast: {
    id: 'sunbough-b2-menagerie-stormbeast',
    title: 'The Storm-Beast That Fell from the Sky',
    subtitle: 'Book 2, Chapter 1 · Mada’s Southeast Enclosure',
    description:
      'The rarest animal in the yard has left its cage and gone up into the trees to the south. The metal bars it leapt from still hum with its charge, and it has seen you.',
    intendedPartyLevel: 4,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.animalLot.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.animalLot.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.animalLot.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 21, y: 16, terrain: 'difficult', label: 'Southeast keeper shed' },
      { x: 24, y: 14, terrain: 'difficult', label: 'Boulder cluster' },
      { x: 26, y: 16, terrain: 'difficult', label: 'Watering trough' },
    ],
    pcSpawns: [
      { x: 17, y: 14 },
      { x: 18, y: 14 },
      { x: 17, y: 15 },
      { x: 18, y: 15 },
    ],
    creatures: [
      {
        id: 'b2-storm-beast-1',
        compendiumId: 'strength-of-thousands-bestiary:AYHh9p9ZJFM0ELK1',
        name: 'Storm-Beast',
        spawnX: 24,
        spawnY: 15,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-frogkin-pick',
        name: 'Frog-Kin Extended Brass Lockpick & Menagerie Voucher',
        gpValue: 50,
        description: 'A distinctive long-handled burglar’s pick sized for webbed hands—pointing straight to Nantambu’s Swamp Queen.',
      },
    ],
  },

  // ── SESSION 5 · CHAPTER 2A: SERVICE TO KAFIRA (LEVEL 5) ──────────────────

  rethorGangShack: {
    id: 'sunbough-b2-rethor-shack',
    title: 'Rethor’s Locked Office',
    subtitle: 'Book 2, Chapter 2A · Busker Woes',
    description:
      'Rethor hears the door go and overturns his table. He is sure the Marsh Queen has sent you to be rid of him, so he will not hear a word about surrender.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.rethsShack.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.rethsShack.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.rethsShack.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 6, y: 5, terrain: 'difficult', label: 'Central stone firepit' },
      { x: 7, y: 5, terrain: 'difficult', label: 'Central stone firepit' },
      { x: 9, y: 5, terrain: 'difficult', label: 'Eastern dining table' },
      { x: 7, y: 8, terrain: 'difficult', label: 'Workbench & stacked logs' },
    ],
    pcSpawns: [
      { x: 5, y: 13 },
      { x: 6, y: 13 },
      { x: 5, y: 12 },
      { x: 6, y: 12 },
    ],
    creatures: [
      {
        id: 'b2-rethor-brute-1',
        compendiumId: 'strength-of-thousands-bestiary:ooMCMjhvmIsOghH1',
        name: 'Rethor',
        spawnX: 6,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-rethor-gang-shack-weapon-potency-1',
        name: 'Weapon Potency (+1)',
        gpValue: 35,
        description: 'Etched on the stock of Rethor’s hand crossbow.',
        equipmentSourceId: 'equipment:DKWuJb2rSgiotOG7',
      },
      {
        id: 'loot-b2-rethor-gang-shack-maestro-s-instrument-lesser',
        name: 'Maestro’s Instrument (Lesser)',
        gpValue: 60,
        description: 'A reed flute taken from a street player who has been asking after it for weeks.',
        equipmentSourceId: 'equipment:bAfyWCvgsYDyw3ff',
      },
      {
        id: 'loot-b2-busker-instruments',
        name: 'Stolen Busker Instruments & Marsh Queen’s Protection Ledger',
        gpValue: 65,
        description: 'Returning the instruments wins the street performers’ gratitude, while the ledger maps tribute drops to Thieves’ Swamp.',
      },
    ],
  },
  kaelenGuards: {
    id: 'sunbough-b2-kaelen-guards',
    title: 'The Merchant’s Hired Guards',
    subtitle: 'Book 2, Chapter 2A · Busker Woes',
    description:
      'Kaelen has paid three off-duty watch officers to see that nobody ever asks him about the past. They are polite about it until you do not leave.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK2_MAPS.rethsShack.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.rethsShack.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.rethsShack.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 6, y: 5, terrain: 'difficult', label: 'Central stone firepit' },
      { x: 7, y: 5, terrain: 'difficult', label: 'Central stone firepit' },
      { x: 9, y: 5, terrain: 'difficult', label: 'Eastern dining table' },
      { x: 7, y: 8, terrain: 'difficult', label: 'Workbench & stacked logs' },
    ],
    pcSpawns: [
      { x: 5, y: 13 },
      { x: 6, y: 13 },
      { x: 5, y: 12 },
      { x: 6, y: 12 },
    ],
    objectives: [
      calmFoes({
        id: 'talk-past-guards',
        title: 'Talk Your Way In',
        level: 3,
        skills: ['diplomacy', 'deception', 'intimidation'],
        description: 'They are paid by the evening and would rather not be hit. Give them a reason to look the other way.',
        completionText: 'The guards agree that it is time for their supper, and that the gate was open when they left.',
      }),
    ],
    creatures: [
      {
        id: 'b2-kaelen-guards-1',
        compendiumId: 'pathfinder-npc-core:thDJ5N0wUvI1JOa6',
        name: 'Kaelen’s Guard',
        spawnX: 6,
        spawnY: 6,
      },
      {
        id: 'b2-kaelen-guards-2',
        compendiumId: 'pathfinder-npc-core:thDJ5N0wUvI1JOa6',
        name: 'Kaelen’s Guard',
        spawnX: 8,
        spawnY: 4,
      },
      {
        id: 'b2-kaelen-guards-3',
        compendiumId: 'pathfinder-npc-core:thDJ5N0wUvI1JOa6',
        name: 'Kaelen’s Guard',
        spawnX: 3,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-kaelen-guards-staff-of-protection',
        name: 'Staff of Protection',
        gpValue: 230,
        description: 'Leaned in the umbrella stand, and never once used.',
        equipmentSourceId: 'equipment:4O00N0HoPz5ywNyz',
      },
    ],
  },
  rethorBullies: {
    id: 'sunbough-b2-rethor-bullies',
    title: 'The Bully and the Knife',
    subtitle: 'Book 2, Chapter 2A · Busker Woes',
    description:
      'Two of Rethor’s people were asleep on straw beds a moment ago. One reaches for a longsword. The other smiles, and is already behind you.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK2_MAPS.rethsShack.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.rethsShack.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.rethsShack.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 6, y: 5, terrain: 'difficult', label: 'Central stone firepit' },
      { x: 7, y: 5, terrain: 'difficult', label: 'Central stone firepit' },
      { x: 9, y: 5, terrain: 'difficult', label: 'Eastern dining table' },
      { x: 7, y: 8, terrain: 'difficult', label: 'Workbench & stacked logs' },
    ],
    pcSpawns: [
      { x: 5, y: 13 },
      { x: 6, y: 13 },
      { x: 5, y: 12 },
      { x: 6, y: 12 },
    ],
    creatures: [
      {
        id: 'b2-rethor-bullies-1',
        compendiumId: 'strength-of-thousands-bestiary:1EvapUGyK4aG29Co',
        name: 'Bara the Bully',
        spawnX: 6,
        spawnY: 6,
      },
      {
        id: 'b2-rethor-bullies-2',
        compendiumId: 'strength-of-thousands-bestiary:9J0htPG44kLwWFcj',
        name: 'Quick Sefi',
        spawnX: 8,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-rethor-bullies-stolen-lute',
        name: 'Stolen Lute',
        gpValue: 10,
        description: 'It has its owner’s name burned into the neck.',
      },
    ],
  },
  rethorCook: {
    id: 'sunbough-b2-rethor-cook',
    title: 'Loka’s Kitchen',
    subtitle: 'Book 2, Chapter 2A · Busker Woes',
    description:
      'Every spice in the canal market seems to be in this one room, and so is Loka, who puts down her ladle and picks up a greatclub.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK2_MAPS.rethsShack.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.rethsShack.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.rethsShack.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 6, y: 5, terrain: 'difficult', label: 'Central stone firepit' },
      { x: 7, y: 5, terrain: 'difficult', label: 'Central stone firepit' },
      { x: 9, y: 5, terrain: 'difficult', label: 'Eastern dining table' },
      { x: 7, y: 8, terrain: 'difficult', label: 'Workbench & stacked logs' },
    ],
    pcSpawns: [
      { x: 5, y: 13 },
      { x: 6, y: 13 },
      { x: 5, y: 12 },
      { x: 6, y: 12 },
    ],
    creatures: [
      {
        id: 'b2-rethor-cook-1',
        compendiumId: 'strength-of-thousands-bestiary:uCmJpDlKY4s9CBiC',
        name: 'Loka the Cook',
        spawnX: 6,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-rethor-cook-loka-s-copper-pans',
        name: 'Loka’s Copper Pans',
        gpValue: 15,
        description: 'Beautiful, heavy and only slightly dented.',
      },
    ],
  },

  jewelerPoltergeist: {
    id: 'sunbough-b2-jeweler-poltergeist',
    title: 'Haunting at Jeweler Toku’s Workshop',
    subtitle: 'Book 2, Chapter 2A · Ghost Stories',
    description:
      'Chisels, gemstones, and silver trays whirl violently around the sunlit cottage as the sorrowful catfolk poltergeist Cinder-Whisker lashes out—though compassionate parley can quiet her without a blow.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Trivial',
    gridWidth: SUNBOUGH_BOOK2_MAPS.woodcarversHouse.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.woodcarversHouse.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.woodcarversHouse.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 4, y: 4, terrain: 'difficult', label: 'Round jeweler’s worktable' },
      { x: 2, y: 7, terrain: 'difficult', label: 'Display bench' },
      { x: 2, y: 8, terrain: 'difficult', label: 'Display bench' },
    ],
    pcSpawns: [
      { x: 7, y: 6 },
      { x: 8, y: 6 },
      { x: 7, y: 5 },
      { x: 8, y: 5 },
    ],
    objectives: [
      calmFoes({
        id: 'quiet-cinder-whisker',
        title: 'Quiet Cinder-Whisker',
        level: 6,
        skills: ['diplomacy', 'religion', 'occultism'],
        description: 'Speak to the grieving spirit instead of fighting her.',
        completionText: 'The whirling chisels settle one by one. Cinder-Whisker sighs and fades to rest.',
      }),
    ],
    creatures: [
      {
        id: 'b2-cinder-whisker-1',
        compendiumId: 'pathfinder-monster-core:zpd6b6UPP72ZELCj',
        spawnX: 3,
        spawnY: 3,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-jeweler-brooch',
        name: 'Iridescent Bismuth Pendant & Clue to Merchant Kaelen',
        gpValue: 55,
        description: 'Matches the stolen bismuth leopard figurine Cinder-Whisker died guarding.',
      },
    ],
  },

  gardensFlytrapOozes: {
    id: 'sunbough-b2-gardens-flytraps',
    title: 'What the Flytraps Swallowed',
    subtitle: 'Book 2, Chapter 2A · Carnivorous Gardens',
    description:
      'Two of the garden’s biggest flytraps shudder on their stems. Something inside them is eating its way out: two great ochre jellies, which burst through the leaves and come for you.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.url,
    ambientLight: 'bright',
    naturalRegion: 'forest',
    terrainTiles: [
      { x: 7, y: 7, terrain: 'difficult', label: 'Curved gazebo vine hedge' },
      { x: 8, y: 7, terrain: 'difficult', label: 'Curved gazebo vine hedge' },
      { x: 7, y: 3, terrain: 'difficult', label: 'North carved stone plinth' },
      { x: 7, y: 12, terrain: 'difficult', label: 'South carved stone plinth' },
    ],
    pcSpawns: [
      { x: 2, y: 7 },
      { x: 2, y: 8 },
      { x: 3, y: 7 },
      { x: 3, y: 8 },
    ],
    creatures: [
      {
        id: 'b2-flytrap-1',
        compendiumId: 'pathfinder-bestiary:uQBOJfjtzEXvpLQz',
        spawnX: 7,
        spawnY: 5,
      },
      {
        id: 'b2-flytrap-2',
        compendiumId: 'pathfinder-bestiary:uQBOJfjtzEXvpLQz',
        spawnX: 6,
        spawnY: 2,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-gardens-flytrap-oozes-elixir-of-life-lesser',
        name: 'Elixir of Life (Lesser)',
        gpValue: 30,
        description: 'Sela thanks you for treating the flytraps with this.',
        equipmentSourceId: 'equipment:TZUskLT7yvP7N2co',
      },
      {
        id: 'loot-b2-ooze-vial',
        name: 'Mutated Alchemical Runoff Sample',
        gpValue: 50,
        description: 'Traces directly to the same caustic insect-acid solvent found in the Old Storeroom Wing.',
      },
    ],
  },
  gardensSewerOoze: {
    id: 'sunbough-b2-gardens-sewer-ooze',
    title: 'The Broken Grate',
    subtitle: 'Book 2, Chapter 2A · Carnivorous Gardens',
    description:
      'The stink reaches you first. Below a shattered canal grate, something large and brown has pulled a whole flowerbed into itself.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.url,
    ambientLight: 'bright',
    naturalRegion: 'forest',
    terrainTiles: [
      { x: 7, y: 7, terrain: 'difficult', label: 'Curved gazebo vine hedge' },
      { x: 8, y: 7, terrain: 'difficult', label: 'Curved gazebo vine hedge' },
      { x: 7, y: 3, terrain: 'difficult', label: 'North carved stone plinth' },
      { x: 7, y: 12, terrain: 'difficult', label: 'South carved stone plinth' },
    ],
    pcSpawns: [
      { x: 2, y: 7 },
      { x: 2, y: 8 },
      { x: 3, y: 7 },
      { x: 3, y: 8 },
    ],
    creatures: [
      {
        id: 'b2-gardens-sewer-ooze-1',
        compendiumId: 'strength-of-thousands-bestiary:VUad8HXC87nC9OrZ',
        spawnX: 7,
        spawnY: 5,
      },
    ],
  },

  gardensVerdurousOoze: {
    id: 'sunbough-b2-gardens-verdurous',
    title: 'Heart of the Bloom: Verdurous Ooze',
    subtitle: 'Book 2, Chapter 2A · Carnivorous Gardens Climax',
    description:
      'Moss, pitcher plants and the bench itself stir as you reach the gazebo. The ooze that woke them clings to the inside of its roof.',
    intendedPartyLevel: 5,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.carnivorousGardens.url,
    ambientLight: 'bright',
    naturalRegion: 'forest',
    terrainTiles: [
      { x: 9, y: 7, terrain: 'difficult', label: 'Curved wooden garden bench' },
      { x: 9, y: 8, terrain: 'difficult', label: 'Curved wooden garden bench' },
      { x: 3, y: 4, terrain: 'difficult', label: 'Mossy boulder cluster' },
      { x: 3, y: 11, terrain: 'difficult', label: 'Mossy boulder cluster' },
    ],
    pcSpawns: [
      { x: 4, y: 13 },
      { x: 5, y: 13 },
      { x: 6, y: 13 },
      { x: 5, y: 12 },
    ],
    creatures: [
      {
        id: 'b2-verdurous-ooze-1',
        compendiumId: 'pathfinder-monster-core-2:GOQPbXk8HZDypZzd',
        spawnX: 7,
        spawnY: 7,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-botanical-elixir',
        name: 'Botanist Sela’s Conservatory Reward & Greater Elixir of Life',
        gpValue: 75,
        description: 'Gratefully presented by Botanist Sela and Lecturer Zaro after restoring peace to the Carnivorous Gardens.',
      },
    ],
  },

  // ── SESSION 6 · CHAPTER 2B: TRIALS OF KAFIRA (LEVEL 6) ───────────────────

  forgeFireskinMinotaurs: {
    id: 'sunbough-b2-forge-minotaurs',
    title: 'Beachhead of the Cliffside Forge',
    subtitle: 'Book 2, Chapter 2B · Fiery Debt',
    description:
      'Four minotaurs hammer out the day’s orders around a cooling campfire. Their skin has been cured in some alchemical bath until sparks slide off it. They like Uba’s silver, but not enough to die for it.',
    intendedPartyLevel: 6,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.url,
    ambientLight: 'dim',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 2, y: 8, terrain: 'difficult', label: 'Rushing underground river' },
      { x: 2, y: 9, terrain: 'difficult', label: 'Rushing underground river' },
      { x: 6, y: 10, terrain: 'difficult', label: 'Blazing beach campfire' },
      { x: 10, y: 4, terrain: 'difficult', label: 'Poised boulder deadfall' },
      { x: 8, y: 8, terrain: 'difficult', label: 'Canvas awning workshop' },
    ],
    pcSpawns: [
      { x: 5, y: 15 },
      { x: 6, y: 15 },
      { x: 5, y: 14 },
      { x: 6, y: 14 },
    ],
    creatures: [
      {
        id: 'b2-forge-minotaur-1',
        compendiumId: 'pathfinder-monster-core:vN2alMciNlKpBpKN',
        name: 'Fireskin Minotaur',
        spawnX: 8,
        spawnY: 9,
      },
      {
        id: 'b2-forge-minotaur-2',
        compendiumId: 'pathfinder-monster-core:vN2alMciNlKpBpKN',
        name: 'Fireskin Minotaur',
        spawnX: 10,
        spawnY: 12,
      },
      {
        id: 'b2-forge-minotaur-3',
        compendiumId: 'pathfinder-monster-core:vN2alMciNlKpBpKN',
        name: 'Fireskin Minotaur',
        spawnX: 11,
        spawnY: 9,
      },
      {
        id: 'b2-forge-minotaur-4',
        compendiumId: 'pathfinder-monster-core:vN2alMciNlKpBpKN',
        name: 'Fireskin Minotaur',
        spawnX: 5,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-forge-tongs',
        name: 'Fire-Resistant Alchemist’s Gloves & Forge Key',
        gpValue: 70,
        description: 'Opens the central iron portcullis without triggering the northern rockslide.',
      },
    ],
  },

  forgeFurnacePotUba: {
    id: 'sunbough-b2-furnace-pot-uba',
    title: 'Showdown with Furnace-Pot Uba',
    subtitle: 'Book 2, Chapter 2B · Eastern Forge Sanctum',
    description:
      'In the roaring eastern forge room beside stacked kiln timber and a glowing firepit, the cheated pyromancer Furnace-Pot Uba unleashes his bound Hellcat and living embers—unless your cohort talked him down, repaid him, or sponsored his provisional admission!',
    intendedPartyLevel: 6,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.url,
    ambientLight: 'bright',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 26, y: 9, terrain: 'difficult', label: 'Roaring forge firepit' },
      { x: 24, y: 8, terrain: 'difficult', label: 'Stacked kiln timber' },
      { x: 25, y: 13, terrain: 'difficult', label: 'Alchemical reagent crates' },
      { x: 17, y: 10, terrain: 'difficult', label: 'Central cavern pillar' },
    ],
    pcSpawns: [
      { x: 21, y: 10 },
      { x: 21, y: 11 },
      { x: 20, y: 10 },
      { x: 20, y: 11 },
    ],
    objectives: [
      acceptSurrender({
        id: 'talk-uba-down',
        title: 'Talk Uba Down',
        level: 7,
        skills: ['diplomacy', 'intimidation'],
        description: 'With his defenders battered, Uba may accept repayment and a fair hearing.',
        completionText: 'Uba banks his flames and waves the hellcat to heel. He will hear your offer.',
      }),
    ],
    creatures: [
      {
        id: 'b2-furnace-uba-1',
        compendiumId: 'strength-of-thousands-bestiary:bhmO8fRIHvD7b1lk',
        name: 'Furnace-Pot Uba',
        spawnX: 25,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-forge-furnace-pot-uba-fulminating-spear',
        name: 'Fulminating Spear',
        gpValue: 360,
        description: 'The best weapon Uba ever made, handed over by its maker once his name is cleared.',
        equipmentSourceId: 'equipment:KQRrAVdcRqtd0Lq2',
      },
      {
        id: 'loot-b2-uba-contract',
        name: 'Forged Magaambya Research Contract & Ember-Pot Formula Book',
        gpValue: 110,
        description: 'Signed by the exact disguised serpentfolk spies who cheated Uba and framed the Collegium.',
      },
    ],
  },
  forgeRajata: {
    id: 'sunbough-b2-forge-rajata',
    title: 'Uba’s House Cat',
    subtitle: 'Book 2, Chapter 2B · Eastern Forge Sanctum',
    description:
      'Uba keeps a cat. In daylight you would see only claw marks; in the glow of the cavern you can make out Rajata’s whole burning outline.',
    intendedPartyLevel: 6,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.url,
    ambientLight: 'bright',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 26, y: 9, terrain: 'difficult', label: 'Roaring forge firepit' },
      { x: 24, y: 8, terrain: 'difficult', label: 'Stacked kiln timber' },
      { x: 25, y: 13, terrain: 'difficult', label: 'Alchemical reagent crates' },
      { x: 17, y: 10, terrain: 'difficult', label: 'Central cavern pillar' },
    ],
    pcSpawns: [
      { x: 21, y: 10 },
      { x: 21, y: 11 },
      { x: 20, y: 10 },
      { x: 20, y: 11 },
    ],
    creatures: [
      {
        id: 'b2-forge-rajata-1',
        compendiumId: 'pathfinder-monster-core-2:U0pKGj1yJemGAXyc',
        name: 'Rajata',
        spawnX: 25,
        spawnY: 10,
      },
    ],
  },
  forgeStridingFires: {
    id: 'sunbough-b2-forge-striding-fires',
    title: 'The Pit That Climbs Out',
    subtitle: 'Book 2, Chapter 2B · Eastern Forge Sanctum',
    description:
      'The heat in this cavern comes from a deep pit with an iron pipe in it. When you linger, two fires in the shape of men climb over the rim.',
    intendedPartyLevel: 6,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.subterraneanHideout.url,
    ambientLight: 'bright',
    naturalRegion: 'underground',
    terrainTiles: [
      { x: 26, y: 9, terrain: 'difficult', label: 'Roaring forge firepit' },
      { x: 24, y: 8, terrain: 'difficult', label: 'Stacked kiln timber' },
      { x: 25, y: 13, terrain: 'difficult', label: 'Alchemical reagent crates' },
      { x: 17, y: 10, terrain: 'difficult', label: 'Central cavern pillar' },
    ],
    pcSpawns: [
      { x: 21, y: 10 },
      { x: 21, y: 11 },
      { x: 20, y: 10 },
      { x: 20, y: 11 },
    ],
    creatures: [
      {
        id: 'b2-forge-striding-fires-1',
        compendiumId: 'pathfinder-monster-core-2:qdelXqVZKfk1MlAB',
        spawnX: 25,
        spawnY: 10,
      },
      {
        id: 'b2-forge-striding-fires-2',
        compendiumId: 'pathfinder-monster-core-2:qdelXqVZKfk1MlAB',
        spawnX: 25,
        spawnY: 8,
      },
    ],
  },

  cascadeJungleDrakes: {
    id: 'sunbough-b2-cascade-drakes',
    title: 'Relocating the Cascade Falls Jungle Drakes',
    subtitle: 'Book 2, Chapter 2B · Trouble from the Skies',
    description:
      'Two emerald-scaled Jungle Drakes wheel fiercely above the rushing turquoise rapids and their woven southeast cliff nest holding three mottled eggs. Nonlethal subdual, goat bait, or Draconic parley saves every creature!',
    intendedPartyLevel: 6,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.forcedMigration.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.forcedMigration.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.forcedMigration.url,
    ambientLight: 'bright',
    naturalRegion: 'forest',
    terrainTiles: [
      { x: 5, y: 7, terrain: 'difficult', label: 'Mid-river stepping boulder' },
      { x: 6, y: 9, terrain: 'difficult', label: 'Mid-river stepping boulder' },
      { x: 8, y: 8, terrain: 'difficult', label: 'Mid-river stepping boulder' },
      { x: 5, y: 2, terrain: 'difficult', label: 'Mossy fallen river log' },
      { x: 9, y: 13, terrain: 'difficult', label: 'Woven drake cliff nest (3 eggs)' },
    ],
    pcSpawns: [
      { x: 2, y: 5 },
      { x: 3, y: 5 },
      { x: 2, y: 6 },
      { x: 3, y: 6 },
    ],
    objectives: [
      calmFoes({
        id: 'calm-drakes',
        title: 'Calm the Nesting Drakes',
        level: 6,
        skills: ['nature', 'diplomacy'],
        description: 'Show the drakes that you mean no harm to their eggs.',
        completionText: 'The drakes circle once more and settle on their nest, wings folded over the eggs.',
      }),
    ],
    creatures: [
      {
        id: 'b2-jungle-drake-1',
        compendiumId: 'pathfinder-monster-core:aYDbWuOj66nve8r4',
        spawnX: 7,
        spawnY: 10,
      },
      {
        id: 'b2-jungle-drake-2',
        compendiumId: 'pathfinder-monster-core:aYDbWuOj66nve8r4',
        spawnX: 6,
        spawnY: 12,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-cascade-jungle-drakes-bag-of-cats',
        name: 'Bag of Cats',
        gpValue: 500,
        description: 'Ibi kept this for years, waiting for somebody who would know better than to use it on a drake.',
        equipmentSourceId: 'equipment:kJSB09q2KTAcWZy9',
      },
      {
        id: 'loot-b2-drake-pouch',
        name: 'Herder Ibi’s River-Amber Charm & Professor Hissara’s Grant',
        gpValue: 85,
        description: 'Honors a peaceful, nonlethal relocation of the drake pair and their clutch of three eggs.',
      },
    ],
  },

  swampOldThrasher: {
    id: 'sunbough-b2-swamp-thrasher',
    title: 'Old Thrasher’s Lagoon',
    subtitle: 'Book 2, Chapter 2B · Thieves’ Swamp',
    description:
      'Old Thrasher has been the terror of these pilings since before the pilings were built. He is half blind, more than half senile, and still the largest crocodile anyone here has seen.',
    intendedPartyLevel: 6,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.thievesSwamp.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.thievesSwamp.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.thievesSwamp.url,
    ambientLight: 'bright',
    naturalRegion: 'swamp',
    terrainTiles: [
      { x: 12, y: 10, terrain: 'difficult', label: 'Central timber plank bridge' },
      { x: 12, y: 15, terrain: 'difficult', label: 'South marsh plank bridge' },
      { x: 15, y: 12, terrain: 'difficult', label: 'Deep turquoise marsh channel' },
      { x: 16, y: 12, terrain: 'difficult', label: 'Deep turquoise marsh channel' },
    ],
    pcSpawns: [
      { x: 11, y: 17 },
      { x: 12, y: 17 },
      { x: 13, y: 17 },
      { x: 12, y: 16 },
    ],
    creatures: [
      {
        id: 'b2-old-thrasher-1',
        compendiumId: 'strength-of-thousands-bestiary:uO8X1xEciIBuiL1C',
        name: 'Old Thrasher',
        spawnX: 15,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-swamp-whistle',
        name: 'Marsh-Reed Signaling Whistle & Smuggler Ledger',
        gpValue: 75,
        description: 'Maps the safehouse shifts and notes deliveries sent directly to Magistrate-Mayor Asani’s estate.',
      },
    ],
  },
  swampLieutenants: {
    id: 'sunbough-b2-swamp-lieutenants',
    title: 'The High Hut',
    subtitle: 'Book 2, Chapter 2B · Thieves’ Swamp',
    description:
      'It looks as if one good shove would put this hut in the swamp. Inside, four frog-kin skirmishers wait for Kolb the Smiler to finish talking, and Kolb never seems to finish.',
    intendedPartyLevel: 6,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK2_MAPS.thievesSwamp.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.thievesSwamp.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.thievesSwamp.url,
    ambientLight: 'bright',
    naturalRegion: 'swamp',
    terrainTiles: [
      { x: 12, y: 10, terrain: 'difficult', label: 'Central timber plank bridge' },
      { x: 12, y: 15, terrain: 'difficult', label: 'South marsh plank bridge' },
      { x: 15, y: 12, terrain: 'difficult', label: 'Deep turquoise marsh channel' },
      { x: 16, y: 12, terrain: 'difficult', label: 'Deep turquoise marsh channel' },
    ],
    pcSpawns: [
      { x: 11, y: 17 },
      { x: 12, y: 17 },
      { x: 13, y: 17 },
      { x: 12, y: 16 },
    ],
    objectives: [
      acceptSurrender({
        id: 'kolb-surrenders',
        title: 'Accept Kolb’s Surrender',
        level: 6,
        skills: ['diplomacy', 'intimidation'],
        description: 'Kolb has begun to explain that he was on your side all along.',
        completionText: 'Kolb puts up his hands and tells the others to do the same.',
      }, 35),
    ],
    creatures: [
      {
        id: 'b2-swamp-lieutenants-1',
        compendiumId: 'strength-of-thousands-bestiary:l6EuZR6zCdqyCywW',
        name: 'Kolb the Smiler',
        spawnX: 15,
        spawnY: 11,
      },
      {
        id: 'b2-swamp-lieutenants-2',
        compendiumId: 'strength-of-thousands-bestiary:ErJQcWKeBm1aZ7Np',
        name: 'Frog-Kin Skirmisher',
        spawnX: 10,
        spawnY: 6,
      },
      {
        id: 'b2-swamp-lieutenants-3',
        compendiumId: 'strength-of-thousands-bestiary:ErJQcWKeBm1aZ7Np',
        name: 'Frog-Kin Skirmisher',
        spawnX: 12,
        spawnY: 7,
      },
      {
        id: 'b2-swamp-lieutenants-4',
        compendiumId: 'strength-of-thousands-bestiary:ErJQcWKeBm1aZ7Np',
        name: 'Frog-Kin Skirmisher',
        spawnX: 13,
        spawnY: 11,
      },
      {
        id: 'b2-swamp-lieutenants-5',
        compendiumId: 'strength-of-thousands-bestiary:ErJQcWKeBm1aZ7Np',
        name: 'Frog-Kin Skirmisher',
        spawnX: 15,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-swamp-lieutenants-chime-of-opening',
        name: 'Chime of Opening',
        gpValue: 235,
        description: 'Locked in the strongbox to which only Kolb has the key.',
        equipmentSourceId: 'equipment:3sGpEBXsZwjGnoES',
      },
      {
        id: 'loot-b2-swamp-lieutenants-invisibility-potion',
        name: 'Invisibility Potion',
        gpValue: 20,
        description: 'Kolb was saving this for the moment things went sour.',
        equipmentSourceId: 'equipment:bikFUFRLwfdvX2x2',
      },
    ],
  },
  swampSafehouse: {
    id: 'sunbough-b2-swamp-safehouse',
    title: 'The Lookouts’ Hut',
    subtitle: 'Book 2, Chapter 2B · Thieves’ Swamp',
    description:
      'A hut on stilts with a strongbox, three hammocks and three of the Marsh Queen’s people, one of whom is already muttering a jinx.',
    intendedPartyLevel: 6,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.thievesSwamp.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.thievesSwamp.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.thievesSwamp.url,
    ambientLight: 'bright',
    naturalRegion: 'swamp',
    terrainTiles: [
      { x: 12, y: 10, terrain: 'difficult', label: 'Central timber plank bridge' },
      { x: 12, y: 15, terrain: 'difficult', label: 'South marsh plank bridge' },
      { x: 15, y: 12, terrain: 'difficult', label: 'Deep turquoise marsh channel' },
      { x: 16, y: 12, terrain: 'difficult', label: 'Deep turquoise marsh channel' },
    ],
    pcSpawns: [
      { x: 11, y: 17 },
      { x: 12, y: 17 },
      { x: 13, y: 17 },
      { x: 12, y: 16 },
    ],
    creatures: [
      {
        id: 'b2-swamp-safehouse-1',
        compendiumId: 'strength-of-thousands-bestiary:pjnTEh0NVd1DB6jI',
        name: 'Yoru',
        spawnX: 15,
        spawnY: 11,
      },
      {
        id: 'b2-swamp-safehouse-2',
        compendiumId: 'pathfinder-monster-core:SipdgBCL7XuuEjn6',
        name: 'Spotted Fist',
        spawnX: 10,
        spawnY: 6,
      },
      {
        id: 'b2-swamp-safehouse-3',
        compendiumId: 'strength-of-thousands-bestiary:M2YAGc36xzy8SAL7',
        name: 'Marsh Jinxer',
        spawnX: 12,
        spawnY: 7,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-swamp-safehouse-singing-muse',
        name: 'Singing Muse',
        gpValue: 250,
        description: 'A small carved figure that hums when it is lonely.',
        equipmentSourceId: 'equipment:NhCFZ043brhFTsni',
      },
    ],
  },

  swampBridgeCourt: {
    id: 'sunbough-b2-swamp-bridge-court',
    title: 'Vesper-Scale on Dragonfly Bridge',
    subtitle: 'Book 2, Chapter 2B · Dragonfly Bridge',
    description:
      'A small, shimmering river dragon climbs onto the ropes of the ruined bridge to be admired. The giant dragonfly she has been stalking hangs in the air behind her and does not look pleased to share the view.',
    intendedPartyLevel: 6,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK2_MAPS.thievesSwamp.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.thievesSwamp.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.thievesSwamp.url,
    ambientLight: 'bright',
    naturalRegion: 'swamp',
    terrainTiles: [
      { x: 22, y: 11, terrain: 'difficult', label: 'Dragonfly Bridge timber planks' },
      { x: 23, y: 11, terrain: 'difficult', label: 'Dragonfly Bridge timber planks' },
      { x: 24, y: 11, terrain: 'difficult', label: 'Dragonfly Bridge timber planks' },
      { x: 23, y: 12, terrain: 'difficult', label: 'Deep marsh water' },
    ],
    pcSpawns: [
      { x: 19, y: 11 },
      { x: 20, y: 11 },
      { x: 19, y: 12 },
      { x: 20, y: 12 },
    ],
    objectives: [
      calmFoes({
        id: 'ode-vesper-scale',
        title: 'Flatter Vesper-Scale',
        level: 5,
        skills: ['performance', 'diplomacy'],
        description: 'A dazzling ode may win over the vain river-drake.',
        completionText: 'Vesper-Scale preens, delighted, and sweeps her escorts aside to let you cross.',
      }),
    ],
    creatures: [
      {
        id: 'b2-vesper-scale-1',
        compendiumId: 'strength-of-thousands-bestiary:JajzgeWF1H0Ks6ON',
        name: 'Vesper-Scale',
        spawnX: 24,
        spawnY: 10,
      },
      {
        id: 'b2-vesper-scale-2',
        compendiumId: 'pathfinder-monster-core-2:8abNns0wcbPMYpRD',
        spawnX: 24,
        spawnY: 8,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-vesper-ribbons',
        name: 'Vesper-Scale’s Silk Pennants & Marsh Pass-Token',
        gpValue: 65,
        description: 'Fine canal-guild silk ribbons traded by smugglers to keep the vain drake perched on Dragonfly Bridge.',
      },
    ],
  },

  swampMarshQueen: {
    id: 'sunbough-b2-marsh-queen',
    title: 'Arresting Lady Frog-Foot in the Octagonal Hall',
    subtitle: 'Book 2, Chapter 2B · Finding the Marsh Queen',
    description:
      'Inside the grand octagonal hall atop the northeast marsh island, Lady Frog-Foot ("The Marsh Queen"), her turncoat dwarven enforcer, and an acrobatic lieutenant fight fiercely—remember Nantambu’s civic warrant calls for a live arrest!',
    intendedPartyLevel: 6,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK2_MAPS.thievesSwamp.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.thievesSwamp.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.thievesSwamp.url,
    ambientLight: 'bright',
    naturalRegion: 'swamp',
    terrainTiles: [
      { x: 25, y: 4, terrain: 'difficult', label: 'Long council table' },
      { x: 27, y: 4, terrain: 'difficult', label: 'Stone hearth' },
      { x: 24, y: 11, terrain: 'difficult', label: 'Rickety dragonfly bridge' },
      { x: 23, y: 6, terrain: 'difficult', label: 'Hoard crates & stolen goods' },
    ],
    pcSpawns: [
      { x: 24, y: 9 },
      { x: 25, y: 9 },
      { x: 24, y: 8 },
      { x: 25, y: 8 },
    ],
    objectives: [
      acceptSurrender({
        id: 'arrest-marsh-queen',
        title: 'Serve the Warrant',
        level: 7,
        skills: ['intimidation', 'diplomacy'],
        description: 'Nantambu wants a live arrest. Once her crew is broken, demand their surrender.',
        completionText: 'Lady Frog-Foot drops her blade and holds out her wrists. Nantambu has its live arrest.',
      }),
    ],
    creatures: [
      {
        id: 'b2-lady-frog-foot-1',
        compendiumId: 'strength-of-thousands-bestiary:lCvJquCqvZJVnafy',
        name: 'Lady Frog-Foot',
        spawnX: 25,
        spawnY: 4,
      },
      {
        id: 'b2-lady-frog-foot-2',
        compendiumId: 'strength-of-thousands-bestiary:M2YAGc36xzy8SAL7',
        name: 'Grub the Jinxer',
        spawnX: 23,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-swamp-marsh-queen-wondrous-figurine-bismuth-leopards',
        name: 'Wondrous Figurine (Bismuth Leopards)',
        gpValue: 495,
        description: 'The figurine the ghost has never stopped looking for.',
        equipmentSourceId: 'equipment:04V1qwob0JGPEx3k',
      },
      {
        id: 'loot-b2-swamp-marsh-queen-warcaller-s-chime-of-blasting',
        name: 'Warcaller’s Chime of Blasting',
        gpValue: 250,
        description: 'Taken from a Chime-Ringer, and never once rung by her.',
        equipmentSourceId: 'equipment:ZW8W30XqgFf1KB3I',
      },
      {
        id: 'loot-b2-bismuth-leopard',
        name: 'Stolen Bismuth Leopard Figurine & Mayor’s Sealed Pay-Slip',
        gpValue: 135,
        description: 'Returns Cinder-Whisker’s stolen heirloom and links the "Magistrate-Mayor" directly to the swamp gang.',
      },
    ],
  },

  woodcarverAmbush: {
    id: 'sunbough-b2-woodcarver-ambush',
    title: 'Assassin in Woodcarver Gona’s Lumber Yard',
    subtitle: 'Book 2, Chapter 2B · Carving Trouble',
    description:
      'An elf with a poisoned blade comes through the thatch above Gona’s workbench. Outside, a huge fiend-eyed eagle folds its wings and drops.',
    intendedPartyLevel: 6,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK2_MAPS.woodcarversHouse.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.woodcarversHouse.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.woodcarversHouse.url,
    ambientLight: 'bright',
    isAmbush: true,
    terrainTiles: [
      { x: 3, y: 12, terrain: 'difficult', label: 'Stacked cedar planks' },
      { x: 4, y: 14, terrain: 'difficult', label: 'Log pile & chopping block' },
      { x: 9, y: 11, terrain: 'difficult', label: 'Sawhorse & barrel cluster' },
      { x: 10, y: 9, terrain: 'difficult', label: 'Dark eastern shade tree' },
    ],
    pcSpawns: [
      { x: 6, y: 7 },
      { x: 7, y: 7 },
      { x: 6, y: 8 },
      { x: 7, y: 8 },
    ],
    creatures: [
      {
        id: 'b2-yard-assassin-1',
        compendiumId: 'strength-of-thousands-bestiary:6pPolNZycfDiOl2I',
        name: 'Nair of the Long Knife',
        spawnX: 9,
        spawnY: 12,
      },
      {
        id: 'b2-yard-assassin-2',
        compendiumId: 'strength-of-thousands-bestiary:rtEPMrf6yPf8lsHp',
        name: 'Skreek',
        spawnX: 6,
        spawnY: 12,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-woodcarver-ambush-healing-potion-moderate',
        name: 'Healing Potion (Moderate)',
        gpValue: 50,
        description: 'Sefu sent this along with a note that says "in case".',
        equipmentSourceId: 'equipment:G7haQ5gDt30ftJLC',
      },
      {
        id: 'loot-b2-manor-pass',
        name: 'Serpent-Sealed Assassination Writ & Flooded Manor Key',
        gpValue: 105,
        description: 'Orders the silencing of every artisan who built pieces for the serpentfolk plot—signed from Asani’s Manor.',
      },
    ],
  },

  // ── SESSION 7 · CHAPTER 3: THE FLOODED MANOR & GRADUATION (LEVEL 7) ──────

  manorEntranceGuards: {
    id: 'sunbough-b2-manor-entrance',
    title: 'The Gardeners of the Manor',
    subtitle: 'Book 2, Chapter 3 · Flooded Manor Vestibule (G1–G2)',
    description:
      'Three gardeners pretend to prune an orchard that has been under water for a month. When you reach the steps they put their shears down, and their faces come off.',
    intendedPartyLevel: 7,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.floodedManor.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.floodedManor.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 10, y: 23, terrain: 'difficult', label: 'Curved reflecting pool' },
      { x: 11, y: 23, terrain: 'difficult', label: 'Curved reflecting pool' },
      { x: 12, y: 23, terrain: 'difficult', label: 'Curved reflecting pool' },
      { x: 13, y: 23, terrain: 'difficult', label: 'Curved reflecting pool' },
    ],
    pcSpawns: [
      { x: 10, y: 28 },
      { x: 11, y: 28 },
      { x: 12, y: 28 },
      { x: 13, y: 28 },
    ],
    creatures: [
      {
        id: 'b2-manor-spy-1',
        compendiumId: 'strength-of-thousands-bestiary:vVjsaFfYREz7bflO',
        spawnX: 6,
        spawnY: 25,
      },
      {
        id: 'b2-manor-spy-2',
        compendiumId: 'strength-of-thousands-bestiary:vVjsaFfYREz7bflO',
        spawnX: 8,
        spawnY: 24,
      },
      {
        id: 'b2-manor-spy-3',
        compendiumId: 'strength-of-thousands-bestiary:vVjsaFfYREz7bflO',
        spawnX: 12,
        spawnY: 24,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-manor-entrance-guards-nettleweed-residue',
        name: 'Nettleweed Residue',
        gpValue: 75,
        description: 'A dose forgotten under some old gloves in the gardening closet.',
        equipmentSourceId: 'equipment:KdeeRCrtsDCJLfgc',
      },
      {
        id: 'loot-b2-hat-disguise',
        name: 'Tarnished Hat of Disguise & Manor Floor Plan',
        gpValue: 95,
        description: 'Shows the canal breach points and the raised dry northern wing.',
      },
    ],
  },
  manorGreeting: {
    id: 'sunbough-b2-manor-greeting',
    title: 'The Venom Caller at the Door',
    subtitle: 'Book 2, Chapter 3 · Flooded Manor Vestibule (G1–G2)',
    description:
      'Water pools at the east end of this marble foyer. A venom caller named Atath has been dreading visitors for weeks, and sends her two broad-shouldered servants to greet you first.',
    intendedPartyLevel: 7,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK2_MAPS.floodedManor.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.floodedManor.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 10, y: 23, terrain: 'difficult', label: 'Curved reflecting pool' },
      { x: 11, y: 23, terrain: 'difficult', label: 'Curved reflecting pool' },
      { x: 12, y: 23, terrain: 'difficult', label: 'Curved reflecting pool' },
      { x: 13, y: 23, terrain: 'difficult', label: 'Curved reflecting pool' },
    ],
    pcSpawns: [
      { x: 10, y: 28 },
      { x: 11, y: 28 },
      { x: 12, y: 28 },
      { x: 13, y: 28 },
    ],
    creatures: [
      {
        id: 'b2-manor-greeting-1',
        compendiumId: 'strength-of-thousands-bestiary:WMeRC4WHogtHXnGG',
        name: 'Atath the Venom Caller',
        spawnX: 6,
        spawnY: 25,
      },
      {
        id: 'b2-manor-greeting-2',
        compendiumId: 'pathfinder-monster-core:X3QcYLr2rBcIsJrC',
        spawnX: 8,
        spawnY: 24,
      },
      {
        id: 'b2-manor-greeting-3',
        compendiumId: 'pathfinder-monster-core:X3QcYLr2rBcIsJrC',
        spawnX: 12,
        spawnY: 24,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-manor-greeting-potion-of-water-breathing',
        name: 'Potion of Water Breathing',
        gpValue: 11,
        description: 'Kept close by a serpent who cannot swim very well.',
        equipmentSourceId: 'equipment:WQhnfj1LbrEzvh8z',
      },
      {
        id: 'loot-b2-manor-greeting-potion-of-water-breathing-2',
        name: 'Potion of Water Breathing',
        gpValue: 11,
        description: 'The second of a pair.',
        equipmentSourceId: 'equipment:WQhnfj1LbrEzvh8z',
      },
    ],
  },

  manorDiningCobras: {
    id: 'sunbough-b2-manor-cobras',
    title: 'Water Cobras of the Flooded Dining Hall',
    subtitle: 'Book 2, Chapter 3 · Flooded Manor Dining Hall (G4)',
    description:
      'Knee-deep canal water laps between twin long banquet tables in the southwest wing where three venomous Emperor Cobras coil across the submerged benches to ambush trespassers.',
    intendedPartyLevel: 7,
    expectedSeverity: 'Trivial',
    gridWidth: SUNBOUGH_BOOK2_MAPS.floodedManor.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.floodedManor.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 5, y: 18, terrain: 'difficult', label: 'West flooded banquet table' },
      { x: 7, y: 18, terrain: 'difficult', label: 'East flooded banquet table' },
      { x: 6, y: 19, terrain: 'difficult', label: 'Knee-deep canal water' },
      { x: 6, y: 20, terrain: 'difficult', label: 'Knee-deep canal water' },
    ],
    pcSpawns: [
      { x: 9, y: 17 },
      { x: 9, y: 18 },
      { x: 10, y: 17 },
      { x: 10, y: 18 },
    ],
    creatures: [
      {
        id: 'b2-dining-cobra-1',
        compendiumId: 'pathfinder-monster-core-2:pzCgOvNPish9QlTC',
        spawnX: 4,
        spawnY: 18,
      },
      {
        id: 'b2-dining-cobra-2',
        compendiumId: 'pathfinder-monster-core-2:pzCgOvNPish9QlTC',
        spawnX: 5,
        spawnY: 22,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-silver-service',
        name: 'Engraved Nantambu Civic Silverware & Antivenom Draughts (2)',
        gpValue: 90,
        description: 'Salvaged from beneath the flooded dining benches.',
      },
    ],
  },

  manorKitchenGrodairs: {
    id: 'sunbough-b2-manor-grodairs',
    title: 'Fey River-Beasts of the Flooded Kitchen',
    subtitle: 'Book 2, Chapter 3 · Flooded Study & Kitchen (G5)',
    description:
      'Three tentacle-snouted river fey—Grodairs—splash joyfully among floating parchment sheets and an overturned study desk! If interrupted rudely they fight, but polite Folklorist etiquette wins their friendship and lore.',
    intendedPartyLevel: 7,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.floodedManor.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.floodedManor.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 5, y: 12, terrain: 'difficult', label: 'Floating desk & parchment drift' },
      { x: 6, y: 12, terrain: 'difficult', label: 'Flooded study floor' },
      { x: 4, y: 13, terrain: 'difficult', label: 'Submerged ledger shelves' },
    ],
    pcSpawns: [
      { x: 6, y: 15 },
      { x: 7, y: 15 },
      { x: 5, y: 15 },
      { x: 6, y: 14 },
    ],
    objectives: [
      calmFoes({
        id: 'befriend-grodairs',
        title: 'Greet the Grodairs Properly',
        level: 6,
        skills: ['diplomacy', 'performance', 'society'],
        description: 'Polite etiquette can still turn this quarrel into a friendship.',
        completionText: 'The grodairs burble with delight and gather up the floating pages for you.',
      }),
    ],
    creatures: [
      {
        id: 'b2-grodair-1',
        compendiumId: 'strength-of-thousands-bestiary:6RJ0yESu2Bp2KDbw',
        spawnX: 4,
        spawnY: 8,
      },
      {
        id: 'b2-grodair-2',
        compendiumId: 'pathfinder-monster-core-2:peCOXs71JT57JLsn',
        spawnX: 2,
        spawnY: 11,
      },
      {
        id: 'b2-grodair-3',
        compendiumId: 'pathfinder-monster-core-2:peCOXs71JT57JLsn',
        spawnX: 2,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-grodair-pearl',
        name: 'River-Fey Story-Pearl & Folklorist Verse Scroll',
        gpValue: 115,
        description: 'Gifted willingly if your cohort swaps tales politely instead of disturbing their story-circle.',
      },
    ],
  },

  manorBallroomLeviathan: {
    id: 'sunbough-b2-manor-leviathan',
    title: 'Apex River-Leviathan of the Flooded Ballroom',
    subtitle: 'Book 2, Chapter 3 · Flooded Ballroom & Music Wing (G6–G7)',
    description:
      'A gigantic, musically fascinated river predator lurks beneath the rushing turquoise surge in the eastern ballroom—unless your cohort floats drums from the Musicians’ Chamber (G7) to distract it away from the hidden stairwell!',
    intendedPartyLevel: 7,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.floodedManor.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.floodedManor.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 18, y: 18, terrain: 'difficult', label: 'Rushing ballroom canal current' },
      { x: 19, y: 18, terrain: 'difficult', label: 'Rushing ballroom canal current' },
      { x: 17, y: 12, terrain: 'difficult', label: 'Floating ceremonial drum' },
      { x: 18, y: 11, terrain: 'difficult', label: 'Floating ceremonial drum' },
    ],
    pcSpawns: [
      { x: 15, y: 17 },
      { x: 15, y: 18 },
      { x: 14, y: 17 },
      { x: 14, y: 18 },
    ],
    objectives: [
      calmFoes({
        id: 'drum-leviathan',
        title: 'Lure It Off With Drums',
        level: 9,
        skills: ['performance', 'nature'],
        description: 'The predator loves music. A steady rhythm can draw it away from the stairwell.',
        completionText: 'The great beast sways after the drifting drums and leaves the stairwell clear.',
      }),
    ],
    creatures: [
      {
        id: 'b2-ballroom-leviathan-1',
        compendiumId: 'strength-of-thousands-bestiary:0Ve1reLmo36JXnCT',
        name: 'River Leviathan',
        spawnX: 18,
        spawnY: 17,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-manor-ballroom-leviathan-boots-of-bounding',
        name: 'Boots of Bounding',
        gpValue: 340,
        description: 'Wedged under an overturned music stand.',
        equipmentSourceId: 'equipment:ecqz1iUGtyQEkZwy',
      },
      {
        id: 'loot-b2-masterwork-drum',
        name: 'Resonant River-Hide Talking Drum',
        gpValue: 120,
        description: 'Prized Nantambu percussion instrument fished intact from the flooded music wing.',
      },
    ],
  },

  manorUpperMeeting: {
    id: 'sunbough-b2-manor-upper-meeting',
    title: 'The Mayor of Somewhere Else',
    subtitle: 'Book 2, Chapter 3 · Raised Meeting Room (G8)',
    description:
      'A bearded man stroking a purring panther asks what you think you are doing in his colleague’s house. He keeps it up for perhaps a minute before he sighs and lets his face go. Blue spirals bloom in the panther’s fur.',
    intendedPartyLevel: 7,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK2_MAPS.floodedManor.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.floodedManor.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 11, y: 7, terrain: 'difficult', label: 'Round council table' },
      { x: 12, y: 7, terrain: 'difficult', label: 'Round council table' },
      { x: 11, y: 10, terrain: 'difficult', label: 'Curved dry-wing steps' },
      { x: 12, y: 10, terrain: 'difficult', label: 'Curved dry-wing steps' },
    ],
    pcSpawns: [
      { x: 10, y: 9 },
      { x: 11, y: 9 },
      { x: 12, y: 9 },
      { x: 13, y: 9 },
    ],
    creatures: [
      {
        id: 'b2-upper-dweomercat-1',
        compendiumId: 'pathfinder-monster-core:y2w2jjs2O3gP0H5v',
        name: 'Syrith the Many-Faced',
        template: 'elite',
        spawnX: 9,
        spawnY: 5,
      },
      {
        id: 'b2-upper-dweomercat-2',
        compendiumId: 'pathfinder-monster-core-2:Of7WVNrWgvkwctfE',
        name: 'Longshimmer',
        spawnX: 7,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-manor-upper-meeting-syrith-s-jewelled-rings',
        name: 'Syrith’s Jewelled Rings',
        gpValue: 300,
        description: 'One for each face he liked best.',
      },
      {
        id: 'loot-b2-metal-journal',
        name: 'Locked Iron Serpentfolk Journal & Cell Key',
        gpValue: 145,
        description: 'Documents the infiltrators’ obsession with the caustic insect-egg kept inside Instructor Koride’s domed lab—and unlocks the real Magistrate-Mayor’s room (G10).',
      },
    ],
  },
  manorMayorGuards: {
    id: 'sunbough-b2-manor-mayor-guards',
    title: 'The Mayor’s Jailers',
    subtitle: 'Book 2, Chapter 3 · Raised Meeting Room (G8)',
    description:
      'Four serpentfolk guard the real Asani in his own bedroom, under a very good painting of the city at sunset.',
    intendedPartyLevel: 7,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.floodedManor.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.floodedManor.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 11, y: 7, terrain: 'difficult', label: 'Round council table' },
      { x: 12, y: 7, terrain: 'difficult', label: 'Round council table' },
      { x: 11, y: 10, terrain: 'difficult', label: 'Curved dry-wing steps' },
      { x: 12, y: 10, terrain: 'difficult', label: 'Curved dry-wing steps' },
    ],
    pcSpawns: [
      { x: 10, y: 9 },
      { x: 11, y: 9 },
      { x: 12, y: 9 },
      { x: 13, y: 9 },
    ],
    creatures: [
      {
        id: 'b2-manor-mayor-guards-1',
        compendiumId: 'strength-of-thousands-bestiary:vVjsaFfYREz7bflO',
        spawnX: 9,
        spawnY: 5,
      },
      {
        id: 'b2-manor-mayor-guards-2',
        compendiumId: 'strength-of-thousands-bestiary:vVjsaFfYREz7bflO',
        spawnX: 7,
        spawnY: 5,
      },
      {
        id: 'b2-manor-mayor-guards-3',
        compendiumId: 'pathfinder-monster-core:X3QcYLr2rBcIsJrC',
        spawnX: 11,
        spawnY: 5,
      },
      {
        id: 'b2-manor-mayor-guards-4',
        compendiumId: 'pathfinder-monster-core:X3QcYLr2rBcIsJrC',
        spawnX: 6,
        spawnY: 7,
      },
    ],
  },
  manorGuestRoom: {
    id: 'sunbough-b2-manor-guest-room',
    title: 'Two Bored Venom Callers',
    subtitle: 'Book 2, Chapter 3 · Raised Meeting Room (G8)',
    description:
      'Two serpentfolk sit on the edge of the guest bed, practising human small talk and running down their master. They are glad of the interruption, in a way.',
    intendedPartyLevel: 7,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.floodedManor.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.floodedManor.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 11, y: 7, terrain: 'difficult', label: 'Round council table' },
      { x: 12, y: 7, terrain: 'difficult', label: 'Round council table' },
      { x: 11, y: 10, terrain: 'difficult', label: 'Curved dry-wing steps' },
      { x: 12, y: 10, terrain: 'difficult', label: 'Curved dry-wing steps' },
    ],
    pcSpawns: [
      { x: 10, y: 9 },
      { x: 11, y: 9 },
      { x: 12, y: 9 },
      { x: 13, y: 9 },
    ],
    creatures: [
      {
        id: 'b2-manor-guest-room-1',
        compendiumId: 'strength-of-thousands-bestiary:WMeRC4WHogtHXnGG',
        spawnX: 9,
        spawnY: 5,
      },
      {
        id: 'b2-manor-guest-room-2',
        compendiumId: 'strength-of-thousands-bestiary:WMeRC4WHogtHXnGG',
        spawnX: 7,
        spawnY: 5,
      },
    ],
  },

  manorBossSalathar: {
    id: 'sunbough-b2-boss-salathar',
    title: 'Salathar the Mirror-Tongue in the Illusory Party Suite',
    subtitle: 'Book 2 Climax · Northern Hearth Chamber (G11)',
    description:
      'Candlelight flickers over phantom guests and a spotted hide rug as the serpentfolk illusionist mastermind Salathar—still half-trapped in Magistrate-Mayor Asani’s stolen persona—faces your cohort beside his last armored guard!',
    intendedPartyLevel: 7,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK2_MAPS.floodedManor.gridWidth,
    gridHeight: SUNBOUGH_BOOK2_MAPS.floodedManor.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK2_MAPS.floodedManor.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 11, y: 2, terrain: 'difficult', label: 'Blazing stone hearth' },
      { x: 12, y: 2, terrain: 'difficult', label: 'Blazing stone hearth' },
      { x: 10, y: 4, terrain: 'difficult', label: 'Velvet salon armchairs' },
      { x: 14, y: 4, terrain: 'difficult', label: 'Carved writing desk' },
    ],
    pcSpawns: [
      { x: 10, y: 6 },
      { x: 11, y: 6 },
      { x: 12, y: 6 },
      { x: 13, y: 6 },
    ],
    creatures: [
      {
        id: 'b2-boss-salathar-1',
        compendiumId: 'strength-of-thousands-bestiary:j1UkNX6saQfgGZpf',
        name: 'Salathar',
        spawnX: 12,
        spawnY: 2,
      },
      {
        id: 'b2-boss-salathar-2',
        compendiumId: 'strength-of-thousands-bestiary:vVjsaFfYREz7bflO',
        spawnX: 10,
        spawnY: 2,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-manor-boss-salathar-leopard-s-armor',
        name: 'Leopard’s Armor',
        gpValue: 700,
        description: 'Asani’s thanks, delivered to Spire Dormitory with a tray of chocolates.',
        equipmentSourceId: 'equipment:jAKYIqG2BNO7yffJ',
      },
      {
        id: 'loot-b2-manor-boss-salathar-warcaller-s-chime-of-refuge',
        name: 'Warcaller’s Chime of Refuge',
        gpValue: 500,
        description: 'The second of the mayor’s gifts.',
        equipmentSourceId: 'equipment:j6laknUcsOA6utvf',
      },
      {
        id: 'loot-b2-salathar-mirror',
        name: 'Mirror-Tongue’s Illusionist Signet & Magisterial Seal',
        gpValue: 220,
        description: 'Breaks the serpentfolk hold over Nantambu’s civic hall and proves Magistrate-Mayor Asani’s innocence.',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const SUNBOUGH_BOOK2_ENCOUNTER_MAP: {
  readonly [K in keyof typeof RAW_SUNBOUGH_BOOK2_ENCOUNTER_MAP]: AdventurePathEncounterSpec;
} = Object.fromEntries(
  Object.entries(RAW_SUNBOUGH_BOOK2_ENCOUNTER_MAP).map(([key, spec]) => [
    key,
    enrichSunboughEncounterTerrain(spec),
  ]),
) as unknown as {
  readonly [K in keyof typeof RAW_SUNBOUGH_BOOK2_ENCOUNTER_MAP]: AdventurePathEncounterSpec;
};

export const SUNBOUGH_BOOK2_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  SUNBOUGH_BOOK2_ENCOUNTER_MAP,
);
