import type { CombatEncounterData } from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  buildThornGateFlipMatTiles,
  buildLostExpeditionsGrandMatTiles,
  buildThreeSchoolsBridgeGrandMatTiles,
  buildHeartOpenRoadColossalMatTiles,
} from './sessionTwentyTwoEncountersTerrain';

/**
 * Act VI · Session 22 Combat Encounters (Level 18 Side · Legendary Interlude)
 * Echoes of the Fallen Pathfinders (Maze of the Open Road)
 *
 * Exact PF2e Remaster XP budgets (Party Level 18):
 * - F1: Moderate 80 XP (L17 Grandmaster [30] + L17 Eldritch Emeritus [30] + L16 World Ender [20]) · 24×32 Standard
 * - F2: Moderate 80 XP 5-Foe Trial (2× L15 Morrigna [15×2] + L16 Vilderavn [20] + 2× L15 Lampad Queen [15×2]) · 30×40 Grand · Bypassable!
 * - F3: Moderate 80 XP (L17 Eseneth [30] + L16 Huge Clockwork Dragon [20] + L17 Kadamel [30]) · 30×40 Grand
 * - F4: Severe 120 XP Climax (L19 Hesperid Queen [60] + L18 Huge Mirage Dragon [40] + L16 Huge Omen Dragon [20]) · 36×48 Colossal
 *
 * Zero Gargantuans across Session 22; 14 total enemies across 6 creature types
 * (Humanoid, Monitor, Fey, Construct, Celestial, Dragon).
 */

const mazeOpenRoadMap = FUTURE_SESSION_BATTLEMAPS.mazeOpenRoadMap;

// 1. FIGHT 1: THE THORN-GATE TRIAL (Level 18 Moderate · 80 XP · 3 Foes · 24×32 Standard)
const RAW_S22_THORN_GATE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s22-thorn-gate-trial',
  title: 'The Thorn-Gate Trial',
  subtitle: 'Maze of the Open Road · Evergreen Entry Arch (Level 18 Moderate · 3 Foes · 24×32 Standard)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Golden mist coils between towering hedges as three living Chronicle echoes step out of carved wayfinder arches to test your right to walk the deeper Maze: **Echo of Selmius Foster** (a peerless martial Grandmaster), **Echo of Arch-Archivist Voth** (an Eldritch Emeritus wielding prismatic wards), and **Echo of Durvin Gest** (a legendary blade-dancer World Ender)!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s22-f1-1', x: 11, y: 8, brightRadiusFt: 45, dimRadiusFt: 90, label: 'Thorn-Gate Wayfinder Beacon' },
  ],
  backgroundMapUrl: mazeOpenRoadMap,
  terrainTiles: buildThornGateFlipMatTiles(),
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
      compendiumId: 'pathfinder-npc-core:iOAX2QVvgaBdGc0B',
      id: 's22-echo-selmius',
      name: 'Echo of Selmius Foster (Grandmaster)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.selmiusFosterEcho,
      spawnX: 11,
      spawnY: 8,
      // Role: 'Elite Martial Echo · Swords School Trialist'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:SlabO2qbzHYS3kA6',
      id: 's22-echo-voth',
      name: 'Echo of Arch-Archivist Voth (Eldritch Emeritus)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.eldritchEmeritus,
      spawnX: 7,
      spawnY: 11,
      // Role: 'Arcane Lore Echo · Spells & Scrolls Trialist'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Vp2PPBttJl1h8iZe',
      id: 's22-echo-durvin',
      name: 'Echo of Durvin Gest (World Ender)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.worldEnderChampion,
      spawnX: 15,
      spawnY: 11,
      // Role: 'Legendary Pathfinder Vanguard · Blade Echo'
    }),
  ],
  flagEffects: [
    {
      flag: 's21_lodge_militia_mobilized',
      description: 'Marcos Farabellus’s Swords-School drills with the mobilized Lodge veterans sharpen your opening cadence (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Wayfinder Echo-Sigils & Maze Amber Shards',
      gpValue: 4800,
      description: 'Crystallized wayfinder tokens dropped by the three Pathfinder echoes once they salute your triumph.',
    },
  ],
};

