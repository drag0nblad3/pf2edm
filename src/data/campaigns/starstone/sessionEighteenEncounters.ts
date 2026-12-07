import type { CombatEncounterData } from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  buildLoopingRotundaFlipMatTiles,
  buildFrozenStacksGrandMatTiles,
  buildPendulumVaultGrandMatTiles,
  buildEscapementClimaxColossalMatTiles,
} from './sessionEighteenEncountersTerrain';

/**
 * Act V · Session 18 Combat Encounters (Level 15)
 * The Clockwork Library of Talmandor's Wake (Arcane Mystery Side Story)
 *
 * Uses existing bundled maps/tokens as temporary stand-ins where bespoke Act V
 * art is queued (see TODO(act5-art) comments & ACT_FIVE_ART_PREP_MANIFEST).
 */

const clockworkLibraryMap = FUTURE_SESSION_BATTLEMAPS.clockworkLibraryMap;
// TODO(act5-art): swap stand-in maps to talmandorOrreryStacksMap & talmandorPendulumVaultMap once generated
const frozenStacksMap = FUTURE_SESSION_BATTLEMAPS.arodenVaultMap;
const pendulumVaultMap = FUTURE_SESSION_BATTLEMAPS.sluiceGateGearworksMap;

// 1. FIGHT 1: THE LOOPING ENTRY ROTUNDA (Level 15 Moderate · 80 XP · 4 Foes · 24×32 Standard)
const RAW_S18_ROTUNDA_LOOP_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s18-rotunda-loop',
  title: 'The Looping Entry Rotunda',
  subtitle: 'Talmandor’s Wake · Resetting Archive Foyer (Level 15 Moderate · 24×32 Standard Flip-Mat)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Brass gears click backward in unison as ghostly pre-Earthfall librarians flicker and vanish! From the spinning bronze catalogue desks surge twin shimmering Assault Alloys alongside a pair of relentless Axis Venator aeons patrolling the seventeen-minute time loop!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s18-f1-1', x: 11, y: 15, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Central Bronze Astrolabe Index' },
  ],
  backgroundMapUrl: clockworkLibraryMap,
  terrainTiles: buildLoopingRotundaFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 24 },
    { x: 11, y: 24 },
    { x: 13, y: 24 },
    { x: 9, y: 26 },
    { x: 11, y: 26 },
    { x: 13, y: 26 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:gCbqUxncPyprgyN5',
      id: 's18-rotunda-alloy-west',
      name: 'Orichalcum Assault Alloy (West)',
      spawnX: 8,
      spawnY: 10,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.assaultAlloy
      portraitUrl: FULLBODY_TOKEN_ASSETS.clockworkEnforcer,
      falseRecallFact: 'Assault Alloys are fragile metal shards that shatter against ordinary blades.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:gCbqUxncPyprgyN5',
      id: 's18-rotunda-alloy-east',
      name: 'Orichalcum Assault Alloy (East)',
      spawnX: 15,
      spawnY: 10,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.assaultAlloy
      portraitUrl: FULLBODY_TOKEN_ASSETS.clockworkEnforcer,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:QkjZNv3kb7BErPHR',
      id: 's18-rotunda-venator-west',
      name: 'Axis Archive Venator (West)',
      spawnX: 7,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.venatorAeon
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
      falseRecallFact: 'Venator aeons cannot track planar intruders or strike with precise ranged beams.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:QkjZNv3kb7BErPHR',
      id: 's18-rotunda-venator-east',
      name: 'Axis Archive Venator (East)',
      spawnX: 16,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.venatorAeon
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
    }),
  ],
  flagEffects: [
    {
      flag: 's18_loop_cadence_timed',
      description: 'Mapping the exact seventeen-minute gear-reset intervals catches the rotunda patrols mid-turn (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Pre-Earthfall Orichalcum Index Seals (550 gp)',
      gpValue: 550,
      description: 'Pristine Azlanti library clearance seals recovered from the bronze catalogue desks.',
    },
  ],
};

