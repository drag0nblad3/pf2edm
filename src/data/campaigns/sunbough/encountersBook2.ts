import { acceptSurrender, calmFoes } from './fightObjectives';
import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { SUNBOUGH_BOOK2_MAPS } from './maps';

/**
 * Single source of truth for all 23 Book 2 tactical encounters in
 * Canopy of a Thousand Voices (Book 2: Voices on the Monsoon Wind, Levels 4–7).
 * Every spec uses verified pinned Foundry Monster Core / NPC Core creature IDs,
 * exact PF2e XP threat math, and calibrated coordinates matching the 10 uploaded
 * Book 2 VTT maps in SUNBOUGH_BOOK2_MAPS.
 */
export const SUNBOUGH_BOOK2_ENCOUNTER_MAP = {
  // ── SESSION 4 · CHAPTER 1: THE LEARNED ONE RETURNS (LEVEL 4) ─────────────

  terracottaSentinels: {
    id: 'sunbough-b2-terracotta-sentinels',
    title: 'Terracotta Guardians of the Clay-Kiln Annex',
    subtitle: 'Book 2, Chapter 1 · Old Storeroom Courtyard',
    description:
      'Two weathered terracotta scholar-statues animate beside the flaming courtyard braziers as your cohort steps toward the Old Storeroom Wing. The three Weaver-Kin seekers shout tactical cues from the steps, granting sharp openings if you heed their advice.',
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
        compendiumId: 'pathfinder-monster-core:yQ2mosomuAPiLMkU',
        template: 'elite',
        spawnX: 15,
        spawnY: 11,
      },
      {
        id: 'b2-terracotta-2',
        compendiumId: 'pathfinder-monster-core:yQ2mosomuAPiLMkU',
        template: 'elite',
        spawnX: 20,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-terracotta-glaze',
        name: 'Runed Terracotta Kiln-Shard',
        gpValue: 28,
        description: 'Warm red-clay sigil etched with an older Sunbough animation ward that someone hastily altered.',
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
    title: 'Timber Vault Wood Construct',
    subtitle: 'Book 2, Chapter 1 · Old Storeroom Wing',
    description:
      'Freshly carved cedar limbs bolt together out of the lumber stacks with a splintering crack! Half-finished joinery stamps along its chest point to a skilled Kafira woodcarver.',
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
        id: 'b2-wood-construct',
        compendiumId: 'pathfinder-monster-core-2:9Gex7SavD3YJDPBs',
        template: 'weak',
        spawnX: 4,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-carvers-mark',
        name: 'Cedar Joint Stamped with a Halfling Artisan’s Sun-Chisel',
        gpValue: 35,
        description: 'Distinctive craftsman’s stamp traceable later to Woodcarver Gona’s workshop in Kafira.',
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
    expectedSeverity: 'Low',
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
        id: 'b2-lab-cobra',
        compendiumId: 'pathfinder-monster-core-2:pzCgOvNPish9QlTC',
        template: 'weak',
        spawnX: 5,
        spawnY: 3,
      },
      {
        id: 'b2-lab-viper',
        compendiumId: 'pathfinder-monster-core:AJ5LuNMVPLCydryP',
        spawnX: 3,
        spawnY: 3,
      },
    ],
    lootDrops: [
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
        spawnX: 5,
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
    title: 'Rampaging Storm-Beast & Panicked Elephant Bird',
    subtitle: 'Book 2, Chapter 1 · Mada’s Southeast Enclosure',
    description:
      'Crackling blue sparks dance around the large southeast pen as a storm-charged savannah beast surges through the unlatched gate beside a frantic, golden-plumed elephant bird.',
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
        id: 'b2-storm-beast',
        compendiumId: 'pathfinder-monster-core-2:UIRu1RDIjv8ueYJr',
        template: 'elite',
        spawnX: 24,
        spawnY: 15,
      },
      {
        id: 'b2-panicked-bird',
        compendiumId: 'pathfinder-monster-core-2:Mlgww6QXZoJt4WLF',
        spawnX: 23,
        spawnY: 13,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-frogkin-pick',
        name: 'Frog-Kin Extended Brass Lockpick & Menagerie Voucher',
        gpValue: 50,
        description: 'A distinctive long-handled burglar’s pick sized for webbed hands—pointing straight to Kafira’s Swamp Queen.',
      },
    ],
  },

  // ── SESSION 5 · CHAPTER 2A: SERVICE TO KAFIRA (LEVEL 5) ──────────────────

  rethorGangShack: {
    id: 'sunbough-b2-rethor-shack',
    title: 'Raid on Rethor’s Canal-Edge Shack',
    subtitle: 'Book 2, Chapter 2A · Busker Woes',
    description:
      'Around the blazing stone firepit inside the timber hideout, Rethor’s lizardfolk extortion crew guards crates of stolen busker instruments and bronze chimes—just before the Marsh Queen’s enforcers arrive to silence them.',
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
        id: 'b2-rethor-brute',
        compendiumId: 'pathfinder-monster-core:FFnsYr2aIfDGnUVS',
        spawnX: 6,
        spawnY: 6,
      },
      {
        id: 'b2-rethor-scout-1',
        compendiumId: 'pathfinder-monster-core:gGdIV6uUHzX23vz6',
        template: 'elite',
        spawnX: 8,
        spawnY: 4,
      },
      {
        id: 'b2-rethor-scout-2',
        compendiumId: 'pathfinder-monster-core:gGdIV6uUHzX23vz6',
        template: 'elite',
        spawnX: 3,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-busker-instruments',
        name: 'Stolen Busker Instruments & Marsh Queen’s Protection Ledger',
        gpValue: 65,
        description: 'Returning the instruments wins the street performers’ gratitude, while the ledger maps tribute drops to Thieves’ Swamp.',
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
    expectedSeverity: 'Low',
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
        id: 'b2-cinder-whisker',
        compendiumId: 'pathfinder-monster-core:zpd6b6UPP72ZELCj',
        template: 'elite',
        spawnX: 4,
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
    title: 'Agitated Flytraps & Acidic Jelly',
    subtitle: 'Book 2, Chapter 2A · Carnivorous Gardens',
    description:
      'Around the vine-draped stone gazebo of the Carnivorous Gardens, two sickened snapping flytraps thrash wildly as a corrosive amber jelly spills out from their blackened roots!',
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
        compendiumId: 'pathfinder-monster-core:vRAdYovWcy2euwuL',
        spawnX: 6,
        spawnY: 5,
      },
      {
        id: 'b2-flytrap-2',
        compendiumId: 'pathfinder-monster-core:vRAdYovWcy2euwuL',
        spawnX: 6,
        spawnY: 10,
      },
      {
        id: 'b2-amber-jelly',
        compendiumId: 'pathfinder-monster-core:C1MfXltrIJRnFaZg',
        spawnX: 8,
        spawnY: 8,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-ooze-vial',
        name: 'Mutated Alchemical Runoff Sample',
        gpValue: 50,
        description: 'Traces directly to the same caustic insect-acid solvent found in the Old Storeroom Wing.',
      },
    ],
  },

  gardensVerdurousOoze: {
    id: 'sunbough-b2-gardens-verdurous',
    title: 'Heart of the Bloom: Verdurous Ooze',
    subtitle: 'Book 2, Chapter 2A · Carnivorous Gardens Climax',
    description:
      'From the mossy stones beneath the conservatory’s curved wooden bench rises a glistening emerald Verdurous Ooze trailed by a grasping String Slime, gorged on spilled serpentfolk alchemical reagents!',
    intendedPartyLevel: 5,
    expectedSeverity: 'Moderate',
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
        id: 'b2-verdurous-ooze',
        compendiumId: 'pathfinder-monster-core-2:GOQPbXk8HZDypZzd',
        spawnX: 7,
        spawnY: 7,
      },
      {
        id: 'b2-string-slime',
        compendiumId: 'pathfinder-monster-core:r3EXyntNIazKf2gP',
        spawnX: 5,
        spawnY: 6,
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
      'Across the sandy subterranean riverbank beside the poised northern boulder deadfall, two soot-scarred Fireskin Minotaurs and a crackling Filth Fire guard the iron portcullis to Furnace-Pot Uba’s lair.',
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
        template: 'elite',
        spawnX: 8,
        spawnY: 10,
      },
      {
        id: 'b2-forge-minotaur-2',
        compendiumId: 'pathfinder-monster-core:vN2alMciNlKpBpKN',
        template: 'elite',
        spawnX: 10,
        spawnY: 12,
      },
      {
        id: 'b2-forge-filth-fire',
        compendiumId: 'pathfinder-monster-core-2:vdXh2dETJ21UlgUg',
        spawnX: 11,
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
    expectedSeverity: 'Severe',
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
        id: 'b2-furnace-uba',
        compendiumId: 'pathfinder-npc-core:SK7BA4K7ALWtfNBe',
        template: 'elite',
        spawnX: 25,
        spawnY: 10,
      },
      {
        id: 'b2-forge-hellcat',
        compendiumId: 'pathfinder-monster-core-2:U0pKGj1yJemGAXyc',
        spawnX: 24,
        spawnY: 11,
      },
      {
        id: 'b2-forge-ember',
        compendiumId: 'pathfinder-monster-core-2:vdXh2dETJ21UlgUg',
        spawnX: 26,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-uba-contract',
        name: 'Forged Sunbough Research Contract & Ember-Pot Formula Book',
        gpValue: 110,
        description: 'Signed by the exact disguised serpentfolk spies who cheated Uba and framed the Collegium.',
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
        spawnX: 8,
        spawnY: 11,
      },
      {
        id: 'b2-jungle-drake-2',
        compendiumId: 'pathfinder-monster-core:aYDbWuOj66nve8r4',
        spawnX: 9,
        spawnY: 12,
      },
    ],
    lootDrops: [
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
    title: 'Old Thrasher & the Marsh Bridges',
    subtitle: 'Book 2, Chapter 2B · Thieves’ Swamp',
    description:
      'As your cohort crosses the narrow plank bridges into Thieves’ Swamp, the massive marsh guardian Old Thrasher lunges from the turquoise reeds alongside two frog-kin sentries—unless you blew the brass keeper whistle you recovered!',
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
        id: 'b2-old-thrasher',
        compendiumId: 'pathfinder-monster-core-2:XmuMPoHv108sHJOu',
        template: 'weak',
        spawnX: 15,
        spawnY: 11,
      },
      {
        id: 'b2-marsh-sentry-1',
        compendiumId: 'pathfinder-monster-core:F2Xhn4rqPAj55w3O',
        template: 'elite',
        spawnX: 10,
        spawnY: 6,
      },
      {
        id: 'b2-marsh-sentry-2',
        compendiumId: 'pathfinder-monster-core:F2Xhn4rqPAj55w3O',
        template: 'elite',
        spawnX: 12,
        spawnY: 7,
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

  swampBridgeCourt: {
    id: 'sunbough-b2-swamp-bridge-court',
    title: 'Vesper-Scale’s Court on Dragonfly Bridge',
    subtitle: 'Book 2, Chapter 2B · Dragonfly Bridge',
    description:
      'Draped in stolen silk ribbons across the timber span of Dragonfly Bridge, the vain iridescent river-drake Vesper-Scale blocks the approach to the Octagonal Hall beside two marsh-sentry escorts—unless your cohort wins her over with a dazzling Folklorist ode!',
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
        id: 'b2-vesper-scale',
        compendiumId: 'pathfinder-monster-core:aYDbWuOj66nve8r4',
        template: 'weak',
        spawnX: 23,
        spawnY: 10,
      },
      {
        id: 'b2-bridge-sentry-1',
        compendiumId: 'pathfinder-monster-core:F2Xhn4rqPAj55w3O',
        spawnX: 24,
        spawnY: 11,
      },
      {
        id: 'b2-bridge-sentry-2',
        compendiumId: 'pathfinder-monster-core:F2Xhn4rqPAj55w3O',
        spawnX: 24,
        spawnY: 12,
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
      'Inside the grand octagonal hall atop the northeast marsh island, Lady Frog-Foot ("The Marsh Queen"), her turncoat dwarven enforcer, and an acrobatic lieutenant fight fiercely—remember Kafira’s civic warrant calls for a live arrest!',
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
        description: 'Kafira wants a live arrest. Once her crew is broken, demand their surrender.',
        completionText: 'Lady Frog-Foot drops her blade and holds out her wrists. Kafira has its live arrest.',
      }),
    ],
    creatures: [
      {
        id: 'b2-lady-frog-foot',
        compendiumId: 'pathfinder-npc-core:PXukrrvpLA40chXN',
        template: 'elite',
        spawnX: 25,
        spawnY: 4,
      },
      {
        id: 'b2-turncoat-dwarf',
        compendiumId: 'pathfinder-monster-core:nEB0UekUmP5L8Tj8',
        template: 'elite',
        spawnX: 24,
        spawnY: 5,
      },
      {
        id: 'b2-marsh-acrobat',
        compendiumId: 'pathfinder-npc-core:AxB7Sh2Bbt9AcDPp',
        template: 'weak',
        spawnX: 26,
        spawnY: 5,
      },
    ],
    lootDrops: [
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
      'Before halfling woodcarver Gona can hand over the wax-sealed blueprints for the custom wooden limbs he carved for the "Magistrate-Mayor," an elven assassin drops from the dark eastern tree beside a swooping giant eagle!',
    intendedPartyLevel: 6,
    expectedSeverity: 'Moderate',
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
        id: 'b2-yard-assassin',
        compendiumId: 'pathfinder-npc-core:jOASgCgSyk3enLfP',
        template: 'weak',
        spawnX: 9,
        spawnY: 10,
      },
      {
        id: 'b2-yard-eagle',
        compendiumId: 'pathfinder-monster-core:XEjkJ8fQqLc02hrU',
        template: 'elite',
        spawnX: 8,
        spawnY: 13,
      },
    ],
    lootDrops: [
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
    title: 'Disguised Sentries at the Reflecting Pool',
    subtitle: 'Book 2, Chapter 3 · Flooded Manor Vestibule (G1–G2)',
    description:
      'Beyond the curved stone entrance steps, disguised serpentfolk posing as drenched manor retainers drop their illusions around the turquoise reflecting pool and draw venom-coated blades!',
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
        id: 'b2-manor-spy-1',
        compendiumId: 'pathfinder-monster-core:y2w2jjs2O3gP0H5v',
        template: 'elite',
        spawnX: 7,
        spawnY: 25,
      },
      {
        id: 'b2-manor-spy-2',
        compendiumId: 'pathfinder-monster-core:y2w2jjs2O3gP0H5v',
        template: 'elite',
        spawnX: 16,
        spawnY: 25,
      },
      {
        id: 'b2-manor-guard-1',
        compendiumId: 'pathfinder-monster-core:MXSKccQqbQqQ77Ii',
        template: 'weak',
        spawnX: 12,
        spawnY: 24,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-hat-disguise',
        name: 'Tarnished Hat of Disguise & Manor Floor Plan',
        gpValue: 95,
        description: 'Shows the canal breach points and the raised dry northern wing.',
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
    expectedSeverity: 'Moderate',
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
        template: 'elite',
        spawnX: 5,
        spawnY: 19,
      },
      {
        id: 'b2-dining-cobra-2',
        compendiumId: 'pathfinder-monster-core-2:pzCgOvNPish9QlTC',
        template: 'elite',
        spawnX: 7,
        spawnY: 20,
      },
      {
        id: 'b2-dining-cobra-3',
        compendiumId: 'pathfinder-monster-core-2:pzCgOvNPish9QlTC',
        spawnX: 6,
        spawnY: 17,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-silver-service',
        name: 'Engraved Kafira Civic Silverware & Antivenom Draughts (2)',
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
        compendiumId: 'pathfinder-monster-core-2:peCOXs71JT57JLsn',
        template: 'elite',
        spawnX: 4,
        spawnY: 11,
      },
      {
        id: 'b2-grodair-2',
        compendiumId: 'pathfinder-monster-core-2:peCOXs71JT57JLsn',
        template: 'elite',
        spawnX: 6,
        spawnY: 11,
      },
      {
        id: 'b2-grodair-3',
        compendiumId: 'pathfinder-monster-core-2:peCOXs71JT57JLsn',
        spawnX: 5,
        spawnY: 13,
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
        id: 'b2-ballroom-leviathan',
        compendiumId: 'pathfinder-monster-core:xC6v5Ef8mDt05QFK',
        spawnX: 18,
        spawnY: 19,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-masterwork-drum',
        name: 'Resonant River-Hide Talking Drum',
        gpValue: 120,
        description: 'Prized Kafira percussion instrument fished intact from the flooded music wing.',
      },
    ],
  },

  manorUpperMeeting: {
    id: 'sunbough-b2-manor-upper-meeting',
    title: 'Dweomercat & Serpent Cabal of the Dry Hall',
    subtitle: 'Book 2, Chapter 3 · Raised Meeting Room (G8)',
    description:
      'Climbing the curved stone steps above the floodline, your cohort crashes a heated strategy council around the round table: a shimmering Dweomercat prowls beside a Venom-Caller priest and an armored Aapoph sentinel!',
    intendedPartyLevel: 7,
    expectedSeverity: 'Severe',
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
        id: 'b2-upper-dweomercat',
        compendiumId: 'pathfinder-monster-core-2:Of7WVNrWgvkwctfE',
        spawnX: 9,
        spawnY: 7,
      },
      {
        id: 'b2-upper-venom-caller',
        compendiumId: 'pathfinder-npc-core:MKwLXGzr48qU0hZR',
        spawnX: 12,
        spawnY: 6,
      },
      {
        id: 'b2-upper-granitescale',
        compendiumId: 'pathfinder-monster-core:MXSKccQqbQqQ77Ii',
        template: 'elite',
        spawnX: 14,
        spawnY: 7,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-metal-journal',
        name: 'Locked Iron Serpentfolk Journal & Cell Key',
        gpValue: 145,
        description: 'Documents the infiltrators’ obsession with the caustic insect-egg kept inside Instructor Koride’s domed lab—and unlocks the real Magistrate-Mayor’s room (G10).',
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
    expectedSeverity: 'Severe',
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
        id: 'b2-boss-salathar',
        compendiumId: 'pathfinder-npc-core:P8Rd7OxbsyH9GmNM',
        template: 'elite',
        spawnX: 12,
        spawnY: 3,
      },
      {
        id: 'b2-boss-honor-guard',
        compendiumId: 'pathfinder-monster-core:MXSKccQqbQqQ77Ii',
        template: 'elite',
        spawnX: 11,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b2-salathar-mirror',
        name: 'Mirror-Tongue’s Illusionist Signet & Magisterial Seal',
        gpValue: 220,
        description: 'Breaks the serpentfolk hold over Kafira’s civic hall and proves Magistrate-Mayor Asani’s innocence.',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const SUNBOUGH_BOOK2_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  SUNBOUGH_BOOK2_ENCOUNTER_MAP,
);
