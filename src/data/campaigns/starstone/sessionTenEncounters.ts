import {
  CombatEncounterData,
  GridTile,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';

const smogstackDepotMap = FUTURE_SESSION_BATTLEMAPS.smogstackDepotMap;
const alkenstarRailMap = FUTURE_SESSION_BATTLEMAPS.alkenstarRailMap;
const boilerCarMap = FUTURE_SESSION_BATTLEMAPS.boilerCarMap;

function buildSmogstackDepotFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x === 0 || x === 23 || y === 0 || y === 31) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Iron-Reinforced Rail Depot Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [3, 6, 'Coal-Tender Loading Buffer'],
    [4, 6, 'Coal-Tender Loading Buffer'],
    [3, 12, 'Riveted Munitions Crate Stack'],
    [4, 12, 'Riveted Munitions Crate Stack'],
    [3, 19, 'Brass Steam-Boiler Tank'],
    [4, 19, 'Brass Steam-Boiler Tank'],
    [19, 6, 'Gantry Crane Counterweight'],
    [20, 6, 'Gantry Crane Counterweight'],
    [19, 13, 'Dwarven Crane Control Housing'],
    [20, 13, 'Dwarven Crane Control Housing'],
    [19, 20, 'Stacked Steel Rail-Ties'],
    [20, 20, 'Stacked Steel Rail-Ties'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 5; y <= 24; y++) {
    add({ x: 5, y, terrain: 'open', elevationFt: 2.5, label: 'West Freight Loading Platform (+2.5 ft)' });
    add({ x: 18, y, terrain: 'open', elevationFt: 2.5, label: 'East Freight Loading Platform (+2.5 ft)' });
  }

  for (let y = 1; y <= 30; y++) {
    for (let x = 1; x <= 22; x++) {
      add({
        x,
        y,
        terrain: 'open',
        label: x >= 9 && x <= 14 ? 'Heavy Iron Foundry Rail Track' : 'Soot-Darkened Depot Flagstone',
      });
    }
  }

  return tiles;
}

function buildSmogstackBridgeFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (const [cx, cy, label] of [
    [7, 5, 'Riveted Railcar Brake-Box'],
    [16, 5, 'Brass Chasm Signal Stanchion'],
    [7, 11, 'Coal-Hopper Bulkhead'],
    [16, 11, 'Coal-Hopper Bulkhead'],
    [7, 17, 'Armored Coupling Shield'],
    [16, 17, 'Armored Coupling Shield'],
    [7, 23, 'Steam-Vent Manifold'],
    [16, 23, 'Steam-Vent Manifold'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 7; x <= 16; x++) {
      add({
        x,
        y,
        terrain: 'open',
        label: x >= 10 && x <= 13 ? 'Smogstack Express Armored Flatcar Deck' : 'High-Bridge Grated Rail Catwalk',
      });
    }
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      add({
        x,
        y,
        terrain: 'hazard',
        elevationFt: -20,
        hazardDC: 26,
        hazardDamage: '2d10 bludgeoning',
        label: 'Sheer Alkenstar Chasm Drop-Off',
      });
    }
  }

  return tiles;
}

