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
import { cairnlandsWatchroadMap, cairnlandsWolfGullyMap, RAW_RAIDER_CAMP_ENCOUNTER, RAW_CARAVAN_AMBUSH_ENCOUNTER } from './sessionFourEncounterPart01';
import { RAW_WATCHFORT_BREACH_ENCOUNTER } from './sessionFourEncounterPart02';

const surveyStakeMap = FUTURE_SESSION_BATTLEMAPS.surveyStakeMap;

/**
 * 24x32 (3:4 portrait) First Age Watch-Fort Survey Pedestal Flip-Mat.
 * Aligned to survey_stake_battlemap artwork (24 columns x 32 rows).
 */
function buildSurveyStakeFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // NW round bastion tower walls (interior x=4..6, y=3..5 open)
  for (let x = 2; x <= 7; x++) {
    for (let y = 1; y <= 6; y++) {
      if (x >= 4 && x <= 6 && y >= 3 && y <= 5) continue;
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Ruined NW Bastion Tower' });
    }
  }
  // NE octagonal bastion tower (ruined masonry)
  for (let x = 17; x <= 22; x++) {
    for (let y = 1; y <= 6; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Collapsed NE Watch-Tower' });
    }
  }
  // North watch-fort curtain wall (breach open x=12..13)
  for (let x = 8; x <= 16; x++) {
    if (x === 12 || x === 13) continue;
    add({ x, y: 3, terrain: 'wall', blocksLight: true, label: 'Crumbled Watch-Fort Wall' });
    add({ x, y: 4, terrain: 'wall', blocksLight: true, label: 'Crumbled Watch-Fort Wall' });
  }
  // West watch-fort wall & ruined western gatehouse
  for (let y = 7; y <= 21; y++) {
    for (let x = 2; x <= 4; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Crumbled Watch-Fort Rampart' });
    }
  }
  // SW round bastion tower walls (interior x=3..5, y=24..26 open)
  for (let x = 1; x <= 7; x++) {
    for (let y = 22; y <= 28; y++) {
      if (x >= 3 && x <= 5 && y >= 24 && y <= 26) continue;
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Ruined SW Bastion Tower' });
    }
  }
  // South curtain wall stub
  for (let x = 8; x <= 12; x++) {
    add({ x, y: 24, terrain: 'wall', blocksLight: true, label: 'Crumbled South Wall' });
    add({ x, y: 25, terrain: 'wall', blocksLight: true, label: 'Crumbled South Wall' });
  }

  // First Age Brass Survey Stake & Harmonic Pedestal (Hazard at x=17..18, y=15..16)
  for (const [hx, hy, label] of [
    [17, 15, 'First Age Brass Survey Stake'],
    [18, 15, 'First Age Brass Survey Stake'],
    [17, 16, 'Harmonic Survey Pedestal'],
    [18, 16, 'Harmonic Survey Pedestal'],
  ] as Array<[number, number, string]>) {
    add({ x: hx, y: hy, terrain: 'hazard', hazardDC: 20, hazardDamage: '2d6 sonic', label });
  }

  // Toppled sandstone columns, low curved parapet arcs & supply crates (Cover)
  for (const [cx, cy, label] of [
    [6, 11, 'Toppled Sandstone Column'], [7, 12, 'Toppled Sandstone Column'],
    [10, 12, 'Toppled Sandstone Column'], [11, 11, 'Toppled Sandstone Column'],
    [9, 15, 'Broken Courtyard Parapet'], [9, 16, 'Broken Courtyard Parapet'],
    [12, 9, 'Curved Stone Parapet'], [13, 9, 'Curved Stone Parapet'], [14, 9, 'Curved Stone Parapet'], [15, 9, 'Curved Stone Parapet'],
    [19, 10, 'Curved Stone Parapet'], [20, 11, 'Curved Stone Parapet'], [21, 12, 'Curved Stone Parapet'],
    [11, 19, 'Curved Stone Parapet'], [12, 20, 'Curved Stone Parapet'], [13, 21, 'Curved Stone Parapet'],
    [20, 20, 'Curved Stone Parapet'], [21, 19, 'Curved Stone Parapet'],
    [5, 20, 'Survey Supply Crates'], [6, 20, 'Survey Supply Crates'],
    [10, 23, 'Survey Supply Crates'], [11, 23, 'Survey Supply Crates'],
    [15, 6, 'Aspis Supply Crates'], [16, 6, 'Aspis Supply Crates'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Masonry rubble & southern highland shale ridges (Difficult Terrain)
  for (const [dx, dy, label] of [
    [7, 7, 'Fallen Masonry Rubble'], [8, 7, 'Fallen Masonry Rubble'],
    [21, 7, 'Collapsed Tower Scree'], [22, 8, 'Collapsed Tower Scree'],
    [14, 25, 'Broken Shale Ridge'], [15, 25, 'Broken Shale Ridge'],
    [17, 24, 'Broken Shale Ridge'], [18, 24, 'Broken Shale Ridge'],
    [20, 23, 'Broken Shale Ridge'], [21, 22, 'Broken Shale Ridge'],
  ] as Array<[number, number, string]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label });
  }

  return tiles;
}

