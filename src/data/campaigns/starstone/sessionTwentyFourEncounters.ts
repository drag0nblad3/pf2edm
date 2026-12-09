import type { CombatEncounterData } from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  buildGrandPlazaFlipMatTiles,
  buildStarstoneBridgeGrandMatTiles,
  buildOuterCathedralSealsGrandMatTiles,
  buildConvergenceHeraldsColossalMatTiles,
} from './sessionTwentyFourEncountersTerrain';

/**
 * Act VI · Session 24 Combat Encounters (Main · Level 19 → 20)
 * The Eve of Convergence (Absalom · Ascendant Court & Starstone Ring)
 *
 * Exact PF2e Remaster XP budgets (Party Level 19):
 * - F1: Moderate 80 XP (L18 Katpaskir [30] + L18 Large Thulgant [30] + L17 Deimavigga [20]) · 24×32 Standard
 * - F2: Moderate 80 XP 6-Foe Bridge Siege (2× L16 World Ender [15×2] + 2× L16 Large Astradaemon [15×2] + 2× L15 Graveknight Champion [10×2]) · 30×40 Grand · Bypassable!
 * - F3: Moderate 80 XP (L18 Huge Skulltaker [30] + L18 Huge Adamant Sentinel [30] + L17 Large Phasmadaemon [20]) · 30×40 Grand
 * - F4: Severe 120 XP Climax (L20 Eremite [60] + L19 Gargantuan Guthallath [40] + L17 Deimavigga [20]) · 36×48 Colossal
 *
 * 1 iconic Gargantuan (Guthallath Siege Engine); 15 total enemies across 4 creature types
 * (Fiend, Humanoid, Undead, Construct), including a 6-foe Starstone Bridge defense wave.
 */

const ascendantCourtMap = FUTURE_SESSION_BATTLEMAPS.ascendantCourtMap;
const starstoneChasmMap = FUTURE_SESSION_BATTLEMAPS.starstoneChasmMap;

// 1. FIGHT 1: BREACH AT THE GRAND PLAZA (Level 19 Moderate · 80 XP · 3 Foes · 24×32 Standard)
const RAW_S24_GRAND_PLAZA_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s24-grand-plaza-breach',
  title: 'Breach at the Grand Plaza',
  subtitle: 'Absalom · Ascendant Court Outer Plaza (Level 19 Moderate · 3 Foes · 24×32 Standard)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Crimson lightning splits the twilight sky above the Ascendant Court as three extraplanar shock-commanders tear through the pilgrim fountains: a terrifying **Katpaskir** demon, a multi-limbed **Thulgant** qlippoth lord, and a scheming **Deimavigga** apostle devil directing the bridge assault!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s24-f1-1', x: 11, y: 8, brightRadiusFt: 50, dimRadiusFt: 100, label: 'Starstone Spire Beacon' },
  ],
  backgroundMapUrl: ascendantCourtMap,
  terrainTiles: buildGrandPlazaFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 25 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 9, y: 27 },
    { x: 11, y: 27 },
    { x: 13, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:TbkLKyfQI6hBwaVo',
      id: 's24-plaza-katpaskir',
      name: 'Convergence Shock-Fiend (Katpaskir)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.katpaskirDemon,
      spawnX: 11,
      spawnY: 8,
      // Role: 'Abyssal Vanguard · Plaza Center'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:mEjCLVRt7iDiNZL6',
      id: 's24-plaza-thulgant',
      name: 'Rift-Torn Abomination (Thulgant)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.thulgantQlippoth,
      spawnX: 6,
      spawnY: 11,
      // Role: 'Large Qlippoth Bruiser · West Fountain'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:rxeSI37OvsSoXvYf',
      id: 's24-plaza-deimavigga',
      name: 'Cabal Hell-Liaison (Deimavigga)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.deimaviggaDevil,
      spawnX: 16,
      spawnY: 11,
      // Role: 'Diabolic Spellcaster · East Fountain'
    }),
  ],
  flagEffects: [
    {
      flag: 's21_lodge_militia_mobilized',
      description: 'Ambrus Valsin’s mobilized Pathfinder Relief Brigades hold the plaza alleys, letting your squad strike first (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Sacred Valkyrie Helm',
      gpValue: 40000,
      description: 'Rare Level 19 lightning-wreathed holy apex helm entrusted by the Ascendant Court’s fallen paladin-commander.',
      equipmentSourceId: 'equipment:VGOSmuflyPupOZas',
    },
  ],
};

