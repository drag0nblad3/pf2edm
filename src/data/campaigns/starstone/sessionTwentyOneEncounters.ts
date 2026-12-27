import type { CombatEncounterData } from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  buildSkyreachCourtyardFlipMatTiles,
  buildSiphonTunnelGrandMatTiles,
  buildReliquaryStepsGrandMatTiles,
  buildVaultOfKeysClimaxColossalMatTiles,
} from './sessionTwentyOneEncountersTerrain';

/**
 * Act VI · Session 21 Combat Encounters (Level 17 → 18)
 * Siege of the Vault of Keys
 *
 * Exact PF2e Remaster XP budgets (Party Level 17):
 * - F1: Moderate 80 XP (L17 Grandmaster [40] + 2× L15 Seraptis [20×2]) · 24×32 Standard
 * - F2: Moderate 80 XP (L15 Huge Sykever [20] + L16 Large Astradaemon [30] + L16 Lesser Death [30]) · 30×40 Grand · Bypassable!
 * - F3: Moderate 80 XP 6-Foe Siege Wave (2× L14 Siegebreaker [15×2] + 2× L14 Curse Monger [15×2] + 2× L13 Large Iron Warden [10×2]) · 30×40 Grand
 * - F4: Severe 120 XP Climax (L18 Enchanting Ritualist [60] + L17 Huge Conspirator Dragon [40] + L15 Graveknight Champion [20]) · 36×48 Colossal
 *
 * Zero Gargantuans across Session 21; 5 creature types (Humanoid, Fiend, Undead, Construct, Dragon);
 * 15 total enemies including a 6-foe siege wave.
 */

const vaultOfKeysMap = FUTURE_SESSION_BATTLEMAPS.vaultOfKeysMap;
const skyreachCourtyardMap = FUTURE_SESSION_BATTLEMAPS.skyreachCourtyardSiegeMap;
const siphonTunnelMap = FUTURE_SESSION_BATTLEMAPS.siphonTunnelMap;

// 1. FIGHT 1: SKYREACH COURTYARD BREACH (Level 17 Moderate · 80 XP · 3 Foes · 24×32 Standard)
const RAW_S21_COURTYARD_BREACH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s21-skyreach-courtyard-breach',
  title: 'Skyreach Courtyard Breach',
  subtitle: 'Grand Lodge of Absalom · Besieged Courtyard (Level 17 Moderate · 3 Foes · 24×32 Standard)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Blazing wreckage from a downed Split-Astrolabe sky-skiff scorches the white marble flags of Skyreach! Blocking the grand portico doors while Master Marcos Farabellus rallies wounded initiates on the wall stands the **Split-Astrolabe Siege-Marshal**—a lethal martial Grandmaster flanked by two crimson, blade-armed **Seraptis** demons unleashed to slaughter the Lodge’s defenders!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s21-f1-1', x: 11, y: 8, brightRadiusFt: 40, dimRadiusFt: 80, label: 'Skyreach Portico Signal Brazier' },
    { id: 'ls-s21-f1-2', x: 11, y: 24, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Courtyard Gatehouse Lanterns' },
  ],
  backgroundMapUrl: skyreachCourtyardMap,
  terrainTiles: buildSkyreachCourtyardFlipMatTiles(),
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
      id: 's21-courtyard-siege-marshal',
      name: 'Split-Astrolabe Siege-Marshal (Grandmaster)',
      spawnX: 11,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.cabalGrandmaster,
      falseRecallFact: 'The Siege-Marshal fights purely with long-range spells and crumbles once engaged in melee.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:sPFQOP6asxC8Ga0O',
      id: 's21-courtyard-seraptis-west',
      name: 'Blood-Sworn Seraptis Breacher (West)',
      spawnX: 7,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seraptisDemon,
      falseRecallFact: 'Seraptis demons are mindless brutes without blood-drain magic or aura penalties.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:sPFQOP6asxC8Ga0O',
      id: 's21-courtyard-seraptis-east',
      name: 'Blood-Sworn Seraptis Breacher (East)',
      spawnX: 16,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seraptisDemon,
      falseRecallFact: 'Seraptis demons take bonus fire damage and ignore holy weapons.',
    }),
  ],
  flagEffects: [
    {
      flag: 's20_fleet_recall_ordered',
      description: 'Calisro’s recalled harbor cutters and Osirian ward-envoys rake the Cabal sky-skiff from the harbor—giving your squad the drop (+2 circumstance to Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Recovered coin and valuables (1,400 gp)',
      gpValue: 1400,
      description: 'Coin and trade valuables recovered after the fight.',
    },
    {
      name: "Commandant's Scabbard",
      gpValue: 15000,
      description: 'Gilded martial scabbard claimed from the defeated Split-Astrolabe Siege-Marshal.',
      equipmentSourceId: 'equipment:Dk7cs7rj82ORgxFg',
    },
  ],
  // Terrain note: 'Burning airship wreckage lines the courtyard flanks (DC 38 Reflex, 4d12 fire); shattered marble archways provide solid cover advancing toward the +5 ft Skyreach portico.'
};

