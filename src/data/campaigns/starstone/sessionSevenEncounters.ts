import {
  CombatEncounterData,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';

const arodenBeaconMap = FUTURE_SESSION_BATTLEMAPS.arodenBeaconMap;
const arodenVaultMap = FUTURE_SESSION_BATTLEMAPS.arodenVaultMap;
const sluiceGateGearworksMap = FUTURE_SESSION_BATTLEMAPS.sluiceGateGearworksMap;

import { buildSluiceGateGearworksFlipMatTiles, buildArodenBeaconFlipMatTiles, buildArodenVaultFlipMatTiles } from './sessionSevenEncountersTerrain';


/**
 * ENCOUNTER 1 (Outer Beacon Ring — Moderate 80 XP for Level 6 Party, 5 foes, BYPASSABLE via s7_outer_ring_bypassed)
 * Conditional 60 XP thinning: s7_gear_vent_jammed keeps the kelp-bound Arboreal Warden sealed in the ballast well (-20 XP → 60 XP Low Threat!)
 * L4 Arboreal Warden (20 XP) + 2x L3 Snapping Flytrap (15 + 15 = 30 XP) + 2x L3 String Slime (15 + 15 = 30 XP) = 80 XP
 */
const RAW_BEACON_PATROL_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s7-beacon-patrol',
  title: 'Outer Ring Wake: Kelp-Choked Reef & Sluice Slimes',
  subtitle: 'Aroden’s Arch · Half-Submerged Outer Signal Ring (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Bronze resonance bells toll beneath the surf as the overgrown outer signal ring stirs! Twin snapping reef-flytraps lunge across the algae-slick octagonal deck while glistening sluice-channel string slimes ooze out of the tide drains—and a kelp-bound arboreal warden heaves up from the flooded ballast well unless you jammed the intake vent first!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s7-outer-core', x: 11, y: 15, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Aroden’s Arch Outer Beacon Core' },
  ],
  backgroundMapUrl: arodenBeaconMap,
  terrainTiles: buildArodenBeaconFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 25 },
    { x: 11, y: 26 },
    { x: 12, y: 26 },
    { x: 13, y: 25 },
  ],
  flagEffects: [
    {
      flag: 's7_gear_vent_jammed',
      description: 'Your copper shim locks the intake ballast grate—sealing the Reef-Root Arboreal Warden below (-20 XP, 60 XP Low Threat)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's7_aroden_ward_invoked',
      description: 'The First Age navigator’s liturgy steadies your squad against the surge—every Pathfinder begins Blessed (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's6_hydrographic_charts_saved',
      description: 'Corin Vance’s slack-tide callouts from the Wave-Chaser catch the reef predators Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  objectives: [
    {
      id: 'obj-s7-outer-beacon-shunt',
      kind: 'interact_check',
      title: 'Align the Outer Beacon Resonance Shunt',
      description:
        'Move adjacent to the glowing Azlanti Beacon Lantern (11,15) and reset its brass shutter before Round 4 to bathe the deck in steadying golden light!',
      x: 11,
      y: 15,
      skills: ['arcana', 'crafting', 'thievery'],
      dc: 22,
      actions: 1,
      requiredSuccesses: 1,
      maxRound: 4,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's7_beacon_shunt_aligned',
      completionText: 'The outer beacon prism snaps into true First Age alignment, washing the stone deck in warm golden light—every Pathfinder gains Blessed (+1 attacks)!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:0rm0UDbXvwg4sSxQ',
      id: 's7-outer-reef-warden',
      name: 'Kelp-Bound Arboreal Warden',
      spawnX: 11,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arborealRegent,
      tokenColor: '#15803d',
      conditionalFlag: 's7_gear_vent_jammed',
      spawnOnlyIfFlag: false,
      falseRecallFact: 'Arboreal wardens are waterlogged constructs immune to fire and axe blows.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:vRAdYovWcy2euwuL',
      id: 's7-outer-flytrap-1',
      name: 'Reef-Crest Snapping Flytrap (West)',
      spawnX: 9,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.snappingFlytrap,
      tokenColor: '#0f766e',
      falseRecallFact: 'Snapping flytraps are rooted in place and cannot lunge across wet flagstones or swallow prey.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:vRAdYovWcy2euwuL',
      id: 's7-outer-flytrap-2',
      name: 'Reef-Crest Snapping Flytrap (East)',
      spawnX: 13,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.snappingFlytrap,
      tokenColor: '#0f766e',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:r3EXyntNIazKf2gP',
      id: 's7-outer-slime-1',
      name: 'Sluice-Channel String Slime (West)',
      spawnX: 6,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.stringSlime,
      tokenColor: '#4d7c0f',
      falseRecallFact: 'String slimes are ordinary kelp tangles vulnerable to critical precision strikes.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:r3EXyntNIazKf2gP',
      id: 's7-outer-slime-2',
      name: 'Sluice-Channel String Slime (East)',
      spawnX: 16,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.stringSlime,
      tokenColor: '#4d7c0f',
    }),
  ],
  lootDrops: [
    {
      name: 'Azlanti Bronze Compass-Key & Coral-Set Silver (75 gp)',
      gpValue: 75,
      description: 'First Age astrolabe dial recovered from the sentinel housing alongside 75 gp in salt-bright Azlanti silver.',
    },
    {
      name: 'Lesser Sea Touch Elixir',
      gpValue: 22,
      description: 'Grants a 20-foot swim Speed for 10 minutes.',
    },
    { name: 'Lesser Sea Touch Elixir', gpValue: 22, description: 'Second intact elixir from the beacon coffer.' },
    { name: 'Scroll of Water Breathing (Rank 2)', gpValue: 12, description: 'Waterproof scroll for the submerged descent.' },
  ],
};

