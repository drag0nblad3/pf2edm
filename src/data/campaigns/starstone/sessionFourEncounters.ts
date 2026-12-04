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

const cairnlandsWatchroadMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWatchroadMap;
const cairnlandsWolfGullyMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWolfGullyMap;
const cairnlandsWagonCampMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWagonCampMap;

/**
 * 24x32 (3:4 portrait) Northern Cairnlands Watch-Road, Overturned Caravan & Brass Survey Watch-Fort Flip-Mat.
 * Aligned to cairnlands_watchroad_battlemap artwork (24 columns x 32 rows).
 */
function buildCairnlandsWatchroadFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // West ruined siege-wall segments (NW & SW)
  for (let y = 6; y <= 13; y++) {
    for (let x = 0; x <= 2; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Crumbled Cairnlands Wall' });
    }
    if (y >= 7 && y <= 12) {
      add({ x: 3, y, terrain: 'difficult', elevationFt: 0, label: 'Fallen Masonry Rubble' });
    }
  }
  for (let y = 20; y <= 30; y++) {
    for (let x = 0; x <= 2; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Crumbled Cairnlands Wall' });
    }
    if (y >= 21 && y <= 26) {
      add({ x: 3, y, terrain: 'difficult', elevationFt: 0, label: 'Fallen Masonry Rubble' });
    }
  }

  // Overturned pilgrim caravan wagon & spilled supply barrels (x=5..8, y=14..18)
  for (let x = 5; x <= 8; x++) {
    for (let y = 15; y <= 18; y++) {
      add({ x, y, terrain: 'cover', blocksLight: false, label: 'Overturned Pilgrim Wagon' });
    }
  }
  add({ x: 6, y: 14, terrain: 'cover', blocksLight: false, label: 'Spilled Supply Barrels' });
  add({ x: 7, y: 14, terrain: 'cover', blocksLight: false, label: 'Spilled Supply Barrels' });
  add({ x: 9, y: 15, terrain: 'difficult', elevationFt: 0, label: 'Shattered Wagon Wheel & Crates' });
  add({ x: 9, y: 18, terrain: 'difficult', elevationFt: 0, label: 'Scattered Provision Sacks' });

  // NE Ruined Watch-Tower Compound (interior open x=15..21, y=6..10; south arch open x=18..20, y=11..12)
  for (let x = 13; x <= 23; x++) {
    add({ x, y: 4, terrain: 'wall', blocksLight: true, label: 'Ruined Watch-Tower Wall' });
    add({ x, y: 5, terrain: 'wall', blocksLight: true, label: 'Ruined Watch-Tower Wall' });
  }
  for (let y = 6; y <= 11; y++) {
    add({ x: 13, y, terrain: 'wall', blocksLight: true, label: 'Ruined Watch-Tower Wall' });
    add({ x: 14, y, terrain: 'wall', blocksLight: true, label: 'Ruined Watch-Tower Wall' });
    add({ x: 22, y, terrain: 'wall', blocksLight: true, label: 'Ruined Watch-Tower Wall' });
    add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'Ruined Watch-Tower Wall' });
  }
  for (const wx of [13, 14, 15, 16, 17, 21, 22, 23]) {
    add({ x: wx, y: 11, terrain: 'wall', blocksLight: true, label: 'Ruined Watch-Tower Wall' });
    add({ x: wx, y: 12, terrain: 'wall', blocksLight: true, label: 'Ruined Watch-Tower Wall' });
  }

  // East Watch-Fort Plaza & Glowing First Age Brass Survey Stake Pedestal (x=17..18, y=15..16)
  add({
    x: 17,
    y: 15,
    terrain: 'hazard',
    hazardDC: 20,
    hazardDamage: '2d6 sonic',
    label: 'First Age Brass Survey Stake',
  });
  add({
    x: 18,
    y: 15,
    terrain: 'hazard',
    hazardDC: 20,
    hazardDamage: '2d6 sonic',
    label: 'First Age Brass Survey Stake',
  });
  add({
    x: 17,
    y: 16,
    terrain: 'hazard',
    hazardDC: 20,
    hazardDamage: '2d6 sonic',
    label: 'Harmonic Survey Pedestal',
  });
  add({
    x: 18,
    y: 16,
    terrain: 'hazard',
    hazardDC: 20,
    hazardDamage: '2d6 sonic',
    label: 'Harmonic Survey Pedestal',
  });

  // Circular low stone bastion ring around the survey pedestal (open breach on west x=13..15, y=15..17)
  for (let x = 15; x <= 20; x++) {
    add({ x, y: 13, terrain: 'cover', blocksLight: false, label: 'Low Watch-Fort Parapet' });
    add({ x, y: 19, terrain: 'cover', blocksLight: false, label: 'Low Watch-Fort Parapet' });
  }
  for (let y = 14; y <= 18; y++) {
    add({ x: 20, y, terrain: 'cover', blocksLight: false, label: 'Low Watch-Fort Parapet' });
  }
  add({ x: 15, y: 14, terrain: 'cover', blocksLight: false, label: 'Low Watch-Fort Parapet' });
  add({ x: 15, y: 18, terrain: 'cover', blocksLight: false, label: 'Low Watch-Fort Parapet' });

  // SE Ruined Watch-Fort Bastion (open north breach x=16..18, y=21..22; interior open x=15..21, y=23..28)
  for (const wx of [13, 14, 15, 19, 20, 21, 22, 23]) {
    add({ x: wx, y: 21, terrain: 'wall', blocksLight: true, label: 'Bastion Curtain Wall' });
    add({ x: wx, y: 22, terrain: 'wall', blocksLight: true, label: 'Bastion Curtain Wall' });
  }
  for (let y = 23; y <= 30; y++) {
    add({ x: 13, y, terrain: 'wall', blocksLight: true, label: 'Bastion Curtain Wall' });
    add({ x: 14, y, terrain: 'wall', blocksLight: true, label: 'Bastion Curtain Wall' });
    add({ x: 22, y, terrain: 'wall', blocksLight: true, label: 'Bastion Curtain Wall' });
    add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'Bastion Curtain Wall' });
  }
  add({ x: 15, y: 26, terrain: 'cover', blocksLight: false, label: 'Shattered Siege Stone' });
  add({ x: 19, y: 27, terrain: 'cover', blocksLight: false, label: 'Shattered Siege Stone' });

  // Cairnlands scrub, bone-strewn ditches & loose cobbles (Difficult Terrain)
  for (const [rx, ry] of [
    [4, 3], [5, 4], [11, 6], [4, 24], [11, 28], [21, 15], [21, 17],
  ] as Array<[number, number]>) {
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Cairnlands Scrub & Loose Scree' });
  }

  return tiles;
}