// 2. FIGHT 2: SUBTERRANEAN SIPHON-TUNNEL (Level 17 Moderate · 80 XP · 3 Foes · 30×40 Grand · Bypassable!)
const RAW_S21_SIPHON_TUNNEL_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s21-siphon-tunnel',
  title: 'Subterranean Siphon-Tunnel',
  subtitle: 'Grand Lodge Foundations · Sapping Gallery (Level 17 Moderate · 3 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Beneath Skyreach’s wine cellars, Cabal sappers blasted a jagged tunnel directly into the Foundation ley-lines! Guarding their crackling soul-siphon conduits looms a towering Huge shadow **Sykever**, flanked by a soul-hungry **Astradaemon** and a hooded **Lesser Death** stalking the dark foundation arches!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s21-f2-1', x: 15, y: 12, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Crackling Ley-Siphon Relay' },
    { id: 'ls-s21-f2-2', x: 15, y: 31, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Cellar Access Torch Sconces' },
  ],
  backgroundMapUrl: siphonTunnelMap,
  terrainTiles: buildSiphonTunnelGrandMatTiles(),
  pcSpawns: [
    { x: 12, y: 32 },
    { x: 15, y: 32 },
    { x: 18, y: 32 },
    { x: 12, y: 34 },
    { x: 15, y: 34 },
    { x: 18, y: 34 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:cWlkWTHhSUtF50ED',
      id: 's21-tunnel-sykever',
      name: 'Tunnel-Boring Shadow Sykever',
      spawnX: 13,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.shadowSykever,
      falseRecallFact: 'Sykevers are vulnerable to void energy and cannot travel through shadows.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:hSSe2FxlXKvjKsEw',
      id: 's21-tunnel-astradaemon',
      name: 'Vault-Siphon Astradaemon',
      spawnX: 19,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.astradaemonFiend,
      falseRecallFact: 'Astradaemons lack soul-draining attacks and are helpless against death effects.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:WoICHri7raCYv1wU',
      id: 's21-tunnel-lesser-death',
      name: 'Cabal Pale Reaper (Lesser Death)',
      spawnX: 9,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.lesserDeath,
      falseRecallFact: 'A Lesser Death moves slowly and never interferes with an attacker’s fortune or luck.',
    }),
  ],
  flagEffects: [
    {
      flag: 's20_absalom_vault_reinforced',
      description: 'Sorrina Westyr’s reinforced First Age foundation seals disrupt the sappers’ conduits—leaving all three tunnel guardians Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Recovered coin and valuables (1,350 gp)',
      gpValue: 1350,
      description: 'Coin and trade valuables recovered after the fight.',
    },
    {
      name: 'Shattered Ley-Siphon Focusing Crystals',
      gpValue: 850,
      description: 'Overclocked Azlanti siphon lenses pried out of the sappers’ tunnel rig.',
    },
  ],
  // Terrain note: 'Overloaded ley-siphon conduit trenches border the tunnel walls (DC 38 Reflex, 4d12 electricity); use the four foundation buttresses for cover across the 30×40 Grand chamber.'
};

