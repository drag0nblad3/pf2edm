import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';

const puddlesTransferMap = FUTURE_SESSION_BATTLEMAPS.puddlesTransferMap;
const puddlesBondedYardMap = FUTURE_SESSION_BATTLEMAPS.puddlesBondedYardMap;
const clockworkQuarterMap = FUTURE_SESSION_BATTLEMAPS.clockworkQuarterMap;
const tavernCommonroomMap = FUTURE_SESSION_BATTLEMAPS.tavernCommonroomMap;

/**
 * 24x32 (3:4 portrait) Clockwork Quarter Pyrite Foundry Workshop Flip-Mat.
 * Aligned to clockwork_quarter_battlemap artwork (24 columns x 32 rows).
 */
function buildClockworkQuarterFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Perimeter stone masonry walls (open double workshop doors at x=9..14, y=29..31)
  for (let x = 0; x < 24; x++) {
    add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'Foundry Stone Wall' });
    if (x < 9 || x > 14) {
      add({ x, y: 31, terrain: 'wall', blocksLight: true, label: 'Foundry Stone Wall' });
    }
  }
  for (let y = 1; y < 31; y++) {
    add({ x: 0, y, terrain: 'wall', blocksLight: true, label: 'Foundry Stone Wall' });
    add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'Foundry Stone Wall' });
  }

  // NW brick blast furnace & molten crucible (y=1..6, x=2..7)
  for (let x = 2; x <= 6; x++) {
    for (let y = 1; y <= 5; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Brick Blast Furnace' });
    }
  }
  add({ x: 9, y: 4, terrain: 'hazard', hazardDC: 19, hazardDamage: '2d6 fire', label: 'Molten Brass Crucible' });

  // North master drafting workbench (Cover +2 AC)
  for (let x = 11; x <= 16; x++) {
    add({ x, y: 3, terrain: 'cover', blocksLight: false, label: 'Blueprint Drafting Bench' });
    add({ x, y: 4, terrain: 'cover', blocksLight: false, label: 'Blueprint Drafting Bench' });
  }

  // Elevated iron catwalk running horizontally across y=8..9 (+10 ft)
  for (let x = 1; x <= 22; x++) {
    add({ x, y: 8, terrain: 'open', elevationFt: 10, label: 'Iron Catwalk (+10 ft)' });
    add({ x, y: 9, terrain: 'open', elevationFt: 10, label: 'Iron Catwalk (+10 ft)' });
  }
  // Curved western iron stairs descending from catwalk
  for (const [sx, sy, elev] of [
    [3, 10, 7.5], [4, 10, 7.5],
    [3, 11, 5], [4, 11, 5],
    [4, 12, 2.5], [5, 12, 2.5],
    [4, 13, 0], [5, 13, 0],
  ] as Array<[number, number, number]>) {
    add({ x: sx, y: sy, terrain: 'open', elevationFt: elev, label: 'Curved Catwalk Stairs' });
  }
  // Eastern catwalk access ramp (x=18..19, y=1..7)
  for (let y = 1; y <= 7; y++) {
    add({ x: 18, y, terrain: 'open', elevationFt: y >= 5 ? 7.5 : 5, label: 'North Gear Walkway' });
    add({ x: 19, y, terrain: 'open', elevationFt: y >= 5 ? 7.5 : 5, label: 'North Gear Walkway' });
  }

  // East pressurized steam boiler & west venting stove
  for (let y = 14; y <= 17; y++) {
    add({ x: 21, y, terrain: 'wall', blocksLight: true, label: 'Pressurized Steam Boiler' });
    add({ x: 22, y, terrain: 'wall', blocksLight: true, label: 'Pressurized Steam Boiler' });
  }
  add({ x: 1, y: 15, terrain: 'wall', blocksLight: true, label: 'Venting Steam Furnace' });
  add({ x: 2, y: 15, terrain: 'wall', blocksLight: true, label: 'Venting Steam Furnace' });

  // Workshop benches & pyrite shipping crates (Low Cover +2 AC)
  for (const [cx, cy, label] of [
    [10, 13, 'Clockwork Assembly Table'], [11, 13, 'Clockwork Assembly Table'], [12, 13, 'Clockwork Assembly Table'],
    [7, 16, 'Tool Workbench'], [7, 17, 'Tool Workbench'],
    [17, 16, 'Tool Workbench'], [17, 17, 'Tool Workbench'],
    [7, 21, 'Optics Workbench'], [7, 22, 'Optics Workbench'],
    [17, 21, 'Optics Workbench'], [17, 22, 'Optics Workbench'],
    [2, 26, 'Pyrite-Sealed Crates'], [3, 26, 'Pyrite-Sealed Crates'], [4, 27, 'Pyrite-Sealed Crates'], [5, 28, 'Pyrite-Sealed Crates'],
    [2, 28, 'Pyrite-Sealed Crates'], [3, 29, 'Pyrite-Sealed Crates'], [6, 29, 'Pyrite-Sealed Crates'],
    [17, 28, 'Pyrite-Sealed Crates'], [18, 28, 'Pyrite-Sealed Crates'], [19, 28, 'Pyrite-Sealed Crates'],
    [20, 29, 'Pyrite-Sealed Crates'], [21, 29, 'Pyrite-Sealed Crates'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Scrap metal heaps (Difficult Terrain)
  for (const [rx, ry] of [
    [6, 11], [17, 11], [18, 11], [19, 25], [20, 25], [19, 26],
  ] as Array<[number, number]>) {
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Scrap Gears & Iron Shavings' });
  }

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Puddles Aspis Transfer House Four & Smuggler Pier Flip-Mat.
 * Aligned to puddles_transfer_battlemap artwork (24 columns x 32 rows).
 */
function buildPuddlesTransferFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Moored Smuggler Skiff deck (open walkable deck surrounded by harbor water, x=2..4, y=13..22)
  for (let x = 2; x <= 4; x++) {
    for (let y = 13; y <= 22; y++) {
      const isCargo = (x === 2 && (y === 16 || y === 17)) || (x === 4 && (y === 18 || y === 19));
      add({
        x,
        y,
        terrain: isCargo ? 'cover' : 'open',
        elevationFt: 0,
        blocksLight: false,
        label: isCargo ? 'Skiff Cargo Crates' : 'Smuggler Skiff Deck',
      });
    }
  }
  // Gangplank connecting skiff to boardwalk at x=5, y=17..18
  add({ x: 5, y: 17, terrain: 'open', elevationFt: 0, label: 'Wet Boarding Plank' });
  add({ x: 5, y: 18, terrain: 'open', elevationFt: 0, label: 'Wet Boarding Plank' });

  // Western Puddles harbor channel water (x=0..5, excluding skiff & gangplank)
  for (let x = 0; x <= 5; x++) {
    for (let y = 0; y < 32; y++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Flooded Puddles Channel' });
    }
  }
  // Southern harbor water edge (y=31)
  for (let x = 6; x < 24; x++) {
    add({ x, y: 31, terrain: 'water', elevationFt: -2.5, label: 'Flooded Puddles Channel' });
  }

  // Transfer House Four exterior walls (x=9..22, y=1..26)
  for (let x = 9; x <= 22; x++) {
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Transfer House Timber Wall' });
    // Keep southern double door (x=19..20) open
    if (x === 19 || x === 20) continue;
    add({ x, y: 26, terrain: 'wall', blocksLight: true, label: 'Transfer House Brick Wall' });
  }
  for (let y = 2; y <= 25; y++) {
    // Keep western loading crane bay (y=8..9) and side door (y=17) accessible
    if (y !== 8 && y !== 9 && y !== 17) {
      add({ x: 9, y, terrain: 'wall', blocksLight: true, label: 'Transfer House West Wall' });
    }
    add({ x: 22, y, terrain: 'wall', blocksLight: true, label: 'Transfer House East Wall' });
  }

  // Interior partition walls (Factor's office & iron vault)
  for (let x = 10; x <= 18; x++) {
    if (x === 15) continue; // Passage between upper hall & office corridor
    add({ x, y: 12, terrain: 'wall', blocksLight: true, label: 'Interior Timber Partition' });
  }
  // Curved Factor's Office gallery wall (x=10..15, y=18; keep door at x=10, y=17)
  for (let x = 10; x <= 15; x++) {
    add({ x, y: 18, terrain: 'wall', blocksLight: true, label: 'Office Mezzanine Rail' });
  }
  // Iron Vault walls (x=16..18, y=13..15; vault gate at x=17, y=16 is open/breachable)
  add({ x: 16, y: 13, terrain: 'wall', blocksLight: true, label: 'Iron Vault Wall' });
  add({ x: 16, y: 14, terrain: 'wall', blocksLight: true, label: 'Iron Vault Wall' });
  add({ x: 16, y: 15, terrain: 'wall', blocksLight: true, label: 'Iron Vault Wall' });
  add({ x: 18, y: 13, terrain: 'wall', blocksLight: true, label: 'Iron Vault Wall' });
  add({ x: 18, y: 14, terrain: 'wall', blocksLight: true, label: 'Iron Vault Wall' });
  add({ x: 18, y: 15, terrain: 'wall', blocksLight: true, label: 'Iron Vault Wall' });

  // Eastern stairs up to upper mezzanine (x=20..21, y=13..20)
  for (let y = 13; y <= 20; y++) {
    add({ x: 20, y, terrain: 'open', elevationFt: y <= 15 ? 5 : 2.5, label: 'Warehouse Mezzanine Stairs' });
    add({ x: 21, y, terrain: 'open', elevationFt: y <= 15 ? 5 : 2.5, label: 'Warehouse Mezzanine Stairs' });
  }

  // Crates, barrels, office desk & dock cargo (Low Cover +2 AC)
  for (const [cx, cy, label] of [
    [7, 4, 'Pier Cargo Crate'], [8, 4, 'Pier Cargo Crate'],
    [8, 17, 'Dock Barrel Stack'], [8, 22, 'Dock Barrel Stack'], [8, 23, 'Dock Barrel Stack'],
    [10, 3, 'Upper Loft Crates'], [11, 3, 'Upper Loft Crates'], [20, 3, 'Upper Loft Crates'], [21, 3, 'Upper Loft Crates'],
    [10, 7, 'Storage Casks'], [14, 7, 'Storage Casks'],
    [13, 14, 'Factor’s Ledger Desk'], [14, 14, 'Factor’s Ledger Desk'],
    [10, 20, 'Smuggled Cargo Crates'], [11, 20, 'Smuggled Cargo Crates'], [12, 20, 'Smuggled Cargo Crates'],
    [14, 20, 'Burlap Bullion Sacks'], [15, 20, 'Burlap Bullion Sacks'],
    [10, 24, 'Iron-Bound Chest'], [11, 24, 'Iron-Bound Chest'], [14, 24, 'Iron-Bound Chest'],
    [20, 23, 'Warehouse Barrels'], [21, 23, 'Warehouse Barrels'], [21, 24, 'Warehouse Barrels'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Standing puddles & slick oil patches (Difficult Terrain)
  for (const [rx, ry] of [
    [11, 10], [12, 10], [17, 8], [18, 9], [18, 23], [19, 23],
  ] as Array<[number, number]>) {
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label: 'Oil-Slick Puddle' });
  }

  return tiles;
}

/**
 * Encounter 1 (Pre-Heist Sabotage Raid — Optional Moderate Solo Mini-Boss, 80 XP for Level 3 PCs):
 * Clockwork Quarter Pyrite Foundry Raid (1x L5 Alkenstar Prototype Stalker Automaton [80] = 80 XP).
 */
const RAW_FOUNDRY_RAID_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s3-foundry-raid',
  title: 'Raid on the Pyrite Lens Foundry',
  subtitle: '24×32 Clockwork Quarter Workshop Flip-Mat · Elevated Iron Catwalk & Molten Crucible',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Hissing copper pipes vent acrid green vapor over a workshop inlaid with spinning brass gears. Beneath the roar of the brick furnace, a solo Alkenstar Prototype Stalker Automaton uncoils from the elevated catwalk gantry—blades sparking blue as it hunts intruders through the foundry floor!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'fq-l1', x: 5, y: 5, brightRadiusFt: 25, dimRadiusFt: 45, label: 'Brick Blast Furnace' },
    { id: 'fq-l2', x: 9, y: 4, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Molten Brass Crucible' },
    { id: 'fq-l3', x: 12, y: 18, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Overhead Brass Lamp' },
  ],
  backgroundMapUrl: clockworkQuarterMap,
  terrainTiles: buildClockworkQuarterFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
    { x: 12, y: 25 },
  ],
  lootDrops: [
    {
      name: '+1 Weapon Potency Rune (Transferable)',
      gpValue: 35,
      description: 'Precision-etched Alkenstar alloy runestone ready to etch onto a squad weapon at the Grand Lodge Rune Forge (3.5 gp fee).',
    },
    {
      name: 'Moderate Alchemist’s Fire',
      gpValue: 10,
      description: 'Level 3 alchemical bomb dealing 2d8 fire + 2 persistent fire damage and 2 fire splash.',
    },
    {
      name: 'Foundry Payroll Tin & 16 gp',
      gpValue: 16,
      description: 'Stamped Alkenstar trade silver and gold coins tucked beneath the blueprint bench.',
    },
  ],
  flagEffects: [
    {
      flag: 's3_milo_watch_tip',
      description: 'Milo Fenwick’s street tip on the foundry shift change grants +2 circumstance bonus to squad Initiative.',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's3_foundry_blueprints',
      description: 'Early gear-key schematics disrupt the Prototype Automaton’s plating (construct physical resistance removed).',
      effectType: 'remove_construct_resistance',
    },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-monster-core-2:DPPATAIrZ7rJJtJG',id:'s3-clockwork-stalker-boss',name:'Alkenstar Prototype Stalker Automaton',spawnX:12,spawnY:16,portraitUrl:FULLBODY_TOKEN_ASSETS.clockworkEnforcer,tokenColor:'#B87333',falseRecallFact:'Alkenstar stalker automatons are slow brutes incapable of leaping or striking silently.'}),
  ],
};

/**
 * Encounter 2 (Blown-Cover Pier Ambush — Moderate 90 XP base / 60 XP conditional for Level 3 PCs):
 * Puddles Smuggler Pier Ambush (L3 Pier Watch-Bosun [40] + L1 Watchman [20] + 2x L0 Skiff Hands [30] = 90 XP).
 * With s3_watch_warrant flag, Harbor Watch flares pin both skiff hands down = 60 XP (Conditional Low).
 */
const RAW_PIER_AMBUSH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s3-pier-ambush',
  title: 'Nightfall Ambush on Smuggler’s Pier',
  subtitle: '24×32 Puddles Transfer House Flip-Mat · Rain-Slick Wharf & Moored Smuggler Skiff',
  severity: 'Moderate',
  xpReward: 90,
  description:
    'Sheets of coastal rain lash the sunken pilings of Transfer House Four. A hooded skiff rocks beside the loading crane while Aspis Consortium dock guards fan across the wet timber boardwalk—determined to keep anyone from reaching the warehouse doors before the midnight barge clears the ledger!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'pt-l1', x: 10, y: 14, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Office Brazier Glow' },
    { id: 'pt-l2', x: 20, y: 21, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Warehouse Oil Lantern' },
    { id: 'pt-l3', x: 11, y: 3, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Upper Loft Lantern' },
  ],
  backgroundMapUrl: puddlesTransferMap,
  terrainTiles: buildPuddlesTransferFlipMatTiles(),
  pcSpawns: [
    { x: 11, y: 29 },
    { x: 13, y: 29 },
    { x: 15, y: 29 },
    { x: 17, y: 29 },
  ],
  lootDrops: [
    {
      name: 'Lesser Healing Potion',
      gpValue: 12,
      description: 'Sealed wax-stoppered flask carried by the pier watch captain (2d8+5 HP).',
    },
    {
      name: 'Oil of Potency',
      gpValue: 7,
      description: 'Temporarily empowers a weapon as +1 Striking for 1 minute.',
    },
    {
      name: 'Pier Smuggler Purse & 14 gp',
      gpValue: 14,
      description: 'Damp Absalom gold sails and pyrite harbor chits.',
    },
  ],
  flagEffects: [
    {
      flag: 's3_courier_caught',
      description: 'Intercepting the canal courier leaves the pier pickets blind to your approach (Off-Guard Round 1).',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's2_bonds_to_valsin',
      description: 'Absalom Watch harbor support bolsters squad resolve (Party starts Blessed).',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's3_watch_warrant',
      description: 'Harbor Watch signal flares pin down the smuggler skiff hands before combat (drops fight to 60 XP) and grant +2 Party Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  objectives: [
    {
      id: 'obj-s3-cut-mooring',
      title: 'Cut the Smuggler Skiff’s Mooring Line',
      description: 'Reach the wet boarding plank (5, 17) before Round 4 and sever the skiff’s hawser so Vexen’s escape boat drifts out on the tide.',
      kind: 'interact_check',
      x: 5,
      y: 17,
      requiredSuccesses: 1,
      maxRound: 3,
      actions: 1,
      skills: ['athletics', 'thievery', 'nature'],
      dc: 18,
      tacticalReward: 'enemies_frightened_1',
      setsFlagOnComplete: 's3_skiff_cut_loose',
      completionText: 'The mooring hawser snaps and Vexen’s skiff drifts into the canal—rattling the pier crew (Frightened 1)!',
      bonusLoot: {
        name: 'Smuggler’s Signal Lantern & Pyrite Chits',
        gpValue: 12,
        description: 'Waterproof hooded bullseye lantern snatched off the pier bollard.',
      },
    },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-npc-core:XrXTfNGxEWLE9Qqb',id:'s3-pier-enforcer-captain',name:'Aspis Pier Watch-Bosun',spawnX:7,spawnY:20,portraitUrl:FULLBODY_TOKEN_ASSETS.dockBruiser,tokenColor:'#9E3D32'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Aktz95gNNzfAiTzk',id:'s3-pier-guard-1',name:'Aspis Wharf Watchman',spawnX:10,spawnY:21,portraitUrl:FULLBODY_TOKEN_ASSETS.aspisAgent,tokenColor:'#5B6E8C'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s3-pier-deckhand-1',name:'Smuggler Skiff Hand (West)',spawnX:3,spawnY:18,portraitUrl:FULLBODY_TOKEN_ASSETS.aspisCrossbowman,tokenColor:'#64748B',conditionalFlag:'s3_watch_warrant',spawnOnlyIfFlag:false}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s3-pier-deckhand-2',name:'Smuggler Skiff Hand (East)',spawnX:13,spawnY:19,portraitUrl:FULLBODY_TOKEN_ASSETS.dockBruiser,tokenColor:'#64748B',conditionalFlag:'s3_watch_warrant',spawnOnlyIfFlag:false}),
  ],
};

/**
 * Encounter 3 (Mandatory Inner Breach — Severe Combat, 120 XP for Level 3 PCs):
 * Lower Warehouse Breach (L4 Transfer Captain [60] + L3 Ledger Arcanist [40] + L1 Lookout [20] = 120 XP).
 */
const RAW_WAREHOUSE_BREACH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s3-warehouse-breach',
  title: 'Breaching Transfer House Four',
  subtitle: '24×32 Puddles Transfer House Flip-Mat · Cargo Floor, Mezzanine Stairs & Iron Vault Door',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Inside the salt-stained warehouse, pyrite-sealed crates stack high beside puddles of black harbor runoff. An Aspis Transfer Captain bars the mezzanine staircase beside a ledger-toting Consortium Arcanist who snaps open a crackling scroll of warding!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'wh-l1', x: 10, y: 14, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Office Brazier Glow' },
    { id: 'wh-l2', x: 20, y: 21, brightRadiusFt: 20, dimRadiusFt: 35, label: 'Cargo Floor Lantern' },
  ],
  backgroundMapUrl: puddlesTransferMap,
  terrainTiles: buildPuddlesTransferFlipMatTiles(),
  pcSpawns: [
    { x: 18, y: 28 },
    { x: 19, y: 28 },
    { x: 20, y: 28 },
    { x: 19, y: 27 },
  ],
  lootDrops: [
    {
      name: 'Sturdy Shield (Minor)',
      gpValue: 100,
      description: 'Level 4 reinforced steel shield (Hardness 8, HP 64, BT 32)—a premier defensive upgrade for your frontline.',
    },
    {
      name: 'Wand of 1st-Rank Heal',
      gpValue: 60,
      description: 'Level 3 carved cedar wand allowing a divine or primal caster to cast 1st-rank Heal once per day.',
    },
    {
      name: 'Barkskin Potion',
      gpValue: 15,
      description: 'Level 4 potion granting resistance 2 to bludgeoning and piercing damage for 10 minutes.',
    },
  ],
  flagEffects: [
    {
      flag: 's3_floorplan_secured',
      description: 'Quartermaster Breena’s cargo floorplan gives your squad crisp sightlines (+2 Party Initiative).',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's3_guard_bribed',
      description: 'A sympathetic dockhand unlatches the rear shutter, catching the warehouse defenders flat-footed (Off-Guard Round 1).',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  enemies: [
    {
      id: 's3-transfer-captain',
      name: 'Aspis Transfer Captain',
      level: 4,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 64,
      ac: 21,
      speedFt: 25,
      perception: 11,
      saves: { fortitude: 12, reflex: 11, will: 9 },
      skills: { athletics: 12, intimidation: 11 },
      weapons: [
        {
          id: 's3-tc-saber',
          name: '+1 Boarding Saber',
          group: 'sword',
          attackBonus: 14,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 6,
          damageType: 'slashing',
          propertyRunes: [],
          traits: ['Sweep', 'Forceful'],
          isRanged: false,
          reachFt: 5,
          reload: 0,
        },
      ],
      abilities: [
        {
          name: 'Hold the Mezzanine!',
          actions: 1,
          description: 'Rallies Consortium guards with sharp tactical orders (DC 20 Will save vs target within 30 ft or Frightened 1).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 20,
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      hasReactiveStrike: true,
      recallKnowledgeDC: 19,
      recallKnowledgeSkills: ['society'],
      tactics: 'brute',
      spawnX: 16,
      spawnY: 21,
      tokenColor: '#B84A39',
      portraitUrl: FULLBODY_TOKEN_ASSETS.ambushCaptain,
    },
    {
      id: 's3-ledger-arcanist',
      name: 'Aspis Ledger Arcanist',
      level: 3,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 40,
      ac: 18,
      speedFt: 25,
      perception: 9,
      saves: { fortitude: 7, reflex: 9, will: 11 },
      skills: { arcana: 11, society: 10, occultism: 9 },
      weapons: [
        {
          id: 's3-la-bolt',
          name: 'Force Bolt',
          group: 'bow',
          attackBonus: 11,
          damageDice: 2,
          damageDie: 4,
          damageBonus: 2,
          damageType: 'force',
          propertyRunes: [],
          traits: ['Range 60 ft.'],
          isRanged: true,
          rangeIncrementFt: 60,
          reachFt: 5,
          reload: 0,
        },
      ],
      abilities: [
        {
          name: 'Pyrite Ward Pulse',
          actions: 2,
          description: 'Triggers a defensive glyph burst (30 ft range, 10-ft burst, DC 19 Will save, 2d6 mental + Frightened 1).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 30,
          areaRadiusFt: 10,
          saveType: 'will',
          dc: 19,
          damageFormula: '2d6',
          damageType: 'mental',
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      recallKnowledgeDC: 18,
      recallKnowledgeSkills: ['arcana', 'society'],
      tactics: 'caster_support',
      spawnX: 18,
      spawnY: 17,
      tokenColor: '#6D4C9E',
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisArcanist,
    },
    {
      id: 's3-warehouse-lookout',
      name: 'Transfer House Lookout',
      level: 1,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 22,
      ac: 17,
      speedFt: 25,
      perception: 8,
      saves: { fortitude: 6, reflex: 9, will: 5 },
      skills: { stealth: 8 },
      weapons: [
        {
          id: 's3-wl-xbow',
          name: 'Crossbow',
          group: 'bow',
          attackBonus: 9,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 1,
          damageType: 'piercing',
          propertyRunes: [],
          traits: ['Range 120 ft.'],
          isRanged: true,
          rangeIncrementFt: 120,
          reachFt: 5,
          reload: 0,
        },
      ],
      abilities: [],
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['society'],
      tactics: 'ranged_skirmisher',
      spawnX: 13,
      spawnY: 22,
      tokenColor: '#5B6E8C',
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisCrossbowman,
    },
  ],
};

/**
 * Encounter 4 (Mandatory Climax — Severe Boss, 120 XP for Level 3 PCs):
 * Factor's Office & Pyrite Vault (L5 Overseer Vexen [80] + L3 Clockwork Warden [40] = 120 XP).
 */
const RAW_VAULT_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s3-vault-climax',
  title: 'Climax: The Alkenstar Ledger Vault',
  subtitle: '24×32 Puddles Transfer House Flip-Mat · Factor’s Brazier Office & Upper Loft',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Above the iron vault, a brass-masked syndicate commander stands over a roaring brazier, feeding pyrite-sealed shipping manifests into the flames one by one! “You are too late, Pathfinders!” snarls Split-Astrolabe Overseer Vexen, leveling a rune-etched repeating musket as a gleaming Clockwork Warden steps onto the mezzanine stairs!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'vc-l1', x: 10, y: 14, brightRadiusFt: 25, dimRadiusFt: 45, label: 'Blazing Ledger Brazier' },
    { id: 'vc-l2', x: 11, y: 3, brightRadiusFt: 20, dimRadiusFt: 35, label: 'Upper Loft Lantern' },
    { id: 'vc-l3', x: 20, y: 21, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Stairwell Lantern' },
  ],
  backgroundMapUrl: puddlesTransferMap,
  terrainTiles: buildPuddlesTransferFlipMatTiles(),
  pcSpawns: [
    { x: 17, y: 22 },
    { x: 18, y: 22 },
    { x: 19, y: 22 },
    { x: 18, y: 20 },
  ],
  lootDrops: [
    {
      name: 'Striking Rune (Transferable)',
      gpValue: 65,
      description: 'Level 4 fundamental Striking runestone pried from Vexen’s repeating musket—etch onto any squad weapon at the Grand Lodge Rune Forge (6.5 gp fee)!',
    },
    {
      name: 'Lesser Healing Potion',
      gpValue: 12,
      description: 'Recovered from Overseer Vexen’s field satchel (2d8+5 HP).',
    },
    {
      name: 'Alkenstar Pyrite Bullion Coffer & 26 gp',
      gpValue: 26,
      description: 'Stamped Alkenstar gold trade bars and intact shipping bills pointing straight to Diobel.',
    },
  ],
  flagEffects: [
    {
      flag: 's3_foundry_blueprints',
      description: 'Your Clockwork Quarter schematics expose the Vault Warden’s casing seams (construct resistance removed).',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 's3_vault_cipher_known',
      description: 'Archive harmonic counter-tones rattle Vexen’s astrolabe focus (Enemies start Off-Guard Round 1).',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's2_lantern_sealed',
      description: 'Vigilant Seal counter-wards from Session 2 steady your squad (Party starts Blessed).',
      effectType: 'pc_start_blessed',
    },
  ],
  objectives: [
    {
      id: 'obj-s3-ledger-brazier',
      title: 'Extinguish the Ledger Brazier',
      description: 'Reach Factor Vexen’s office brazier (11, 14) within 4 rounds and overturn or douse the flames twice to save every page of the Alkenstar Ledger!',
      kind: 'interact_check',
      x: 11,
      y: 14,
      requiredSuccesses: 2,
      maxRound: 4,
      actions: 1,
      skills: ['athletics', 'crafting', 'arcana', 'survival'],
      dc: 19,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's3_ledger_saved_unburnt',
      completionText: 'The embers hiss dead—leaving Overseer Vexen Off-Guard in panic and saving an Unscorched Credit Folio!',
      bonusLoot: {
        name: 'Unscorched Alkenstar Credit Folio',
        gpValue: 18,
        description: 'Pristine financial vouchers saved before the brazier flames reached them.',
      },
    },
  ],
  enemies: [
    {
      id: 's3-overseer-vexen',
      name: 'Split-Astrolabe Overseer Vexen',
      level: 5,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 78,
      ac: 22,
      speedFt: 25,
      perception: 13,
      saves: { fortitude: 11, reflex: 14, will: 13 },
      skills: { deception: 13, crafting: 13, intimidation: 12, arcana: 11 },
      weapons: [
        {
          id: 's3-vx-musket',
          name: 'Runed Repeating Musket',
          group: 'firearm',
          attackBonus: 15,
          damageDice: 1,
          damageDie: 10,
          damageBonus: 5,
          damageType: 'piercing',
          propertyRunes: [],
          traits: ['Range 60 ft.', 'Concussive'],
          isRanged: true,
          rangeIncrementFt: 60,
          reachFt: 5,
          reload: 0,
        },
        {
          id: 's3-vx-rapier',
          name: 'Pyrite-Etched Rapier',
          group: 'sword',
          attackBonus: 14,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 5,
          damageType: 'piercing',
          propertyRunes: [],
          traits: ['Deadly d8', 'Finesse'],
          isRanged: false,
          reachFt: 5,
          reload: 0,
        },
      ],
      abilities: [
        {
          name: 'Split-Astrolabe Flashbang',
          actions: 2,
          description: 'Detonates a pyrite-sealed alchemical resonator (30 ft range, 10-ft burst, DC 21 Reflex, 3d6 force + Frightened 1 on fail).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 30,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 21,
          damageFormula: '3d6',
          damageType: 'force',
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      hasReactiveStrike: true,
      recallKnowledgeDC: 20,
      recallKnowledgeSkills: ['society', 'crafting'],
      falseRecallFact: 'Vexen’s brass half-mask makes him immune to all visual and mental effects.',
      tactics: 'ranged_skirmisher',
      spawnX: 13,
      spawnY: 16,
      tokenColor: '#D4A24C',
      portraitUrl: FULLBODY_TOKEN_ASSETS.cabalOverseer,
    },
    {
      id: 's3-vault-warden',
      name: 'Vault Clockwork Warden',
      level: 3,
      traits: ['Construct', 'Clockwork', 'Mindless'],
      vision: 'darkvision',
      maxHp: 48,
      ac: 20,
      speedFt: 25,
      perception: 9,
      saves: { fortitude: 11, reflex: 8, will: 6 },
      skills: { athletics: 11 },
      resistances: [{ type: 'physical', value: 3 }],
      weaknesses: [{ type: 'electricity', value: 5 }],
      immunities: ['mental', 'poison', 'bleed'],
      weapons: [
        {
          id: 's3-vw-halberd',
          name: 'Brass Halberd',
          group: 'polearm',
          attackBonus: 12,
          damageDice: 1,
          damageDie: 10,
          damageBonus: 5,
          damageType: 'slashing',
          propertyRunes: [],
          traits: ['Reach', 'Versatile S'],
          isRanged: false,
          reachFt: 10,
          reload: 0,
        },
      ],
      abilities: [],
      hasReactiveStrike: true,
      recallKnowledgeDC: 18,
      recallKnowledgeSkills: ['crafting', 'arcana'],
      tactics: 'brute',
      spawnX: 17,
      spawnY: 11,
      tokenColor: '#A67C52',
      portraitUrl: FULLBODY_TOKEN_ASSETS.clockworkWarden,
    },

  ],
};

const RAW_BONDED_YARD_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s3-bonded-yard',
  title: 'Bonded Yard: Break the Evidence Lockup',
  subtitle: 'The Puddles · Aspis Bonded Lockup Yard (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description: 'The cargo crew is holding two witnesses inside a fenced bonded yard. A five-strong Aspis lockup squad—a watch sergeant backed by four cargo enforcers—bars the route to the cages; break their line to free the witnesses and seize the duplicated freight seals.',
  gridWidth: 18,
  gridHeight: 16,
  ambientLight: 'dim',
  backgroundMapUrl: puddlesBondedYardMap,
  terrainTiles: [{"x":0,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":1,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":1,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":2,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":2,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":3,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":3,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":4,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":4,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":5,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":5,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":6,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":7,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":8,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":9,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":10,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":11,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":12,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":12,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":13,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":13,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":14,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":14,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":15,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":15,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":16,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":16,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":1,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":1,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":2,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":2,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":3,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":3,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":4,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":4,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":5,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":5,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":6,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":6,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":7,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":7,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":8,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":8,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":9,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":9,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":10,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":10,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":11,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":11,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":12,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":12,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":13,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":13,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":14,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":14,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":4,"y":4,"terrain":"cover","label":"Cargo crates"},{"x":5,"y":4,"terrain":"cover","label":"Cargo crates"},{"x":4,"y":5,"terrain":"cover","label":"Cargo crates"},{"x":5,"y":5,"terrain":"cover","label":"Cargo crates"},{"x":12,"y":8,"terrain":"cover","label":"Cargo crates"},{"x":13,"y":8,"terrain":"cover","label":"Cargo crates"},{"x":12,"y":9,"terrain":"cover","label":"Cargo crates"},{"x":13,"y":9,"terrain":"cover","label":"Cargo crates"},{"x":7,"y":5,"terrain":"difficult","label":"Flooded planks"},{"x":8,"y":5,"terrain":"difficult","label":"Flooded planks"},{"x":9,"y":5,"terrain":"difficult","label":"Flooded planks"},{"x":7,"y":6,"terrain":"difficult","label":"Flooded planks"},{"x":8,"y":6,"terrain":"difficult","label":"Flooded planks"},{"x":9,"y":6,"terrain":"difficult","label":"Flooded planks"},{"x":3,"y":11,"terrain":"difficult","label":"Flooded planks"},{"x":4,"y":11,"terrain":"difficult","label":"Flooded planks"}],
  pcSpawns: [{x:7,y:13},{x:8,y:13},{x:9,y:13},{x:10,y:13}],
  lootDrops: [{name:'Bonded-yard cashbox (12 gp)',gpValue:12,description:'Unclaimed Consortium payroll, inventoried for the Lodge.'}],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-npc-core:Aktz95gNNzfAiTzk',id:'s3-bonded-sergeant',name:'Bonded-Yard Watch Sergeant',spawnX:9,spawnY:4,portraitUrl:FULLBODY_TOKEN_ASSETS.aspisAgent,tokenColor:'#6D4C9E'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s3-bonded-crew-1',name:'Bonded-Yard Cargo Guard (NW)',spawnX:5,spawnY:7,portraitUrl:FULLBODY_TOKEN_ASSETS.dockBruiser,tokenColor:'#4E8A57'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s3-bonded-crew-2',name:'Bonded-Yard Cargo Guard (NE)',spawnX:12,spawnY:5,portraitUrl:FULLBODY_TOKEN_ASSETS.dockBruiser,tokenColor:'#4E8A57'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s3-bonded-crew-3',name:'Bonded-Yard Cargo Guard (West)',spawnX:6,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.aspisCrossbowman,tokenColor:'#4E8A57'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s3-bonded-crew-4',name:'Bonded-Yard Cargo Guard (East)',spawnX:11,spawnY:9,portraitUrl:FULLBODY_TOKEN_ASSETS.aspisCrossbowman,tokenColor:'#4E8A57'}),
  ],
};
export const BONDED_YARD_ENCOUNTER = prepareEncounterTokens(RAW_BONDED_YARD_ENCOUNTER).encounter;

export const FOUNDRY_RAID_ENCOUNTER = prepareEncounterTokens(RAW_FOUNDRY_RAID_ENCOUNTER).encounter;
export const PIER_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_PIER_AMBUSH_ENCOUNTER).encounter;
export const WAREHOUSE_BREACH_ENCOUNTER = prepareEncounterTokens(RAW_WAREHOUSE_BREACH_ENCOUNTER).encounter;
export const VAULT_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_VAULT_CLIMAX_ENCOUNTER).encounter;
