import { redrawnMap } from '../../redrawnBattleMapTerrain';
import { acceptSurrender, calmFoes } from './fightObjectives';
import { book5Hazard } from './book5Hazards';
import { onPaintedGround } from './terrain';
import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { SUNBOUGH_BOOK5_MAPS } from './maps';

/**
 * Audited Book 5 (Levels 15–18) tactical encounters for Canopy of a Thousand Voices:
 * "Doorway to the Red Horizon" (Sessions 16–19).
 *
 * Creatures are the published ones for each scene, by verified
 * compendium ID, at PF2e 4-PC XP severity budgets, under Sunbough names.
 */
export const SUNBOUGH_BOOK5_ENCOUNTER_MAP = {
  // ── SESSION 16 · ACT I: FACULTY SEMESTER & CRIMSON PLAZA (LEVEL 15) ─────

  raidoKaanParley: {
    id: 'sunbough-b5-raido-kaan',
    title: 'Diplomatic Dilemma: Sovereign Dragon Raido-Kaan',
    subtitle: 'Book 5, Session 16 · Magaambya Ceremonial Courtyard (24×32)',
    description:
      'Ancient sovereign dragon Raido-Kaan descends into the Collegium courtyard demanding the central fragment of the Soulkeeping Scepter. If Lore-Keeper Asunna’s diplomacy collapses, the golden-scaled visitor tests the cohort in open battle!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK5_MAPS.courtyardParley.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.courtyardParley.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.courtyardParley.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.courtyardParley.id, [
      { x: 12, y: 8, terrain: 'difficult', label: 'Stepped northern ceremonial dais' },
      { x: 7, y: 15, terrain: 'difficult', label: 'Curved stone plaza bench' },
      { x: 17, y: 15, terrain: 'difficult', label: 'Curved stone plaza bench' },
    ]),
    pcSpawns: [
      { x: 10, y: 24 },
      { x: 12, y: 25 },
      { x: 14, y: 24 },
      { x: 12, y: 23 },
    ],
    objectives: [
      acceptSurrender({
        id: 'raido-kaan-parley',
        title: 'Reopen the Parley',
        level: 16,
        skills: ['diplomacy', 'society'],
        description: 'Having tested your strength, the dragon may hear you out.',
        completionText: 'Raido-Kaan folds his wings. "Enough. You have earned a hearing."',
      }),
    ],
    creatures: [
      {
        id: 'b5-raido-kaan-1',
        compendiumId: 'lost-omens-bestiary:NgxX7OjbK40eRFde',
        name: 'Raido-Kaan, Sovereign Dragon Envoy',
        template: 'elite',
        spawnX: 12,
        spawnY: 12,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-raido-kaan-parley-gorget-of-the-primal-roar',
        name: 'Gorget of the Primal Roar',
        gpValue: 1250,
        description: 'Once worn by a Ten Magic Warriors champion. The wardens of the Crimson Gate will know whose it was.',
        equipmentSourceId: 'equipment:WYg2dZ8UK1N3rpgs',
      },
    ],
  },

  riverbankBehemoth: {
    id: 'sunbough-b5-riverbank-behemoth',
    title: 'Impromptu Field Trip: Territorial River-Behemoth',
    subtitle: 'Book 5, Session 16 · Riverbank Carcass Flats (24×32)',
    description:
      'Instructor Koride has just finished explaining that the huge bones on the riverbank are perfectly safe. The river rises, bellows, and claims them as its own. It wants everyone present to bow. Sixty students look at you.',
    intendedPartyLevel: 15,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK5_MAPS.riverbankCarcass.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.riverbankCarcass.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.riverbankCarcass.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.riverbankCarcass.id, [
      { x: 12, y: 16, terrain: 'difficult', label: 'Rushing turquoise river shallows' },
      { x: 17, y: 16, terrain: 'difficult', label: 'Fallen river-behemoth carcass' },
      { x: 7, y: 11, terrain: 'difficult', label: 'Riverbank boulders' },
    ]),
    pcSpawns: [
      { x: 16, y: 23 },
      { x: 18, y: 22 },
      { x: 16, y: 25 },
      { x: 18, y: 25 },
    ],
    creatures: [
      {
        id: 'b5-river-behemoth-1',
        compendiumId: 'lost-omens-bestiary:NvyAvzxxfb8XEQr2',
        name: 'Territorial River-Behemoth',
        spawnX: 12,
        spawnY: 13,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-behemoth-ivory',
        name: 'Luminous River-Behemoth Tusks & Rare Beetle Specimens',
        gpValue: 2600,
        description: 'Prized alchemical components harvested from the riverbank—alongside an unsettling clue about Koride’s past.',
      },
    ],
  },

  kafiraNoodleAmbush: {
    id: 'sunbough-b5-noodle-ambush',
    title: 'Nantambu Noodle Bombs: Gimmerling Saboteurs',
    subtitle: 'Book 5, Session 16 · Nantambu Canal-Market Plaza (18×24)',
    description:
      'At the final rigged alchemical noodle cart in Nantambu’s bustling market square, four laughing fey saboteurs leap from canvas awnings to keep the fuse burning!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK5_MAPS.kafiraNoodleStreets.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.kafiraNoodleStreets.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.kafiraNoodleStreets.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.kafiraNoodleStreets.id, [
      { x: 11, y: 15, terrain: 'hazard', label: 'Rigged Alchemical Noodle Cart (40-ft blast if undiffused)' },
      { x: 6, y: 12, terrain: 'difficult', label: 'West awning noodle cart' },
      { x: 11, y: 7, terrain: 'difficult', label: 'North spice-noodle cart' },
    ]),
    pcSpawns: [
      { x: 7, y: 19 },
      { x: 9, y: 20 },
      { x: 10, y: 19 },
      { x: 8, y: 21 },
    ],
    creatures: [
      {
        id: 'b5-gimmerling-1',
        name: 'Saboteur Gimmerling (North)',
        compendiumId: 'pathfinder-monster-core:pH2yNe16EnoJ8R0i',
        spawnX: 8,
        spawnY: 6,
      },
      {
        id: 'b5-gimmerling-2',
        name: 'Saboteur Gimmerling (East)',
        compendiumId: 'pathfinder-monster-core:pH2yNe16EnoJ8R0i',
        spawnX: 12,
        spawnY: 11,
      },
      {
        id: 'b5-gimmerling-3',
        name: 'Saboteur Gimmerling (West)',
        compendiumId: 'pathfinder-monster-core:pH2yNe16EnoJ8R0i',
        spawnX: 5,
        spawnY: 9,
      },
      {
        id: 'b5-gimmerling-4',
        name: 'Saboteur Gimmerling (Cart)',
        compendiumId: 'pathfinder-monster-core:pH2yNe16EnoJ8R0i',
        spawnX: 10,
        spawnY: 13,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-boots-of-speed',
        name: 'Boots of Speed (Coach Mafika’s Gratitude)',
        gpValue: 3000,
        description: 'Gifted by Coach Mafika and Nantambu’s grateful noodle vendors when all three carts are saved without casualties.',
      },
    ],
  },

  viperVineHarvest: {
    id: 'sunbough-b5-viper-vines',
    title: 'Pollen for Paintings: Deep Canopy Viper Vines',
    subtitle: 'Book 5, Session 16 · Deep Canopy Vine Clearing (24×32)',
    description:
      'Three towering carnivorous viper vines uncoil from crimson canopy blossoms, lashing across the mossy clearing as the cohort attempts to harvest two uncontaminated vials of authentication pollen for Lore-Keeper Nhyra.',
    intendedPartyLevel: 15,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK5_MAPS.deepCanopyClearing.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.deepCanopyClearing.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.deepCanopyClearing.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.deepCanopyClearing.id, [
      { x: 12, y: 14, terrain: 'difficult', label: 'Pollen-heavy crimson blossom cluster' },
      { x: 9, y: 18, terrain: 'difficult', label: 'Tangled ironwood roots' },
      { x: 15, y: 18, terrain: 'difficult', label: 'Tangled ironwood roots' },
    ]),
    pcSpawns: [
      { x: 9, y: 26 },
      { x: 11, y: 27 },
      { x: 13, y: 27 },
      { x: 15, y: 26 },
    ],
    creatures: [
      {
        id: 'b5-viper-vine-1',
        compendiumId: 'pathfinder-monster-core-2:rEjKVZqLfEC5jdVV',
        name: 'Canopy Viper Vine (West)',
        spawnX: 7,
        spawnY: 11,
      },
      {
        id: 'b5-viper-vine-2',
        compendiumId: 'pathfinder-monster-core-2:rEjKVZqLfEC5jdVV',
        name: 'Canopy Viper Vine (Center)',
        spawnX: 12,
        spawnY: 9,
      },
      {
        id: 'b5-viper-vine-3',
        compendiumId: 'pathfinder-monster-core-2:rEjKVZqLfEC5jdVV',
        name: 'Canopy Viper Vine (East)',
        spawnX: 17,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-nhyra-portrait',
        name: 'Viper-Vine Pollen Vials & Nhyra’s 3,000 gp Masterwork Portrait',
        gpValue: 3000,
        description: 'Authenticates A Symphony of Loss in Infinite Color and earns a celebrated gallery portrait of the cohort.',
      },
    ],
  },

  iobaniPlazaClash: {
    id: 'sunbough-b5-iobani-clash',
    title: 'Plaza of the Crimson Gate: Iobani Warden Stand-Off',
    subtitle: 'Book 5, Session 16 · Crimson Monolith Plaza (30×40)',
    description:
      'If diplomacy with Warder-Chief Mponda breaks down—or if the cohort forces their way toward the six crimson monoliths—Mponda and four spellblade Iobani Wardens move to expel the intruders by force!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.id, [
      { x: 15, y: 18, terrain: 'difficult', label: 'Magnetic Crimson Monolith Ring (A1)' },
      { x: 12, y: 20, terrain: 'difficult', label: 'Weathered plaza steps' },
      { x: 18, y: 20, terrain: 'difficult', label: 'Weathered plaza steps' },
    ]),
    pcSpawns: [
      { x: 24, y: 27 },
      { x: 25, y: 27 },
      { x: 24, y: 29 },
      { x: 25, y: 29 },
    ],
    objectives: [
      acceptSurrender({
        id: 'iobani-ceasefire',
        title: 'Call for a Ceasefire',
        level: 15,
        skills: ['diplomacy', 'intimidation'],
        description: 'The wardens want you gone, not dead. Offer terms once their line breaks.',
        completionText: 'Mponda signals, and the wardens sheathe their blades to talk.',
      }),
    ],
    creatures: [
      {
        id: 'b5-warder-chief-mponda-1',
        compendiumId: 'strength-of-thousands-bestiary:LdD9lYH5p8QTpcOV',
        name: 'Warder-Chief Mponda (Iobani Spellblade)',
        spawnX: 24,
        spawnY: 16,
      },
      {
        id: 'b5-warder-chief-mponda-2',
        compendiumId: 'strength-of-thousands-bestiary:NJclJai0QoEiR8wC',
        name: 'Iobani Warden Magus (NW)',
        spawnX: 22,
        spawnY: 18,
      },
      {
        id: 'b5-warder-chief-mponda-3',
        compendiumId: 'strength-of-thousands-bestiary:NJclJai0QoEiR8wC',
        name: 'Iobani Warden Magus (NE)',
        spawnX: 26,
        spawnY: 18,
      },
      {
        id: 'b5-warder-chief-mponda-4',
        compendiumId: 'strength-of-thousands-bestiary:NJclJai0QoEiR8wC',
        name: 'Iobani Warden Magus (SW)',
        spawnX: 23,
        spawnY: 20,
      },
      {
        id: 'b5-warder-chief-mponda-5',
        compendiumId: 'strength-of-thousands-bestiary:NJclJai0QoEiR8wC',
        name: 'Iobani Warden Magus (SE)',
        spawnX: 27,
        spawnY: 20,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-iobani-charter',
        name: 'Iobani Monolith Attunement Key & Gate Notes',
        gpValue: 2200,
        description: 'Documents the monolith cadence and confirms Koride’s theft of the Caustic Egg from the Iobani vault.',
      },
    ],
  },

  // ── SESSION 17 · CATHEDRAL OF THE HOLLOW & OPENING THE GATE (LEVEL 15) ──

  cathedralDemiliches: {
    id: 'sunbough-b5-demiliches',
    title: 'Cathedral Entryway (A2): Twin Demiliches Murad & Spira',
    subtitle: 'Book 5, Session 17 · Cathedral of the Hollow (30×40)',
    description:
      'Floating beside the ossuary threshold, twin jeweled skulls Murad and Spira shriek in harmony when the cohort refuses their cruel five-question Test for the Faithful!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.id, [
      { x: 15, y: 24, terrain: 'difficult', label: 'Shattered cathedral vestibule flagstones' },
      { x: 11, y: 20, terrain: 'difficult', label: 'Hidden alcove curtain (Ring of Wizardry IV)' },
    ]),
    pcSpawns: [
      { x: 17, y: 19 },
      { x: 17, y: 20 },
      { x: 18, y: 19 },
      { x: 18, y: 20 },
    ],
    creatures: [
      {
        id: 'b5-demilich-murad-1',
        compendiumId: 'pathfinder-bestiary:S35DifoycBwkxaGq',
        name: 'Murad, Twin Demilich Inquisitor',
        spawnX: 11,
        spawnY: 18,
      },
      {
        id: 'b5-demilich-murad-2',
        compendiumId: 'pathfinder-bestiary:S35DifoycBwkxaGq',
        name: 'Spira, Twin Demilich Inquisitor',
        spawnX: 11,
        spawnY: 21,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-cathedral-demiliches-demilich-eye-gem',
        name: 'Demilich Eye Gem',
        gpValue: 3000,
        description: 'A sapphire holding the spell maze.',
        equipmentSourceId: 'equipment:Q4o8pEdxSY0bnJQZ',
      },
      {
        id: 'loot-b5-cathedral-demiliches-demilich-eye-gem-2',
        name: 'Demilich Eye Gem',
        gpValue: 3000,
        description: 'A ruby holding the spell polar ray.',
        equipmentSourceId: 'equipment:Q4o8pEdxSY0bnJQZ',
      },
      {
        id: 'loot-b5-cathedral-demiliches-ring-of-wizardry-type-iv',
        name: 'Ring of Wizardry (Type IV)',
        gpValue: 4500,
        description: 'In a hidden compartment behind one of the skulls, wrapped in old cult robes.',
        equipmentSourceId: 'equipment:8jPsriZqWY1hAgob',
      },
      {
        id: 'loot-b5-cathedral-demiliches-jeweled-ring',
        name: 'Jeweled Ring',
        gpValue: 800,
        description: 'In the other compartment, with a crumpled note that gives the order of the safe steps.',
      },
    ],
  },

  cathedralEntropyChoir: {
    id: 'sunbough-b5-entropy-choir',
    title: 'Cathedral Choir (A3): Cantor Tollven & The Entropy Choir',
    subtitle: 'Book 5, Session 17 · Cathedral of the Hollow (30×40)',
    description:
      'Shadows sway on the benches and sing about nothing at all. Cantor Tollven came here to research the song and never got to leave. The choir picks one living listener at a time, and it does not stop until somebody breaks it.',
    intendedPartyLevel: 15,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.id, [
      { x: 15, y: 18, terrain: 'hazard', label: 'Entropy Choir Resonance Zone (Disable Religion DC 40 / Perf DC 35)' },
      { x: 12, y: 22, terrain: 'difficult', label: 'Splintered obsidian pews' },
      { x: 18, y: 22, terrain: 'difficult', label: 'Splintered obsidian pews' },
    ]),
    pcSpawns: [
      { x: 13, y: 26 },
      { x: 14, y: 26 },
      { x: 15, y: 26 },
      { x: 14, y: 25 },
    ],
    creatures: [
      {
        id: 'b5-cantor-tollven-1',
        compendiumId: 'strength-of-thousands-bestiary:RNMbzphC2QEr5LFt',
        name: 'Cantor Tollven (Bound Ghost Scholar)',
        spawnX: 15,
        spawnY: 16,
      },
    ],
    authoredCreatures: [
      book5Hazard('entropyChoir', 'b5-entropy-choir', 'The Entropy Choir', 15, 16),
    ],
    lootDrops: [
      {
        id: 'loot-b5-cathedral-entropy-choir-wyrm-drinker',
        name: 'Wyrm Drinker',
        gpValue: 13000,
        description: 'Still gripped in the broken hands of the cantor’s remains.',
        equipmentSourceId: 'equipment:gWSmUEKln103LVvB',
      },
    ],
  },

  cathedralCryptSpawn: {
    id: 'sunbough-b5-crypt-spawn',
    title: 'Cathedral Crypt (A4): Spawn of Taonor & Flensing Chute',
    subtitle: 'Book 5, Session 17 · Cathedral of the Hollow (30×40)',
    description:
      'Eight of the Iobani dead stand between the altars. Marshal Taonor killed each of them and never let them lie down. None of them is a match for you now, and there are eight.',
    intendedPartyLevel: 15,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.url,
    ambientLight: 'dark',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.id, [
      { x: 15, y: 14, terrain: 'hazard', label: 'Flensing Chute Spiral Stair (Bypass with A2 Cipher or Thievery DC 35)' },
      { x: 12, y: 17, terrain: 'difficult', label: 'Cracked sarcophagi' },
    ]),
    pcSpawns: [
      { x: 11, y: 19 },
      { x: 11, y: 20 },
      { x: 12, y: 19 },
      { x: 12, y: 20 },
    ],
    creatures: [
      {
        id: 'b5-crypt-spawn-1',
        compendiumId: 'strength-of-thousands-bestiary:UXLNinUscHZ22cHD',
        name: 'Spawn of Taonor',
        spawnX: 7,
        spawnY: 15,
      },
      {
        id: 'b5-crypt-spawn-2',
        compendiumId: 'strength-of-thousands-bestiary:UXLNinUscHZ22cHD',
        name: 'Spawn of Taonor',
        spawnX: 5,
        spawnY: 15,
      },
      {
        id: 'b5-crypt-spawn-3',
        compendiumId: 'strength-of-thousands-bestiary:UXLNinUscHZ22cHD',
        name: 'Spawn of Taonor',
        spawnX: 9,
        spawnY: 15,
      },
      {
        id: 'b5-crypt-spawn-4',
        compendiumId: 'strength-of-thousands-bestiary:UXLNinUscHZ22cHD',
        name: 'Spawn of Taonor',
        spawnX: 6,
        spawnY: 17,
      },
      {
        id: 'b5-crypt-spawn-5',
        compendiumId: 'strength-of-thousands-bestiary:UXLNinUscHZ22cHD',
        name: 'Spawn of Taonor',
        spawnX: 8,
        spawnY: 17,
      },
      {
        id: 'b5-crypt-spawn-6',
        compendiumId: 'strength-of-thousands-bestiary:UXLNinUscHZ22cHD',
        name: 'Spawn of Taonor',
        spawnX: 6,
        spawnY: 22,
      },
      {
        id: 'b5-crypt-spawn-7',
        compendiumId: 'strength-of-thousands-bestiary:UXLNinUscHZ22cHD',
        name: 'Spawn of Taonor',
        spawnX: 8,
        spawnY: 22,
      },
      {
        id: 'b5-crypt-spawn-8',
        compendiumId: 'strength-of-thousands-bestiary:UXLNinUscHZ22cHD',
        name: 'Spawn of Taonor',
        spawnX: 7,
        spawnY: 24,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-crypt-relics',
        name: 'Silvered Funerary Censers & Necrotic Reagents',
        gpValue: 1800,
        description: 'Salvaged from the crypt alcoves before ascending toward the upper sanctum.',
      },
    ],
  },

  cathedralQuelauntLab: {
    id: 'sunbough-b5-quelaunt-lab',
    title: 'Exploration of Emptiness (A6): Void-Sculptor Quelaunt',
    subtitle: 'Book 5, Session 17 · Cathedral of the Hollow (30×40)',
    description:
      'In a circular vivisection chamber strewn with silver chains, an alien Quelaunt peels psychic dread from two muzzled ancient undead thralls—turning its psychic lances on any who interrupt!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.id, [
      { x: 15, y: 16, terrain: 'difficult', label: 'Circular obsidian dissection dais' },
      { x: 10, y: 16, terrain: 'difficult', label: 'Iron restraint shackles' },
    ]),
    pcSpawns: [
      { x: 6, y: 9 },
      { x: 6, y: 10 },
      { x: 8, y: 10 },
      { x: 9, y: 10 },
    ],
    creatures: [
      {
        id: 'b5-quelaunt-sculptor-1',
        compendiumId: 'pathfinder-monster-core:G5OY8UMEOrbycZZc',
        name: 'Void-Sculptor Quelaunt',
        spawnX: 14,
        spawnY: 8,
      },
      {
        id: 'b5-quelaunt-sculptor-2',
        compendiumId: 'pathfinder-bestiary-2:e0PXAtnDnJo4ggFX',
        name: 'Muzzled Ancient Thrall (West)',
        spawnX: 14,
        spawnY: 7,
      },
      {
        id: 'b5-quelaunt-sculptor-3',
        compendiumId: 'pathfinder-bestiary-2:e0PXAtnDnJo4ggFX',
        name: 'Muzzled Ancient Thrall (East)',
        spawnX: 12,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-quelaunt-lenses',
        name: 'Psychic Focusing Lenses & Greater Healing Elixirs',
        gpValue: 3400,
        description: 'Recovered from the laboratory racks after ending the Quelaunt’s cruel experiments.',
      },
    ],
  },

  cathedralTaonorSanctum: {
    id: 'sunbough-b5-taonor-sanctum',
    title: 'Inner Sanctum (A7): Marshal Taonor & Undead Dragon Cinder-Eater',
    subtitle: 'Book 5, Session 17 · Cathedral Upper Towers · Sanctum A7 (24×16)',
    description:
      'Wielding the legendary blade Spell-Cleaver atop the tattered skeletal wings of Cinder-Eater, undead champion Marshal Taonor guards the trapped doorway to Dwandor’s Arcanum—though he may bargain if pressed to the brink!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.url,
    ambientLight: 'dim',
    terrainTiles: redrawnMap('sunbough-map-b5-cathedral-upper-towers').terrainTiles,
    pcSpawns: [{ x: 4, y: 10 }, { x: 4, y: 11 }, { x: 5, y: 9 }, { x: 5, y: 10 }],
    objectives: [
      acceptSurrender({
        id: 'taonor-bargain',
        title: 'Hear Taonor’s Bargain',
        level: 15,
        skills: ['diplomacy', 'intimidation'],
        description: 'Pressed to the brink, the undead marshal will bargain.',
        completionText: 'Taonor lowers Spell-Cleaver and steps aside from the Arcanum door.',
      }, 30),
    ],
    creatures: [
      {
        id: 'b5-marshal-taonor-1',
        compendiumId: 'strength-of-thousands-bestiary:m842SrbNueOnkFZk',
        name: 'Marshal Taonor (Wielder of Spell-Cleaver)',
        spawnX: 9,
        spawnY: 8,
      },
      {
        id: 'b5-marshal-taonor-2',
        compendiumId: 'pathfinder-monster-core-2:OK7Gl2rBDDBvICvh',
        name: 'Cinder-Eater, Undead Dragon Steed',
        spawnX: 5,
        spawnY: 5,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-cathedral-taonor-sanctum-spellcutter',
        name: 'Spellcutter',
        gpValue: 15000,
        description: 'Marshal Taonor’s blade, which he calls Spell-Cleaver.',
        equipmentSourceId: 'equipment:LKIs3LJqrKNP2yrx',
      },
    ],
  },

  cathedralArchLichDwandor: {
    id: 'sunbough-b5-archlich-dwandor',
    title: 'Dwandor’s Arcanum (A8): Arch-Lich Dwandor & Darkside Mirror',
    subtitle: 'Book 5, Session 17 · Cathedral Upper Towers · Arcanum A8 (24×16)',
    description:
      'At the pinnacle of the Cathedral of the Hollow, Arch-Lich Dwandor weaves catastrophic necromancy beside a cursed Darkside Mirror—guarding the Grimoire of Unknown Necessities where his soul-cage hides as an illustrated graveyard page!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.url,
    ambientLight: 'dim',
    terrainTiles: redrawnMap('sunbough-map-b5-cathedral-upper-towers').terrainTiles,
    pcSpawns: redrawnMap('sunbough-map-b5-cathedral-upper-towers').pcSpawns,
    creatures: [
      {
        id: 'b5-archlich-dwandor-1',
        compendiumId: 'strength-of-thousands-bestiary:9cyXSTXSsqOYXZtB',
        name: 'Arch-Lich Dwandor of the Hollow Maw',
        spawnX: 18,
        spawnY: 6,
      },
      {
        id: 'b5-archlich-dwandor-2',
        compendiumId: 'pathfinder-monster-core:WoICHri7raCYv1wU',
        name: 'Darkside Mirror Shadow-Double',
        template: 'weak',
        spawnX: 19,
        spawnY: 8,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-cathedral-arch-lich-dwandor-weapon-potency-2',
        name: 'Weapon Potency (+2)',
        gpValue: 935,
        description: 'A rune prepared for an undead soldier who will not be needing it.',
        equipmentSourceId: 'equipment:pOoEiuEuITm4I2Il',
      },
      {
        id: 'loot-b5-cathedral-arch-lich-dwandor-weapon-potency-2-2',
        name: 'Weapon Potency (+2)',
        gpValue: 935,
        description: 'The second of the pair.',
        equipmentSourceId: 'equipment:pOoEiuEuITm4I2Il',
      },
      {
        id: 'loot-b5-cathedral-arch-lich-dwandor-striking-greater',
        name: 'Striking (Greater)',
        gpValue: 1065,
        description: 'Prepared with the potency runes.',
        equipmentSourceId: 'equipment:KCQRFvUgbyclvOGi',
      },
      {
        id: 'loot-b5-cathedral-arch-lich-dwandor-striking-greater-2',
        name: 'Striking (Greater)',
        gpValue: 1065,
        description: 'The second of the pair.',
        equipmentSourceId: 'equipment:KCQRFvUgbyclvOGi',
      },
      {
        id: 'loot-b5-cathedral-arch-lich-dwandor-rare-spell-components-and-curios',
        name: 'Rare Spell Components and Curios',
        gpValue: 8500,
        description: 'Scattered over every flat surface in the arcanum.',
      },
      {
        id: 'loot-b5-grimoire-unknown',
        name: 'Grimoire of Unknown Necessities (Contains Dwandor’s Soul-Cage Page!)',
        gpValue: 9000,
        description: 'Inspect the added graveyard illustration page within 24 hours and destroy it to end Arch-Lich Dwandor permanently!',
      },
    ],
  },

  // ── SESSION 18 · ACT II: HALL OF CLARITY & SELDA FEUD (LEVEL 16) ────────

  clarityBythosPassage: {
    id: 'sunbough-b5-clarity-bythos',
    title: 'Hall of Clarity (B2): Twin Bythos Temporal Aeons',
    subtitle: 'Book 5, Session 18 · Hall of Clarity Main Passage (30×20)',
    description:
      'As Fourteen Inquiries drops the inner force-ward, two four-armed Bythos Aeons phase out of fractured time-streams to purge planar travelers who crossed the Crimson Gate!',
    intendedPartyLevel: 16,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.hallOfClarity.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.hallOfClarity.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.hallOfClarity.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.hallOfClarity.id, [
      { x: 15, y: 10, terrain: 'difficult', label: 'Low-gravity memory-crystal plinth' },
      { x: 10, y: 8, terrain: 'difficult', label: 'Mind-Sage contemplation alcove' },
    ]),
    pcSpawns: [
      { x: 6, y: 13 },
      { x: 6, y: 14 },
      { x: 7, y: 13 },
      { x: 7, y: 14 },
    ],
    creatures: [
      {
        id: 'b5-bythos-1',
        compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
        name: 'Bythos Temporal Enforcer (North)',
        spawnX: 20,
        spawnY: 9,
      },
      {
        id: 'b5-bythos-2',
        compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
        name: 'Bythos Temporal Enforcer (South)',
        spawnX: 20,
        spawnY: 12,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-temporal-shards',
        name: 'Stabilized Chronal Shards',
        gpValue: 3200,
        description: 'Crystallized planar dust left behind when the temporal aeons disperse.',
      },
    ],
  },

  clarityHatredStalker: {
    id: 'sunbough-b5-clarity-hatred',
    title: 'Hall of Clarity (B3): Hatred Time-Stalker',
    subtitle: 'Book 5, Session 18 · Hall of Clarity West Wing (30×20)',
    description:
      'Lurking inside the warded western chamber, a jagged planar aberration of distilled temporal malice strikes with warping claws across low-gravity flagstones!',
    intendedPartyLevel: 16,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.hallOfClarity.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.hallOfClarity.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.hallOfClarity.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.hallOfClarity.id, [
      { x: 16, y: 10, terrain: 'difficult', label: 'Shattered crystal filtration basin' },
    ]),
    pcSpawns: [
      { x: 6, y: 13 },
      { x: 6, y: 14 },
      { x: 7, y: 13 },
      { x: 7, y: 14 },
    ],
    creatures: [
      {
        id: 'b5-hatred-stalker-1',
        compendiumId: 'pathfinder-bestiary-3:V9SxfxUgljJR9xx5',
        name: 'Hatred Time-Stalker',
        spawnX: 21,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-clarity-hatred-stalker-staff-of-impossible-visions-major',
        name: 'Staff of Impossible Visions (Major)',
        gpValue: 10000,
        description: 'Rolled into a channel in the floor, out of reach of the time-stalker’s temper.',
        equipmentSourceId: 'equipment:oT4pyqLKpJVXDb46',
      },
    ],
  },

  clarityMarutGardens: {
    id: 'sunbough-b5-clarity-maruts',
    title: 'Gardens of Enlightenment (B5): Three Marut Wardens',
    subtitle: 'Book 5, Session 18 · Hall of Clarity Telepathic Gardens (30×20)',
    description:
      'Orbiting the luminous memory-motes where elder Mind-Sage An End to Echoes lies imprisoned, three towering inevitables strike in unison to enforce cosmic mortality!',
    intendedPartyLevel: 16,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.hallOfClarity.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.hallOfClarity.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.hallOfClarity.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.hallOfClarity.id, [
      { x: 15, y: 10, terrain: 'difficult', label: 'Floating Telepathic Memory-Mote Archive (+2 Rituals)' },
    ]),
    pcSpawns: [
      { x: 6, y: 13 },
      { x: 6, y: 14 },
      { x: 7, y: 13 },
      { x: 7, y: 14 },
    ],
    creatures: [
      {
        id: 'b5-marut-1',
        compendiumId: 'pathfinder-bestiary-2:tu31BdhnxNknt7kK',
        name: 'Marut Warden (North)',
        spawnX: 20,
        spawnY: 5,
      },
      {
        id: 'b5-marut-2',
        compendiumId: 'pathfinder-bestiary-2:tu31BdhnxNknt7kK',
        name: 'Marut Warden (Center)',
        spawnX: 21,
        spawnY: 11,
      },
      {
        id: 'b5-marut-3',
        compendiumId: 'pathfinder-bestiary-2:tu31BdhnxNknt7kK',
        name: 'Marut Warden (South)',
        spawnX: 20,
        spawnY: 13,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-clarity-marut-gardens-orichalcum-ingot',
        name: 'Orichalcum Ingot',
        gpValue: 10000,
        description: 'Three metal armbands, one from each warden, melt down to exactly this much.',
        equipmentSourceId: 'equipment:4AnNkIA5Ux6ePy7r',
      },
    ],
  },

  clarityTimeRavager: {
    id: 'sunbough-b5-time-ravager',
    title: 'Entryway Ambush (B6): Three-Headed Time-Ravager',
    subtitle: 'Book 5, Session 18 · Hall of Clarity Entryway (30×20)',
    description:
      'The instant the Mind-Sages drop the outer Overward, a shrieking three-headed planar hound steps straight out of an acute stone angle to tear apart the Gate-crossers!',
    intendedPartyLevel: 16,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.hallOfClarity.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.hallOfClarity.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.hallOfClarity.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.hallOfClarity.id, [
      { x: 14, y: 9, terrain: 'difficult', label: 'Sharp angular doorway pillar (planar ambush point)' },
    ]),
    pcSpawns: [
      { x: 6, y: 13 },
      { x: 6, y: 14 },
      { x: 7, y: 13 },
      { x: 7, y: 14 },
    ],
    creatures: [
      {
        id: 'b5-time-ravager-1',
        compendiumId: 'strength-of-thousands-bestiary:oy6o6rJbmpduNyvA',
        name: 'Three-Headed Time-Ravager',
        spawnX: 21,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-contemplative-spells',
        name: 'Mind-Sage Spell Tablets (Return to Essence & Temporal Ward)',
        gpValue: 4500,
        description: 'Inscribed by An End to Echoes as gratitude for lifting the planar siege.',
      },
    ],
  },

  roadToSeldaCrawler: {
    id: 'sunbough-b5-road-crawler',
    title: 'Road to Selda: Great Grit-Stalker Ambush',
    subtitle: 'Book 5, Session 18 · Red-Sand Caravan Track (30×20)',
    description:
      'Halfway across the ochre dunes toward frontier settlement Selda, a colossal dune-shaking predator erupts beneath the trail in a geyser of iron-red dust!',
    intendedPartyLevel: 16,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.scarletChasmBadlands.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.scarletChasmBadlands.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.scarletChasmBadlands.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.scarletChasmBadlands.id, [
      { x: 15, y: 10, terrain: 'difficult', label: 'Collapsing red-sand dune sinkhole' },
      { x: 11, y: 7, terrain: 'difficult', label: 'Sun-bleached basalt outcrops' },
    ]),
    pcSpawns: [
      { x: 4, y: 8 },
      { x: 5, y: 10 },
      { x: 5, y: 12 },
      { x: 7, y: 10 },
    ],
    creatures: [
      {
        id: 'b5-great-grit-stalker-1',
        compendiumId: 'pathfinder-bestiary-2:r3yLNfqS00g8sdrT',
        name: 'Great Grit-Stalker Dune Predator',
        spawnX: 21,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-road-to-selda-crawler-decanter-of-endless-water',
        name: 'Decanter of Endless Water',
        gpValue: 320,
        description: 'It belonged to a traveller who was not short of water, at least.',
        equipmentSourceId: 'equipment:aBVrNIPoPGOYxm80',
      },
      {
        id: 'loot-b5-crawler-carapace',
        name: 'Heat-Tempered Chitin Plates & Salvaged Caravan Lockbox',
        gpValue: 3800,
        description: 'Recovered from a half-buried merchant wagon swallowed by the dune beast.',
      },
    ],
  },

  seldaTanTaknaCamp: {
    id: 'sunbough-b5-tan-takna-camp',
    title: 'Selda Feud (Route A): Tan-Takna’s Fortified Ridge Camp',
    subtitle: 'Book 5, Session 18 · Sandstone Sniper Mesa (24×32)',
    description:
      'Four-armed sharpshooter Tan-Takna holds the high sandstone ridge behind twin automated defense turrets—ready to shred Boss Skartik’s hired guns unless the cohort outflanks the kill-zone!',
    intendedPartyLevel: 16,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK5_MAPS.tanTaknaCamp.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.tanTaknaCamp.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.tanTaknaCamp.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.tanTaknaCamp.id, [
      { x: 12, y: 10, terrain: 'difficult', label: 'Elevated sniper parapet (+2 cover)' },
      { x: 8, y: 15, terrain: 'hazard', label: 'West Auto-Turret firing lane' },
      { x: 16, y: 15, terrain: 'hazard', label: 'East Auto-Turret firing lane' },
    ]),
    pcSpawns: [
      { x: 9, y: 27 },
      { x: 11, y: 28 },
      { x: 13, y: 28 },
      { x: 15, y: 27 },
    ],
    creatures: [
      {
        id: 'b5-sniper-tan-takna-1',
        compendiumId: 'strength-of-thousands-bestiary:RJKVH3fxPEiTCwt5',
        name: 'Tan-Takna, Four-Armed Ridge Sniper',
        spawnX: 12,
        spawnY: 8,
      },
    ],
    authoredCreatures: [
      book5Hazard('autoTurret', 'b5-auto-turret-west', 'Automated Defense Turret (West)', 7, 13),
      book5Hazard('autoTurret', 'b5-auto-turret-east', 'Automated Defense Turret (East)', 17, 13),
    ],
    lootDrops: [
      {
        id: 'loot-b5-tan-takna-rifle',
        name: 'Akitran Long-Range Sniper Rifle & Skartik’s Sand-Skimmer Keys',
        gpValue: 6400,
        description: 'Fulfills Boss Skartik’s bargain—unlocking Sand-Skimmers and airship coordinates.',
      },
    ],
  },

  seldaSkartikCantina: {
    id: 'sunbough-b5-skartik-cantina',
    title: 'Selda Feud (Route B): Raid on Boss Skartik’s Cantina',
    subtitle: 'Book 5, Session 18 · Skartik’s Cantina & Garage (30×20)',
    description:
      'Boss Skartik stands on her own bar and tells her customers to earn their drinks. Her customers move their chairs back to get a better view. Only the cook comes out to help her.',
    intendedPartyLevel: 16,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.skartikCantina.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.skartikCantina.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.skartikCantina.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.skartikCantina.id, [
      { x: 14, y: 10, terrain: 'difficult', label: 'Reinforced cantina bar & heavy tables' },
      { x: 24, y: 15, terrain: 'hazard', label: 'Electrified Sand-Skimmer lot fence (C6)' },
    ]),
    pcSpawns: [
      { x: 4, y: 8 },
      { x: 4, y: 10 },
      { x: 4, y: 12 },
      { x: 6, y: 10 },
    ],
    creatures: [
      {
        id: 'b5-boss-skartik-1',
        compendiumId: 'strength-of-thousands-bestiary:ip0htomE6BytVw5h',
        name: 'Boss Skartik Split-Tooth (Ratfolk Crime Lord)',
        spawnX: 18,
        spawnY: 8,
      },
      {
        id: 'b5-boss-skartik-2',
        compendiumId: 'strength-of-thousands-bestiary:3858pExfJPbMo4Vf',
        name: 'Kookie, Cantina Kitchen Bruiser',
        spawnX: 20,
        spawnY: 13,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-skartik-vault',
        name: 'Four Tuned Sand-Skimmers, 14 Days Fuel & Cantina Weapon Vault',
        gpValue: 8200,
        description: 'Everything needed to race across Akiton’s four desert legs and overtake The Mandibles of Ruin!',
      },
    ],
  },
  seldaSkartikGarage: {
    id: 'sunbough-b5-selda-skartik-garage',
    title: 'Skartik’s Garage: Eight Sand-Skimmers',
    subtitle: 'Book 5, Session 18 · Skartik’s Cantina & Garage (30×20)',
    description:
      'Eight sand-skimmers stand in a row that smells of oil and ozone. Two four-armed enforcers put down their tools. Five ratfolk mechanics pick up things that explode.',
    intendedPartyLevel: 16,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.skartikCantina.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.skartikCantina.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.skartikCantina.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.skartikCantina.id, [
      { x: 14, y: 10, terrain: 'difficult', label: 'Reinforced cantina bar & heavy tables' },
      { x: 24, y: 15, terrain: 'hazard', label: 'Electrified Sand-Skimmer lot fence (C6)' },
    ]),
    pcSpawns: [
      { x: 4, y: 8 },
      { x: 4, y: 10 },
      { x: 4, y: 12 },
      { x: 6, y: 10 },
    ],
    creatures: [
      {
        id: 'b5-selda-skartik-garage-1',
        compendiumId: 'strength-of-thousands-bestiary:hVBzcyoDCdTCM4E6',
        name: 'Four-Armed Enforcer (Workbench)',
        spawnX: 18,
        spawnY: 8,
      },
      {
        id: 'b5-selda-skartik-garage-2',
        compendiumId: 'strength-of-thousands-bestiary:hVBzcyoDCdTCM4E6',
        name: 'Four-Armed Enforcer (Vault)',
        spawnX: 20,
        spawnY: 13,
      },
      {
        id: 'b5-selda-skartik-garage-3',
        compendiumId: 'pathfinder-monster-core:C1gYuDSwTkTIkAcC',
        name: 'Garage Mechanic',
        spawnX: 15,
        spawnY: 7,
      },
      {
        id: 'b5-selda-skartik-garage-4',
        compendiumId: 'pathfinder-monster-core:C1gYuDSwTkTIkAcC',
        name: 'Garage Mechanic',
        spawnX: 15,
        spawnY: 13,
      },
      {
        id: 'b5-selda-skartik-garage-5',
        compendiumId: 'pathfinder-monster-core:C1gYuDSwTkTIkAcC',
        name: 'Garage Mechanic',
        spawnX: 16,
        spawnY: 9,
      },
      {
        id: 'b5-selda-skartik-garage-6',
        compendiumId: 'pathfinder-monster-core:C1gYuDSwTkTIkAcC',
        name: 'Garage Mechanic',
        spawnX: 18,
        spawnY: 7,
      },
      {
        id: 'b5-selda-skartik-garage-7',
        compendiumId: 'pathfinder-monster-core:C1gYuDSwTkTIkAcC',
        name: 'Garage Mechanic',
        spawnX: 17,
        spawnY: 11,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-selda-skartik-garage-shobhad-longrifle',
        name: 'Shobhad Longrifle',
        gpValue: 20,
        description: 'One of two on the weapon rack, runed to +2 greater striking.',
        equipmentSourceId: 'equipment:DHKCkxAGveLE3Jnf',
      },
      {
        id: 'loot-b5-selda-skartik-garage-vorpal',
        name: 'Vorpal',
        gpValue: 15000,
        description: 'On a greatsword nobody here was tall enough to carry.',
        equipmentSourceId: 'equipment:6xaxxKfvXED6LfIY',
      },
      {
        id: 'loot-b5-selda-skartik-garage-hemlock',
        name: 'Hemlock',
        gpValue: 2250,
        description: 'For troublesome customers. There are two doses in the pouch.',
        equipmentSourceId: 'equipment:MP7updiiSct04vno',
      },
      {
        id: 'loot-b5-selda-skartik-garage-hemlock-2',
        name: 'Hemlock',
        gpValue: 2250,
        description: 'The second dose.',
        equipmentSourceId: 'equipment:MP7updiiSct04vno',
      },
    ],
  },
  seldaSkartikLot: {
    id: 'sunbough-b5-selda-skartik-lot',
    title: 'Behind the Cantina: The Empty Lot',
    subtitle: 'Book 5, Session 18 · Skartik’s Cantina & Garage (30×20)',
    description:
      'Razor wire hums along the fence. Two of Skartik’s enforcers have heard the noise from the garage and are coming to see who is stealing what.',
    intendedPartyLevel: 16,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.skartikCantina.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.skartikCantina.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.skartikCantina.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.skartikCantina.id, [
      { x: 14, y: 10, terrain: 'difficult', label: 'Reinforced cantina bar & heavy tables' },
      { x: 24, y: 15, terrain: 'hazard', label: 'Electrified Sand-Skimmer lot fence (C6)' },
    ]),
    pcSpawns: [
      { x: 4, y: 8 },
      { x: 4, y: 10 },
      { x: 4, y: 12 },
      { x: 6, y: 10 },
    ],
    creatures: [
      {
        id: 'b5-selda-skartik-lot-1',
        compendiumId: 'strength-of-thousands-bestiary:hVBzcyoDCdTCM4E6',
        name: 'Four-Armed Enforcer (Gate)',
        spawnX: 18,
        spawnY: 8,
      },
      {
        id: 'b5-selda-skartik-lot-2',
        compendiumId: 'strength-of-thousands-bestiary:hVBzcyoDCdTCM4E6',
        name: 'Four-Armed Enforcer (Fence)',
        spawnX: 20,
        spawnY: 13,
      },
    ],
  },

  // ── SESSION 19 · ACT III: SAND-SKIMMER PURSUIT & AIRSHIP FINALE (LEVEL 17)

  raceRedWasteWorm: {
    id: 'sunbough-b5-race-worm',
    title: 'Pursuit Leg 1 · The Red Waste: Great Sand-Worm',
    subtitle: 'Book 5, Session 19 · Ochre Dune Track (30×20)',
    description:
      'If the Sand-Skimmers lose speed across the Red Waste, a Gargantuan Great Sand-Worm breaches the dunes in a ring of razor-toothed gullets to swallow the vehicles whole!',
    intendedPartyLevel: 17,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.scarletChasmBadlands.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.scarletChasmBadlands.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.scarletChasmBadlands.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.scarletChasmBadlands.id, [
      { x: 15, y: 10, terrain: 'difficult', label: 'Soft red-sand drift' },
      { x: 10, y: 8, terrain: 'difficult', label: 'Parked Sand-Skimmer cover' },
    ]),
    pcSpawns: [
      { x: 4, y: 8 },
      { x: 5, y: 10 },
      { x: 5, y: 12 },
      { x: 7, y: 10 },
    ],
    creatures: [
      {
        id: 'b5-great-sand-worm-1',
        compendiumId: 'strength-of-thousands-bestiary:1NcuNcLoCg0AaAYO',
        name: 'Great Red-Waste Sand-Worm',
        spawnX: 22,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-worm-gems',
        name: 'Worm-Gullet Star Rubies & Spare Fuel Cells',
        gpValue: 4600,
        description: 'Tumbled gemstones and a wrecked prospector’s fuel canister ejected by the colossal worm.',
      },
    ],
  },

  raceScarletSkulltaker: {
    id: 'sunbough-b5-race-skulltaker',
    title: 'Pursuit Leg 2 · Scarlet Chasm: Akitran Skulltaker',
    subtitle: 'Book 5, Session 19 · Scarlet Chasm Rift (24×32)',
    description:
      'Descending from the crimson canyon rim with a shriek that rattles Sand-Skimmer windshields, an elite Akitran Skulltaker hunts fresh trophies along the abyssal rift!',
    intendedPartyLevel: 17,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.scarletChasmRift.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.scarletChasmRift.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.scarletChasmRift.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.scarletChasmRift.id, [
      { x: 12, y: 10, terrain: 'hazard', label: 'Scarlet Chasm abyssal drop-off' },
      { x: 12, y: 20, terrain: 'hazard', label: 'Scarlet Chasm abyssal drop-off' },
    ]),
    pcSpawns: [
      { x: 3, y: 20 },
      { x: 4, y: 20 },
      { x: 6, y: 21 },
      { x: 6, y: 22 },
    ],
    creatures: [
      {
        id: 'b5-akitran-skulltaker',
        name: 'Akitran Skulltaker Canyon Hunter',
        compendiumId: 'pathfinder-monster-core:zkl6planCbeCuAdS',
        template: 'elite',
        spawnX: 8,
        spawnY: 13,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-skulltaker-trophy',
        name: 'Bone-Wrought Canyon Talismans',
        gpValue: 5200,
        description: 'Enchanted trinkets pried from the towering undead hunter’s trophy harness.',
      },
    ],
  },
  raceBadlandsRiveners: {
    id: 'sunbough-b5-race-badlands-riveners',
    title: 'Pursuit Leg 3 · Ikesha Badlands: Ancient Riveners',
    subtitle: 'Book 5, Session 19 · Scarlet Chasm Rift (24×32)',
    description:
      'The track runs between walls of cracked red stone. Somebody dug trenches here long ago and never came back to use them. Six ancient riveners have been using them ever since.',
    intendedPartyLevel: 17,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.scarletChasmRift.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.scarletChasmRift.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.scarletChasmRift.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.scarletChasmRift.id, [
      { x: 12, y: 10, terrain: 'hazard', label: 'Scarlet Chasm abyssal drop-off' },
      { x: 12, y: 20, terrain: 'hazard', label: 'Scarlet Chasm abyssal drop-off' },
    ]),
    pcSpawns: [
      { x: 3, y: 20 },
      { x: 4, y: 20 },
      { x: 6, y: 21 },
      { x: 6, y: 22 },
    ],
    creatures: [
      {
        id: 'b5-race-badlands-riveners-1',
        compendiumId: 'strength-of-thousands-bestiary:OPLok0VMnWsmhF7K',
        name: 'Ancient Rivener',
        spawnX: 4,
        spawnY: 11,
      },
      {
        id: 'b5-race-badlands-riveners-2',
        compendiumId: 'strength-of-thousands-bestiary:OPLok0VMnWsmhF7K',
        name: 'Ancient Rivener',
        spawnX: 7,
        spawnY: 11,
      },
      {
        id: 'b5-race-badlands-riveners-3',
        compendiumId: 'strength-of-thousands-bestiary:OPLok0VMnWsmhF7K',
        name: 'Ancient Rivener',
        spawnX: 2,
        spawnY: 13,
      },
      {
        id: 'b5-race-badlands-riveners-4',
        compendiumId: 'strength-of-thousands-bestiary:OPLok0VMnWsmhF7K',
        name: 'Ancient Rivener',
        spawnX: 5,
        spawnY: 14,
      },
      {
        id: 'b5-race-badlands-riveners-5',
        compendiumId: 'strength-of-thousands-bestiary:OPLok0VMnWsmhF7K',
        name: 'Ancient Rivener',
        spawnX: 7,
        spawnY: 8,
      },
      {
        id: 'b5-race-badlands-riveners-6',
        compendiumId: 'strength-of-thousands-bestiary:OPLok0VMnWsmhF7K',
        name: 'Ancient Rivener',
        spawnX: 3,
        spawnY: 8,
      },
    ],
  },

  raceHivelandsMageslayers: {
    id: 'sunbough-b5-hivelands-mageslayers',
    title: 'Pursuit Leg 4 · Chitin Hivelands: Insectoid Mageslayers',
    subtitle: 'Book 5, Session 19 · Chitin Hivelands / Main Deck (24×32)',
    description:
      'Swooping down from the jagged chitin hull of The Mandibles of Ruin, three winged insectoid Mageslayers lock onto arcane signatures with spell-rending mandibles!',
    intendedPartyLevel: 17,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.chitinHivelands.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.chitinHivelands.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.chitinHivelands.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.chitinHivelands.id, [
      { x: 12, y: 16, terrain: 'difficult', label: 'Jagged red-clay hive spires' },
      { x: 8, y: 18, terrain: 'difficult', label: 'Chitin boarding ramp' },
    ]),
    pcSpawns: [
      { x: 10, y: 26 },
      { x: 11, y: 27 },
      { x: 13, y: 26 },
      { x: 15, y: 24 },
    ],
    creatures: [
      {
        id: 'b5-mageslayer-1',
        compendiumId: 'strength-of-thousands-bestiary:3oxQdcu3bKHKQCDA',
        name: 'Insectoid Mageslayer (Center)',
        spawnX: 12,
        spawnY: 12,
      },
      {
        id: 'b5-mageslayer-2',
        compendiumId: 'strength-of-thousands-bestiary:3oxQdcu3bKHKQCDA',
        name: 'Insectoid Mageslayer (West)',
        spawnX: 7,
        spawnY: 13,
      },
      {
        id: 'b5-mageslayer-3',
        compendiumId: 'strength-of-thousands-bestiary:3oxQdcu3bKHKQCDA',
        name: 'Insectoid Mageslayer (East)',
        spawnX: 17,
        spawnY: 13,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-deck-keycards',
        name: 'Crimson Devotee Deck Key-Sigils',
        gpValue: 4800,
        description: 'Unlocks bulkhead hatches descending from the Top Deck into D4 Laboratory and D6 Brig.',
      },
    ],
  },
  airshipForecastle: {
    id: 'sunbough-b5-airship-forecastle',
    title: 'The Mandibles of Ruin: Forecastle (D3)',
    subtitle: 'Book 5, Session 19 · Top Deck (24×36)',
    description:
      'Two mageslayers guard the escape craft at the bow. They will not leave their post for any trick, and they have already seen you.',
    intendedPartyLevel: 17,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK5_MAPS.mandiblesTopDeck.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.mandiblesTopDeck.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.mandiblesTopDeck.url,
    ambientLight: 'bright',
    terrainTiles: redrawnMap('sunbough-map-b5-mandibles-top-deck').terrainTiles,
    pcSpawns: [
      { x: 10, y: 18 },
      { x: 13, y: 18 },
      { x: 10, y: 19 },
      { x: 13, y: 19 },
    ],
    creatures: [
      {
        id: 'b5-airship-forecastle-1',
        compendiumId: 'strength-of-thousands-bestiary:3oxQdcu3bKHKQCDA',
        name: 'Insectoid Mageslayer (Lookout)',
        spawnX: 11,
        spawnY: 12,
      },
      {
        id: 'b5-airship-forecastle-2',
        compendiumId: 'strength-of-thousands-bestiary:3oxQdcu3bKHKQCDA',
        name: 'Insectoid Mageslayer (Escape Craft)',
        spawnX: 13,
        spawnY: 13,
      },
    ],
  },
  airshipMainDeck: {
    id: 'sunbough-b5-airship-main-deck',
    title: 'The Mandibles of Ruin: Main Deck (D2)',
    subtitle: 'Book 5, Session 19 · Top Deck (24×36)',
    description:
      'Dull-eyed deckhands haul on glowing green tubes and do not look up. The three mageslayers watching them do.',
    intendedPartyLevel: 17,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.mandiblesTopDeck.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.mandiblesTopDeck.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.mandiblesTopDeck.url,
    ambientLight: 'bright',
    terrainTiles: redrawnMap('sunbough-map-b5-mandibles-top-deck').terrainTiles,
    pcSpawns: [
      { x: 11, y: 23 },
      { x: 12, y: 23 },
      { x: 11, y: 24 },
      { x: 12, y: 24 },
    ],
    creatures: [
      {
        id: 'b5-airship-main-deck-1',
        compendiumId: 'strength-of-thousands-bestiary:3oxQdcu3bKHKQCDA',
        name: 'Insectoid Mageslayer (Mast)',
        spawnX: 12,
        spawnY: 15,
      },
      {
        id: 'b5-airship-main-deck-2',
        compendiumId: 'strength-of-thousands-bestiary:3oxQdcu3bKHKQCDA',
        name: 'Insectoid Mageslayer (Port)',
        spawnX: 5,
        spawnY: 17,
      },
      {
        id: 'b5-airship-main-deck-3',
        compendiumId: 'strength-of-thousands-bestiary:3oxQdcu3bKHKQCDA',
        name: 'Insectoid Mageslayer (Starboard)',
        spawnX: 18,
        spawnY: 17,
      },
    ],
  },

  airshipLabHyakume: {
    id: 'sunbough-b5-airship-lab',
    title: 'Soulshredder Laboratory (D4): Hyakume & Crimson Acolytes',
    subtitle: 'Book 5, Session 19 · Mandibles Lower Deck (24×36)',
    description:
      'Amid humming alchemical vats and sabotaged superweapon schematics, two many-eyed Hyakume overseers and Crimson Devotee researchers move to protect their horrific soul-cannon blueprints!',
    intendedPartyLevel: 17,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.id, [
      { x: 12, y: 18, terrain: 'difficult', label: 'Central Iron Mast & Alchemical Dispenser Rack (5 charges)' },
      { x: 12, y: 13, terrain: 'difficult', label: 'Soulshredder Cannon Blueprint Table (DC 30 Sabotage Clue)' },
    ]),
    pcSpawns: [
      { x: 10, y: 22 },
      { x: 11, y: 22 },
      { x: 13, y: 23 },
      { x: 14, y: 22 },
    ],
    creatures: [
      {
        id: 'b5-lab-hyakume-1',
        compendiumId: 'pathfinder-monster-core-2:y8bxt4vLmHHy1Xys',
        name: 'Hyakume Overseer (Port)',
        spawnX: 10,
        spawnY: 15,
      },
      {
        id: 'b5-lab-hyakume-2',
        compendiumId: 'pathfinder-monster-core-2:y8bxt4vLmHHy1Xys',
        name: 'Hyakume Overseer (Starboard)',
        spawnX: 14,
        spawnY: 14,
      },
      {
        id: 'b5-lab-hyakume-3',
        compendiumId: 'strength-of-thousands-bestiary:gegq5VUU7oBwwoWA',
        name: 'Crimson Devotee',
        spawnX: 8,
        spawnY: 15,
      },
      {
        id: 'b5-lab-hyakume-4',
        compendiumId: 'strength-of-thousands-bestiary:gegq5VUU7oBwwoWA',
        name: 'Crimson Devotee',
        spawnX: 10,
        spawnY: 13,
      },
      {
        id: 'b5-lab-hyakume-5',
        compendiumId: 'strength-of-thousands-bestiary:gegq5VUU7oBwwoWA',
        name: 'Crimson Devotee',
        spawnX: 8,
        spawnY: 13,
      },
      {
        id: 'b5-lab-hyakume-6',
        compendiumId: 'strength-of-thousands-bestiary:gegq5VUU7oBwwoWA',
        name: 'Crimson Devotee',
        spawnX: 8,
        spawnY: 17,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-airship-lab-hyakume-marvelous-medicines-greater',
        name: 'Marvelous Medicines (Greater)',
        gpValue: 19000,
        description: 'A first aid kit strapped to the infirmary wall.',
        equipmentSourceId: 'equipment:wYpWQCD2IYqDtqpc',
      },
      {
        id: 'loot-b5-lab-schematics',
        name: 'Sabotaged Soulshredder Schematics & 5-Charge Alchemical Dispenser',
        gpValue: 6200,
        description: 'Reveals years of subtle arcane sabotage—proving someone inside the warship has been stalling the cannon from day one!',
      },
    ],
  },

  airshipHatcheryQueen: {
    id: 'sunbough-b5-hatchery-queen',
    title: 'Hatchery (D7): The Enslaved Chitin Queen',
    subtitle: 'Book 5, Session 19 · Mandibles Lower Deck Hatchery (24×36)',
    description:
      'Trapped beneath a 10th-rank domination collar in the humid brood-chamber, the towering Chitin Queen is forced to spawn wave after wave of Mageslayers—dispelling her mental chains turns the entire warship’s hive against its master!',
    intendedPartyLevel: 17,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.url,
    ambientLight: 'dim',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.id, [
      { x: 4, y: 18, terrain: 'difficult', label: 'Glowing emerald resin brood-pods' },
      { x: 6, y: 13, terrain: 'hazard', label: 'Domination Resonator Pylon (Dispel DC 40 frees Queen!)' },
    ]),
    pcSpawns: [
      { x: 8, y: 17 },
      { x: 8, y: 19 },
      { x: 9, y: 18 },
      { x: 10, y: 20 },
    ],
    objectives: [
      calmFoes({
        id: 'dispel-collar',
        title: 'Break the Domination Collar',
        level: 17,
        skills: ['arcana', 'occultism'],
        description: 'Unravel the magic of the collar and the whole hive turns on its master.',
        completionText: 'The collar shatters! The Chitin Queen screams, and her brood turns on the overseer.',
      }),
    ],
    creatures: [
      {
        id: 'b5-chitin-queen-1',
        compendiumId: 'strength-of-thousands-bestiary:i3xyq1muByR02dqa',
        name: 'Enslaved Chitin Queen (Dominated Matriarch)',
        spawnX: 5,
        spawnY: 22,
      },
      {
        id: 'b5-chitin-queen-2',
        compendiumId: 'strength-of-thousands-bestiary:3oxQdcu3bKHKQCDA',
        name: 'Hatchery Mageslayer Guard (North)',
        spawnX: 5,
        spawnY: 16,
      },
      {
        id: 'b5-chitin-queen-3',
        compendiumId: 'strength-of-thousands-bestiary:3oxQdcu3bKHKQCDA',
        name: 'Hatchery Mageslayer Guard (South)',
        spawnX: 5,
        spawnY: 19,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-airship-hatchery-queen-emberheart',
        name: 'Emberheart',
        gpValue: 24000,
        description: 'A small green amulet the queen shapes with her own hands, for whoever sets her free.',
        equipmentSourceId: 'equipment:cVxHaDAouFhm0bXP',
      },
    ],
  },

  airshipBridgeSovereign: {
    id: 'sunbough-b5-bridge-sovereign',
    title: 'Bridge Finale (D8): The Sovereign of Biting Swarms',
    subtitle: 'Book 5 Finale · Mandibles of Ruin Bridge (24×36)',
    description:
      'Beneath the blazing crimson sky of Akiton, the robed Sovereign of Biting Swarms commands twin Soulshredder Cannons and Crimson Devotees on the armored bridge—while Old-Mage Jatembe dismantles bridge wards and stands ready to deflect a fatal blow! Break a cannon and the spirit drawn from it is slowed; destroy the cannon and the spirit is gone. The ship falls with its Sovereign. Remember: deal area damage at 0 HP to shatter the Sovereign’s Discorporate swarm!',
    intendedPartyLevel: 17,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.url,
    ambientLight: 'bright',
    terrainTiles: onPaintedGround(SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.id, [
      { x: 8, y: 8, terrain: 'hazard', label: 'Port Soulshredder Cannon (Breakable, frees bound spirit)' },
      { x: 16, y: 8, terrain: 'hazard', label: 'Starboard Soulshredder Cannon (Breakable, frees bound spirit)' },
      { x: 12, y: 7, terrain: 'difficult', label: 'Sovereign’s Command Dais' },
    ]),
    pcSpawns: [
      { x: 10, y: 12 },
      { x: 10, y: 13 },
      { x: 13, y: 13 },
      { x: 13, y: 12 },
    ],
    creatures: [
      {
        id: 'b5-sovereign-swarms-1',
        compendiumId: 'strength-of-thousands-bestiary:waXVDOOvff9GtAbq',
        name: 'The Sovereign of Biting Swarms (Hive Sorcerer)',
        spawnX: 12,
        spawnY: 9,
      },
      {
        id: 'b5-sovereign-swarms-2',
        compendiumId: 'strength-of-thousands-bestiary:gegq5VUU7oBwwoWA',
        name: 'Crimson Devotee Attendant',
        spawnX: 10,
        spawnY: 7,
      },
      {
        id: 'b5-sovereign-swarms-3',
        compendiumId: 'strength-of-thousands-bestiary:gegq5VUU7oBwwoWA',
        name: 'Crimson Devotee Attendant',
        spawnX: 11,
        spawnY: 6,
      },
      {
        id: 'b5-sovereign-swarms-4',
        compendiumId: 'strength-of-thousands-bestiary:gegq5VUU7oBwwoWA',
        name: 'Crimson Devotee Attendant',
        spawnX: 14,
        spawnY: 7,
      },
      {
        id: 'b5-sovereign-swarms-5',
        compendiumId: 'pathfinder-bestiary-3:d5UfBtz09fOXKSmr',
        name: 'Soulshredded Cannon Spirit (Port)',
        spawnX: 10,
        spawnY: 6,
      },
      {
        id: 'b5-sovereign-swarms-6',
        compendiumId: 'pathfinder-bestiary-3:d5UfBtz09fOXKSmr',
        name: 'Soulshredded Cannon Spirit (Starboard)',
        spawnX: 14,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-sovereign-regalia',
        name: 'Sovereign’s Crimson Staff, Planar Return Key & Old-Mage Jatembe’s Gratitude',
        gpValue: 18000,
        description: 'Crashes The Mandibles of Ruin into the Chitin Hivelands and carries Old-Mage Jatembe safely home to confront the Caustic Egg in Book 6!',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const SUNBOUGH_BOOK5_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  SUNBOUGH_BOOK5_ENCOUNTER_MAP,
);
