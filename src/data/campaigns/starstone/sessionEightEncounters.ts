import {
  CombatEncounterData,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';

const escadarSeawallLockMap = FUTURE_SESSION_BATTLEMAPS.escadarSeawallLockMap;
const escadarSeaCisternMap = FUTURE_SESSION_BATTLEMAPS.escadarSeaCisternMap;
const escadarCliffSeacaveMap = FUTURE_SESSION_BATTLEMAPS.escadarCliffSeacaveMap;
const escadarFortressMap = FUTURE_SESSION_BATTLEMAPS.escadarFortressMap;
const escadarSemaphoreMap = FUTURE_SESSION_BATTLEMAPS.escadarSemaphoreMap;

import { buildSeawallLockFlipMatTiles, buildSeaCisternFlipMatTiles, buildCliffSeacaveFlipMatTiles, buildEscadarFortressFlipMatTiles, buildEscadarSemaphoreFlipMatTiles } from './sessionEightEncountersTerrain';


// 1. FIGHT 1: FLOODED SEAWALL LOCK (Moderate 80 XP · 6 Enemies)
const RAW_S8_SEAWALL_LOCK_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s8-seawall-lock',
  title: 'Storm-Lock Ambush: Faceless Stalkers on the Quay',
  subtitle: 'Escadar · Flooded Harbor Breakwater Lock (Level 7 Moderate · 6 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Storm waves pound the rain-slick granite promenade between Escadar’s twin tidal lock basins as shapeshifting Ugothol couriers and skittering sea-aberrations spring from behind stacked supply crates!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s8-lock-1', x: 10, y: 3, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Quay Storm-Lantern' },
    { id: 'ls-s8-lock-2', x: 15, y: 6, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Breakwater Lantern' },
    { id: 'ls-s8-lock-3', x: 11, y: 14, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Mid-Lock Lantern' },
    { id: 'ls-s8-lock-4', x: 15, y: 27, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Pier Storm-Lantern' },
  ],
  backgroundMapUrl: escadarSeawallLockMap,
  terrainTiles: buildSeawallLockFlipMatTiles(),
  pcSpawns: [
    { x: 11, y: 26 },
    { x: 13, y: 26 },
    { x: 11, y: 28 },
    { x: 13, y: 28 },
    { x: 12, y: 29 },
    { x: 14, y: 29 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:UuAvrw7KUEjOM6uN',
      id: 's8-lock-bogwid',
      name: 'Seawall Bogwid',
      spawnX: 12,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.bogwidHorror,
      falseRecallFact: 'Bogwids are sluggish deep-water crustaceans that cannot climb stone walls.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:fRjJkktWp7s8NBN7',
      id: 's8-lock-ugothol-west',
      name: 'Ugothol Courier-Guard (West)',
      spawnX: 10,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.facelessStalker,
      falseRecallFact: 'Ugothols lose their martial reach whenever soaked by saltwater.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:fRjJkktWp7s8NBN7',
      id: 's8-lock-ugothol-east',
      name: 'Ugothol Courier-Guard (East)',
      spawnX: 15,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.facelessStalker,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:RGxxXsAMHngLOsCk',
      id: 's8-lock-shriezyx-1',
      name: 'Tide-Crag Shriezyx (North)',
      template: 'weak',
      spawnX: 11,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.shriezyxHorror,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:RGxxXsAMHngLOsCk',
      id: 's8-lock-shriezyx-2',
      name: 'Tide-Crag Shriezyx (Bridge)',
      template: 'weak',
      spawnX: 5,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.shriezyxHorror,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:RGxxXsAMHngLOsCk',
      id: 's8-lock-shriezyx-3',
      name: 'Tide-Crag Shriezyx (Jetty)',
      template: 'weak',
      spawnX: 18,
      spawnY: 23,
      portraitUrl: FULLBODY_TOKEN_ASSETS.shriezyxHorror,
    }),
  ],
  objectives: [
    {
      id: 'obj-s8-lock-capstan',
      title: 'Jam the Brass Sluice Capstan',
      description: 'Lock the tidal sluice wheel at (14,15) before the courier’s waterproof dispatch tube washes out to sea.',
      kind: 'interact_check',
      x: 14,
      y: 15,
      rangeFt: 10,
      skills: ['athletics', 'crafting', 'thievery'],
      dc: 22,
      requiredSuccesses: 2,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's8_cipher_tube_recovered',
      completionText: 'Sluice sealed! You fish the intact Split-Astrolabe signal tube from the grate—granting hard ledger proof for the fortress deduction and rallying your squad!',
    },
  ],
  flagEffects: [
    {
      flag: 's8_courier_caught',
      description: 'Your blistering seawall pursuit caught the Faceless Stalker ambush before they could set their lines—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {"name":"Courier’s Brass Cipher-Tube","gpValue":20,"description":"Coded Escadar watch-shift rotations."},
    {"name":"Armor Potency (+1)","gpValue":160,"description":"Runestone recovered from the courier's armor.","equipmentSourceId":"equipment:Ro3g2JpJXrKXVyEr"},
    {"name":"Resilient","gpValue":340,"description":"Runestone recovered from the courier's armor.","equipmentSourceId":"equipment:eSjQgsl3pYkirOwk"},
    {"name":"Moderate Healing Potion","gpValue":50,"description":"Restores 3d8+10 HP."},
    {"name":"Moderate Healing Potion","gpValue":50,"description":"Restores 3d8+10 HP."},
    {"name":"Silver Harbor Signets","gpValue":80,"description":"Stamped Escadar trade silver."},
  ],
};

// 2. FIGHT 2: SUBTERRANEAN SEA-CISTERN (Moderate 80 XP · 3 Enemies)
const RAW_S8_SEA_CISTERN_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s8-sea-cistern',
  title: 'Beneath the Citadel: The Sea-Cistern Cell',
  subtitle: 'Escadar · Vaulted Fortress Sea-Cistern (Level 7 Moderate · 3 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Warm amber lanterns shimmer across the deep dark-teal tidal basin beneath Escadar’s Citadel as a towering aquatic Aqudel surges around the arched stone causeway flanked by predatory Bogwids!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s8-cistern-1', x: 15, y: 6, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Sluice Lantern' },
    { id: 'ls-s8-cistern-2', x: 14, y: 14, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Arched Bridge Lantern' },
    { id: 'ls-s8-cistern-3', x: 3, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Mooring Lantern' },
    { id: 'ls-s8-cistern-4', x: 20, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Cargo Lantern' },
  ],
  backgroundMapUrl: escadarSeaCisternMap,
  terrainTiles: buildSeaCisternFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 28 },
    { x: 11, y: 28 },
    { x: 13, y: 28 },
    { x: 15, y: 28 },
    { x: 10, y: 27 },
    { x: 14, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:RcUtyItT8AAKVpXM',
      id: 's8-cistern-aqudel',
      name: 'Cistern-Lurking Aqudel',
      spawnX: 10,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.alghollthuMaster,
      falseRecallFact: 'Aqudels are purely aquatic beasts unable to strike targets standing on dry stone walkways.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:UuAvrw7KUEjOM6uN',
      id: 's8-cistern-bogwid-west',
      name: 'Cistern Bogwid (Skiffs)',
      spawnX: 3,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.bogwidHorror,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:UuAvrw7KUEjOM6uN',
      id: 's8-cistern-bogwid-east',
      name: 'Cistern Bogwid (Causeway)',
      spawnX: 18,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.bogwidHorror,
    }),
  ],
  objectives: [
    {
      id: 'obj-s8-cistern-chest',
      title: 'Rescue the Weighted Signal Ledger',
      description: 'Haul the oil-sealed Split-Astrolabe cargo chest off the rocking west skiff at (6,15) before the Aqudel scuttles it.',
      kind: 'interact_check',
      x: 6,
      y: 15,
      rangeFt: 10,
      skills: ['athletics', 'thievery', 'survival'],
      dc: 23,
      requiredSuccesses: 2,
      tacticalReward: 'enemies_frightened_1',
      setsFlagOnComplete: 's8_cistern_ledger_saved',
      completionText: 'Ledger secured! Inside lies Kest’s secret tide-chart to the Outer Citadel sea-cave and the Osirian buyer’s wax impression!',
    },
  ],
  flagEffects: [
    {
      flag: 's8_mole_named_kest',
      description: 'Exposing Commodore Kest before he could burn the cistern caught his aberrations mid-loading—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {"name":"Waterproof Oil-Cloth Chart Case","gpValue":70,"description":"Sealed naval charts."},
    {"name":"Boots of Bounding","gpValue":340,"description":"Enchanted boots for leaping across wet harbor stone.","equipmentSourceId":"equipment:ecqz1iUGtyQEkZwy"},
    {"name":"Azlanti Pearl-Inlaid Wayfinder Focus","gpValue":80,"description":"Resonant pearl inlay harvested off the Kortos coast."},
    {"name":"140 gp","gpValue":140,"description":"Trade bullion."},
  ],
};

// 3. FIGHT 3: CORIN VANCE'S DARK-WATER CLIFF APPROACH (Moderate 80 XP · 2 Enemies)
const RAW_S8_CLIFF_SEACAVE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s8-cliff-seacave',
  title: 'Moonlit Grotto: The Coral Wyrm of Erran Cliff',
  subtitle: 'Escadar · Outer Citadel Sea-Cave Grotto (Level 7 Moderate · 2 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Silver moonlight spills through a collapsed sea-cave skylight onto bioluminescent coral shoals where a bribed Young Coral Dragon and a predatory Sargassum Heap guard Kest’s hidden cliffside landing!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s8-cave-1', x: 7, y: 9, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Moonlit Cavern Skylight' },
    { id: 'ls-s8-cave-2', x: 14, y: 15, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Bioluminescent Coral Channel' },
    { id: 'ls-s8-cave-3', x: 12, y: 27, brightRadiusFt: 10, dimRadiusFt: 25, label: 'Corin Vance’s Masked Stern-Lantern' },
  ],
  backgroundMapUrl: escadarCliffSeacaveMap,
  terrainTiles: buildCliffSeacaveFlipMatTiles(),
  pcSpawns: [
    { x: 11, y: 27 },
    { x: 13, y: 27 },
    { x: 11, y: 29 },
    { x: 13, y: 29 },
    { x: 15, y: 28 },
    { x: 17, y: 28 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:wjcBIL5AuLGaYYXV',
      id: 's8-cave-coral-dragon',
      name: 'Vaelorix, Bribed Young Coral Dragon',
      spawnX: 12,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.coralDragon,
      falseRecallFact: 'Coral Dragons breathe scalding fire rather than piercing reef-shards.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:2A7jnl9tpmeTBkQy',
      id: 's8-cave-sargassum-heap',
      name: 'Grotto Sargassum Heap',
      template: 'weak',
      spawnX: 15,
      spawnY: 19,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brinePredator,
    }),
  ],
  objectives: [
    {
      id: 'obj-s8-cave-beacons',
      title: 'Light Corin’s Masked Landing Beacons',
      description: 'Ignite the hooded green reef-lanterns on the east cliff ledge at (19,17) so Corin Vance can moor his sloop safely inside the cavern shelter.',
      kind: 'interact_check',
      x: 19,
      y: 17,
      rangeFt: 10,
      skills: ['nature', 'survival', 'stealth'],
      dc: 23,
      requiredSuccesses: 2,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's8_corin_shelter_secured',
      completionText: 'Green beacon lit! Corin Vance ghosts the Pathfinder sloop into the hidden cove, giving your squad morale and a safe overnight anchorage!',
    },
  ],
  flagEffects: [
    {
      flag: 's6_hydrographic_charts_secured',
      description: 'Corin Vance’s Session 6 reef soundings guide your skiff past the outer surf—the party gains +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Coral Dragon’s Hoard: +1 Striking Frost Trident & Reef Rubies',
      gpValue: 520,
      description: 'An enchanted maritime trident alongside rough Inner Sea rubies paid by Kest to buy the young wyrm’s vigilance.',
    },
  ],
};

export const S8_SEAWALL_LOCK_ENCOUNTER = prepareEncounterTokens(RAW_S8_SEAWALL_LOCK_ENCOUNTER).encounter;
export const S8_SEA_CISTERN_ENCOUNTER = prepareEncounterTokens(RAW_S8_SEA_CISTERN_ENCOUNTER).encounter;
export const S8_CLIFF_SEACAVE_ENCOUNTER = prepareEncounterTokens(RAW_S8_CLIFF_SEACAVE_ENCOUNTER).encounter;
export { S8_BASTION_GATEHOUSE_ENCOUNTER, S8_SEMAPHORE_EXTREME_ENCOUNTER } from './sessionEightEncountersFinale';
