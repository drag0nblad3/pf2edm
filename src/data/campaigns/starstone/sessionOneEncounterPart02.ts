import {
  CampaignState,
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import { instantiateCreature } from '../../../lib/bestiary';
import { FULLBODY_TOKEN_ASSETS, FUTURE_SESSION_BATTLEMAPS, NPC_GENERATED_PORTRAITS } from '../../tokenAssets';
import sunkenVaultMap from '../../../assets/images/sunken_vault_battlemap_1796053627331.jpg';
import puddlesDocksMap from '../../../assets/images/puddles_docks_battlemap_1796062573089.jpg';
import { buildVaultFlipMatTiles, buildPuddlesDocksFlipMatTiles } from './sessionOneEncounterPart01';

const RAW_VAULT_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-sunken-starstone-vault',
  title: 'Confirmation Trial: The Sunken Starstone Antechamber',
  subtitle: '26×15 Landscape Vault · Stepped Circular Dais, Carved Pillars & 4 Wall Sconces',
  severity: 'Moderate',
  xpReward: 75,
  description:
    'Beneath ruined Siege Tower Seven outside Absalom’s northern walls, four iron wall sconces and a pulsing Starstone sigil cast pools of flickering amber light across a wide subterranean chamber. Four massive carved pillars throw long wedges of shadow toward the collapsed corner rubble while an Aspis Consortium crew drives a caustic cistern ooze stirred from the flooded vault drains toward the Starstone dais.',
  gridWidth: 26,
  gridHeight: 15,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-n', x: 12, y: 1, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Wall Sconce' },
    { id: 'ls-s', x: 12, y: 13, brightRadiusFt: 15, dimRadiusFt: 30, label: 'South Wall Sconce' },
    { id: 'ls-w', x: 1, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Wall Sconce' },
    { id: 'ls-e', x: 24, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Wall Sconce' },
    { id: 'ls-dais', x: 12, y: 7, brightRadiusFt: 10, dimRadiusFt: 20, label: 'Starstone Dais Glow' },
  ],
  darknessZones: [],
  backgroundMapUrl: sunkenVaultMap,
  terrainTiles: buildVaultFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 13 },
    { x: 11, y: 13 },
    { x: 14, y: 13 },
    { x: 15, y: 13 },
  ],
  lootDrops: [
    { name: '+1 Handwraps of Mighty Blows', equipmentSourceId: 'equipment:FNDq4NFSN0g2HKWO', gpValue: 35, description: 'Recovered from the Aspis expedition satchel.' },
    { name: 'Minor Healing Potion', gpValue: 4, description: 'Restores 1d8 HP (1◆ Interact).' },
  ],
  flagEffects: [
    {
      flag: 'tessa_vault_key',
      description: 'Tessa’s Bypass Sigil cycles the dry gallery grate, granting +2 to party initiative in the Antechamber.',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 'kreighton_bypass_rubbing',
      description: 'Master Kreighton Shaine’s Azlanti shutoff cadence steadies the Starstone dais (+2 to party initiative here, and strips the Sanctum Construct’s physical resistance ahead).',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 'courier_intercepted',
      description: 'Intercepting the Aspis courier prevents their reserve mercenary from arriving.',
      effectType: 'enemy_reinforcement_removed',
    },
    {
      flag: 'docks_ambush_cleared',
      description: 'Clearing the Puddles dock smugglers grants +2 to party initiative in the Vault.',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 'masters_tactics_boon',
      description: 'Master Marcos Farabellus’s Swords-School formation drill grants +2 to party initiative.',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 'sparring_trial_won',
      description: 'Victory in the Grand Lodge Sparring Yard sharpens squad reflexes (+2 to party initiative).',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 'secret_stair_discovered',
      description: 'Flanking through the ventilation tunnel catches Aspis forces Off-Guard on Round 1.',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-monster-core:9InGpxq5xbbHaL9f',id:'sunken-cistern-ooze',name:'Sunken Vault Cistern Ooze',spawnX:12,spawnY:7,spawnElevationFt:2.5,portraitUrl:FULLBODY_TOKEN_ASSETS.sewerOoze,tokenColor:'#4D7C0F',falseRecallFact:'Vault cistern oozes are vulnerable to critical hits and precision stabs aimed at their central nucleus.'}),
    {
      id: 'aspis-duelist',
      name: 'Aspis Bronze Blade',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 9,
      ac: 15,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 4, reflex: 6, will: 4 },
      skills: { acrobatics: 5, intimidation: 5 },
      weapons: [
        {
          id: 'aspis-rapier',
          name: 'Aspis Rapier',
          group: 'sword',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 1,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Deadly d8', 'Finesse'],
        },
      ],
      abilities: [
        {
          name: 'Consortium Taunt',
          oncePerTargetPerEncounter: true,
          actions: 1,
          description: 'Intimidates a foe within 30 ft (Will DC 14 or Frightened 1). A target can be affected only once per encounter, regardless of its save.',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 14,
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Aspis Bronze agents carry hidden poison vials and always strike with Fortitude-draining venom.',
      tactics: 'melee_flanker',
      spawnX: 10,
      spawnY: 8,
      spawnElevationFt: 2.5,
      tokenColor: '#B84A4A',
    },
    {
      id: 'aspis-sapper',
      name: 'Aspis Gallery Crossbowman',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 5,
      saves: { fortitude: 3, reflex: 6, will: 4 },
      skills: { stealth: 5, thievery: 5 },
      weapons: [
        {
          id: 'aspis-xbow',
          name: 'Crossbow',
          group: 'crossbow',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 0,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 120,
          reachFt: 5,
          reload: 1,
          loaded: true,
          traits: [],
        },
        {
          id: 'aspis-dagger',
          name: 'Dagger',
          group: 'knife',
          attackBonus: 5,
          damageDice: 1,
          damageDie: 4,
          damageBonus: 1,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile', 'Finesse'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'These marksmen use repeating crossbows that never require reloading and shoot through solid stone.',
      tactics: 'ranged_skirmisher',
      spawnX: 13,
      spawnY: 2,
      spawnElevationFt: 0,
      tokenColor: '#9D4F5E',
    },
    {
      id: 'aspis-reinforcement',
      name: 'Aspis Mercenary Enforcer',
      level: -1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 8,
      ac: 15,
      speedFt: 25,
      perception: 4,
      saves: { fortitude: 5, reflex: 4, will: 3 },
      skills: { athletics: 5 },
      weapons: [
        {
          id: 'aspis-axe',
          name: 'Battle Axe',
          group: 'axe',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 1,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Sweep'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'Consortium enforcers are trained fighters with Reactive Strike on every approach.',
      tactics: 'melee_flanker',
      spawnX: 15,
      spawnY: 8,
      spawnElevationFt: 2.5,
      tokenColor: '#A14646',
      conditionalFlag: 'courier_intercepted',
      spawnOnlyIfFlag: false,
    },
  ],
};

export const VAULT_CLIMAX_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_VAULT_CLIMAX_ENCOUNTER).encounter;

const RAW_PUDDLES_DOCKS_ENCOUNTER: CombatEncounterData = {
  id: 'enc-puddles-docks-smugglers',
  title: 'Dusk Warehouse at the Puddles Docks',
  subtitle: '24×32 Night Flip-Mat · Harbor Water, Pier Lanterns & Stacked Cargo Terraces',
  severity: 'Low',
  xpReward: 60,
  description:
    'Salt fog clings to the sagging timber pier of Absalom’s half-flooded Puddles district. Three hanging pier lanterns carve amber pools out of the night as Aspis harbor bosun "Iron-Hook" Vorn steps from behind the brass-bound cargo crates alongside a snickering bilge-slip grindylow, swinging his weighted boarding hook to hold the wharf!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dark',
  lightSources: [
    { id: 'dock-l1', x: 13, y: 9, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Pier Lantern' },
    { id: 'dock-l2', x: 8, y: 21, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Warehouse Lantern' },
    { id: 'dock-l3', x: 19, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Bollard Lantern' },
  ],
  darknessZones: [],
  backgroundMapUrl: puddlesDocksMap,
  terrainTiles: buildPuddlesDocksFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
    { x: 11, y: 28 },
  ],
  lootDrops: [
    { name: 'Smuggler’s Manifest & 12 gp', gpValue: 12, description: 'Lists an Alkenstar pyrite shipment headed to Siege Tower Seven.' },
    { name: "Lesser Alchemist's Fire (×2)", gpValue: 6, description: '1d8 fire + 1 persistent fire damage.' },
  ],
  objectives: [
    {
      id: 'obj-s1-dock-hoist',
      kind: 'interact_check',
      title: 'Drop the Overhead Cargo Sling',
      description:
        'Cut the taut harbor winch rope to drop a net of timber barrels across "Iron-Hook" Vorn’s lane, rattling his footing and securing an undamaged sample crate.',
      x: 12,
      y: 22,
      skills: ['thievery', 'athletics'],
      dc: 15,
      actions: 1,
      requiredSuccesses: 1,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's1_dock_hoist_dropped',
      bonusLoot: {
        name: 'Intact Pyrite Sample Vial',
        gpValue: 8,
        description: 'Saved unbroken from the smuggled cargo sling.',
      },
      completionText:
        'The timber sling crashes across the planks—Vorn stumbles Off-Guard and a sealed Alkenstar reagent vial rolls cleanly to your feet!',
    },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-npc-core:XrXTfNGxEWLE9Qqb',id:'dock-bosun-boss',name:'"Iron-Hook" Vorn (Puddles Dock-Boss)',template:'weak',spawnX:11,spawnY:18,portraitUrl:FULLBODY_TOKEN_ASSETS.ironHookVorn,tokenColor:'#A8564B',falseRecallFact:'Vorn wears iron-lined dock leathers granting resistance to slashing damage and cannot be tripped.'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:sC4B1pjGrKFXhjOQ',id:'dock-bilge-grindylow',name:'Bilge-Slip Grindylow',spawnX:15,spawnY:16,portraitUrl:FULLBODY_TOKEN_ASSETS.grindylowLookout,tokenColor:'#3F7B70',falseRecallFact:'Grindylows cannot survive out of seawater and lose their footing on dry timber planks.'}),
  ],
};

export const PUDDLES_DOCKS_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_PUDDLES_DOCKS_ENCOUNTER).encounter;

/**
 * 26x15 (16:9 widescreen) Cairnlands Ruined Causeway terrain map.
 * Aligned to cairnlands_causeway_battlemap artwork:
 * - Ruined north/south siege walls with breaches & corner turrets
 * - Sunken central stream gully (-2.5 ft water) beneath the stone bridge
 * - Mossy rubble mounds (Difficult Terrain) & overturned supply carts (Low Cover +2 AC)
 */
