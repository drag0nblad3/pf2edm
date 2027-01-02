import { acceptSurrender, calmFoes } from './fightObjectives';
import { onPaintedGround } from './terrain';
import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { SUNBOUGH_BOOK4_MAPS } from './maps';

/**
 * Audited Book 4 (Levels 12–15) tactical encounters for Canopy of a Thousand Voices:
 * "Secrets of the Sun-Temple" (Sessions 12–15).
 *
 * Creatures are the published ones for each scene, by verified
 * compendium ID at exact PF2e 4-PC XP severity budgets, mapped onto Level 12–15
 * enlarged grids (24×16, 30×40, 24×32). Zero Paizo Product Identity.
 */
export const SUNBOUGH_BOOK4_ENCOUNTER_MAP = {
  // ── SESSION 12 · CHAPTER 1: WORDS FOR THE DEAD (MZALA EMBASSY, LEVEL 12) ──

  welcomeGift: {
    id: 'sunbough-b4-welcome-gift',
    title: 'The Gilded Mouse: Welcome Gift Ambush',
    subtitle: 'Book 4, Chapter 1 · Circular Embassy Dormitory (24×16)',
    description:
      'On your first night in Mzali, three solar-bound undead assassins slip past the palm courtyard of the Gilded Mouse Inn and strike your circular dormitory—flaring with explosive solar light if struck down!',
    intendedPartyLevel: 12,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.welcomeGift.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.welcomeGift.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.welcomeGift.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.welcomeGift.id, [
      { x: 9, y: 8, terrain: 'difficult', label: 'Central circular dining table' },
      { x: 15, y: 7, terrain: 'difficult', label: 'Double timber dormitory doors' },
      { x: 15, y: 9, terrain: 'difficult', label: 'Carved entryway threshold' },
    ]),
    pcSpawns: [
      { x: 7, y: 6 },
      { x: 11, y: 6 },
      { x: 7, y: 10 },
      { x: 11, y: 9 },
    ],
    creatures: [
      {
        id: 'b4-welcome-assassin-1',
        compendiumId: 'strength-of-thousands-bestiary:aQH62hiGUoOscc4i',
        name: 'Sun-Touched Martyr (Hunter)',
        spawnX: 17,
        spawnY: 7,
      },
      {
        id: 'b4-welcome-assassin-2',
        compendiumId: 'strength-of-thousands-bestiary:1GNNvFjOH3mlJiRF',
        name: 'Sun-Touched Martyr (Mage)',
        spawnX: 19,
        spawnY: 8,
      },
      {
        id: 'b4-welcome-assassin-3',
        compendiumId: 'strength-of-thousands-bestiary:0QsSJ1LbSRrmRgHL',
        name: 'Sun-Touched Martyr (Warrior)',
        spawnX: 17,
        spawnY: 8,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-welcome-seal',
        name: 'Scorched Brass Temple-District Signet & Solar Charms',
        gpValue: 1100,
        description: 'Proves a hardline Mzali faction wanted the Magaambya delegation frightened out of the city on night one.',
      },
    ],
  },

  workanaChallenge: {
    id: 'sunbough-b4-workana-challenge',
    title: 'Spear-Marshal Workana’s Exhibition Spar',
    subtitle: 'Book 4, Chapter 1 · Gilded Mouse Courtyard Ring (24×16)',
    description:
      'Spear-Marshal Workana picks four of her loyal Jackal Guards and tells them to go easy on you, loudly enough for the whole courtyard to hear. She is here to watch how you fight. Show her something that will not be true next time, and it will matter when you meet her in Session 15.',
    intendedPartyLevel: 12,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.welcomeGift.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.welcomeGift.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.welcomeGift.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.welcomeGift.id, [
      { x: 9, y: 8, terrain: 'difficult', label: 'Chalk-ringed courtyard spar circle' },
      { x: 16, y: 4, terrain: 'difficult', label: 'Palm-shaded spectator bench' },
      { x: 16, y: 12, terrain: 'difficult', label: 'Guard wager stand' },
    ]),
    pcSpawns: [
      { x: 6, y: 7 },
      { x: 6, y: 8 },
      { x: 6, y: 9 },
      { x: 7, y: 8 },
    ],
    objectives: [
      acceptSurrender({
        id: 'workana-bout',
        title: 'Finish the Exhibition',
        level: 13,
        skills: ['athletics', 'performance', 'diplomacy'],
        description: 'Once Workana is hard pressed, a clean finish ends the nonlethal bout.',
        completionText: 'Workana grounds her spear to roaring cheers and salutes your cohort.',
      }),
      {
        id: 'plant-combat-ruse',
        title: 'Plant a Combat Ruse',
        description: 'Show Workana false openings that she will rely on in Session 15.',
        kind: 'interact_check',
        skills: ['deception', 'performance'],
        dc: 31,
        actions: 1,
        requiredSuccesses: 2,
        setsFlagOnComplete: 's12_workana_ruse_set',
        completionText: 'Workana’s eyes narrow in triumph as she memorizes a weakness that does not exist.',
      },
    ],
    creatures: [
      {
        id: 'b4-workana-exhibition-1',
        compendiumId: 'strength-of-thousands-bestiary:OjqCx6nMwDuVLoqA',
        name: 'Jackal Guard of Mzali',
        spawnX: 14,
        spawnY: 8,
      },
      {
        id: 'b4-workana-exhibition-2',
        compendiumId: 'strength-of-thousands-bestiary:OjqCx6nMwDuVLoqA',
        name: 'Jackal Guard of Mzali',
        spawnX: 16,
        spawnY: 8,
      },
      {
        id: 'b4-workana-exhibition-3',
        compendiumId: 'strength-of-thousands-bestiary:OjqCx6nMwDuVLoqA',
        name: 'Jackal Guard of Mzali',
        spawnX: 12,
        spawnY: 8,
      },
      {
        id: 'b4-workana-exhibition-4',
        compendiumId: 'strength-of-thousands-bestiary:OjqCx6nMwDuVLoqA',
        name: 'Jackal Guard of Mzali',
        spawnX: 13,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-workana-wager',
        name: 'Jackal Guard Exhibition Wager Purse',
        gpValue: 1500,
        description: 'Collected from humbled Mzalian officers—scales even higher if you banked Master Combat Ruse points!',
      },
    ],
  },

  // ── SESSION 13 · CHAPTER 2: RAISING THE SUN (SHRINE OF THE ECLIPSE, LEVEL 13) ──

  graveDangers: {
    id: 'sunbough-b4-grave-dangers',
    title: 'Mzali-Jimbua Courtyard: Grave Karina Ambush',
    subtitle: 'Book 4, Chapter 2 · Shrine of the Eclipse Ground Floor (18×12)',
    description:
      'Three wailing undead Grave Karinas lunge from the ruined colonnade and pew aisles inside the hilltop decoy temple of Mzali-Jimbua before you can reach Rebel Lieutenant Sewel’s sanctuary camp inside A4.',
    intendedPartyLevel: 13,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.eclipseGround.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.eclipseGround.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.eclipseGround.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.eclipseGround.id, [
      { x: 5, y: 7, terrain: 'difficult', label: 'West sandstone pew aisle' },
      { x: 12, y: 7, terrain: 'difficult', label: 'East sandstone pew aisle' },
    ]),
    pcSpawns: [
      { x: 7, y: 9 },
      { x: 8, y: 10 },
      { x: 9, y: 10 },
      { x: 10, y: 9 },
    ],
    creatures: [
      {
        id: 'b4-grave-karina-1',
        compendiumId: 'strength-of-thousands-bestiary:rJQx7C5BGqslgr4x',
        name: 'Grave Karina Stalker',
        spawnX: 7,
        spawnY: 5,
      },
      {
        id: 'b4-grave-karina-2',
        compendiumId: 'strength-of-thousands-bestiary:rJQx7C5BGqslgr4x',
        name: 'Grave Karina Stalker',
        spawnX: 4,
        spawnY: 4,
      },
      {
        id: 'b4-grave-karina-3',
        compendiumId: 'strength-of-thousands-bestiary:rJQx7C5BGqslgr4x',
        name: 'Grave Karina Stalker',
        spawnX: 9,
        spawnY: 5,
      },
      {
        id: 'b4-grave-karina-4',
        compendiumId: 'strength-of-thousands-bestiary:rJQx7C5BGqslgr4x',
        name: 'Grave Karina Stalker',
        spawnX: 1,
        spawnY: 8,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-grave-dangers-dazing-coil',
        name: 'Dazing Coil',
        gpValue: 900,
        description: 'One of them wears it around its neck, like a medal.',
        equipmentSourceId: 'equipment:ClKb4YQn8TfPIclE',
      },
      {
        id: 'loot-b4-jimbua-amulet',
        name: 'Weathered Sun-Dial Talisman of Mzali-Jimbua',
        gpValue: 1200,
        description: 'Recovered from the decoy shrine steps; depicts both dawn and eclipse rays.',
      },
    ],
  },

  sunGodShrine: {
    id: 'sunbough-b4-sun-god-shrine',
    title: 'A9 Sunburst Mosaic Hall: Three Iron Wardens',
    subtitle: 'Book 4, Chapter 2 · Shrine of the Eclipse Level 1 (30×40)',
    description:
      'Three massive Iron Wardens guard the central Sunburst Mosaic Hall beneath three flanking statues of the Elder Sun Pantheon—speaking their reverent epithets makes the statues fire radiant support bolts at the constructs!',
    intendedPartyLevel: 13,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.eclipseLevel1.id, [
      { x: 14, y: 15, terrain: 'difficult', label: 'Sunburst Mosaic Plinth' },
      { x: 10, y: 15, terrain: 'difficult', label: 'Elder Sun Statue Alcove (West)' },
      { x: 19, y: 15, terrain: 'difficult', label: 'Elder Sun Statue Alcove (East)' },
    ]),
    pcSpawns: [
      { x: 12, y: 10 },
      { x: 14, y: 10 },
      { x: 16, y: 10 },
      { x: 17, y: 10 },
    ],
    creatures: [
      {
        id: 'b4-iron-warden-1',
        compendiumId: 'pathfinder-bestiary:t4bHhZBBDUyVzEmf',
        name: 'Iron Warden of the First Ray',
        spawnX: 10,
        spawnY: 15,
      },
      {
        id: 'b4-iron-warden-2',
        compendiumId: 'pathfinder-bestiary:t4bHhZBBDUyVzEmf',
        name: 'Iron Warden of the Zenith',
        spawnX: 15,
        spawnY: 17,
      },
      {
        id: 'b4-iron-warden-3',
        compendiumId: 'pathfinder-bestiary:t4bHhZBBDUyVzEmf',
        name: 'Iron Warden of the Dusk',
        spawnX: 18,
        spawnY: 15,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-sun-god-shrine-holy-prayer-beads-greater',
        name: 'Holy Prayer Beads (Greater)',
        gpValue: 1400,
        description: 'Kicked under a bench in the prayer chambers when the shrine fell.',
        equipmentSourceId: 'equipment:OHs7L8CJMdp2UV0P',
      },
      {
        id: 'loot-b4-sun-god-shrine-traveler-s-any-tool',
        name: 'Traveler’s Any-Tool',
        gpValue: 200,
        description: 'In the tool room next door, among a great deal of rust.',
        equipmentSourceId: 'equipment:nNtakXnSrcXWndBV',
      },
      {
        id: 'loot-b4-sunburst-core',
        name: 'Gilded Solar-Core Plate & Greater Sun-Lens',
        gpValue: 1850,
        description: 'Salvaged from the disabled Iron Wardens of the Mosaic Hall.',
      },
    ],
  },

  templeGardens: {
    id: 'sunbough-b4-temple-gardens',
    title: 'A10 Overgrown Temple Gardens: Gambula’s Fey Band',
    subtitle: 'Book 4, Chapter 2 · Shrine of the Eclipse Level 1 West Wing (30×40)',
    description:
      'Subterranean vines and glowing moss blanket the western garden hall claimed by Gambula of the Reeds. Negotiating a peaceful truce avoids bloodshed, earns a Deflecting Branch, and wins fey spear-volley support in the Azure Worm cavern!',
    intendedPartyLevel: 13,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.eclipseLevel1.id, [
      { x: 5, y: 13, terrain: 'difficult', label: 'Bioluminescent reed planter (North)' },
      { x: 5, y: 17, terrain: 'difficult', label: 'Bioluminescent reed planter (South)' },
    ]),
    pcSpawns: [
      { x: 7, y: 14 },
      { x: 8, y: 15 },
      { x: 9, y: 14 },
      { x: 9, y: 15 },
    ],
    objectives: [
      calmFoes({
        id: 'gambula-truce',
        title: 'Offer Gambula a Truce',
        level: 13,
        skills: ['diplomacy', 'nature'],
        description: 'Gambula is defending a home. Convince the reed-folk that you will not harm it.',
        completionText: 'Gambula lowers the spear and the reeds part. The truce holds.',
      }),
    ],
    creatures: [
      {
        id: 'b4-gambula-leader-1',
        compendiumId: 'strength-of-thousands-bestiary:XqifZ5APrSc8PqhP',
        name: 'Gambula of the Reeds',
        spawnX: 3,
        spawnY: 14,
      },
      {
        id: 'b4-gambula-leader-2',
        compendiumId: 'strength-of-thousands-bestiary:U6EEfdbaodpYZfU6',
        name: 'Reed-Snapper Reaver',
        spawnX: 1,
        spawnY: 14,
      },
      {
        id: 'b4-gambula-leader-3',
        compendiumId: 'strength-of-thousands-bestiary:U6EEfdbaodpYZfU6',
        name: 'Reed-Snapper Reaver',
        spawnX: 3,
        spawnY: 12,
      },
      {
        id: 'b4-gambula-leader-4',
        compendiumId: 'strength-of-thousands-bestiary:U6EEfdbaodpYZfU6',
        name: 'Reed-Snapper Reaver',
        spawnX: 3,
        spawnY: 16,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-temple-gardens-deflecting-branch',
        name: 'Deflecting Branch',
        gpValue: 4500,
        description: 'Gambula’s own. He would rather you had it than fought him for it.',
        equipmentSourceId: 'equipment:zXUmfJEBQ7Pfovve',
      },
    ],
  },

  eclipseKitchen: {
    id: 'sunbough-b4-eclipse-kitchen',
    title: 'A12 Shrine Refectory: The Lurking Shapechanger',
    subtitle: 'Book 4, Chapter 2 · Shrine of the Eclipse Level 1 North Annex (30×40)',
    description:
      'Amid the upper north chamber above the twin stairwells, a many-eyed shapechanging predator posing as a frightened pilgrim springs from beside the sunlit floor medallion!',
    intendedPartyLevel: 13,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.eclipseLevel1.id, [
      { x: 12, y: 5, terrain: 'difficult', label: 'Toppled copper cauldron & prep bench' },
      { x: 17, y: 5, terrain: 'difficult', label: 'Shattered spice jars' },
    ]),
    pcSpawns: [
      { x: 11, y: 7 },
      { x: 12, y: 7 },
      { x: 17, y: 7 },
      { x: 18, y: 7 },
    ],
    creatures: [
      {
        id: 'b4-refectory-shapechanger-1',
        compendiumId: 'pathfinder-bestiary-3:AybyC0n2CWNbXAbK',
        name: 'Many-Eyed Refectory Shapechanger',
        spawnX: 15,
        spawnY: 4,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-eclipse-kitchen-cloak-of-illusions-greater',
        name: 'Cloak of Illusions (Greater)',
        gpValue: 1750,
        description: 'All that is left of a traveller who followed the river.',
        equipmentSourceId: 'equipment:I0XiBnHFCXi64XiD',
      },
      {
        id: 'loot-b4-eclipse-kitchen-healer-s-gel-greater',
        name: 'Healer’s Gel (Greater)',
        gpValue: 125,
        description: 'In a healer’s kit in the pantry. Everything else in it has rotted.',
        equipmentSourceId: 'equipment:ZxkTbyq61JTQ7Zkt',
      },
      {
        id: 'loot-b4-eclipse-kitchen-healer-s-gel-greater-2',
        name: 'Healer’s Gel (Greater)',
        gpValue: 125,
        description: 'The second patch.',
        equipmentSourceId: 'equipment:ZxkTbyq61JTQ7Zkt',
      },
      {
        id: 'loot-b4-refectory-flask',
        name: 'Greater Elixir of True Sight & Silver Ladle Set',
        gpValue: 1350,
        description: 'Hidden inside a false-bottomed pantry cask.',
      },
    ],
  },

  eclipseSanctum: {
    id: 'sunbough-b4-eclipse-sanctum',
    title: 'A14 Inner Sanctum: Twin Solar-Burst Husks',
    subtitle: 'Book 4, Chapter 2 · Shrine of the Eclipse Level 1 East Basin (30×40)',
    description:
      'Two incinerated solar martyrs—blazing with blinding white-gold fire—rise from the luminous purification pool to incinerate trespassers who lack the Sun-Mother’s grace.',
    intendedPartyLevel: 13,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.eclipseLevel1.id, [
      { x: 22, y: 15, terrain: 'difficult', label: 'Luminous purification basin' },
      { x: 24, y: 15, terrain: 'difficult', label: 'Stepped marble pool rim' },
    ]),
    pcSpawns: [
      { x: 19, y: 14 },
      { x: 19, y: 15 },
      { x: 20, y: 14 },
      { x: 20, y: 16 },
    ],
    creatures: [
      {
        id: 'b4-solar-husk-1',
        compendiumId: 'strength-of-thousands-bestiary:EyRDvDy5hWX7fUFR',
        name: 'Solar-Burst Husk Zealot',
        spawnX: 25,
        spawnY: 13,
      },
      {
        id: 'b4-solar-husk-2',
        compendiumId: 'strength-of-thousands-bestiary:EyRDvDy5hWX7fUFR',
        name: 'Solar-Burst Husk Cantor',
        spawnX: 25,
        spawnY: 17,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-sunburst-censer',
        name: 'Greater Censer of Solar Purification',
        gpValue: 1600,
        description: 'Radiant brass censer that wards bearers against undead flame.',
      },
    ],
  },

  ritualChamberUmanda: {
    id: 'sunbough-b4-ritual-umanda',
    title: 'A15 Breached Ritual Hall: Sir Umanda’s Trial',
    subtitle: 'Book 4, Chapter 2 · Shrine of the Eclipse Level 1 South Breach (30×40)',
    description:
      'Sir Umanda, Graveknight Champion and last oath-bound bodyguard of the Eclipse Shrine, bars the southern interlocking gate. Honorable even in undeath, he tests your mettle before granting passage to the trapped goddess beyond—and his soul finds final peace only if Dajerma ascends.',
    intendedPartyLevel: 13,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.eclipseLevel1.id, [
      { x: 10, y: 23, terrain: 'difficult', label: 'Collapsed lakeside stonework' },
      { x: 19, y: 25, terrain: 'difficult', label: 'Shattered marble pillars' },
      { x: 8, y: 25, terrain: 'difficult', label: 'Subterranean shoreline sand' },
    ]),
    pcSpawns: [
      { x: 14, y: 21 },
      { x: 15, y: 21 },
      { x: 14, y: 22 },
      { x: 15, y: 22 },
    ],
    objectives: [
      acceptSurrender({
        id: 'umanda-satisfied',
        title: 'Prove Your Mettle',
        level: 15,
        skills: ['diplomacy', 'religion'],
        description: 'Sir Umanda only tests you. Once he has seen enough, ask him to stand aside.',
        completionText: 'Sir Umanda salutes with his blade and unbars the southern gate.',
      }),
    ],
    creatures: [
      {
        id: 'b4-sir-umanda',
        name: 'Sir Umanda, Oath-Bound Graveknight Champion',
        compendiumId: 'pathfinder-monster-core-2:qStWCL0wtOuQlqVy',
        spawnX: 20,
        spawnY: 25,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-umanda-signet',
        name: 'Sir Umanda’s Eclipse Signet & +2 Greater Striking Longsword',
        gpValue: 2200,
        description: 'Etched with twin crescent-and-sun crests; proves Umanda judged you worthy to enter A16.',
      },
    ],
  },

  eclipseChamberDajerma: {
    id: 'sunbough-b4-eclipse-dajerma',
    title: 'A16 Eclipse Chamber: Dajerma’s Apotheosis',
    subtitle: 'Book 4, Chapter 2 · Circular Eclipse Rotunda (30×40)',
    description:
      'Trapped beneath stone for centuries, the agonized aspect of Dajerma, Sun-Mother of Eclipses, lashes out in blinding shadow and fire. Pulling down the fragile carved skylight (DC 30 Athletics/Crafting/Thievery) floods the rotunda with real sunlight and moonlight—sickening her corrupted shell and catalyzing her true Apotheosis upon defeat!',
    intendedPartyLevel: 13,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel1.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.eclipseLevel1.id, [
      { x: 14, y: 33, terrain: 'difficult', label: 'Central bridge over eclipse canal' },
      { x: 11, y: 33, terrain: 'difficult', label: 'Shallow lunar-lit canal channel' },
      { x: 18, y: 33, terrain: 'difficult', label: 'Shallow solar-lit canal channel' },
    ]),
    pcSpawns: [
      { x: 19, y: 28 },
      { x: 20, y: 28 },
      { x: 21, y: 28 },
      { x: 22, y: 28 },
    ],
    creatures: [
      {
        id: 'b4-dajerma-trapped-1',
        compendiumId: 'pathfinder-bestiary-3:d5UfBtz09fOXKSmr',
        name: 'Trapped Eclipse Aspect of Dajerma',
        template: 'elite',
        spawnX: 20,
        spawnY: 35,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-eclipse-blessing',
        name: 'Crystallized Corona of Dajerma',
        gpValue: 3000,
        description: 'Radiant eclipse shard left behind upon Dajerma’s ascension—her blessing resonates all the way to the Siege of Osibu.',
      },
    ],
  },

  gatheringRoomSouls: {
    id: 'sunbough-b4-gathering-souls',
    title: 'A18 Pillared Gathering Hall: Restless Soul Swarms',
    subtitle: 'Book 4, Chapter 2 · Shrine of the Eclipse Level 2 Upper Hall (30×40)',
    description:
      'Descending into Level 2, two coalesced choirs of ancient temple celebrants surge between the six stone columns, whispering hymns of the lost sun.',
    intendedPartyLevel: 13,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.eclipseLevel2.id, [
      { x: 12, y: 12, terrain: 'difficult', label: 'Carved basalt pillar' },
      { x: 17, y: 12, terrain: 'difficult', label: 'Carved basalt pillar' },
      { x: 14, y: 14, terrain: 'difficult', label: 'Fallen offering brazier' },
    ]),
    pcSpawns: [
      { x: 14, y: 7 },
      { x: 15, y: 7 },
      { x: 14, y: 8 },
      { x: 15, y: 8 },
    ],
    creatures: [
      {
        id: 'b4-soul-swarm-1',
        compendiumId: 'strength-of-thousands-bestiary:5tqXmxNn2WgtZgV4',
        name: 'Choir of Unquiet Temple Souls',
        spawnX: 10,
        spawnY: 12,
      },
      {
        id: 'b4-soul-swarm-2',
        compendiumId: 'strength-of-thousands-bestiary:5tqXmxNn2WgtZgV4',
        name: 'Chorus of Forgotten Acolytes',
        spawnX: 16,
        spawnY: 12,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-gathering-room-souls-potion-of-fire-resistance-greater',
        name: 'Potion of Fire Resistance (Greater)',
        gpValue: 850,
        description: 'From the twilight dormitory next door.',
        equipmentSourceId: 'equipment:1OJxRnPs0viJVrZq',
      },
      {
        id: 'loot-b4-gathering-room-souls-potion-of-fire-resistance-greater-2',
        name: 'Potion of Fire Resistance (Greater)',
        gpValue: 850,
        description: 'From the twilight dormitory next door.',
        equipmentSourceId: 'equipment:1OJxRnPs0viJVrZq',
      },
      {
        id: 'loot-b4-gathering-room-souls-immovable-rod',
        name: 'Immovable Rod',
        gpValue: 600,
        description: 'Holding up a shelf that no longer exists.',
        equipmentSourceId: 'equipment:14LrP7bx8Q1jimHO',
      },
      {
        id: 'loot-b4-gathering-room-souls-twilight-lantern-greater',
        name: 'Twilight Lantern (Greater)',
        gpValue: 3700,
        description: 'Under an overturned mattress.',
        equipmentSourceId: 'equipment:OmiMLervOVa8G8zK',
      },
      {
        id: 'loot-b4-gathering-room-souls-old-mzala-coins',
        name: 'Old Mzali Coins',
        gpValue: 1396,
        description: 'The council’s soldiers were in a hurry.',
      },
      {
        id: 'loot-b4-temple-chalices',
        name: 'Silver Eclipse Libation Chalices',
        gpValue: 920,
        description: 'Engraved ceremonial cups quieted once the choir is laid to rest.',
      },
    ],
  },

  radiantDormitory: {
    id: 'sunbough-b4-radiant-dormitory',
    title: 'A20 Radiant Dormitory: Three Shining Children',
    subtitle: 'Book 4, Chapter 2 · Shrine of the Eclipse Level 2 West Alcove (30×40)',
    description:
      'Drawn to the Twilight Lantern in the western reliquary wing (A19–A20), three blindingly luminous Shining Children drift between the dusty supply racks, searing intruders with astral radiance.',
    intendedPartyLevel: 13,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.eclipseLevel2.id, [
      { x: 3, y: 10, terrain: 'difficult', label: 'Stacked temple supply crates' },
      { x: 3, y: 14, terrain: 'difficult', label: 'Toppled reliquary jars' },
    ]),
    pcSpawns: [
      { x: 8, y: 12 },
      { x: 8, y: 13 },
      { x: 9, y: 12 },
      { x: 9, y: 13 },
    ],
    creatures: [
      {
        id: 'b4-shining-child-1',
        compendiumId: 'pathfinder-monster-core:ePJcp2ADOjJYYQ5Q',
        name: 'Shining Child Beacon',
        spawnX: 3,
        spawnY: 11,
      },
      {
        id: 'b4-shining-child-2',
        compendiumId: 'pathfinder-monster-core:ePJcp2ADOjJYYQ5Q',
        name: 'Shining Child Flare',
        spawnX: 4,
        spawnY: 13,
      },
      {
        id: 'b4-shining-child-3',
        compendiumId: 'pathfinder-monster-core:ePJcp2ADOjJYYQ5Q',
        name: 'Shining Child Prism',
        spawnX: 1,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-radiant-dormitory-bands-of-force',
        name: 'Bands of Force',
        gpValue: 500,
        description: 'Behind a loose stone by the third bed.',
        equipmentSourceId: 'equipment:02q8s6sSicMkhs1l',
      },
      {
        id: 'loot-b4-radiant-dormitory-wondrous-figurine-golden-lions',
        name: 'Wondrous Figurine (Golden Lions)',
        gpValue: 900,
        description: 'On a windowsill, facing the sun.',
        equipmentSourceId: 'equipment:RTxne78VqPqTz2VN',
      },
      {
        id: 'loot-b4-radiant-dormitory-old-mzala-coins',
        name: 'Old Mzali Coins',
        gpValue: 864,
        description: 'Sewn into a mattress.',
      },
      {
        id: 'loot-b4-twilight-lantern',
        name: 'The Twilight Lantern (Moon Key Relic)',
        gpValue: 1800,
        description: 'Silver-filigreed lunar lantern required to unlock the Shrine of the Eclipse’s moonlight-sealed interlocking doors.',
      },
    ],
  },

  floodedLibrary: {
    id: 'sunbough-b4-flooded-library',
    title: 'A21 Flooded Library: Three Flood-Wight Guardians',
    subtitle: 'Book 4, Chapter 2 · Shrine of the Eclipse Level 2 East Vault (30×40)',
    description:
      'Seeping river water has submerged the eastern scroll room where three waterlogged Flood-Wights drag careless scholars beneath dark current-swept aisles.',
    intendedPartyLevel: 13,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.eclipseLevel2.id, [
      { x: 25, y: 10, terrain: 'difficult', label: 'Waterlogged scroll shelves' },
      { x: 25, y: 14, terrain: 'difficult', label: 'Flooded reading barrels' },
    ]),
    pcSpawns: [
      { x: 20, y: 12 },
      { x: 20, y: 13 },
      { x: 21, y: 12 },
      { x: 21, y: 13 },
    ],
    creatures: [
      {
        id: 'b4-floodwight-1',
        compendiumId: 'strength-of-thousands-bestiary:ybYXRItLGKw7oHsO',
        name: 'Flood-Wight Archivist',
        spawnX: 25,
        spawnY: 11,
      },
      {
        id: 'b4-floodwight-2',
        compendiumId: 'strength-of-thousands-bestiary:ybYXRItLGKw7oHsO',
        name: 'Flood-Wight Sentinel',
        spawnX: 26,
        spawnY: 13,
      },
      {
        id: 'b4-floodwight-3',
        compendiumId: 'strength-of-thousands-bestiary:ybYXRItLGKw7oHsO',
        name: 'Flood-Wight Keeper',
        spawnX: 25,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-waterproof-folio',
        name: 'Wax-Sealed Celestial Concordance Folio',
        gpValue: 1450,
        description: 'Contains ritual notes on Osibu’s founding wards and Elder Dimari’s root-oath.',
      },
    ],
  },

  cavernAzureWorms: {
    id: 'sunbough-b4-azure-worms',
    title: 'A22 Subterranean River Cavern: The Azure Worms',
    subtitle: 'Book 4, Chapter 2 · Shrine of the Eclipse Level 2 River Bridge (30×40)',
    description:
      'Two colossal subterranean Azure Worms surge from the turquoise underground river guarding the broken stone bridge to the Tablets of Fire Archive (A23). If Dajerma ascended in A16, her radiance drives one worm deep into the abyss; if Gambula’s fey band is allied, they rain spears from the upper ledges!',
    intendedPartyLevel: 13,
    expectedSeverity: 'Extreme',
    gridWidth: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.eclipseLevel2.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.eclipseLevel2.id, [
      { x: 12, y: 25, terrain: 'difficult', label: 'Slick stepping stones across current' },
      { x: 17, y: 25, terrain: 'difficult', label: 'Cracked stone arch bridge' },
      { x: 8, y: 25, terrain: 'difficult', label: 'Deep turquoise river rapids' },
      { x: 22, y: 24, terrain: 'difficult', label: 'Deep turquoise river rapids' },
    ]),
    pcSpawns: [
      { x: 13, y: 21 },
      { x: 15, y: 21 },
      { x: 13, y: 22 },
      { x: 15, y: 22 },
    ],
    creatures: [
      {
        id: 'b4-azure-worm-alpha',
        name: 'Cavern Azure Worm (Matriarch)',
        compendiumId: 'pathfinder-monster-core:v7LH85fl189pXMsR',
        spawnX: 7,
        spawnY: 25,
      },
      {
        id: 'b4-azure-worm-beta',
        name: 'Cavern Azure Worm (Mate)',
        compendiumId: 'pathfinder-monster-core:v7LH85fl189pXMsR',
        spawnX: 17,
        spawnY: 24,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-tablets-and-golden-map',
        name: 'Four Tablets of Fire, Midday Lantern & Golden Plate Map of Osibu',
        gpValue: 4200,
        description: 'Recovered from Archive A23: fulfills Child-God Walkena’s diplomatic treaty and charts the hidden route to the Golden City of Osibu.',
      },
    ],
  },

  // ── SESSION 14 · CHAPTER 3A: THE GOLDEN CITY OF OSIBURA (LEVEL 14) ──

  canopyBrawlerAttack: {
    id: 'sunbough-b4-canopy-brawler-attack',
    title: 'Howling Canopy Pillars: Canopy Brawler Ambush (or Wrestling Bout)',
    subtitle: 'Book 4, Chapter 3 · Ancient Jungle Pillars (24×32)',
    description:
      'Three four-armed Canopy Brawlers vault down from the mossy stone colonnade demanding tribute or a test of strength. Challenging their alpha to an honorable grappling match bypasses bloodshed entirely and wins their prized greater flaming kukri!',
    intendedPartyLevel: 14,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK4_MAPS.junglePillars.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.junglePillars.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.junglePillars.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.junglePillars.id, [
      { x: 6, y: 8, terrain: 'difficult', label: 'Weathered carved stone pillar' },
      { x: 18, y: 8, terrain: 'difficult', label: 'Weathered carved stone pillar' },
      { x: 14, y: 17, terrain: 'difficult', label: 'Toppled broken column rubble' },
      { x: 6, y: 24, terrain: 'difficult', label: 'Mossy pillar plinth' },
    ]),
    pcSpawns: [
      { x: 10, y: 28 },
      { x: 12, y: 28 },
      { x: 14, y: 28 },
      { x: 12, y: 27 },
    ],
    creatures: [
      {
        id: 'b4-brawler-alpha',
        name: 'Canopy Brawler Champion',
        compendiumId: 'pathfinder-monster-core-2:LwpPOXWeDY2KkL9l',
        spawnX: 12,
        spawnY: 12,
      },
      {
        id: 'b4-brawler-2',
        name: 'Canopy Pillar-Leaper',
        compendiumId: 'pathfinder-monster-core-2:LwpPOXWeDY2KkL9l',
        spawnX: 7,
        spawnY: 15,
      },
      {
        id: 'b4-brawler-3',
        name: 'Canopy Stalker',
        compendiumId: 'pathfinder-monster-core-2:LwpPOXWeDY2KkL9l',
        spawnX: 17,
        spawnY: 14,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-canopy-brawler-attack-large-rubies',
        name: 'Large Rubies',
        gpValue: 2000,
        description: 'They lie among the columns like dropped fruit.',
      },
      {
        id: 'loot-b4-brawler-kukri',
        name: '+2 Greater Striking Greater Flaming Kukri',
        gpValue: 4500,
        description: 'Gifted in exuberant respect if you defeat the Canopy Brawler champion in wrestling—or claimed from the clearing.',
      },
    ],
  },

  emotionSeekers: {
    id: 'sunbough-b4-emotion-seekers',
    title: 'Howling Canopy Overgrowth: Emotion Seekers',
    subtitle: 'Book 4, Chapter 3 · Blossoming Overgrowth Clearing (24×32)',
    description:
      'Two massive carnivorous Dread-Vine Stalkers uncoil from the crimson flowering vines and dead ironwood snag, drinking the psychic dread of travelers who lose their nerve in the Howling Canopy.',
    intendedPartyLevel: 14,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK4_MAPS.jungleOvergrowth.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.jungleOvergrowth.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.jungleOvergrowth.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.jungleOvergrowth.id, [
      { x: 6, y: 14, terrain: 'difficult', label: 'Giant fan-palm canopy trunk' },
      { x: 18, y: 24, terrain: 'difficult', label: 'Hollowed dead ironwood snag' },
      { x: 17, y: 16, terrain: 'difficult', label: 'Crimson vine thicket' },
      { x: 6, y: 24, terrain: 'difficult', label: 'Crimson vine thicket' },
    ]),
    pcSpawns: [
      { x: 10, y: 29 },
      { x: 12, y: 29 },
      { x: 14, y: 29 },
      { x: 12, y: 28 },
    ],
    creatures: [
      {
        id: 'b4-dreadvine-1',
        compendiumId: 'strength-of-thousands-bestiary:tvDUeXGTZWKUHr3V',
        name: 'Dread-Vine Stalker (West)',
        spawnX: 8,
        spawnY: 13,
      },
      {
        id: 'b4-dreadvine-2',
        compendiumId: 'strength-of-thousands-bestiary:tvDUeXGTZWKUHr3V',
        name: 'Dread-Vine Stalker (East)',
        spawnX: 16,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-dreadvine-nectar',
        name: 'Vials of Lucid Lotus Nectar (4)',
        gpValue: 1900,
        description: 'Distilled anti-fear elixir prized by Osibu’s Bazaar of Favors.',
      },
    ],
  },

  firstContactGoldDefenders: {
    id: 'sunbough-b4-first-contact-gold',
    title: 'First Contact: Four Gold Defenders of the Tangle',
    subtitle: 'Book 4, Chapter 3 · Outer Pillar Perimeter (24×32)',
    description:
      'Four towering, self-reforming Gold Defenders stride from the moss-draped colonnade guarding the Golden Tangle! They pause in silent reverence before Druids and Magaambya spirit masks—offering an early clue to Osibu’s ancient founder.',
    intendedPartyLevel: 14,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK4_MAPS.junglePillars.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.junglePillars.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.junglePillars.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.junglePillars.id, [
      { x: 10, y: 12, terrain: 'difficult', label: 'Gilded boundary marker stone' },
      { x: 14, y: 12, terrain: 'difficult', label: 'Gilded boundary marker stone' },
      { x: 12, y: 19, terrain: 'difficult', label: 'Overgrown golden vine arch' },
    ]),
    pcSpawns: [
      { x: 10, y: 27 },
      { x: 12, y: 27 },
      { x: 14, y: 27 },
      { x: 12, y: 26 },
    ],
    creatures: [
      {
        id: 'b4-gold-defender-1',
        compendiumId: 'strength-of-thousands-bestiary:3vLu5145ORD6vcCJ',
        name: 'Gold Defender Sentinel',
        spawnX: 8,
        spawnY: 13,
      },
      {
        id: 'b4-gold-defender-2',
        compendiumId: 'strength-of-thousands-bestiary:3vLu5145ORD6vcCJ',
        name: 'Gold Defender Sentinel',
        spawnX: 16,
        spawnY: 12,
      },
      {
        id: 'b4-gold-defender-3',
        compendiumId: 'strength-of-thousands-bestiary:3vLu5145ORD6vcCJ',
        name: 'Gold Defender Sentinel',
        spawnX: 9,
        spawnY: 18,
      },
      {
        id: 'b4-gold-defender-4',
        compendiumId: 'strength-of-thousands-bestiary:3vLu5145ORD6vcCJ',
        name: 'Gold Defender Sentinel',
        spawnX: 14,
        spawnY: 18,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-gold-chime-sigil',
        name: 'Resonant Gold-Filigree Passage Chime',
        gpValue: 1600,
        description: 'Echoes with the same harmonic chime Elder Dimari uses to open the Golden Tangle.',
      },
    ],
  },

  goldRenewed: {
    id: 'sunbough-b4-gold-renewed',
    title: 'Gold Renewed: Reformed Slag Garrisons',
    subtitle: 'Book 4, Chapter 3 · Golden Tangle Clearing (24×32)',
    description:
      'Streams of liquid gold flow through the jungle roots, reforging three relentless Gold Defender Garrisons to test whether your cohort can endure Osibu’s final ward before the gates part!',
    intendedPartyLevel: 14,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.jungleOvergrowth.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.jungleOvergrowth.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.jungleOvergrowth.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.jungleOvergrowth.id, [
      { x: 11, y: 15, terrain: 'difficult', label: 'Cooling golden slag trench' },
      { x: 13, y: 15, terrain: 'difficult', label: 'Cooling golden slag trench' },
    ]),
    pcSpawns: [
      { x: 10, y: 27 },
      { x: 12, y: 27 },
      { x: 14, y: 27 },
      { x: 12, y: 26 },
    ],
    creatures: [
      {
        id: 'b4-gold-renewed-1',
        compendiumId: 'strength-of-thousands-bestiary:1kr9leAaxUEsE69J',
        name: 'Reformed Gold Garrison',
        spawnX: 8,
        spawnY: 14,
      },
      {
        id: 'b4-gold-renewed-2',
        compendiumId: 'strength-of-thousands-bestiary:1kr9leAaxUEsE69J',
        name: 'Reformed Gold Garrison',
        spawnX: 3,
        spawnY: 14,
      },
      {
        id: 'b4-gold-renewed-3',
        compendiumId: 'strength-of-thousands-bestiary:1kr9leAaxUEsE69J',
        name: 'Reformed Gold Garrison',
        spawnX: 16,
        spawnY: 14,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-pure-gold-ingots',
        name: 'Living-Gold Ingot Shards & Osibu Token',
        gpValue: 1800,
        description: 'Accepted as courtesy gifts inside Osibu’s Bazaar of Favors.',
      },
    ],
  },

  // ── SESSION 15 · CHAPTER 3B: SIEGE OF THE GOLDEN CITY (LEVEL 14 -> 15) ──

  siegeWave1Vanguard: {
    id: 'sunbough-b4-siege-wave1',
    title: 'Siege Wave 1: Child-God Walkena’s Vanguard',
    subtitle: 'Book 4, Chapter 3B · Osibu Outer Approach (24×32)',
    description:
      'Brass war-horns split the Howling Canopy. Four brigades of the Sol-King’s sun warriors come through the banyan roots in step, spears lowered, while Elder Dimari begins to weave the great ritual inside the walls of Osibu.',
    intendedPartyLevel: 14,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.siegeVanguard.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.siegeVanguard.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.siegeVanguard.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.siegeVanguard.id, [
      { x: 12, y: 16, terrain: 'difficult', label: 'Ancient banyan root-net barricade' },
      { x: 7, y: 18, terrain: 'difficult', label: 'Sun-bleached flanking boulder' },
      { x: 17, y: 18, terrain: 'difficult', label: 'Sun-bleached flanking boulder' },
    ]),
    pcSpawns: [
      { x: 10, y: 26 },
      { x: 12, y: 26 },
      { x: 14, y: 26 },
      { x: 12, y: 25 },
    ],
    creatures: [
      {
        id: 'b4-vanguard-1',
        compendiumId: 'strength-of-thousands-bestiary:mcoOsewoxkLKY5vD',
        name: 'Mzali Sun-Vanguard Brigade',
        spawnX: 7,
        spawnY: 10,
      },
      {
        id: 'b4-vanguard-2',
        compendiumId: 'strength-of-thousands-bestiary:mcoOsewoxkLKY5vD',
        name: 'Mzali Sun-Vanguard Brigade',
        spawnX: 3,
        spawnY: 10,
      },
      {
        id: 'b4-vanguard-3',
        compendiumId: 'strength-of-thousands-bestiary:mcoOsewoxkLKY5vD',
        name: 'Mzali Sun-Vanguard Brigade',
        spawnX: 16,
        spawnY: 10,
      },
      {
        id: 'b4-vanguard-4',
        compendiumId: 'strength-of-thousands-bestiary:mcoOsewoxkLKY5vD',
        name: 'Mzali Sun-Vanguard Brigade',
        spawnX: 8,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-vanguard-standard',
        name: 'Gilded Sun-Vanguard Battle Standard',
        gpValue: 1500,
        description: 'Captured standard slowing Mzali’s second wave by precious minutes.',
      },
    ],
  },

  siegeWave2SunSpires: {
    id: 'sunbough-b4-siege-wave2',
    title: 'Siege Wave 2: Attack of the Living Sun-Spires',
    subtitle: 'Book 4, Chapter 3B · Osibu Outer Golden Wall (24×32)',
    description:
      'Three Gargantuan Living Sun-Spires—stone solar siege obelisks dragged across the jungle—lumber toward Osibu’s curved golden rampart, charging incandescent sun-beams to crack the defenses!',
    intendedPartyLevel: 14,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.siegeSunSpires.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.siegeSunSpires.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.siegeSunSpires.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.siegeSunSpires.id, [
      { x: 8, y: 22, terrain: 'difficult', label: 'Golden wall chevron earthwork' },
      { x: 16, y: 22, terrain: 'difficult', label: 'Golden wall chevron earthwork' },
      { x: 12, y: 15, terrain: 'difficult', label: 'Scorched solar crater' },
    ]),
    pcSpawns: [
      { x: 10, y: 26 },
      { x: 12, y: 26 },
      { x: 14, y: 26 },
      { x: 12, y: 25 },
    ],
    creatures: [
      {
        id: 'b4-sunspire-1',
        compendiumId: 'strength-of-thousands-bestiary:ijo4aRSFVd7Bmzr2',
        name: 'Living Sun-Spire',
        spawnX: 4,
        spawnY: 8,
      },
      {
        id: 'b4-sunspire-2',
        compendiumId: 'strength-of-thousands-bestiary:ijo4aRSFVd7Bmzr2',
        name: 'Living Sun-Spire',
        spawnX: 12,
        spawnY: 6,
      },
      {
        id: 'b4-sunspire-3',
        compendiumId: 'strength-of-thousands-bestiary:ijo4aRSFVd7Bmzr2',
        name: 'Living Sun-Spire',
        spawnX: 18,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-sunspire-lens',
        name: 'Intact Solar Focusing Prism',
        gpValue: 2000,
        description: 'Pried from a toppled Sun-Spire to buy Elder Dimari crucial ritual time.',
      },
    ],
  },

  siegeWave3PiercingWall: {
    id: 'sunbough-b4-siege-wave3',
    title: 'Siege Wave 3: Piercing the Golden Wall',
    subtitle: 'Book 4, Chapter 3B · Breached Golden Ramparts (24×32)',
    description:
      'A colossal siege engine smashes a jagged breach through Osibu’s golden curtain wall! Above on the terrace rooftops, Osibu’s Twice-Honored Spirits rain seventh-rank chain lightning and soothing wards down to support your line!',
    intendedPartyLevel: 14,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK4_MAPS.siegePiercingWall.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.siegePiercingWall.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.siegePiercingWall.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.siegePiercingWall.id, [
      { x: 11, y: 17, terrain: 'difficult', label: 'Shattered golden wall rubble' },
      { x: 12, y: 17, terrain: 'difficult', label: 'Shattered golden wall rubble' },
      { x: 13, y: 17, terrain: 'difficult', label: 'Shattered golden wall rubble' },
    ]),
    pcSpawns: [
      { x: 10, y: 25 },
      { x: 12, y: 25 },
      { x: 14, y: 25 },
      { x: 12, y: 24 },
    ],
    creatures: [
      {
        id: 'b4-breach-colossus-1',
        compendiumId: 'strength-of-thousands-bestiary:ijo4aRSFVd7Bmzr2',
        name: 'Living Sun-Spire',
        spawnX: 12,
        spawnY: 11,
      },
      {
        id: 'b4-breach-colossus-2',
        compendiumId: 'strength-of-thousands-bestiary:ijo4aRSFVd7Bmzr2',
        name: 'Living Sun-Spire',
        spawnX: 7,
        spawnY: 11,
      },
      {
        id: 'b4-breach-colossus-3',
        compendiumId: 'strength-of-thousands-bestiary:mcoOsewoxkLKY5vD',
        name: 'Mzali Sun-Vanguard Brigade',
        spawnX: 11,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-colossus-heart',
        name: 'Greater Hearthstone Core & Spirit Salve',
        gpValue: 2200,
        description: 'Twice-Honored Spirits weave restorative light over your party between Waves 3 and 4.',
      },
    ],
  },

  siegeWave4GoldenBlade: {
    id: 'sunbough-b4-siege-wave4',
    title: 'Siege Wave 4: Breaking the Golden Blade (Spear-Marshal Workana)',
    subtitle: 'Book 4, Chapter 3B · Golden Fountain Plaza (24×32)',
    description:
      'Spear-Marshal Workana strides through the smoke into Osibu’s central fountain plaza with her Royal Spear-Guards! Every Combat Ruse Point you banked in Session 12 inflicts Clumsy & Enfeebled 1–4 right now—or Inquisitor-Chief Temba Safu’s Assassination Favor bypasses this battle completely!',
    intendedPartyLevel: 14,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK4_MAPS.siegeGoldenPlaza.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.siegeGoldenPlaza.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.siegeGoldenPlaza.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.siegeGoldenPlaza.id, [
      { x: 11, y: 16, terrain: 'difficult', label: 'Central Golden Fountain rim' },
      { x: 12, y: 16, terrain: 'difficult', label: 'Central Golden Fountain basin' },
      { x: 13, y: 16, terrain: 'difficult', label: 'Central Golden Fountain rim' },
    ]),
    pcSpawns: [
      { x: 10, y: 25 },
      { x: 12, y: 25 },
      { x: 14, y: 25 },
      { x: 12, y: 24 },
    ],
    creatures: [
      {
        id: 'b4-workana-siege',
        compendiumId: 'strength-of-thousands-bestiary:zfo1oFWRg3A2BxTQ',
        name: 'Spear-Marshal Workana, Master of Spears',
        spawnX: 12,
        spawnY: 10,
      },
      {
        id: 'b4-workana-siege-2',
        compendiumId: 'strength-of-thousands-bestiary:OjqCx6nMwDuVLoqA',
        name: 'Jackal Guard of Mzali',
        spawnX: 8,
        spawnY: 12,
      },
      {
        id: 'b4-workana-siege-3',
        compendiumId: 'strength-of-thousands-bestiary:OjqCx6nMwDuVLoqA',
        name: 'Jackal Guard of Mzali',
        spawnX: 16,
        spawnY: 12,
      },
      {
        id: 'b4-workana-siege-4',
        compendiumId: 'strength-of-thousands-bestiary:OjqCx6nMwDuVLoqA',
        name: 'Jackal Guard of Mzali',
        spawnX: 10,
        spawnY: 10,
      },
      {
        id: 'b4-workana-siege-5',
        compendiumId: 'strength-of-thousands-bestiary:OjqCx6nMwDuVLoqA',
        name: 'Jackal Guard of Mzali',
        spawnX: 12,
        spawnY: 8,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-golden-spear',
        name: '+2 Greater Striking Flaming Golden-Blade Spear',
        gpValue: 4800,
        description: 'Workana’s prized ceremonial war-spear, won cleanly in the plaza.',
      },
    ],
  },

  siegeWave5GodKingsFury: {
    id: 'sunbough-b4-siege-wave5',
    title: 'Siege Finale (Wave 5): The Sol-King’s Fury (Avatar of Walkena)',
    subtitle: 'Book 4 Finale · Golden Fountain Plaza Beneath Eclipse Skies (24×32)',
    description:
      'Enraged by his army’s defeat, Child-God Walkena manifests a colossal, blinding Avatar of golden fire directly above Osibu’s plaza! If you restored Dajerma in Session 13, a Total Solar Eclipse sweeps across the sky—snuffing out the Avatar’s fire aura and stunning the tyrant’s projection so you can finish the ritual!',
    intendedPartyLevel: 14,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK4_MAPS.siegeGoldenPlaza.gridWidth,
    gridHeight: SUNBOUGH_BOOK4_MAPS.siegeGoldenPlaza.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK4_MAPS.siegeGoldenPlaza.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK4_MAPS.siegeGoldenPlaza.id, [
      { x: 11, y: 16, terrain: 'difficult', label: 'Sacred Golden Fountain rim' },
      { x: 12, y: 16, terrain: 'difficult', label: 'Sacred Golden Fountain basin' },
      { x: 13, y: 16, terrain: 'difficult', label: 'Sacred Golden Fountain rim' },
      { x: 9, y: 12, terrain: 'difficult', label: 'Vitreous glass melted by solar wrath' },
      { x: 15, y: 12, terrain: 'difficult', label: 'Vitreous glass melted by solar wrath' },
    ]),
    pcSpawns: [
      { x: 10, y: 26 },
      { x: 12, y: 26 },
      { x: 14, y: 25 },
      { x: 12, y: 25 },
    ],
    creatures: [
      {
        id: 'b4-wakena-avatar-1',
        compendiumId: 'strength-of-thousands-bestiary:tNDYjNXMWk4VoxGm',
        name: 'Avatar of Child-God Walkena (Deathless Sun-Child)',
        spawnX: 12,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b4-sun-crown-relic',
        name: 'Shattered Sun-Crown Shard & Elder Dimari’s Golden Acorn',
        gpValue: 6500,
        description: 'Proof of Osibu’s liberation—and the key that guides Elder Dimari safely back to Magaambya.',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const SUNBOUGH_BOOK4_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  SUNBOUGH_BOOK4_ENCOUNTER_MAP,
);
