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

// 4. FIGHT 4: OUTER BASTION GATEHOUSE (Severe 120 XP · 4 Enemies)
const RAW_S8_BASTION_GATEHOUSE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s8-bastion-gatehouse',
  title: 'Dawn Breach: The Outer Bastion Gatehouse',
  subtitle: 'Escadar · Outer Semaphore Citadel Courtyard (Level 7 Severe · 4 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'At first light, you storm up the cliffside timber jetty into Escadar’s wide Outer Bastion Courtyard—where a disciplined shield-and-longspear garrison phalanx locks ranks across the open cobblestones beneath a bound aquatic Sarglagon devil and two prowling Nucol terror-fiends!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s8-fort-1', x: 19, y: 4, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Citadel Signal Brazier' },
    { id: 'ls-s8-fort-2', x: 4, y: 16, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Turret Torch' },
  ],
  backgroundMapUrl: escadarFortressMap,
  terrainTiles: buildEscadarFortressFlipMatTiles(),
  pcSpawns: [
    { x: 12, y: 21 },
    { x: 14, y: 21 },
    { x: 12, y: 23 },
    { x: 14, y: 23 },
    { x: 12, y: 25 },
    { x: 14, y: 25 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:UMlGhyoHMvhVW6kv',
      id: 's8-fort-sarglagon',
      name: 'Drowning-Devil Enforcer (Sarglagon)',
      spawnX: 12,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.contractDevil,
      falseRecallFact: 'Sarglagons are weak to fire and cannot survive outside deep ocean water.',
    }),
    {
      id: 's8-fort-bastion-phalanx',
      compendiumId: 'pathfinder-npc-core:VpWPOE31dJc6vOsB',
      sourceBook: 'Pathfinder NPC Core',
      name: 'Kest’s Escadar Bastion Phalanx',
      size: 'Gargantuan',
      level: 6,
      traits: ['human', 'humanoid', 'troop'],
      intelligenceMod: 1,
      vision: 'normal',
      maxHp: 99,
      ac: 23,
      speedFt: 25,
      perception: 16,
      saves: { fortitude: 16, reflex: 12, will: 14 },
      skills: { athletics: 17, intimidation: 14 },
      weaknesses: [
        { type: 'area-damage', value: 5 },
        { type: 'splash-damage', value: 5 },
      ],
      resistances: [],
      immunities: [],
      manualReview: [
        'Troop thresholds, segments, and formation reshaping require manual adjudication.',
        'Special abilities are reference-only; manual adjudication required.',
      ],
      weapons: [],
      abilities: [
        {
          name: 'Troop Defenses',
          ruleSlug: 'troop-defenses',
          actions: 'free',
          traits: [],
          type: 'passive',
          description:
            'Published rule (manual unless separately automated): Thresholds 66 (3 segments), 33 (2 segments) [Reference: TroopDefenses]',
        },
        {
          name: 'Troop Movement',
          ruleSlug: 'troop-movement',
          actions: 'free',
          traits: [],
          type: 'passive',
          description:
            'Published rule (manual unless separately automated): Whenever a troop moves, move one of its segments and the other segments follow behind it, grouping adjacent segments at the end of movement.',
        },
        {
          name: 'Hurl Javelins',
          ruleSlug: 'hurl-javelins',
          actions: 2,
          traits: [],
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 30,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 21,
          damageFormula: '2d6+5',
          damageType: 'piercing',
          description:
            'Throws a coordinated volley of javelins in a 10-ft burst within 30 ft (2d6+5 piercing, DC 21 basic Reflex; reduces to a 5-ft burst at 2 or fewer segments).',
        },
        {
          name: 'Shields Up!',
          ruleSlug: 'shields-up',
          actions: 1,
          traits: [],
          type: 'manual',
          description:
            'Published rule (manual unless separately automated): Raises interlocking shields for a +2 circumstance bonus to AC and Reflex until the start of its next turn (+3 against physical ranged attacks).',
        },
        {
          name: 'Spears Out!',
          ruleSlug: 'spears-out',
          actions: 1,
          traits: [],
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 10,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 21,
          damageFormula: '1d8+2',
          damageType: 'piercing',
          description:
            'Thrusts longspears out in a 10-ft emanation (DC 21 basic Reflex): 1 action 1d8+2 piercing, 2 actions 2d8+5 piercing, or 3 actions 3d8+5 piercing (once per round; multi-action scaling and troop emanations remain manual until troop combat mechanics are automated).',
        },
      ],
      recallKnowledgeDC: 22,
      recallKnowledgeSkills: ['society'],
      recallLoreSubjects: { specific: ['Phalanx Formation'] },
      falseRecallFact: 'Escadar phalanx formations are immune to area bursts and splash alchemical fire because of their interlocking shields.',
      tactics: 'brute',
      spawnX: 11,
      spawnY: 11,
      spawnElevationFt: 5,
      tokenColor: '#334155',
      portraitUrl: FULLBODY_TOKEN_ASSETS.bastionPhalanx,
    },
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:ANptV6ltBi9C3P1l',
      id: 's8-fort-nucol-nw',
      name: 'Rampart Nucol Fiend (NW)',
      spawnX: 5,
      spawnY: 4,
      portraitUrl: FULLBODY_TOKEN_ASSETS.planarFiend,
      falseRecallFact: 'Nucols are ordinary spectral boars with no fiendish vulnerability to holy strikes.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:ANptV6ltBi9C3P1l',
      id: 's8-fort-nucol-ne',
      name: 'Rampart Nucol Fiend (Brazier Tower)',
      spawnX: 18,
      spawnY: 5,
      portraitUrl: FULLBODY_TOKEN_ASSETS.planarFiend,
    }),
  ],
  objectives: [
    {
      id: 'obj-s8-fort-portcullis',
      title: 'Raise the North Harbor Portcullis',
      description: 'Crank the north gatehouse chains at (11,6) to let Valsin and Calisro’s naval marine cordon storm the outer wall!',
      kind: 'interact_check',
      x: 11,
      y: 6,
      rangeFt: 10,
      skills: ['athletics', 'crafting', 'diplomacy'],
      dc: 23,
      requiredSuccesses: 2,
      tacticalReward: 'enemies_frightened_1',
      setsFlagOnComplete: 's8_cordon_breached_gate',
      completionText: 'The iron portcullis roars upward! Calisro’s marines flood the bastion yard, rattling the defenders and sealing off all tower reinforcements!',
    },
  ],
  flagEffects: [
    {
      flag: 's7_arch_permanently_damped',
      description: 'Silencing Aroden’s Arch in Session 7 forced Kest to rush his devil summoning—your squad starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    {"name":"Sarglagon’s Infernal Harbor Signet","gpValue":100,"description":"Cold-iron contract seal with an Alkenstar pyrite counter-mark."},
    {"name":"Wounding","gpValue":340,"description":"Published wounding weapon property rune.","equipmentSourceId":"equipment:fo6Yhq5mbQXsnZs0"},
  ],
};

