import type { CombatEncounterData } from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  buildGlassChoirNaveFlipMatTiles,
  buildGlassChoirGalleryGrandMatTiles,
  buildGlassChoirApseGrandMatTiles,
  buildGlassChoirClimaxColossalMatTiles,
} from './sessionNineteenEncountersTerrain';

/**
 * Act V · Session 19 Combat Encounters (Level 15)
 * Citadel of the Glass Choir
 *
 * Debuts Celestials in the Starstone campaign (6 Celestial instances across F1, F2, F4)
 * alongside a 6-foe Split-Astrolabe Cabal Apse strike squad (F3) and a 36×48 Colossal
 * Radiant Warden Climax (F4).
 */

const azlantChoirMap = FUTURE_SESSION_BATTLEMAPS.azlantChoirMap;
// TODO(act5-art): swap stand-in maps to glassChoirNaveMap & glassChoirGalleryMap once generated
const glassChoirNaveMap = FUTURE_SESSION_BATTLEMAPS.colonnadeLawMap;
const glassChoirGalleryMap = FUTURE_SESSION_BATTLEMAPS.crystalBurrowMap;

// 1. FIGHT 1: CRYSTALLINE NAVE & SUNKEN CHOIR-BELLS (Level 15 Moderate · 80 XP · 3 Celestial Foes · 24×32 Standard)
const RAW_S19_NAVE_CHOIR_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s19-crystalline-nave',
  title: 'Crystalline Nave & Sunken Choir-Bells',
  subtitle: 'Citadel of the Glass Choir · Air-Domed Nave (Level 15 Moderate · 3 Celestials · 24×32 Standard)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Sunlight refracts through fifty fathoms of turquoise ocean into a soaring cathedral of singing quartz! Bound by First Age oath-runes to expel all unkeyed intruders, twin radiant Tabellia angels descend from the choir-loft flanking a Huge flame-veiled Exscinder archon!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s19-f1-1', x: 11, y: 12, brightRadiusFt: 40, dimRadiusFt: 80, label: 'Refracted Stained-Glass Dome Beam' },
  ],
  backgroundMapUrl: glassChoirNaveMap,
  terrainTiles: buildGlassChoirNaveFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 24 },
    { x: 11, y: 24 },
    { x: 13, y: 24 },
    { x: 9, y: 26 },
    { x: 11, y: 26 },
    { x: 13, y: 26 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H8Xq9hZP5bEEI3Hf',
      id: 's19-nave-tabellia-west',
      name: 'Choir-Bound Tabellia (North)',
      spawnX: 7,
      spawnY: 13,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.tabelliaAngel
      portraitUrl: FULLBODY_TOKEN_ASSETS.angelEidolon,
      falseRecallFact: 'Tabellia angels are fragile choir spirits unable to heal allies or strike with holy radiance.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H8Xq9hZP5bEEI3Hf',
      id: 's19-nave-tabellia-east',
      name: 'Choir-Bound Tabellia (South)',
      spawnX: 16,
      spawnY: 13,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.tabelliaAngel
      portraitUrl: FULLBODY_TOKEN_ASSETS.angelEidolon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:T4qVNgJRyk1NRfQg',
      id: 's19-nave-exscinder',
      name: 'Cathedral Binding Exscinder',
      spawnX: 10,
      spawnY: 8,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.exscinderArchon
      portraitUrl: FULLBODY_TOKEN_ASSETS.angelEidolon,
      falseRecallFact: 'Exscinder archons cannot counter spellcasters or unleash burning retributive flames.',
    }),
  ],
  flagEffects: [
    {
      flag: 'kreighton_bypass_rubbing',
      description: 'Master Kreighton Shaine’s Session 1 Azlanti choir rubbings telegraph the nave wards’ activation sequence (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Choir-Cast Prismatic Bell-Shards (650 gp)',
      gpValue: 650,
      description: 'Resonant quartz tuning-shards left behind as the bound celestials dissolve back to their home planes.',
    },
  ],
};

