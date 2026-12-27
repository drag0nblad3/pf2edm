import type { CombatEncounterData } from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  buildRadiantChoirGrandMatTiles,
  buildStarlightGalleryGrandMatTiles,
  buildMastermindSanctumGrandMatTiles,
  buildHarmonicNexusFinaleColossalMatTiles,
} from './sessionTwentySixEncountersTerrain';

/**
 * Act VII · Session 26 Combat Encounters (GRAND CAMPAIGN FINALE · Level 20)
 * Crown of the First Age (Absalom · The First Age Harmonic Nexus)
 *
 * Exact PF2e Remaster XP budgets (Party Level 20):
 * - F1: Moderate 80 XP (L20 Large Norn [40] + L18 Enchanting Ritualist [20] + L18 Huge Adamant Sentinel [20]) · 30×40 Grand
 * - F2: Moderate 80 XP 5-Foe Choir (2× L17 Eseneth [15×2] + L18 Huge Skulltaker [20] + 2× L17 Large Phasmadaemon [15×2]) · 30×40 Grand · Bypassable!
 * - F3: Severe 120 XP (L20 Huge Kimenhul [40] + L20 Large Nessari [40] + L20 Huge Yamaraj [40]) · 30×40 Grand
 * - F4: EXTREME 160 XP GRAND FINALE — OPTION 1 (L23 Gargantuan Danava Titan [120] + 2× L16 Large Bythos [10×2] + 2× L16 Thousand Thieves [10×2]) · 36×48 Colossal
 *
 * 1 unforgettable Gargantuan (the Level 23 Danava Titan final boss); 16 total enemies across 7 creature types
 * (Fey, Humanoid, Construct, Monitor, Undead, Fiend, Aberration).
 */

const starstoneNexusMap = FUTURE_SESSION_BATTLEMAPS.starstoneNexusMap;

// 1. FIGHT 1: THE RADIANT CHOIR THRESHOLD (Level 20 Moderate · 80 XP · 3 Foes · 30×40 Grand)
const RAW_S26_RADIANT_CHOIR_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s26-radiant-choir-threshold',
  title: 'The Radiant Choir Threshold',
  subtitle: 'First Age Harmonic Nexus · Outer Chime Hall (Level 20 Moderate · 3 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'The golden doors part onto a blinding chamber of floating azlanti chime-towers! Cutting the threads of mortal fate at the threshold stands a towering Level 20 **Norn** bound by First-Age oaths, backed by an **Enchanting Ritualist** choir-cantor and a Huge **Adamant Sentinel** forged of celestial alloy!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s26-f1-1', x: 14, y: 10, brightRadiusFt: 65, dimRadiusFt: 130, label: 'First Age Harmonium Sun-Bell' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.radiantChoirThresholdMap,
  terrainTiles: buildRadiantChoirGrandMatTiles(),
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
      compendiumId: 'pathfinder-monster-core:8w0LwQHkip8nzFo0',
      id: 's26-choir-norn',
      name: 'First-Age Fate-Weaver (Norn)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.nornWeaver,
      spawnX: 14,
      spawnY: 8, // Level 20 Fey Fate-Controller · Center
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:w6MKljfQYYaCYsFR',
      id: 's26-choir-adamant-sentinel',
      name: 'Harmonium Aegis-Colossus (Adamant Sentinel)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.adamantSentinel,
      spawnX: 7,
      spawnY: 10, // Huge Construct Tank · West Chime
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:ZlA2Cp5e62nE16gD',
      id: 's26-choir-ritualist',
      name: 'Nexus Cantor-Adept (Enchanting Ritualist)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.melisandreVex,
      spawnX: 21,
      spawnY: 11, // Occult Harmonic Caster · East Chime
    }),
  ],
  flagEffects: [
    {
      flag: 's25_subcathedral_secured',
      description: 'Securing the Sub-Cathedral Sanctuary gives your squad complete command of the threshold (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's22_boon_scrolls_foresight',
      description: 'Your Aspect of the Scrolls Reflecting Shield rebounds the Nexus’s maintenance cadence, stripping construct resistances from the Adamant Sentinel!',
      effectType: 'remove_construct_resistance',
    },
  ],
  lootDrops: [
    {
      name: 'Chromatic Robe (Greater)',
      gpValue: 65000,
      description: 'Rare Level 20 mythic prismatic raiment released from the Choir’s golden reliquary.',
      equipmentSourceId: 'equipment:MoL5LLA4Cuxz27h7',
    },
  ],
};