// 5. FIGHT 5: ACT II EXTREME FINALE — ESCADAR SEMAPHORE TOWER DECK (Extreme 160 XP · 4 Enemies)
const RAW_S8_SEMAPHORE_EXTREME_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s8-semaphore-climax',
  title: 'Act II Finale: The Escadar Semaphore Deck',
  subtitle: 'Escadar · Outer Citadel Heliograph Crown (Level 7 Extreme Act Finale · 4 Foes)',
  severity: 'Extreme',
  xpReward: 160,
  description:
    'Atop Escadar’s storm-lashed Semaphore Crown, Commodore Harlan Kest stands beside the blazing Azlanti triangulation ring—flanked by twin winged Coarti contract-devils and a trident-bearing Vordine devil enforcer bound to seal his Admiralty pact!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s8-sem-core', x: 11, y: 15, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Blazing Azlanti Triangulation Ring' },
    { id: 'ls-s8-sem-1', x: 8, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'North Brazier' },
    { id: 'ls-s8-sem-2', x: 15, y: 7, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NE Brazier' },
  ],
  backgroundMapUrl: escadarSemaphoreMap,
  terrainTiles: buildEscadarSemaphoreFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 21 },
    { x: 12, y: 21 },
    { x: 14, y: 21 },
    { x: 10, y: 22 },
    { x: 12, y: 22 },
    { x: 14, y: 22 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:fadWrz7SnifBx4yz',
      id: 's8-boss-harlan-kest',
      name: 'Commodore Harlan Kest (Kortos Director)',
      spawnX: 11,
      spawnY: 12,
      portraitUrl: NPC_GENERATED_PORTRAITS.escadarCommander,
      falseRecallFact: 'Kest is a pure naval administrator with no battlefield fencing training.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:VbN33np2jBfaxhAz',
      id: 's8-boss-coarti-west',
      name: 'Heliograph Coarti Devil (West)',
      spawnX: 9,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.contractDevil,
      falseRecallFact: 'Coarti devils are harmed by fire and have no resistance to mundane flame.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:VbN33np2jBfaxhAz',
      id: 's8-boss-coarti-east',
      name: 'Heliograph Coarti Devil (East)',
      spawnX: 14,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.contractDevil,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:qvagIV8gqF0g3m3l',
      id: 's8-boss-vordine',
      name: 'Bastion Vordine Enforcer',
      spawnX: 15,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.contractDevil,
      falseRecallFact: 'Vordine devils are mindless foot-soldiers without infernal tactical reach.',
    }),
  ],
  objectives: [
    {
      id: 'obj-s8-heliograph-shutters',
      title: 'Re-Index the Brass Heliograph Mirror',
      description: 'Turn the precision brass vernier wheels at (11,10) to break Kest’s triangulation lock, quiet the sonic ring hazard, and record the exact Alkenstar Mana Wastes receiver coordinates!',
      kind: 'interact_check',
      x: 11,
      y: 10,
      rangeFt: 10,
      skills: ['arcana', 'occultism', 'crafting', 'thievery'],
      dc: 24,
      requiredSuccesses: 2,
      tacticalReward: 'disable_hazards',
      setsFlagOnComplete: 's8_alkenstar_bearing_locked',
      completionText: 'Mirror locked! A violet backlash snaps the harmonic beam cleanly—disabling the sonic ring hazard and burning the exact Alkenstar Gunworks receiver bearing onto the chart plate!',
    },
  ],
  flagEffects: [
    {
      flag: 's8_kest_ritual_rattled',
      description: 'Your standoff disruption threw Kest’s heliograph timing off beat—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's8_cordon_breached_gate',
      description: 'Valsin and Calisro’s marines hold the lower stair—your squad starts with +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {"name":"Kest’s Azlanti Lens Monocle","gpValue":330,"description":"First Age focusing lens with a Sothis sun-obelisk counter-mark."},
    {"name":"Clandestine Cloak","gpValue":230,"description":"Stealth-woven naval cloak; +1 item bonus to Stealth and to Deception checks to Impersonate.","equipmentSourceId":"equipment:hmmDa6LCS22dZT7P"},
    {"name":"Pyrite-Wax Alkenstar Credit Note","gpValue":220,"description":"Bank draft drawn on an Alkenstar foundry broker."},
    {"name":"Moderate Healing Potion","gpValue":50,"description":"Restores 3d8+10 HP."},
    {"name":"Moderate Healing Potion","gpValue":50,"description":"Restores 3d8+10 HP."},
  ],
};

export const S8_BASTION_GATEHOUSE_ENCOUNTER = prepareEncounterTokens(RAW_S8_BASTION_GATEHOUSE_ENCOUNTER).encounter;
export const S8_SEMAPHORE_EXTREME_ENCOUNTER = prepareEncounterTokens(RAW_S8_SEMAPHORE_EXTREME_ENCOUNTER).encounter;
