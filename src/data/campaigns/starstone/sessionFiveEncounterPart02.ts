import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import { diobelCoveMap, salvageBrigDeckMap, buildDiobelCoveFlipMatTiles, buildSalvageBrigDeckFlipMatTiles, RAW_WHARF_SHAKEDOWN_ENCOUNTER, RAW_CUSTOMS_LOCKUP_ENCOUNTER } from './sessionFiveEncounterPart01';

const RAW_COVE_AMBUSH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s5-cove-ambush',
  title: 'Smuggler Cove Tide-Ambush',
  subtitle: 'Diobel Coast · Limestone Surge Cove (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  isAmbush: true,
  description:
    'Half-submerged Azlanti prism runoff has awakened the cove’s own surf! A towering living waterfall surges up from the cliffside tide-pool, flanked by two shimmering brine sharks darting through the midnight swell around the smuggler jetty.',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s5-cove-1', x: 10, y: 16, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Jetty Pitch-Brazier' },
    { id: 'ls-s5-cove-2', x: 19, y: 7, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Cliff Signal Lantern' },
  ],
  backgroundMapUrl: diobelCoveMap,
  terrainTiles: buildDiobelCoveFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
    { x: 15, y: 26 },
  ],
  flagEffects: [
    {
      flag: 's5_chase_won',
      description: 'Outrunning the oyster-flat skiffs gives your squad +2 Initiative against the cove tide-ambush!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's5_gozreh_omen',
      description: 'Gozreh’s sea-blessing steadies your strikes against the surging tide (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:1AZoRkLec47xrTqY',
      id: 's5-cove-waterfall-1',
      name: 'Prism-Stirred Living Waterfall',
      spawnX: 9,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arcaneElemental,
      tokenColor: '#0284c7',
      falseRecallFact: 'Living waterfalls take double damage from fire spells and shatter immediately when struck by lightning.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H7z7VHzlHlEFev1r',
      id: 's5-cove-shark-1',
      name: 'Cove Brine Shark (North)',
      spawnX: 5,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brinePredator,
      tokenColor: '#0369a1',
      falseRecallFact: 'Brine sharks cannot leave water deeper than 10 feet and flee from loud sonic thunder.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H7z7VHzlHlEFev1r',
      id: 's5-cove-shark-2',
      name: 'Cove Brine Shark (South)',
      spawnX: 5,
      spawnY: 20,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brinePredator,
      tokenColor: '#0369a1',
    }),
  ],
  lootDrops: [
    {
      name: 'Goggles of Night (Level 5 Permanent)',
      gpValue: 150,
      description: 'Grants darkvision (or extends it) and a +1 item bonus to Perception checks involving sight.',
    },
    {
      name: 'Moderate Frost Vial (x2)',
      gpValue: 20,
      description: 'Alchemical cold bombs dealing 2d6 cold damage, 2 splash, and imposing a -10 ft speed penalty.',
    },
    {
      name: 'Salvaged Black-Pearl Pouch (35 gp)',
      gpValue: 35,
      description: 'Lustrous Kortos oyster pearls recovered from a sunken smuggler net.',
    },
  ],
};

/**
 * ENCOUNTER 4 (Phase II — Moderate 80 XP for Level 5 Party, BYPASSABLE via s5_cove_bypass_ready)
 * L5 Sniper (40 XP) + L5 Giant Moray Eel (40 XP) = 80 XP
 */
