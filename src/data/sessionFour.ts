import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../types/pf2e';
import { prepareEncounterTokens } from '../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from './tokenAssets';

import { instantiateCreature } from '../lib/bestiary';
import grandLodgeHero from '../assets/images/grand_lodge_hero_1796053625333.jpg';
import chaseAlleyArt from '../assets/images/absalom_alley_chase_1796053626831.jpg';
import mapCairnlandsTowerSeven from '../assets/images/map_cairnlands_tower_seven_1796066072152.jpg';
import mapAbsalomDistrictsHub from '../assets/images/map_absalom_districts_hub_1796066073036.jpg';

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

const SESSION_FOUR_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s4-outer-ring',
    title: 'The Outer Cairnlands Harmonic Ring',
    hintText:
      'The watch-fort’s brass survey stake isn’t alone—its etched azimuth lines connect six other buried stakes circling Absalom like a giant compass.',
    originSession: 4,
    status: 'seeded',
    triggerFlag: 's4_ring_mapped',
  },
  {
    id: 'seed-s4-diobel-prism',
    title: 'The Gilded Barnacle’s Tuning Prism',
    hintText:
      'Field orders recovered from the Split-Astrolabe surveyor confirm the brass stakes are useless without an Azlanti tuning prism currently sailing out of Diobel.',
    originSession: 4,
    status: 'seeded',
    triggerFlag: 's4_diobel_manifest_confirmed',
  },
  {
    id: 'seed-s4-dalen-oath',
    title: 'Horizon Hunters Trail-Oath',
    hintText:
      'Scout Dalen Korr swears his cairn-scouts to keep watch over the northern roads so your squad can sail west to Diobel with Calisro Benarry.',
    originSession: 4,
    status: 'seeded',
    triggerFlag: 's4_dalen_loyal',
  },
];