// 2. FIGHT 2: WARDENS OF THE FROZEN STACKS (Level 15 Moderate · 80 XP · 4 Foes · 30×40 Grand Flip-Mat · Bypassable!)
const RAW_S18_FROZEN_STACKS_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s18-frozen-stacks',
  title: 'Wardens of the Frozen Stacks',
  subtitle: 'Talmandor’s Wake · Stacks of Frozen Yesterday (Level 15 Moderate · 30×40 Grand Flip-Mat)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Arcane runes flare cobalt blue across concentric brass bookshelves as an Adult Rune Dragon unfolds its script-etched wings above the frozen celestial orrery! Flanking the dais stand a towering Iron Warden and twin hovering Akhana aeons weaving glowing threads of stasis!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s18-f2-1', x: 14, y: 18, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Frozen Celestial Orrery Core' },
  ],
  backgroundMapUrl: frozenStacksMap,
  terrainTiles: buildFrozenStacksGrandMatTiles(),
  pcSpawns: [
    { x: 12, y: 31 },
    { x: 14, y: 31 },
    { x: 16, y: 31 },
    { x: 12, y: 33 },
    { x: 14, y: 33 },
    { x: 16, y: 33 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:BV71Dm2SSAObPp0W',
      id: 's18-stacks-rune-dragon',
      name: 'First Age Archive Rune Dragon',
      spawnX: 13,
      spawnY: 8,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.runeDragon
      portraitUrl: FULLBODY_TOKEN_ASSETS.starstoneDrake,
      falseRecallFact: 'Rune Dragons are purely mundane lizards with no counterspell wards or breath magic.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:085JMzkQqhNEWWWL',
      id: 's18-stacks-akhana-west',
      name: 'Memory-Thread Akhana (West)',
      spawnX: 9,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.akhanaAeon
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:085JMzkQqhNEWWWL',
      id: 's18-stacks-akhana-east',
      name: 'Memory-Thread Akhana (East)',
      spawnX: 20,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.akhanaAeon
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:NqbaJG3tPG0NGJud',
      id: 's18-stacks-iron-warden',
      name: 'Azlanti Folio Iron Warden',
      spawnX: 14,
      spawnY: 18,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.azlantiIronWarden
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianGuardian,
    }),
  ],
  flagEffects: [
    {
      flag: 's14_singing_scarab_relic',
      description: 'Akhet-Ra’s First Age harmonic key hums across the archive shelves—disrupting the stasis wards (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'First Age Illuminated Star-Folios (700 gp)',
      gpValue: 700,
      description: 'Unburned pre-Earthfall celestial treatises prized by Master Sorrina Westyr’s Grand Archive.',
    },
  ],
};

// 3. FIGHT 3: THE PENDULUM VAULT (Level 15 Moderate · 80 XP · 3 Foes · 30×40 Grand Flip-Mat)
const RAW_S18_PENDULUM_VAULT_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s18-pendulum-vault',
  title: 'The Pendulum Vault',
  subtitle: 'Talmandor’s Wake · Escapement Span (Level 15 Moderate · 30×40 Grand Flip-Mat)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Colossal brass pendulums sweep past the starry abyss on either side of the gear-bridge! Perched before the failsafe lectern, a gleaming gilded Clockwork Dragon winds its mainspring with a deafening roar while twin Spiral Centurions lock shields across the span!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s18-f3-1', x: 14, y: 12, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Failsafe Lectern Celestial Beacon' },
  ],
  backgroundMapUrl: pendulumVaultMap,
  terrainTiles: buildPendulumVaultGrandMatTiles(),
  pcSpawns: [
    { x: 12, y: 31 },
    { x: 14, y: 31 },
    { x: 16, y: 31 },
    { x: 12, y: 33 },
    { x: 14, y: 33 },
    { x: 16, y: 33 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:44cDgnq0KY88X70E',
      id: 's18-vault-clockwork-dragon',
      name: 'Gilded Archive Clockwork Dragon',
      spawnX: 13,
      spawnY: 9,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.clockworkDragon
      portraitUrl: FULLBODY_TOKEN_ASSETS.adamantineDragon,
      falseRecallFact: 'Clockwork Dragons are slow groundbound statues unable to fly or exhale flame.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:5Gw0j1Qbh1uXUhkj',
      id: 's18-vault-centurion-west',
      name: 'Vault Spiral Centurion (West)',
      spawnX: 10,
      spawnY: 18,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.spiralCenturion
      portraitUrl: FULLBODY_TOKEN_ASSETS.azlantiClockworkSoldier,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:5Gw0j1Qbh1uXUhkj',
      id: 's18-vault-centurion-east',
      name: 'Vault Spiral Centurion (East)',
      spawnX: 19,
      spawnY: 18,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.spiralCenturion
      portraitUrl: FULLBODY_TOKEN_ASSETS.azlantiClockworkSoldier,
    }),
  ],
  flagEffects: [
    {
      flag: 's18_pendulum_braked',
      description: 'Jamming the upper brass escapement counterweights throws the vault guardians off rhythm—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Staff of the Unblinking Eye (Major)',
      gpValue: 4000,
      description: 'All-seeing First Age divination staff resting across the Pendulum Vault’s celestial index pedestal.',
      equipmentSourceId: 'equipment:APjEozp9ibSFV7zM',
    },
  ],
};

