import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { cairnlandsWatchfortBreachMap } from './sessionFourEncounterPart01';

function buildCairnlandsWatchfortBreachFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };
  // North bastion rampart & shattered gate
  for (let x = 1; x <= 22; x++) {
    for (let y = 3; y <= 6; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Watch-Fort North Rampart' });
    }
  }
  // West & East bastion curtain walls and corner watchtowers
  for (let y = 7; y <= 25; y++) {
    for (let x = 1; x <= 4; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'West Bastion Wall' });
    }
    for (let x = 19; x <= 22; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'East Bastion Wall' });
    }
  }
  // South curtain wall flanks leaving central breach open (x=9..15)
  for (const sx of [5, 6, 7, 8, 16, 17, 18]) {
    for (let y = 23; y <= 25; y++) {
      add({ x: sx, y, terrain: 'wall', blocksLight: true, label: 'Breached South Rampart' });
    }
  }
  // Shattered masonry rubble choking the southern breach (Difficult Terrain)
  for (let x = 9; x <= 15; x++) {
    for (let y = 23; y <= 26; y++) {
      add({ x, y, terrain: 'difficult', elevationFt: 0, label: 'South Breach Masonry Rubble' });
    }
  }
  // Timber demolitionist barricades & banded powder kegs (Low Cover +2 AC)
  for (let x = 8; x <= 16; x++) {
    add({ x, y: 19, terrain: 'cover', blocksLight: false, label: 'Demolitionist Timber Barricade' });
    add({ x, y: 20, terrain: 'cover', blocksLight: false, label: 'Banded Pyrite Kegs & Barricade' });
  }
  return tiles;
}

