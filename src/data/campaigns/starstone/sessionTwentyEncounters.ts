import type { CombatEncounterData } from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  buildAbyssalTrenchApproachFlipMatTiles,
  buildAbyssalPressureLockColossalMatTiles,
  buildDrownedPactGrandMatTiles,
  buildVeiledMasterClimaxColossalMatTiles,
} from './sessionTwentyEncountersTerrain';

/**
 * Act V · Session 20 Combat Encounters (Level 16 → 17 · Act V Finale)
 * The Alghollthu Bargain
 *
 * Exact PF2e Remaster XP budgets:
 * - F1: Moderate 80 XP (L15 Quelaunt [30] + L15 Hyakume [30] + L14 Doprillu [20]) · 24×32 Standard
 * - F2: Moderate 80 XP Solo PL+2 Boss (L18 Gargantuan Kraken [80]) · 36×48 Colossal · Bypassable!
 * - F3: Moderate 80 XP (L16 Thousand Thieves [40] + 2× L14 Large Vidileth [20×2]) · 30×40 Grand
 * - F4: Severe 120 XP Act V Finale (L17 Huge Vaspercham [60] + L16 World Ender [40] + L14 Grg Deep One Elder [20]) · 36×48 Colossal
 */

const azlantAbyssalSanctumMap = FUTURE_SESSION_BATTLEMAPS.azlantAbyssalSanctumMap;
// TODO(act5-art): swap stand-in maps to abyssalTrenchApproachMap & abyssalPressureLockMap once generated
const abyssalTrenchApproachMap = FUTURE_SESSION_BATTLEMAPS.escadarCliffSeacaveMap;
const abyssalPressureLockMap = FUTURE_SESSION_BATTLEMAPS.arodenBeaconMap;

// 1. FIGHT 1: THE ABYSSAL TRENCH DESCENT (Level 16 Moderate · 80 XP · 3 Foes · 24×32 Standard)
const RAW_S20_TRENCH_DESCENT_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s20-trench-descent',
  title: 'The Abyssal Trench Descent',
  subtitle: 'Ruins of Azlant · Bioluminescent Basalt Road (Level 16 Moderate · 3 Aberrations · 24×32 Standard)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Your warded bathysphere touches down along a sunken First Age basalt road two miles beneath the Arcadian Ocean! Superheated hydrothermal vents hiss along the canyon flanks as three nightmare guardians of the outer trench—a mind-reaping Quelaunt, a hundred-eyed Hyakume, and a flame-fisted Doprillu—converge to test whether surface-dwellers truly deserve an audience with their master!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s20-f1-1', x: 11, y: 24, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Bathysphere Searchlight Beacon' },
    { id: 'ls-s20-f1-2', x: 11, y: 8, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Bioluminescent Coral Arch' },
  ],
  backgroundMapUrl: abyssalTrenchApproachMap,
  terrainTiles: buildAbyssalTrenchApproachFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core:G5OY8UMEOrbycZZc',
      id: 's20-trench-quelaunt',
      name: 'Abyssal Mind-Reaper Quelaunt',
      spawnX: 9,
      spawnY: 8,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.quelauntHorror
      portraitUrl: FULLBODY_TOKEN_ASSETS.alghollthuMaster,
      falseRecallFact: 'Quelaunts rely purely on brute claw strikes and have no psychic fear or emotion-draining magic.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:y8bxt4vLmHHy1Xys',
      id: 's20-trench-hyakume',
      name: 'Trench-Watcher Hyakume',
      spawnX: 13,
      spawnY: 8,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.hyakumeWatcher
      portraitUrl: FULLBODY_TOKEN_ASSETS.alghollthuMaster,
      falseRecallFact: 'Hyakumes can be easily flanked from behind because their eyes only focus forward.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:LwpPOXWeDY2KkL9l',
      id: 's20-trench-doprillu',
      name: 'Sunken Gallery Doprillu',
      spawnX: 11,
      spawnY: 14,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.doprilluAberration
      portraitUrl: FULLBODY_TOKEN_ASSETS.facelessStalker,
      falseRecallFact: 'Fire suppresses a Doprillu’s regeneration while cold damage only empowers it.',
    }),
  ],
  flagEffects: [
    {
      flag: 's16_osirian_ward_pact',
      description: 'The Osirian sun-ward sigils from Session 16 flare steady against abyssal dread (+2 circumstance to Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Recovered coin (1100 gp)',
      gpValue: 1100,
      description: 'Coin recovered after the encounter.',
    },
    {
      name: 'Continuum Staff',
      gpValue: 9500,
      description: 'Pre-Earthfall chronomantic staff salvaged from a toppled Azlanti scholar-statue along the basalt road.',
      equipmentSourceId: 'equipment:dlnAvDH2frZF23l8',
    },
  ],
  // Authored terrain guidance: Hydrothermal vents along the outer canyon rim sear anyone pushed in (DC 37 Reflex, 4d12 fire); toppled basalt statues offer cover along the center lane.

};

