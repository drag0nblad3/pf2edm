import type { CombatEncounterData } from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  buildShatteredStairwellGrandMatTiles,
  buildRealityAnchorGrandMatTiles,
  buildMirrorVaultGrandMatTiles,
  buildAscendedChampionsColossalMatTiles,
} from './sessionTwentyFiveEncountersTerrain';

/**
 * Act VII · Session 25 Combat Encounters (Level 20 Capstone · Part 1)
 * Descent into the Starstone Echo (Absalom · Starstone Chasm & Sub-Cathedral)
 *
 * Exact PF2e Remaster XP budgets (Party Level 20):
 * - F1: Moderate 80 XP (L19 Tempest Incarnate [30] + L20 Large Vrolikai [40] + L16 Large Bythos [10]) · 30×40 Grand
 * - F2: Moderate 80 XP 6-Foe Anchor Wave (2× L17 Deimavigga [15×2] + 2× L17 Large Keketar [15×2] + 2× L16 World Ender [10×2]) · 30×40 Grand · Bypassable!
 * - F3: Moderate 80 XP (L20 Izfiitar [40] + L18 Huge Adamant Sentinel [20] + L18 Katpaskir [20]) · 30×40 Grand
 * - F4: Severe 120 XP Climax (L21 Grim Reaper [60] + L20 Large Pleroma [40] + L18 Enchanting Ritualist [20]) · 36×48 Colossal
 *
 * Zero Gargantuans across Session 25 (reserving the Gargantuan spotlight for Session 26's Level 23 Danava Titan);
 * 15 total enemies across 5 creature types (Humanoid, Fiend, Monitor, Construct, Undead).
 */

const starstoneChasmMap = FUTURE_SESSION_BATTLEMAPS.starstoneChasmMap;

// 1. FIGHT 1: THE SHATTERED STAIRWELL (Level 20 Moderate · 80 XP · 3 Foes · 30×40 Grand)
const RAW_S25_SHATTERED_STAIRWELL_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s25-shattered-stairwell',
  title: 'The Shattered Stairwell',
  subtitle: 'Absalom · Starstone Chasm Upper Descent (Level 20 Moderate · 3 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Inverted marble flights spiral downward into blazing Starstone brilliance! Guarding the Chasm’s first breach-landing are a storm-calling **Tempest Incarnate**, a four-armed **Vrolikai** assassin demon wielding black-flame daggers, and a temporal **Bythos** aeon warping the falling debris around them!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s25-f1-1', x: 14, y: 12, brightRadiusFt: 60, dimRadiusFt: 120, label: 'Starstone Chasm Zenith Glow' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.shatteredStairwellMap,
  terrainTiles: buildShatteredStairwellGrandMatTiles(),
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
      compendiumId: 'pathfinder-npc-core:rxBaSTbWJflJPfz5',
      id: 's25-stair-tempest',
      name: 'Chasm Storm-Commander (Tempest Incarnate)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.tempestIncarnate,
      spawnX: 14,
      spawnY: 8, // Cabal Storm-Caster · Landing Center
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:iy5XBb2u4BOVxjtz',
      id: 's25-stair-vrolikai',
      name: 'Starstone Rift-Stalker (Vrolikai)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.vrolikaiDemon,
      spawnX: 8,
      spawnY: 11, // Level 20 Demon Skirmisher · West Arch
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
      id: 's25-stair-bythos',
      name: 'Inverted Time-Warden (Bythos)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.bythosAeon,
      spawnX: 20,
      spawnY: 11, // Large Aeon Support · East Arch
    }),
  ],
  flagEffects: [
    {
      flag: 's24_vanguard_assault_chosen',
      description: 'Your Spearhead Vanguard Descent catches the Chasm defenders on their heels (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's24_harmonic_infiltration_chosen',
      description: 'Your Harmonic Ley-Line Insertion phases in right behind the stairwell ambushers (enemies Off-Guard Round 1)!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Sky Hammer',
      gpValue: 70000,
      description: 'Rare Level 20 storm-forged mythic warhammer dropped by the Chasm Storm-Commander.',
      equipmentSourceId: 'equipment:ANvbi1zKF1So8bON',
    },
  ],
};

