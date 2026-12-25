import { acceptSurrender, calmFoes } from './fightObjectives';
import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { SUNBOUGH_BOOK5_MAPS } from './maps';

/**
 * Audited Book 5 (Levels 15–18) tactical encounters for Canopy of a Thousand Voices:
 * "Doorway to the Red Horizon" (Sessions 16–19).
 *
 * Every creature uses a verified non-Troop Monster Core / Monster Core 2 / NPC Core
 * compendium ID at exact PF2e 4-PC XP severity budgets. Zero Paizo Product Identity.
 */
export const SUNBOUGH_BOOK5_ENCOUNTER_MAP = {
  // ── SESSION 16 · ACT I: FACULTY SEMESTER & CRIMSON PLAZA (LEVEL 15) ─────

  raidoKaanParley: {
    id: 'sunbough-b5-raido-kaan',
    title: 'Diplomatic Dilemma: Sovereign Dragon Raido-Kaan',
    subtitle: 'Book 5, Session 16 · Sunbough Ceremonial Courtyard (24×32)',
    description:
      'Ancient sovereign dragon Raido-Kaan descends into the Collegium courtyard demanding the central fragment of the Soulkeeping Scepter. If Lore-Keeper Asunna’s diplomacy collapses, the golden-scaled visitor tests the cohort in open battle!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK5_MAPS.courtyardParley.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.courtyardParley.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.courtyardParley.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 12, y: 8, terrain: 'difficult', label: 'Stepped northern ceremonial dais' },
      { x: 7, y: 15, terrain: 'difficult', label: 'Curved stone plaza bench' },
      { x: 17, y: 15, terrain: 'difficult', label: 'Curved stone plaza bench' },
    ],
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
        id: 'b5-raido-kaan',
        name: 'Raido-Kaan, Sovereign Dragon Envoy',
        compendiumId: 'pathfinder-monster-core:2QFhhm6cGqqaVlyK',
        spawnX: 12,
        spawnY: 12,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-primal-gorget',
        name: 'Gorget of the Primal Roar (Ten-Warriors Relic)',
        gpValue: 4200,
        description: 'Ancient primal-roar neckguard prized by the Iobani Wardens (+2 circumstance to Iobani Diplomacy).',
      },
    ],
  },

  riverbankBehemoth: {
    id: 'sunbough-b5-riverbank-behemoth',
    title: 'Impromptu Field Trip: Territorial River-Behemoth',
    subtitle: 'Book 5, Session 16 · Riverbank Carcass Flats (24×32)',
    description:
      'While studying rare beetle colonies swarming a fallen river-behemoth alongside Instructor Koride, a massive living matriarch bursts through the rapids to defend her kin’s resting ground!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK5_MAPS.riverbankCarcass.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.riverbankCarcass.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.riverbankCarcass.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 12, y: 16, terrain: 'difficult', label: 'Rushing turquoise river shallows' },
      { x: 17, y: 16, terrain: 'difficult', label: 'Fallen river-behemoth carcass' },
      { x: 7, y: 11, terrain: 'difficult', label: 'Riverbank boulders' },
    ],
    pcSpawns: [
      { x: 16, y: 23 },
      { x: 18, y: 23 },
      { x: 16, y: 25 },
      { x: 18, y: 25 },
    ],
    creatures: [
      {
        id: 'b5-river-behemoth',
        name: 'Territorial River-Behemoth',
        compendiumId: 'pathfinder-monster-core:IGzoFGlVbkit8hnH',
        template: 'elite',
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
    title: 'Kafira Noodle Bombs: Gimmerling Saboteurs',
    subtitle: 'Book 5, Session 16 · Kafira Canal-Market Plaza (18×24)',
    description:
      'At the final rigged alchemical noodle cart in Kafira’s bustling market square, four laughing fey saboteurs leap from canvas awnings to keep the fuse burning!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Low',
    gridWidth: SUNBOUGH_BOOK5_MAPS.kafiraNoodleStreets.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.kafiraNoodleStreets.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.kafiraNoodleStreets.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 11, y: 15, terrain: 'hazard', label: 'Rigged Alchemical Noodle Cart (40-ft blast if undiffused)' },
      { x: 6, y: 12, terrain: 'difficult', label: 'West awning noodle cart' },
      { x: 11, y: 7, terrain: 'difficult', label: 'North spice-noodle cart' },
    ],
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
        spawnY: 10,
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
        description: 'Gifted by Coach Mafika and Kafira’s grateful noodle vendors when all three carts are saved without casualties.',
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
    terrainTiles: [
      { x: 12, y: 14, terrain: 'difficult', label: 'Pollen-heavy crimson blossom cluster' },
      { x: 9, y: 18, terrain: 'difficult', label: 'Tangled ironwood roots' },
      { x: 15, y: 18, terrain: 'difficult', label: 'Tangled ironwood roots' },
    ],
    pcSpawns: [
      { x: 9, y: 26 },
      { x: 11, y: 27 },
      { x: 13, y: 27 },
      { x: 15, y: 26 },
    ],
    creatures: [
      {
        id: 'b5-viper-vine-1',
        name: 'Canopy Viper Vine (West)',
        compendiumId: 'pathfinder-monster-core-2:mUZShqYE6yFl90P3',
        spawnX: 7,
        spawnY: 11,
      },
      {
        id: 'b5-viper-vine-2',
        name: 'Canopy Viper Vine (Center)',
        compendiumId: 'pathfinder-monster-core-2:mUZShqYE6yFl90P3',
        spawnX: 12,
        spawnY: 9,
      },
      {
        id: 'b5-viper-vine-3',
        name: 'Canopy Viper Vine (East)',
        compendiumId: 'pathfinder-monster-core-2:mUZShqYE6yFl90P3',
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
    terrainTiles: [
      { x: 15, y: 18, terrain: 'difficult', label: 'Magnetic Crimson Monolith Ring (A1)' },
      { x: 12, y: 20, terrain: 'difficult', label: 'Weathered plaza steps' },
      { x: 18, y: 20, terrain: 'difficult', label: 'Weathered plaza steps' },
    ],
    pcSpawns: [
      { x: 12, y: 32 },
      { x: 14, y: 33 },
      { x: 16, y: 33 },
      { x: 18, y: 32 },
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
        id: 'b5-warder-chief-mponda',
        name: 'Warder-Chief Mponda (Iobani Spellblade)',
        compendiumId: 'pathfinder-npc-core:FHVUrSWouQtE208v',
        spawnX: 15,
        spawnY: 16,
      },
      {
        id: 'b5-iobani-warden-1',
        name: 'Iobani Warden Magus (NW)',
        compendiumId: 'pathfinder-npc-core:1K6Zl3EGIRZvC3TO',
        spawnX: 11,
        spawnY: 19,
      },
      {
        id: 'b5-iobani-warden-2',
        name: 'Iobani Warden Magus (NE)',
        compendiumId: 'pathfinder-npc-core:1K6Zl3EGIRZvC3TO',
        spawnX: 19,
        spawnY: 19,
      },
      {
        id: 'b5-iobani-warden-3',
        name: 'Iobani Warden Magus (SW)',
        compendiumId: 'pathfinder-npc-core:1K6Zl3EGIRZvC3TO',
        spawnX: 12,
        spawnY: 23,
      },
      {
        id: 'b5-iobani-warden-4',
        name: 'Iobani Warden Magus (SE)',
        compendiumId: 'pathfinder-npc-core:1K6Zl3EGIRZvC3TO',
        spawnX: 18,
        spawnY: 23,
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
    terrainTiles: [
      { x: 15, y: 24, terrain: 'difficult', label: 'Shattered cathedral vestibule flagstones' },
      { x: 11, y: 20, terrain: 'difficult', label: 'Hidden alcove curtain (Ring of Wizardry IV)' },
    ],
    pcSpawns: [
      { x: 13, y: 31 },
      { x: 15, y: 32 },
      { x: 17, y: 31 },
      { x: 15, y: 30 },
    ],
    creatures: [
      {
        id: 'b5-demilich-murad',
        name: 'Murad, Twin Demilich Inquisitor',
        compendiumId: 'pathfinder-monster-core-2:pMNBNo8VMAJdlhN3',
        spawnX: 12,
        spawnY: 20,
      },
      {
        id: 'b5-demilich-spira',
        name: 'Spira, Twin Demilich Inquisitor',
        compendiumId: 'pathfinder-monster-core-2:pMNBNo8VMAJdlhN3',
        spawnX: 18,
        spawnY: 20,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-ring-wizardry-iv',
        name: 'Ring of Wizardry (Type IV) & Safe-Step Stair Cipher',
        gpValue: 4500,
        description: 'Hidden behind the twin alcoves; the cipher bypasses the Flensing Chute trap in A4 cleanly.',
      },
    ],
  },

  cathedralEntropyChoir: {
    id: 'sunbough-b5-entropy-choir',
    title: 'Cathedral Choir (A3): Cantor Tollven & The Entropy Choir',
    subtitle: 'Book 5, Session 17 · Cathedral of the Hollow (30×40)',
    description:
      'Bound in ghostly chains behind rotting pews, scholar-spirit Cantor Tollven begs for release even as the cursed Entropy Choir erupts in dissonant void-hymns!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 15, y: 18, terrain: 'hazard', label: 'Entropy Choir Resonance Zone (Disable Religion DC 40 / Perf DC 35)' },
      { x: 12, y: 22, terrain: 'difficult', label: 'Splintered obsidian pews' },
      { x: 18, y: 22, terrain: 'difficult', label: 'Splintered obsidian pews' },
    ],
    pcSpawns: [
      { x: 13, y: 29 },
      { x: 15, y: 30 },
      { x: 17, y: 29 },
      { x: 15, y: 28 },
    ],
    creatures: [
      {
        id: 'b5-cantor-tollven',
        name: 'Cantor Tollven (Bound Ghost Scholar)',
        compendiumId: 'pathfinder-npc-core:L9GYpgZrtvRcjsrS',
        spawnX: 15,
        spawnY: 16,
      },
      {
        id: 'b5-choir-shade-1',
        name: 'Entropy Choir Shade (West)',
        compendiumId: 'pathfinder-monster-core-2:XvauwoJvFf4VdWiA',
        spawnX: 11,
        spawnY: 19,
      },
      {
        id: 'b5-choir-shade-2',
        name: 'Entropy Choir Shade (East)',
        compendiumId: 'pathfinder-monster-core-2:XvauwoJvFf4VdWiA',
        spawnX: 19,
        spawnY: 19,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-wyrm-drinker',
        name: 'Wyrm-Drinker Glaive & Greater Clandestine Cloak',
        gpValue: 6500,
        description: 'Freely gifted by Cantor Tollven once Arch-Lich Dwandor’s tether is broken.',
      },
    ],
  },

  cathedralCryptSpawn: {
    id: 'sunbough-b5-crypt-spawn',
    title: 'Cathedral Crypt (A4): Spawn of Taonor & Flensing Chute',
    subtitle: 'Book 5, Session 17 · Cathedral of the Hollow (30×40)',
    description:
      'Clattering out of cracked bone-alcoves around the trapped spiral stairwell, undead spawn lunge to herd intruders onto the spinning blades of the Flensing Chute!',
    intendedPartyLevel: 15,
    expectedSeverity: 'Trivial',
    gridWidth: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.url,
    ambientLight: 'dark',
    terrainTiles: [
      { x: 15, y: 14, terrain: 'hazard', label: 'Flensing Chute Spiral Stair (Bypass with A2 Cipher or Thievery DC 35)' },
      { x: 12, y: 17, terrain: 'difficult', label: 'Cracked sarcophagi' },
    ],
    pcSpawns: [
      { x: 13, y: 26 },
      { x: 15, y: 27 },
      { x: 17, y: 26 },
      { x: 15, y: 25 },
    ],
    creatures: [
      {
        id: 'b5-crypt-spawn-1',
        name: 'Spawn of Taonor (Vanguard)',
        compendiumId: 'pathfinder-monster-core-2:XvauwoJvFf4VdWiA',
        spawnX: 12,
        spawnY: 16,
      },
      {
        id: 'b5-crypt-spawn-2',
        name: 'Spawn of Taonor (Flanker)',
        compendiumId: 'pathfinder-monster-core-2:XvauwoJvFf4VdWiA',
        spawnX: 18,
        spawnY: 16,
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
    terrainTiles: [
      { x: 15, y: 16, terrain: 'difficult', label: 'Circular obsidian dissection dais' },
      { x: 10, y: 16, terrain: 'difficult', label: 'Iron restraint shackles' },
    ],
    pcSpawns: [
      { x: 13, y: 26 },
      { x: 15, y: 27 },
      { x: 17, y: 26 },
      { x: 15, y: 25 },
    ],
    creatures: [
      {
        id: 'b5-quelaunt-sculptor',
        name: 'Void-Sculptor Quelaunt',
        compendiumId: 'pathfinder-monster-core:G5OY8UMEOrbycZZc',
        spawnX: 15,
        spawnY: 14,
      },
      {
        id: 'b5-muzzled-thrall-1',
        name: 'Muzzled Ancient Thrall (West)',
        compendiumId: 'pathfinder-monster-core-2:XvauwoJvFf4VdWiA',
        spawnX: 11,
        spawnY: 17,
      },
      {
        id: 'b5-muzzled-thrall-2',
        name: 'Muzzled Ancient Thrall (East)',
        compendiumId: 'pathfinder-monster-core-2:XvauwoJvFf4VdWiA',
        spawnX: 19,
        spawnY: 17,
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
    expectedSeverity: 'Moderate',
    gridWidth: SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 6, y: 3, terrain: 'hazard', label: 'Deathly Dream Door Ward (Hazard 15 to A8)' },
      { x: 3, y: 5, terrain: 'difficult', label: 'Shattered sanctum tables & bone balustrade' },
    ],
    pcSpawns: [
      { x: 4, y: 11 },
      { x: 5, y: 10 },
      { x: 7, y: 10 },
      { x: 8, y: 11 },
    ],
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
        id: 'b5-marshal-taonor',
        name: 'Marshal Taonor (Wielder of Spell-Cleaver)',
        compendiumId: 'pathfinder-monster-core-2:qStWCL0wtOuQlqVy',
        spawnX: 6,
        spawnY: 5,
      },
      {
        id: 'b5-cinder-eater',
        name: 'Cinder-Eater, Undead Dragon Steed',
        compendiumId: 'pathfinder-monster-core-2:OK7Gl2rBDDBvICvh',
        spawnX: 8,
        spawnY: 6,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-spell-cleaver',
        name: 'Spell-Cleaver (Item 17 Greater Striking Rune-Blade)',
        gpValue: 7500,
        description: 'Ancient spell-severing blade claimed from Marshal Taonor—alongside the vital clue to Dwandor’s hidden soul-cage page.',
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
    terrainTiles: [
      { x: 18, y: 3, terrain: 'hazard', label: 'Darkside Mirror (Spawns twisted reflections)' },
      { x: 16, y: 6, terrain: 'difficult', label: 'Floating black-iron lectern' },
      { x: 20, y: 6, terrain: 'difficult', label: 'Floating black-iron lectern' },
    ],
    pcSpawns: [
      { x: 14, y: 9 },
      { x: 15, y: 10 },
      { x: 16, y: 11 },
      { x: 15, y: 8 },
    ],
    creatures: [
      {
        id: 'b5-archlich-dwandor',
        name: 'Arch-Lich Dwandor of the Hollow Maw',
        compendiumId: 'pathfinder-npc-core:SlabO2qbzHYS3kA6',
        spawnX: 18,
        spawnY: 5,
      },
      {
        id: 'b5-darkside-mirror-echo',
        name: 'Darkside Mirror Shadow-Double',
        compendiumId: 'pathfinder-monster-core:WoICHri7raCYv1wU',
        template: 'weak',
        spawnX: 19,
        spawnY: 7,
      },
    ],
    lootDrops: [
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
    terrainTiles: [
      { x: 15, y: 10, terrain: 'difficult', label: 'Low-gravity memory-crystal plinth' },
      { x: 10, y: 8, terrain: 'difficult', label: 'Mind-Sage contemplation alcove' },
    ],
    pcSpawns: [
      { x: 5, y: 9 },
      { x: 5, y: 11 },
      { x: 7, y: 8 },
      { x: 7, y: 12 },
    ],
    creatures: [
      {
        id: 'b5-bythos-1',
        name: 'Bythos Temporal Enforcer (North)',
        compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
        spawnX: 20,
        spawnY: 8,
      },
      {
        id: 'b5-bythos-2',
        name: 'Bythos Temporal Enforcer (South)',
        compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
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
    terrainTiles: [
      { x: 16, y: 10, terrain: 'difficult', label: 'Shattered crystal filtration basin' },
    ],
    pcSpawns: [
      { x: 5, y: 9 },
      { x: 5, y: 11 },
      { x: 7, y: 9 },
      { x: 7, y: 11 },
    ],
    creatures: [
      {
        id: 'b5-hatred-stalker',
        name: 'Hatred Time-Stalker',
        compendiumId: 'pathfinder-monster-core-2:TbkLKyfQI6hBwaVo',
        spawnX: 21,
        spawnY: 10,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-staff-impossible-visions',
        name: 'Major Staff of Impossible Visions & Wand of Magnificent Mansion',
        gpValue: 10000,
        description: 'Recovered from the western wing and adjacent B4 storage vault once the ward clears.',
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
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK5_MAPS.hallOfClarity.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.hallOfClarity.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.hallOfClarity.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 15, y: 10, terrain: 'difficult', label: 'Floating Telepathic Memory-Mote Archive (+2 Rituals)' },
    ],
    pcSpawns: [
      { x: 5, y: 8 },
      { x: 5, y: 10 },
      { x: 5, y: 12 },
      { x: 7, y: 10 },
    ],
    creatures: [
      {
        id: 'b5-marut-1',
        name: 'Marut Warden (North)',
        compendiumId: 'pathfinder-monster-core-2:vvzW7VPmUNSTLNzv',
        spawnX: 20,
        spawnY: 7,
      },
      {
        id: 'b5-marut-2',
        name: 'Marut Warden (Center)',
        compendiumId: 'pathfinder-monster-core-2:vvzW7VPmUNSTLNzv',
        spawnX: 22,
        spawnY: 10,
      },
      {
        id: 'b5-marut-3',
        name: 'Marut Warden (South)',
        compendiumId: 'pathfinder-monster-core-2:vvzW7VPmUNSTLNzv',
        spawnX: 20,
        spawnY: 13,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-choker-elocution',
        name: 'Greater Choker of Elocution & Gold Nodule Aeon Stones',
        gpValue: 6800,
        description: 'Gifted by freed elder An End to Echoes so the entire cohort speaks Akitran trade tongues fluently.',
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
    terrainTiles: [
      { x: 14, y: 9, terrain: 'difficult', label: 'Sharp angular doorway pillar (planar ambush point)' },
    ],
    pcSpawns: [
      { x: 6, y: 9 },
      { x: 6, y: 11 },
      { x: 8, y: 9 },
      { x: 8, y: 11 },
    ],
    creatures: [
      {
        id: 'b5-time-ravager',
        name: 'Three-Headed Time-Ravager',
        compendiumId: 'pathfinder-monster-core:mEjCLVRt7iDiNZL6',
        spawnX: 22,
        spawnY: 10,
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
    terrainTiles: [
      { x: 15, y: 10, terrain: 'difficult', label: 'Collapsing red-sand dune sinkhole' },
      { x: 11, y: 7, terrain: 'difficult', label: 'Sun-bleached basalt outcrops' },
    ],
    pcSpawns: [
      { x: 5, y: 8 },
      { x: 5, y: 10 },
      { x: 5, y: 12 },
      { x: 7, y: 10 },
    ],
    creatures: [
      {
        id: 'b5-great-grit-stalker',
        name: 'Great Grit-Stalker Dune Predator',
        compendiumId: 'pathfinder-monster-core:jh3XmHoFtcGYkdJm',
        spawnX: 21,
        spawnY: 10,
      },
    ],
    lootDrops: [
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
    terrainTiles: [
      { x: 12, y: 10, terrain: 'difficult', label: 'Elevated sniper parapet (+2 cover)' },
      { x: 8, y: 15, terrain: 'hazard', label: 'West Auto-Turret firing lane' },
      { x: 16, y: 15, terrain: 'hazard', label: 'East Auto-Turret firing lane' },
    ],
    pcSpawns: [
      { x: 9, y: 27 },
      { x: 11, y: 28 },
      { x: 13, y: 28 },
      { x: 15, y: 27 },
    ],
    creatures: [
      {
        id: 'b5-sniper-tan-takna',
        name: 'Tan-Takna, Four-Armed Ridge Sniper',
        compendiumId: 'pathfinder-npc-core:iOAX2QVvgaBdGc0B',
        spawnX: 12,
        spawnY: 8,
      },
      {
        id: 'b5-auto-turret-west',
        name: 'Automated Defense Turret (West)',
        compendiumId: 'pathfinder-monster-core-2:G0BuqHfjITO4ZLi3',
        spawnX: 7,
        spawnY: 13,
      },
      {
        id: 'b5-auto-turret-east',
        name: 'Automated Defense Turret (East)',
        compendiumId: 'pathfinder-monster-core-2:G0BuqHfjITO4ZLi3',
        spawnX: 17,
        spawnY: 13,
      },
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
      'Siding with Tan-Takna, the cohort storms Boss Skartik Split-Tooth’s fortified cantina—clashing with the crime lord, her cleaver-wielding cook Kookie, and towering four-armed enforcers guarding the Sand-Skimmer garage!',
    intendedPartyLevel: 16,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK5_MAPS.skartikCantina.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.skartikCantina.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.skartikCantina.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 14, y: 10, terrain: 'difficult', label: 'Reinforced cantina bar & heavy tables' },
      { x: 24, y: 15, terrain: 'hazard', label: 'Electrified Sand-Skimmer lot fence (C6)' },
    ],
    pcSpawns: [
      { x: 4, y: 8 },
      { x: 4, y: 10 },
      { x: 4, y: 12 },
      { x: 6, y: 10 },
    ],
    creatures: [
      {
        id: 'b5-boss-skartik',
        name: 'Boss Skartik Split-Tooth (Ratfolk Crime Lord)',
        compendiumId: 'pathfinder-npc-core:Vp2PPBttJl1h8iZe',
        spawnX: 18,
        spawnY: 9,
      },
      {
        id: 'b5-cook-kookie',
        name: 'Kookie, Cantina Kitchen Bruiser',
        compendiumId: 'pathfinder-npc-core:Vp2PPBttJl1h8iZe',
        spawnX: 20,
        spawnY: 13,
      },
      {
        id: 'b5-enforcer-1',
        name: 'Four-Armed Cantina Enforcer (Garage)',
        compendiumId: 'pathfinder-npc-core:yU434Ugr11tvU7TS',
        spawnX: 15,
        spawnY: 7,
      },
      {
        id: 'b5-enforcer-2',
        name: 'Four-Armed Cantina Enforcer (Vault)',
        compendiumId: 'pathfinder-npc-core:yU434Ugr11tvU7TS',
        spawnX: 15,
        spawnY: 13,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-skartik-vault',
        name: 'Four Tuned Sand-Skimmers, 14 Days Fuel & Cantina Weapon Vault',
        gpValue: 8200,
        description: 'Everything needed to race across Akitra’s four desert legs and overtake The Mandibles of Ruin!',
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
    terrainTiles: [
      { x: 15, y: 10, terrain: 'difficult', label: 'Soft red-sand drift' },
      { x: 10, y: 8, terrain: 'difficult', label: 'Parked Sand-Skimmer cover' },
    ],
    pcSpawns: [
      { x: 5, y: 8 },
      { x: 5, y: 10 },
      { x: 5, y: 12 },
      { x: 7, y: 10 },
    ],
    creatures: [
      {
        id: 'b5-great-sand-worm',
        name: 'Great Red-Waste Sand-Worm',
        compendiumId: 'pathfinder-monster-core:jh3XmHoFtcGYkdJm',
        template: 'elite',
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
    terrainTiles: [
      { x: 12, y: 10, terrain: 'hazard', label: 'Scarlet Chasm abyssal drop-off' },
      { x: 12, y: 20, terrain: 'hazard', label: 'Scarlet Chasm abyssal drop-off' },
    ],
    pcSpawns: [
      { x: 5, y: 22 },
      { x: 7, y: 23 },
      { x: 6, y: 25 },
      { x: 8, y: 24 },
    ],
    creatures: [
      {
        id: 'b5-akitran-skulltaker',
        name: 'Akitran Skulltaker Canyon Hunter',
        compendiumId: 'pathfinder-monster-core:zkl6planCbeCuAdS',
        template: 'elite',
        spawnX: 17,
        spawnY: 12,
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

  raceHivelandsMageslayers: {
    id: 'sunbough-b5-hivelands-mageslayers',
    title: 'Pursuit Leg 4 & Main Deck (D2): Insectoid Mageslayers',
    subtitle: 'Book 5, Session 19 · Chitin Hivelands / Main Deck (24×32)',
    description:
      'Swooping down from the jagged chitin hull of The Mandibles of Ruin, three winged insectoid Mageslayers lock onto arcane signatures with spell-rending mandibles!',
    intendedPartyLevel: 17,
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK5_MAPS.chitinHivelands.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.chitinHivelands.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.chitinHivelands.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 12, y: 16, terrain: 'difficult', label: 'Jagged red-clay hive spires' },
      { x: 8, y: 18, terrain: 'difficult', label: 'Chitin boarding ramp' },
    ],
    pcSpawns: [
      { x: 9, y: 26 },
      { x: 11, y: 27 },
      { x: 13, y: 27 },
      { x: 15, y: 26 },
    ],
    creatures: [
      {
        id: 'b5-mageslayer-1',
        name: 'Insectoid Mageslayer (Center)',
        compendiumId: 'pathfinder-monster-core:hSSe2FxlXKvjKsEw',
        spawnX: 12,
        spawnY: 10,
      },
      {
        id: 'b5-mageslayer-2',
        name: 'Insectoid Mageslayer (West)',
        compendiumId: 'pathfinder-monster-core:hSSe2FxlXKvjKsEw',
        spawnX: 7,
        spawnY: 13,
      },
      {
        id: 'b5-mageslayer-3',
        name: 'Insectoid Mageslayer (East)',
        compendiumId: 'pathfinder-monster-core:hSSe2FxlXKvjKsEw',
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
    terrainTiles: [
      { x: 12, y: 18, terrain: 'difficult', label: 'Central Iron Mast & Alchemical Dispenser Rack (5 charges)' },
      { x: 12, y: 13, terrain: 'difficult', label: 'Soulshredder Cannon Blueprint Table (DC 30 Sabotage Clue)' },
    ],
    pcSpawns: [
      { x: 10, y: 22 },
      { x: 11, y: 23 },
      { x: 13, y: 23 },
      { x: 14, y: 22 },
    ],
    creatures: [
      {
        id: 'b5-lab-hyakume-1',
        name: 'Hyakume Overseer (Port)',
        compendiumId: 'pathfinder-monster-core-2:y8bxt4vLmHHy1Xys',
        spawnX: 10,
        spawnY: 15,
      },
      {
        id: 'b5-lab-hyakume-2',
        name: 'Hyakume Overseer (Starboard)',
        compendiumId: 'pathfinder-monster-core-2:y8bxt4vLmHHy1Xys',
        spawnX: 14,
        spawnY: 15,
      },
      {
        id: 'b5-lab-acolyte-1',
        name: 'Crimson Devotee Arcanist (Port)',
        compendiumId: 'pathfinder-npc-core:FHVUrSWouQtE208v',
        spawnX: 10,
        spawnY: 19,
      },
      {
        id: 'b5-lab-acolyte-2',
        name: 'Crimson Devotee Arcanist (Starboard)',
        compendiumId: 'pathfinder-npc-core:FHVUrSWouQtE208v',
        spawnX: 14,
        spawnY: 19,
      },
    ],
    lootDrops: [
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
    expectedSeverity: 'Severe',
    gridWidth: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.url,
    ambientLight: 'dim',
    terrainTiles: [
      { x: 4, y: 18, terrain: 'difficult', label: 'Glowing emerald resin brood-pods' },
      { x: 6, y: 13, terrain: 'hazard', label: 'Domination Resonator Pylon (Dispel DC 40 frees Queen!)' },
    ],
    pcSpawns: [
      { x: 8, y: 17 },
      { x: 8, y: 19 },
      { x: 9, y: 18 },
      { x: 9, y: 20 },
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
        id: 'b5-chitin-queen',
        name: 'Enslaved Chitin Queen (Dominated Matriarch)',
        compendiumId: 'pathfinder-monster-core:z1TEwL0plpK4l2uf',
        spawnX: 6,
        spawnY: 14,
      },
      {
        id: 'b5-hatchery-guard-1',
        name: 'Hatchery Mageslayer Guard (North)',
        compendiumId: 'pathfinder-monster-core:hSSe2FxlXKvjKsEw',
        spawnX: 5,
        spawnY: 16,
      },
      {
        id: 'b5-hatchery-guard-2',
        name: 'Hatchery Mageslayer Guard (South)',
        compendiumId: 'pathfinder-monster-core:hSSe2FxlXKvjKsEw',
        spawnX: 6,
        spawnY: 21,
      },
      {
        id: 'b5-hatchery-handler',
        name: 'Hive Domination Overseer',
        compendiumId: 'pathfinder-monster-core-2:y8bxt4vLmHHy1Xys',
        spawnX: 5,
        spawnY: 12,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-emberheart',
        name: 'Emberheart Gem (Chitin Queen’s Liberation Gift)',
        gpValue: 12000,
        description: 'Gifted by the liberated Chitin Queen as she halts all High Alert reinforcements and sickens every enemy insectoid aboard!',
      },
    ],
  },

  airshipBridgeSovereign: {
    id: 'sunbough-b5-bridge-sovereign',
    title: 'Bridge Finale (D8): The Sovereign of Biting Swarms',
    subtitle: 'Book 5 Finale · Mandibles of Ruin Bridge (24×36)',
    description:
      'Beneath the blazing crimson sky of Akitra, the robed Sovereign of Biting Swarms commands twin Soulshredder Cannons and Crimson Devotees on the armored bridge—while the First Sun-Mage dismantles bridge wards and stands ready to deflect a fatal blow! Remember: deal area damage at 0 HP to shatter the Sovereign’s Discorporate swarm!',
    intendedPartyLevel: 17,
    expectedSeverity: 'Extreme',
    gridWidth: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridWidth,
    gridHeight: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridHeight,
    backgroundMapUrl: SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.url,
    ambientLight: 'bright',
    terrainTiles: [
      { x: 8, y: 8, terrain: 'hazard', label: 'Port Soulshredder Cannon (Breakable, frees bound spirit)' },
      { x: 16, y: 8, terrain: 'hazard', label: 'Starboard Soulshredder Cannon (Breakable, frees bound spirit)' },
      { x: 12, y: 7, terrain: 'difficult', label: 'Sovereign’s Command Dais' },
    ],
    pcSpawns: [
      { x: 10, y: 12 },
      { x: 11, y: 11 },
      { x: 13, y: 11 },
      { x: 14, y: 12 },
    ],
    creatures: [
      {
        id: 'b5-sovereign-swarms',
        name: 'The Sovereign of Biting Swarms (Hive Sorcerer)',
        compendiumId: 'pathfinder-monster-core:3IPLvfez8DzwwNqm',
        spawnX: 12,
        spawnY: 7,
      },
      {
        id: 'b5-soulshredder-spirit-1',
        name: 'Soulshredded Cannon Spirit (Port)',
        compendiumId: 'pathfinder-monster-core-2:y8bxt4vLmHHy1Xys',
        spawnX: 8,
        spawnY: 8,
      },
      {
        id: 'b5-soulshredder-spirit-2',
        name: 'Soulshredded Cannon Spirit (Starboard)',
        compendiumId: 'pathfinder-monster-core-2:y8bxt4vLmHHy1Xys',
        spawnX: 16,
        spawnY: 8,
      },
      {
        id: 'b5-bridge-devotee-1',
        name: 'Crimson Devotee Captain (Port)',
        compendiumId: 'pathfinder-npc-core:FHVUrSWouQtE208v',
        spawnX: 10,
        spawnY: 9,
      },
      {
        id: 'b5-bridge-devotee-2',
        name: 'Crimson Devotee Captain (Starboard)',
        compendiumId: 'pathfinder-npc-core:FHVUrSWouQtE208v',
        spawnX: 14,
        spawnY: 9,
      },
    ],
    lootDrops: [
      {
        id: 'loot-b5-sovereign-regalia',
        name: 'Sovereign’s Crimson Staff, Planar Return Key & First Sun-Mage’s Gratitude',
        gpValue: 18000,
        description: 'Crashes The Mandibles of Ruin into the Chitin Hivelands and carries the First Sun-Mage safely home to confront the Caustic Egg in Book 6!',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const SUNBOUGH_BOOK5_ENCOUNTERS: readonly AdventurePathEncounterSpec[] = Object.values(
  SUNBOUGH_BOOK5_ENCOUNTER_MAP,
);