// 2. FIGHT 2: GALLERY OF LOST EXPEDITIONS (Level 18 Moderate · 80 XP · 5 Foes · 30×40 Grand · Bypassable!)
const RAW_S22_LOST_EXPEDITIONS_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s22-lost-expeditions-gallery',
  title: 'Gallery of Lost Expeditions',
  subtitle: 'Maze of the Open Road · Memorial Hedge Court (Level 18 Moderate · 5 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Beneath marble obelisks engraved with forgotten Lodge expeditions, five planar guardians of the Maze converge to bar unverified trespassers: two stern **Morrigna** psychopomps measuring mortal resolve, a shadowy **Vilderavn** trickster prowling the memorial mist, and two radiant **Lampad Queens** guarding the lanterns of fallen scouts!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s22-f2-1', x: 14, y: 12, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Memorial Flame Lantern' },
    { id: 'ls-s22-f2-2', x: 14, y: 30, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Hedge Court Arch-Lamp' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.lostExpeditionsGalleryMap,
  terrainTiles: buildLostExpeditionsGrandMatTiles(),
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
      compendiumId: 'pathfinder-monster-core:z9jEyLrsoBMmh9qg',
      id: 's22-gallery-morrigna-1',
      name: 'Maze Psychopomp Arbiter (Morrigna)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.morrignaPsychopomp,
      spawnX: 11,
      spawnY: 11,
      // Role: 'Monitor Arbiter · Left Flank'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:z9jEyLrsoBMmh9qg',
      id: 's22-gallery-morrigna-2',
      name: 'Maze Psychopomp Warden (Morrigna)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.morrignaPsychopomp,
      spawnX: 17,
      spawnY: 11,
      // Role: 'Monitor Arbiter · Right Flank'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:NxLQHUMs57TktiZa',
      id: 's22-gallery-vilderavn',
      name: 'Thorn-Crown Trickster (Vilderavn)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.vilderavnFey,
      spawnX: 14,
      spawnY: 8,
      // Role: 'Fey Skirmisher · Center Mist'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:15EHktvYa21dENni',
      id: 's22-gallery-lampad-1',
      name: 'Lantern Keeper of Lost Scouts (Lampad Queen)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.lampadQueen,
      spawnX: 9,
      spawnY: 15,
      // Role: 'Fey Light-Weaver · West Obelisk'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:15EHktvYa21dENni',
      id: 's22-gallery-lampad-2',
      name: 'Lantern Keeper of Deep Vaults (Lampad Queen)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.lampadQueen,
      spawnX: 19,
      spawnY: 15,
      // Role: 'Fey Light-Weaver · East Obelisk'
    }),
  ],
  flagEffects: [
    {
      flag: 's21_vault_of_keys_saved',
      description: 'Carrying the preserved harmonics of the Vault of Keys unsettles the Maze’s memorial guardians (Off-Guard Round 1)!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Silver Chronicle Reliquary Medallions',
      gpValue: 5200,
      description: 'Ancient expeditionary medallions yielded by the memorial court.',
    },
  ],
};

// 3. FIGHT 3: BRIDGE OF THE THREE SCHOOLS (Level 18 Moderate · 80 XP · 3 Foes · 30×40 Grand)
const RAW_S22_THREE_SCHOOLS_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s22-bridge-three-schools',
  title: 'Bridge of the Three Schools',
  subtitle: 'Maze of the Open Road · Starlit Span (Level 18 Moderate · 3 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Spanning an endless starlit chasm toward the Maze’s heart, three planar wardens embody the Society’s ancient triad: a Huge **Clockwork Dragon** of First-Age brass guarding the center arch, an **Eseneth** monitor adjudicating Scrolls discipline on the left, and a radiant **Kadamel** archon testing Swords and Spells resolve on the right!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s22-f3-1', x: 14, y: 12, brightRadiusFt: 50, dimRadiusFt: 100, label: 'Starlit Span Crown-Brazier' },
    { id: 'ls-s22-f3-2', x: 14, y: 30, brightRadiusFt: 40, dimRadiusFt: 80, label: 'Bridge Entry Beacon' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.bridgeThreeSchoolsMap,
  terrainTiles: buildThreeSchoolsBridgeGrandMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:44cDgnq0KY88X70E',
      id: 's22-bridge-clockwork-dragon',
      name: 'First-Age Chronicle Automaton (Clockwork Dragon)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.clockworkDragon,
      spawnX: 13,
      spawnY: 8,
      // Role: 'Huge Construct Guardian · Center Span'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:TOysExbCm3LNzrDl',
      id: 's22-bridge-eseneth',
      name: 'Chronicle Adjudicator (Eseneth)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.esenethMonitor,
      spawnX: 8,
      spawnY: 13,
      // Role: 'Monitor Tactician · Scrolls Flank'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:jDJ5XzsSAMDasITG',
      id: 's22-bridge-kadamel',
      name: 'Dawn-Vow Sentinel (Kadamel)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.kadamelArchon,
      spawnX: 20,
      spawnY: 13,
      // Role: 'Celestial Archon · Swords Flank'
    }),
  ],
  flagEffects: [
    {
      flag: 's22_chronicle_memories_aligned',
      description: 'Harmonizing the echoes of fallen Pathfinders bathes your squad in golden resolve (Blessed +1 attacks for 3 rounds)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    {
      name: 'Astral Brass Gear-Seals & Starlit Platinum',
      gpValue: 6400,
      description: 'Fine clockwork star-charts and celestial coinage awarded as the bridge lowers.',
    },
  ],
};

