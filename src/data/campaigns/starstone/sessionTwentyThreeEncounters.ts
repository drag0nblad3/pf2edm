import type { CombatEncounterData } from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  buildAxisGateFlipMatTiles,
  buildAxiomTribunalGrandMatTiles,
  buildProteanRiftSpireGrandMatTiles,
  buildAxisConjunctionClimaxColossalMatTiles,
} from './sessionTwentyThreeEncountersTerrain';

/**
 * Act VI · Session 23 Combat Encounters (Main · Level 18 → 19)
 * The Axis Conjunction (Planar Fold of Axis)
 *
 * Exact PF2e Remaster XP budgets (Party Level 18):
 * - F1: Moderate 80 XP (2× L16 Large Bythos [20×2] + L18 Huge Adamant Sentinel [40]) · 24×32 Standard
 * - F2: Moderate 80 XP 6-Foe Planar Tribunal (2× L15 Large Okenevem [15×2] + 2× L15 Morrigna [15×2] + 2× L14 Tabellia [10×2]) · 30×40 Grand · Bypassable!
 * - F3: Moderate 80 XP (2× L17 Large Keketar [30×2] + L16 Large Bythos [20]) · 30×40 Grand
 * - F4: Severe 120 XP Climax (L19 Tempest Incarnate [60] + L18 Gargantuan Aolaz [40] + L16 Large Bythos [20]) · 36×48 Colossal
 *
 * 1 iconic Gargantuan (Aolaz Axiom Engine); 15 total enemies across 4 creature types
 * (Monitor, Construct, Celestial, Humanoid), including a 6-foe planar tribunal battle.
 */

const axisConjunctionMap = FUTURE_SESSION_BATTLEMAPS.axisConjunctionMap;

// 1. FIGHT 1: THE FRACTURED GATE OF LAW (Level 18 Moderate · 80 XP · 3 Foes · 24×32 Standard)
const RAW_S23_FRACTURED_GATE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s23-fractured-gate-law',
  title: 'The Fractured Gate of Law',
  subtitle: 'Planar Fold of Axis · Entry Causeway (Level 18 Moderate · 3 Foes · 24×32 Standard)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Stepping through Master Sorrina Westyr’s silver rift onto the golden geometry of Axis, alarms ring across the spires! Mistaking your arrival for another Split-Astrolabe incursion, a Huge **Adamant Sentinel** locks down the entry arch while two time-warping **Bythos** aeons sweep in to freeze your squad in stasis!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s23-f1-1', x: 11, y: 8, brightRadiusFt: 50, dimRadiusFt: 100, label: 'Axis Entry Spire Beacon' },
  ],
  backgroundMapUrl: axisConjunctionMap,
  terrainTiles: buildAxisGateFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:w6MKljfQYYaCYsFR',
      id: 's23-gate-adamant-sentinel',
      name: 'Eternal City Bulwark (Adamant Sentinel)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.adamantSentinel,
      spawnX: 10,
      spawnY: 7,
      // Role: 'Huge Construct Tank · Gate Anchor'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
      id: 's23-gate-bythos-1',
      name: 'Temporal Warden (Bythos)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.bythosAeon,
      spawnX: 5,
      spawnY: 11,
      // Role: 'Large Aeon Skirmisher · West Arch'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
      id: 's23-gate-bythos-2',
      name: 'Temporal Arbiter (Bythos)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.bythosAeon,
      spawnX: 16,
      spawnY: 11,
      // Role: 'Large Aeon Skirmisher · East Arch'
    }),
  ],
  flagEffects: [
    {
      flag: 's22_boon_swords_vanguard',
      description: 'Your Aspect of the Swords Resonance Key surges through the planar threshold (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Indestructible Shield',
      gpValue: 24000,
      description: 'Rare high-grade greater reinforcing adamantine shield salvaged from the deactivated Axis Bulwark.',
      equipmentSourceId: 'equipment:SUbYk6B1iPoGyyjh',
    },
  ],
};