/**
 * ENCOUNTER 1 (Optional Hub Lead — Moderate 90 XP base / 60 XP conditional for Level 4 Party)
 * 1x L2 Cairnlands Raider Chief (20 XP) + 7x L0 Bone Scavengers & Orc Scrappers (70 XP) = 90 XP
 * With s4_gully_shortcuts flag, 3 perimeter scavengers scatter before combat = 60 XP (Conditional Low)
 * Loot: Healer's Gloves (L4 Permanent, 80 gp), Moderate Bottled Lightning (10 gp),
 *       Moderate Alchemist's Fire (10 gp), Raider Watch-Camp Strongbox & 32 gp (32 gp)
 */
const RAW_RAIDER_CAMP_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s4-raider-camp',
  title: 'Bonekeep Outpost: Scavenger Raider Camp',
  subtitle: 'Northern Cairnlands · Ruined Watch-Tower Compound (Moderate · 90 XP · 8-Foe Camp)',
  severity: 'Moderate',
  xpReward: 90,
  description:
    'Smoke curls behind the shattered watch-tower off the Bonekeep Watch-Road. A scarred Cairnlands raider chief and a full seven-raider scavenger warband are dividing stolen pilgrim tack and brass survey canisters beside a staked pack-canvas!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  backgroundMapUrl: cairnlandsWatchroadMap,
  terrainTiles: buildCairnlandsWatchroadFlipMatTiles(),
  pcSpawns: [
    { x: 8, y: 2 },
    { x: 9, y: 2 },
    { x: 10, y: 2 },
    { x: 11, y: 2 },
  ],
  flagEffects: [
    {
      flag: 's4_gully_shortcuts',
      description: 'Dalen Korr’s dry gully shortcuts catch the camp blind—sending three perimeter scavengers fleeing before initiative (drops fight to 60 XP) and putting the rest Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's4_perimeter_deduced',
      description: 'Your perimeter track analysis grants +2 circumstance bonus to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  objectives: [
    {
      id: 'obj-s4-raider-rout',
      title: 'Break the Scavenger Warband’s Morale',
      description: 'Once the eight-strong raider camp drops below half combined HP, roar a Horizon Hunters challenge to scatter the surviving scavengers immediately.',
      kind: 'morale_surrender',
      requiredSuccesses: 1,
      actions: 1,
      skills: ['intimidation', 'diplomacy', 'performance'],
      dc: 19,
      unlockWhenEnemyHpPctBelow: 55,
      endsCombatOnComplete: true,
      tacticalReward: 'enemies_frightened_1',
      setsFlagOnComplete: 's4_raiders_scattered',
      completionText: 'The battered raiders drop their salvage and scramble off the ridge immediately!',
    },
  ],
  lootDrops: [
    {
      name: 'Healer’s Gloves',
      gpValue: 80,
      description:
        'Level 4 Permanent Magic Item (+1 item bonus to Medicine checks; 1/day Interact to restore 2d6+7 HP to an adjacent ally).',
    },
    {
      name: 'Moderate Bottled Lightning',
      gpValue: 10,
      description:
        'Level 3 Alchemical Bomb: 2d6 electricity + 2 splash & target Off-Guard for 1 round—devastating against clockwork siege-hounds!',
    },
    {
      name: "Moderate Alchemist's Fire",
      gpValue: 10,
      description:
        'Level 3 Alchemical Bomb: 2d8 fire + 2 splash + 2 persistent fire damage.',
    },
    {
      name: 'Raider Watch-Camp Strongbox & 32 gp',
      gpValue: 32,
      description:
        'Iron-bound Aspis payroll box containing 32 gp in Absalom silver and stamped Alkenstar pyrite chits.',
    },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-npc-core:FBq4bqtKUBpJUCMU',id:'s4-raider-chief',name:'Cairnlands Raider Chief',spawnX:17,spawnY:7,portraitUrl:FULLBODY_TOKEN_ASSETS.cairnlandsRaider,tokenColor:'#991B1B'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'s4-camp-raider-1',name:'Bonekeep Scavenger (West)',spawnX:15,spawnY:7,portraitUrl:FULLBODY_TOKEN_ASSETS.cairnlandsRaider,tokenColor:'#B45309'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'s4-camp-raider-2',name:'Bonekeep Scavenger (East)',spawnX:19,spawnY:7,portraitUrl:FULLBODY_TOKEN_ASSETS.aspisFireSapper,tokenColor:'#B45309'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'s4-camp-raider-3',name:'Bonekeep Scavenger (South)',spawnX:16,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.cairnlandsRaider,tokenColor:'#B45309'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:YReM6QbqwUz3UTP7',id:'s4-camp-raider-4',name:'Cairnlands Orc Scrapper (North)',spawnX:18,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.cairnlandsRaider,tokenColor:'#A16207'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'s4-camp-raider-5',name:'Bonekeep Camp Lookout (East)',spawnX:20,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.aspisCrossbowman,tokenColor:'#B45309',conditionalFlag:'s4_gully_shortcuts',spawnOnlyIfFlag:false}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:YReM6QbqwUz3UTP7',id:'s4-camp-raider-6',name:'Cairnlands Orc Scrapper (Road)',spawnX:11,spawnY:8,portraitUrl:FULLBODY_TOKEN_ASSETS.cairnlandsRaider,tokenColor:'#A16207',conditionalFlag:'s4_gully_shortcuts',spawnOnlyIfFlag:false}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:YReM6QbqwUz3UTP7',id:'s4-camp-raider-7',name:'Cairnlands Orc Scrapper (Flank)',spawnX:12,spawnY:10,portraitUrl:FULLBODY_TOKEN_ASSETS.cairnlandsRaider,tokenColor:'#A16207',conditionalFlag:'s4_gully_shortcuts',spawnOnlyIfFlag:false}),
  ],
};