// 1. FIGHT 1: DEPOT SABOTAGE AMBUSH (Level 9 Moderate · 80 XP · 4 Foes)
const RAW_S10_DEPOT_SABOTAGE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s10-depot-sabotage',
  title: 'Midnight Departure: Saboteurs at Foundry Spur Four',
  subtitle: 'Alkenstar · Smogstack Express Rail Depot (Level 9 Moderate · 4 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Lanterns swing in the coal-smoke as Smog-Ward saboteurs spring from the gantry rafters—an Assassin cutthroat, a quill-flinging Pukwudgie infiltrator, and two black-powder Gadgeteers trying to drop Bruga’s dampener crate off the loading crane!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s10-dep-1', x: 11, y: 10, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Locomotive Brass Headlamp' },
    { id: 'ls-s10-dep-2', x: 18, y: 14, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Gantry Loading Lantern' },
  ],
  backgroundMapUrl: smogstackDepotMap,
  terrainTiles: buildSmogstackDepotFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 25 },
    { x: 12, y: 25 },
    { x: 14, y: 25 },
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:jOASgCgSyk3enLfP',
      id: 's10-depot-assassin',
      name: 'Smog-Ward Rail Assassin',
      spawnX: 11,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisAssassin,
      falseRecallFact: 'Rail-guild assassins rely purely on firearms and carry no poisoned blades.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:1ZRHjuGOluR4IUrs',
      id: 's10-depot-pukwudgie',
      name: 'Wastes-Born Pukwudgie Saboteur',
      spawnX: 17,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.pukwudgieFey,
      falseRecallFact: 'Pukwudgies are harmless cavern spriggans with no poisonous quills or fire magic.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:jx5KZC2tbgJIJnOq',
      id: 's10-depot-gadgeteer-west',
      name: 'Smog-Ward Gadgeteer (West Platform)',
      spawnX: 7,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.alkenstarSaboteur,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:jx5KZC2tbgJIJnOq',
      id: 's10-depot-gadgeteer-east',
      name: 'Smog-Ward Gadgeteer (Crane Spur)',
      spawnX: 16,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.smogAlchemist,
    }),
  ],
  objectives: [
    {
      id: 'obj-s10-depot-crane',
      title: 'Lock the Gantry Crane Ratchet',
      description: 'Throw the brass safety pawl on the east freight platform at (18,13) to lock Master Bruga’s harmonic dampener crate safely onto Flatcar Two!',
      kind: 'interact_check',
      x: 18,
      y: 13,
      rangeFt: 10,
      skills: ['crafting', 'athletics', 'thievery'],
      dc: 26,
      requiredSuccesses: 2,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's10_loading_crane_saved',
      completionText: 'CLANK! The ratchet locks solid and lowers Bruga’s crate cleanly into its armored cradle—rallying your squad (+1 Blessed) as the locomotive whistle blows!',
    },
  ],
  flagEffects: [
    {
      flag: 's10_depot_ambush_spotted',
      description: 'Your pre-departure depot recon exposed the rafters’ sightlines—your entire squad gains +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's9_shieldmarshal_raid',
      description: 'Last week’s Shieldmarshal crackdown thinned the Smog-Ward lookout ring—the depot saboteurs start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    { name: 'Bootstrap Respirator', gpValue: 450, description: 'Alkenstar soot-and-vapor respirator mask.', equipmentSourceId: 'equipment:2APHVWkqnFvecrfx' },
    { name: 'Elixir of Life (Moderate)', gpValue: 150, description: 'Foundry medic’s emergency restorative.', equipmentSourceId: 'equipment:c21stU5rhN4F2fZl' },
  ],
};