// 2. FIGHT 2: THE AXIOM FAULTLINE TRIBUNAL (Level 18 Moderate · 80 XP · 6 Foes · 30×40 Grand · Bypassable!)
const RAW_S23_AXIOM_TRIBUNAL_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s23-axiom-faultline-tribunal',
  title: 'The Axiom Faultline Tribunal',
  subtitle: 'Planar Fold of Axis · Court of Equations (Level 18 Moderate · 6 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Six planar enforcers block the golden amphitheater leading toward the ley-line rift: two towering **Okenevem** archons raising radiant halberds, two masked **Morrigna** psychopomps auditing mortal trespass, and two swift **Tabellia** angels marshaling the tribunal’s perimeter!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s23-f2-1', x: 14, y: 12, brightRadiusFt: 55, dimRadiusFt: 110, label: 'Tribunal Halo Luminary' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.axiomFaultlineTribunalMap,
  terrainTiles: buildAxiomTribunalGrandMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:2P9Kz3QD0tg6Tled',
      id: 's23-tribunal-okenevem-1',
      name: 'Faultline Archon-Bailiff (Okenevem)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.okenevemArchon,
      spawnX: 8,
      spawnY: 9,
      // Role: 'Large Celestial Bruiser · West Dais'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:2P9Kz3QD0tg6Tled',
      id: 's23-tribunal-okenevem-2',
      name: 'Faultline Archon-Marshal (Okenevem)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.okenevemArchon,
      spawnX: 20,
      spawnY: 9,
      // Role: 'Large Celestial Bruiser · East Dais'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:z9jEyLrsoBMmh9qg',
      id: 's23-tribunal-morrigna-1',
      name: 'Ley-Audit Psychopomp (Morrigna)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.morrignaPsychopomp,
      spawnX: 12,
      spawnY: 13,
      // Role: 'Monitor Controller · Center-West'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:z9jEyLrsoBMmh9qg',
      id: 's23-tribunal-morrigna-2',
      name: 'Edict Psychopomp (Morrigna)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.morrignaPsychopomp,
      spawnX: 17,
      spawnY: 13,
      // Role: 'Monitor Controller · Center-East'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H8Xq9hZP5bEEI3Hf',
      id: 's23-tribunal-tabellia-1',
      name: 'Tribunal Courier-Angel (Tabellia)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.tabelliaAngel,
      spawnX: 7,
      spawnY: 15,
      // Role: 'Celestial Flanker · West Colonnade'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H8Xq9hZP5bEEI3Hf',
      id: 's23-tribunal-tabellia-2',
      name: 'Tribunal Herald-Angel (Tabellia)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.tabelliaAngel,
      spawnX: 22,
      spawnY: 15,
      // Role: 'Celestial Flanker · East Colonnade'
    }),
  ],
  flagEffects: [
    {
      flag: 's21_planar_wards_prioritized',
      description: 'Skyreach’s prioritized Axis wards invert the Tribunal’s opening alert matrix (enemies Off-Guard Round 1)!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Platinum Law-Seals & Axiomite Lens Prisms',
      gpValue: 6800,
      description: 'Planar jurisdiction seals surrendered once the Tribunal yields the causeway.',
    },
  ],
};

// 3. FIGHT 3: THE PROTEAN RIFT-SPIRE (Level 18 Moderate · 80 XP · 3 Foes · 30×40 Grand)
const RAW_S23_PROTEAN_RIFT_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s23-protean-rift-spire',
  title: 'The Protean Rift-Spire',
  subtitle: 'Planar Fold of Axis · Entropy Tear (Level 18 Moderate · 3 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Where the Cabal’s Starstone harmonics tore Axis’s mathematical perfection wide open, chaotic Maelstrom coils spill through the spire! Two iridescent **Keketar** protean chorus-lords weave wild entropy around a corrupted **Bythos** aeon trying to sever the stabilization bridge!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s23-f3-1', x: 14, y: 12, brightRadiusFt: 40, dimRadiusFt: 80, label: 'Fractured Ley-Spire Core' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.proteanRiftSpireMap,
  terrainTiles: buildProteanRiftSpireGrandMatTiles(),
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
      compendiumId: 'pathfinder-monster-core:z1TEwL0plpK4l2uf',
      id: 's23-rift-keketar-1',
      name: 'Chorus-Lord of Fractured Law (Keketar)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.keketarProtean,
      spawnX: 8,
      spawnY: 10,
      // Role: 'Large Protean Spellcaster · West Rift'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:z1TEwL0plpK4l2uf',
      id: 's23-rift-keketar-2',
      name: 'Entropy Weaver (Keketar)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.keketarProtean,
      spawnX: 19,
      spawnY: 10,
      // Role: 'Large Protean Spellcaster · East Rift'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
      id: 's23-rift-bythos',
      name: 'Desynchronized Aeon (Bythos)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.bythosAeon,
      spawnX: 14,
      spawnY: 7,
      // Role: 'Large Aeon Anchor-Breaker · Center'
    }),
  ],
  flagEffects: [
    {
      flag: 's22_boon_spells_aegis',
      description: 'Your Aspect of the Spells Harmonic Aegis turns the protean storm into radiant focus (Blessed +1 attacks for 3 rounds)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    {
      name: 'Hero’s Plate (Greater)',
      gpValue: 22500,
      description: 'Rare +2 greater resilient full plate etched with golden heroic triumphs, recovered from a fallen Axis vanguard vault.',
      equipmentSourceId: 'equipment:ziESwPW9EostyeQn',
    },
  ],
};