/**
 * ENCOUNTER 2 (Inner Beacon Gearworks — Moderate 80 XP Solo Mini-Boss for Level 6 Party, 1 foe)
 * L8 Golem (80 XP) = 80 XP
 */
const RAW_GUARDIAN_SOLO_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s7-guardian-solo',
  title: 'The Sluice-Gate Warden: First Age Clockwork Golem',
  subtitle: 'Aroden’s Arch · Central Gearworks Landing (Moderate · 80 XP · Solo Mini-Boss)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Twin bronze iris-doors groan open around the central gear-pit—and a colossal First Age guardian clad in verdigris bronze and sacred coral steps onto the deck alone! Saltwater cascades from its articulated shoulders as runes flare across its chest-plate, barring the spiral stair down to the submerged Relay Vault.',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s7-solo-core', x: 11, y: 15, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Blazing Azlanti Beacon Core' },
  ],
  backgroundMapUrl: sluiceGateGearworksMap,
  terrainTiles: buildSluiceGateGearworksFlipMatTiles(),
  pcSpawns: [
    { x: 18, y: 15 },
    { x: 19, y: 16 },
    { x: 20, y: 15 },
    { x: 20, y: 17 },
  ],
  flagEffects: [
    {
      flag: 's7_warden_pressure_bled',
      description: 'Bleeding steam pressure from the airlock manifold slows the waking guardian—it starts Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's7_acoustic_echo_masked',
      description: 'Your counter-cadence down the brass speaking-tube lets the squad strike before the guardian locks bearing (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's6_coral_gear_found',
      description: 'Studying the Tide-Needle’s coral-bound gear reveals the golem’s joint seams—every Pathfinder starts Blessed (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  objectives: [
    {
      id: 'obj-s7-vent-mainspring',
      kind: 'interact_check',
      title: 'Dump the Auxiliary Mainspring Clutch',
      description:
        'Move adjacent to the Grinding Bronze Clockwork Gears (14,17) and trip the pressure clutch before Round 4 to stagger the Clockwork Golem!',
      x: 14,
      y: 17,
      skills: ['crafting', 'thievery', 'athletics'],
      dc: 22,
      actions: 1,
      requiredSuccesses: 1,
      maxRound: 4,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's7_mainspring_vented',
      completionText: 'A plume of white steam roars out of the gear-pit as the relay clutch snaps loose—leaving the towering Clockwork Golem Off-Guard!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:HZHEXtTSAxAC01N4',
      id: 's7-solo-clockwork-golem',
      name: 'Aroden’s Arch Clockwork Golem',
      size: 'Huge',
      spawnX: 10,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.clockworkGolem,
      tokenColor: '#b45309',
      falseRecallFact: 'First Age golems have no arcane resistances and are easily slowed by simple frost cantrips.',
    }),
  ],
  lootDrops: [
    {
      name: '+1 Striking Returning Javelin',
      gpValue: 155,
      description: 'Azlanti brass First Age spear-rod inscribed with +1 Potency, Striking, and Returning runes (2d6 piercing, thrown 30 ft).',
    },
    {
      name: 'Scroll of Haste (Rank 3)',
      gpValue: 45,
      description: 'A sealed Azlanti vellum cylinder recovered from the guardian’s maintenance niche.',
    },
    {
      name: 'Scroll of Dispel Magic (Rank 2)',
      gpValue: 20,
      description: 'A sealed Azlanti vellum cylinder recovered from the guardian’s maintenance niche.',
    },
  ],
};

/**
 * ENCOUNTER 3 (Climax — Severe 120 XP for Level 6 Party, 3 foes)
 * L7 Azarketi Tide Tamer (60 XP) + L6 Weak Clockwork Soldier (L5 = 30 XP) + L5 Stalker Automaton (30 XP) = 120 XP
 */