// 2. FIGHT 2: THE FIRST REALITY ANCHOR (Level 20 Moderate · 80 XP · 6 Foes · 30×40 Grand · Bypassable!)
const RAW_S25_REALITY_ANCHOR_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s25-reality-anchor-wave',
  title: 'The First Reality Anchor',
  subtitle: 'Absalom · Sub-Cathedral Gravity Hall (Level 20 Moderate · 6 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Six planar wardens lock shields around a spinning reality-anchor obelisk beneath the Cathedral: two scheming **Deimavigga** devils, two entropy-weaving **Keketar** proteans, and two fanatical **World Ender** executioners sworn to die before the Anchor falls!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s25-f2-1', x: 14, y: 12, brightRadiusFt: 55, dimRadiusFt: 110, label: 'First Reality Anchor Core' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.realityAnchorObeliskMap,
  terrainTiles: buildRealityAnchorGrandMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:rxeSI37OvsSoXvYf',
      id: 's25-anchor-deimavigga-1',
      name: 'Anchor Pact-Binder (Deimavigga)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.deimaviggaDevil,
      spawnX: 12,
      spawnY: 13, // Diabolic Caster · Center-West
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:rxeSI37OvsSoXvYf',
      id: 's25-anchor-deimavigga-2',
      name: 'Anchor Seal-Weaver (Deimavigga)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.deimaviggaDevil,
      spawnX: 17,
      spawnY: 13, // Diabolic Caster · Center-East
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:z1TEwL0plpK4l2uf',
      id: 's25-anchor-keketar-1',
      name: 'Chasm Chorus-Lord (Keketar)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.keketarProtean,
      spawnX: 8,
      spawnY: 9, // Large Protean Controller · West Flank
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:z1TEwL0plpK4l2uf',
      id: 's25-anchor-keketar-2',
      name: 'Gravity Unraveler (Keketar)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.keketarProtean,
      spawnX: 20,
      spawnY: 9, // Large Protean Controller · East Flank
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Vp2PPBttJl1h8iZe',
      id: 's25-anchor-world-ender-1',
      name: 'Sub-Cathedral Zealot (World Ender)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.worldEnderChampion,
      spawnX: 7,
      spawnY: 15, // Martial Striker · West Pillar
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Vp2PPBttJl1h8iZe',
      id: 's25-anchor-world-ender-2',
      name: 'Sub-Cathedral Blade-Guard (World Ender)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.worldEnderChampion,
      spawnX: 22,
      spawnY: 15, // Martial Striker · East Pillar
    }),
  ],
  flagEffects: [
    {
      flag: 's23_axis_truce_forged',
      description: 'Axis’s lawful planar reinforcement sends a stabilizing shockwave through the hall, catching the six-foe Anchor Guard Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Starstone Anchor Shards & Sub-Cathedral Platinum',
      gpValue: 18000,
      description: 'Crystallized First-Age resonance cores harvested from the shattered Reality Anchor.',
    },
  ],
};

// 3. FIGHT 3: THE SUB-CATHEDRAL MIRROR VAULT (Level 20 Moderate · 80 XP · 3 Foes · 30×40 Grand)
const RAW_S25_MIRROR_VAULT_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s25-subcathedral-mirror-vault',
  title: 'The Sub-Cathedral Mirror Vault',
  subtitle: 'Absalom · Hall of Broken Reflections (Level 20 Moderate · 3 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Endless silver mirrors reflect alternate timelines where Earthfall never ended! Emerging from the fractured glass are a cosmic Level 20 **Izfiitar** protean shapeshifter, a Huge **Adamant Sentinel** rebuilt from Starstone ore, and a savage **Katpaskir** abyssal warden!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s25-f3-1', x: 14, y: 12, brightRadiusFt: 45, dimRadiusFt: 90, label: 'Mirror Vault Refraction Prism' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.subcathedralMirrorVaultMap,
  terrainTiles: buildMirrorVaultGrandMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:TbkQnciNLvcWCrxo',
      id: 's25-mirror-izfiitar',
      name: 'Lord of Unwritten Timelines (Izfiitar)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.izfiitarProtean,
      spawnX: 14,
      spawnY: 8, // Level 20 Protean Boss · Center Mirror
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:w6MKljfQYYaCYsFR',
      id: 's25-mirror-adamant-sentinel',
      name: 'Starstone-Forged Bulwark (Adamant Sentinel)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.adamantSentinel,
      spawnX: 7,
      spawnY: 10, // Huge Construct Tank · West Mirror
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:TbkLKyfQI6hBwaVo',
      id: 's25-mirror-katpaskir',
      name: 'Glass-Shard Executioner (Katpaskir)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.katpaskirDemon,
      spawnX: 21,
      spawnY: 11, // Abyssal Striker · East Mirror
    }),
  ],
  flagEffects: [
    {
      flag: 's23_axis_anchors_seized',
      description: 'Your overcharged Axis stabilization crystals disrupt the Starstone-Forged Adamant Sentinel’s construct resistances!',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 's22_boon_spells_aegis',
      description: 'Your Aspect of the Spells Staff of Providence turns the Vault’s mirror-glare into golden foresight (Blessed +1 attacks for 3 rounds)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    {
      name: 'Monolith Mantle (Greater)',
      gpValue: 68000,
      description: 'Rare Level 20 First-Age stone-and-starlight mantle safeguarded inside the Mirror Vault.',
      equipmentSourceId: 'equipment:02tDGgtZMH2zmmJ0',
    },
  ],
};