// 4. FIGHT 4: HEART OF THE ESCAPEMENT (Level 15 Severe · 120 XP · 3 Foes · 36×48 Colossal Battlemat)
const RAW_S18_ESCAPEMENT_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s18-escapement-climax',
  title: 'Heart of the Escapement',
  subtitle: 'Talmandor’s Wake · Grand Clock-Face Dome (Level 15 Severe · 36×48 Colossal Battlemat)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'The seventeen-minute loop groans toward collapse inside the colossal domed clock-face chamber! Floating above the failsafe lectern, a four-armed Bythos time-aeon unleashes the archive’s ultimate defenders: a Gargantuan brass-and-marble Animated Colossus and a shimmering Adult Phase Dragon slipping between frozen seconds!',
  gridWidth: 36,
  gridHeight: 48,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s18-f4-1', x: 17, y: 22, brightRadiusFt: 45, dimRadiusFt: 90, label: 'Grand Escapement Failsafe Core' },
  ],
  backgroundMapUrl: clockworkLibraryMap,
  terrainTiles: buildEscapementClimaxColossalMatTiles(),
  pcSpawns: [
    { x: 15, y: 37 },
    { x: 17, y: 37 },
    { x: 19, y: 37 },
    { x: 15, y: 39 },
    { x: 17, y: 39 },
    { x: 19, y: 39 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:oLfyxHNz8IX06ZcU',
      id: 's18-boss-bythos',
      name: 'Chronos-Warden Bythos',
      spawnX: 17,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.bythosAeon
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
      falseRecallFact: 'Bythos aeons cannot warp time, age targets, or teleport across the chamber.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:G0BuqHfjITO4ZLi3',
      id: 's18-boss-animated-colossus',
      name: 'Talmandor Prime Colossus',
      spawnX: 16,
      spawnY: 8,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.animatedColossus
      portraitUrl: FULLBODY_TOKEN_ASSETS.clockworkGolem,
      falseRecallFact: 'Animated Colossi are slow museum relics with short reach and brittle marble plating.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:IpceyxBj5kTkmQWx',
      id: 's18-boss-phase-dragon',
      name: 'Echo-Rift Phase Dragon',
      spawnX: 23,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.phaseDragon
      portraitUrl: FULLBODY_TOKEN_ASSETS.starstoneDrake,
      falseRecallFact: 'Phase Dragons are bound to solid space and cannot blink out of reach or breathe spatial force.',
    }),
  ],
  objectives: [
    {
      id: 'obj-s18-lock-escapement-brake',
      title: 'Engage the Grand Escapement Brake',
      description:
        'Anchor the failsafe lectern brake at (17,22) to lock time forward and strip the Bythos’s temporal advantage!',
      kind: 'interact_check',
      x: 17,
      y: 22,
      rangeFt: 10,
      skills: ['arcana', 'occultism', 'crafting', 'thievery'],
      dc: 35,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      completionText:
        'KA-CHING! The giant brass hands snap out of their seventeen-minute loop and sweep forward—staggering Chronos-Warden Bythos Off-Guard!',
    },
  ],
  flagEffects: [
    {
      flag: 's2_lantern_ward_known',
      description: 'Master Sorrina Westyr’s abjuration cadence anchors your squad against temporal drift (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's18_escapement_synced',
      description: 'Synchronizing the Grand Escapement Chronometer steadies your timing—your party starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    {
      name: 'Guiding Star Orb',
      gpValue: 6500,
      description: 'Luminous Azlanti celestial navigation orb unlocked alongside the Pre-Earthfall Architects’ Failsafe Codex.',
      equipmentSourceId: 'equipment:hwVS8uNgIEfENz6q',
    },
  ],
};

export const S18_ROTUNDA_LOOP_ENCOUNTER = prepareEncounterTokens(RAW_S18_ROTUNDA_LOOP_ENCOUNTER).encounter;
export const S18_FROZEN_STACKS_ENCOUNTER = prepareEncounterTokens(RAW_S18_FROZEN_STACKS_ENCOUNTER).encounter;
export const S18_PENDULUM_VAULT_ENCOUNTER = prepareEncounterTokens(RAW_S18_PENDULUM_VAULT_ENCOUNTER).encounter;
export const S18_ESCAPEMENT_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S18_ESCAPEMENT_CLIMAX_ENCOUNTER).encounter;