const RAW_RELAY_VAULT_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s7-relay-vault-climax',
  title: 'The Submerged Relay Vault: Split-Astrolabe Ambush',
  subtitle: 'Aroden’s Arch · Flooded Azlanti Relay Sanctum (Severe · 120 XP)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Beneath a shaft of turquoise sea-light stands the circular golden astrolabe floor of Aroden’s Arch—and waiting beside its blazing cyan Resonance Crystal is Tide-Archivist Selene Varr of the Split-Astrolabe cabal! Raising a crackling Alkenstar pyrite rod, she commands two rewired First Age clockworks forward as the slack-tide clock ticks toward zero!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s7-vault-crystal', x: 11, y: 15, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Blazing Cyan Aroden Resonance Crystal' },
    { id: 'ls-s7-vault-sunbeam', x: 11, y: 7, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Sunlit Underwater Colonnade Shaft' },
  ],
  backgroundMapUrl: arodenVaultMap,
  terrainTiles: buildArodenVaultFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 22 },
    { x: 11, y: 23 },
    { x: 12, y: 23 },
    { x: 13, y: 22 },
  ],
  flagEffects: [
    {
      flag: 's7_selene_rattled',
      description: 'Calling out Selene’s Escadar leak rattles her opening timing—the cabal squad starts Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's7_azlanti_rubrics_matched',
      description: 'Kreighton Shaine & Tessa Vane’s First Age rubrics let your squad read the vault’s harmonic floor lines (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's7_diver_stabilized',
      description: 'Rescued diver Rina Voss’s warning about Selene’s crossfire angles steadies your aim—every Pathfinder starts Blessed (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  objectives: [
    {
      id: 'obj-s7-stabilize-crystal',
      kind: 'interact_check',
      title: 'Stabilize the Aroden Resonance Crystal',
      description:
        'Move adjacent to the central Resonance Crystal (11,15) and complete 2 calibration checks before Round 5 to break Selene’s pyrite tuning-lock!',
      x: 11,
      y: 15,
      skills: ['arcana', 'crafting', 'occultism', 'religion'],
      dc: 22,
      actions: 1,
      requiredSuccesses: 2,
      maxRound: 5,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's7_crystal_stabilized',
      completionText: 'A clear golden chime rings across the flooded rotunda as the Resonance Crystal rejects Selene’s pyrite rod—staggering Tide-Archivist Selene Varr Off-Guard!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:jTszZSs0K6vOqidM',
      id: 's7-boss-selene-varr',
      name: 'Tide-Archivist Selene Varr',
      spawnX: 11,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seleneVarr,
      tokenColor: '#7c3aed',
      falseRecallFact: 'Azarketi tide tamers fight only at melee range and lack any ranged weapon or aquatic mobility.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:7xZDgCCOkbDAv4Sm',
      id: 's7-vault-clockwork-soldier',
      name: 'Rewired Azlanti Clockwork Soldier',
      spawnX: 8,
      spawnY: 15,
      template: 'weak',
      portraitUrl: FULLBODY_TOKEN_ASSETS.azlantiClockworkSoldier,
      tokenColor: '#0f766e',
      falseRecallFact: 'Clockwork soldiers have short reach and cannot strike foes two squares away with their halberds.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:DPPATAIrZ7rJJtJG',
      id: 's7-vault-stalker-automaton',
      name: 'Azlanti Relay Stalker Automaton',
      spawnX: 15,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.glassChoirGolem,
      tokenColor: '#0284c7',
      falseRecallFact: 'Stalker automatons are mindless iron shells with no stealth capability or arcane core.',
    }),
  ],
  lootDrops: [
    {
      name: 'Azlanti Wayfinder-Clasp of the Deep (Level 6 Permanent)',
      gpValue: 240,
      description: 'Filigreed bronze-and-aquamarine clasp fitting onto any Wayfinder—grants constant Water Breathing and a +1 item bonus to Athletics (Swim) checks.',
    },
    {
      name: 'Selene’s Pyrite Tuning-Rod & Split-Astrolabe Coin Pouch (85 gp)',
      gpValue: 85,
      description: 'An Alkenstar-forged harmonic calibration rod stamped with Escadar cipher marks plus 85 gp in minted trade gold.',
    },
  ],
};

export const S7_BEACON_PATROL_ENCOUNTER = prepareEncounterTokens(RAW_BEACON_PATROL_ENCOUNTER).encounter;
export const S7_GUARDIAN_SOLO_ENCOUNTER = prepareEncounterTokens(RAW_GUARDIAN_SOLO_ENCOUNTER).encounter;
export const S7_RELAY_VAULT_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_RELAY_VAULT_CLIMAX_ENCOUNTER).encounter;