// 4. FIGHT 4: CLIMAX — HEART OF THE OPEN ROAD (Level 18 Severe · 120 XP · 3 Foes · 36×48 Colossal)
const RAW_S22_HEART_OPEN_ROAD_CLIMAX: CombatEncounterData = {
  id: 'enc-s22-heart-open-road-climax',
  title: 'Climax: Sovereign of the Open Road',
  subtitle: 'Maze of the Open Road · Starlight Sovereign Glade (Level 18 Severe · 3 Foes · 36×48 Colossal)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'At the luminous center of the demiplane, where the Three Resonance Pedestals hover above a mirror of starlight, the **Sovereign of the Open Road**—an immortal **Hesperid Queen** crowned in First-Age light—rises to deliver the final crucible! Sweeping down on either wing are two ancient Chronicle wyrms: a prismatic **Ancient Mirage Dragon** and a silver-eyed **Ancient Omen Dragon**!',
  gridWidth: 36,
  gridHeight: 48,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s22-f4-1', x: 17, y: 12, brightRadiusFt: 60, dimRadiusFt: 120, label: 'Resonance Key Starlight Font' },
    { id: 'ls-s22-f4-2', x: 17, y: 36, brightRadiusFt: 45, dimRadiusFt: 90, label: 'Golden Briar Gateway' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.sovereignOpenRoadClimaxMap,
  terrainTiles: buildHeartOpenRoadColossalMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:dA6UaeIi9wFgBAQO',
      id: 's22-climax-hesperid-queen',
      name: 'Sovereign of the Open Road (Hesperid Queen)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.hesperidQueen,
      spawnX: 17,
      spawnY: 9,
      // Role: 'Maze Sovereign · Mythic Fey Boss'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:uc61UL57ywxLy0q0',
      id: 's22-climax-mirage-dragon',
      name: 'Aureliax, Chronicle Wyrm (Ancient Mirage Dragon)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.mirageDragon,
      spawnX: 10,
      spawnY: 13,
      // Role: 'Huge Arcane Dragon · Illusion Wing'
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:QBu0tRV8nNIFKbLS',
      id: 's22-climax-omen-dragon',
      name: 'Vesperon, Wyrm of Pathways (Ancient Omen Dragon)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.omenDragon,
      spawnX: 23,
      spawnY: 13,
      // Role: 'Huge Occult Dragon · Foresight Wing'
    }),
  ],
  flagEffects: [
    {
      flag: 's22_maze_sigil_unlocked',
      description: 'The aligned Compass of Four Chronicles resonates with your squad’s wayfinders (Blessed +1 attacks for 3 rounds)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's21_planar_wards_prioritized',
      description: 'Sorrina Westyr’s stabilized Absalom planar wards anchor your arrival cleanly, catching the Maze guardians Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Sovereign’s Starlight Laurel & Chronicle Ingots',
      gpValue: 12000,
      description: 'Radiant star-metal tributes bestowed by the Sovereign as the three Resonance Key Pedestals open before you.',
    },
  ],
};

export const S22_THORN_GATE_ENCOUNTER = prepareEncounterTokens(RAW_S22_THORN_GATE_ENCOUNTER).encounter;
export const S22_LOST_EXPEDITIONS_ENCOUNTER = prepareEncounterTokens(RAW_S22_LOST_EXPEDITIONS_ENCOUNTER).encounter;
export const S22_THREE_SCHOOLS_ENCOUNTER = prepareEncounterTokens(RAW_S22_THREE_SCHOOLS_ENCOUNTER).encounter;
export const S22_HEART_OPEN_ROAD_CLIMAX = prepareEncounterTokens(RAW_S22_HEART_OPEN_ROAD_CLIMAX).encounter;
