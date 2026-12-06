import {
  CombatEncounterData,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';

const alkenstarSlagFlumeMap = FUTURE_SESSION_BATTLEMAPS.alkenstarSlagFlumeMap;
const alkenstarLedgerVaultMap = FUTURE_SESSION_BATTLEMAPS.alkenstarLedgerVaultMap;
const alkenstarSlagBridgeMap = FUTURE_SESSION_BATTLEMAPS.alkenstarSlagBridgeMap;
const alkenstarCrucibleOverlookMap = FUTURE_SESSION_BATTLEMAPS.alkenstarCrucibleOverlookMap;
const alkenstarGunworksMap = FUTURE_SESSION_BATTLEMAPS.alkenstarGunworksMap;

import { buildSlagFlumeFlipMatTiles, buildLedgerVaultFlipMatTiles, buildSlagBridgeFlipMatTiles, buildCrucibleOverlookFlipMatTiles, buildGunworksFoundryFlipMatTiles } from './sessionNineEncountersTerrain';

// 4. FIGHT 4: SKYMETAL CRUCIBLE OVERLOOK (Severe 120 XP · 4 Enemies)
const RAW_S9_CRUCIBLE_OVERLOOK_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s9-crucible-overlook',
  title: 'The Skymetal Crucible: Wyrm of Adamantine',
  subtitle: 'Alkenstar · Grand Gunworks Crucible Hall (Level 8 Severe · 4 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Four steel gantries bridge a sunken vat of glowing molten adamantine where a skymetal-fed Young Adamantine Dragon and three blazing Striding Fires guard the path to Furnace Hall Seven!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s9-cruc-1', x: 11, y: 15, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Molten Adamantine Crucible Vat' },
  ],
  backgroundMapUrl: alkenstarCrucibleOverlookMap,
  terrainTiles: buildCrucibleOverlookFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
    { x: 10, y: 29 },
    { x: 12, y: 29 },
    { x: 14, y: 29 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:CXoAvRxBt3bJ5IZQ',
      id: 's9-cruc-adamantine-dragon',
      name: 'Skymetal-Fed Young Adamantine Dragon',
      spawnX: 11,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.adamantineDragon,
      falseRecallFact: 'Adamantine Dragons are soft-scaled spellcasters vulnerable to non-magical bludgeoning blows.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:qdelXqVZKfk1MlAB',
      id: 's9-cruc-striding-fire-west',
      name: 'Crucible Striding Fire (West Gantry)',
      spawnX: 5,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arcaneElemental,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:qdelXqVZKfk1MlAB',
      id: 's9-cruc-striding-fire-east',
      name: 'Crucible Striding Fire (East Gantry)',
      spawnX: 18,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arcaneElemental,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:qdelXqVZKfk1MlAB',
      id: 's9-cruc-striding-fire-north',
      name: 'Crucible Striding Fire (North Rim)',
      spawnX: 15,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arcaneElemental,
    }),
  ],
  objectives: [
    {
      id: 'obj-s9-crucible-hood',
      title: 'Drop the Cast-Iron Crucible Damper Hood',
      description: 'Trip the foundry chain-lock on the east furnace wall at (19,11) to cap the glowing skymetal flare and claim an unmelted adamantine tuning bar!',
      kind: 'interact_check',
      x: 19,
      y: 11,
      rangeFt: 10,
      skills: ['athletics', 'arcana', 'nature'],
      dc: 25,
      requiredSuccesses: 2,
      tacticalReward: 'disable_hazards',
      setsFlagOnComplete: 's9_adamantine_bar_claimed',
      completionText: 'The heavy iron hood clangs down, capping the molten vat hazard and dropping a pure skymetal bar straight into your hands for Master Bruga’s dampener!',
    },
  ],
  flagEffects: [
    {
      flag: 's9_blast_shutter_breached',
      description: 'Breaching the blast shutter from the Slag-Bridge caught the crucible guardians mid-smelt—your squad gains +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {"name":"Unmelted Skymetal Resonator Ingot","gpValue":40,"description":"Rare adamantine-alloy resonance bar."},
    {"name":"Arboreal Boots (Greater)","gpValue":700,"description":"Greater scout boots; +2 item bonus to Acrobatics, plant terrain benefit and climb Speed.","equipmentSourceId":"equipment:rRAx62TLPTZSiaLD"},
  ],
};