const RAW_STAKE_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s4-stake-climax',
  title: 'The Brass Survey Stake: Alpha Siege-Hound',
  subtitle: 'Northern Cairnlands · First Age Watch-Fort Survey Pedestal (Extreme · 160 XP · Act I Finale)',
  severity: 'Extreme',
  xpReward: 160,
  description:
    'A six-foot First Age brass survey stake drives deep into the watch-fort’s flagstones, thrumming with golden harmonic rings aimed straight at Absalom’s Starstone Cathedral! The Split-Astrolabe Chief Surveyor twists the stake’s calibration collar at dawn, unleashing an overclocked Alpha Siege-Hound wreathed in rattling brass plates and arcing sonic energy!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  backgroundMapUrl: surveyStakeMap,
  terrainTiles: buildSurveyStakeFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 15 },
    { x: 10, y: 17 },
    { x: 11, y: 15 },
    { x: 11, y: 17 },
  ],
  flagEffects: [
    {
      flag: 's4_counter_pitch_known',
      description: 'Your harmonic counter-pitch grants the squad Blessed (+1 status bonus to attack rolls) as the clash begins!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's4_hound_weakness_known',
      description: 'Exploiting the Alpha Hound’s exposed Alkenstar relay seams strips its physical resistance!',
      effectType: 'remove_construct_resistance',
    },
  ],
  objectives: [
    {
      id: 'obj-s4-dampen-stake',
      title: 'Dampen the Brass Survey Stake',
      description: 'Move within 10 ft of the humming Survey Pedestal (17, 15) and twist two calibration collars out of phase to silence the sonic hazard tiles.',
      kind: 'interact_check',
      x: 17,
      y: 15,
      requiredSuccesses: 2,
      actions: 1,
      skills: ['arcana', 'crafting', 'occultism', 'thievery'],
      dc: 20,
      tacticalReward: 'disable_hazards',
      setsFlagOnComplete: 's4_stake_dampened',
      completionText: 'The survey stake’s shrill whine drops silent—neutralizing every sonic hazard tile and freeing a Calibrated Tuning Coil!',
      bonusLoot: {
        name: 'Calibrated First Age Tuning Coil',
        gpValue: 22,
        description: 'A precision brass resonance coil safely detached during the Act I Finale.',
      },
    },
  ],
  lootDrops: [
    {
      name: '+1 Armor Potency Rune (Transferable)',
      equipmentSourceId: 'equipment:Ro3g2JpJXrKXVyEr',
      gpValue: 160,
      description:
        'Level 5 Fundamental Armor Rune: grants a +1 item bonus to AC when transferred onto any suit of armor at the Grand Lodge Rune Forge (no transfer fee from a runestone).',
    },
    {
      name: 'Lesser Elixir of Life',
      gpValue: 30,
      description:
        'Level 5 Alchemical Elixir: restores 3d6+6 HP and grants +1 item bonus vs diseases and poisons for 10 minutes (1◆ Interact).',
    },
    {
      name: 'Aspis Field Survey Coffer & 48 gp',
      gpValue: 48,
      description:
        'Brass-bound field survey box containing 48 gp in coin and triangulated bearings ringing Absalom.',
    },
  ],
  enemies: [
    {
      id: 's4-alpha-siege-hound',
      name: 'Overclocked Alpha Siege-Hound',
      size: 'Large',
      level: 6,
      traits: ['Clockwork', 'Construct', 'Harmonic', 'Boss'],
      vision: 'darkvision',
      maxHp: 102,
      ac: 24,
      speedFt: 35,
      perception: 14,
      saves: { fortitude: 15, reflex: 14, will: 11 },
      skills: { acrobatics: 14, athletics: 16, intimidation: 13 },
      weaknesses: [{ type: 'electricity', value: 5 }],
      resistances: [
        { type: 'piercing', value: 3 },
        { type: 'slashing', value: 3 },
      ],
      immunities: ['mental', 'poison', 'bleed'],
      weapons: [
        {
          id: 'alpha-jaws',
          name: 'Harmonic Crusher Jaws',
          group: 'brawling',
          attackBonus: 17,
          damageDice: 2,
          damageDie: 8,
          damageBonus: 7,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Trip', 'Deadly d8'],
        },
        {
          id: 'alpha-claws',
          name: 'Brass-Plated Rake',
          group: 'brawling',
          attackBonus: 16,
          damageDice: 2,
          damageDie: 6,
          damageBonus: 6,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile'],
        },
      ],
      abilities: [
        {
          name: 'Starstone Resonance Howl',
          frequency: { kind: 'recharge', delay: { kind: 'die', sides: 4 } },
          actions: 2,
          description:
            'Unleashes a devastating 20-ft sonic shockwave synchronized to the brass survey stake (DC 22 basic Fortitude): 3d8 sonic damage and Frightened 1 on a failed save. Recharges in 1d4 rounds.',
          type: 'aoe',
          areaShape: 'emanation',
          rangeFt: 20,
          areaRadiusFt: 20,
          saveType: 'fortitude',
          dc: 22,
          damageFormula: '3d8',
          damageType: 'sonic',
          conditionApplied: { name: 'Frightened', value: 1 },
          saveOutcomes: {
            criticalSuccess: { damageMultiplier: 0, conditions: [] },
            success: { damageMultiplier: 0.5, conditions: [] },
            failure: { damageMultiplier: 1, conditions: [{ name: 'Frightened', value: 1 }] },
            criticalFailure: { damageMultiplier: 2, conditions: [{ name: 'Frightened', value: 1 }] },
          },
        },
        {
          name: 'Overclocked Mauling Charge',
          actions: 2,
          description:
            'Surges forward in a shower of golden sparks, delivering a Harmonic Crusher Jaws Strike (2d8+8 piercing) that drags the target Off-Guard.',
          type: 'strikePlus',
          damageFormula: '2d8+8',
          damageType: 'piercing',
          conditionApplied: { name: 'Off-Guard' },
        },
      ],
      hasReactiveStrike: true,
      recallKnowledgeDC: 22,
      recallKnowledgeSkills: ['arcana', 'crafting'],
      falseRecallFact: 'The Alpha Siege-Hound’s harmonic shell reflects all sonic and electricity spells straight back at the caster.',
      tactics: 'brute',
      // Keep the entire 2×2 footprint off the adjacent survey-stake hazard.
      spawnX: 15,
      spawnY: 16,
      tokenColor: '#DC2626',
      portraitUrl: FULLBODY_TOKEN_ASSETS.alphaSiegeHound,
    },
    {
      id: 's4-cabal-surveyor',
      name: 'Split-Astrolabe Chief Surveyor',
      level: 6,
      traits: ['Human', 'Humanoid', 'Split-Astrolabe', 'Boss'],
      vision: 'normal',
      maxHp: 84,
      ac: 23,
      speedFt: 25,
      perception: 14,
      saves: { fortitude: 11, reflex: 13, will: 16 },
      skills: { arcana: 16, crafting: 15, occultism: 15, society: 14 },
      weapons: [
        {
          id: 'surveyor-bolt',
          name: 'Harmonic Lens Ray',
          group: 'other',
          attackBonus: 16,
          damageDice: 2,
          damageDie: 8,
          damageBonus: 5,
          damageType: 'force',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 60,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Arcane', 'Force'],
        },
        {
          id: 'surveyor-staff',
          name: 'Brass Triangulation Rod',
          group: 'club',
          attackBonus: 14,
          damageDice: 2,
          damageDie: 6,
          damageBonus: 4,
          damageType: 'bludgeoning',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Two-Hand d8'],
        },
      ],
      abilities: [
        {
          name: 'Resonance Tuning Pulse',
          frequency: { kind: 'scope', scope: 'round', limit: 1 },
          actions: 2,
          description:
            'Taps the brass survey stake to fire a 10-ft burst of harmonic force (40 ft range, DC 23 basic Reflex): 3d8+4 sonic damage and Dazzled for 1 round on a failed save. Once per round.',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 40,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 23,
          damageFormula: '3d8+4',
          damageType: 'sonic',
          conditionApplied: { name: 'Dazzled' },
          saveOutcomes: {
            criticalSuccess: { damageMultiplier: 0, conditions: [] },
            success: { damageMultiplier: 0.5, conditions: [] },
            failure: { damageMultiplier: 1, conditions: [{ name: 'Dazzled', durationRounds: 1, expiresOn: 'caster', expiresAt: 'start' }] },
            criticalFailure: { damageMultiplier: 2, conditions: [{ name: 'Dazzled', durationRounds: 1, expiresOn: 'caster', expiresAt: 'start' }] },
          },
        },
        {
          name: 'Harmonic Mending Pulse',
          frequency: { kind: 'scope', scope: 'encounter', limit: 2 },
          actions: 2,
          description:
            'Channels arcane calibration into an allied construct within 30 ft, restoring 3d8+10 HP. Twice per encounter.',
          type: 'heal',
          rangeFt: 30,
          damageFormula: '3d8+10',
          healingTarget: { kind: 'other-ally', trait: 'construct', magical: true },
        },
      ],
      recallKnowledgeDC: 22,
      recallKnowledgeSkills: ['arcana', 'occultism', 'society'],
      falseRecallFact: 'Split-Astrolabe chief surveyors are immune to Reflex-based area spells while standing beside a survey stake.',
      tactics: 'caster_support',
      spawnX: 19,
      spawnY: 15,
      tokenColor: '#6D28D9',
      portraitUrl: FULLBODY_TOKEN_ASSETS.harmonicArchitect,
    },

  ],
};