// 2. FIGHT 2: GUARDIAN OF THE PRESSURE-LOCK (Level 16 Moderate · 80 XP Solo PL+2 Boss · 36×48 Colossal · Bypassable!)
const RAW_S20_KRAKEN_PRESSURE_LOCK_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s20-kraken-pressure-lock',
  title: 'Guardian of the Pressure-Lock',
  subtitle: 'Ruins of Azlant · Orichalcum Airlock Causeway (Level 16 Moderate · Solo Boss · 36×48 Colossal)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Half-submerged beneath the abyssal dome’s outer pressure-lock, bronze chains groan and snap taut! Rising from the midnight trench with sixty-foot barbed tentacles whipping across the orichalcum causeway comes a colossal **Trench-Chained Abyssal Kraken**—last living watchdog of Veiled Master Xal-Oroth’s sanctum!',
  gridWidth: 36,
  gridHeight: 48,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s20-f2-1', x: 17, y: 38, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Airlock Entry Floodlamps' },
    { id: 'ls-s20-f2-2', x: 17, y: 14, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Orichalcum Pressure-Lock Runes' },
  ],
  backgroundMapUrl: abyssalPressureLockMap,
  terrainTiles: buildAbyssalPressureLockColossalMatTiles(),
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
      compendiumId: 'pathfinder-monster-core:bgKwwvO0uDGD7XsG',
      id: 's20-lock-abyssal-kraken',
      name: 'Trench-Chained Abyssal Kraken',
      spawnX: 16,
      spawnY: 12,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.abyssalKraken
      portraitUrl: FULLBODY_TOKEN_ASSETS.brinePredator,
      falseRecallFact: 'Krakens only reach twenty feet with their tentacles and are vulnerable to cold and poison.',
    }),
  ],
  flagEffects: [
    {
      flag: 's17_calisro_depth_bells',
      description: 'Calisro’s acoustic baffles disrupt the Kraken’s tremor-sense at the start of combat (+2 circumstance to Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Recovered coin (950 gp)',
      gpValue: 950,
      description: 'Coin recovered after the encounter.',
    },
    {
      name: 'Trench-Chained Orichalcum Mooring Links',
      gpValue: 450,
      description: 'Pure First Age orichalcum shackles pried loose from the defeated Kraken’s anchor pilings.',
    },
  ],
  // Authored terrain guidance: 36×48 Colossal Battlemat gives full room against the Kraken’s 40–60 ft tentacle reach; use the orichalcum mooring bollards for cover and stay clear of the outer trench drop-offs (DC 37 Reflex, 4d12 bludgeoning).

};

// 3. FIGHT 3: CHAMBER OF THE DROWNED PACT (Level 16 Moderate · 80 XP · 3 Foes · 30×40 Grand Flip-Mat)
const RAW_S20_DROWNED_PACT_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s20-drowned-pact',
  title: 'Chamber of the Drowned Pact',
  subtitle: 'Abyssal Sanctum · Outer Negotiation Amphitheater (Level 16 Moderate · 3 Foes · 30×40 Grand)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Inside the pressurized outer amphitheater where Split-Astrolabe emissaries sealed their unholy compact with the deep, twin **Vidileth Envoys** glide down from mucus-warded columns as a skittering **Swarm of the Thousand Thieves** erupts from the flooded diplomatic dais to strip your squad’s relics!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s20-f3-1', x: 15, y: 12, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Abyssal Pact Brazier' },
    { id: 'ls-s20-f3-2', x: 15, y: 31, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Airlock Threshold Lanterns' },
  ],
  backgroundMapUrl: azlantAbyssalSanctumMap,
  terrainTiles: buildDrownedPactGrandMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:aUiKAYpDgBWhGLFz',
      id: 's20-pact-thousand-thieves',
      name: 'Swarm of the Thousand Thieves',
      spawnX: 15,
      spawnY: 12,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.thousandThievesSwarm
      portraitUrl: FULLBODY_TOKEN_ASSETS.shriezyxHorror,
      falseRecallFact: 'A Swarm of the Thousand Thieves is vulnerable to precision strikes and shrugs off area-of-effect spells.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:VDm2XhfNwhgiJOxD',
      id: 's20-pact-vidileth-west',
      name: 'Sanctum Vidileth Envoy (West)',
      spawnX: 9,
      spawnY: 9,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.vidilethLord
      portraitUrl: FULLBODY_TOKEN_ASSETS.alghollthuMaster,
      falseRecallFact: 'Vidileths are weak to lightning and mental magic and have only a five-foot reach.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:VDm2XhfNwhgiJOxD',
      id: 's20-pact-vidileth-east',
      name: 'Sanctum Vidileth Envoy (East)',
      spawnX: 19,
      spawnY: 9,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.vidilethLord
      portraitUrl: FULLBODY_TOKEN_ASSETS.alghollthuMaster,
      falseRecallFact: 'Vidileths are slow water-dwellers unable to cast spells or reshape flesh.',
    }),
  ],
  flagEffects: [
    {
      flag: 's18_failsafe_codex_recovered',
      description: 'Talmandor’s Failsafe counter-harmonics scramble the amphitheater’s psychic relays—leaving the Drowned Pact defenders Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Recovered coin (1200 gp)',
      gpValue: 1200,
      description: 'Coin recovered after the encounter.',
    },
    {
      name: 'Aeon Stone (Amplifying)',
      gpValue: 9750,
      description: 'Radiant Azlanti resonant crystal recovered from the outer amphitheater’s diplomatic seal-box.',
      equipmentSourceId: 'equipment:MO8J2IcBhiTnm9D8',
    },
  ],
  // Authored terrain guidance: Psychic glyph-troughs line the far flanks (DC 37 Will, 4d10 mental); the four mucus-warded columns break Vidileth sightlines across the 30×40 Grand amphitheater.

};