// 5. FIGHT 5: GRAND GUNWORKS FOUNDRY FLOOR CLIMAX (Severe 120 XP · 7 Enemies + LIVE CUSTOMIZABLE BATTLEFIELD!)
const RAW_S9_FOUNDRY_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s9-foundry-climax',
  title: 'Grand Gunworks Climax: The Customized Forge Floor',
  subtitle: 'Alkenstar · Grand Gunworks Main Receiver Hall (Level 8 Severe · 7 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Furnace Hall Seven roars with heat—now physically reshaped by your chosen foundry modifications—as a profane Greater Herexen furnace-wraith, two Black-Powder Sulfur Zombies, and four Brimorak saboteurs defend the humming Mana Wastes Receiver Array!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s9-fnd-1', x: 5, y: 12, brightRadiusFt: 25, dimRadiusFt: 50, label: 'West Smelting Crucibles' },
    { id: 'ls-s9-fnd-2', x: 5, y: 18, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Lower Crucible Glow' },
    { id: 'ls-s9-fnd-3', x: 19, y: 22, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Brass Lens-Grinding Lamps' },
  ],
  backgroundMapUrl: alkenstarGunworksMap,
  terrainTiles: buildGunworksFoundryFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 26 },
    { x: 12, y: 26 },
    { x: 14, y: 26 },
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:ZlAzJNsHYz1ZtMVK',
      id: 's9-boss-greater-herexen',
      name: 'Furnace-Cursed Greater Herexen',
      spawnX: 9,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.undeadSpecter,
      falseRecallFact: 'Greater Herexens are living occultists unaffected by vitality energy or holy water.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:ekC1VHJtexh3AgVv',
      id: 's9-boss-sulfur-zombie-west',
      name: 'Black-Powder Sulfur Zombie (West)',
      spawnX: 7,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.zombieShambler,
      falseRecallFact: 'Sulfur Zombies crumble quietly when defeated without any explosive hazard.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:ekC1VHJtexh3AgVv',
      id: 's9-boss-sulfur-zombie-east',
      name: 'Black-Powder Sulfur Zombie (East)',
      spawnX: 16,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.zombieShambler,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:6UrgCT8MwC8CeGbu',
      id: 's9-boss-brimorak-1',
      name: 'Foundry Brimorak Saboteur (NW)',
      template: 'weak',
      spawnX: 8,
      spawnY: 5,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brimorakDemon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:6UrgCT8MwC8CeGbu',
      id: 's9-boss-brimorak-2',
      name: 'Foundry Brimorak Saboteur (NE)',
      template: 'weak',
      spawnX: 15,
      spawnY: 5,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brimorakDemon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:6UrgCT8MwC8CeGbu',
      id: 's9-boss-brimorak-3',
      name: 'Foundry Brimorak Saboteur (Lathes)',
      template: 'weak',
      spawnX: 19,
      spawnY: 17,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brimorakDemon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:6UrgCT8MwC8CeGbu',
      id: 's9-boss-brimorak-4',
      name: 'Foundry Brimorak Saboteur (Gear-Press)',
      template: 'weak',
      spawnX: 14,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brimorakDemon,
    }),
  ],
  objectives: [
    {
      id: 'obj-s9-receiver-array',
      title: 'Shatter the Mana Wastes Receiver Array',
      description: 'Disable the humming brass-and-pyrite tuning array bolted beside the east lens lathe at (19,20) to permanently blind the Split-Astrolabe’s Alkenstar listening station!',
      kind: 'interact_check',
      x: 19,
      y: 20,
      rangeFt: 10,
      skills: ['arcana', 'crafting', 'athletics', 'thievery'],
      dc: 25,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's9_receiver_array_destroyed',
      completionText: 'CRACK! The brass resonator shatters in golden sparks—staggering the Magma Scorpion Off-Guard and severing Alkenstar’s link to the Starstone harmonics!',
    },
  ],
  flagEffects: [
    {
      flag: 's9_mod_dead_magic_baffles',
      description: 'Your cracked dead-magic baffles scramble the Brimoraks’ and Magma Scorpion’s opening alignment—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's9_mod_steam_manifolds',
      description: 'Venting the steam manifolds masks your opening positioning—your squad gains +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's9_mod_slag_shunts',
      description: 'Priming the pyrite quench-valves steadies your vanguard for close-quarters forced-movement combos—your squad starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  terrainModifications: [
    {
      flag: 's9_mod_steam_manifolds',
      label: 'Vented Steam Manifolds',
      description: 'Thick hissing steam blankets the central iron grates, creating Difficult Terrain lanes and concealing mist clouds that slow melee bruisers and reward kiting or Stealth.',
      tiles: [
        { x: 7, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 8, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 9, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 10, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 13, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 14, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 15, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 7, y: 19, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 8, y: 19, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 14, y: 19, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 15, y: 19, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
      ],
      darknessZones: [
        { id: 'dz-s9-steam-west', x: 8, y: 18, radiusFt: 15, level: 'dim' },
        { id: 'dz-s9-steam-east', x: 15, y: 18, radiusFt: 15, level: 'dim' },
      ],
    },
    {
      flag: 's9_mod_dead_magic_baffles',
      label: 'Cracked Dead-Magic Baffles',
      description: 'Tilted steel blast-baffles add forward Cover barricades for your squad while venting unstable primal-magic hazard pockets beneath the northern enemy perches.',
      tiles: [
        { x: 9, y: 24, terrain: 'cover', label: 'Tilted Steel Blast-Baffle (PC Cover)' },
        { x: 15, y: 24, terrain: 'cover', label: 'Tilted Steel Blast-Baffle (PC Cover)' },
        { x: 10, y: 8, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 force', label: 'Cracked Primal-Surge Baffle Pocket' },
        { x: 14, y: 8, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 force', label: 'Cracked Primal-Surge Baffle Pocket' },
        { x: 17, y: 10, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 force', label: 'Cracked Primal-Surge Baffle Pocket' },
      ],
    },
    {
      flag: 's9_mod_slag_shunts',
      label: 'Opened Pyrite Slag Shunts',
      description: 'Unbolted drainage grates expose live molten slag trenches along the central forge aisles—ideal for Shove, Reposition, and forced-movement combos!',
      tiles: [
        { x: 6, y: 13, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 6, y: 14, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 6, y: 16, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 6, y: 17, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 16, y: 19, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 16, y: 20, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 16, y: 21, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
      ],
    },
  ],
  lootDrops: [
    {"name":"Alkenstar Precision Focusing Lenses","gpValue":280,"description":"Top-grade Grand Gunworks optical lenses."},
    {"name":"Armor Potency (+1)","gpValue":160,"description":"Armor potency runestone.","equipmentSourceId":"equipment:Ro3g2JpJXrKXVyEr"},
    {"name":"Resilient","gpValue":340,"description":"Resilient armor runestone.","equipmentSourceId":"equipment:eSjQgsl3pYkirOwk"},
    {"name":"140 gp","gpValue":140,"description":"Seized syndicate payroll."},
    {"name":"Elixir of Life (Moderate)","gpValue":150,"description":"Restores 5d6+12 HP and grants the published disease and poison save bonus."},
    {"name":"Elixir of Life (Moderate)","gpValue":150,"description":"Restores 5d6+12 HP and grants the published disease and poison save bonus."},
  ],
};

export const S9_CRUCIBLE_OVERLOOK_ENCOUNTER = prepareEncounterTokens(RAW_S9_CRUCIBLE_OVERLOOK_ENCOUNTER).encounter;
export const S9_FOUNDRY_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S9_FOUNDRY_CLIMAX_ENCOUNTER).encounter;