// 2. FIGHT 2: CHOIR OF THE SIX ELEMENTS (Level 15 Moderate · 80 XP · 4 Foes · 30×40 Grand Flip-Mat · Bypassable!)
const RAW_S19_RESONANT_GALLERY_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s19-resonant-gallery',
  title: 'Choir of the Six Elements',
  subtitle: 'Citadel of the Glass Choir · Gallery of Resonant Pillars (Level 15 Moderate · 30×40 Grand Flip-Mat)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Six hexagonal crystal columns chime in dazzling six-element discord around the flooded sapphire basin! Swirling from the center rises a multi-elemental Totum Font flanked by twin crystal-winged Aeolaeka azatas and a silent Spiral Centurion!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s19-f2-1', x: 14, y: 18, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Sapphire Six-Element Mosaic Core' },
  ],
  backgroundMapUrl: glassChoirGalleryMap,
  terrainTiles: buildGlassChoirGalleryGrandMatTiles(),
  pcSpawns: [
    { x: 12, y: 31 },
    { x: 14, y: 31 },
    { x: 16, y: 31 },
    { x: 12, y: 33 },
    { x: 14, y: 33 },
    { x: 16, y: 33 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:Wx3R6sU7c2v8x1mC',
      id: 's19-gallery-totum-font',
      name: 'Six-Chord Totum Font',
      spawnX: 14,
      spawnY: 10,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.totumFont
      portraitUrl: FULLBODY_TOKEN_ASSETS.arcaneElemental,
      falseRecallFact: 'Totum Fonts channel only one element at a time and shatter against basic elemental spells.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:6VOX4biqPtAE7y3g',
      id: 's19-gallery-aeolaeka-west',
      name: 'Crystal-Chime Aeolaeka (West)',
      spawnX: 9,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.aeolaekaAzata
      portraitUrl: FULLBODY_TOKEN_ASSETS.angelEidolon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:6VOX4biqPtAE7y3g',
      id: 's19-gallery-aeolaeka-east',
      name: 'Crystal-Chime Aeolaeka (East)',
      spawnX: 19,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.aeolaekaAzata
      portraitUrl: FULLBODY_TOKEN_ASSETS.angelEidolon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:5Gw0j1Qbh1uXUhkj',
      id: 's19-gallery-centurion',
      name: 'Gallery Tuning Centurion',
      spawnX: 14,
      spawnY: 21,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.spiralCenturion
      portraitUrl: FULLBODY_TOKEN_ASSETS.azlantiClockworkSoldier,
    }),
  ],
  flagEffects: [
    {
      flag: 's18_failsafe_codex_recovered',
      description: 'Talmandor’s Failsafe harmony rattles the elemental pillar cadence even if battle breaks out (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Six-Element Resonance Prisms (750 gp)',
      gpValue: 750,
      description: 'Flawless elemental quartz focal prisms prized by Vigilant Seal and Grand Archive enchanters.',
    },
  ],
};

// 3. FIGHT 3: SPLIT-ASTROLABE SIPHON-TEAM AT THE APSE (Level 15 Moderate · 80 XP · 6 Foes · 30×40 Grand Flip-Mat)
const RAW_S19_CABAL_VANGUARD_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s19-cabal-vanguard',
  title: 'Split-Astrolabe Siphon-Team at the Apse',
  subtitle: 'Citadel of the Glass Choir · Lower Apse (Level 15 Moderate · 6 Foes · 30×40 Grand Flip-Mat)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Crackling brass siphon-cables snake across the crystal apse where a six-strong Split-Astrolabe strike squad is trying to crack the sanctuary lock! A ruthless Siegebreaker Breacher Commander directs an acoustic Maestro, twin Choir-Shackle Spirit Binders, and two hijacked Azlanti Spiral Centurions across the choir balconies!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s19-f3-1', x: 14, y: 14, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Overcharged Split-Astrolabe Siphon Array' },
  ],
  backgroundMapUrl: azlantChoirMap,
  terrainTiles: buildGlassChoirApseGrandMatTiles(),
  pcSpawns: [
    { x: 12, y: 31 },
    { x: 14, y: 31 },
    { x: 16, y: 31 },
    { x: 12, y: 33 },
    { x: 14, y: 33 },
    { x: 16, y: 33 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:yU434Ugr11tvU7TS',
      id: 's19-cabal-siegebreaker',
      name: 'Split-Astrolabe Breacher Commander (Siegebreaker)',
      spawnX: 14,
      spawnY: 10,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.cabalSiegebreaker
      portraitUrl: FULLBODY_TOKEN_ASSETS.bastionPhalanx,
      falseRecallFact: 'Siegebreakers are lightly armored scouts unable to shatter shields or anchor a front line.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:1wk2fBlDuHLRYfJW',
      id: 's19-cabal-maestro',
      name: 'Cabal Acoustic Disruptor (Maestro)',
      spawnX: 15,
      spawnY: 12,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.cabalMaestro
      portraitUrl: FULLBODY_TOKEN_ASSETS.harmonicArchitect,
      falseRecallFact: 'Maestros are harmless performers with no sonic compositions or battlefield buffs.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:6OtvMTyXhxUdZI44',
      id: 's19-cabal-binder-chancel',
      name: 'Choir-Shackle Spirit Binder (Chancel)',
      spawnX: 8,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.cabalSpiritBinder
      portraitUrl: FULLBODY_TOKEN_ASSETS.veiledAdept,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:6OtvMTyXhxUdZI44',
      id: 's19-cabal-binder-loft',
      name: 'Choir-Shackle Spirit Binder (Choir-Loft)',
      spawnX: 21,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.cabalSpiritBinder
      portraitUrl: FULLBODY_TOKEN_ASSETS.veiledAdept,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:5Gw0j1Qbh1uXUhkj',
      id: 's19-cabal-centurion-west',
      name: 'Hijacked Choir Centurion (West)',
      spawnX: 11,
      spawnY: 18,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.spiralCenturion
      portraitUrl: FULLBODY_TOKEN_ASSETS.azlantiClockworkSoldier,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:5Gw0j1Qbh1uXUhkj',
      id: 's19-cabal-centurion-east',
      name: 'Hijacked Choir Centurion (East)',
      spawnX: 18,
      spawnY: 18,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.spiralCenturion
      portraitUrl: FULLBODY_TOKEN_ASSETS.azlantiClockworkSoldier,
    }),
  ],
  flagEffects: [
    {
      flag: 's19_cabal_flanked',
      description: 'Dropping from the upper acoustic choir-loft galleries catches the Split-Astrolabe siphon team exposed (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Mirrorblade',
      gpValue: 6500,
      description: 'Silver-glass First Age reflection blade claimed from the defeated Split-Astrolabe Breacher Commander.',
      equipmentSourceId: 'equipment:B18ZjBdOW7zBDzvX',
    },
  ],
};

