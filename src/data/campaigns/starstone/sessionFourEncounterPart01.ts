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
import { instantiateCreature } from '../../../lib/bestiary';

export const cairnlandsWatchroadMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWatchroadMap;
export const cairnlandsWolfGullyMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWolfGullyMap;
export const bonekeepRaiderCampMap = FUTURE_SESSION_BATTLEMAPS.bonekeepRaiderCampMap;
export const cairnlandsWatchfortBreachMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWatchfortBreachMap;
const cairnlandsWagonCampMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWagonCampMap;

function buildBonekeepRaiderCampFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };
  // Ruined Bonekeep perimeter curtain walls (gate opening x=10..14, y=19..20)
  for (let x = 5; x <= 19; x++) {
    add({ x, y: 5, terrain: 'wall', blocksLight: true, label: 'Ruined Curtain Wall' });
    add({ x, y: 6, terrain: 'wall', blocksLight: true, label: 'Ruined Curtain Wall' });
  }
  for (let y = 7; y <= 18; y++) {
    add({ x: 2, y, terrain: 'wall', blocksLight: true, label: 'Ruined Curtain Wall' });
    add({ x: 3, y, terrain: 'wall', blocksLight: true, label: 'Ruined Curtain Wall' });
    add({ x: 20, y, terrain: 'wall', blocksLight: true, label: 'Ruined Curtain Wall' });
    add({ x: 21, y, terrain: 'wall', blocksLight: true, label: 'Ruined Curtain Wall' });
  }
  for (const sx of [4, 5, 6, 7, 8, 9, 15, 16, 17, 18, 19]) {
    add({ x: sx, y: 19, terrain: 'wall', blocksLight: true, label: 'Broken Gatehouse Wall' });
    add({ x: sx, y: 20, terrain: 'wall', blocksLight: true, label: 'Broken Gatehouse Wall' });
  }
  // Central Campfire Pit
  add({
    x: 12,
    y: 12,
    terrain: 'hazard',
    hazardDC: 17,
    hazardDamage: '1d6 fire',
    label: 'Raider Campfire Pit',
  });
  // Wooden Barricades, Crates & Patchwork Tents (Low Cover +2 AC)
  for (const [cx, cy, label] of [
    [8, 13, 'Wooden Barricade & Crates'], [9, 13, 'Wooden Barricade & Crates'],
    [8, 14, 'Wooden Barricade & Crates'], [9, 14, 'Wooden Barricade & Crates'],
    [8, 15, 'Wooden Barricade & Crates'], [9, 15, 'Wooden Barricade & Crates'],
    [15, 13, 'Wooden Barricade & Crates'], [16, 13, 'Wooden Barricade & Crates'],
    [15, 14, 'Wooden Barricade & Crates'], [16, 14, 'Wooden Barricade & Crates'],
    [15, 15, 'Wooden Barricade & Crates'], [16, 15, 'Wooden Barricade & Crates'],
    [5, 9, 'Raider Canvas Tent'], [6, 9, 'Raider Canvas Tent'], [6, 10, 'Raider Canvas Tent'],
    [17, 9, 'Raider Canvas Tent'], [18, 9, 'Raider Canvas Tent'], [17, 10, 'Raider Canvas Tent'],
    [7, 16, 'Raider Canvas Tent'], [8, 17, 'Raider Canvas Tent'],
    [16, 16, 'Raider Canvas Tent'], [17, 17, 'Raider Canvas Tent'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }
  // Southern scree boulders (Difficult Terrain)
  for (const [rx, ry] of [
    [6, 22], [7, 22], [8, 22], [16, 23], [17, 23], [5, 25], [18, 26],
  ] as Array<[number, number]>) {
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Loose Cairnlands Scree' });
  }
  return tiles;
}

/**
 * 24x32 (3:4 portrait) Northern Cairnlands Watch-Road, Overturned Caravan & Brass Survey Watch-Fort Flip-Mat.
 * Aligned to cairnlands_watchroad_battlemap artwork (24 columns x 32 rows).
 */
export function buildCairnlandsWatchroadFlipMatTiles(): GridTile[] {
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
export const RAW_RAIDER_CAMP_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s4-raider-camp',
  title: 'Bonekeep Outpost: Scavenger Raider Camp',
  subtitle: 'Northern Cairnlands · Ruined Watch-Tower Compound (Moderate · 90 XP · 8-Foe Camp)',
  severity: 'Moderate',
  xpReward: 90,
  description:
    'Smoke curls behind the shattered watch-tower off the Bonekeep Watch-Road. A scarred Cairnlands raider chief and a full seven-raider scavenger warband are dividing stolen pilgrim tack and brass survey canisters beside a staked pack-canvas!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'rc-fire', x: 12, y: 12, brightRadiusFt: 25, dimRadiusFt: 45, label: 'Raider Campfire Pit' },
  ],
  backgroundMapUrl: bonekeepRaiderCampMap,
  terrainTiles: buildBonekeepRaiderCampFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 26 },
    { x: 11, y: 26 },
    { x: 12, y: 26 },
    { x: 13, y: 26 },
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
      equipmentSourceId: 'equipment:o1zKhvYUUc1hE2AE',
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
    instantiateCreature({compendiumId:'pathfinder-npc-core:FBq4bqtKUBpJUCMU',id:'s4-raider-chief',name:'Cairnlands Raider Chief',spawnX:12,spawnY:10,portraitUrl:FULLBODY_TOKEN_ASSETS.cairnlandsRaider,tokenColor:'#991B1B'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'s4-camp-raider-1',name:'Bonekeep Scavenger (West)',spawnX:10,spawnY:11,portraitUrl:FULLBODY_TOKEN_ASSETS.kholoScavenger,tokenColor:'#B45309'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'s4-camp-raider-2',name:'Bonekeep Scavenger (East)',spawnX:14,spawnY:11,portraitUrl:FULLBODY_TOKEN_ASSETS.kholoScavenger,tokenColor:'#B45309'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'s4-camp-raider-3',name:'Bonekeep Scavenger (South)',spawnX:11,spawnY:14,portraitUrl:FULLBODY_TOKEN_ASSETS.kholoScavenger,tokenColor:'#B45309'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:YReM6QbqwUz3UTP7',id:'s4-camp-raider-4',name:'Cairnlands Orc Scrapper (North)',spawnX:13,spawnY:14,portraitUrl:FULLBODY_TOKEN_ASSETS.orcBrute,tokenColor:'#A16207'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'s4-camp-raider-5',name:'Bonekeep Camp Lookout (East)',spawnX:12,spawnY:18,portraitUrl:FULLBODY_TOKEN_ASSETS.bonekeepLookout,tokenColor:'#B45309',conditionalFlag:'s4_gully_shortcuts',spawnOnlyIfFlag:false}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:YReM6QbqwUz3UTP7',id:'s4-camp-raider-6',name:'Cairnlands Orc Scrapper (Road)',spawnX:11,spawnY:21,portraitUrl:FULLBODY_TOKEN_ASSETS.orcBrute,tokenColor:'#A16207',conditionalFlag:'s4_gully_shortcuts',spawnOnlyIfFlag:false}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:YReM6QbqwUz3UTP7',id:'s4-camp-raider-7',name:'Cairnlands Orc Scrapper (Flank)',spawnX:14,spawnY:21,portraitUrl:FULLBODY_TOKEN_ASSETS.orcBrute,tokenColor:'#A16207',conditionalFlag:'s4_gully_shortcuts',spawnOnlyIfFlag:false}),
  ],
};

/**
 * ENCOUNTER 2 (Mandatory Mid-Act Solo Mini-Boss — Moderate 80 XP for Level 4 Party)
 * 1x L6 Overclocked Siege-Juggernaut (80 XP)
 * Loot: Striking Rune (Transferable) (L4 Permanent, 65 gp), Lesser Healing Potion (12 gp),
 *       Oil of Potency (7 gp), Pilgrim Caravan Gratitude Purse & 24 gp (24 gp)
 */
export const RAW_CARAVAN_AMBUSH_ENCOUNTER: CombatEncounterData = {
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
      equipmentSourceId: 'equipment:DxCuJKynlnMQZHgp',
      gpValue: 65,
      description:
        'Level 4 Fundamental Weapon Rune: adds an extra weapon damage die to any +1 weapon at the Grand Lodge Rune Forge (no transfer fee from a runestone).',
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