export const INITIAL_SESSION_FOUR: SessionModule = {
  id: 'session-04-wolves-of-the-cairnlands',
  schemaVersion: 10,
  sessionNumber: 4,
  advancementXp: 1000,
  downtimeDays: 12,
  alternateRoutes: [{"fromNodeId":"node-s4-watchfort-approach","defaultTargetId":"node-s4-watchfort-breach","targetNodeId":"node-s4-pre-climax-camp","requiresFlag":"s4_bastion_bypassed","label":"Slip past the bastion and bivouac before the dawn assault"},{"fromNodeId":"node-s4-caravan-rescue","defaultTargetId":"node-s4-caravan-ambush","targetNodeId":"node-s4-watchfort-approach","requiresFlag":"s4_caravan_evacuated","label":"Escort the survivors to Dalen and advance to the fort"},{"fromNodeId":"node-s4-wolf-approach","defaultTargetId":"node-s4-wolf-gully","targetNodeId":"node-s4-cairn-hub","requiresFlag":"s4_wolf_pack_avoided","label":"Leave the displaced pack unharmed and reach the patrol area"}],
  title: 'Wolves of the Cairnlands',
  subtitle: 'Act I Finale · Field Commission · Level 4 → Level 5',
  golarionRegion: 'The Cairnlands · Northern Watch-Road',
  levelRange: { min: 4, max: 4 },
  ventureCaptain: 'Scout Dalen Korr',
  summary:
    'A Horizon Hunters wilderness commission closing Act I: ride north onto the Bonekeep Watch-Road with Scout Dalen Korr to stop corrupted clockwork siege-hounds and Cairnlands raiders stalking pilgrim caravans—and uncover the glowing First Age brass survey stakes ringing Absalom.',
  continuityNotes:
    'Carries forward choices from Sessions 1–3, including Dalen Korr’s standing, the Alkenstar Ledger’s Cairnlands coordinates, and Overseer Vexen’s fate. Completes Act I and advances the party cleanly to Level 5 for Act II: Shadows Over Diobel.',
  foreshadowingSeeds: SESSION_FOUR_SEEDS,
  reflectionQuestions: [
    {
      id: 'ref-s4-stake-preserved',
      requiresFlag: 's4_stake_preserved',
      question:
        'You chose to extract the First Age brass survey stake intact for the Grand Archive rather than shattering it. Does your character trust the Society to keep something this potent safe?',
      priority: 10,
    },
    {
      id: 'ref-s4-stake-shattered',
      requiresFlag: 's4_stake_shattered',
      question:
        'You broke the Watch-Fort’s brass survey stake on the spot so the Split-Astrolabe cabal could never retune it. What did your character feel when its golden hum died across the hills?',
      priority: 10,
    },
    {
      id: 'ref-s4-default',
      question:
        'With Act I ending and the trail pointing west across the Isle of Kortos toward Diobel, how has your character changed since their first day as a Pathfinder initiate?',
      priority: 1,
    },
  ],
  startNodeId: 'node-s4-horizon-prep',
  authoredBy: 'builtin',
  createdAt: '2026-04-20T00:00:00.000Z',
  nodes: {
    'node-s4-horizon-prep': {
      id: 'node-s4-horizon-prep',
      type: 'exploration',
      title: 'North Gate Staging: Horizon Hunters Pack-Yard',
      location: 'Absalom · Northern Watch-Road Gatehouse',
      backdropUrl: mapCairnlandsTowerSeven,
      narration:
        'Dawn mist clings to the siege-ruins beyond Absalom’s northern walls. Scout Dalen Korr’s pack-mules stomp beside an overturned milestone while panicked caravan outriders unload wounded pilgrims. “Three pilgrim wagons hit in four nights—and not just by common ridge-raiders,” Dalen calls over the clang of iron gate-chains. “Take a look at the wreckage they dragged in before we ride.”',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Inspect at least two gatehouse clues before briefing with Scout Dalen Korr.',
      hotspots: [
        {"id":"hs-s4-herds","label":"Read the fleeing herd’s behavior","description":"Read the fleeing herd’s behavior","skill":"nature","dc":19,"setFlagOnSuccess":"s4_herds_tracked","outcomes":{"success":"Animals avoid the resonance; their tracks reveal a route away from the hounds.","failure":"The animals scatter."}},
        {"id":"hs-s4-weather","label":"Read the weather and choose shelter","description":"Read the weather and choose shelter","skill":"nature","dc":19,"setFlagOnSuccess":"s4_weather_read","outcomes":{"success":"You forecast a squall and identify sheltered ridgelines and dry camps.","failure":"The winds remain unpredictable."}},
        {
          id: 'hs-s4-claw-marks',
          alternateLore: { names: ["Engineering","Clockwork"], dc: 17 },
          label: 'Inspect Splintered Wagon Axle',
          description:
            'Deep metallic bite-grooves score the oak axle, flecked with tiny flakes of Alkenstar brass and blue lightning soot.',
          skill: 'crafting',
          dc: 19,
          setFlagOnSuccess: 's4_hound_weakness_known',
          outcomes: {
            criticalSuccess:
              'Masterwork diagnosis! The jaw geometry matches First Age clockwork siege-hounds refitted with modern Alkenstar mainsprings—their exposed copper relay coils suffer Weakness 5 electricity and let you bypass their physical armor plating!',
            success:
              'The jaw geometry matches First Age clockwork siege-hounds—refitted with modern Alkenstar mainsprings! Their exposed copper relay coils are vulnerable to electricity (Weakness 5 electricity).',
            failure:
              'The heavy tooth marks are definitely mechanical, though you cannot pin down their exact internal weakness yet.',
          },
        },
        {
          id: 'hs-s4-trail-mud',
          alternateLore: { names: ["Cairnlands","Scouting"], dc: 17 },
          label: 'Read Muddy Cairnlands Tracks',
          description:
            'Red shale grit clings to the refugees’ boot heels alongside narrow iron paw-prints.',
          skill: 'stealth',
          dc: 19,
          setFlagOnSuccess: 's4_perimeter_deduced',
          outcomes: {
            criticalSuccess:
              'You trace the shale strata straight to the Bonekeep Watch-Road and spot the exact herding pattern—the raiders aren’t looting caravans clean, they are driving witnesses away from a guarded perimeter!',
            success:
              'You trace the shale strata straight to the twin basalt spires flanking the Bonekeep Watch-Road—and notice the raiders are herding caravans south rather than looting them clean. They are guarding a fixed perimeter!',
            failure:
              'The tracks point generally toward the Bonekeep Watch-Road, though windblown dust blurs the exact perimeter.',
          },
        },
        {
          id: 'hs-s4-medic-satchel',
          label: 'Check the Fallen Outrider’s Pack',
          description:
            'A Horizon Hunters courier dropped their oiled leather satchel beside the gatehouse water trough.',
          skill: 'medicine',
          dc: 18,
          lootFound: {
            name: 'Scroll of 2nd-Rank Heal',
            gpValue: 12,
            description:
              'Level 3 Divine/Primal Scroll: casts 2nd-rank Heal (2d8+16 HP at 30 ft range).',
          },
          outcomes: {
            success:
              'Inside the waterproof oilcloth you salvage an intact Scroll of 2nd-Rank Heal left for field responders, along with Dalen’s signal-mirror code.',
            failure:
              'Most of the bandages are waterlogged, though you still salvage a usable Scroll of 2nd-Rank Heal tucked in the inner flap.',
          },
        },
      ],
      nextNodeId: 'node-s4-dalen-briefing',
      nextLabel: 'Brief with Scout Dalen Korr',
    },

    'node-s4-dalen-briefing': {
      id: 'node-s4-dalen-briefing',
      type: 'conversation',
      title: 'Commission Briefing: Scout Dalen Korr',
      location: 'Northern Cairnlands · Milepost Four Waystation',
      backdropUrl: grandLodgeHero,
      npcId: 'npc-dalen',
      introNarration:
        'Half a mile north of Absalom’s walls, Scout Dalen Korr spreads a rain-creased Cairnlands topo map across a flat capstone, pinning its corners with spent brass bolts.',
      startTurnId: 'turn-s4-open',
      returnNodeId: 'node-s4-overland-travel',
      nextNodeId: 'node-s4-overland-travel',
      turns: {
        'turn-s4-open': {
          id: 'turn-s4-open',
          speakerName: 'Scout Dalen Korr',
          speakerRole: 'Horizon Hunters Field Commander',
          text:
            '“Welcome back to the dust and stones, Pathfinders. After what you pulled out of Transfer House Four, Tessa cross-checked the Alkenstar Ledger against our missing caravans—and every red pin lands right here along the Bonekeep Watch-Road.”',
          options: [
            {
              id: 'opt-s4-bonds-callback',
              label: '“We looked out for your sister Lira back at House Vaelen—now let’s finish clearing this road together.”',
              tone: 'Loyal',
              requiresAnyFlag: ['s2_bonds_burned', 's2_bonds_split'],
              skill: 'diplomacy',
              dc: 18,
              setsFlag: 's4_gully_shortcuts',
              noticesSeedId: 'seed-s4-dalen-oath',
              nextTurnId: 'turn-s4-leads',
              outcomes: {
                success:
                  'Dalen claps a weathered glove over your shoulder, genuine warmth cutting through his stern gaze. “I don’t forget debts like that. My scouts marked two dry gullies right behind the raider tower—use ’em to hit ’em blind!”',
                failure:
                  'Dalen nods gratefully. “Lira’s sleeping easy thanks to you. Let’s make sure the pilgrims on this road do too.”',
              },
            },
            {
              id: 'opt-s4-vexen-intel',
              label: '“Overseer Vexen’s ledger listed six ‘field survey pins’ shipped north. What are they burying out here?”',
              tone: 'Analytical',
              requiresAnyFlag: ['s3_vexen_captured', 's3_ledger_intact', 's3_vault_climax_won'],
              skill: 'arcana',
              dc: 20,
              setsFlag: 's4_ring_mapped',
              noticesSeedId: 'seed-s4-outer-ring',
              nextTurnId: 'turn-s4-leads',
              outcomes: {
                success:
                  'Dalen taps a bronze stake fragment on the map. “That’s what keeps my hairs standing on end—every stake hums toward the Starstone Cathedral in Absalom. Like tuning forks hammered into the bedrock.”',
                failure:
                  'Dalen frowns. “Something First Age and loud—we’ll know the exact purpose once we pull one out of the Watch-Fort.”',
              },
            },
            {
              id: 'opt-s4-straight-tactics',
              label: '“Give us the patrol picture, Dalen. Where are the raiders and the siege-hounds hitting hardest?”',
              tone: 'Direct',
              nextTurnId: 'turn-s4-leads',
              outcomes: {
                success:
                  'Dalen taps four chalk-ringed landmarks north of Milepost Four. “Here’s where our trackers saw movement before dawn.”',
              },
            },
          ],
        },
        'turn-s4-leads': {
          id: 'turn-s4-leads',
          speakerName: 'Scout Dalen Korr',
          speakerRole: 'Horizon Hunters Field Commander',
          text:
            '“We’ve got four fresh leads before dusk locks down the Watch-Road: a raider camp smoking behind the north tower, stranded caravan drivers holding out at Milepost Six, fresh iron paw-prints cutting across Bonekeep Ridge, and a cracked brass survey shard my trackers pulled from a ditch. Work at least three before we move on the main Watch-Road ambush—and grab any supplies you need from my pack-mule outfitter first.”',
          options: [
            {
              id: 'opt-s4-deploy-hub',
              label: 'Mount up and fan out across the Northern Cairnlands.',
              setsFlag: 's4_commission_started',
              concludesConversation: true,
              outcomes: {
                success:
                  '“Keep your eyes on the skyline and your lightning flasks handy. When those iron hounds howl, they don’t hunt alone!”',
              },
            },
          ],
        },
      },
    },

    'node-s4-overland-travel': {
      id: 'node-s4-overland-travel',
      type: 'exploration',
      title: 'Across the Cairnlands: Ridge, Ravine and Camp',
      location: 'Northern Cairnlands · Bonekeep Trail',
      backdropUrl: mapCairnlandsTowerSeven,
      narration: 'The squad has a half-day of exposed walking ahead. A storm gathers over the ridge. Select a route, secure supplies and prepare a sheltered rest site before the patrol sweep. You may use the Rest controls here.',
      allowExplorationActivityPick: true,
      travelMinutes: 240,
      restAvailability: 'full',
      restReason: 'Sheltered Cairnlands ridge camp — safe for 10-minute recovery or an 8-hour Long Rest before patrolling the Watch-Road.',
      minHotspotsRequired: 2,
      hotspots: [
        {"id":"hs-s4-create-water","label":"Replenish the pilgrims’ drinking water","description":"The survivors have empty water skins and a clean bucket; this supplies drinking water without automatically healing anyone.","utilitySpell":{"names":["Create Water"],"minRank":1,"minutes":0},"setFlagOnSuccess":"s4_water_supplied","outcomes":{"success":"You conjure two gallons of clean water into the waiting containers. The teamsters reserve it for the injured."}},
        { id: 'hs-s4-travel-route', label: 'Navigate the old siege trails', description: 'Choose a route that avoids exposed ridges and washed-out stone.', skill: 'survival', dc: 19, setFlagOnSuccess: 's4_ambush_timing_known', outcomes: { success: 'You reach the watch-road ahead of the raiders and know where to position the squad.', failure: 'Detours cost time; the road approaches remain uncertain.' } },
        { id: 'hs-s4-travel-shelter', label: 'Read the storm and locate a dry camp', description: 'Use signs of wind and animal movement to find shelter.', skill: 'nature', dc: 18, setFlagOnSuccess: 's4_weather_read', outcomes: { success: 'You locate a sheltered hollow suitable for rest and preparations.', failure: 'The squad must use the exposed waystation instead.' } },
        { id: 'hs-s4-travel-crossing', label: 'Rig a safe ravine crossing', description: 'A fallen stone arch and loose shale threaten the pack trail.', skill: 'athletics', dc: 19, setFlagOnSuccess: 's4_quiet_staging', outcomes: { success: 'You rig a crossing that avoids the noisy road and identify a quiet approach to the fort.', failure: 'You take the main trail rather than risk a fall.' } },
        { id: 'hs-s4-travel-herbal', label: 'Gather and prepare emergency dressings', description: 'Check the wounded teamsters’ supplies before the patrol.', skill: 'medicine', dc: 18, setFlagOnSuccess: 's4_pilgrims_triaged', outcomes: { success: 'You prepare clean dressings and organize the teamsters for evacuation.', failure: 'The available materials are too contaminated.' } },
      ],
      nextNodeId: 'node-s4-wolf-approach',
      nextLabel: 'Reach the Watch-Road patrol area',
    },
    'node-s4-wolf-approach': {
      id:'node-s4-wolf-approach', type:'exploration', title:'The Displaced Pack',
      location:'Cairnlands · Sheltered shale gully', backdropUrl:cairnlandsWolfGullyMap,
      narration:'Real wolves have been driven from the watch-road by the clockwork beasts. Their defensive posture tells you they are protecting an escape route. Choose one approach to avoid fighting them; a failed attempt leaves a dangerous confrontation.',
      hotspots:[
        {id:'hs-s4-wolf-nature',label:'Read the pack’s signals and give it an escape lane',description:'Keep weapons lowered and guide the group away from the wolves’ retreat.',skill:'nature',dc:19,exclusiveGroup:'s4-wolf-route',setFlagOnSuccess:'s4_wolf_pack_avoided',outcomes:{success:'The wolves retreat along the unblocked slope; nobody is harmed.',failure:'The pack interprets the movement as a threat.'}},
        {id:'hs-s4-wolf-survival',label:'Lead the squad around the windward ridge',description:'Trace a safe route outside the pack’s defensive territory.',skill:'survival',dc:20,alternateLore:{names:['Scouting','Cairnlands'],dc:18},exclusiveGroup:'s4-wolf-route',setFlagOnSuccess:'s4_wolf_pack_avoided',outcomes:{success:'Your route leaves the wolves’ shelter untouched and reaches the far road.',failure:'The ridge collapses into scree; the pack closes the pass.'}},
      ],
      nextNodeId:'node-s4-wolf-gully', nextLabel:'Defend the party against the pack',
    },
    'node-s4-wolf-gully': {
      id:'node-s4-wolf-gully',type:'combat',title:'The Displaced Wolf Pack',
      location:'Cairnlands · Sheltered shale gully',encounter:WOLF_GULLY_ENCOUNTER,
      victoryFlag:'s4_wolf_pack_defeated',victoryNarration:'The pack is no longer blocking the path. You mark the disturbed territory for the local guides and continue toward the Watch-Road patrol area.',
      allowPostCombatRecovery:true,nextNodeId:'node-s4-cairn-hub',
    },
    'node-s4-cairn-hub': {
      id: 'node-s4-cairn-hub',
      type: 'hub',
      title: 'Northern Cairnlands · Watch-Road Sweep',
      location: 'The Cairnlands · Bonekeep Ridge & Milepost Six',
      backdropUrl: mapAbsalomDistrictsHub,
      narration:
        'Wind whistles through shattered First Age siege towers as thunderheads gather over the Bonekeep road. Follow at least 3 of Dalen Korr’s 4 field leads before the next pilgrim caravan rolls into the siege-hounds’ kill-zone! (Completing all 4 earns +80 bonus XP.)',
      maxTimeSegments: 4,
      minTimeSegmentsRequired: 3,
      restAvailability: 'short_only',
      restReason: 'Raiders and siege-hounds prowl the Watch-Road until dusk — quick 10-minute rests between leads, not an 8-hour camp.',
      climaxNodeId: 'node-s4-caravan-rescue',
      climaxLabel: 'Reach the threatened pilgrim caravan',
      leads: [
        {
          id: 'lead-s4-raider-camp',
          title: 'Raid the Bonekeep Scavenger Camp',
          location: 'North Watch-Tower Ruins',
          category: 'Optional Combat',
          description:
            'Hit the Cairnlands raider chief and seven-strong scavenger warband hoarding stolen caravan crates and Healer’s Gloves (Moderate Combat · 90 XP, or 60 XP with gully ambush).',
          targetNodeId: 'node-s4-raider-camp',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-s4-caravan-influence',
          title: 'Parley with the Milepost Six Survivors',
          location: 'Milepost Six Wagon Circle',
          category: 'Influence',
          description:
            'Earn the trust of Caravan Master Halrik and Cairnlands Tracker Ysra to learn the siege-hounds’ patrol horn cadence (Influence · 80 XP).',
          targetNodeId: 'node-s4-caravan-influence',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-s4-hound-chase',
          title: 'Run Down the Iron Pack-Runner',
          location: 'Bonekeep Ridge Ravine',
          category: 'Chase',
          description:
            'Pursue a swift scout-hound carrying a brass calibration cylinder across crumbling siege aqueducts (Chase · 80 XP).',
          targetNodeId: 'node-s4-hound-chase',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-s4-stake-study',
          title: 'Decode the Shattered Survey Stake',
          location: 'Sunken Milestone Hollow',
          category: 'Investigation',
          description:
            'Examine a discarded First Age brass stake shard to map the Absalom harmonic ring and salvage a Resist Energy scroll (Exploration · 80 XP).',
          targetNodeId: 'node-s4-stake-study',
          timeCostSegments: 1,
          optional: true,
        },
      ],
    },

    'node-s4-raider-camp': {
      id: 'node-s4-raider-camp',
      type: 'combat',
      title: 'Bonekeep Outpost: Scavenger Raider Camp',
      location: 'Northern Cairnlands · Ruined Watch-Tower Compound',
      encounter: RAIDER_CAMP_ENCOUNTER,
      victoryFlag: 's4_raider_camp_cleared',
      victoryNarration:
        'With the raider chief and the Bonekeep scavenger warband broken and routed, you recover their strongbox, fresh alchemical munitions, and a pair of intact Healer’s Gloves looted from a Pathfinder field medic—along with chalk trail-marks showing where the iron hounds den.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s4-cairn-hub',
    },

    'node-s4-caravan-influence': {
      id: 'node-s4-caravan-influence',
      type: 'influence',
      title: 'Milepost Six: Caravan Survivors’ Council',
      location: 'Northern Cairnlands · Barricaded Wagon Circle',
      backdropUrl: cairnlandsWagonCampMap,
      narration:
        'Half a dozen pilgrim wagons form a tight wooden ring around a smoking brazier. Caravan Master Halrik clutches a loaded crossbow while Cairnlands Tracker Ysra watches the ridge. Earn their trust across 3 rounds to pinpoint the hounds’ ambush timing and hidden watch-fort breach!',
      totalRounds: 3,
      npcs: [
        {
          id: 'inf-s4-halrik',
          name: 'Caravan Master Halrik',
          role: 'Pilgrim Supply Factor',
          appearance:
            'Broad-shouldered Taldan teamster with soot-streaked wool, bandaged knuckles, and eyes darting toward every shadow.',
          portraitUrl: NPC_GENERATED_PORTRAITS.caravanHalrik,
          perceptionDC: 19,
          willDC: 19,
          discoverySkills: [
            {
              skill: 'medicine',
              dc: 18,
              reveals: 'Halrik cares far more about his wounded drivers down the road than his lost cargo—appeal to his duty.',
            },
            {
              skill: 'society',
              dc: 19,
              reveals: 'He trades regularly with Absalom’s Grand Lodge and respects formal Pathfinder writs.',
            },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 19, note: 'Promise direct armed escort down the Bonekeep Watch-Road.' },
            { skill: 'medicine', dc: 18, note: 'Tend his drivers’ jagged hound-bites on the spot.' },
            { skill: 'intimidation', dc: 21, note: 'Show cold tactical readiness to hunt the wolves down.' },
          ],
          biases: ['Respects steady protectors who put lives ahead of coin.'],
          weaknesses: ['Guilt-ridden over leaving two grain wagons behind on the Watch-Road.'],
          resistances: ['Dismisses boasts from city-soft mercenaries who have never walked the Cairnlands.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Watch-Road Ambush Window',
              rewardDescription:
                'Halrik reveals the exact hour the next pilgrim grain-wagon enters the Bonekeep defile—granting +2 Initiative in the Caravan Ambush!',
              setsFlag: 's4_ambush_timing_known',
            },
            {
              points: 4,
              rewardTitle: 'Kortos Caravan Guild Backing',
              rewardDescription:
                'Halrik hands over his heavy signal-lantern and vows to vouch for your squad with every merchant guild on the Isle of Kortos.',
              setsFlag: 's4_caravan_guild_ally',
            },
          ],
        },
        {
          id: 'inf-s4-ysra',
          name: 'Tracker Ysra of the Cairns',
          role: 'Independent Cairnlands Guide',
          appearance:
            'Lean half-elf ranger draped in shale-gray oilskin with a notched longbow and chalk-stained leather cuffs.',
          portraitUrl: NPC_GENERATED_PORTRAITS.trackerYsra,
          perceptionDC: 20,
          willDC: 19,
          discoverySkills: [
            {
              skill: 'nature',
              dc: 19,
              reveals: 'Ysra tracks pack movements by wind-shift and despises unnatural brass beasts fouling the hills.',
            },
            {
              skill: 'stealth',
              dc: 18,
              reveals: 'She already scouted the Watch-Fort bastion unseen from a high ridge.',
            },
          ],
          influenceSkills: [
            { skill: 'survival', dc: 19, note: 'Compare trail-marks and flank approaches across the Watch-Fort.' },
            { skill: 'stealth', dc: 20, note: 'Demonstrate quiet ridge-craft worthy of a veteran scout.' },
            { skill: 'nature', dc: 19, note: 'Speak to restoring the northern hills from Aspis pollution.' },
          ],
          biases: ['Trusts field-tested scouts who read the land without lecturing.'],
          weaknesses: ['Determined to stop the clockwork hounds before they drive wild herds off the plateau.'],
          resistances: ['Dislikes loud, clumsy bluster or talk of auctioning relics.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Mapped Watch-Fort Breach',
              rewardDescription:
                'Ysra marks the crumbled northern breach in the Watch-Fort bastion wall—catching the demolitionist line Off-Guard on Round 1!',
              setsFlag: 's4_bastion_breach_mapped',
            },
            {
              points: 4,
              rewardTitle: 'Diobel Prism Courier Trail',
              rewardDescription:
                'Ysra confirms the Split-Astrolabe surveyor’s field courier headed west toward Diobel’s harbor with a tuning prism crate.',
              setsFlag: 's4_diobel_manifest_confirmed',
              noticesSeedId: 'seed-s4-diobel-prism',
            },
          ],
        },
      ],
      nextNodeId: 'node-s4-cairn-hub',
    },

    'node-s4-hound-chase': {
      id: 'node-s4-hound-chase',
      type: 'chase',
      title: 'Bonekeep Ridge: Pursuing the Brass Pack-Runner',
      location: 'Northern Cairnlands · Crumbled Siege Aqueducts',
      backdropUrl: chaseAlleyArt,
      narration:
        'A sleek brass relay-hound bolts from a ruined culvert with a glowing calibration cylinder clamped in its steel jaws! Run it down across four treacherous Cairnlands obstacles before it warns the Watch-Fort!',
      quarryName: 'Clockwork Relay-Hound',
      maxRounds: 4,
      quarryLeadStart: 1,
      obstacles: [
        {
          id: 'obs-s4-scree',
          stageNumber: 1,
          title: 'Loose Shale Ravine',
          description:
            'The relay-hound leaps across a sliding slope of red Cairnlands scree that threatens to dump pursuers into a bramble gulch.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-1a',
              label: 'Power-bound across the sliding shale boulders (Athletics DC 19)',
              skill: 'athletics',
              dc: 19,
              flavor: 'Drive your boots into heavy capstones and vault cleanly across the slide.',
            },
            {
              id: 'app-s4-1b',
              label: 'Surf the scree slope with balanced footwork (Acrobatics DC 19)',
              skill: 'acrobatics',
              dc: 19,
              flavor: 'Ride the cascading gravel downhill at full sprint without losing stride.',
            },
            {
              id: 'app-s4-1c',
              label: 'Read the ancient stone drainage ribs cutting through the slide (Crafting DC 18)',
              skill: 'crafting',
              dc: 18,
              flavor: 'Lead the squad along an exposed granite rib above the loose rubble.',
            },
          ],
        },
        {
          id: 'obs-s4-aqueduct',
          stageNumber: 2,
          title: 'Shattered First Age Aqueduct',
          description:
            'A broken masonry water-arch spans a 25-foot gorge where old bronze siphon-pipes groan in the wind.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-2a',
              label: 'Sprint across the narrow mossy capstone ledge (Acrobatics DC 20)',
              skill: 'acrobatics',
              dc: 20,
              flavor: 'Race along the weathered stone lip twenty feet above the ravine.',
            },
            {
              id: 'app-s4-2b',
              label: 'Vault the 12-foot gap using a dangling iron chain (Athletics DC 20)',
              skill: 'athletics',
              dc: 20,
              flavor: 'Swing across the broken span and hit the far arch running.',
            },
            {
              id: 'app-s4-2c',
              label: 'Read the sound load-bearing ribs before crossing (Crafting DC 19)',
              skill: 'crafting',
              dc: 19,
              flavor: 'Pick the reinforced Azlanti keystones that will not crumble underfoot.',
            },
          ],
        },
        {
          id: 'obs-s4-snare',
          stageNumber: 3,
          title: 'Raider Tripwire & Dust-Bomb Net',
          description:
            'Cairnlands scavengers strung brass bell-wires and pyrite smoke-pots across the narrow stone pass.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-3a',
              label: 'Snip the taut copper trigger-wire mid-stride (Thievery DC 20)',
              skill: 'thievery',
              dc: 20,
              flavor: 'Slice the primer cord cleanly before the pyrite pots ignite.',
            },
            {
              id: 'app-s4-3b',
              label: 'Vault cleanly over the buried dust-canisters (Acrobatics DC 19)',
              skill: 'acrobatics',
              dc: 19,
              flavor: 'Read the disturbed dust mounds and guide the squad safely over the wires.',
            },
            {
              id: 'app-s4-3c',
              label: 'Slip underneath the high bell-lines without ringing a chime (Stealth DC 19)',
              skill: 'stealth',
              dc: 19,
              flavor: 'Duck smoothly under the brass snare net without breaking momentum.',
            },
          ],
        },
        {
          id: 'obs-s4-pin',
          stageNumber: 4,
          title: 'Dead-End Watch-Cairn Corner',
          description:
            'The relay-hound skids onto a mossy siege plinth, coiling its bronze springs to leap the perimeter wall!',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-4a',
              label: 'Tackle the brass hound before its springs compress (Athletics DC 20)',
              skill: 'athletics',
              dc: 20,
              flavor: 'Pin the mechanical runner flat against the flagstones.',
            },
            {
              id: 'app-s4-4b',
              label: 'Disrupt its harmonic relay coil with a counter-pulse (Arcana DC 20)',
              skill: 'arcana',
              dc: 20,
              flavor: 'Short out its brass winding core with a sharp arcane discharge.',
            },
            {
              id: 'app-s4-4c',
              label: 'Jam a piton straight into its rear wind-up gear (Crafting DC 19)',
              skill: 'crafting',
              dc: 19,
              flavor: 'Lock its escapement wheel dead with a perfectly placed iron wedge.',
            },
          ],
        },
      ],
      winFlag: 's4_relay_hound_caught',
      loseFlag: 's4_relay_hound_escaped',
      winSummary:
        'You wrench the glowing calibration cylinder free from the jammed relay-hound! Its etched azimuth chart maps the outer Cairnlands survey ring and prevents the Cairnlands Spotter from reinforcing the Watch-Fort bastion.',
      loseSummary:
        'The swift construct vaults the ruined cairn wall and vanishes toward the Watch-Fort, though its scattered sparks reveal the direct trail to its masters.',
      nextNodeId: 'node-s4-cairn-hub',
    },

    'node-s4-stake-study': {
      id: 'node-s4-stake-study',
      type: 'exploration',
      title: 'Sunken Milestone Hollow: First Age Survey Shard',
      location: 'Northern Cairnlands · Eroded Azlanti Marker',
      backdropUrl: mapCairnlandsTowerSeven,
      narration:
        'Half-buried in rain-washed clay beside a moss-grown milestone juts the sheared upper half of an ancient brass survey stake, its geometric runes still faintly humming. When your Wayfinder draws within five feet, its compass needle spins violently and locks due south—straight toward Absalom’s Starstone Cathedral.',
      allowExplorationActivityPick: false,
      hotspots: [
        {
          id: 'hs-s4-azimuth-grid',
          alternateLore: { names: ["Azlanti","Engineering"], dc: 17 },
          label: 'Triangulate the Azlanti Azimuth Rings',
          description:
            'Seven hairline notches circle the brass cap, each etched with a distinct First Age constellation glyph.',
          skill: 'arcana',
          dc: 20,
          setFlagOnSuccess: 's4_ring_mapped',
          noticesSeedId: 'seed-s4-outer-ring',
          outcomes: {
            criticalSuccess:
              'Brilliant deduction! The notches mark a heptagonal resonance ring surrounding Absalom—with the Watch-Fort as the northern apex and a matching calibration node out west near Diobel!',
            success:
              'The notches map a seven-point First Age resonance ring circling Absalom, linking the northern Cairnlands directly to coastal coordinates near Diobel!',
            failure:
              'The runes clearly link Absalom to coastal bearings to the west, though the full geometric ratio eludes you.',
          },
        },
        {
          id: 'hs-s4-occult-hum',
          label: 'Attune to the Harmonic Overtones',
          description:
            'A low crystalline vibration rattles loose pebbles around the stake’s buried footing.',
          skill: 'occultism',
          dc: 19,
          setFlagOnSuccess: 's4_counter_pitch_known',
          outcomes: {
            success:
              'You catch the exact counter-pitch that dampens the stake’s sonic pulse—giving your squad Blessed (+1 to attacks) when confronting the Alpha Siege-Hound!',
            failure:
              'The harmonic pitch sets your teeth on edge, confirming it carries lethal sonic energy.',
          },
        },
        {
          id: 'hs-s4-cache-hollow',
          label: 'Search the Weathered Survey Tube',
          description:
            'A waxed brass dispatch tube lies wedged under the fallen milestone.',
          skill: 'thievery',
          dc: 18,
          lootFound: {
            name: 'Scroll of 2nd-Rank Resist Energy',
            gpValue: 12,
            description:
              'Level 3 Arcane/Divine/Occult/Primal Scroll: grants Resistance 5 to sonic, fire, electricity, acid, or cold for 10 minutes.',
          },
          outcomes: {
            success:
              'Inside the waterproof tube you discover a pristine Scroll of 2nd-Rank Resist Energy left by an Aspis surveyor worried about sonic backlash.',
            failure:
              'After prying loose the rusted cap, you still recover an intact Scroll of 2nd-Rank Resist Energy inside.',
          },
        },
      ],
      nextNodeId: 'node-s4-cairn-hub',
      nextLabel: 'Return to Watch-Road Sweep',
    },

    'node-s4-caravan-rescue': {
      id: 'node-s4-caravan-rescue',
      type: 'exploration',
      title: 'Pilgrims in Peril',
      location: 'Northern Cairnlands · Bonekeep Defile',
      narration: 'The overturned wagon has trapped pilgrims on the far side of the road. The clockwork hound patrol is closing. Choose one rescue approach, or confront the patrol directly. An unsuccessful rescue attempt leaves combat as the fallback.',
      allowExplorationActivityPick: true,
      hotspots: [
        { id: 'hs-s4-rescue-track', label: 'Guide pilgrims down the screened gully', description: 'Find safe footing and a route the hound patrol cannot see.', skill: 'survival', dc: 19, setFlagOnSuccess: 's4_caravan_evacuated', exclusiveGroup: 's4-rescue', outcomes: { success: 'The pilgrims reach Dalen’s scouts without crossing the hound’s path. The patrol remains behind.', failure: 'The patrol blocks the gully; the squad must intervene.' } },
        { id: 'hs-s4-rescue-lift', label: 'Free the trapped pilgrims before the patrol arrives', description: 'Brace the overturned wagon and move the wounded to cover.', skill: 'athletics', dc: 20, setFlagOnSuccess: 's4_caravan_evacuated', exclusiveGroup: 's4-rescue', outcomes: { success: 'The wagon shifts and the pilgrims withdraw to the scouts. You leave the patrol behind.', failure: 'The wagon shifts too slowly. The hound patrol reaches the road.' } },
        { id: 'hs-s4-rescue-feint', label: 'Draw the raider away with a false signal', description: 'Mimic the patrol’s brass whistle calls and direct it away.', skill: 'deception', dc: 20, setFlagOnSuccess: 's4_caravan_evacuated', exclusiveGroup: 's4-rescue', outcomes: { success: 'The outrider follows the false signal while the pilgrims escape.', failure: 'The outrider recognizes the false signal and calls for the hound.' } },
      ],
      nextNodeId: 'node-s4-caravan-ambush',
      nextLabel: 'Confront the patrol',
    },
    'node-s4-caravan-ambush': {
      id: 'node-s4-caravan-ambush',
      type: 'combat',
      title: 'Watch-Road Ambush: Overturned Pilgrim Caravan',
      location: 'Northern Cairnlands · Bonekeep Cobblestone Watch-Road',
      encounter: CARAVAN_AMBUSH_ENCOUNTER,
      victoryFlag: 's4_caravan_ambush_cleared',
      victoryNarration:
        'The towering Overclocked Siege-Juggernaut crashes onto the flagstones in a shower of brass springs and dying blue sparks! The grateful pilgrims press a coin purse and a wrapped Striking runestone salvaged from a fallen caravan guard into your hands.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s4-watchfort-approach',
    },

    'node-s4-watchfort-approach': {
      id: 'node-s4-watchfort-approach',
      type: 'exploration',
      title: 'Approach to the Bonekeep Watch-Fort',
      location: 'Northern Cairnlands · Ridge Overlooking the Survey Pedestal',
      backdropUrl: cairnlandsWatchroadMap,
      narration:
        'From a jagged granite crest overlooking the Watch-Road, you peer down into the roofless Watch-Fort. A deep bronze thrum rolls up the hillside, vibrating right through the soles of your boots. Below, an Aspis demolitionist rigs charges along the southern bastion while a Split-Astrolabe surveyor tunes the glowing brass stake guarded by a massive Alpha Siege-Hound.',
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Demolitionists are rigging the south bastion right below the ridge — at most 20 minutes (2 short rests) before breaching or bypassing.',
      hotspots: [
        {"id":"hs-s4-pilgrims","label":"Triage pilgrims sheltering in the gully","description":"Triage pilgrims sheltering in the gully","skill":"medicine","dc":19,"setFlagOnSuccess":"s4_pilgrims_triaged","outcomes":{"success":"You treat the wounded and mark an evacuation path for Dalen.","failure":"The pilgrims need more supplies."}},
        {"id":"hs-s4-ravine-guide","exclusiveGroup":"s4-entry","label":"Guide the squad along a hidden ravine","description":"Guide the squad along a hidden ravine","skill":"survival","dc":20,"setFlagOnSuccess":"s4_bastion_bypassed","outcomes":{"success":"A screened gully leads the party to the inner survey plaza.","failure":"The ravine dead-ends."}},
        {"id":"hs-s4-relay-sabotage","exclusiveGroup":"s4-entry","label":"Cut the bastion’s relay without detonating it","description":"Cut the bastion’s relay without detonating it","skill":"crafting","dc":20,"setFlagOnSuccess":"s4_bastion_bypassed","outcomes":{"success":"You isolate the relay and open a maintenance gate beyond the demolitionist.","failure":"A failsafe shuts the gate."}},
        {
          id: 'hs-s4-demolition-wires',
          label: 'Spot the Bastion Blast-Wires',
          description:
            'Thin copper ignition wires glint along the crumbled stones of the southern Watch-Fort bastion.',
          skill: 'thievery',
          dc: 20,
          setFlagOnSuccess: 's4_traps_bypassed',
          outcomes: {
            success:
              'You trace the demolitionist’s deadfall triggers cleanly—marking the safe northern breach so your party avoids the buried pyrite traps!',
            failure:
              'You spot smoke canisters stacked behind the bastion wall, warning you to keep spread out against alchemical blasts.',
          },
        },
        {
          id: 'hs-s4-stake-shard',
          label: 'Recover Dropped Calibration Shard',
          description:
            'A gleaming crystal-cored brass tuning shard tumbled into a gully beneath the fort’s outer wall.',
          skill: 'crafting',
          dc: 19,
          setFlagOnSuccess: 's4_diobel_manifest_confirmed',
          noticesSeedId: 'seed-s4-diobel-prism',
          lootFound: {
            name: 'Calibrated Harmonic Survey Stake Shard',
            gpValue: 30,
            description:
              'Rare First Age brass-and-crystal calibration prism tuned to the Cairnlands harmonic ring.',
          },
          outcomes: {
            success:
              'It’s a Calibrated Harmonic Survey Stake Shard—worth 30 gp to the Grand Archive and proof positive that the Split-Astrolabe cabal is retuning First Age beacons around Absalom.',
            failure:
              'Even without deciphering every facet, you pocket the valuable Calibrated Harmonic Survey Stake Shard for Archivist Tessa Vane.',
          },
        },
        {
          id: 'hs-s4-flank-route',
          label: 'Chart the Low Parapet Approach',
          description:
            'A sunken rainwater ditch skirts the south bastion wall toward the ruined courtyard.',
          skill: 'stealth',
          dc: 19,
          setFlagOnSuccess: 's4_quiet_staging',
          outcomes: {
            success:
              'Your squad slips quietly down into staging position west of the bastion—granting +2 Initiative when you storm the demolitionist line!',
            failure:
              'Loose gravel clatters underfoot, putting the bastion defenders on alert—time to strike hard and fast!',
          },
        },
      ],
      optionalPuzzle: {
        id: 'puz-s4-triangulation-cairn',
        title: "The Forgotten Surveyor: Bonekeep Bearings",
        subtitle: 'Optional Non-Blocking Secret · Bonekeep Ridge Mile-Marker',
        prompt: "A brass survey plate beside the cairn depicts a five-by-five local grid. The dead-drop lies where three forward sight-lines intersect. Select a square, then test the location. North is toward the top; diagonals advance one square on each axis. A character versed in historic surveying conventions may reconstruct the surveyor’s bearings from the plate.",
        clueFlags: [
          { flag: 's4_ring_mapped', hint: "The ring survey notes add a local bearing: from the ruined tower, sight due east." },
          { flag: 's4_diobel_manifest_confirmed', hint: "The westbound courier’s margin note identifies the milestone sight-line: due north." },
          { flag: 's4_traps_bypassed', hint: "The bastion survey mark records the ridge cairn’s sight-line: northeast." },
        ],
        dials: [], // Legacy field retained for save/import compatibility.
        mechanic: {"kind":"triangulation","size":5,"bearings":[{"name":"Ruined tower","x":0,"y":1,"dx":1,"dy":0,"flag":"s4_ring_mapped","direction":"E"},{"name":"Milestone","x":3,"y":4,"dx":0,"dy":-1,"flag":"s4_diobel_manifest_confirmed","direction":"N"},{"name":"Ridge cairn","x":0,"y":4,"dx":1,"dy":-1,"flag":"s4_traps_bypassed","direction":"NE"}]},
        bypassSkill: 'society',
        bypassDc: 24,
        failureHint: "The ruined tower’s sight-line runs due east.",
        setsFlagOnSolve: 's4_triangulation_cache_opened',
        noticesSeedId: 'seed-s4-diobel-prism',
        solveNarration: "At the intersection, the survey plate releases the cairn cap, revealing the Horizon Hunters emergency satchel and etched Diobel bearing.",
        lootReward: {
          name: 'Horizon Hunters Trail-Stow & Moderate Healing Potion',
          gpValue: 24,
          description: 'Optional secret dead-drop cache from the Bonekeep ridge.',
        },
      },
      nextNodeId: 'node-s4-watchfort-breach',
      nextLabel: 'Storm the Watch-Fort Bastion',
    },

    'node-s4-watchfort-breach': {
      id: 'node-s4-watchfort-breach',
      type: 'combat',
      title: 'Watch-Fort Bastion: Demolitionist Line',
      location: 'Northern Cairnlands · Ruined Watch-Fort South Bastion',
      encounter: WATCHFORT_BREACH_ENCOUNTER,
      victoryFlag: 's4_watchfort_breach_cleared',
      victoryNarration:
        'You shatter the demolitionist’s perimeter before they can detonate the breach charges! Inside their field pack lie supple Boots of Elvenkind, a Scroll of 3rd-Rank Haste, and a Barkskin Potion—and only the glowing survey pedestal remains ahead.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s4-pre-climax-camp',
    },

    'node-s4-pre-climax-camp': {
      id: 'node-s4-pre-climax-camp',
      type: 'exploration',
      title: 'Sheltered Ridge Bivouac: Eve of the Survey Stake',
      location: 'Northern Cairnlands · Hollowed Siege Cistern',
      backdropUrl: mapCairnlandsTowerSeven,
      narration:
        'Night mist rolls over the Cairnlands ridge as Scout Dalen Korr’s watch-pair secures the stone rim of a sunken First Age cistern. Below in the ruined plaza, the brass survey stake won’t peak its harmonic alignment until first light—giving your squad a genuine overnight bivouac. Take an 8-hour Long Rest (Daily Prep) to restore full HP, spells, daily abilities, and clear Fatigue before assaulting the Extreme Act I Finale at dawn!',
      allowExplorationActivityPick: true,
      travelMinutes: 30,
      restAvailability: 'full',
      recommendLongRest: true,
      restReason: 'Dalen Korr’s scouts hold the ridge until dawn — ideal spot for an 8-hour Long Rest (Daily Preparations) before the Extreme Act I Finale!',
      minHotspotsRequired: 0,
      hotspots: [
        {
          id: 'hs-s4-camp-chimes',
          label: 'Tune Dawn Counter-Harmonic Chimes',
          description:
            'Spend a quiet watch listening to the brass stake’s overnight oscillation and scratching dampening ratios onto your squad’s wayfinders.',
          skill: 'occultism',
          dc: 19,
          alternateLore: { names: ['Azlanti', 'Engineering'], dc: 17 },
          setFlagOnSuccess: 's4_counter_pitch_known',
          outcomes: {
            success:
              'You lock onto the stake’s dawn resonant dip—your squad starts the Extreme Act I Finale Blessed (+1 status bonus to attack rolls)!',
            failure:
              'The pitch shifts unpredictably with the cold mountain air, though you memorize its 20-foot blast radius.',
          },
        },
        {
          id: 'hs-s4-camp-watch',
          label: 'Coordinate Pre-Dawn Sightlines with Dalen’s Scouts',
          description:
            'Map the Chief Surveyor’s pacing loop and the Alpha Siege-Hound’s charging lanes from the ridge before first light.',
          skill: 'survival',
          dc: 19,
          setFlagOnSuccess: 's4_hound_weakness_known',
          outcomes: {
            success:
              'Through spyglasses at gray dawn, you spot the Alpha Siege-Hound’s exposed Alkenstar relay seams—stripping its physical armor resistance in the climax!',
            failure:
              'Ground fog obscures the pedestal’s lower collar, though Dalen confirms no extra reinforcements arrived overnight.',
          },
        },
      ],
      nextNodeId: 'node-s4-stake-climax',
      nextLabel: 'Assault the Brass Survey Stake at Dawn (Extreme Act I Finale)',
    },

    'node-s4-stake-climax': {
      id: 'node-s4-stake-climax',
      type: 'combat',
      title: 'The Brass Survey Stake: Alpha Siege-Hound',
      location: 'Northern Cairnlands · First Age Watch-Fort Survey Pedestal',
      encounter: STAKE_CLIMAX_ENCOUNTER,
      victoryFlag: 's4_stake_climax_won',
      victoryNarration:
        'The Alpha Siege-Hound’s mainspring snaps with a thunderous chime and the Split-Astrolabe surveyor drops their brass prism in surrender! From the survey coffer you recover a transferable +1 Armor Potency Rune, a Lesser Elixir of Life, and 48 gp in cabal stipends—leaving the glowing survey stake yours to inspect and disarm.',
      noticesSeedOnVictoryId: 'seed-s4-outer-ring',
      allowPostCombatRecovery: false,
      nextNodeId: 'node-s4-stake-resolution',
    },

    'node-s4-stake-resolution': {
      id: 'node-s4-stake-resolution',
      type: 'conversation',
      title: 'The Humming Pedestal & Cabal Reckoning',
      location: 'Northern Cairnlands · Watch-Fort Survey Plaza',
      backdropUrl: cairnlandsWatchroadMap,
      npcId: 'npc-dalen',
      introNarration:
        'Scout Dalen Korr vaults the low parapet as silence settles across the Watch-Fort—save for the steady golden hum of the six-foot First Age brass stake driven into the flagstones. Beside the fallen surveyor’s pack lies a wax-sealed shipping bill addressed to the salvage brig "Gilded Barnacle" docked in Diobel.',
      startTurnId: 'turn-s4-res-open',
      returnNodeId: 'node-s4-field-restoration',
      nextNodeId: 'node-s4-field-restoration',
      turns: {
        'turn-s4-res-open': {
          id: 'turn-s4-res-open',
          speakerName: 'Scout Dalen Korr',
          speakerRole: 'Horizon Hunters Field Commander',
          text:
            '“By Desna’s stars, you brought down the Alpha Hound!” Dalen breathes, lowering his bow. “Now—what do we do with this singing brass monstrosity before another pack picks up its pitch?”',
          options: [
            {
              id: 'opt-s4-extract-stake',
              label: 'Dampen the collar carefully and haul the Brass Survey Stake intact to the Grand Archive.',
              tone: 'Scholarly',
              skill: 'arcana',
              dc: 20,
              setsFlag: 's4_stake_preserved',
              noticesSeedId: 'seed-s4-outer-ring',
              choice: {
                id: 's4_stake_fate',
                value: 'preserved',
                scope: 'party',
                summary: 'Extracted the First Age Brass Survey Stake intact for the Grand Archive.',
                traits: ['scholarly'],
              },
              nextTurnId: 'turn-s4-res-diobel',
              outcomes: {
                success:
                  'Using your harmonic notes, you unwind the First Age locking collar smoothly. The golden hum softens to a quiet chime as the stake slides free intact—giving Tessa Vane and Master Sorrina a priceless key to the entire Absalom ring!',
                failure:
                  'A shower of stinging sparks nips your gloves, yet with Dalen’s pry-bar you wrench the stake loose mostly intact for the Grand Archive.',
              },
            },
            {
              id: 'opt-s4-shatter-stake',
              label: 'Smash the stake’s crystal core right here so the Split-Astrolabe cabal can never retune it.',
              tone: 'Decisive',
              skill: 'athletics',
              dc: 19,
              setsFlag: 's4_stake_shattered',
              noticesSeedId: 'seed-s4-diobel-prism',
              choice: {
                id: 's4_stake_fate',
                value: 'shattered',
                scope: 'party',
                summary: 'Shattered the Watch-Fort Brass Survey Stake to break the cabal’s Cairnlands relay permanently.',
                traits: ['decisive'],
              },
              nextTurnId: 'turn-s4-res-diobel',
              outcomes: {
                success:
                  'With a ringing blow, the golden quartz heart splinters into harmless dust! A sighing shockwave rolls across the hills as the northern relay goes permanently dark—and the Watch-Road is safe for good.',
                failure:
                  'It takes three heavy strikes, yet the brass housing cracks wide open and its humming resonance dies forever.',
              },
            },
            {
              id: 'opt-s4-ward-stake',
              label: 'Bind the stake under Vigilant Seal lead-sheathing and leave Dalen’s scouts to guard the watch-fort.',
              tone: 'Cautious',
              skill: 'occultism',
              dc: 19,
              setsFlag: 's4_stake_sealed',
              noticesSeedId: 'seed-s4-dalen-oath',
              choice: {
                id: 's4_stake_fate',
                value: 'sealed',
                scope: 'party',
                summary: 'Sealed the Brass Survey Stake in place under Vigilant Seal containment and Horizon Hunters guard.',
                traits: ['cautious'],
              },
              nextTurnId: 'turn-s4-res-diobel',
              outcomes: {
                success:
                  'You wrap the survey stake in counter-resonant iron chains and Vigilant Seal chalk wards. Its beacon drops silent without losing its historic azimuth markings.',
                failure:
                  'The lead-sheathing dampens the loudest pulse, keeping the watch-fort quiet under Dalen’s perimeter guard.',
              },
            },
          ],
        },
        'turn-s4-res-diobel': {
          id: 'turn-s4-res-diobel',
          speakerName: 'Scout Dalen Korr',
          speakerRole: 'Horizon Hunters Field Commander',
          text:
            'Dalen holds up the captured Split-Astrolabe dispatch. “Every thread from Siege Tower Seven, House Vaelen, the Puddles, and now the Bonekeep Watch-Road ties to one vessel: the ‘Gilded Barnacle’ in Diobel, hauling an Azlanti tuning prism. Calisro Benarry’s already got a cutter waiting at Absalom’s West Gate—ride back to the Lodge, forge up that new Armor Potency rune, and take the fight beyond Absalom’s walls!”',
          options: [
            {
              id: 'opt-s4-to-downtime',
              label: 'Escort the rescued pilgrims back to Absalom and report to the Grand Lodge.',
              setsFlag: 's4_act1_complete',
              noticesSeedId: 'seed-s4-dalen-oath',
              concludesConversation: true,
              outcomes: {
                success:
                  '“Act I is yours, Pathfinders. You walked out of Skyreach as green initiates—and you’re riding back as veterans of the Cairnlands!”',
              },
            },
          ],
        },
      },
    },

    'node-s4-field-restoration': {
      id:'node-s4-field-restoration',type:'exploration',title:'Silence Across the Watch-Road',
      location:'Cairnlands · Damaged survey perimeter',backdropUrl:cairnlandsWolfGullyMap,
      narration:'With the alpha defeated and the stake dealt with, displaced wildlife and scattered pilgrims still face the aftermath. Attempt at least two tasks to secure the road and collect independent evidence of the survey network.',
      minHotspotsRequired:2,
      hotspots:[
        {id:'hs-s4-restoration-trail',label:'Mark safe routes around abandoned devices',description:'Identify unstable terrain and mark a passage for wagons.',skill:'survival',dc:19,setFlagOnSuccess:'s4_safe_road_marked',outcomes:{success:'The guide’s markers keep future caravans clear of the damaged perimeter.',failure:'Dalen sends a second survey party to finish the markings.'}},
        {id:'hs-s4-restoration-animals',label:'Find a route back to the animals’ grazing territory',description:'Track displaced wildlife away from the harmonic residue.',skill:'nature',dc:19,setFlagOnSuccess:'s4_wildlife_corridor',outcomes:{success:'The guides can reopen a safe wildlife corridor.',failure:'The remaining animals are too scattered to track.'}},
        {id:'hs-s4-restoration-ward',label:'Survey the inert relay housings',description:'Record the pattern of surviving First Age housings without restarting them.',skill:'religion',dc:20,alternateLore:{names:['Azlanti','Engineering'],dc:18},setFlagOnSuccess:'s4_diobel_manifest_confirmed',outcomes:{success:'The devices carry the same survey coordinates as the Diobel shipping bill.',failure:'The markings are too weathered for certainty.'}},
        {id:'hs-s4-restoration-aid',label:'Assess the wounded travelers',description:'Prepare a record of injuries and the supplies each wagon needs.',skill:'medicine',dc:18,setFlagOnSuccess:'s4_pilgrims_triaged',outcomes:{success:'The wounded receive priority transport and the guides have an accurate supply list.',failure:'The Lodge medics must complete the assessment.'}},
      ],
      nextNodeId:'node-s4-relief-council',nextLabel:'Meet the road relief council',
    },
    'node-s4-relief-council': {
      id:'node-s4-relief-council',type:'influence',title:'Reopening the Bonekeep Road',
      location:'Cairnlands · Relief camp',backdropUrl:cairnlandsWolfGullyMap,
      narration:'Dalen’s scouts and a relief coordinator must decide when to reopen the road. Across three rounds, earn support for an evacuation plan and long-term protection of the damaged Cairnlands. Failure leaves the road closed longer, but the captured survey evidence still returns to the Lodge.',
      totalRounds:3,
      npcs:[
        {id:'inf-s4-relief-coordinator',name:'Relief Coordinator Nera Voss',role:'Pilgrim supply organizer',appearance:'A sunburned organizer with a battered medical case and wagon inventory.',portraitUrl:NPC_GENERATED_PORTRAITS.reliefNera,perceptionDC:19,willDC:19,
          discoverySkills:[{skill:'medicine',dc:18,reveals:'Nera needs a medically safe evacuation schedule.'},{skill:'society',dc:19,reveals:'Her supply agreement depends on caravan guild approval.'}],
          influenceSkills:[{skill:'medicine',dc:18,note:'Prioritize the wounded.'},{skill:'society',dc:19,note:'Work out a fair supply agreement.'},{skill:'performance',dc:19,note:'Communicate the evacuation plan clearly to frightened families.'}],
          biases:['Values practical help over speeches.'],weaknesses:['Cannot afford another lost wagon.'],resistances:['Rejects coercion of the wounded.'],
          thresholds:[{points:2,rewardTitle:'Relief schedule',rewardDescription:'The relief team adopts your evacuation schedule.',setsFlag:'s4_relief_plan'},{points:4,rewardTitle:'Caravan guild backing',rewardDescription:'The organizers vouch for the Society with the caravan guild.',setsFlag:'s4_caravan_guild_ally'}]},
        {id:'inf-s4-road-warden',name:'Road Warden Torren',role:'Cairnlands trail keeper',appearance:'A weathered warden with a rolled route map and a collection of stone markers.',portraitUrl:NPC_GENERATED_PORTRAITS.wardenTorren,perceptionDC:19,willDC:19,
          discoverySkills:[{skill:'nature',dc:19,reveals:'Torren wants the wildlife routes restored.'},{skill:'diplomacy',dc:18,reveals:'The main road is unstable even without the raiders.'}],
          influenceSkills:[{skill:'nature',dc:19,note:'Plan an undisturbed wildlife corridor.'},{skill:'survival',dc:19,note:'Demonstrate a safe wagon route.'},{skill:'crafting',dc:20,note:'Assess which damaged structures can be safely repaired.'}],
          biases:['Respects people who know the terrain.'],weaknesses:['Wants a lasting fix rather than one cleared patrol.'],resistances:['Distrusts quick commercial reopening.'],
          thresholds:[{points:2,rewardTitle:'Safe road markers',rewardDescription:'The warden adopts the marked safe route.',setsFlag:'s4_safe_road_marked'},{points:4,rewardTitle:'Wildlife corridor',rewardDescription:'The warden sets aside a protected route for displaced animals.',setsFlag:'s4_wildlife_corridor'}]},
      ],
      nextNodeId:'node-s4-downtime',
    },
    'node-s4-downtime': {
      id: 'node-s4-downtime',
      type: 'downtime',
      title: 'Act I Closing Evening: Lodge Fires & Westward Sails',
      location: 'Grand Lodge of Absalom · Courtyard & Harbor Gate',
      backdropUrl: grandLodgeHero,
      narration:
        'Lanterns glow across the Grand Lodge courtyard as your squad closes out Act I of Chronicles of the Starstone Echoes. Share a closing word with the allies who stood beside you in Absalom before setting sail for Act II: Shadows Over Diobel.',
      nextNodeId: 'node-s4-debrief',
      nextLabel: 'Conclude Act I & Claim Level 5 Milestone',
      vignettes: [
        {
          id: 'vig-s4-dalen',
          title: 'A Toast to the Watch-Road',
          npcId: 'npc-dalen',
          npcName: 'Scout Dalen Korr',
          npcRole: 'Horizon Hunters Field Commander',
          location: 'Grand Lodge North Gate Tavern',
          setup:
            'Dalen Korr slides four battered tin mugs of spiced cider across a scarred oak table, a fresh bronze wolf-tooth clasp pinned to his cloak.',
          prompt:
            '“Caravans rolled clear past Bonekeep at noon without a single howl on the ridge. My scouts will hold the Cairnlands while you chase that tuning prism to Diobel—just promise me you’ll keep watching each other’s flanks out on the coast.”',
          responses: [
            {
              id: 'dt-s4-dalen-oath',
              label: '“You hold the road, Dalen—we’ll bring the Gilded Barnacle’s captain back in irons.”',
              tone: 'Resolute',
              reply:
                'Dalen raises his mug with a fierce grin. “Now that’s a Horizon Hunters oath! Safe trails, friends.”',
              setsFlag: 's4_dalen_loyal',
              choice: {
                id: 's4_dt_dalen',
                value: 'horizon_oath',
                scope: 'character',
                summary: '{pc} swore a Horizon Hunters trail-oath with Scout Dalen Korr before departing for Diobel.',
                traits: ['loyal'],
              },
            },
            {
              id: 'dt-s4-dalen-caution',
              label: '“Watch for more brass stakes along the eastern ruins—the ring had seven notches.”',
              tone: 'Vigilant',
              reply:
                'Dalen taps his map-case. “Already have three riding pairs sweeping the south ridges. Nothing slips past us twice.”',
              setsFlag: 's4_dalen_loyal',
              choice: {
                id: 's4_dt_dalen',
                value: 'warned_seven_stakes',
                scope: 'character',
                summary: '{pc} warned Dalen Korr to sweep the remaining Cairnlands ridges for the other five survey stakes.',
                traits: ['vigilant'],
              },
            },
          ],
        },
        {
          id: 'vig-s4-valsin',
          title: 'Seal of Seasoned Field Agents',
          npcId: 'npc-ambrus-valsin',
          npcName: 'Venture-Captain Ambrus Valsin',
          npcRole: 'Chamberlain of the Grand Lodge',
          location: 'Skyreach Steps',
          setup:
            'Venture-Captain Ambrus Valsin stands beneath the dusk banners of Skyreach, signing four waxed travel writs bearing the Open Road seal.',
          prompt:
            '“Four assignments in Absalom and the Cairnlands—four decisive victories. You are no longer newly confirmed initiates; the Decemvirate has approved your transfer to coastal operations under Venture-Captain Calisro Benarry.”',
          responses: [
            {
              id: 'dt-s4-valsin-honor',
              label: '“We won’t let the Society down, Venture-Captain. Diobel is next.”',
              tone: 'Dedicated',
              reply:
                'Valsin offers a crisp salute. “Explore, report, cooperate—and watch the oyster-barons’ knives in Diobel.”',
              choice: {
                id: 's4_dt_valsin',
                value: 'accepted_coastal_writ',
                scope: 'character',
                summary: '{pc} accepted Venture-Captain Valsin’s coastal travel writ for Act II in Diobel.',
                traits: ['disciplined'],
              },
            },
            {
              id: 'dt-s4-valsin-cabal',
              label: '“Keep Skyreach’s wards tight while we’re gone—the Split-Astrolabe cabal is aiming straight at the Starstone.”',
              tone: 'Urgent',
              reply:
                'Valsin’s jaw sets hard. “Master Sorrina and I are already doubling the vault watches. Bring us that tuning prism before they finish the circuit.”',
              choice: {
                id: 's4_dt_valsin',
                value: 'warned_starstone_plot',
                scope: 'character',
                summary: '{pc} urged Ambrus Valsin to reinforce Skyreach’s Starstone wards while the squad sails west.',
                traits: ['perceptive'],
              },
            },
          ],
        },
        {
          id: 'vig-s4-calisro',
          title: 'Berths Aboard the Wave-Chaser',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Absalom Harbor Pier Three',
          setup:
            'Salt spray mists over Calisro Benarry’s broad shoulders as she gestures toward a trim two-masted Pathfinder cutter bobbing on the ebb tide.',
          prompt:
            '“Our next sailing for Diobel is in twelve days! Hit the Rune Forge during leave if you’ve got a +1 Armor Potency or Striking rune to etch, then toss your sea-bags aboard—we’ve got an Aspis salvage brig to board!”',
          responses: [
            {
              id: 'dt-s4-calisro-sail',
              label: '“We’ll be on deck when leave ends, Captain—let’s take Act II to the sea!”',
              tone: 'Bold',
              reply:
                'Calisro laughs loud enough to startle the gulls. “That’s the spirit! Diobel won’t know what hit it!”',
              choice: {
                id: 's4_dt_calisro',
                value: 'ready_for_act2',
                scope: 'character',
                summary: '{pc} signed onto Calisro Benarry’s cutter bound for Diobel to launch Act II.',
                traits: ['bold'],
              },
            },
          ],
        },
      ],
    },

    'node-s4-debrief': {
      id: 'node-s4-debrief',
      type: 'debrief',
      title: 'Act I Complete: Wolves of the Cairnlands',
      location: 'Grand Lodge of Absalom · Horizon Hunters Hall',
      baseSummary:
        'The Bonekeep Watch-Road stands open once more, the corrupted Alpha Siege-Hound lies shattered, and the Split-Astrolabe cabal’s Cairnlands survey stake has been neutralized. With the captured Diobel shipping manifest confirming that the salvage brig "Gilded Barnacle" carries a stolen Azlanti tuning prism, Act I of Chronicles of the Starstone Echoes concludes in triumph.',
      xpAward: 1000,
      goldAwardPerPc: 24,
      reputationAward: 4,
      factionAffected: 'Horizon Hunters',
      nextArcTeaser:
        'With 1,000 XP earned, advance your squad to Level 5 and etch your new +1 Armor Potency & Striking runes at the Grand Lodge Rune Forge—then set sail with Venture-Captain Calisro Benarry into Act II, Session 5: Shadows Over Diobel!',
    },
  },
};