/**
 * ENCOUNTER 2 (Mandatory Mid-Act Solo Mini-Boss — Moderate 80 XP for Level 4 Party)
 * 1x L6 Overclocked Siege-Juggernaut (80 XP)
 * Loot: Striking Rune (Transferable) (L4 Permanent, 65 gp), Lesser Healing Potion (12 gp),
 *       Oil of Potency (7 gp), Pilgrim Caravan Gratitude Purse & 24 gp (24 gp)
 */
const RAW_CARAVAN_AMBUSH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s4-caravan-ambush',
  title: 'Watch-Road Ambush: Overturned Pilgrim Caravan',
  subtitle: 'Northern Cairnlands · Bonekeep Cobblestone Watch-Road (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'A pilgrim supply wagon lies splintered across the Watch-Road, its canvas torn and barrels spilled. Standing solo amid the wreckage is a towering, brass-armored Clockwork Siege-Juggernaut—its halberd sparking with First Age harmonic static as it systematically crushes the overturned caravan!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  backgroundMapUrl: cairnlandsWatchroadMap,
  terrainTiles: buildCairnlandsWatchroadFlipMatTiles(),
  pcSpawns: [
    { x: 8, y: 27 },
    { x: 9, y: 27 },
    { x: 10, y: 27 },
    { x: 11, y: 27 },
  ],
  flagEffects: [
    {
      flag: 's4_ambush_timing_known',
      description: 'Caravan Master Halrik’s timing report grants +2 circumstance bonus to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's4_hound_weakness_known',
      description: 'Targeting exposed Alkenstar copper relay coils strips the Siege-Juggernaut’s physical resistance!',
      effectType: 'remove_construct_resistance',
    },
  ],
  objectives: [
    {
      id: 'obj-s4-caravan-driver',
      title: 'Pull the Trapped Pilgrim Driver Clear',
      description: 'Reach the overturned pilgrim wagon (7, 16) within 4 rounds and haul the pinned driver clear before the Siege-Juggernaut’s arc-halberd crushes the frame.',
      kind: 'interact_check',
      x: 7,
      y: 16,
      requiredSuccesses: 1,
      maxRound: 4,
      actions: 1,
      skills: ['athletics', 'medicine', 'acrobatics'],
      dc: 19,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's4_driver_pulled_clear',
      completionText: 'You haul the shaken pilgrim driver to cover—rallying the entire squad with Blessed (+1 attacks)!',
    },
  ],
  lootDrops: [
    {
      name: 'Striking Rune (Transferable)',
      gpValue: 65,
      description:
        'Level 4 Fundamental Weapon Rune: adds an extra weapon damage die to any +1 weapon at the Grand Lodge Rune Forge (2 gp transfer fee).',
    },
    {
      name: 'Lesser Healing Potion',
      gpValue: 12,
      description: 'Level 3 Consumable Potion: restores 2d8+5 HP (1◆ Interact).',
    },
    {
      name: 'Oil of Potency',
      gpValue: 7,
      description: 'Level 2 Consumable Oil: temporarily upgrades a weapon to +1 Striking for 1 minute.',
    },
    {
      name: 'Pilgrim Caravan Gratitude Purse & 24 gp',
      gpValue: 24,
      description:
        'Weighted leather pouch of 24 gp offered by the rescued caravan drivers for saving their lives and stock.',
    },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-monster-core-2:7xZDgCCOkbDAv4Sm',id:'s4-caravan-juggernaut-boss',name:'Overclocked Siege-Juggernaut',spawnX:11,spawnY:16,portraitUrl:FULLBODY_TOKEN_ASSETS.clockworkEnforcer,tokenColor:'#B91C1C',falseRecallFact:'Clockwork siege-juggernauts heal whenever struck by electricity due to their brass capacitors.'}),
  ],
};