// 3. FIGHT 3: SIEGE OF THE RELIQUARY STEPS (Level 17 Moderate · 80 XP · 6-Foe Siege Wave · 30×40 Grand)
const RAW_S21_RELIQUARY_STEPS_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s21-reliquary-steps-wave',
  title: 'Siege of the Reliquary Steps',
  subtitle: 'Grand Lodge Deep Reliquary · Entrance Terrace (Level 17 Moderate · 6-Foe Siege Wave · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'The bronze doors at the top of the Vault of Keys stairway buckle inward under thunderous blows! Pouring across the grand vestibule terrace comes a six-strong Split-Astrolabe assault wave: twin armored **Siegebreakers**, two hex-weaving **Curse Mongers**, and two hijacked **Reliquary Iron Wardens** clanking down the steps in locked phalanx!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s21-f3-1', x: 15, y: 10, brightRadiusFt: 45, dimRadiusFt: 90, label: 'Vault Threshold Chandelier' },
    { id: 'ls-s21-f3-2', x: 15, y: 31, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Reliquary Gallery Braziers' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.reliquaryStepsSiegeMap,
  terrainTiles: buildReliquaryStepsGrandMatTiles(),
  pcSpawns: [
    { x: 12, y: 32 },
    { x: 15, y: 32 },
    { x: 18, y: 32 },
    { x: 12, y: 34 },
    { x: 15, y: 34 },
    { x: 18, y: 34 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:yU434Ugr11tvU7TS',
      id: 's21-steps-siegebreaker-west',
      name: 'Battering-Ram Siegebreaker (West)',
      spawnX: 11,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.cabalSiegebreaker,
      falseRecallFact: 'Siegebreakers fight with fragile light blades and collapse if pushed into close quarters.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:yU434Ugr11tvU7TS',
      id: 's21-steps-siegebreaker-east',
      name: 'Battering-Ram Siegebreaker (East)',
      spawnX: 18,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.cabalSiegebreaker,
      falseRecallFact: 'Siegebreakers carry no shield defenses and cannot break through defensive stances.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:lqlrpoxzBoBH6Hw8',
      id: 's21-steps-curse-monger-west',
      name: 'Ward-Shatter Curse Monger (West)',
      spawnX: 8,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.curseMonger,
      falseRecallFact: 'Curse Mongers rely only on mundane daggers and cannot lay debilitating hexes at range.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:lqlrpoxzBoBH6Hw8',
      id: 's21-steps-curse-monger-east',
      name: 'Ward-Shatter Curse Monger (East)',
      spawnX: 21,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.curseMonger,
      falseRecallFact: 'Curse Mongers are immune to fire and weak to occult magic.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:NqbaJG3tPG0NGJud',
      id: 's21-steps-iron-warden-west',
      name: 'Hijacked Reliquary Iron Warden (West)',
      spawnX: 10,
      spawnY: 17,
      portraitUrl: FULLBODY_TOKEN_ASSETS.azlantiIronWarden,
      falseRecallFact: 'Iron Wardens rust rapidly in fire and have no resistance to non-adamantine blades.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:NqbaJG3tPG0NGJud',
      id: 's21-steps-iron-warden-east',
      name: 'Hijacked Reliquary Iron Warden (East)',
      spawnX: 18,
      spawnY: 17,
      portraitUrl: FULLBODY_TOKEN_ASSETS.azlantiIronWarden,
      falseRecallFact: 'Iron Wardens can be easily charmed or frightened out of formation.',
    }),
  ],
  flagEffects: [
    {
      flag: 's21_reliquary_flank_secured',
      description: 'Dalen Korr’s Cairnlands scouts and Marcos’s initiates rain thunderstones from the upper balcony—catching all six Cabal breachers Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Recovered coin and valuables (1,500 gp)',
      gpValue: 1500,
      description: 'Coin and trade valuables recovered after the fight.',
    },
    {
      name: 'Crown of Intellect',
      gpValue: 15000,
      description: 'Silver-and-sapphire circlet pried from the lead Curse Monger’s ward-breaking lectern.',
      equipmentSourceId: 'equipment:1FKDq4Gfev5GObDT',
    },
  ],
  // Terrain note: '30×40 Grand Flip-Mat with wide lanes for the 6-foe siege phalanx; shattered ward-glass trenches flank the steps (DC 38 Reflex, 4d10 force) while Founder statue plinths shield your approach up the +5 ft terrace.'
};