// 2. FIGHT 2: THE SINGING STARLIGHT GALLERY (Level 20 Moderate · 80 XP · 5 Foes · 30×40 Grand · Bypassable!)
const RAW_S26_STARLIGHT_GALLERY_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s26-singing-starlight-gallery',
  title: 'The Singing Starlight Gallery',
  subtitle: 'First Age Harmonic Nexus · Acoustic Colonnade (Level 20 Moderate · 5 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Five planar horrors harmonize with the colossal starlight organ pipes blocking the sanctum approach: a Huge bone-forged **Skulltaker**, two ruthless **Eseneth** monitors, and two nightmare-weaving **Phasmadaemons**!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s26-f2-1', x: 14, y: 12, brightRadiusFt: 50, dimRadiusFt: 100, label: 'Starlight Organ Crown-Arc' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.singingStarlightGalleryMap,
  terrainTiles: buildStarlightGalleryGrandMatTiles(),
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
      id: 's26-gallery-skulltaker',
      name: 'Gallery Ossuary Titan-Guard (Skulltaker)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.skulltakerJuggernaut,
      spawnX: 13,
      spawnY: 8, // Huge Undead Juggernaut · Center Organ
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:kqbvkWsmrnlziWNp',
      id: 's26-gallery-phasma-1',
      name: 'Choir Terror-Weaver (Phasmadaemon)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.phasmadaemon,
      spawnX: 7,
      spawnY: 11, // Large Daemon Controller · West Pipe
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:kqbvkWsmrnlziWNp',
      id: 's26-gallery-phasma-2',
      name: 'Choir Dread-Singer (Phasmadaemon)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.phasmadaemon,
      spawnX: 21,
      spawnY: 11, // Large Daemon Controller · East Pipe
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:TOysExbCm3LNzrDl',
      id: 's26-gallery-eseneth-1',
      name: 'Bound Resonance Sentinel (Eseneth)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.esenethMonitor,
      spawnX: 11,
      spawnY: 15, // Monitor Skirmisher · Left Nave
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:TOysExbCm3LNzrDl',
      id: 's26-gallery-eseneth-2',
      name: 'Bound Resonance Warden (Eseneth)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.esenethMonitor,
      spawnX: 18,
      spawnY: 15, // Monitor Skirmisher · Right Nave
    }),
  ],
  flagEffects: [
    {
      flag: 's23_planar_anchors_secured',
      description: 'Your Axis Stabilization Anchors dampen the gallery’s acoustic feedback, catching all five Choir horrors Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Starlight Organ Resonators & Azlanti Platinum',
      gpValue: 22000,
      description: 'Pre-Earthfall tuning crystals recovered once the Singing Gallery falls silent.',
    },
  ],
};

// 3. FIGHT 3: THE VEILED MASTERMIND'S INNER SANCTUM (Level 20 Severe · 120 XP · 3 Foes · 30×40 Grand)
const RAW_S26_MASTERMIND_SANCTUM_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s26-veiled-mastermind-sanctum',
  title: 'The Veiled Mastermind’s Inner Sanctum',
  subtitle: 'First Age Harmonic Nexus · Split-Astrolabe Throne (Level 20 Severe · 3 Foes · 30×40 Grand)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Beneath a colossal spinning Split-Astrolabe hovering before the Starstone Core, the Veiled Mastermind drops all disguise and unleashes their supreme Level 20 cabal triad: **The Avatar of the Veiled Mastermind** (a nightmare Level 20 **Kimenhul** sahkil), a horned **Nessari** arch-devil pact-keeper, and a bound Level 20 **Yamaraj** dragon-psychopomp forced to guard the Core!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s26-f3-1', x: 14, y: 10, brightRadiusFt: 60, dimRadiusFt: 120, label: 'Spinning Split-Astrolabe Crown' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.veiledMastermindSanctumMap,
  terrainTiles: buildMastermindSanctumGrandMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:dl5JB5ZgKPcbKEMw',
      id: 's26-sanctum-kimenhul',
      name: 'Avatar of the Veiled Mastermind (Kimenhul)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.kimenhulMastermind,
      spawnX: 13,
      spawnY: 7, // Level 20 Huge Fiend Boss · Mastermind Avatar
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:00uNOPsU5VognIcB',
      id: 's26-sanctum-yamaraj',
      name: 'Bound Judge of Earthfall (Yamaraj)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.yamarajPsychopomp,
      spawnX: 7,
      spawnY: 12, // Level 20 Huge Monitor · West Spire
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:BlTEvlCUKPOfBYMR',
      id: 's26-sanctum-nessari',
      name: 'Infernal Astrolabe-Keeper (Nessari)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.nessariDevil,
      spawnX: 20,
      spawnY: 12, // Level 20 Large Devil · East Spire
    }),
  ],
  flagEffects: [
    {
      flag: 's26_first_age_crown_attuned',
      description: 'Attuning the Crown of Seven Stars bathes your squad in luminous Starstone clarity (Blessed +1 attacks for 3 rounds)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    {
      name: 'Temperbrand',
      gpValue: 70000,
      description: 'Unique Level 20 +3 major striking greater flaming grievous mythic weapon claimed as the Mastermind’s sanctum shatters.',
      equipmentSourceId: 'equipment:596xrLHt1Sx0p7Pm',
    },
  ],
};

