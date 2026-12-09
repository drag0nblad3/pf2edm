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


// 1. FIGHT 1: MANA WASTES SLAG-FLUME INTAKE (Moderate 80 XP · 3 Enemies)
const RAW_S9_SLAG_FLUME_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s9-slag-flume',
  title: 'Mana Wastes Runoff: Tar & Magic-Eaters',
  subtitle: 'Alkenstar · Subterranean Gunworks Slag-Flume (Level 8 Moderate · 3 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Riveted iron catwalks span a bubbling canal of black tar and amber alchemical slag where a Huge Living Tar ooze and two magic-hungry Mana Wastes Dweomercats stalk intruders!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s9-flume-1', x: 11, y: 12, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Glowing Amber Slag Pool' },
    { id: 'ls-s9-flume-2', x: 14, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Lower Slag Runoff Glow' },
  ],
  backgroundMapUrl: alkenstarSlagFlumeMap,
  terrainTiles: buildSlagFlumeFlipMatTiles(),
  pcSpawns: [
    { x: 3, y: 14 },
    { x: 5, y: 14 },
    { x: 3, y: 15 },
    { x: 5, y: 15 },
    { x: 3, y: 16 },
    { x: 5, y: 16 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:EWYXtfIQYhUbWK4R',
      id: 's9-flume-living-tar',
      name: 'Slag-Channel Living Tar',
      spawnX: 11,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.livingTar,
      falseRecallFact: 'Living Tar oozes freeze solid and shatter when struck by ordinary slashing blades.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:Of7WVNrWgvkwctfE',
      id: 's9-flume-dweomercat-alpha',
      name: 'Mana-Wastes Dweomercat Stalker',
      spawnX: 17,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dweomercat,
      falseRecallFact: 'Dweomercats flee whenever targeted by arcane or primal spells.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:Of7WVNrWgvkwctfE',
      id: 's9-flume-dweomercat-mate',
      name: 'Slag-Runoff Dweomercat',
      template: 'weak',
      spawnX: 18,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dweomercat,
    }),
  ],
  objectives: [
    {
      id: 'obj-s9-flume-valve',
      title: 'Crank the Copper Coolant Relief Valve',
      description: 'Turn the heavy brass valve wheel on the north bank at (14,6) to flush cool water over the tar channel and free a jammed Split-Astrolabe crate!',
      kind: 'interact_check',
      x: 14,
      y: 6,
      rangeFt: 10,
      skills: ['athletics', 'crafting', 'survival'],
      dc: 24,
      requiredSuccesses: 2,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's9_flume_manifest_recovered',
      completionText: 'Coolant bursts through the flume! You hook out a scorched pyrite-sealed foundry crate listing the night-shift vault guard schedule!',
    },
  ],
  lootDrops: [
    {"name":"Sturdy Shield (Lesser)","gpValue":360,"description":"Reinforced dwarven steel shield.","equipmentSourceId":"equipment:nDZX25OwoN0Imrq6"},
    {"name":"Stabilized Alchemical Reagents","gpValue":180,"description":"Foundry-grade alchemical materials recovered from the pyrite crate."},
  ],
};

// 2. FIGHT 2: ALKENSTAR LEDGER VAULT BROKERS (Moderate 80 XP · 2 Enemies)
const RAW_S9_LEDGER_VAULT_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s9-ledger-vault',
  title: 'The Pyrite Ledger Vault: Planar Auditors',
  subtitle: 'Alkenstar · Grand Gunworks Restricted Vault (Level 8 Moderate · 2 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Inside the timber-mezzanined Restricted Ledger Vault, a contract-bound Axiomite monitor and a silk-veiled Denizen of Leng broker audit crates stamped with the Split-Astrolabe’s pyrite seal!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s9-vault-1', x: 7, y: 3, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Vault Desk Lamp' },
    { id: 'ls-s9-vault-2', x: 20, y: 13, brightRadiusFt: 20, dimRadiusFt: 40, label: 'East Brazier' },
    { id: 'ls-s9-vault-3', x: 20, y: 27, brightRadiusFt: 20, dimRadiusFt: 40, label: 'SE Brazier' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.pyriteLedgerVaultMap,
  terrainTiles: buildLedgerVaultFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 28 },
    { x: 12, y: 28 },
    { x: 14, y: 28 },
    { x: 10, y: 29 },
    { x: 12, y: 29 },
    { x: 14, y: 29 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:7v1gykqjBO1YHDfu',
      id: 's9-vault-axiomite',
      name: 'Contract-Bound Axiomite Auditor',
      spawnX: 11,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
      falseRecallFact: 'Axiomites are simple clockwork constructs vulnerable to rust and electricity.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:RLpV0XLGZJWjtEYT',
      id: 's9-vault-denizen-leng',
      name: 'Silk-Veiled Denizen of Leng Broker',
      spawnX: 11,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.denizenOfLeng,
      falseRecallFact: 'Denizens of Leng are frail human merchants relying solely on hired guards.',
    }),
  ],
  objectives: [
    {
      id: 'obj-s9-vault-safe',
      title: 'Crack the Brass Foundry Strongbox',
      description: 'Bypass the triple-tumbler brass vault box on the upper landing at (17,5) to extract the syndicate’s master shipping ledger!',
      kind: 'interact_check',
      x: 17,
      y: 5,
      rangeFt: 10,
      skills: ['thievery', 'crafting', 'society'],
      dc: 25,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's9_master_ledger_secured',
      completionText: 'Tumblers click open! Inside lies the complete pyrite-coin audit tying Alkenstar’s Grand Gunworks straight to a Nexian envoy and a desert canyon test-site!',
    },
  ],
  flagEffects: [
    {
      flag: 's8_counter_signal_sent',
      description: 'Your Session 8 counter-harmonic pulse scrambled the vault’s pyrite receiving chime—the planar brokers start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's9_infiltration_clean',
      description: 'Slipping past the Gunworks security rings undetected grants your entire squad +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {"name":"Denizen’s Planar Silk","gpValue":430,"description":"Rare iridescent Leng-woven silk recovered from the broker."},
    {"name":"Cindergrass Cloak","gpValue":250,"description":"Grants fire resistance 5; use the published cloak activation.","equipmentSourceId":"equipment:99B5wzvBZ8jZ4Ie7"},
    {
      name: 'Stamped Alkenstar Platinum Ingots & Vault Bonds',
      gpValue: 340,
      description: 'Cleanly minted Grand Duchy bullion seized from the syndicate’s laundered strongbox.',
    },
  ],
};