export const RAW_WATCHFORT_BREACH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s4-watchfort-breach',
  title: 'Watch-Fort Bastion: Demolitionist Line',
  subtitle: 'Northern Cairnlands · Ruined Watch-Fort South Bastion (Severe · 120 XP)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'South of the humming brass stake rises a roofless First Age watch-fort bastion. An Aspis demolitionist in a smoked-glass respirator braces pyrite charges behind timber barricades across the courtyard, flanked by a snarling clockwork siege-hound and a Cairnlands crossbow spotter.',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'wf-b1', x: 7, y: 11, brightRadiusFt: 20, dimRadiusFt: 35, label: 'NW Courtyard Brazier' },
    { id: 'wf-b2', x: 17, y: 11, brightRadiusFt: 20, dimRadiusFt: 35, label: 'NE Courtyard Brazier' },
    { id: 'wf-b3', x: 7, y: 19, brightRadiusFt: 20, dimRadiusFt: 35, label: 'SW Barricade Brazier' },
    { id: 'wf-b4', x: 17, y: 19, brightRadiusFt: 20, dimRadiusFt: 35, label: 'SE Barricade Brazier' },
  ],
  backgroundMapUrl: cairnlandsWatchfortBreachMap,
  terrainTiles: buildCairnlandsWatchfortBreachFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 28 },
    { x: 11, y: 28 },
    { x: 12, y: 28 },
    { x: 13, y: 28 },
  ],
  flagEffects: [
    {
      flag: 's4_bastion_breach_mapped',
      description: 'Tracker Ysra’s breach map catches the bastion defenders Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's4_quiet_staging',
      description: 'Your quiet staging approach grants +2 circumstance bonus to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's4_relay_hound_caught',
      description: 'Intercepting the Bonekeep relay-hound prevented the Cairnlands Spotter from reaching the bastion!',
      effectType: 'enemy_reinforcement_removed',
    },
  ],
  lootDrops: [
    {"name":"Arboreal Boots","gpValue":160,"description":"Woodland scout boots recovered at the bastion; +1 item bonus to Acrobatics and ignore difficult terrain from plants and fungi.","equipmentSourceId":"equipment:amJW9azNUSJLmWGP"},
    {
      name: 'Scroll of 3rd-Rank Haste',
      gpValue: 30,
      description:
        'Level 5 Arcane/Occult/Primal Scroll: grants Quickened (extra Stride or Strike each round) for 1 minute.',
    },
    {
      name: 'Barkskin Potion',
      gpValue: 15,
      description:
        'Level 4 Consumable Potion: grants Resistance 2 to bludgeoning and piercing damage for 10 minutes.',
    },
  ],
  enemies: [
    {
      id: 's4-demolitionist',
      name: 'Aspis Field Demolitionist',
      level: 5,
      traits: ['Human', 'Humanoid', 'Aspis', 'Alchemist'],
      vision: 'normal',
      maxHp: 74,
      ac: 22,
      speedFt: 25,
      perception: 12,
      saves: { fortitude: 12, reflex: 14, will: 11 },
      skills: { acrobatics: 12, crafting: 15, stealth: 12, thievery: 13 },
      resistances: [{ type: 'fire', value: 5 }],
      weapons: [
        {
          id: 'demo-pyrite-bomb',
          name: 'Pyrite Thunder-Bomb',
          group: 'bomb',
          attackBonus: 15,
          damageDice: 2,
          damageDie: 8,
          damageBonus: 4,
          damageType: 'fire',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 30,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Alchemical', 'Bomb', 'Fire', 'Splash'],
        },
        {
          id: 'demo-dagger',
          name: '+1 Alchemical Dagger',
          group: 'knife',
          attackBonus: 14,
          damageDice: 1,
          damageDie: 4,
          damageBonus: 5,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile', 'Finesse'],
        },
      ],
      abilities: [
        {
          name: 'Smog-Ward Choke Canister',
          frequency: { kind: 'scope', scope: 'encounter', limit: 2 },
          actions: 2,
          description:
            'Lobs an acrid pyrite smoke canister (30 ft range, 10-ft burst, DC 22 basic Fortitude): 3d6 poison damage and Sickened 1 on a failed save. Two canisters per encounter.',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 30,
          areaRadiusFt: 10,
          saveType: 'fortitude',
          dc: 22,
          damageFormula: '3d6',
          damageType: 'poison',
          conditionApplied: { name: 'Sickened', value: 1 },
        },
      ],
      recallKnowledgeDC: 20,
      recallKnowledgeSkills: ['society', 'crafting'],
      falseRecallFact: 'Smog-Ward demolitionists carry volatile packs that explode automatically whenever they take bludgeoning damage.',
      tactics: 'ranged_skirmisher',
      spawnX: 12,
      spawnY: 14,
      tokenColor: '#B45309',
      portraitUrl: FULLBODY_TOKEN_ASSETS.smogAlchemist,
    },
    {
      id: 's4-bastion-hound',
      name: 'Clockwork Siege-Hound',
      size: 'Large',
      level: 4,
      traits: ['Clockwork', 'Construct', 'Mindless'],
      vision: 'darkvision',
      maxHp: 62,
      ac: 21,
      speedFt: 35,
      perception: 11,
      saves: { fortitude: 13, reflex: 12, will: 8 },
      skills: { acrobatics: 12, athletics: 13 },
      weaknesses: [{ type: 'electricity', value: 5 }],
      resistances: [{ type: 'piercing', value: 3 }],
      immunities: ['mental', 'poison', 'bleed'],
      weapons: [
        {
          id: 'bhound-jaws',
          name: 'Steel-Coil Jaws',
          group: 'brawling',
          attackBonus: 14,
          damageDice: 2,
          damageDie: 6,
          damageBonus: 5,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Trip'],
        },
      ],
      abilities: [
        {
          name: 'Spring-Loaded Lunge',
          actions: 2,
          description:
            'Charges through the breach to clamp onto the nearest frontliner (2d6+6 piercing) and impose Off-Guard.',
          type: 'strikePlus',
          damageFormula: '2d6+6',
          damageType: 'piercing',
          conditionApplied: { name: 'Off-Guard' },
        },
      ],
      recallKnowledgeDC: 19,
      recallKnowledgeSkills: ['arcana', 'crafting'],
      falseRecallFact: 'Clockwork siege-hounds are weakest to piercing arrows aimed through their iron ribcages.',
      tactics: 'melee_flanker',
      spawnX: 11,
      spawnY: 17,
      tokenColor: '#991B1B',
      portraitUrl: FULLBODY_TOKEN_ASSETS.siegeHound,
    },
    {
      id: 's4-bastion-spotter',
      name: 'Cairnlands Spotter',
      level: 2,
      traits: ['Human', 'Humanoid', 'Raider'],
      vision: 'normal',
      maxHp: 32,
      ac: 18,
      speedFt: 25,
      perception: 9,
      saves: { fortitude: 7, reflex: 10, will: 7 },
      skills: { acrobatics: 8, stealth: 9, survival: 8 },
      weapons: [
        {
          id: 'spotter-xbow',
          name: 'Heavy Crossbow',
          group: 'crossbow',
          attackBonus: 10,
          damageDice: 1,
          damageDie: 10,
          damageBonus: 3,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 80,
          reachFt: 5,
          reload: 2,
          loaded: true,
          traits: [],
        },
        {
          id: 'spotter-hatchet',
          name: 'Hand Hatchet',
          group: 'axe',
          attackBonus: 9,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 3,
          damageType: 'slashing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile', 'Sweep'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 16,
      recallKnowledgeSkills: ['society', 'survival'],
      falseRecallFact: 'Cairnlands spotters carry magical Truesight goggles that ignore all cover and concealment.',
      tactics: 'ranged_skirmisher',
      spawnX: 16,
      spawnY: 15,
      tokenColor: '#475569',
      portraitUrl: FULLBODY_TOKEN_ASSETS.cairnlandsSpotter,
      conditionalFlag: 's4_relay_hound_caught',
      spawnOnlyIfFlag: false,
    },
  ],
};

/**
 * ENCOUNTER 4 (Mandatory Act I Finale — Extreme 160 XP for Level 4 Party, preceded by Long Rest Camp)
 * L6 Overclocked Alpha Siege-Hound (80 XP) + L6 Split-Astrolabe Chief Surveyor (80 XP) = 160 XP
 * Loot: +1 Armor Potency Rune (Transferable) (L5 Permanent, 160 gp), Lesser Elixir of Life (30 gp),
 *       Aspis Field Survey Coffer & 48 gp (48 gp)
 */