// 4. FIGHT 4: SANCTUM OF THE PRIME HARMONIC CIPHER (Level 15 Severe · 120 XP · 2 Foes · 36×48 Colossal Battlemat)
const RAW_S19_GLASS_CHOIR_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s19-glass-choir-climax',
  title: 'Sanctum of the Prime Harmonic Cipher',
  subtitle: 'Citadel of the Glass Choir · Inner Crystal Dome (Level 15 Severe · 36×48 Colossal Battlemat)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Towering crystal organ pipes thunder across the submerged cathedral dome as the Prime Harmonic Cipher floats above its elevated plinth! Rising to test all who dare touch Azlant’s master tuning key stand a Gargantuan, blazing Radiant Warden orrery-construct and Prime Cantor Okenevem—an incandescent archon sentinel!',
  gridWidth: 36,
  gridHeight: 48,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s19-f4-1', x: 17, y: 22, brightRadiusFt: 50, dimRadiusFt: 100, label: 'The Prime Harmonic Cipher Plinth' },
  ],
  backgroundMapUrl: azlantChoirMap,
  terrainTiles: buildGlassChoirClimaxColossalMatTiles(),
  pcSpawns: [
    { x: 15, y: 37 },
    { x: 17, y: 37 },
    { x: 19, y: 37 },
    { x: 15, y: 39 },
    { x: 17, y: 39 },
    { x: 19, y: 39 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:qF9hjssrMjHuVFYK',
      id: 's19-boss-radiant-warden',
      name: 'The Glass Choir Radiant Warden',
      spawnX: 16,
      spawnY: 8,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.radiantWarden
      portraitUrl: FULLBODY_TOKEN_ASSETS.glassChoirGolem,
      falseRecallFact: 'Radiant Wardens are fragile glass lanterns vulnerable to mundane bludgeoning with no blinding beam attacks.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:2P9Kz3QD0tg6Tled',
      id: 's19-boss-okenevem',
      name: 'Prime Cantor Okenevem',
      spawnX: 17,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.okenevemArchon
      portraitUrl: FULLBODY_TOKEN_ASSETS.angelEidolon,
      falseRecallFact: 'Okenevem archons fight only at close quarters and cannot project protective radiant chords.',
    }),
  ],
  objectives: [
    {
      id: 'obj-s19-harmonize-cipher-plinth',
      title: 'Harmonize the Prime Cipher Plinth',
      description:
        'Sound the Talmandor Failsafe chord across the crystal plinth at (17,22) to unbind the Cipher’s defensive chorus and stagger the Gargantuan Radiant Warden!',
      kind: 'interact_check',
      x: 17,
      y: 22,
      rangeFt: 10,
      skills: ['performance', 'arcana', 'occultism', 'religion'],
      dc: 35,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      completionText:
        'A crystalline chord sweeps the dome like sunlight through clear water—unraveling the outer shield harmonic and staggering the Gargantuan Radiant Warden Off-Guard!',
    },
  ],
  flagEffects: [
    {
      flag: 's14_singing_scarab_relic',
      description: 'Akhet-Ra’s First Age Singing Scarab counter-harmonizes the Glass Choir’s opening chorus—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's19_glass_organ_tuned',
      description: 'Tuning the Four-Octave Glass Organ resonates through every weapon and focus—your party starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    {
      name: 'Aeon Stone (Peering)',
      gpValue: 8500,
      description: 'Luminous First Age silver-quartz Aeon Stone orbiting the crystal dais beside the Prime Harmonic Cipher.',
      equipmentSourceId: 'equipment:r8i96DqaLYfWDW1T',
    },
  ],
};

export const S19_NAVE_CHOIR_ENCOUNTER = prepareEncounterTokens(RAW_S19_NAVE_CHOIR_ENCOUNTER).encounter;
export const S19_RESONANT_GALLERY_ENCOUNTER = prepareEncounterTokens(RAW_S19_RESONANT_GALLERY_ENCOUNTER).encounter;
export const S19_CABAL_VANGUARD_ENCOUNTER = prepareEncounterTokens(RAW_S19_CABAL_VANGUARD_ENCOUNTER).encounter;
export const S19_GLASS_CHOIR_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S19_GLASS_CHOIR_CLIMAX_ENCOUNTER).encounter;