/**
 * ENCOUNTER 3 (Mandatory Inner Breach — Severe 120 XP for Level 4 Party)
 * L5 Aspis Field Demolitionist (60 XP) + L4 Clockwork Siege-Hound (40 XP) + L2 Cairnlands Spotter (20 XP) = 120 XP
 * Loot: Boots of Elvenkind (L5 Permanent, 145 gp), Scroll of 3rd-Rank Haste (30 gp), Barkskin Potion (15 gp)
 */
const RAW_WATCHFORT_BREACH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s4-watchfort-breach',
  title: 'Watch-Fort Bastion: Demolitionist Line',
  subtitle: 'Northern Cairnlands · Ruined Watch-Fort South Bastion (Severe · 120 XP)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'South of the humming brass stake rises a roofless First Age watch-fort bastion. An Aspis demolitionist in a smoked-glass respirator braces pyrite charges along the curtain wall, flanked by a snarling clockwork siege-hound and a Cairnlands crossbow spotter.',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  backgroundMapUrl: cairnlandsWatchroadMap,
  terrainTiles: buildCairnlandsWatchroadFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 22 },
    { x: 10, y: 22 },
    { x: 9, y: 24 },
    { x: 10, y: 24 },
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
    {
      name: 'Boots of Elvenkind',
      gpValue: 145,
      description:
        'Level 5 Permanent Magic Item (+1 item bonus to Acrobatics checks and +5-foot item bonus to Speed).',
    },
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
          actions: 2,
          description:
            'Lobs an acrid pyrite smoke canister (30 ft range, 10-ft burst, DC 22 basic Fortitude): 3d6 poison damage and Sickened 1 on a failed save.',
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
      spawnX: 17,
      spawnY: 25,
      tokenColor: '#B45309',
      portraitUrl: FULLBODY_TOKEN_ASSETS.smogAlchemist,
    },
    {
      id: 's4-bastion-hound',
      name: 'Clockwork Siege-Hound',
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
      spawnX: 16,
      spawnY: 20,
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
      spawnX: 20,
      spawnY: 24,
      tokenColor: '#475569',
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisCrossbowman,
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
  backgroundMapUrl: cairnlandsWatchroadMap,
  terrainTiles: buildCairnlandsWatchroadFlipMatTiles(),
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
      gpValue: 160,
      description:
        'Level 5 Fundamental Armor Rune: grants a +1 item bonus to AC when transferred onto any suit of armor at the Grand Lodge Rune Forge (16 gp transfer fee).',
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
          actions: 2,
          description:
            'Unleashes a devastating 20-ft sonic shockwave synchronized to the brass survey stake (DC 22 basic Fortitude): 3d8 sonic damage and Frightened 1 on a failed save.',
          type: 'aoe',
          areaShape: 'emanation',
          rangeFt: 20,
          areaRadiusFt: 20,
          saveType: 'fortitude',
          dc: 22,
          damageFormula: '3d8',
          damageType: 'sonic',
          conditionApplied: { name: 'Frightened', value: 1 },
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
      spawnX: 16,
      spawnY: 16,
      tokenColor: '#DC2626',
      portraitUrl: FULLBODY_TOKEN_ASSETS.siegeHound,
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
          actions: 2,
          description:
            'Taps the brass survey stake to fire a 10-ft burst of harmonic force (40 ft range, DC 23 basic Reflex): 3d8+4 sonic damage and Dazzled 1 round.',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 40,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 23,
          damageFormula: '3d8+4',
          damageType: 'sonic',
          conditionApplied: { name: 'Dazzled' },
        },
        {
          name: 'Harmonic Mending Pulse',
          actions: 2,
          description:
            'Channels arcane calibration into an allied construct within 30 ft, restoring 3d8+10 HP.',
          type: 'heal',
          rangeFt: 30,
          damageFormula: '3d8+10',
        },
      ],
      recallKnowledgeDC: 22,
      recallKnowledgeSkills: ['arcana', 'occultism', 'society'],
      falseRecallFact: 'Split-Astrolabe chief surveyors are immune to Reflex-based area spells while standing beside a survey stake.',
      tactics: 'caster_support',
      spawnX: 19,
      spawnY: 15,
      tokenColor: '#6D28D9',
      portraitUrl: FULLBODY_TOKEN_ASSETS.cabalOverseer,
    },

  ],
};