// 2. FIGHT 2: DEFENSE OF THE STARSTONE BRIDGE (Level 19 Moderate · 80 XP · 6 Foes · 30×40 Grand · Bypassable!)
const RAW_S24_STARSTONE_BRIDGE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s24-starstone-bridge-wave',
  title: 'Defense of the Starstone Bridge',
  subtitle: 'Absalom · Ascendant Bridge Over the Chasm (Level 19 Moderate · 6 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'A six-foe siege wave surges across the colossal bridge spanning the Starstone Chasm! Two fanatical **World Ender** champions lead twin soul-devouring **Astradaemons** and two armored **Graveknight Champions** trying to sever the last span into the Cathedral Ring!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s24-f2-1', x: 14, y: 12, brightRadiusFt: 45, dimRadiusFt: 90, label: 'Starstone Chasm Updraft Glow' },
    { id: 'ls-s24-f2-2', x: 14, y: 31, brightRadiusFt: 40, dimRadiusFt: 80, label: 'Ascendant Watch-Torch' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.starstoneBridgeWaveMap,
  terrainTiles: buildStarstoneBridgeGrandMatTiles(),
  pcSpawns: [
    { x: 11, y: 31 },
    { x: 14, y: 31 },
    { x: 17, y: 31 },
    { x: 11, y: 33 },
    { x: 14, y: 33 },
    { x: 17, y: 33 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Vp2PPBttJl1h8iZe',
      id: 's24-bridge-world-ender-1',
      name: 'Split-Astrolabe Doom-Blade (World Ender)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.worldEnderChampion,
      spawnX: 12,
      spawnY: 13,
      // Role: 'Elite Martial Striker · Bridge Center-West'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Vp2PPBttJl1h8iZe',
      id: 's24-bridge-world-ender-2',
      name: 'Split-Astrolabe Executioner (World Ender)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.worldEnderChampion,
      spawnX: 17,
      spawnY: 13,
      // Role: 'Elite Martial Striker · Bridge Center-East'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:hSSe2FxlXKvjKsEw',
      id: 's24-bridge-astradaemon-1',
      name: 'Chasm Soul-Reaver (Astradaemon)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.astradaemonFiend,
      spawnX: 8,
      spawnY: 9,
      // Role: 'Large Daemon Skirmisher · West Span'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:hSSe2FxlXKvjKsEw',
      id: 's24-bridge-astradaemon-2',
      name: 'Chasm Soul-Hound (Astradaemon)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.astradaemonFiend,
      spawnX: 20,
      spawnY: 9,
      // Role: 'Large Daemon Skirmisher · East Span'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:qStWCL0wtOuQlqVy',
      id: 's24-bridge-graveknight-1',
      name: 'Cabal Oathbreaker Vanguard (Graveknight Champion)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.graveknightChampion,
      spawnX: 7,
      spawnY: 15,
      // Role: 'Undead Champion · West Parapet'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:qStWCL0wtOuQlqVy',
      id: 's24-bridge-graveknight-2',
      name: 'Cabal Oathbreaker Sentinel (Graveknight Champion)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.graveknightChampion,
      spawnX: 22,
      spawnY: 15,
      // Role: 'Undead Champion · East Parapet'
    }),
  ],
  flagEffects: [
    {
      flag: 's21_planar_wards_prioritized',
      description: 'Skyreach’s prioritized planar wards flare across the Ascendant Bridge, catching the six-foe siege wave Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Starstone Bridge Pennants & Siege War-Chest',
      gpValue: 9600,
      description: 'Gold-inlaid standard seals and runic platinum salvaged from the shattered bridge vanguard.',
    },
  ],
};

// 3. FIGHT 3: THE OUTER CATHEDRAL SEALS (Level 19 Moderate · 80 XP · 3 Foes · 30×40 Grand)
const RAW_S24_OUTER_SEALS_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s24-outer-cathedral-seals',
  title: 'The Outer Cathedral Seals',
  subtitle: 'Absalom · Starstone Ring Outer Wards (Level 19 Moderate · 3 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'At the rim of the Starstone Chasm itself, three monstrous ward-breakers guard the shattered outer seals: a Huge bone-forged **Skulltaker**, a corrupted Huge **Adamant Sentinel** ripped from the Cathedral’s own defenses, and a fear-weaving **Phasmadaemon** hovering over the chasm trench!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s24-f3-1', x: 14, y: 12, brightRadiusFt: 50, dimRadiusFt: 100, label: 'Starstone Outer Seal Pillar' },
  ],
  backgroundMapUrl: starstoneChasmMap,
  terrainTiles: buildOuterCathedralSealsGrandMatTiles(),
  pcSpawns: [
    { x: 11, y: 31 },
    { x: 14, y: 31 },
    { x: 17, y: 31 },
    { x: 11, y: 33 },
    { x: 14, y: 33 },
    { x: 17, y: 33 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:zkl6planCbeCuAdS',
      id: 's24-seals-skulltaker',
      name: 'Chasm Ossuary Behemoth (Skulltaker)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.skulltakerJuggernaut,
      spawnX: 7,
      spawnY: 9,
      // Role: 'Huge Undead Juggernaut · West Seal'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:w6MKljfQYYaCYsFR',
      id: 's24-seals-adamant-sentinel',
      name: 'Corrupted Starstone Warden (Adamant Sentinel)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.adamantSentinel,
      spawnX: 19,
      spawnY: 9,
      // Role: 'Huge Construct Tank · East Seal'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:kqbvkWsmrnlziWNp',
      id: 's24-seals-phasmadaemon',
      name: 'Nightmare Ward-Shatterer (Phasmadaemon)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.phasmadaemon,
      spawnX: 14,
      spawnY: 7,
      // Role: 'Large Daemon Controller · Center Rim'
    }),
  ],
  flagEffects: [
    {
      flag: 's22_boon_scrolls_foresight',
      description: 'Your Aspect of the Scrolls Reflecting Shield rebounds the Cathedral’s original maintenance cypher, stripping construct resistances from the Adamant Sentinel!',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 's22_boon_spells_aegis',
      description: 'Your Aspect of the Spells Staff of Providence bathes the squad in golden foresight and protection, starting you Blessed (+1 attacks for 3 rounds)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    {
      name: 'Draconal Mask',
      gpValue: 40000,
      description: 'Rare Level 19 celestial-dragon apex half-mask recovered from the Cathedral’s outer reliquary alcove.',
      equipmentSourceId: 'equipment:E5EtHYETRbRXg4uE',
    },
  ],
};