// 4. FIGHT 4: ACT V FINALE — THRONE OF THE VEILED MASTER (Level 16 Severe · 120 XP · 3 Foes · 36×48 Colossal)
const RAW_S20_ALGHOLLTHU_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s20-alghollthu-climax',
  title: 'Act V Finale: Throne of the Veiled Master',
  subtitle: 'Drowned Abyssal Sanctum · Starstone Tether Dais (Level 16 Severe · Act V Boss · 36×48 Colossal)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Beneath a soaring crystal dome cradling two miles of black ocean, the true architect behind the Split-Astrolabe rises from a throne of woven star-coral: **Veiled Master Xal-Oroth**, an ancient Huge Vaspercham wrapped in magic-warping brine! Beside him stands the **Split-Astrolabe High Prelate**—channeling apocalyptic fire into the pulsing Starstone tether—while a towering Gargantuan **Deep One Elder** crashes forward to crush the intruders!',
  gridWidth: 36,
  gridHeight: 48,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s20-f4-1', x: 17, y: 10, brightRadiusFt: 45, dimRadiusFt: 90, label: 'Abyssal Starstone Tether Core' },
    { id: 'ls-s20-f4-2', x: 17, y: 39, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Sanctum Threshold Lamps' },
  ],
  backgroundMapUrl: azlantAbyssalSanctumMap,
  terrainTiles: buildVeiledMasterClimaxColossalMatTiles(),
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
      compendiumId: 'pathfinder-monster-core-2:PLHzkMMyajrodRUU',
      id: 's20-boss-veiled-master',
      name: 'Veiled Master Xal-Oroth (Vaspercham)',
      spawnX: 16,
      spawnY: 9,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.vasperchamMaster
      portraitUrl: FULLBODY_TOKEN_ASSETS.alghollthuMaster,
      falseRecallFact: 'Xal-Oroth resists fire completely and cannot strike targets beyond ten feet.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Vp2PPBttJl1h8iZe',
      id: 's20-boss-high-prelate',
      name: 'Split-Astrolabe High Prelate (World Ender)',
      spawnX: 22,
      spawnY: 12,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.worldEnderPrelate
      portraitUrl: FULLBODY_TOKEN_ASSETS.cabalOverseer,
      falseRecallFact: 'The High Prelate is merely a fragile diplomat with no fire resistance or overwhelming spellcraft.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:dZwcLmENWYSneook',
      id: 's20-boss-deep-one-elder',
      name: 'Sanctum Tide-Sworn Deep One Elder',
      spawnX: 9,
      spawnY: 17,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.deepOneElder
      portraitUrl: FULLBODY_TOKEN_ASSETS.seaDevilSpeaker,
      falseRecallFact: 'Deep One Elders are frail casters who fall easily to cold or piercing volleys.',
    }),
  ],
  flagEffects: [
    {
      flag: 's19_prime_cipher_claimed',
      description: 'The Prime Harmonic Cipher shatters Xal-Oroth’s resonance barrier at the opening chime—leaving all three bosses Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's20_abyssal_tether_cut',
      description: 'Severing the Abyssal Ballast Valves floods the sanctum with golden First Age counter-wards—starting your squad Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    {
      name: 'Recovered coin (1800 gp)',
      gpValue: 1800,
      description: 'Coin recovered after the encounter.',
    },
    {
      name: 'Veiled Master’s Split-Astrolabe Seal & Absalom Siege-Ledger',
      gpValue: 1200,
      description: 'Crystalline treaty plates proving the Cabal’s final strike on Absalom’s Vault of Keys is already underway!',
    },
  ],
  // Authored terrain guidance: 36×48 Colossal Battlemat: Xal-Oroth and the High Prelate command the raised +5 ft throne dais while the Gargantuan Deep One Elder sweeps the floor; avoid the Starstone-tether force trenches along the outer flanks (DC 38 Reflex, 4d12 force).

};

export const S20_TRENCH_DESCENT_ENCOUNTER = prepareEncounterTokens(RAW_S20_TRENCH_DESCENT_ENCOUNTER).encounter;
export const S20_KRAKEN_PRESSURE_LOCK_ENCOUNTER = prepareEncounterTokens(RAW_S20_KRAKEN_PRESSURE_LOCK_ENCOUNTER).encounter;
export const S20_DROWNED_PACT_ENCOUNTER = prepareEncounterTokens(RAW_S20_DROWNED_PACT_ENCOUNTER).encounter;
export const S20_ALGHOLLTHU_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S20_ALGHOLLTHU_CLIMAX_ENCOUNTER).encounter;