// 2. FIGHT 2: CHASM BOARDERS (Level 9 Moderate · 80 XP · 5 Foes · Bypassable!)
const RAW_S10_CHASM_BOARDERS_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s10-chasm-boarders',
  title: 'Grapples Over the Abyss: Chasm-Span Boarders',
  subtitle: 'Alkenstar · High-Bridge Rolling Flatcars (Level 9 Moderate · 5 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Wind howls across the iron rail viaduct as Mana Wastes chasm-fey drop onto the speeding express! A shrieking Stygira hag-fey leads two shadow-draped Bodach stalkers and two flame-wreathed Elananx across the rolling flatcars!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s10-br1-1', x: 11, y: 8, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Flatcar Signal Lantern' },
    { id: 'ls-s10-br1-2', x: 12, y: 20, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Caboose Brake Lamp' },
  ],
  backgroundMapUrl: alkenstarRailMap,
  terrainTiles: buildSmogstackBridgeFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 26 },
    { x: 12, y: 26 },
    { x: 14, y: 26 },
    { x: 10, y: 28 },
    { x: 12, y: 28 },
    { x: 14, y: 28 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:7kiT6lveGXWzNo23',
      id: 's10-board-stygira',
      name: 'Chasm-Wind Stygira Raider',
      spawnX: 11,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.stygiraFey,
      falseRecallFact: 'Stygiras are mundane Mana Wastes hermits immune to cold iron.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:zOJAns7vq3rNPXQ4',
      id: 's10-board-bodach-west',
      name: 'Canyon-Mist Bodach (West)',
      spawnX: 9,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.canyonBodach,
      falseRecallFact: 'Bodachs are harmless ghost illusions that disperse in bright rail-lantern light.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:zOJAns7vq3rNPXQ4',
      id: 's10-board-bodach-east',
      name: 'Canyon-Mist Bodach (East)',
      spawnX: 14,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.canyonBodach,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:RJFpwZIGbuOuCtXr',
      id: 's10-board-elananx-west',
      name: 'Cinder-Mane Elananx (West)',
      spawnX: 9,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.cinderElananx,
      falseRecallFact: 'Elananxes are ordinary Mana Wastes lynx with no fiery pounce.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:RJFpwZIGbuOuCtXr',
      id: 's10-board-elananx-east',
      name: 'Cinder-Mane Elananx (East)',
      spawnX: 14,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.cinderElananx,
    }),
  ],
  flagEffects: [
    {
      flag: 's10_switchyard_cleared',
      description: 'Clearing the depot switch-lock kept the express at peak speed—the scrambling boarders start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    { name: 'Shock', gpValue: 500, description: 'Lightning-etched weapon property runestone.', equipmentSourceId: 'equipment:NVst7e69agGG9Qwd' },
    { name: "Cheetah's Elixir (Greater)", gpValue: 110, description: 'High-grade alchemical speed tonic.', equipmentSourceId: 'equipment:t4X6GDybqLmt7UkN' },
  ],
};

// 3. FIGHT 3: RUNAWAY BOILER CAR (Level 9 Moderate · 80 XP · 2 Large/Huge Foes)
const RAW_S10_BOILER_CAR_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s10-boiler-car',
  title: 'Runaway Firebox: The Awakened Boiler Car',
  subtitle: 'Alkenstar · Smogstack Express Engine Yard Siding (Level 9 Moderate · 2 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'The train screeches into the mid-bridge water-tower siding as an arcane incendiary bursts inside the tender! The locomotive’s spare boiler rips free as a Huge Animated Furnace alongside a blazing Large Ifrit bound to melt the dampener!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s10-boil-1', x: 10, y: 9, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Blazing Animated Furnace Firebox' },
    { id: 'ls-s10-boil-2', x: 15, y: 15, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Ifrit Flame Corona' },
  ],
  backgroundMapUrl: boilerCarMap,
  terrainTiles: buildSmogstackDepotFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 25 },
    { x: 12, y: 25 },
    { x: 14, y: 25 },
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:P3jFBFnHhjl6VsLd',
      id: 's10-boiler-animated-furnace',
      name: 'Smogstack Animated Furnace',
      spawnX: 9,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.animatedFurnace,
      falseRecallFact: 'Animated Furnaces extinguish instantly when struck by any non-magical weapon.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:oKaewcA4gu3fbSVP',
      id: 's10-boiler-ifrit',
      name: 'Cinder-Bound Ifrit Arsonist',
      spawnX: 14,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.ifritGenie,
      falseRecallFact: 'Ifrits lose all martial prowess once their flames are visible in open air.',
    }),
  ],
  flagEffects: [
    {
      flag: 's10_boiler_wards_primed',
      description: 'Your bulkhead wards absorbed the initial firebox flare—your entire squad starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's10_sabotage_charges_found',
      description: 'Pulling the saboteurs’ thermal primers early robbed the firebox surge—your squad gains +2 Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    { name: 'Fireproof Gloves', gpValue: 650, description: 'Asbestos-lined dwarven forge gauntlets.', equipmentSourceId: 'equipment:vQxQStEySU3IcjE7' },
    { name: 'Backfire Mantle (Greater)', gpValue: 430, description: 'Woven alchemical cloak guarding against area blasts.', equipmentSourceId: 'equipment:LD2cFdr3IntL71oP' },
  ],
};