// 4. FIGHT 4: CLIMAX — HERALDS OF THE CONVERGENCE (Level 19 Severe · 120 XP · 3 Foes · 36×48 Colossal · 1 Gargantuan)
const RAW_S24_CONVERGENCE_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s24-convergence-heralds-climax',
  title: 'Climax: Heralds of the Convergence',
  subtitle: 'Absalom · Starstone Ring & Chasm Threshold (Level 19 Severe · 3 Foes · 36×48 Colossal)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'The entire Starstone Chasm roars with white-gold fire as the Cabal’s supreme planar vanguard descends to lock the Cathedral doors forever! Commanding the ring stands the **Herald of Convergence**—a terrifying Level 20 **Eremite** velstrac—beside a towering Gargantuan **Guthallath** construct siege-colossus and a ruthless **Deimavigga** Herald-Commander!',
  gridWidth: 36,
  gridHeight: 48,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s24-f4-1', x: 17, y: 12, brightRadiusFt: 70, dimRadiusFt: 140, label: 'Starstone Chasm Radiant Pillar' },
    { id: 'ls-s24-f4-2', x: 17, y: 36, brightRadiusFt: 45, dimRadiusFt: 90, label: 'Decemvirate Vanguard Flare' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.convergenceHeraldsClimaxMap,
  terrainTiles: buildConvergenceHeraldsColossalMatTiles(),
  pcSpawns: [
    { x: 14, y: 37 },
    { x: 17, y: 37 },
    { x: 20, y: 37 },
    { x: 14, y: 39 },
    { x: 17, y: 39 },
    { x: 20, y: 39 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:zYVxMOCM8Yqnjn6T',
      id: 's24-climax-eremite-herald',
      name: 'Herald of the First Age Convergence (Eremite)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.eremiteHerald,
      spawnX: 17,
      spawnY: 7,
      // Role: 'Level 20 Fiend Boss · Convergence Commander'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:BPznJcLvfkpfeQ2q',
      id: 's24-climax-guthallath',
      name: 'Siege-Colossus of the Starstone Ring (Guthallath)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.guthallathColossus,
      spawnX: 15,
      spawnY: 11,
      // Role: 'Gargantuan Construct Behemoth · Chasm Anchor'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:rxeSI37OvsSoXvYf',
      id: 's24-climax-deimavigga',
      name: 'Convergence Herald-Commander (Deimavigga)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.deimaviggaDevil,
      spawnX: 22,
      spawnY: 12,
      // Role: 'Diabolic Tactician · East Monolith'
    }),
  ],
  flagEffects: [
    {
      flag: 's23_planar_anchors_secured',
      description: 'Your Axis Stabilization Anchors neutralize the Starstone Ring’s mythic shockwaves, starting your squad Blessed (+1 attacks for 3 rounds)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's24_outer_seals_shattered',
      description: 'Unlocking the Ring of Nine Ascensions disrupts the Heralds’ ritual cadence, catching all three enemies Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Decemvirate Starstone Chasm Keys & First-Age Platinum',
      gpValue: 26000,
      description: 'The shattered outer Starstone lock-seals and mythic reserve coinage awarded at the brink of Level 20.',
    },
  ],
};

export const S24_GRAND_PLAZA_ENCOUNTER = prepareEncounterTokens(RAW_S24_GRAND_PLAZA_ENCOUNTER).encounter;
export const S24_STARSTONE_BRIDGE_ENCOUNTER = prepareEncounterTokens(RAW_S24_STARSTONE_BRIDGE_ENCOUNTER).encounter;
export const S24_OUTER_SEALS_ENCOUNTER = prepareEncounterTokens(RAW_S24_OUTER_SEALS_ENCOUNTER).encounter;
export const S24_CONVERGENCE_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S24_CONVERGENCE_CLIMAX_ENCOUNTER).encounter;