// 4. FIGHT 4: CLIMAX — THE CABAL'S ASCENDED CHAMPIONS (Level 20 Severe · 120 XP · 3 Foes · 36×48 Colossal · 0 Gargantuans)
const RAW_S25_ASCENDED_CHAMPIONS_CLIMAX: CombatEncounterData = {
  id: 'enc-s25-ascended-champions-climax',
  title: 'Climax: The Cabal’s Ascended Champions',
  subtitle: 'Absalom · Threshold of the Harmonic Nexus (Level 20 Severe · 3 Foes · 36×48 Colossal)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Before the towering golden doors of the **First Age Harmonic Nexus**, three terrifying champions bar the final step of your campaign: **The Pale Arbiter of Earthfall** (a Level 21 **Grim Reaper** cloaked in void-fire), a corrupted Level 20 **Pleroma** aeon weeping dark matter and creation-light, and **Grand Veil-Cantor Seraphine** (an **Enchanting Ritualist** weaving the Cabal’s final symphony)!',
  gridWidth: 36,
  gridHeight: 48,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s25-f4-1', x: 17, y: 10, brightRadiusFt: 70, dimRadiusFt: 140, label: 'First Age Nexus Golden Threshold' },
    { id: 'ls-s25-f4-2', x: 17, y: 36, brightRadiusFt: 45, dimRadiusFt: 90, label: 'Sub-Cathedral Sanctum Arch' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.ascendedChampionsClimaxMap,
  terrainTiles: buildAscendedChampionsColossalMatTiles(),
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
      compendiumId: 'pathfinder-monster-core:kKFfigxrJ2vbJazp',
      id: 's25-climax-grim-reaper',
      name: 'The Pale Arbiter of Earthfall (Grim Reaper)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.grimReaper,
      spawnX: 17,
      spawnY: 9, // Level 21 Mythic Undead Boss · Nexus Threshold
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:HLM55InRGOAUkqoH',
      id: 's25-climax-pleroma',
      name: 'Corrupted Starstone Equator (Pleroma)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.pleromaAeon,
      spawnX: 10,
      spawnY: 13, // Level 20 Large Aeon · Creation & Oblivion
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:ZlA2Cp5e62nE16gD',
      id: 's25-climax-veil-cantor',
      name: 'Grand Veil-Cantor Seraphine (Enchanting Ritualist)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.melisandreVex,
      spawnX: 24,
      spawnY: 13, // Cabal Choir-Mistress · Occult Controller
    }),
  ],
  flagEffects: [
    {
      flag: 's25_reality_anchors_dismantled',
      description: 'Dismantling the Three-Anchor Harmonic Loom floods the Nexus doors with golden clarity (Blessed +1 attacks for 3 rounds)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's18_failsafe_codex_recovered',
      description: 'Broadcasting the Pre-Earthfall Architects’ Failsafe Codex disrupts Seraphine’s opening symphony (enemies Off-Guard Round 1)!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Timeflaying Blade',
      gpValue: 68000,
      description: 'Rare Level 20 mythic two-handed blade severed from the Pale Arbiter’s temporal shroud as the Nexus doors unseal.',
      equipmentSourceId: 'equipment:8MD6Fwjjgb9cMXQb',
    },
  ],
};

export const S25_SHATTERED_STAIRWELL_ENCOUNTER = prepareEncounterTokens(RAW_S25_SHATTERED_STAIRWELL_ENCOUNTER).encounter;
export const S25_REALITY_ANCHOR_ENCOUNTER = prepareEncounterTokens(RAW_S25_REALITY_ANCHOR_ENCOUNTER).encounter;
export const S25_MIRROR_VAULT_ENCOUNTER = prepareEncounterTokens(RAW_S25_MIRROR_VAULT_ENCOUNTER).encounter;
export const S25_ASCENDED_CHAMPIONS_CLIMAX = prepareEncounterTokens(RAW_S25_ASCENDED_CHAMPIONS_CLIMAX).encounter;