const RAW_WOLF_GULLY_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s4-wolf-gully',
  title: 'The Displaced Wolf Pack',
  subtitle: 'Northern Cairnlands · Sheltered Shale Gully (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description: 'A four-wolf hunting pack—a scarred dire alpha and three displaced ridge wolves driven out by the brass survey resonance—defends the only pass. Cornered, they circle fast, though a prior wildlife approach lets the squad pass unharmed.',
  gridWidth: 18,
  gridHeight: 16,
  ambientLight: 'bright',
  backgroundMapUrl: cairnlandsWolfGullyMap,
  terrainTiles: [{"x":3,"y":3,"terrain":"cover","label":"Boulder or dense scrub"},{"x":3,"y":4,"terrain":"cover","label":"Boulder or dense scrub"},{"x":4,"y":3,"terrain":"cover","label":"Boulder or dense scrub"},{"x":14,"y":4,"terrain":"cover","label":"Boulder or dense scrub"},{"x":14,"y":5,"terrain":"cover","label":"Boulder or dense scrub"},{"x":15,"y":5,"terrain":"cover","label":"Boulder or dense scrub"},{"x":3,"y":11,"terrain":"cover","label":"Boulder or dense scrub"},{"x":4,"y":11,"terrain":"cover","label":"Boulder or dense scrub"},{"x":13,"y":10,"terrain":"cover","label":"Boulder or dense scrub"},{"x":14,"y":10,"terrain":"cover","label":"Boulder or dense scrub"},{"x":6,"y":5,"terrain":"difficult","label":"Loose scree"},{"x":7,"y":5,"terrain":"difficult","label":"Loose scree"},{"x":8,"y":5,"terrain":"difficult","label":"Loose scree"},{"x":6,"y":6,"terrain":"difficult","label":"Loose scree"},{"x":7,"y":6,"terrain":"difficult","label":"Loose scree"},{"x":8,"y":6,"terrain":"difficult","label":"Loose scree"},{"x":10,"y":10,"terrain":"difficult","label":"Loose scree"},{"x":11,"y":10,"terrain":"difficult","label":"Loose scree"},{"x":10,"y":11,"terrain":"difficult","label":"Loose scree"},{"x":11,"y":11,"terrain":"difficult","label":"Loose scree"},{"x":0,"y":0,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":17,"y":15,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":0,"y":1,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":17,"y":14,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":0,"y":2,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":17,"y":13,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":0,"y":3,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":17,"y":12,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":0,"y":4,"terrain":"wall","label":"Rock face","blocksLight":true},{"x":17,"y":11,"terrain":"wall","label":"Rock face","blocksLight":true}],
  pcSpawns: [{x:7,y:13},{x:8,y:13},{x:9,y:13},{x:10,y:13}],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-monster-core:AFWmiIBJ7ypgydQD',id:'s4-gully-dire-1',spawnX:6,spawnY:3,portraitUrl:FULLBODY_TOKEN_ASSETS.direWolf}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:BN5Lb6IsQ9Wyu3rL',id:'s4-gully-wolf',name:'Alpha Ridge Wolf',spawnX:12,spawnY:3,template:'elite',portraitUrl:FULLBODY_TOKEN_ASSETS.direWolf}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:BN5Lb6IsQ9Wyu3rL',id:'s4-gully-pack-1',name:'Cairnlands Pack Wolf (West)',spawnX:7,spawnY:8,portraitUrl:FULLBODY_TOKEN_ASSETS.direWolf}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:BN5Lb6IsQ9Wyu3rL',id:'s4-gully-pack-2',name:'Cairnlands Pack Wolf (East)',spawnX:11,spawnY:8,portraitUrl:FULLBODY_TOKEN_ASSETS.direWolf}),
  ],
};
export const WOLF_GULLY_ENCOUNTER = prepareEncounterTokens(RAW_WOLF_GULLY_ENCOUNTER).encounter;

export const RAIDER_CAMP_ENCOUNTER = prepareEncounterTokens(RAW_RAIDER_CAMP_ENCOUNTER).encounter;
export const CARAVAN_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_CARAVAN_AMBUSH_ENCOUNTER).encounter;
export const WATCHFORT_BREACH_ENCOUNTER = prepareEncounterTokens(RAW_WATCHFORT_BREACH_ENCOUNTER).encounter;
export const STAKE_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_STAKE_CLIMAX_ENCOUNTER).encounter;