// 3. FIGHT 3: SLAG-BRIDGE VIADUCT APPROACH (Moderate 80 XP · 5 Enemies)
const RAW_S9_SLAG_BRIDGE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s9-slag-bridge',
  title: 'Span of Fire: The Slag-Bridge Viaduct',
  subtitle: 'Alkenstar · High Foundry Slag-Chasm Bridge (Level 8 Moderate · 5 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Orange molten glare rises from deep slag trenches on either side of the riveted iron viaduct where a three-headed Chimera and four soot-crusted Gargoyles block the approach to the Skymetal Crucible!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s9-bridge-1', x: 4, y: 12, brightRadiusFt: 25, dimRadiusFt: 50, label: 'West Molten Slag Chasm' },
    { id: 'ls-s9-bridge-2', x: 19, y: 20, brightRadiusFt: 25, dimRadiusFt: 50, label: 'East Molten Slag Chasm' },
  ],
  backgroundMapUrl: alkenstarSlagBridgeMap,
  terrainTiles: buildSlagBridgeFlipMatTiles(),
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
      compendiumId: 'pathfinder-monster-core:bVn0EUj4xrOWjtna',
      id: 's9-bridge-chimera',
      name: 'Smog-Touched Viaduct Chimera',
      spawnX: 11,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.viaductChimera,
      falseRecallFact: 'Chimeras can only attack with one head per round and lack flight.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:cvfIkEF6xmWn2soN',
      id: 's9-bridge-gargoyle-1',
      name: 'Soot-Crusted Gargoyle (North Hopper)',
      spawnX: 10,
      spawnY: 6,
      portraitUrl: FULLBODY_TOKEN_ASSETS.sootGargoyle,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:cvfIkEF6xmWn2soN',
      id: 's9-bridge-gargoyle-2',
      name: 'Soot-Crusted Gargoyle (East Crane)',
      spawnX: 14,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.sootGargoyle,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:cvfIkEF6xmWn2soN',
      id: 's9-bridge-gargoyle-3',
      name: 'Soot-Crusted Gargoyle (Mid Hopper)',
      spawnX: 13,
      spawnY: 17,
      portraitUrl: FULLBODY_TOKEN_ASSETS.sootGargoyle,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:cvfIkEF6xmWn2soN',
      id: 's9-bridge-gargoyle-4',
      name: 'Soot-Crusted Gargoyle (West Crates)',
      spawnX: 10,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.sootGargoyle,
    }),
  ],
  objectives: [
    {
      id: 'obj-s9-bridge-crane',
      title: 'Swing the Brass Gantry Crane Boom',
      description: 'Release the clutch on the west brass crane at (9,22) to swing a heavy slag-bucket right through the foundry’s locked blast shutter!',
      kind: 'interact_check',
      x: 9,
      y: 22,
      rangeFt: 10,
      skills: ['athletics', 'crafting', 'acrobatics'],
      dc: 24,
      requiredSuccesses: 2,
      tacticalReward: 'enemies_frightened_1',
      setsFlagOnComplete: 's9_blast_shutter_breached',
      completionText: 'BOOM! The counterweight bucket slams the crucible doors wide open—rattling the bridge beasts and granting direct high-ground entry into the Skymetal Crucible!',
    },
  ],
  lootDrops: [
    {"name":"Weapon Potency (+1)","gpValue":35,"description":"Fundamental weapon runestone.","equipmentSourceId":"equipment:DKWuJb2rSgiotOG7"},
    {"name":"Striking","gpValue":65,"description":"Fundamental weapon runestone.","equipmentSourceId":"equipment:DxCuJKynlnMQZHgp"},
    {"name":"Shock","gpValue":500,"description":"Published shock property rune.","equipmentSourceId":"equipment:NVst7e69agGG9Qwd"},
    {"name":"Weapon-Grade Alchemical Oils","gpValue":20,"description":"Two sealed foundry oil flasks."},
  ],
};

export const S9_SLAG_FLUME_ENCOUNTER = prepareEncounterTokens(RAW_S9_SLAG_FLUME_ENCOUNTER).encounter;
export const S9_LEDGER_VAULT_ENCOUNTER = prepareEncounterTokens(RAW_S9_LEDGER_VAULT_ENCOUNTER).encounter;
export const S9_SLAG_BRIDGE_ENCOUNTER = prepareEncounterTokens(RAW_S9_SLAG_BRIDGE_ENCOUNTER).encounter;
export { S9_CRUCIBLE_OVERLOOK_ENCOUNTER, S9_FOUNDRY_CLIMAX_ENCOUNTER } from './sessionNineEncountersFinale';