// 4. FIGHT 4: HIGH-BRIDGE CLIMAX (Level 9 Severe · 120 XP · 3 Foes)
const RAW_S10_HIGHBRIDGE_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s10-highbridge-climax',
  title: 'High-Bridge Showdown: The Automaton Interceptor',
  subtitle: 'Alkenstar · Grand Chasm High-Bridge (Level 9 Severe · 3 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Suspended high above the howling Mana Wastes gorge, the Split-Astrolabe springs its masterstroke! A towering Large Champion Automaton drops onto the express roof flanked by a crackling Clockwork Mage and a skittering Small bone-and-brass Tupilaq—determined to shatter Bruga’s harmonic dampener before the train clears the bridge!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s10-clx-1', x: 11, y: 8, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Automaton Arc-Core Glow' },
    { id: 'ls-s10-clx-2', x: 11, y: 18, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Bruga’s Harmonic Dampener Beacon' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.highbridgeExpressRoofMap,
  terrainTiles: buildSmogstackBridgeFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 26 },
    { x: 12, y: 26 },
    { x: 14, y: 26 },
    { x: 10, y: 28 },
    { x: 12, y: 28 },
    { x: 14, y: 28 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:8bis5VcFFHugSfK0',
      id: 's10-climax-champion-automaton',
      name: 'Astrolabe Champion Automaton',
      spawnX: 11,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.championAutomaton,
      falseRecallFact: 'Champion Automatons are mindless clockworks incapable of tactical positioning or planar strikes.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:wHtddmyDuL1l2E6I',
      id: 's10-climax-clockwork-mage',
      name: 'Brass-Crowned Clockwork Mage',
      spawnX: 14,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.clockworkMage,
      falseRecallFact: 'Clockwork Mages cannot cast spells while standing on riveted metal decking.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:FxGtlYqs1bRrpAuZ',
      id: 's10-climax-tupilaq',
      name: 'Bone-and-Pyrite Tupilaq',
      spawnX: 9,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.tupilaqConstruct,
    }),
  ],
  objectives: [
    {
      id: 'obj-s10-dampener-engage',
      title: 'Engage Bruga’s Harmonic Dampener Pulse',
      description: 'Synchronize the adamantine coil housing on Flatcar Two at (11,18) to fire an anti-resonance burst that disrupts the Champion Automaton’s core!',
      kind: 'interact_check',
      x: 11,
      y: 18,
      rangeFt: 10,
      skills: ['crafting', 'arcana', 'thievery'],
      dc: 27,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's10_dampener_calibrated',
      completionText: 'THRUMMM! A clear silver shockwave ripples across the high bridge—scrambling the Champion Automaton’s servos Off-Guard and proving Bruga’s prototype works under live fire!',
    },
  ],
  flagEffects: [
    {
      flag: 's9_bruga_dampener_funded',
      description: 'Your Session 9 skymetal funding upgraded Bruga’s dampener shielding—your squad starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's9_secret_dwarven_dampener',
      description: 'Bruga’s hidden Valve-Four kill-switch schematic disrupts the interceptors’ opening cadence—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's10_rail_route_solved',
      description: 'Securing the Armory Flatcar before departure armed your vanguard with flare-signals—your squad gains +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    { name: 'Weapon Potency (+2)', gpValue: 935, description: 'Master-grade fundamental weapon runestone recovered from the Champion Automaton’s hilt.', equipmentSourceId: 'equipment:pOoEiuEuITm4I2Il' },
    { name: 'Retrieval Belt (Greater)', gpValue: 600, description: 'Quick-draw extradimensional artificer’s belt.', equipmentSourceId: 'equipment:8jNsUCsNe6PyenNZ' },
  ],
};

export const S10_DEPOT_SABOTAGE_ENCOUNTER = prepareEncounterTokens(RAW_S10_DEPOT_SABOTAGE_ENCOUNTER).encounter;
export const S10_CHASM_BOARDERS_ENCOUNTER = prepareEncounterTokens(RAW_S10_CHASM_BOARDERS_ENCOUNTER).encounter;
export const S10_BOILER_CAR_ENCOUNTER = prepareEncounterTokens(RAW_S10_BOILER_CAR_ENCOUNTER).encounter;
export const S10_HIGHBRIDGE_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S10_HIGHBRIDGE_CLIMAX_ENCOUNTER).encounter;
