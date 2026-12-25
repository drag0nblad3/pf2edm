import { acceptSurrender, calmFoes } from './fightObjectives';
import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { SUNBOUGH_BOOK3_MAPS } from './maps';

/**
 * Single source of truth for all 27 Book 3 tactical encounters in
 * Canopy of a Thousand Voices (Book 3: Howl of the Endless Tempest, Levels 8–11).
 * Every spec uses verified pinned Foundry Monster Core / NPC Core creature IDs,
 * exact PF2e XP threat math, and coordinates calibrated to the enlarged Book 3
 * VTT grid specs in SUNBOUGH_BOOK3_MAPS.
 */
export const SUNBOUGH_BOOK3_ENCOUNTER_MAP = {
  // ── SESSION 8 · CHAPTER 1: THE MISSING STUDENT & RED-SILT RUINS (LEVEL 8) ──

  runawayExperiment: {
    id: 'sunbough-b3-runaway-experiment',
    title: 'Runaway Evocation Refuse-Eater in Spire Dormitory',
    subtitle: 'Book 3, Chapter 1 · Spire Dormitory West Wing (18×12)',
    description:
      'Goss’s unstable arcane refuse-eater has split into two caustic slimes rampaging past the mosaic common lounge and dorm bedrooms! Striking with a crystal sample vial recovers vital diagnostic residue while keeping the students safe.',
    intendedPartyLevel: 8,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK3_MAPS.runawayExperiment.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.runawayExperiment.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.runawayExperiment.url,
    ambientLight: 'bright',
    hasSpectators: true,
    terrainTiles: [
      { x: 4, y: 4, terrain: 'difficult', label: 'Overturned study desk' },
      { x: 8, y: 4, terrain: 'difficult', label: 'Spilled reagent trunk' },
      { x: 14, y: 3, terrain: 'difficult', label: 'Steaming bathhouse basin' },
      { x: 14, y: 8, terrain: 'difficult', label: 'Slippery washroom tile' },
    ],
    pcSpawns: [
      { x: 2, y: 5 },
      { x: 2, y: 6 },
      { x: 3, y: 5 },
      { x: 3, y: 6 },
    ],
    creatures: [
      {
        id: 'b3-refuse-ooze-alpha',
        name: 'Evocation Refuse-Eater',
        compendiumId: 'pathfinder-monster-core-2:GOQPbXk8HZDypZzd',
        template: 'elite',
        spawnX: 9,
        spawnY: 5,
      },
      {
        id: 'b3-refuse-ooze-bud',
        name: 'Split Caustic Bud',
        compendiumId: 'pathfinder-monster-core-2:GOQPbXk8HZDypZzd',
        template: 'elite',
        spawnX: 11,
        spawnY: 7,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-ooze-sample',
        name: 'Stabilized Evocation Crystal Sample Vial',
        gpValue: 90,
        description: 'Glowing reagent sample salvaged from the refuse-eater—proves the mishap was accidental and earns Goss’s heartfelt thanks.',
      },
    ],
  },

  sparringOnyija: {
    id: 'sunbough-b3-sparring-onyija',
    title: 'Sparring & Study: Appraisal Duel With Onyija',
    subtitle: 'Book 3, Chapter 1 · Sunbough Sparring Field (18×12)',
    description:
      'Your fierce staff-magus student Onyija steps into the chalked ring demanding a genuine faculty evaluation. Keep strikes nonlethal, read her arcane footwork, and build Appraisal Points until she yields with hard-won respect.',
    intendedPartyLevel: 8,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK3_MAPS.sparringAndStudy.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.sparringAndStudy.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.sparringAndStudy.url,
    ambientLight: 'bright',
    hasSpectators: true,
    terrainTiles: [
      { x: 6, y: 5, terrain: 'difficult', label: 'Roped sand pit edge' },
      { x: 7, y: 6, terrain: 'difficult', label: 'Deep sparring sand' },
      { x: 11, y: 4, terrain: 'difficult', label: 'Chalked stone ring border' },
      { x: 14, y: 3, terrain: 'difficult', label: 'Practice dummy rack' },
    ],
    pcSpawns: [
      { x: 5, y: 5 },
      { x: 5, y: 6 },
      { x: 4, y: 5 },
      { x: 4, y: 6 },
    ],
    objectives: [
      acceptSurrender({
        id: 'onyija-yields',
        title: 'Offer Onyija a Draw',
        level: 9,
        skills: ['diplomacy', 'arcana', 'athletics'],
        description: 'Once she has shown her best, a fair appraisal earns her respect.',
        completionText: 'Onyija grounds her staff, breathing hard, and bows. She yields.',
      }),
    ],
    creatures: [
      {
        id: 'b3-onyija-duelist',
        name: 'Onyija, Staff-Magus Student',
        compendiumId: 'pathfinder-npc-core:P8Rd7OxbsyH9GmNM',
        template: 'elite',
        spawnX: 11,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-onyija-notes',
        name: 'Onyija’s Annotated Staff-Stance Folio',
        gpValue: 75,
        description: 'Meticulous martial-spell notes showing genuine admiration once you diagnose her overextended backstep.',
      },
    ],
  },

  mockingCries: {
    id: 'sunbough-b3-mocking-cries',
    title: 'Mocking Cries at the Mirror-Pond Clearing',
    subtitle: 'Book 3, Chapter 1 · Western Frontier Trail (24×16)',
    description:
      'Plaintive cries mimicking a lost scholar lure travelers toward a tranquil lily-rimmed pond. Four predatory screech-harriers dive from the canopy while a bloated carnivorous pitcher-plant lunges from the boggy shore.',
    intendedPartyLevel: 8,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.mockingCries.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.mockingCries.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.mockingCries.url,
    ambientLight: 'bright',
    naturalRegion: 'forest',
    isAmbush: true,
    terrainTiles: [
      { x: 12, y: 6, terrain: 'difficult', label: 'Lily-choked rainwater pond' },
      { x: 13, y: 6, terrain: 'difficult', label: 'Lily-choked rainwater pond' },
      { x: 14, y: 6, terrain: 'difficult', label: 'Lily-choked rainwater pond' },
      { x: 13, y: 8, terrain: 'difficult', label: 'Deep pond silt' },
      { x: 14, y: 8, terrain: 'difficult', label: 'Deep pond silt' },
      { x: 11, y: 7, terrain: 'difficult', label: 'Mossy bank boulders' },
    ],
    pcSpawns: [
      { x: 3, y: 7 },
      { x: 3, y: 8 },
      { x: 4, y: 7 },
      { x: 4, y: 8 },
    ],
    creatures: [
      {
        id: 'b3-mimic-owl-1',
        name: 'Mimicking Screech-Harrier',
        compendiumId: 'pathfinder-monster-core:uBNm3R9wbLTPrM9i',
        spawnX: 9,
        spawnY: 2,
        spawnElevationFt: 15,
      },
      {
        id: 'b3-mimic-owl-2',
        name: 'Mimicking Screech-Harrier',
        compendiumId: 'pathfinder-monster-core:uBNm3R9wbLTPrM9i',
        spawnX: 17,
        spawnY: 2,
        spawnElevationFt: 15,
      },
      {
        id: 'b3-mimic-owl-3',
        name: 'Mimicking Screech-Harrier',
        compendiumId: 'pathfinder-monster-core:uBNm3R9wbLTPrM9i',
        spawnX: 11,
        spawnY: 13,
        spawnElevationFt: 15,
      },
      {
        id: 'b3-mimic-owl-4',
        name: 'Mimicking Screech-Harrier',
        compendiumId: 'pathfinder-monster-core:uBNm3R9wbLTPrM9i',
        spawnX: 19,
        spawnY: 12,
        spawnElevationFt: 15,
      },
      {
        id: 'b3-pitcher-plant',
        name: 'Silt-Bank Pitcher Snaptrap',
        compendiumId: 'pathfinder-monster-core:ka7bXO7HIfBxk8Gy',
        template: 'weak',
        spawnX: 10,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-pond-satchel',
        name: 'Waterlogged Messenger Satchel & Silver Compass',
        gpValue: 140,
        description: 'Recovered from the pitcher-plant’s roots—contains an old river survey marking Silt-Red Lake’s sulfurous vents.',
      },
    ],
  },

  shakingBones: {
    id: 'sunbough-b3-shaking-bones',
    title: 'Shaking Bones on the Red-Mud Flats',
    subtitle: 'Book 3, Chapter 1 · Silt-Mud Bone Field (24×16)',
    description:
      'A rogue necromancer and her bone-harvesting brigands scatter across rust-red mud flats strewn with ancient megafauna fossils—and the moment her necrotic tether snaps, a colossal Tyrannosaurus Skeleton lurches upright!',
    intendedPartyLevel: 8,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.shakingBones.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.shakingBones.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.shakingBones.url,
    ambientLight: 'bright',
    naturalRegion: 'plains',
    terrainTiles: [
      { x: 9, y: 7, terrain: 'difficult', label: 'Sucking red-silt mud' },
      { x: 10, y: 7, terrain: 'difficult', label: 'Sucking red-silt mud' },
      { x: 11, y: 7, terrain: 'difficult', label: 'Sucking red-silt mud' },
      { x: 12, y: 8, terrain: 'difficult', label: 'Sucking red-silt mud' },
      { x: 13, y: 8, terrain: 'difficult', label: 'Bleached ribcage debris' },
      { x: 15, y: 4, terrain: 'difficult', label: 'Fossil skull ridge' },
    ],
    pcSpawns: [
      { x: 3, y: 6 },
      { x: 3, y: 8 },
      { x: 4, y: 7 },
      { x: 4, y: 9 },
    ],
    creatures: [
      {
        id: 'b3-bone-necromancer',
        name: 'Silt-Flats Bone Necromancer',
        compendiumId: 'pathfinder-npc-core:BcSzGmSxCn0uWkxU',
        template: 'elite',
        spawnX: 16,
        spawnY: 6,
      },
      {
        id: 'b3-gang-raider-1',
        name: 'Bone-Gang Cutthroat',
        compendiumId: 'pathfinder-npc-core:Yl6pxCXAoFECt89L',
        template: 'elite',
        spawnX: 13,
        spawnY: 4,
      },
      {
        id: 'b3-gang-raider-2',
        name: 'Bone-Gang Cutthroat',
        compendiumId: 'pathfinder-npc-core:Yl6pxCXAoFECt89L',
        template: 'elite',
        spawnX: 14,
        spawnY: 11,
      },
      {
        id: 'b3-tyrannosaurus-skeleton',
        name: 'Awakened Tyrannosaurus Skeleton',
        compendiumId: 'pathfinder-monster-core-2:SpvzECYhPp7rKLA1',
        spawnX: 18,
        spawnY: 8,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-raider-ledger',
        name: 'Necromancer’s Bone-Tally & Trident-Raider Sketch',
        gpValue: 185,
        description: 'Interrogated survivors (or this ledger) identify the northern trident-raiders as the Knights of the Squall under Ajban Kimora.',
      },
    ],
  },

  thiavoMercenaries: {
    id: 'sunbough-b3-thiavo-mercenaries',
    title: 'Ambush at the Red-Silt Curtain Wall (Thiavo the Swift)',
    subtitle: 'Book 3, Chapter 1 · Ruins of Red-Silt Camp (24×32)',
    description:
      'Ruthless halfling treasure-seeker Thiavo the Swift drops his disarming smile, brandishing a chaotic rod of wonder and alchemical fire while his mercenaries rush from the southeast expedition camp!',
    intendedPartyLevel: 8,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 16, y: 25, terrain: 'difficult', label: 'Broken sandstone bastion rubble' },
      { x: 17, y: 26, terrain: 'difficult', label: 'Collapsed wall blocks' },
      { x: 19, y: 28, terrain: 'difficult', label: 'Campfire & supply crates' },
      { x: 14, y: 26, terrain: 'difficult', label: 'Silt-caked fissure' },
    ],
    pcSpawns: [
      { x: 13, y: 28 },
      { x: 14, y: 28 },
      { x: 13, y: 29 },
      { x: 14, y: 29 },
    ],
    creatures: [
      {
        id: 'b3-thiavo-swift',
        name: 'Thiavo the Swift (Treasure Seeker)',
        compendiumId: 'pathfinder-npc-core:Dd7E7pMKxPhrXaa8',
        spawnX: 18,
        spawnY: 27,
      },
      {
        id: 'b3-thiavo-merc-1',
        name: 'Hired Ruin-Guard',
        compendiumId: 'pathfinder-npc-core:vEdg4AXGWfet1Cgy',
        spawnX: 17,
        spawnY: 26,
      },
      {
        id: 'b3-thiavo-merc-2',
        name: 'Hired Ruin-Guard',
        compendiumId: 'pathfinder-npc-core:vEdg4AXGWfet1Cgy',
        spawnX: 20,
        spawnY: 26,
      },
      {
        id: 'b3-thiavo-merc-3',
        name: 'Hired Ruin-Guard',
        compendiumId: 'pathfinder-npc-core:vEdg4AXGWfet1Cgy',
        spawnX: 19,
        spawnY: 29,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-thiavo-rod',
        name: 'Thiavo’s Rod of Wonder & Moderate Alchemist’s Fire (4)',
        gpValue: 420,
        description: 'A supple fighting-stick imbued with wild magic alongside Thiavo’s forged bronze royal medallion.',
      },
    ],
  },

  screamingSulfurTower: {
    id: 'sunbough-b3-screaming-sulfur',
    title: 'Screaming Sulfur of the Collapsed Drum Tower',
    subtitle: 'Book 3, Chapter 1 · Ruins of Red-Silt (Area A2, 24×32)',
    description:
      'A swirling yellow cloud of countless gasping, featureless faces billows from the ruined round tower near the crimson shore—an incorporeal Screaming Sulfur born from Silt-Red Lake’s deadly volcanic fumes.',
    intendedPartyLevel: 8,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 8, y: 17, terrain: 'difficult', label: 'Fallen masonry ring' },
      { x: 9, y: 18, terrain: 'difficult', label: 'Cracked flagstone floor' },
      { x: 11, y: 18, terrain: 'difficult', label: 'Sulfurous lake silt' },
    ],
    pcSpawns: [
      { x: 12, y: 21 },
      { x: 13, y: 21 },
      { x: 12, y: 22 },
      { x: 13, y: 22 },
    ],
    creatures: [
      {
        id: 'b3-screaming-sulfur',
        name: 'Screaming Sulfur',
        compendiumId: 'pathfinder-monster-core:LN7MXD38Zs2bDoW6',
        spawnX: 9,
        spawnY: 18,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-barricade-stones',
        name: 'Ancient Red-Silt Barricade Stones (2 Cubes)',
        gpValue: 160,
        description: 'Geometric magic pebbles that instantly expand into solid 20-foot stone walls on command.',
      },
    ],
  },

  bogMummyAmalgamation: {
    id: 'sunbough-b3-bog-mummies',
    title: 'Bog Mummy Amalgamation at the Mural Hall',
    subtitle: 'Book 3, Chapter 1 · Ruins of Red-Silt (Area A6, 24×32)',
    description:
      'Preserved in crimson mineral silt beneath a colossal mosaic of soaring cloud dragons, a towering amalgam of fused bog mummies rises alongside three silt-caked guardians—clutching a gleaming golden Dragon Rune Bracelet!',
    intendedPartyLevel: 8,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 14, y: 12, terrain: 'difficult', label: 'Shattered mosaic column' },
      { x: 14, y: 13, terrain: 'difficult', label: 'Collapsed mural tiles' },
      { x: 16, y: 11, terrain: 'difficult', label: 'Red-silt drainage trench' },
    ],
    pcSpawns: [
      { x: 15, y: 17 },
      { x: 16, y: 17 },
      { x: 15, y: 18 },
      { x: 16, y: 18 },
    ],
    creatures: [
      {
        id: 'b3-mummy-amalgam',
        name: 'Bog Mummy Amalgamation',
        compendiumId: 'pathfinder-monster-core:Ro49rEZwBLkkoEKE',
        spawnX: 14,
        spawnY: 13,
      },
      {
        id: 'b3-bog-mummy-1',
        name: 'Silt-Preserved Bog Mummy',
        compendiumId: 'pathfinder-monster-core:XZWUQklzWF6YFPmG',
        spawnX: 13,
        spawnY: 14,
      },
      {
        id: 'b3-bog-mummy-2',
        name: 'Silt-Preserved Bog Mummy',
        compendiumId: 'pathfinder-monster-core:XZWUQklzWF6YFPmG',
        spawnX: 16,
        spawnY: 14,
      },
      {
        id: 'b3-bog-mummy-3',
        name: 'Silt-Preserved Bog Mummy',
        compendiumId: 'pathfinder-monster-core:XZWUQklzWF6YFPmG',
        spawnX: 14,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-dragon-bracelet',
        name: 'Cloud Dragon Rune Bracelet (Ixama Relic)',
        gpValue: 1400,
        description: 'Polished golden bracelet etched in Draconic around a cloud dragon scale (+2 Diplomacy with cloud dragons, +2 vs dragon fear).',
      },
    ],
  },

  ixamaCloudDragon: {
    id: 'sunbough-b3-ixama-dragon',
    title: 'Ixama, Poison-Wracked Cloud Dragon of Red-Silt',
    subtitle: 'Book 3, Chapter 1 Climax · Sealed Hatchery (Area A7–A8, 24×32)',
    description:
      'Centuries of volcanic gas from Silt-Red Lake have clouded the ancient cloud dragon Ixama’s memory and shriveled her eyes into sky-blue gems. If your Remind parley fails, lightning and mist erupt across the shoreline ruins!',
    intendedPartyLevel: 8,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 4, y: 17, terrain: 'difficult', label: 'Crumbled hatchery dome' },
      { x: 5, y: 18, terrain: 'difficult', label: 'Petrified egg plinth' },
      { x: 6, y: 15, terrain: 'difficult', label: 'Crimson volcanic shoal' },
      { x: 7, y: 16, terrain: 'difficult', label: 'Misty stone archway' },
    ],
    pcSpawns: [
      { x: 9, y: 20 },
      { x: 10, y: 20 },
      { x: 9, y: 21 },
      { x: 10, y: 21 },
    ],
    creatures: [
      {
        id: 'b3-ixama-cloud-dragon',
        name: 'Ixama, Poison-Wracked Cloud Dragon',
        compendiumId: 'pathfinder-monster-core:awrILpXoGooQKEui',
        spawnX: 5,
        spawnY: 17,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-ixama-eye-talisman',
        name: 'Sky-Blue Mist-Sight Talisman & Exploration Lens',
        gpValue: 1150,
        description: 'Alchemically crystallized mist-piercing talisman paired with a Detecting Exploration Lens from the ancient vault.',
      },
    ],
  },

  // ── SESSION 9 · CHAPTER 2: VANISHED VILLAGERS & SAVANNA PURSUIT (LEVEL 9) ──

  aerialPredator: {
    id: 'sunbough-b3-aerial-predator',
    title: 'Aerial Predator Above the Stony Escarpment',
    subtitle: 'Book 3, Chapter 2 · Baobab Plains Ridge (30×20)',
    description:
      'Thunderous wingbeats shadow the rain-pooled savanna track as a huge leathery sky-stalker and its two juveniles stoop toward your expedition pack—though offering fresh rations or calming magic can avert bloodshed.',
    intendedPartyLevel: 9,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK3_MAPS.aerialPredator.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.aerialPredator.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.aerialPredator.url,
    ambientLight: 'bright',
    naturalRegion: 'plains',
    terrainTiles: [
      { x: 16, y: 9, terrain: 'difficult', label: 'Sloped granite outcrop' },
      { x: 18, y: 9, terrain: 'difficult', label: 'Sloped granite outcrop' },
      { x: 19, y: 10, terrain: 'difficult', label: 'Cracked rock ledge' },
      { x: 8, y: 10, terrain: 'difficult', label: 'Rain-flooded cobble pool' },
    ],
    pcSpawns: [
      { x: 6, y: 15 },
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
    ],
    objectives: [
      calmFoes({
        id: 'feed-wing-matriarch',
        title: 'Offer Fresh Rations',
        level: 9,
        skills: ['nature', 'survival'],
        description: 'Food or calm handling can send the hunters away.',
        completionText: 'The matriarch snatches up the offering, and her young wheel after her into the clouds.',
      }),
    ],
    creatures: [
      {
        id: 'b3-kongamato-alpha',
        name: 'Savanna Wing-Matriarch',
        compendiumId: 'pathfinder-monster-core:S67oZ1mvVNz9FTUE',
        spawnX: 20,
        spawnY: 6,
        spawnElevationFt: 25,
      },
      {
        id: 'b3-kongamato-juv-1',
        name: 'Juvenile Wing-Stalker',
        compendiumId: 'pathfinder-monster-core:aYDbWuOj66nve8r4',
        template: 'elite',
        spawnX: 14,
        spawnY: 5,
        spawnElevationFt: 20,
      },
      {
        id: 'b3-kongamato-juv-2',
        name: 'Juvenile Wing-Stalker',
        compendiumId: 'pathfinder-monster-core:aYDbWuOj66nve8r4',
        template: 'elite',
        spawnX: 24,
        spawnY: 11,
        spawnElevationFt: 20,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-ridge-talisman',
        name: 'Storm-Quill Fletching & Raider Trail Ribbon',
        gpValue: 160,
        description: 'Torn blue-and-black ribbon confirming the abducted Kituva villagers were marched northwest across the savanna.',
      },
    ],
  },

  undeadKnightBharla: {
    id: 'sunbough-b3-undead-knight',
    title: 'Undead Knight: Bharla Sajor’s Cursed Vigil',
    subtitle: 'Book 3, Chapter 2 · Giant Shell Savanna Clearing (18×12)',
    description:
      'Cursed by a dying lizardfolk astrologer she slew during a raid, former Knights of the Squall captain Bharla Sajor stalks the savanna in blackened armor! Unless her armor is shattered or consecrated after battle, she will rejuvenate to strike the Scale-Lords camp.',
    intendedPartyLevel: 9,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK3_MAPS.undeadKnight.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.undeadKnight.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.undeadKnight.url,
    ambientLight: 'dim',
    naturalRegion: 'plains',
    terrainTiles: [
      { x: 4, y: 8, terrain: 'difficult', label: 'Colossal weathered tortoise shell' },
      { x: 5, y: 8, terrain: 'difficult', label: 'Colossal weathered tortoise shell' },
      { x: 10, y: 5, terrain: 'difficult', label: 'Stone-ringed burrow pit' },
      { x: 13, y: 8, terrain: 'difficult', label: 'Rain-swollen savanna gully' },
    ],
    pcSpawns: [
      { x: 7, y: 10 },
      { x: 8, y: 10 },
      { x: 9, y: 10 },
      { x: 10, y: 10 },
    ],
    creatures: [
      {
        id: 'b3-bharla-graveknight',
        name: 'Bharla Sajor (Cursed Graveknight)',
        compendiumId: 'pathfinder-monster-core:MCgSMT680ic6kr5k',
        spawnX: 9,
        spawnY: 4,
      },
      {
        id: 'b3-bharla-escort',
        name: 'Bharla’s Dread Outrider',
        compendiumId: 'pathfinder-monster-core:GNwLVbfFx8EPz7xO',
        spawnX: 12,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-bharla-insignia',
        name: 'Fish-Scale Trident Clasp & Cursed Plate Fragments',
        gpValue: 480,
        description: 'Destroying Bharla’s cursed plate prevents her rejuvenation and earns deep gratitude from the Savanna Scale-Lords.',
      },
    ],
  },

  bharlaVengeanceCamp: {
    id: 'sunbough-b3-bharla-vengeance',
    title: 'Bharla’s Vengeance at the Scale-Lords Camp',
    subtitle: 'Book 3, Chapter 2 · Savanna Scale-Lords Encampment (18×12)',
    description:
      'Because her cursed armor survived intact, Bharla Sajor storms the Savanna Scale-Lords camp at dusk with risen outriders! Fighting shoulder-to-shoulder beside Scout-Leader Krezak seals an unbreakable alliance.',
    intendedPartyLevel: 9,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.undeadKnight.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.undeadKnight.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.undeadKnight.url,
    ambientLight: 'dim',
    naturalRegion: 'plains',
    terrainTiles: [
      { x: 4, y: 8, terrain: 'difficult', label: 'Astrologer bone-shrine' },
      { x: 10, y: 5, terrain: 'difficult', label: 'Campfire hearth ring' },
      { x: 13, y: 8, terrain: 'difficult', label: 'Muddy creek bank' },
    ],
    pcSpawns: [
      { x: 6, y: 6 },
      { x: 7, y: 6 },
      { x: 7, y: 7 },
      { x: 8, y: 7 },
    ],
    creatures: [
      {
        id: 'b3-bharla-rejuvenated',
        name: 'Bharla Sajor (Rejuvenated)',
        compendiumId: 'pathfinder-monster-core:MCgSMT680ic6kr5k',
        spawnX: 14,
        spawnY: 5,
      },
      {
        id: 'b3-bharla-revenant-1',
        name: 'Risen Squall Revenant',
        compendiumId: 'pathfinder-monster-core:GNwLVbfFx8EPz7xO',
        template: 'elite',
        spawnX: 12,
        spawnY: 3,
      },
      {
        id: 'b3-bharla-revenant-2',
        name: 'Risen Squall Revenant',
        compendiumId: 'pathfinder-monster-core:GNwLVbfFx8EPz7xO',
        template: 'elite',
        spawnX: 14,
        spawnY: 8,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-star-blessed-charm',
        name: 'Scale-Lord Star-Reader Medallion',
        gpValue: 320,
        description: 'Gifted by Elder Star-Reader Zirra after shattering Bharla’s armor beside the clan.',
      },
    ],
  },

  baobabOrchardSentries: {
    id: 'sunbough-b3-baobab-sentries',
    title: 'Prisoner Shed Rescue at Baobab Orchard',
    subtitle: 'Book 3, Chapter 2 · Baobab Orchard Compound (Areas B1–B5, 30×20)',
    description:
      'Five escaped Kituva villagers huddle inside the northeast prisoner shed while a brutal Marsh Giant overseer, a Mire-Toad ritualist, and a giant frilled lizard patrol the dusty farmyard well!',
    intendedPartyLevel: 9,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK3_MAPS.baobabOrchard.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.baobabOrchard.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.baobabOrchard.url,
    ambientLight: 'bright',
    naturalRegion: 'forest',
    terrainTiles: [
      { x: 17, y: 15, terrain: 'difficult', label: 'Stone farmyard well' },
      { x: 19, y: 16, terrain: 'difficult', label: 'Stacked firewood pile' },
      { x: 20, y: 6, terrain: 'difficult', label: 'Farmhouse porch steps' },
      { x: 12, y: 8, terrain: 'difficult', label: 'Baobab tree trunk' },
    ],
    pcSpawns: [
      { x: 10, y: 12 },
      { x: 11, y: 12 },
      { x: 10, y: 13 },
      { x: 11, y: 13 },
    ],
    creatures: [
      {
        id: 'b3-orchard-marsh-giant',
        name: 'Orchard Marsh Giant Overseer',
        compendiumId: 'pathfinder-monster-core:tuuSayyL0A5R6hZh',
        spawnX: 21,
        spawnY: 10,
      },
      {
        id: 'b3-orchard-ritualist',
        name: 'Mire-Toad Ritualist',
        compendiumId: 'pathfinder-npc-core:MKwLXGzr48qU0hZR',
        template: 'elite',
        spawnX: 25,
        spawnY: 6,
      },
      {
        id: 'b3-orchard-lizard',
        name: 'Guard Frilled Lizard',
        compendiumId: 'pathfinder-monster-core:FFnsYr2aIfDGnUVS',
        template: 'elite',
        spawnX: 19,
        spawnY: 12,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-shed-keys',
        name: 'Iron Shed Keys & Kituva Escape Sketch',
        gpValue: 210,
        description: 'Frees five Kituva captives who confirm the remaining villagers were hauled north toward a skull-faced cliff prison.',
      },
    ],
  },

  baobabMobogoBarn: {
    id: 'sunbough-b3-baobab-mobogo',
    title: 'False Surrender in the Storage Barn (Mobogo)',
    subtitle: 'Book 3, Chapter 2 · Baobab Orchard Storage Barn (Area B6, 30×20)',
    description:
      'Hunched between two timber supply carts in the L-shaped stone barn, a massive bog-fiend Mobogo feigns surrender while its Mire-Toad hunter readies a flanking strike from the barrel alcove!',
    intendedPartyLevel: 9,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK3_MAPS.baobabOrchard.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.baobabOrchard.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.baobabOrchard.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 21, y: 15, terrain: 'difficult', label: 'Stacked cider barrels' },
      { x: 25, y: 16, terrain: 'difficult', label: 'Two-wheeled orchard cart' },
      { x: 27, y: 16, terrain: 'difficult', label: 'Two-wheeled orchard cart' },
    ],
    pcSpawns: [
      { x: 18, y: 12 },
      { x: 19, y: 12 },
      { x: 18, y: 13 },
      { x: 19, y: 13 },
    ],
    creatures: [
      {
        id: 'b3-barn-mobogo',
        name: 'Bog-Fiend Mobogo',
        compendiumId: 'pathfinder-monster-core-2:TQtISRsI3FI2ddBR',
        spawnX: 25,
        spawnY: 14,
      },
      {
        id: 'b3-barn-hunter',
        name: 'Mire-Toad Skirmisher',
        compendiumId: 'pathfinder-npc-core:XqIKuHK4R6yFOKbs',
        spawnX: 22,
        spawnY: 16,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-barn-cache',
        name: 'Moderate Red-Rib Gill Masks (2) & Supply Coin Pouch',
        gpValue: 340,
        description: 'Stashed alchemical breath-masks and silver raided from river merchants.',
      },
    ],
  },

  riverHippopotamus: {
    id: 'sunbough-b3-river-hippo',
    title: 'Crossing the River: Bloodied Behemoth Hippopotamus',
    subtitle: 'Book 3, Chapter 2 · Turquoise River Ford (24×16)',
    description:
      'Injured by fleeing Knights of the Squall spears, an enraged Behemoth Hippopotamus thrashes across the shallow sandbar ford! Healing its wounds and calming its panic lets your party cross peacefully without a fight.',
    intendedPartyLevel: 9,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK3_MAPS.crossingTheRiver.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.crossingTheRiver.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.crossingTheRiver.url,
    ambientLight: 'bright',
    naturalRegion: 'aquatic',
    terrainTiles: [
      { x: 9, y: 6, terrain: 'difficult', label: 'Bleached driftwood snag' },
      { x: 10, y: 4, terrain: 'difficult', label: 'Swift turquoise river current' },
      { x: 12, y: 4, terrain: 'difficult', label: 'Swift turquoise river current' },
      { x: 11, y: 10, terrain: 'difficult', label: 'Foaming shallow rapids' },
      { x: 15, y: 8, terrain: 'difficult', label: 'Eastern driftwood snag' },
    ],
    pcSpawns: [
      { x: 10, y: 13 },
      { x: 11, y: 13 },
      { x: 12, y: 13 },
      { x: 11, y: 14 },
    ],
    objectives: [
      calmFoes({
        id: 'treat-hippo',
        title: 'Tend Its Wounds',
        level: 10,
        skills: ['nature', 'medicine'],
        description: 'The beast is hurt and frightened. Pull the spears and calm it.',
        completionText: 'The last spear comes free. The behemoth snorts and wades off, leaving the ford open.',
      }),
    ],
    creatures: [
      {
        id: 'b3-bloodied-hippo',
        name: 'Bloodied Behemoth Hippopotamus',
        compendiumId: 'pathfinder-monster-core-2:c8kb958djPh4wXj5',
        spawnX: 11,
        spawnY: 7,
      },
      {
        id: 'b3-river-mate',
        name: 'Territorial River-Bull',
        compendiumId: 'pathfinder-monster-core:wvP8zBmI0PDO1Uq2',
        template: 'weak',
        spawnX: 15,
        spawnY: 7,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-broken-trident',
        name: 'Snapped Raider Trident Shaft (Clue)',
        gpValue: 95,
        description: 'Pulled from the hippopotamus’s flank—etched with the coastal storm-sigil of the Knights of the Squall.',
      },
    ],
  },

  raiderStragglers: {
    id: 'sunbough-b3-raider-stragglers',
    title: 'Knights of the Squall Stragglers at the Creek Ford',
    subtitle: 'Book 3, Chapter 2 Finale · Stepping-Stone Stream (18×12)',
    description:
      'Four fish-scale-armored Knights of the Squall brutes linger along a jungle boulder ford. Capturing even one alive reveals the exact trail to the Prison of the Vacant Eye, its cyclops oracle warden, and their shadowy faith.',
    intendedPartyLevel: 9,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.raiderStragglers.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.raiderStragglers.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.raiderStragglers.url,
    ambientLight: 'bright',
    naturalRegion: 'forest',
    terrainTiles: [
      { x: 5, y: 5, terrain: 'difficult', label: 'Western stepping-stone ford' },
      { x: 9, y: 5, terrain: 'difficult', label: 'Central boulder crossing' },
      { x: 13, y: 6, terrain: 'difficult', label: 'Eastern rapids crossing' },
      { x: 8, y: 6, terrain: 'difficult', label: 'Sandy creek bank' },
    ],
    pcSpawns: [
      { x: 7, y: 9 },
      { x: 8, y: 9 },
      { x: 9, y: 9 },
      { x: 10, y: 9 },
    ],
    objectives: [
      acceptSurrender({
        id: 'capture-knight',
        title: 'Demand Their Surrender',
        level: 8,
        skills: ['intimidation', 'diplomacy'],
        description: 'A living prisoner can tell you the trail to the Vacant Eye.',
        completionText: 'The last brutes throw down their arms. They will show you the trail to the Vacant Eye.',
      }),
    ],
    creatures: [
      {
        id: 'b3-squall-brute-1',
        name: 'Knight of the Squall Brute',
        compendiumId: 'pathfinder-npc-core:PoH1pKba7YEqgWVn',
        spawnX: 5,
        spawnY: 4,
      },
      {
        id: 'b3-squall-brute-2',
        name: 'Knight of the Squall Brute',
        compendiumId: 'pathfinder-npc-core:PoH1pKba7YEqgWVn',
        spawnX: 8,
        spawnY: 4,
      },
      {
        id: 'b3-squall-brute-3',
        name: 'Knight of the Squall Brute',
        compendiumId: 'pathfinder-npc-core:PoH1pKba7YEqgWVn',
        spawnX: 11,
        spawnY: 4,
      },
      {
        id: 'b3-squall-brute-4',
        name: 'Knight of the Squall Brute',
        compendiumId: 'pathfinder-npc-core:PoH1pKba7YEqgWVn',
        spawnX: 14,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-vacant-eye-orders',
        name: 'Waterproof Dispatch to the Vacant Eye',
        gpValue: 260,
        description: 'Orders from Ajban Kimora instructing Warden Yonsa and Halbrix Far-Sight to sort strong captives for transfer to Julara.',
      },
    ],
  },

  // ── SESSION 10 · CHAPTER 3: PRISON OF THE VACANT EYE (LEVEL 10) ───────────

  vacantEyeLedgeBrutes: {
    id: 'sunbough-b3-eye-ledge',
    title: 'Eye Ledge & Mess Hall Guards',
    subtitle: 'Book 3, Chapter 3 · Vacant Eye Upper Level (Areas C1–C2, 30×20)',
    description:
      'Storm spray lashes the curved sandstone Eye Ledge overhanging the tooth-moat breakers. Bored Knights of the Squall brutes guard the twin mess tables—and sharp-tongued intruders can bluff past their lax watch or shove them off the terrace.',
    intendedPartyLevel: 10,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 13, y: 10, terrain: 'difficult', label: 'Long oak mess table' },
      { x: 17, y: 10, terrain: 'difficult', label: 'Long oak mess table' },
      { x: 12, y: 12, terrain: 'difficult', label: 'Blazing iron brazier' },
      { x: 18, y: 12, terrain: 'difficult', label: 'Blazing iron brazier' },
    ],
    pcSpawns: [
      { x: 14, y: 15 },
      { x: 15, y: 15 },
      { x: 16, y: 15 },
      { x: 15, y: 16 },
    ],
    creatures: [
      {
        id: 'b3-ledge-brute-1',
        name: 'Eye-Ledge Squall Guard',
        compendiumId: 'pathfinder-npc-core:PoH1pKba7YEqgWVn',
        template: 'elite',
        spawnX: 13,
        spawnY: 12,
      },
      {
        id: 'b3-ledge-brute-2',
        name: 'Eye-Ledge Squall Guard',
        compendiumId: 'pathfinder-npc-core:PoH1pKba7YEqgWVn',
        template: 'elite',
        spawnX: 17,
        spawnY: 12,
      },
      {
        id: 'b3-ledge-scout',
        name: 'Mess Hall Spotter',
        compendiumId: 'pathfinder-npc-core:P8Rd7OxbsyH9GmNM',
        spawnX: 15,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-upper-keyring',
        name: 'Upper-Level Cell Keyring & Mancatcher Polearm',
        gpValue: 320,
        description: 'Unlocks Squalid Cell C5 and the upper armory lockers.',
      },
    ],
  },

  wardenYonsaSuite: {
    id: 'sunbough-b3-warden-yonsa',
    title: 'Warden Yonsa’s Quarters & Kitchen Jailers',
    subtitle: 'Book 3, Chapter 3 · Vacant Eye Upper Level (Area C6, 30×20)',
    description:
      'Catfolk Warden Yonsa—a sharp-eyed duelist who pens brooding verse beside her red-draped bed—sees right through sloppy disguises and fights viciously with her jailers, though she feigns surrender when badly wounded to slip away toward Julara.',
    intendedPartyLevel: 10,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 21, y: 4, terrain: 'difficult', label: 'Canopied warden bed' },
      { x: 19, y: 5, terrain: 'difficult', label: 'Poetry writing desk' },
      { x: 22, y: 6, terrain: 'difficult', label: 'Locked oak wardrobe' },
    ],
    pcSpawns: [
      { x: 18, y: 8 },
      { x: 19, y: 8 },
      { x: 20, y: 8 },
      { x: 21, y: 8 },
    ],
    objectives: [
      acceptSurrender({
        id: 'yonsa-surrender',
        title: 'Accept Yonsa’s Surrender',
        level: 12,
        skills: ['intimidation', 'diplomacy'],
        description: 'Badly wounded, Yonsa offers to yield. Take her at her word and the fight ends.',
        completionText: 'Yonsa yields her keys, and slips away toward Julara the moment eyes are off her.',
      }),
    ],
    creatures: [
      {
        id: 'b3-warden-yonsa',
        name: 'Warden Yonsa (Catfolk Jailer)',
        compendiumId: 'pathfinder-npc-core:J6qH183OPXKfZ8qS',
        spawnX: 21,
        spawnY: 5,
      },
      {
        id: 'b3-yonsa-jailer-1',
        name: 'Vacant Eye Mancatcher Jailer',
        compendiumId: 'pathfinder-npc-core:g4SvRClK7ftg3kSD',
        spawnX: 19,
        spawnY: 6,
      },
      {
        id: 'b3-yonsa-jailer-2',
        name: 'Vacant Eye Mancatcher Jailer',
        compendiumId: 'pathfinder-npc-core:g4SvRClK7ftg3kSD',
        spawnX: 23,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-yonsa-ledger',
        name: 'Warden Yonsa’s Verse-Book & Prisoner Transfer Roster',
        gpValue: 540,
        description: 'Details which Kituva prisoners—including Kolnaka—have already been marched 40 miles north to Julara’s Smuggler Caves!',
      },
    ],
  },

  shrineCultPriest: {
    id: 'sunbough-b3-shrine-priest',
    title: 'Circular Shrine: The Unhinged Priest’s Ruse',
    subtitle: 'Book 3, Chapter 3 · Vacant Eye Circular Shrine (Area C7, 30×20)',
    description:
      'Beneath the domed star-mosaic shrine of the Four-Faced Shadow, an unhinged cult priest drops her pathetic "captive" act the instant intruders step close—unleashing venom-laced prayers while her smitten brute charges!',
    intendedPartyLevel: 10,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 13, y: 3, terrain: 'difficult', label: 'Carved stone shrine pillar' },
      { x: 17, y: 3, terrain: 'difficult', label: 'Carved stone shrine pillar' },
      { x: 13, y: 6, terrain: 'difficult', label: 'Carved stone shrine pillar' },
      { x: 17, y: 6, terrain: 'difficult', label: 'Carved stone shrine pillar' },
    ],
    pcSpawns: [
      { x: 14, y: 8 },
      { x: 15, y: 8 },
      { x: 16, y: 8 },
      { x: 15, y: 9 },
    ],
    creatures: [
      {
        id: 'b3-shrine-priest',
        name: 'Unhinged Four-Faced Cult Priest',
        compendiumId: 'pathfinder-npc-core:deQ6Vg46CS6GTu7J',
        template: 'elite',
        spawnX: 15,
        spawnY: 3,
      },
      {
        id: 'b3-smitten-brute',
        name: 'Smitten Squall Enforcer',
        compendiumId: 'pathfinder-npc-core:A4XWtiK4iStEDAUu',
        spawnX: 15,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-mirecloak-scroll',
        name: 'Scroll of Mirecloak & Black-Glass Shadow Mask',
        gpValue: 410,
        description: 'Liturgical supplies confirming the cult’s fourfold shadow rituals beneath Julara.',
      },
    ],
  },

  halbrixSanctum: {
    id: 'sunbough-b3-halbrix-sanctum',
    title: 'Halbrix Far-Sight & Her Bone-Eye Ritual Construct',
    subtitle: 'Book 3, Chapter 3 · Vacant Eye Lower Level (Area C13, 36×24)',
    description:
      'Past-seeing cyclops historian Halbrix Far-Sight defends her ancient star-table alongside her Bone-Eye Ritual Construct—yet when pressed below half strength, she will bargain as a fellow scholar to release all captives in exchange for peaceful study!',
    intendedPartyLevel: 10,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 13, y: 12, terrain: 'difficult', label: 'Ancient cyclops chart table' },
      { x: 14, y: 12, terrain: 'difficult', label: 'Ancient cyclops chart table' },
      { x: 10, y: 14, terrain: 'difficult', label: 'Stacked stone rubbing slates' },
    ],
    pcSpawns: [
      { x: 15, y: 15 },
      { x: 16, y: 15 },
      { x: 15, y: 16 },
      { x: 16, y: 16 },
    ],
    objectives: [
      acceptSurrender({
        id: 'bargain-halbrix',
        title: 'Bargain as Fellow Scholars',
        level: 11,
        skills: ['diplomacy', 'society', 'occultism'],
        description: 'Pressed hard, Halbrix will trade her captives for peaceful study.',
        completionText: 'Halbrix raises a hand and her guards halt. The captives go free, and she returns to her stars.',
      }),
    ],
    creatures: [
      {
        id: 'b3-halbrix-oracle',
        name: 'Halbrix Far-Sight (Cyclops Historian-Oracle)',
        compendiumId: 'pathfinder-npc-core:6OtvMTyXhxUdZI44',
        spawnX: 12,
        spawnY: 11,
      },
      {
        id: 'b3-bone-eye-construct',
        name: 'Bone-Eye Ritual Construct',
        compendiumId: 'pathfinder-monster-core-2:HZHEXtTSAxAC01N4',
        template: 'elite',
        spawnX: 14,
        spawnY: 10,
      },
      {
        id: 'b3-halbrix-guard',
        name: 'Cyclops Archival Guard',
        compendiumId: 'pathfinder-monster-core:zT3fSxNatEbrkCzN',
        template: 'elite',
        spawnX: 11,
        spawnY: 13,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-cyclops-rubbings',
        name: 'First-Eye Empire Star-Rubbings & +2 Striking Greatclub',
        gpValue: 1050,
        description: 'Priceless astronomical charts unlocking the Vacant Eye Observatory Practical Research milestone.',
      },
    ],
  },

  greatCyclopsExcavation: {
    id: 'sunbough-b3-great-cyclops',
    title: 'Excavation Hall: The Great Cyclops & Bullies',
    subtitle: 'Book 3, Chapter 3 · Vacant Eye Lower Level (Area C15, 36×24)',
    description:
      'In the flooded rubble excavation hall overlooking the sea-cave cells, a towering Huge Great Cyclops cracks the stone floor with its colossal club while two cyclops bullies menace the captive workers—and Iboka shouts tactical advice from the chains!',
    intendedPartyLevel: 10,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 15, y: 6, terrain: 'difficult', label: 'Excavated stone rubble' },
      { x: 17, y: 6, terrain: 'difficult', label: 'Collapsed roof boulders' },
      { x: 20, y: 11, terrain: 'difficult', label: 'Tidal water steps' },
      { x: 21, y: 12, terrain: 'difficult', label: 'Flooded frog basin' },
    ],
    pcSpawns: [
      { x: 11, y: 9 },
      { x: 12, y: 9 },
      { x: 11, y: 10 },
      { x: 12, y: 10 },
    ],
    creatures: [
      {
        id: 'b3-great-cyclops',
        name: 'Ancient Great Cyclops',
        compendiumId: 'pathfinder-monster-core:6mdq7UV9gFXAEOpJ',
        spawnX: 17,
        spawnY: 8,
      },
      {
        id: 'b3-cyclops-bully-1',
        name: 'Cyclops Excavation Bully',
        compendiumId: 'pathfinder-monster-core:zT3fSxNatEbrkCzN',
        spawnX: 14,
        spawnY: 7,
      },
      {
        id: 'b3-cyclops-bully-2',
        name: 'Cyclops Excavation Bully',
        compendiumId: 'pathfinder-monster-core:zT3fSxNatEbrkCzN',
        spawnX: 19,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-excavation-lens',
        name: 'Investigating Exploration Lens & Riding-Frog Harnesses (4)',
        gpValue: 1750,
        description: 'Gilded divination lantern lens unearthed from the rubble plus harnesses to ride giant frogs 40 miles through the storm to Julara.',
      },
    ],
  },

  chasmStalkerGrotto: {
    id: 'sunbough-b3-chasm-stalker',
    title: 'Chasm-Stalker of the Northwest Grotto',
    subtitle: 'Book 3, Chapter 3 · Vacant Eye Lower Level (Area C16, 36×24)',
    description:
      'Skittering down the damp spiral steps beside the northwest rockfall, a pale many-legged Chasm-Stalker ambushes intruders sniffing out the hidden cavern cache.',
    intendedPartyLevel: 10,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.vacantEyeLower.url,
    ambientLight: 'dark',
    isAmbush: true,
    terrainTiles: [
      { x: 6, y: 5, terrain: 'difficult', label: 'Jagged cavern rockfall' },
      { x: 8, y: 4, terrain: 'difficult', label: 'Slick spiral stone stairs' },
      { x: 10, y: 6, terrain: 'difficult', label: 'Loose scree slope' },
    ],
    pcSpawns: [
      { x: 11, y: 7 },
      { x: 12, y: 7 },
      { x: 11, y: 8 },
      { x: 12, y: 8 },
    ],
    creatures: [
      {
        id: 'b3-chasm-stalker',
        name: 'Pale Chasm-Stalker',
        compendiumId: 'pathfinder-monster-core:Iwk2qT4lVyrvoz3B',
        spawnX: 6,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-grotto-hoard',
        name: 'Ancient Cyclops Star-Platinum Cache',
        gpValue: 680,
        description: 'Tarnished astronomical astrolabe and engraved platinum discs hidden behind the scree.',
      },
    ],
  },

  // ── SESSION 11 · CHAPTER 4: STORM-LASHED JULARA & SMUGGLER CAVES (LEVEL 11) ─

  delugeStalkerAmbush: {
    id: 'sunbough-b3-deluge-stalker',
    title: 'Rain Spirit Ambush on the Julara Road',
    subtitle: 'Book 3, Chapter 4 · Forty-Mile Storm Road (18×12)',
    description:
      'Camouflaged in sheets of cold coastal rain as your giant riding frogs bound across a flooded stream, a gaunt cloud-gray Deluge-Stalker fey turns the soaked banks slick as grease and lunges from the downpour!',
    intendedPartyLevel: 11,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK3_MAPS.raiderStragglers.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.raiderStragglers.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.raiderStragglers.url,
    ambientLight: 'dim',
    naturalRegion: 'forest',
    isAmbush: true,
    terrainTiles: [
      { x: 6, y: 5, terrain: 'difficult', label: 'Rain-slick stepping stones' },
      { x: 9, y: 5, terrain: 'difficult', label: 'Standing water grease zone' },
      { x: 10, y: 6, terrain: 'difficult', label: 'Standing water grease zone' },
      { x: 12, y: 6, terrain: 'difficult', label: 'Flooded creek bank' },
    ],
    pcSpawns: [
      { x: 4, y: 9 },
      { x: 5, y: 9 },
      { x: 6, y: 9 },
      { x: 7, y: 9 },
    ],
    creatures: [
      {
        id: 'b3-deluge-stalker',
        name: 'Deluge-Stalker Rain Fey',
        compendiumId: 'pathfinder-monster-core-2:tHXV7mD747K60656',
        spawnX: 10,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-storm-pearl',
        name: 'Tempest-Glass Rain Pearl',
        gpValue: 450,
        description: 'Cold iridescent bead humming with coastal storm energy.',
      },
    ],
  },

  jularaAlehouseBattle: {
    id: 'sunbough-b3-julara-alehouse',
    title: 'Battle for the Julara Alehouse (Dynamic Rebellion Garrison)',
    subtitle: 'Book 3, Chapter 4 · Julara Alehouse Taproom (Areas D1–D2, 30×20)',
    description:
      'As Julara’s recruited factions erupt into rebellion across the cliff-top districts (and Savanna Scale-Lords strike the docks if allied!), your cohort storms the Julara Alehouse to break the Knights of the Squall’s hold on the cellar trapdoor!',
    intendedPartyLevel: 11,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.jularaAlehouse.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.jularaAlehouse.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.jularaAlehouse.url,
    ambientLight: 'bright',
    hasSpectators: true,
    terrainTiles: [
      { x: 11, y: 5, terrain: 'difficult', label: 'Long oak banquet table' },
      { x: 12, y: 5, terrain: 'difficult', label: 'Long oak banquet table' },
      { x: 11, y: 8, terrain: 'difficult', label: 'Long oak banquet table' },
      { x: 12, y: 8, terrain: 'difficult', label: 'Long oak banquet table' },
      { x: 6, y: 9, terrain: 'difficult', label: 'Taproom bar counter' },
      { x: 19, y: 13, terrain: 'difficult', label: 'Roaring stone hearth' },
    ],
    pcSpawns: [
      { x: 11, y: 16 },
      { x: 12, y: 16 },
      { x: 13, y: 16 },
      { x: 14, y: 16 },
    ],
    creatures: [
      // Weakest claim last: allied factions draw foes away from the end of this list.
      { id: 'b3-alehouse-knight-1', name: 'Knight of the Squall Captain', compendiumId: 'pathfinder-npc-core:A4XWtiK4iStEDAUu', spawnX: 12, spawnY: 10 },
      { id: 'b3-alehouse-knight-2', name: 'Knight of the Squall (Doorway West)', compendiumId: 'pathfinder-npc-core:fSwCwS75z9FeUazU', spawnX: 9, spawnY: 12 },
      { id: 'b3-alehouse-knight-3', name: 'Knight of the Squall (Doorway East)', compendiumId: 'pathfinder-npc-core:fSwCwS75z9FeUazU', spawnX: 16, spawnY: 13 },
      { id: 'b3-alehouse-knight-4', name: 'Knight of the Squall (Banquet Table)', compendiumId: 'pathfinder-npc-core:fSwCwS75z9FeUazU', spawnX: 12, spawnY: 7 },
      { id: 'b3-alehouse-knight-5', name: 'Knight of the Squall (Stairs)', compendiumId: 'pathfinder-npc-core:fSwCwS75z9FeUazU', spawnX: 15, spawnY: 4 },
      { id: 'b3-alehouse-knight-6', name: 'Knight of the Squall (Bar)', compendiumId: 'pathfinder-npc-core:fSwCwS75z9FeUazU', spawnX: 8, spawnY: 7 },
      { id: 'b3-alehouse-knight-7', name: 'Knight of the Squall (Hearth)', compendiumId: 'pathfinder-npc-core:fSwCwS75z9FeUazU', spawnX: 17, spawnY: 12 },
      { id: 'b3-alehouse-knight-8', name: 'Knight of the Squall (Gallery)', compendiumId: 'pathfinder-npc-core:fSwCwS75z9FeUazU', spawnX: 9, spawnY: 4 },
      { id: 'b3-alehouse-knight-9', name: 'Knight of the Squall (Kitchen Door)', compendiumId: 'pathfinder-npc-core:fSwCwS75z9FeUazU', spawnX: 18, spawnY: 14 },
      { id: 'b3-alehouse-knight-10', name: 'Knight of the Squall (Cellar Watch)', compendiumId: 'pathfinder-npc-core:fSwCwS75z9FeUazU', spawnX: 19, spawnY: 8 },
    ],
    lootDrops: [
      {
        id: 'loot-b3-trapdoor-cipher',
        name: 'Stinger-Ward Disarm Token & Cellar Key',
        gpValue: 480,
        description: 'Disables the poisoned needle ward guarding the northeast storeroom trapdoor into the Smuggler Caves.',
      },
    ],
  },

  alehouseJorogumo: {
    id: 'sunbough-b3-alehouse-jorogumo',
    title: 'Silk Beneath the Hearth: Disguised Spider-Shapeshifter',
    subtitle: 'Book 3, Chapter 4 · Julara Alehouse Kitchen & Storeroom (D3–D4, 30×20)',
    description:
      'Posing as a terrified patron trying to separate your cohort, a cunning Jorogumo spider-shapeshifter drops her polite veneer in the storeroom—though sharp negotiators can extract the trapdoor secrets in exchange for safe passage!',
    intendedPartyLevel: 11,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK3_MAPS.jularaAlehouse.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.jularaAlehouse.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.jularaAlehouse.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 22, y: 13, terrain: 'difficult', label: 'Kitchen prep island' },
      { x: 21, y: 6, terrain: 'difficult', label: 'Stacked flour sacks & kegs' },
      { x: 24, y: 4, terrain: 'difficult', label: 'Warded cellar trapdoor' },
    ],
    pcSpawns: [
      { x: 21, y: 10 },
      { x: 22, y: 10 },
      { x: 23, y: 10 },
      { x: 22, y: 11 },
    ],
    creatures: [
      {
        id: 'b3-alehouse-jorogumo',
        name: 'Silken-Mask Jorogumo',
        compendiumId: 'pathfinder-monster-core-2:u45PPktoMp5L2vf3',
        spawnX: 23,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-spider-brooch',
        name: 'Venom-Etched Silver Spider Brooch',
        gpValue: 550,
        description: 'Identifies the cult’s alliance with spider-shapeshifters patrolling the lower caverns.',
      },
    ],
  },

  smugglerCultBarracks: {
    id: 'sunbough-b3-smuggler-barracks',
    title: 'Smuggler Caves Barracks & Torture Wall',
    subtitle: 'Book 3, Chapter 4 · Smuggler Caves (Areas E3–E4, 36×24)',
    description:
      'Beyond the stacked contraband barrels of the upper cave, Four-Faced Shadow spies and a heavily armored cult enforcer guard the stone archway leading deeper toward the Sacrifice Cave.',
    intendedPartyLevel: 11,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK3_MAPS.smugglerCaves.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.smugglerCaves.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.smugglerCaves.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 16, y: 11, terrain: 'difficult', label: 'Contraband rum barrels' },
      { x: 18, y: 9, terrain: 'difficult', label: 'Stacked smuggler crates' },
      { x: 22, y: 12, terrain: 'difficult', label: 'Coiled mooring ropes' },
    ],
    pcSpawns: [
      { x: 19, y: 17 },
      { x: 20, y: 17 },
      { x: 21, y: 17 },
      { x: 20, y: 18 },
    ],
    creatures: [
      {
        id: 'b3-cave-spy-1',
        name: 'Four-Faced Shadow Spy',
        compendiumId: 'pathfinder-npc-core:jOASgCgSyk3enLfP',
        template: 'elite',
        spawnX: 16,
        spawnY: 12,
      },
      {
        id: 'b3-cave-spy-2',
        name: 'Four-Faced Shadow Spy',
        compendiumId: 'pathfinder-npc-core:jOASgCgSyk3enLfP',
        template: 'elite',
        spawnX: 22,
        spawnY: 11,
      },
      {
        id: 'b3-cave-enforcer',
        name: 'Knights of the Squall Battle-Mage',
        compendiumId: 'pathfinder-npc-core:0cj7cQhgNnLxbUmR',
        template: 'elite',
        spawnX: 19,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-poison-blades',
        name: 'Scroll of Ashfingers’s Blades & Greater Antidotes (2)',
        gpValue: 520,
        description: 'Crucial anti-venom supplies ahead of the spider-servitor ambush.',
      },
    ],
  },

  warpedDoorSpiderSwarm: {
    id: 'sunbough-b3-spider-swarm',
    title: 'The Warped Door Ploy & Veil-Weaver Spider-Servitors',
    subtitle: 'Book 3, Chapter 4 · Smuggler Caves (Areas E5–E6, 36×24)',
    description:
      'A cult priest feigns struggling with a swollen cellar door to bunch intruders together—then invisible Veil-Weaver spider-servitors drop from the cavern ceiling with virulent venom!',
    intendedPartyLevel: 11,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.smugglerCaves.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.smugglerCaves.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.smugglerCaves.url,
    ambientLight: 'dim',
    isAmbush: true,
    terrainTiles: [
      { x: 27, y: 6, terrain: 'difficult', label: 'Crackling camp firepit' },
      { x: 31, y: 8, terrain: 'difficult', label: 'Glowing turquoise cave spring' },
      { x: 29, y: 4, terrain: 'difficult', label: 'Planning desk & Koride’s letters' },
    ],
    pcSpawns: [
      { x: 22, y: 7 },
      { x: 23, y: 7 },
      { x: 22, y: 8 },
      { x: 23, y: 8 },
    ],
    creatures: [
      {
        id: 'b3-veil-weaver-swarm-1',
        name: 'Veil-Weaver Spider-Servitor Swarm',
        compendiumId: 'pathfinder-monster-core:eP4a0FAbus3tNTbc',
        spawnX: 27,
        spawnY: 5,
      },
      {
        id: 'b3-veil-weaver-swarm-2',
        name: 'Veil-Weaver Ceiling Stalker',
        compendiumId: 'pathfinder-monster-core:eP4a0FAbus3tNTbc',
        spawnX: 29,
        spawnY: 8,
      },
      {
        id: 'b3-warped-door-priest',
        name: 'Four-Faced Ambush Priest',
        compendiumId: 'pathfinder-npc-core:6OtvMTyXhxUdZI44',
        spawnX: 28,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-koride-letters',
        name: 'Instructor Koride’s Secret Undated Letters (Book 4 Hook)',
        gpValue: 640,
        description: 'Hidden in the Planning Cave desk: unmistakable correspondence from Instructor Koride begging shadowy informants for forbidden lore on the Caustic Egg!',
      },
    ],
  },

  sacrificeCaveClimax: {
    id: 'sunbough-b3-ajban-climax',
    title: 'Sacrifice Cave Climax: Ajban Kimora & Keshra the Veiled',
    subtitle: 'Book 3 Finale · Smuggler Caves Sacrifice Vault (Areas E7–E8, 36×24)',
    description:
      'Whispering sea-winds muffle the echoes inside the pillared stone sanctum beside Vault E8! Trident-wielding warlord Ajban Kimora and his right-hand priest Keshra stand between your cohort and Kolnaka’s cell—and if pressured below half strength, Ajban bluffs executing the captives unless your cohort reads his nerve!',
    intendedPartyLevel: 11,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK3_MAPS.smugglerCaves.gridWidth,
    gridHeight: SUNBOUGH_BOOK3_MAPS.smugglerCaves.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK3_MAPS.smugglerCaves.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 3, y: 19, terrain: 'difficult', label: 'Carved stone vault pillar' },
      { x: 7, y: 19, terrain: 'difficult', label: 'Carved stone vault pillar' },
      { x: 3, y: 22, terrain: 'difficult', label: 'Carved stone vault pillar' },
      { x: 7, y: 22, terrain: 'difficult', label: 'Carved stone vault pillar' },
      { x: 10, y: 16, terrain: 'difficult', label: 'Narrow coastal rock spur' },
    ],
    pcSpawns: [
      { x: 11, y: 18 },
      { x: 12, y: 18 },
      { x: 11, y: 19 },
      { x: 12, y: 19 },
    ],
    objectives: [
      {
        id: 'read-ajban-bluff',
        title: 'Call Ajban’s Bluff',
        description: 'Below half strength, Ajban threatens the captives. Read his nerve and answer him before he recovers.',
        kind: 'morale_surrender',
        skills: ['intimidation', 'deception', 'diplomacy'],
        dc: 31,
        actions: 1,
        unlockWhenEnemyHpPctBelow: 50,
        tacticalReward: 'enemy_boss_off_guard',
        completionText: 'You see the lie in his eyes and say so. Ajban flinches, and his guard drops!',
      },
    ],
    creatures: [
      {
        id: 'b3-ajban-kimora',
        name: 'Ajban Kimora, Warlord of the Squall',
        compendiumId: 'pathfinder-npc-core:mu8X8nr1HvSfdARc',
        template: 'elite',
        spawnX: 5,
        spawnY: 20,
      },
      {
        id: 'b3-keshra-veiled',
        name: 'Keshra the Veiled (High Cult Priest)',
        compendiumId: 'pathfinder-npc-core:6OtvMTyXhxUdZI44',
        spawnX: 4,
        spawnY: 21,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b3-ajban-trident',
        name: '+2 Returning Striking Trident & +1 Resilient Mithral Scale Mail',
        gpValue: 2600,
        description: 'Ajban Kimora’s signature storm-forged arms plus the iron key freeing Kolnaka and all surviving captives in Vault E8!',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const SUNBOUGH_BOOK3_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  SUNBOUGH_BOOK3_ENCOUNTER_MAP,
);