// 4. FIGHT 4: GRAND CAMPAIGN FINALE — OPTION 1 (Level 20 EXTREME · 160 XP · L23 Danava Titan + 4 Attendants · 36×48 Colossal)
const RAW_S26_CROWN_FINALE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s26-crown-first-age-finale',
  title: 'Grand Finale: The Awakened First Age Echo',
  subtitle: 'Heart of the Starstone Nexus · Crown of the First Age (Level 20 Extreme · 160 XP · 5 Foes · 36×48 Colossal)',
  severity: 'Extreme',
  xpReward: 160,
  description:
    'With the Veiled Mastermind’s dying scream, the **Crown of the First Age** blazes like a newborn sun—awakening the ancient, colossal **First Age Echo** itself! Towering above the starlight dais rises a mythic **Level 23 Danava Titan** woven from pre-Earthfall majesty and Starstone thunder, attended by **two temporal Bythos aeons** anchoring the Nexus’s time-streams and **two living Thousand Thieves aberration swarms** crystallized from ten thousand years of broken Starstone seekers! Every ally, relic, and Resonance Key you forged from Session 1 to Session 26 ignites at your side for the final battle of Golarion!',
  gridWidth: 36,
  gridHeight: 48,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s26-f4-1', x: 17, y: 10, brightRadiusFt: 90, dimRadiusFt: 180, label: 'The Crown of the First Age' },
    { id: 'ls-s26-f4-2', x: 17, y: 36, brightRadiusFt: 50, dimRadiusFt: 100, label: 'Pathfinder Alliance Portal Flare' },
  ],
  backgroundMapUrl: starstoneNexusMap,
  terrainTiles: buildHarmonicNexusFinaleColossalMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:l3ULL4wKnaoOZ51P',
      id: 's26-finale-danava-titan',
      name: 'The Awakened First Age Echo (Danava Titan)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.danavaTitan,
      spawnX: 16,
      spawnY: 8, // Level 23 Gargantuan Mythic Final Boss · 120 XP
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
      id: 's26-finale-bythos-1',
      name: 'First-Age Time Anchor (Bythos)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.bythosAeon,
      spawnX: 9,
      spawnY: 12, // Large Temporal Attendant · West Conduit (10 XP)
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
      id: 's26-finale-bythos-2',
      name: 'First-Age Chrono Anchor (Bythos)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.bythosAeon,
      spawnX: 25,
      spawnY: 12, // Large Temporal Attendant · East Conduit (10 XP)
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:aUiKAYpDgBWhGLFz',
      id: 's26-finale-echo-swarm-1',
      name: 'Starstone Echo-Swarm (Thousand Thieves)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.echoSwarm,
      spawnX: 12,
      spawnY: 16, // Aberration Swarm Attendant · Left Dais (10 XP)
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:aUiKAYpDgBWhGLFz',
      id: 's26-finale-echo-swarm-2',
      name: 'Starstone Memory-Swarm (Thousand Thieves)',
      portraitUrl: FULLBODY_TOKEN_ASSETS.echoSwarm,
      spawnX: 23,
      spawnY: 16, // Aberration Swarm Attendant · Right Dais (10 XP)
      conditionalFlag: 's26_starstone_chord_mastered',
      spawnOnlyIfFlag: false,
    }),
  ],
  flagEffects: [
    {
      flag: 's22_boon_swords_vanguard',
      description: 'Aspect of the Swords (Blade of Four Energies) surges ahead of the Titan’s first thunderclap (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's22_boon_scrolls_foresight',
      description: 'Aspect of the Scrolls (Reflecting Shield) mirrors the First Age Echo’s ancient blind-spots (all 5 enemies Off-Guard Round 1)!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's22_boon_spells_aegis',
      description: 'Aspect of the Spells (Staff of Providence) turns the Crown’s blinding radiance into golden foresight (Blessed +1 attacks for 3 rounds)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's26_first_age_crown_attuned',
      description: 'The attuned Crown of Seven Stars resonates with your wayfinders (Blessed +1 attacks for 3 rounds)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's25_reality_anchors_dismantled',
      description: 'Dismantling the Sub-Cathedral Reality Anchors destabilizes the Echo’s awakening (all 5 enemies Off-Guard Round 1)!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Staff of Arcane Might (Major)',
      gpValue: 90000,
      description: 'Rare Level 20 legendary staff crystallized from the quieted heart of the First Age Harmonic Nexus.',
      equipmentSourceId: 'equipment:w2AxS7q8bjh77pp2',
    },
  ],
};

export const S26_RADIANT_CHOIR_ENCOUNTER = prepareEncounterTokens(RAW_S26_RADIANT_CHOIR_ENCOUNTER).encounter;
export const S26_STARLIGHT_GALLERY_ENCOUNTER = prepareEncounterTokens(RAW_S26_STARLIGHT_GALLERY_ENCOUNTER).encounter;
export const S26_MASTERMIND_SANCTUM_ENCOUNTER = prepareEncounterTokens(RAW_S26_MASTERMIND_SANCTUM_ENCOUNTER).encounter;
export const S26_CROWN_FINALE_ENCOUNTER = prepareEncounterTokens(RAW_S26_CROWN_FINALE_ENCOUNTER).encounter;