// 4. FIGHT 4: CLIMAX — THE LEY-LINE CONJUNCTION CORE (Level 18 Severe · 120 XP · 3 Foes · 36×48 Colossal · 1 Gargantuan)
const RAW_S23_AXIS_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s23-axis-conjunction-climax',
  title: 'Climax: The Ley-Line Conjunction Core',
  subtitle: 'Planar Fold of Axis · First-Age Equation Chamber (Level 18 Severe · 3 Foes · 36×48 Colossal)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Arcs of blinding Starstone lightning lash across a colossal brass observatory suspended over the Eternal City! Directing the ley-line hijack stands **Rift-Architect Orlann**—a storm-wreathed **Tempest Incarnate**—protected by a towering Gargantuan **Aolaz** Axiom Engine hijacked from Axis’s core and a ruthless **Bythos** temporal executioner!',
  gridWidth: 36,
  gridHeight: 48,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s23-f4-1', x: 17, y: 12, brightRadiusFt: 65, dimRadiusFt: 130, label: 'Starstone Conjunction Matrix' },
    { id: 'ls-s23-f4-2', x: 17, y: 36, brightRadiusFt: 45, dimRadiusFt: 90, label: 'Observatory Portal Arch' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.leylineConjunctionCoreMap,
  terrainTiles: buildAxisConjunctionClimaxColossalMatTiles(),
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
      compendiumId: 'pathfinder-npc-core:rxBaSTbWJflJPfz5',
      id: 's23-climax-rift-architect',
      name: 'Rift-Architect Orlann (Tempest Incarnate)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.tempestIncarnate,
      spawnX: 17,
      spawnY: 7,
      // Role: 'Cabal Storm-Mage Boss · Conjunction Controller'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:KdW5UeZSqeTZZlo5',
      id: 's23-climax-aolaz-engine',
      name: 'Hijacked Axiom Colossus (Aolaz)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.aolazColossus,
      spawnX: 15,
      spawnY: 11,
      // Role: 'Gargantuan Construct Engine · Ley-Line Shield'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
      id: 's23-climax-bythos-guard',
      name: 'Conjunction Temporal Guard (Bythos)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.bythosAeon,
      spawnX: 22,
      spawnY: 12,
      // Role: 'Large Aeon Escort · East Conduit'
    }),
  ],
  flagEffects: [
    {
      flag: 's23_stabilizer_pylons_tuned',
      description: 'Your calibrated Axiomite Equation Wheel strips the Gargantuan Aolaz Axiom Engine’s construct resistances!',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 's22_boon_swords_vanguard',
      description: 'Aspect of the Swords illuminates your blades across the Conjunction Core (Blessed +1 attacks for 3 rounds)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's22_boon_scrolls_foresight',
      description: 'Aspect of the Scrolls predicts Orlann’s opening ley-arc sequence, catching the Conjunction defenders Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Axis Stabilization Anchors & Starstone Conduit Rods',
      gpValue: 18000,
      description: 'Three planar stabilization anchors essential to survive the Starstone Chasm, plus high-grade platinum relays.',
    },
  ],
};

export const S23_FRACTURED_GATE_ENCOUNTER = prepareEncounterTokens(RAW_S23_FRACTURED_GATE_ENCOUNTER).encounter;
export const S23_AXIOM_TRIBUNAL_ENCOUNTER = prepareEncounterTokens(RAW_S23_AXIOM_TRIBUNAL_ENCOUNTER).encounter;
export const S23_PROTEAN_RIFT_ENCOUNTER = prepareEncounterTokens(RAW_S23_PROTEAN_RIFT_ENCOUNTER).encounter;
export const S23_AXIS_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S23_AXIS_CLIMAX_ENCOUNTER).encounter;