const RAW_COVE_PICKET_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s5-cove-picket',
  title: 'Signal Cliff Picket & Anchorage Channel',
  subtitle: 'Diobel Coast · Smuggler Signal Ledge (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Perched on the elevated limestone signal ledge, an Aspis marksman sights down an iron-stocked arquebus over the cove jetty while a massive, chum-fed moray eel lunges out of the anchorage channel to drag boarders beneath the pier!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s5-picket-1', x: 19, y: 7, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Shutter-Lantern Beacon' },
    { id: 'ls-s5-picket-2', x: 8, y: 16, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Jetty Mooring Lamp' },
  ],
  backgroundMapUrl: diobelCoveMap,
  terrainTiles: buildDiobelCoveFlipMatTiles(),
  pcSpawns: [
    { x: 11, y: 26 },
    { x: 13, y: 26 },
    { x: 15, y: 26 },
    { x: 14, y: 28 },
  ],
  flagEffects: [
    {
      flag: 's5_semaphore_code',
      description: 'Knowing the Aspis lantern-shutter pattern catches the cliff picket Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:liMzj39g48s8ZtIf',
      id: 's5-picket-sniper-1',
      name: 'Aspis Signal-Cliff Sniper',
      spawnX: 19,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisCrossbowman,
      tokenColor: '#991b1b',
      falseRecallFact: 'Aspis cliff snipers fire purely silent darts that deal nonlethal poison damage rather than concussive force.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:WamGnH8v0QHz8NFr',
      id: 's5-picket-eel-1',
      name: 'Chum-Fed Giant Moray Eel',
      spawnX: 6,
      spawnY: 19,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brinePredator,
      tokenColor: '#065f46',
      falseRecallFact: 'Giant moray eels have venomous bites but cannot grapple or swallow Medium-sized prey whole.',
    }),
  ],
  lootDrops: [
    {
      name: 'Moderate Ghost Charge & Alchemical Oil Set',
      gpValue: 35,
      description: 'Two alchemical flasks packed in waterproof oilskin.',
    },
    {
      name: 'Signal-Officer’s Brass Spyglass & Coin (30 gp)',
      gpValue: 30,
      description: 'Etched maritime spyglass plus 30 gp in Aspis bronze-badge hazard pay.',
    },
  ],
};

/**
 * ENCOUNTER 5 (Phase III Climax — Severe 120 XP Naval Boarding Brawl for Level 5 Party, 5 foes)
 * L6 Ship Captain (60 XP) + L4 Weak Watchmage (30 XP) + 3x L1 Guard Boarding Deckhands (10 + 10 + 10 = 30 XP) = 120 XP
 */