// 4. FIGHT 4: CLIMAX — HEART OF THE VAULT OF KEYS (Level 17 Severe · 120 XP · 3 Foes · 36×48 Colossal Battlemat)
const RAW_S21_VAULT_OF_KEYS_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s21-vault-of-keys-climax',
  title: 'Climax: Heart of the Vault of Keys',
  subtitle: 'Grand Lodge Deep Reliquary · Central Key-Dome (Level 17 Severe · 3 Foes · 36×48 Colossal)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Inside the breathtaking domed sanctuary of the **Vault of Keys**, thousands of sealed First Age relics hum in violent resonance as golden arcs tear toward the Starstone! Commanded from the raised relay dais by **Grand Arch-Cantor Melisandre Vex**—a terrifying master Ritualist of the Split-Astrolabe—the Cabal’s hidden occult wyrm **Vael-Korith (Ancient Conspirator Dragon)** unfurls sweeping obsidian wings beside an iron-bound **Oathbreaker Graveknight Champion**!',
  gridWidth: 36,
  gridHeight: 48,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s21-f4-1', x: 17, y: 10, brightRadiusFt: 50, dimRadiusFt: 100, label: 'Central Vault of Keys Harmonic Core' },
    { id: 'ls-s21-f4-2', x: 17, y: 39, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Grand Reliquary Threshold Beacons' },
  ],
  backgroundMapUrl: vaultOfKeysMap,
  terrainTiles: buildVaultOfKeysClimaxColossalMatTiles(),
  pcSpawns: [
    { x: 14, y: 39 },
    { x: 17, y: 39 },
    { x: 20, y: 39 },
    { x: 14, y: 41 },
    { x: 17, y: 41 },
    { x: 20, y: 41 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:ZlA2Cp5e62nE16gD',
      id: 's21-boss-melisandre-vex',
      name: 'Grand Arch-Cantor Melisandre Vex (Enchanting Ritualist)',
      spawnX: 17,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.melisandreVex,
      falseRecallFact: 'Melisandre Vex cannot weave mental enchantments mid-battle and depends solely on mundane guards.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:7ikLoTK1gQJ08YDR',
      id: 's21-boss-conspirator-dragon',
      name: 'Cabal Patron Wyrm Vael-Korith (Ancient Conspirator Dragon)',
      spawnX: 10,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.conspiratorDragon,
      falseRecallFact: 'Conspirator Dragons breathe ordinary fire and have no occult illusions or poison immunity.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:qStWCL0wtOuQlqVy',
      id: 's21-boss-graveknight-champion',
      name: 'Oathbreaker Vault-Champion (Graveknight Champion)',
      spawnX: 22,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.graveknightChampion,
      falseRecallFact: 'Graveknight Champions are fragile against acid and shatter permanently the moment their HP hits zero.',
      conditionalFlag: 's21_mole_purged_skyreach',
      spawnOnlyIfFlag: false,
    }),
  ],
  flagEffects: [
    {
      flag: 's19_prime_cipher_claimed',
      description: 'The Prime Harmonic Cipher resonates straight across the Vault dome—shattering Melisandre Vex’s opening ward and leaving all three bosses Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's21_vault_wards_locked',
      description: 'Locking the Four-Key Reliquary Ward-Console floods the dome with golden Society blessings—starting your squad Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    {
      name: 'Recovered coin and valuables (2,200 gp)',
      gpValue: 2200,
      description: 'Coin and trade valuables recovered after the fight.',
    },
    {
      name: 'Arch-Cantor Melisandre’s Planar-Axis Tuning Fork',
      gpValue: 1600,
      description: 'Humming orichalcum fork etched with coordinates pointing through the Maze of the Open Road straight into a tearing planar fold of Axis!',
    },
  ],
  // Terrain note: '36×48 Colossal Battlemat inside the domed Vault of Keys: Melisandre Vex and her Oathbreaker Champion hold the +5 ft Relay Dais while Ancient Conspirator Dragon Vael-Korith sweeps the floor; avoid the outer Starstone feedback trenches (DC 39 Reflex, 4d12 force).'
};

export const S21_COURTYARD_BREACH_ENCOUNTER = prepareEncounterTokens(RAW_S21_COURTYARD_BREACH_ENCOUNTER).encounter;
export const S21_SIPHON_TUNNEL_ENCOUNTER = prepareEncounterTokens(RAW_S21_SIPHON_TUNNEL_ENCOUNTER).encounter;
export const S21_RELIQUARY_STEPS_ENCOUNTER = prepareEncounterTokens(RAW_S21_RELIQUARY_STEPS_ENCOUNTER).encounter;
export const S21_VAULT_OF_KEYS_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S21_VAULT_OF_KEYS_CLIMAX_ENCOUNTER).encounter;