const RAW_WOLF_GULLY_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s4-wolf-gully',
  title: 'The Displaced Wolf Pack',
  subtitle: 'Northern Cairnlands · Sheltered Shale Gully (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description: 'A four-creature hunting pack—a scarred dire alpha, two displaced ridge wolves, and a cunning warg that joined them after the brass survey resonance drove them from their territory—defends the only pass. Cornered, they circle fast, though a prior wildlife approach lets the squad pass unharmed.',
  gridWidth: 18,
  gridHeight: 16,
  ambientLight: 'bright',
  backgroundMapUrl: cairnlandsWolfGullyMap,
  terrainTiles: [{"x":3,"y":3,"terrain":"cover","label":"Boulder or dense scrub"},{"x":3,"y":4,"terrain":"cover","label":"Boulder or dense scrub"},{"x":4,"y":3,"terrain":"cover","label":"Boulder or dense scrub"},{"x":14,"y":4,"terrain":"cover","label":"Boulder or dense scrub"},{"x":14,"y":5,"terrain":"cover","label":"Boulder or dense scrub"},{"x":15,"y":5,"terrain":"cover","label":"Boulder or dense scrub"},{"x":3,"y":11,"terrain":"cover","label":"Boulder or dense scrub"},{"x":4,"y":11,"terrain":"cover","label":"Boulder or dense scrub"},{"x":13,"y":10,"terrain":"cover","label":"Boulder or dense scrub"},{"x":14,"y":10,"terrain":"cover","label":"Boulder or dense scrub"},{"x":6,"y":5,"terrain":"difficult","label":"Loose scree"},{"x":7,"y":5,"terrain":"difficult","label":"Loose scree"},{"x":8,"y":5,"terrain":"difficult","label":"Loose scree"},{"x":6,"y":6,"terrain":"difficult","label":"Loose scree"},{"x":7,"y":6,"terrain":"difficult","label":"Loose scree"},{"x":8,"y":6,"terrain":"difficult","label":"Loose scree"},{"x":10,"y":10,"terrain":"difficult","label":"Loose scree"},{"x":11,"y":10,"terrain":"difficult","label":"Loose scree"},{"x":10,"y":11,"terrain":"difficult","label":"Loose scree"},{"x":11,"y":11,"terrain":"difficult","label":"Loose scree"},{"x":0,"y":0,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":17,"y":15,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":0,"y":1,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":17,"y":14,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":0,"y":2,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":17,"y":13,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":0,"y":3,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":17,"y":12,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":0,"y":4,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":17,"y":11,"terrain":"wall","label":"Rock face","blocksLight":true}],
  pcSpawns: [{x:7,y:13},{x:8,y:13},{x:9,y:13},{x:10,y:13}],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-monster-core:AFWmiIBJ7ypgydQD',id:'s4-gully-dire-1',spawnX:6,spawnY:3,portraitUrl:FULLBODY_TOKEN_ASSETS.direWolf}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:x7Aa4Tvr9eBaHryF',id:'s4-gully-wolf',name:'Cairnlands Warg',spawnX:12,spawnY:3,portraitUrl:FULLBODY_TOKEN_ASSETS.alphaRidgeWolf}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:BN5Lb6IsQ9Wyu3rL',id:'s4-gully-pack-1',name:'Cairnlands Pack Wolf (West)',spawnX:7,spawnY:8,portraitUrl:FULLBODY_TOKEN_ASSETS.cairnlandsPackWolf}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:BN5Lb6IsQ9Wyu3rL',id:'s4-gully-pack-2',name:'Cairnlands Pack Wolf (East)',spawnX:11,spawnY:8,portraitUrl:FULLBODY_TOKEN_ASSETS.cairnlandsPackWolf}),
  ],
};
export const WOLF_GULLY_ENCOUNTER = prepareEncounterTokens(RAW_WOLF_GULLY_ENCOUNTER).encounter;

export const RAIDER_CAMP_ENCOUNTER = prepareEncounterTokens(RAW_RAIDER_CAMP_ENCOUNTER).encounter;
export const CARAVAN_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_CARAVAN_AMBUSH_ENCOUNTER).encounter;
export const WATCHFORT_BREACH_ENCOUNTER = prepareEncounterTokens(RAW_WATCHFORT_BREACH_ENCOUNTER).encounter;
export const STAKE_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_STAKE_CLIMAX_ENCOUNTER).encounter;