const RAW_GILDED_BARNACLE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s5-gilded-barnacle',
  title: 'Boarding the Gilded Barnacle: The Cracked Tuning Prism',
  subtitle: 'Diobel Anchorage · Salvage Brig Main & Quarterdeck (Severe · 120 XP)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Grappling hooks bite into the rail of the Aspis salvage brig "Gilded Barnacle"! Amidships, a cracked Azlanti tuning prism hums inside a salt-crusted iron cage, pulsing waves of sonic static across the wet deck as three armed boarding deckhands charge the waist. On the raised stern quarterdeck, Captain Merek Varnish draws twin boarding sabers beside Consortium Tide Arcanist Veyra!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s5-brig-1', x: 11, y: 15, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Cracked Azlanti Tuning Prism' },
    { id: 'ls-s5-brig-2', x: 11, y: 5, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Stern Quarterdeck Binnacle Lamp' },
    { id: 'ls-s5-brig-3', x: 11, y: 26, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Forecastle Bow Lantern' },
  ],
  backgroundMapUrl: salvageBrigDeckMap,
  terrainTiles: buildSalvageBrigDeckFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 26 },
    { x: 11, y: 26 },
    { x: 13, y: 26 },
    { x: 14, y: 25 },
  ],
  flagEffects: [
    {
      flag: 's5_crew_divided',
      description: 'Rumors planted at the Barnacle & Bell rattled Captain Varnish’s crew—the enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's5_prism_attuned',
      description: 'Your occult harmonic dampening steadies your footing (+2 Initiative on the boarding deck)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's5_cove_bypass_ready',
      description: 'Slipping past the cove picket unnoticed lets you board with Gozreh’s wind at your backs (+1 Blessed attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  objectives: [
    {
      id: 'obj-s5-stabilize-prism',
      kind: 'interact_check',
      title: 'Stabilize the Cracked Tuning Prism',
      description:
        'Move adjacent to the humming prism cage amidships (11,15) and dampen its sonic fracture twice before Round 5 to neutralize all deck hazards and claim a crystal sliver.',
      x: 11,
      y: 15,
      skills: ['arcana', 'crafting', 'occultism', 'thievery'],
      dc: 21,
      actions: 1,
      requiredSuccesses: 2,
      maxRound: 5,
      tacticalReward: 'disable_hazards',
      setsFlagOnComplete: 's5_prism_stabilized_midfight',
      bonusLoot: {
        name: 'Resonant Azlanti Prism Sliver',
        gpValue: 30,
        description: 'A thumb-sized crystal shard humming with clean harmonic resonance.',
      },
      completionText: 'The cracked prism’s jagged static smooths into a pure sea-blue chime—all sonic deck hazards neutralize immediately!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:bMKM6SKTBN8M4I8K',
      id: 's5-boss-captain-varnish',
      name: 'Captain Merek Varnish (Aspis Corsair)',
      spawnX: 11,
      spawnY: 6,
      portraitUrl: FULLBODY_TOKEN_ASSETS.salvageCaptain,
      tokenColor: '#9f1239',
      falseRecallFact: 'Captain Varnish fights solely with two-handed boarding pikes and can never disarm opponents.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:SK7BA4K7ALWtfNBe',
      id: 's5-boss-tide-arcanist',
      name: 'Tide Arcanist Veyra',
      spawnX: 14,
      spawnY: 7,
      template: 'weak',
      portraitUrl: FULLBODY_TOKEN_ASSETS.tideArcanist,
      tokenColor: '#1d4ed8',
      falseRecallFact: 'Consortium tide arcanists cannot fight in melee and lose their spells if a target moves adjacent.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
      id: 's5-boss-deckhand-1',
      name: 'Gilded Barnacle Deckhand (Port)',
      spawnX: 9,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dockBruiser,
      tokenColor: '#64748b',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
      id: 's5-boss-deckhand-2',
      name: 'Gilded Barnacle Deckhand (Starboard)',
      spawnX: 14,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dockBruiser,
      tokenColor: '#64748b',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
      id: 's5-boss-deckhand-3',
      name: 'Gilded Barnacle Deckhand (Waist)',
      spawnX: 10,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dockBruiser,
      tokenColor: '#64748b',
    }),
  ],
  lootDrops: [
    {
      name: 'Ring of the Ram (Level 6 Permanent)',
      gpValue: 220,
      description: 'Invested iron ram-head ring that blasts foes with telekinetic force damage and shoves them across decks.',
    },
    {
      name: '+1 Striking Boarding Cutlass',
      gpValue: 100,
      description: 'Well-balanced Aspis officer’s saber etched with +1 Potency and Striking runes (2d6 slashing).',
    },
    {
      name: 'Gilded Barnacle Prize Chest (55 gp)',
      gpValue: 55,
      description: 'Gold Chelish sails, Absalom bullion, and Consortium salvage warrants bound for Escadar.',
    },
  ],
};

export const S5_WHARF_SHAKEDOWN_ENCOUNTER = prepareEncounterTokens(RAW_WHARF_SHAKEDOWN_ENCOUNTER).encounter;
export const S5_CUSTOMS_LOCKUP_ENCOUNTER = prepareEncounterTokens(RAW_CUSTOMS_LOCKUP_ENCOUNTER).encounter;
export const S5_COVE_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_COVE_AMBUSH_ENCOUNTER).encounter;
export const S5_COVE_PICKET_ENCOUNTER = prepareEncounterTokens(RAW_COVE_PICKET_ENCOUNTER).encounter;
export const S5_GILDED_BARNACLE_ENCOUNTER = prepareEncounterTokens(RAW_GILDED_BARNACLE_ENCOUNTER).encounter;
