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

import grandLodgeHero from '../assets/images/grand_lodge_hero_1796053625333.jpg';
import chaseAlleyArt from '../assets/images/absalom_alley_chase_1796053626831.jpg';
import mapGrandLodgeCourtyard from '../assets/images/map_grand_lodge_courtyard_1796066068002.jpg';
import mapAbsalomDistrictsHub from '../assets/images/map_absalom_districts_hub_1796066073036.jpg';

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
 * Encounter 1 (Hub Lead — Optional Moderate Combat, 80 XP for Level 3 PCs):
 * Clockwork Quarter Pyrite Foundry Raid (L3 Clockwork Enforcer [40] + L3 Smog-Ward Alchemist [40] = 80 XP).
 */
const RAW_FOUNDRY_RAID_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s3-foundry-raid',
  title: 'Raid on the Pyrite Lens Foundry',
  subtitle: '24×32 Clockwork Quarter Workshop Flip-Mat · Elevated Iron Catwalk & Molten Crucible',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Hissing copper pipes vent acrid green vapor over a workshop inlaid with spinning brass gears. Beneath the roar of the brick furnace, an Alkenstar Smog-Ward Alchemist peers down from the iron catwalk while a towering Clockwork Enforcer hefts a hydraulic steam-hammer to crush intruders before the lens blueprints can be seized!',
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
      description: 'Early gear-key schematics disrupt the Clockwork Enforcer’s plating (construct physical resistance removed).',
      effectType: 'remove_construct_resistance',
    },
  ],
  enemies: [
    {
      id: 's3-clockwork-enforcer',
      name: 'Alkenstar Clockwork Enforcer',
      level: 3,
      traits: ['Construct', 'Clockwork', 'Mindless'],
      vision: 'darkvision',
      maxHp: 50,
      ac: 19,
      speedFt: 25,
      perception: 9,
      saves: { fortitude: 11, reflex: 7, will: 6 },
      skills: { athletics: 11 },
      resistances: [{ type: 'physical', value: 3 }],
      weaknesses: [{ type: 'electricity', value: 5 }],
      immunities: ['mental', 'poison', 'bleed'],
      weapons: [
        {
          id: 's3-ce-hammer',
          name: 'Steam-Piston Hammer',
          group: 'hammer',
          attackBonus: 12,
          damageDice: 1,
          damageDie: 10,
          damageBonus: 6,
          damageType: 'bludgeoning',
          propertyRunes: [],
          traits: ['Shove', 'Forceful'],
          isRanged: false,
          reachFt: 5,
          reload: 0,
        },
      ],
      abilities: [
        {
          name: 'Pressurized Steam Vent',
          actions: 2,
          description: 'Releases a scalding 10-ft emanation of superheated steam from its shoulder stacks (DC 19 Reflex, 2d6 fire + Dazzled 1 round on fail).',
          type: 'aoe',
          areaShape: 'emanation',
          rangeFt: 0,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 19,
          damageFormula: '2d6',
          damageType: 'fire',
          conditionApplied: { name: 'Dazzled', value: 1 },
        },
      ],
      hasReactiveStrike: true,
      recallKnowledgeDC: 18,
      recallKnowledgeSkills: ['crafting', 'arcana'],
      falseRecallFact: 'Its thick brass shell is completely immune to electricity and cold damage.',
      tactics: 'brute',
      spawnX: 12,
      spawnY: 16,
      tokenColor: '#B87333',
      portraitUrl: FULLBODY_TOKEN_ASSETS.clockworkEnforcer,
    },
    {
      id: 's3-smog-alchemist',
      name: 'Smog-Ward Alchemist',
      level: 3,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 40,
      ac: 19,
      speedFt: 25,
      perception: 9,
      saves: { fortitude: 10, reflex: 11, will: 7 },
      skills: { crafting: 11, stealth: 9, acrobatics: 9 },
      weapons: [
        {
          id: 's3-sa-bomb',
          name: 'Pyrite Fire Flask',
          group: 'bomb',
          attackBonus: 11,
          damageDice: 2,
          damageDie: 6,
          damageBonus: 2,
          damageType: 'fire',
          propertyRunes: [],
          traits: ['Splash', 'Range 30 ft.'],
          isRanged: true,
          rangeIncrementFt: 30,
          reachFt: 5,
          reload: 0,
        },
        {
          id: 's3-sa-dagger',
          name: 'Copper-Hilted Dagger',
          group: 'knife',
          attackBonus: 10,
          damageDice: 1,
          damageDie: 4,
          damageBonus: 3,
          damageType: 'piercing',
          propertyRunes: [],
          traits: ['Agile', 'Finesse'],
          isRanged: false,
          reachFt: 5,
          reload: 0,
        },
      ],
      abilities: [
        {
          name: 'Acrid Smog Canister',
          actions: 2,
          description: 'Lobs a pressurized canister from the catwalk (30 ft range, 10-ft burst, DC 19 Fortitude, 2d6 poison + Sickened 1 on fail).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 30,
          areaRadiusFt: 10,
          saveType: 'fortitude',
          dc: 19,
          damageFormula: '2d6',
          damageType: 'poison',
          conditionApplied: { name: 'Sickened', value: 1 },
        },
      ],
      recallKnowledgeDC: 18,
      recallKnowledgeSkills: ['society', 'crafting'],
      tactics: 'ranged_skirmisher',
      spawnX: 14,
      spawnY: 9,
      spawnElevationFt: 10,
      tokenColor: '#4E8A57',
      portraitUrl: FULLBODY_TOKEN_ASSETS.smogAlchemist,
    },
  ],
};

/**
 * Encounter 2 (Mandatory Approach — Moderate Combat, 90 XP for Level 3 PCs):
 * Puddles Smuggler Pier Ambush (L4 Pier Captain [60] + L2 Assassin [30] + L2 Crossbowman [30] = 120 XP).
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
      description: 'Harbor Watch signal flares unsettle the smugglers (+2 Party Initiative).',
      effectType: 'pc_bonus_initiative',
    },
  ],
  enemies: [
    {
      id: 's3-pier-enforcer-captain',
      name: 'Aspis Pier Enforcer Captain',
      level: 4,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 62,
      ac: 20,
      speedFt: 25,
      perception: 11,
      saves: { fortitude: 12, reflex: 10, will: 9 },
      skills: { athletics: 12, intimidation: 11 },
      weapons: [
        {
          id: 's3-pec-axe',
          name: 'Heavy Boarding Axe',
          group: 'axe',
          attackBonus: 13,
          damageDice: 1,
          damageDie: 10,
          damageBonus: 6,
          damageType: 'slashing',
          propertyRunes: [],
          traits: ['Sweep', 'Shove'],
          isRanged: false,
          reachFt: 5,
          reload: 0,
        },
      ],
      abilities: [
        {
          name: 'Harbor Intimidation Bark',
          actions: 1,
          description: 'Barks a brutal dockside threat at a target within 30 ft (DC 20 Will save or Frightened 1).',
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
      spawnX: 7,
      spawnY: 20,
      tokenColor: '#9E3D32',
      portraitUrl: FULLBODY_TOKEN_ASSETS.dockBruiser,
    },

    {
      id: 's3-skiff-crossbowman',
      name: 'Skiff Crossbow Lookout',
      level: 2,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 30,
      ac: 18,
      speedFt: 25,
      perception: 9,
      saves: { fortitude: 8, reflex: 10, will: 6 },
      skills: { stealth: 9, athletics: 7 },
      weapons: [
        {
          id: 's3-sc-xbow',
          name: 'Heavy Crossbow',
          group: 'bow',
          attackBonus: 11,
          damageDice: 1,
          damageDie: 10,
          damageBonus: 2,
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
      recallKnowledgeDC: 16,
      recallKnowledgeSkills: ['society'],
      tactics: 'ranged_skirmisher',
      spawnX: 3,
      spawnY: 18,
      tokenColor: '#5B6E8C',
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisCrossbowman,
    },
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
  description: 'The cargo crew is holding two witnesses inside a fenced bonded yard. A chemical guard and an evidence sealer bar the route to the warehouse; defeat them to open the cages and secure the duplicated freight seals.',
  gridWidth: 18,
  gridHeight: 16,
  ambientLight: 'dim',
  backgroundMapUrl: puddlesBondedYardMap,
  terrainTiles: [{"x":0,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":1,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":1,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":2,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":2,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":3,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":3,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":4,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":4,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":5,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":5,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":6,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":7,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":8,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":9,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":10,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":11,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":12,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":12,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":13,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":13,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":14,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":14,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":15,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":15,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":16,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":16,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":0,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":15,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":1,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":1,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":2,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":2,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":3,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":3,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":4,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":4,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":5,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":5,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":6,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":6,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":7,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":7,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":8,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":8,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":9,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":9,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":10,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":10,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":11,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":11,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":12,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":12,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":13,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":13,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":0,"y":14,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":17,"y":14,"terrain":"wall","label":"Bonded yard wall","blocksLight":true},{"x":4,"y":4,"terrain":"cover","label":"Cargo crates"},{"x":5,"y":4,"terrain":"cover","label":"Cargo crates"},{"x":4,"y":5,"terrain":"cover","label":"Cargo crates"},{"x":5,"y":5,"terrain":"cover","label":"Cargo crates"},{"x":12,"y":8,"terrain":"cover","label":"Cargo crates"},{"x":13,"y":8,"terrain":"cover","label":"Cargo crates"},{"x":12,"y":9,"terrain":"cover","label":"Cargo crates"},{"x":13,"y":9,"terrain":"cover","label":"Cargo crates"},{"x":7,"y":5,"terrain":"difficult","label":"Flooded planks"},{"x":8,"y":5,"terrain":"difficult","label":"Flooded planks"},{"x":9,"y":5,"terrain":"difficult","label":"Flooded planks"},{"x":7,"y":6,"terrain":"difficult","label":"Flooded planks"},{"x":8,"y":6,"terrain":"difficult","label":"Flooded planks"},{"x":9,"y":6,"terrain":"difficult","label":"Flooded planks"},{"x":3,"y":11,"terrain":"difficult","label":"Flooded planks"},{"x":4,"y":11,"terrain":"difficult","label":"Flooded planks"}],
  pcSpawns: [{x:7,y:13},{x:8,y:13},{x:9,y:13},{x:10,y:13}],
  lootDrops: [{name:'Bonded-yard cashbox (12 gp)',gpValue:12,description:'Unclaimed Consortium payroll, inventoried for the Lodge.'}],
  enemies: [
    {
      id: 's3-bonded-alchemist',
      name: 'Bonded-Yard Chemical Guard',
      level: 3,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 40,
      ac: 19,
      speedFt: 25,
      perception: 9,
      saves: { fortitude: 10, reflex: 11, will: 7 },
      skills: { crafting: 11, stealth: 9, acrobatics: 9 },
      weapons: [
        {
          id: 's3-ba-bomb',
          name: 'Pyrite Fire Flask',
          group: 'bomb',
          attackBonus: 11,
          damageDice: 2,
          damageDie: 6,
          damageBonus: 2,
          damageType: 'fire',
          propertyRunes: [],
          traits: ['Splash', 'Range 30 ft.'],
          isRanged: true,
          rangeIncrementFt: 30,
          reachFt: 5,
          reload: 0,
        },
        {
          id: 's3-ba-dagger',
          name: 'Copper-Hilted Dagger',
          group: 'knife',
          attackBonus: 10,
          damageDice: 1,
          damageDie: 4,
          damageBonus: 3,
          damageType: 'piercing',
          propertyRunes: [],
          traits: ['Agile', 'Finesse'],
          isRanged: false,
          reachFt: 5,
          reload: 0,
        },
      ],
      abilities: [
        {
          name: 'Acrid Smog Canister',
          actions: 2,
          description: 'Lobs a pressurized canister from behind the cargo crates (30 ft range, 10-ft burst, DC 19 Fortitude, 2d6 poison + Sickened 1 on fail).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 30,
          areaRadiusFt: 10,
          saveType: 'fortitude',
          dc: 19,
          damageFormula: '2d6',
          damageType: 'poison',
          conditionApplied: { name: 'Sickened', value: 1 },
        },
      ],
      recallKnowledgeDC: 18,
      recallKnowledgeSkills: ['society', 'crafting'],
      tactics: 'ranged_skirmisher',
      spawnX: 5,
      spawnY: 7,
      spawnElevationFt: 0,
      tokenColor: '#4E8A57',
      portraitUrl: FULLBODY_TOKEN_ASSETS.smogAlchemist,
    },
    {
      id: 's3-bonded-arcanist',
      name: 'Aspis Evidence Sealer',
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
          id: 's3-ba2-bolt',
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
      spawnX: 12,
      spawnY: 5,
      tokenColor: '#6D4C9E',
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisArcanist,
    },
  ],
};
export const BONDED_YARD_ENCOUNTER = prepareEncounterTokens(RAW_BONDED_YARD_ENCOUNTER).encounter;

export const FOUNDRY_RAID_ENCOUNTER = prepareEncounterTokens(RAW_FOUNDRY_RAID_ENCOUNTER).encounter;
export const PIER_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_PIER_AMBUSH_ENCOUNTER).encounter;
export const WAREHOUSE_BREACH_ENCOUNTER = prepareEncounterTokens(RAW_WAREHOUSE_BREACH_ENCOUNTER).encounter;
export const VAULT_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_VAULT_CLIMAX_ENCOUNTER).encounter;

const SESSION_THREE_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s3-diobel-brig',
    title: 'The Salvage Brig "Gilded Barnacle" in Diobel',
    hintText:
      'Vexen’s shipping ledger logs a coastal salvage vessel operating out of Diobel’s oyster docks, hauling a cracked Azlanti tuning prism.',
    originSession: 3,
    status: 'seeded',
    triggerFlag: 's3_diobel_ship_named',
  },
  {
    id: 'seed-s3-cairnlands-stakes',
    title: 'Northern Watch-Road Brass Survey Crates',
    hintText:
      'Half a dozen brass survey stakes stamped with split-astrolabe marks were dispatched north into the Cairnlands two days ago.',
    originSession: 3,
    status: 'seeded',
    triggerFlag: 's3_cairnlands_stakes_spotted',
  },
  {
    id: 'seed-s3-alkenstar-broker',
    title: 'Alkenstar Foundry Line of Credit',
    hintText:
      'The pyrite-sealed bullion bars trace back to an unnamed split-astrolabe broker operating inside Alkenstar’s Gunworks.',
    originSession: 3,
    status: 'seeded',
    triggerFlag: 's3_alkenstar_broker_traced',
  },
];

export const INITIAL_SESSION_THREE: SessionModule = {
  id: 'session-03-alkenstar-ledger',
  schemaVersion: 6,
  sessionNumber: 3,
  advancementXp: 1000,
  downtimeDays: 3,
  alternateRoutes: [{"fromNodeId":"node-s3-transfer-approach","defaultTargetId":"node-s3-warehouse-breach","targetNodeId":"node-s3-vault-climax","requiresFlag":"s3_warehouse_bypassed","label":"Proceed to Vexen through the secured service route"}],
  title: 'The Alkenstar Ledger',
  subtitle: 'Absalom · The Puddles & Clockwork Quarter',
  golarionRegion: 'Absalom · The Puddles & Clockwork Quarter',
  levelRange: { min: 3, max: 3 },
  ventureCaptain: 'Venture-Captain Ambrus Valsin',
  summary:
    'Follow Factor Korvyn’s pyrite-wax seals and Vaelen’s astrolabe charts into Absalom’s Clockwork Quarter and flooded Puddles district to raid Aspis Transfer House Four before Overseer Vexen burns the Alkenstar ledger.',
  continuityNotes:
    'Pays off Session 1 (Factor Korvyn’s fate & pyrite wax analysis) and Session 2 (House Vaelen debt-bonds, Vigilant Seal wards, and Milo Fenwick’s informants). Unlocks both the Cairnlands brass survey stake lead (Session 4) and the Diobel salvage trail (Session 5).',
  foreshadowingSeeds: SESSION_THREE_SEEDS,
  reflectionQuestions: [
    {
      id: 'ref-s3-vexen-captured',
      requiresFlag: 's3_vexen_captured',
      priority: 10,
      question:
        'Split-Astrolabe Overseer Vexen laughed even in manacles, swearing the Society has only seen the outer rim of the network. What did your character read behind that bravado?',
    },
    {
      id: 'ref-s3-ledger-saved',
      requiresFlag: 's3_ledger_intact',
      priority: 8,
      question:
        'With the Alkenstar Ledger resting intact on Valsin’s desk, the conspiracy clearly stretches beyond Absalom’s walls to Diobel and the Mana Wastes. How does your character feel about leaving the city soon?',
    },
    {
      id: 'ref-s3-default',
      priority: 1,
      question:
        'After wading through the rain-soaked Puddles and breaking Transfer House Four, what detail from the Aspis operation still bothers your character most?',
    },
  ],
  startNodeId: 'node-s3-evidence-room',
  authoredBy: 'builtin',
  createdAt: '2026-12-03T00:00:00.000Z',
  nodes: {
    'node-s3-evidence-room': {
      id: 'node-s3-evidence-room',
      type: 'exploration',
      title: 'Skyreach Evidence Locker & Cartography Desk',
      location: 'Grand Lodge · Skyreach Vault Annex',
      backdropUrl: grandLodgeHero,
      narration:
        'Rain hammers the tall stained-glass lancets of Skyreach. Venture-Captain Ambrus Valsin has summoned your newly promoted squad to review every scrap of evidence seized from Siege Tower Seven and House Vaelen before the midnight tide lifts in the Puddles. Inspect at least two dossiers before stepping into Valsin’s briefing.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Review at least 2 evidence dossiers before meeting Venture-Captain Valsin.',
      mapConfig: {
        mapImageUrl: mapGrandLodgeCourtyard,
        aspectRatio: '16 / 10',
        startXPct: 50,
        startYPct: 72,
        ambientHint: 'Move between Skyreach’s evidence tables and courier alcoves to cross-check your Act I clues.',
        markers: [
          {
            id: 'mk-s3-pyrite',
            label: 'Pyrite-Wax Shipping Seals',
            subtitle: 'Crafting / Society DC 18',
            kind: 'skill_check',
            xPct: 30,
            yPct: 45,
            hotspotId: 'hs-s3-pyrite-seals',
          },
          {
            id: 'mk-s3-clockwork-crate',
            label: 'Cairnlands Survey Bill',
            subtitle: 'Perception / Survival DC 18',
            kind: 'skill_check',
            xPct: 68,
            yPct: 44,
            hotspotId: 'hs-s3-cairnlands-bill',
          },
          {
            id: 'mk-s3-milo-tip',
            label: 'Milo’s Street Note',
            subtitle: 'Thievery / Diplomacy DC 17',
            kind: 'skill_check',
            xPct: 50,
            yPct: 28,
            hotspotId: 'hs-s3-milo-note',
          },
          {
            id: 'mk-s3-to-valsin',
            label: 'Valsin’s War Room',
            subtitle: 'Enter Briefing',
            kind: 'exit',
            xPct: 50,
            yPct: 86,
            targetNodeId: 'node-s3-briefing',
          },
        ],
      },
      hotspots: [
        {
          id: 'hs-s3-pyrite-seals',
          alternateLore: { names: ["Engineering","Alkenstar"], dc: 16 },
          label: 'Inspect Korvyn’s Pyrite-Wax Manifests',
          description: 'Compare the metallic pyrite dust from Siege Tower Seven against Alkenstar foundry export stamps.',
          skill: 'crafting',
          dc: 18,
          setFlagOnSuccess: 's3_alkenstar_broker_traced',
          noticesSeedId: 'seed-s3-alkenstar-broker',
          outcomes: {
            criticalSuccess:
              'You match the exact copper-pyrite alloy ratio to a private lens foundry in Absalom’s Clockwork Quarter—funded directly by an Alkenstar credit house!',
            success:
              'The pyrite wax matches smelting slag from Alkenstar’s Gunworks, channeled through a Clockwork Quarter workshop.',
            failure:
              'The wax is smudged by harbor brine, though the Puddles Transfer House Four wharf code remains legible.',
          },
        },
        {
          id: 'hs-s3-cairnlands-bill',
          alternateLore: { names: ["Mercantile","Accounting","Cairnlands"], dc: 16 },
          label: 'Cross-Check Outbound Cairnlands Freight',
          description: 'Trace a smudged charcoal tally listing six brass-tipped stakes shipped through the North Gate.',
          skill: 'society',
          dc: 18,
          setFlagOnSuccess: 's3_cairnlands_stakes_spotted',
          noticesSeedId: 'seed-s3-cairnlands-stakes',
          outcomes: {
            criticalSuccess:
              'You spot Dalen Korr’s sector numbers penciled in the margin—six harmonic brass survey stakes were hauled up the Northern Watch-Road two nights ago!',
            success:
              'You confirm a side shipment of heavy brass survey stakes left the Puddles headed north into the Cairnlands.',
            failure:
              'The wagon receipt is torn in half, leaving only a northbound toll stamp.',
          },
        },
        {
          id: 'hs-s3-milo-note',
          label: 'Check the Courier Drop-Box',
          description: 'Retrieve a folded cipher slip left by Puddles informants—or Courier Milo Fenwick if you spared him.',
          skill: 'thievery',
          dc: 17,
          setFlagOnSuccess: 's3_milo_watch_tip',
          lootFound: {
            name: 'Spell Scroll (2nd-Rank Sound Body)',
            gpValue: 12,
            description: 'Tucked beside a wax-sealed note from Archivist Tessa Vane’s emergency kit.',
          },
          outcomes: {
            criticalSuccess:
              'Inside sits a crisp shift-change schedule for the Clockwork Quarter workshop plus an emergency Sound Body scroll!',
            success:
              'You slip open the hidden latch and recover shift timings for the Aspis foundry guards plus a handy scroll.',
            failure:
              'The box holds only a hurried chalk sketch of Transfer House Four’s pier pilings.',
          },
        },
      ],
      nextNodeId: 'node-s3-briefing',
      nextLabel: 'Report to Venture-Captain Valsin',
    },

    'node-s3-briefing': {
      id: 'node-s3-briefing',
      type: 'conversation',
      title: 'Raid Writ: Transfer House Four',
      location: 'Grand Lodge · Venture-Captain’s Study',
      backdropUrl: grandLodgeHero,
      npcId: 'npc-ambrus-valsin',
      introNarration:
        'Venture-Captain Ambrus Valsin stands behind a walnut desk spread with harbor charts of the Puddles. Beside him, Archivist Tessa Vane taps a scarlet wax pin onto Wharf Four.',
      startTurnId: 'turn-s3-open',
      turns: {
        'turn-s3-open': {
          id: 'turn-s3-open',
          speakerName: 'Venture-Captain Ambrus Valsin',
          speakerRole: 'Chamberlain of the Grand Lodge',
          text:
            '“Pathfinders. Thanks to your fieldwork at Siege Tower Seven and House Vaelen, we finally have the Aspis Consortium’s neck in a noose. Their pyrite-sealed shipping ledger sits inside Transfer House Four in the Puddles—and word says an Alkenstar syndicate overseer named Vexen plans to burn it before midnight tide. How are we playing this raid?”',
          isTopicHub: true,
          hubPrompt: 'Discuss operational angles with Valsin and Tessa, then finalize your raid approach.',
          options: [
            {
              id: 'opt-s3-valsin-bonds',
              label: 'Invoke the Puddles debt-ledger we turned over after House Vaelen (Request Watch Warrant)',
              topicTag: 'Continuity',
              requiresFlag: 's2_bonds_to_valsin',
              stayOnTurn: true,
              setsFlag: 's3_watch_warrant',
              outcomes: {
                success:
                  'Valsin produces a stamped Harbor Watch writ with a grim smile. “Already signed. Watch lanterns will pin their river boats down—giving you clean Initiative on the pier!”',
              },
            },
            {
              id: 'opt-s3-valsin-burned',
              label: 'Acknowledge we burned the debt-bonds—ask how Puddles dockfolk are reacting',
              topicTag: 'Continuity',
              requiresFlag: 's2_bonds_burned',
              stayOnTurn: true,
              setsFlag: 's3_guard_bribed',
              outcomes: {
                success:
                  'Valsin exhales through his nose, then chuckles softly. “Without those bonds, the Watch won’t touch Transfer House Four—but half the Puddles dockhands owe you a favor. One already promised to unlatch the warehouse rear shutter tonight.”',
              },
            },
            {
              id: 'opt-s3-valsin-korvyn',
              label: 'Ask what Factor Korvyn revealed under Lodge questioning',
              topicTag: 'Intel',
              requiresFlag: 'choice:s1_korvyn_fate:society',
              stayOnTurn: true,
              setsFlag: 's3_foundry_blueprints',
              outcomes: {
                success:
                  '“Korvyn cracked when we showed him the split-astrolabe rubbings,” Valsin murmurs. “He sketched the seam weaknesses on Vexen’s Alkenstar clockwork guards—your squad can bypass their armored plating.”',
              },
            },
            {
              id: 'opt-s3-valsin-diplomacy',
              label: 'Press Valsin for a Harbor Watch contingency warrant anyway (Diplomacy DC 18)',
              topicTag: 'Tactics',
              skill: 'diplomacy',
              dc: 18,
              stayOnTurn: true,
              setsFlag: 's3_watch_warrant',
              outcomes: {
                criticalSuccess:
                  'Your crisp operational briefing convinces Valsin to call in a personal marker with the Puddles Watch—securing signal-flare cover for your pier approach!',
                success:
                  'Valsin pens a quick sealed harbor writ that will rattle Aspis lookouts once the raid begins.',
                failure:
                  '“The Watch won’t wade into the Puddles at midnight without signed extortion bonds,” Valsin says firmly. “You’ll have to rely on Pathfinder steel and street smarts.”',
              },
            },
            {
              id: 'opt-s3-valsin-deploy',
              label: '“We have our orders. Let’s work the Clockwork Quarter and Puddles leads before striking Wharf Four.”',
              tone: 'Decisive',
              concludesConversation: true,
              choice: {
                id: 's3_raid_doctrine',
                value: 'methodical_prep',
                summary: 'Committed to cutting off Vexen’s foundry support and couriers before breaching Transfer House Four.',
                scope: 'party',
                traits: ['tactical', 'thorough'],
              },
              outcomes: {
                success:
                  'Valsin claps a heavy hand on the map table. “Work three solid leads before midnight tide, then take Transfer House Four—and bring me that ledger intact!”',
              },
            },
          ],
        },
      },
      returnNodeId: 'node-s3-puddles-hub',
      nextNodeId: 'node-s3-puddles-hub',
    },

    'node-s3-puddles-hub': {
      id: 'node-s3-puddles-hub',
      type: 'hub',
      title: 'Absalom Rain-Watch: Clockwork Quarter & Puddles',
      location: 'Absalom · Clockwork Quarter & The Puddles',
      backdropUrl: mapAbsalomDistrictsHub,
      narration:
        'You have four hours before midnight high tide lets Overseer Vexen’s barge slip out of the Puddles. Pursue at least 3 leads across the Clockwork Quarter, Grand Archive, and flooded Puddles wharves to strip away Vexen’s clockwork defenses, intercept his couriers, and map Transfer House Four before launching the pier assault.',
      maxTimeSegments: 4,
      minTimeSegmentsRequired: 3,
      climaxNodeId: 'node-s3-pier-ambush',
      climaxLabel: 'Launch the Midnight Assault on Transfer House Four',
      mapConfig: {
        mapImageUrl: mapAbsalomDistrictsHub,
        aspectRatio: '16 / 10',
        startXPct: 48,
        startYPct: 42,
        ambientHint: 'Select districts across Absalom to cut off the Aspis Consortium before raiding Wharf Four.',
        markers: [
          {
            id: 'mk-s3-lead-foundry',
            label: 'Pyrite Lens Foundry',
            subtitle: 'Clockwork Quarter · Combat',
            kind: 'hub_lead',
            xPct: 68,
            yPct: 30,
            hubLeadId: 'lead-s3-foundry',
            targetNodeId: 'node-s3-foundry-combat',
          },
          {
            id: 'mk-s3-lead-influence',
            label: 'Soggy Capstan Tavern',
            subtitle: 'Puddles Docks · Influence',
            kind: 'hub_lead',
            xPct: 26,
            yPct: 64,
            hubLeadId: 'lead-s3-influence',
            targetNodeId: 'node-s3-dock-influence',
          },
          {
            id: 'mk-s3-lead-chase',
            label: 'Sunken Canal Walkways',
            subtitle: 'Puddles Rooftops · Chase',
            kind: 'hub_lead',
            xPct: 46,
            yPct: 72,
            hubLeadId: 'lead-s3-chase',
            targetNodeId: 'node-s3-canal-chase',
          },
          {
            id: 'mk-s3-lead-archive',
            label: 'Archive Cipher Desk',
            subtitle: 'Grand Lodge · Investigation',
            kind: 'hub_lead',
            xPct: 36,
            yPct: 24,
            hubLeadId: 'lead-s3-archive',
            targetNodeId: 'node-s3-archive-cipher',
          },
          {
            id: 'mk-s3-climax-pier',
            label: 'Transfer House Four',
            subtitle: 'Midnight Pier Assault',
            kind: 'climax',
            xPct: 76,
            yPct: 74,
            targetNodeId: 'node-s3-pier-ambush',
          },
        ],
      },
      leads: [
        {
          id: 'lead-s3-foundry',
          title: 'Raid the Pyrite Lens Foundry',
          location: 'Clockwork Quarter · Foundry Alley',
          category: 'Optional Combat',
          description:
            'Hit the covert Alkenstar lens workshop supplying Vexen’s constructs—claim schematics that disable Vault Clockwork resistance plus a +1 Weapon Potency rune.',
          targetNodeId: 'node-s3-foundry-combat',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s3-influence',
          title: 'Turn the Dockfront Informants',
          location: 'The Puddles · Soggy Capstan Tavern',
          category: 'Influence',
          description:
            'Win over Quartermaster Breena and Puddles Barge-Pilot Oren to obtain Transfer House Four’s interior floorplan and unlatch the rear warehouse shutter.',
          targetNodeId: 'node-s3-dock-influence',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s3-chase',
          title: 'Intercept the Canal Pyrite Courier',
          location: 'The Puddles · Flooded Canals & Catwalks',
          category: 'Chase',
          description:
            'Run down an Aspis canal runner carrying Transfer House Four’s midnight warning flare before they reach the pier sentries.',
          targetNodeId: 'node-s3-canal-chase',
          timeCostSegments: 1,
        },
        {
          id: 'lead-s3-archive',
          title: 'Decode Vexen’s Pyrite Cipher',
          location: 'Grand Lodge · Scrolls Wing',
          category: 'Investigation',
          description:
            'Work with Archivist Tessa Vane and Master Kreighton Shaine to attune your Wayfinders against Vexen’s split-astrolabe wards and prepare counter-scrolls.',
          targetNodeId: 'node-s3-archive-cipher',
          timeCostSegments: 1,
        },
      ],
    },

    'node-s3-foundry-combat': {
      id: 'node-s3-foundry-combat',
      type: 'combat',
      title: 'Raid on the Pyrite Lens Foundry',
      location: 'Absalom · Clockwork Quarter Workshop',
      encounter: FOUNDRY_RAID_ENCOUNTER,
      victoryFlag: 's3_foundry_blueprints',
      victoryNarration:
        'Steam sighs from the felled Clockwork Enforcer’s ruptured pistons as the Smog-Ward Alchemist drops his last flask and bolts through a coal chute. Spread across the north workbench lie Vexen’s exact clockwork maintenance blueprints—marking the armor-plate release seams on every construct guarding Transfer House Four!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s3-puddles-hub',
    },

    'node-s3-dock-influence': {
      id: 'node-s3-dock-influence',
      type: 'influence',
      title: 'Parley at the Soggy Capstan',
      location: 'The Puddles · Dockside Taproom',
      backdropUrl: tavernCommonroomMap,
      narration:
        'Lantern smoke hangs thick over the crooked planks of the Soggy Capstan. Two locals know Transfer House Four inside out: Quartermaster Breena, who manages its cargo manifests, and Barge-Pilot Oren, who hates the Aspis Consortium’s extortion rackets. Discover their angles and earn their trust across 3 rounds!',
      totalRounds: 3,
      npcs: [
        {
          id: 'inf-s3-breena',
          name: 'Quartermaster Breena',
          role: 'Disgruntled Wharf Four Clerk',
          appearance: 'Sharp-eyed halfling woman with ink-stained cuffs and a brass tally-slate.',
          portraitUrl: NPC_GENERATED_PORTRAITS.quartermasterBreena,
          perceptionDC: 18,
          willDC: 19,
          discoverySkills: [
            {
              skill: 'society',
              dc: 17,
              reveals: 'Vexen docked three weeks of Breena’s dockside wages to cover "pyrite spoilage"—she wants payback and safe relocation.',
            },
            {
              skill: 'thievery',
              dc: 18,
              reveals: 'She keeps a rolled blueprint of Transfer House Four’s warehouse aisles tucked inside her coat.',
            },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 18, note: 'Promise Pathfinder witness protection and fair Archive clerical work.' },
            { skill: 'society', dc: 17, note: 'Expose how Vexen’s ledger fraud leaves her holding the legal blame.' },
            { skill: 'deception', dc: 19, note: 'Bluff that the Harbor Watch already has her name on a warrant.' },
          ],
          biases: ['Respects organized, law-minded agents who keep receipts.'],
          weaknesses: ['Terrified of being left behind when Vexen burns the warehouse.'],
          resistances: ['Shuts down immediately if threatened with violence (+2 DC to Intimidation).'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Transfer House Four Floorplan',
              rewardDescription:
                'Breena slips you the interior warehouse schematic—granting +2 circumstance bonus to Initiative during the Warehouse Breach.',
              setsFlag: 's3_floorplan_secured',
            },
            {
              points: 4,
              rewardTitle: 'Diobel Barge Manifest Copy',
              rewardDescription:
                'Breena names the coastal salvage brig "Gilded Barnacle" loading crates for Diobel’s oyster docks!',
              setsFlag: 's3_diobel_ship_named',
              noticesSeedId: 'seed-s3-diobel-brig',
            },
          ],
        },
        {
          id: 'inf-s3-oren',
          name: 'Barge-Pilot Oren',
          role: 'Puddles Night Ferryman',
          appearance: 'Broad-shouldered human boatman in waxed oilskin carrying a heavy iron boat-hook.',
          portraitUrl: NPC_GENERATED_PORTRAITS.bargePilotOren,
          perceptionDC: 17,
          willDC: 18,
          discoverySkills: [
            {
              skill: 'athletics',
              dc: 17,
              reveals: 'Oren respects tough riverfolk who aren’t afraid of a brawl or rising floodwater.',
            },
            {
              skill: 'intimidation',
              dc: 18,
              reveals: 'Aspis bruisers smashed his brother’s skiff last month—he wants a chance to stick it to them.',
            },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 18, note: 'Appeal to Puddles solidarity against Consortium thugs.' },
            { skill: 'athletics', dc: 17, note: 'Trade dockside seamanship stories and show steady hands.' },
            { skill: 'intimidation', dc: 18, note: 'Assure him the Aspis enforcers won’t be walking back down Wharf Four.' },
          ],
          biases: ['Instant respect for Pathfinders who burned extortion bonds or fought for Puddles folk.'],
          weaknesses: ['Loves seeing arrogant Alkenstar overseers humiliated.'],
          resistances: ['Distrusts gilded noble airs.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Unlatched Rear Shutter',
              rewardDescription:
                'Oren rows silently beneath the pilings and unhooks the warehouse rear shutter—catching the Lower Warehouse defenders Off-Guard in Round 1!',
              setsFlag: 's3_guard_bribed',
            },
            {
              points: 4,
              rewardTitle: 'Harbor Smuggler’s Emergency Scroll',
              rewardDescription:
                'Oren passes along a waxed map tube holding harbor routes and confirms Vexen’s Alkenstar financier.',
              setsFlag: 's3_alkenstar_broker_traced',
              noticesSeedId: 'seed-s3-alkenstar-broker',
            },
          ],
        },
      ],
      nextNodeId: 'node-s3-puddles-hub',
    },

    'node-s3-canal-chase': {
      id: 'node-s3-canal-chase',
      type: 'chase',
      title: 'Canal-Top Pursuit: The Pyrite Runner',
      location: 'The Puddles · Sunken Bridges & Rain-Slick Roofs',
      backdropUrl: chaseAlleyArt,
      narration:
        'A lantern flares emerald along Sunken Canal Row—an Aspis courier with a brass whistle and sealed dispatch satchel has spotted your squad and is sprinting across the rotting plank walkways toward Transfer House Four! Cut them off across 4 obstacles before they alert the pier pickets!',
      quarryName: 'Aspis Canal Runner',
      maxRounds: 5,
      quarryLeadStart: 1,
      obstacles: [
        {
          id: 'obs-s3-1',
          stageNumber: 1,
          title: 'Collapsed Flood-Bridge',
          description: 'A sagging wooden footbridge groans over waist-deep brackish canal water.',
          chasePointsRequired: 4,
          approaches: [
            {
              id: 'app-s3-1a',
              label: 'Vault the broken timber span (Athletics DC 18)',
              skill: 'athletics',
              dc: 18,
              flavor: 'Launch across the six-foot gap onto wet cedar beams.',
            },
            {
              id: 'app-s3-1b',
              label: 'Sprint across the narrow iron railing (Acrobatics DC 18)',
              skill: 'acrobatics',
              dc: 18,
              flavor: 'Balance cleanly along the slick rail above the dark water.',
            },
            {
              id: 'app-s3-1c',
              label: 'Spot a moored skiff shortcut (Survival DC 17)',
              skill: 'survival',
              dc: 17,
              flavor: 'Hop across two tied river punts to cut the corner.',
            },
          ],
        },
        {
          id: 'obs-s3-2',
          stageNumber: 2,
          title: 'Overturned Oil-Drum Barricade',
          description: 'The runner kicks loose three barrels of lamp oil across a narrow alley ramp!',
          chasePointsRequired: 4,
          approaches: [
            {
              id: 'app-s3-2a',
              label: 'Slide through the oil spray without losing footing (Acrobatics DC 18)',
              skill: 'acrobatics',
              dc: 18,
              flavor: 'Duck beneath a rolling drum and spring back into stride.',
            },
            {
              id: 'app-s3-2b',
              label: 'Heave a crate to divert the slick (Athletics DC 18)',
              skill: 'athletics',
              dc: 18,
              flavor: 'Shove heavy timber aside to open a dry lane for the whole squad.',
            },
            {
              id: 'app-s3-2c',
              label: 'Trigger a rain-drain grate to wash the lane (Crafting DC 17)',
              skill: 'crafting',
              dc: 17,
              flavor: 'Kick open the storm sluice latch to flush the slick oil away.',
            },
          ],
        },
        {
          id: 'obs-s3-3',
          stageNumber: 3,
          title: 'Crowded Night-Fish Market',
          description: 'Late-shift eel-mongers pack the lantern-lit causeway with baskets and handcarts.',
          chasePointsRequired: 4,
          approaches: [
            {
              id: 'app-s3-3a',
              label: 'Call out "Pathfinder Society—clear the lane!" (Diplomacy DC 18)',
              skill: 'diplomacy',
              dc: 18,
              flavor: 'Friendly dockfolk part instantly to let your squad thunder through.',
            },
            {
              id: 'app-s3-3b',
              label: 'Bark a sharp warning to scatter the crowd (Intimidation DC 18)',
              skill: 'intimidation',
              dc: 18,
              flavor: 'Merchants yank their carts aside as you storm past.',
            },
            {
              id: 'app-s3-3c',
              label: 'Weave silently along the awning ledges (Stealth DC 18)',
              skill: 'stealth',
              dc: 18,
              flavor: 'Slip past the bustle along the wet canvas overhangs.',
            },
          ],
        },
        {
          id: 'obs-s3-4',
          stageNumber: 4,
          title: 'Wharf Four Signal Arch',
          description: 'The courier grabs a signal rope beside the wharf gate—one tug will wake the whole pier!',
          chasePointsRequired: 4,
          approaches: [
            {
              id: 'app-s3-4a',
              label: 'Tackle the runner off the rope (Athletics DC 19)',
              skill: 'athletics',
              dc: 19,
              flavor: 'Bring the courier down hard on the wet planks before the bell rings.',
            },
            {
              id: 'app-s3-4b',
              label: 'Sever the bell-cord mid-stride (Thievery DC 18)',
              skill: 'thievery',
              dc: 18,
              flavor: 'Slice the taut hemp cord cleanly as the runner yanks empty air.',
            },
            {
              id: 'app-s3-4c',
              label: 'Snare the courier’s boots with a quick cantrip (Arcana DC 18)',
              skill: 'arcana',
              dc: 18,
              flavor: 'An arcane pulse trips the courier flat into a puddle.',
            },
          ],
        },
      ],
      winFlag: 's3_courier_caught',
      loseFlag: 's3_courier_escaped',
      winSummary:
        'You pin the panting Aspis runner beneath the signal arch before a single flare rises! Their waterproof satchel yields Wharf Four’s watchword—leaving the pier pickets completely Off-Guard when you strike!',
      loseSummary:
        'The courier yanks the brass whistle and vanishes into a storm drain—warning Wharf Four’s pier guards that Pathfinders are in the Puddles, though you still pinpointed their exact pier approach.',
      nextNodeId: 'node-s3-puddles-hub',
    },

    'node-s3-archive-cipher': {
      id: 'node-s3-archive-cipher',
      type: 'exploration',
      title: 'Scrolls Wing: Cracking the Pyrite Cipher',
      location: 'Grand Lodge · Scrolls Wing & Archive Reading Room',
      backdropUrl: grandLodgeHero,
      narration:
        'Archivist Tessa Vane and Master Kreighton Shaine have laid out Vaelen’s astrolabe rubbings beside a cracked sample of Alkenstar pyrite wax. Work through at least two research stations to tune your Wayfinders against Overseer Vexen’s vault wards and requisition protective scrolls.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Complete at least 2 Archive research stations before returning to the Puddles.',
      hotspots: [
        {"id":"hs-s3-medicine","label":"Examine the smog injury reports","description":"Examine the smog injury reports","skill":"medicine","dc":17,"setFlagOnSuccess":"s3_smoke_diagnosed","outcomes":{"success":"The injuries confirm repeated alchemical exposure rather than disease.","failure":"The reports lack detail."}},
        {
          id: 'hs-s3-arch-frequency',
          label: 'Triangulate Vexen’s Split-Astrolabe Tone',
          description: 'Harmonize your Wayfinder compass needles against Vaelen’s First Age rubbings.',
          skill: 'arcana',
          dc: 18,
          setFlagOnSuccess: 's3_vault_cipher_known',
          outcomes: {
            criticalSuccess:
              'Your Wayfinders hum in perfect counter-resonance! When Vexen activates his split-astrolabe inside Transfer House Four, the feedback will catch his whole squad Off-Guard!',
            success:
              'You lock in the harmonic counter-tone, priming your Wayfinders to disrupt Vexen’s vault defenses.',
            failure:
              'The crystal needles waver in the rain-damp air, offering only partial harmonic readings.',
          },
        },
        {
          id: 'hs-s3-arch-scrolls',
          label: 'Requisition Anti-Alchemical Counter-Scrolls',
          description: 'Catalog Tessa’s Scrolls Wing stock for spells countering Alkenstar fire and black-powder blasts.',
          skill: 'occultism',
          dc: 17,
          lootFound: {
            name: 'Scroll of 2nd-Rank Resist Energy',
            gpValue: 12,
            description: 'Grants resistance 5 against fire, electricity, or another chosen energy type for 10 minutes.',
          },
          outcomes: {
            criticalSuccess:
              'Tessa beams and hands over a crisp 2nd-rank Resist Energy scroll calibrated for fire and lightning!',
            success:
              'You locate and sign out a Scroll of 2nd-Rank Resist Energy for the upcoming raid.',
            failure:
              'The shelves are picked thin after recent confirmations, though Tessa shares fire-safety drills.',
          },
        },
        {
          id: 'hs-s3-arch-diobel',
          alternateLore: { names: ["Sailing","Diobel","Absalom"], dc: 16 },
          label: 'Cross-Reference Coastal Tide Tables',
          description: 'Match the harbor tonnage in Korvyn’s manifests against western Kortos shipping schedules.',
          skill: 'society',
          dc: 18,
          setFlagOnSuccess: 's3_diobel_ship_named',
          noticesSeedId: 'seed-s3-diobel-brig',
          outcomes: {
            criticalSuccess:
              'Only one shallow-draft salvage brig fits the hull tonnage: the "Gilded Barnacle", registered out of Diobel’s oyster docks!',
            success:
              'You narrow the outbound salvage freighter to a Diobel-flagged vessel named the "Gilded Barnacle".',
            failure:
              'Dozens of coasters ply the Kortos Strait; you will need Vexen’s intact ledger to name the ship.',
          },
        },
      ],
      returnNodeId: 'node-s3-puddles-hub',
      nextNodeId: 'node-s3-puddles-hub',
      nextLabel: 'Return to Absalom Rain-Watch',
    },

    'node-s3-pier-ambush': {
      id: 'node-s3-pier-ambush',
      type: 'combat',
      title: 'Nightfall Ambush on Smuggler’s Pier',
      location: 'The Puddles · Transfer House Four Pier',
      encounter: PIER_AMBUSH_ENCOUNTER,
      victoryFlag: 's3_pier_cleared',
      victoryNarration:
        'The rain washes crimson off the slick wharf planks as the last pier lookout drops his crossbow and splashes into the harbor channel. Above the loading crane, flickering orange light spills through Transfer House Four’s barred upper windows—Overseer Vexen is already burning papers inside!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s3-bonded-yard',
    },

    'node-s3-bonded-yard': {
      id: 'node-s3-bonded-yard',
      type: 'combat',
      title: 'Bonded Yard: Break the Evidence Lockup',
      location: 'The Puddles · Bonded freight enclosure',
      encounter: BONDED_YARD_ENCOUNTER,
      victoryFlag: 's3_bonded_witnesses_freed',
      victoryNarration: 'The guards yield and the lockup opens. Two freight clerks flee to the harbor watch carrying the duplicate cargo seals. The clerks confirm that the main ledger is still in Vexen’s office; head straight there before he destroys it.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s3-transfer-approach',
    },
    'node-s3-transfer-approach': {
      id: 'node-s3-transfer-approach',
      type: 'exploration',
      title: 'Transfer House Four: Breaching the Pyrite Seal Ward',
      location: 'The Puddles · Transfer House Four Exterior',
      backdropUrl: puddlesTransferMap,
      narration:
        'Heavy iron bolts bar Transfer House Four’s main cargo doors, and a glowing pyrite-chalk resonance ward crackles across the lintel. Disable the alarm trap or find a clean breach point before storming the lower cargo floor!',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Inspect at least 2 entry points or wards before breaching the cargo floor.',
      hotspots: [
        {"id":"hs-s3-water-breathing","label":"Use Water Breathing to enter through a submerged maintenance passage","description":"A short submerged passage has a solid floor and fixed handrails; it requires breathing underwater, not a Swim speed. The party returns to air well before the spell expires.","utilitySpell":{"names":["Water Breathing"],"minRank":2,"maxTargets":5,"minutes":10},"exclusiveGroup":"s3-entry","setFlagOnSuccess":"s3_warehouse_bypassed","outcomes":{"success":"The four agents breathe underwater and follow the calm, walkable maintenance passage to the vault corridor in under ten minutes."}},
        {"id":"hs-s3-surrender","exclusiveGroup":"s3-entry","label":"Offer the warehouse crew safe surrender","description":"Offer the warehouse crew safe surrender","skill":"diplomacy","dc":19,"setFlagOnSuccess":"s3_warehouse_bypassed","outcomes":{"success":"The frightened workers stand down in exchange for lawful treatment and open the inner passage.","failure":"The captain refuses to stand down."}},
        {"id":"hs-s3-infiltrate","exclusiveGroup":"s3-entry","label":"Slip through the service catwalk","description":"Slip through the service catwalk","skill":"stealth","dc":19,"setFlagOnSuccess":"s3_warehouse_bypassed","outcomes":{"success":"A concealed catwalk takes the squad directly to the vault corridor.","failure":"A loose rung alerts the cargo watch."}},
        {"id":"hs-s3-undercover","exclusiveGroup":"s3-entry","label":"Enter under a false freight identity","description":"Enter under a false freight identity","skill":"deception","dc":18,"setFlagOnSuccess":"s3_warehouse_bypassed","outcomes":{"success":"Your cover passes the clerk’s scrutiny; the crew admits you to the inner service corridor.","failure":"The clerk calls for the captain."}},
        {
          id: 'hs-s3-pyrite-ward',
          label: 'Disarm the Pyrite Resonance Alarm Ward',
          description: 'Trace the copper-and-pyrite glyph etched above the southern cargo doors before it blasts the breach team.',
          skill: 'thievery',
          dc: 19,
          setFlagOnSuccess: 's3_ward_disarmed',
          outcomes: {
            criticalSuccess:
              'With surgeon-steady fingers you scrape out the anchor rune—neutralizing the pyrite ward completely without a spark!',
            success:
              'You sever the resonance circuit cleanly, silencing the alarm glyph.',
            failure:
              'The glyph pops with a sharp blue crackle—alerting the lower guards, though the ward burns itself out harmlessly.',
          },
        },
        {
          id: 'hs-s3-crane-manifest',
          label: 'Inspect the Loading Crane Freight Crate',
          description: 'Pry open a crate dangling beneath the timber dock crane stamped with a northbound Cairnlands seal.',
          skill: 'crafting',
          dc: 18,
          setFlagOnSuccess: 's3_cairnlands_stakes_spotted',
          noticesSeedId: 'seed-s3-cairnlands-stakes',
          lootFound: {
            name: 'Pyrite-Cased Field Compass (15 gp)',
            gpValue: 15,
            description: 'Calibrated brass survey instrument marked with coordinates along the Northern Cairnlands Watch-Road.',
          },
          outcomes: {
            criticalSuccess:
              'Inside sit spare brass survey brackets, a calibrated field compass, and exact mileage markers pointing up the Northern Watch-Road!',
            success:
              'You pull out a calibrated brass compass and a freight tag confirming Aspis survey teams are active in the Cairnlands.',
            failure:
              'The crate is packed tight with straw and iron ballast, yielding only a smudged northbound wax seal.',
          },
        },
        {
          id: 'hs-s3-window-peek',
          label: 'Scout the Cargo Floor Through the Wet Shutters',
          description: 'Peer through the warped oak louvers to mark where the Transfer Captain and Arcanist are positioned.',
          skill: 'stealth',
          dc: 18,
          setFlagOnSuccess: 's3_floorplan_secured',
          outcomes: {
            criticalSuccess:
              'You mark every barrel, sightline, and spellcaster position inside—guaranteeing crisp Initiative when you kick the door in!',
            success:
              'You spot the Transfer Captain pacing beside the stairs and an arcanist perched near the iron vault.',
            failure:
              'Rain-streaked glass hides the interior; you can only hear heavy boots on damp boards.',
          },
        },
      ],
      nextNodeId: 'node-s3-warehouse-breach',
      nextLabel: 'Breach Transfer House Four (Severe Combat)',
    },

    'node-s3-warehouse-breach': {
      id: 'node-s3-warehouse-breach',
      type: 'combat',
      title: 'Breaching Transfer House Four',
      location: 'The Puddles · Transfer House Four Cargo Floor',
      encounter: WAREHOUSE_BREACH_ENCOUNTER,
      victoryFlag: 's3_warehouse_cleared',
      victoryNarration:
        'The Transfer Captain’s boarding saber clatters across the wet floorboards and the Ledger Arcanist yields with hands raised. Upstairs, thick black smoke curls from behind the curved mezzanine rail—and a heavy metallic clank echoes as Overseer Vexen activates his Vault Clockwork Warden!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s3-vault-climax',
    },

    'node-s3-vault-climax': {
      id: 'node-s3-vault-climax',
      type: 'combat',
      title: 'Climax: The Alkenstar Ledger Vault',
      location: 'The Puddles · Factor’s Brazier Office & Iron Vault',
      encounter: VAULT_CLIMAX_ENCOUNTER,
      victoryFlag: 's3_vault_climax_won',
      victoryNarration:
        'The Vault Clockwork Warden collapses in a shower of blue sparks and Split-Astrolabe Overseer Vexen drops to one knee beside the glowing brazier, his brass mask cracked down the cheek. Half-charred but still bound in oiled leather, the thick Alkenstar Ledger lies inches from the coals!',
      noticesSeedOnVictoryId: 'seed-s3-alkenstar-broker',
      allowPostCombatRecovery: false,
      nextNodeId: 'node-s3-ledger-parley',
    },

    'node-s3-ledger-parley': {
      id: 'node-s3-ledger-parley',
      type: 'conversation',
      title: 'Ash & Pyrite: The Alkenstar Ledger',
      location: 'The Puddles · Factor’s Office',
      backdropUrl: puddlesTransferMap,
      npcId: 's3-overseer-vexen',
      introNarration:
        'You kick the bronze brazier clear and snatch the iron-clasped Alkenstar Ledger out of the embers. Overseer Vexen wipes soot from his cracked mask and stares up with cold amusement.',
      startTurnId: 'turn-s3-vexen-1',
      turns: {
        'turn-s3-vexen-1': {
          id: 'turn-s3-vexen-1',
          speakerName: 'Split-Astrolabe Overseer Vexen',
          speakerRole: 'Alkenstar Syndicate Broker',
          text:
            '“Go ahead—clutch your precious shipping ledger, Pathfinders. By sunrise the ‘Gilded Barnacle’ will already be past Diobel’s breakwater, and our brass stakes in the Cairnlands are already humming! You are chasing sparks while the furnace is already lit in Alkenstar.”',
          options: [
            {
              id: 'opt-s3-vexen-interrogate',
              label: 'Press Vexen on the Cairnlands brass stakes and Diobel salvage ship (Intimidation DC 19)',
              tone: 'Stern',
              skill: 'intimidation',
              dc: 19,
              setsFlag: 's3_cairnlands_stakes_spotted',
              noticesSeedId: 'seed-s3-cairnlands-stakes',
              outcomes: {
                criticalSuccess:
                  'Vexen flinches under your steel gaze and spills both coordinates: a corrupted pack of siege-hounds guarding brass stakes along the Northern Watch-Road, and the salvage brig "Gilded Barnacle" anchored off Diobel!',
                success:
                  'Vexen snarls that the Cairnlands stakes are already ringing Absalom’s northern road under siege-hound guard.',
                failure:
                  'Vexen merely laughs behind his cracked mask—though the charred ledger pages in your hands confirm his boast.',
              },
              nextTurnId: 'turn-s3-vexen-fate',
            },
            {
              id: 'opt-s3-vexen-cipher',
              label: 'Compare Vexen’s cracked astrolabe prism against Vaelen’s rubbings (Arcana DC 19)',
              tone: 'Scholarly',
              skill: 'arcana',
              dc: 19,
              setsFlag: 's3_diobel_ship_named',
              noticesSeedId: 'seed-s3-diobel-brig',
              outcomes: {
                criticalSuccess:
                  'The prism’s etched focal length matches a cracked tuning lens logged aboard the "Gilded Barnacle" bound for Diobel—and points to an entire harmonic ring around Absalom!',
                success:
                  'You confirm the prism was cut in Alkenstar to resonate with First Age Azlanti spires across the Isle of Kortos.',
                failure:
                  'The prism’s glow fades to dull quartz, leaving its deeper math for Kreighton Shaine to unpack.',
              },
              nextTurnId: 'turn-s3-vexen-fate',
            },
          ],
        },
        'turn-s3-vexen-fate': {
          id: 'turn-s3-vexen-fate',
          speakerName: 'Split-Astrolabe Overseer Vexen',
          speakerRole: 'Alkenstar Syndicate Broker',
          text:
            'Outside, the Harbor Watch’s signal horns sound along the Puddles seawall. You hold both the intact Alkenstar Ledger and the syndicate’s Absalom broker. Decide Vexen’s fate and secure the evidence.',
          options: [
            {
              id: 'opt-s3-capture-society',
              label: 'Bind Vexen in iron and haul him quietly to Venture-Captain Valsin beneath Skyreach',
              tone: 'Pathfinder Protocol',
              setsFlag: 's3_vexen_captured',
              choice: {
                id: 's3_vexen_disposition',
                value: 'lodge_custody',
                summary: 'Brought Split-Astrolabe Overseer Vexen and the intact Alkenstar Ledger directly to Grand Lodge custody.',
                scope: 'party',
                traits: ['disciplined', 'loyal'],
                dmHook: 'Valsin extracts Alkenstar Gunworks syndicate names before Act III.',
              },
              outcomes: {
                success:
                  'You snap manacles onto Vexen and secure the Alkenstar Ledger inside a waterproof oilskin satchel before Valsin’s carriage arrives.',
              },
              nextTurnId: 'turn-s3-ledger-close',
            },
            {
              id: 'opt-s3-capture-watch',
              label: 'Turn Vexen over to the Absalom Harbor Watch publicly while keeping the Alkenstar Ledger for the Lodge',
              tone: 'Civic',
              setsFlag: 's3_vexen_to_watch',
              choice: {
                id: 's3_vexen_disposition',
                value: 'harbor_watch',
                summary: 'Delivered Overseer Vexen to Absalom’s Harbor Watch in full view of the Puddles while safeguarding the ledger for the Grand Archive.',
                scope: 'party',
                traits: ['lawful', 'public'],
                dmHook: 'Earns lasting goodwill with Absalom’s Harbor Watch and Puddles dockfolk.',
              },
              outcomes: {
                success:
                  'The Harbor Watch sergeant salutes sharply as Vexen is marched down Wharf Four in irons—while the precious Alkenstar Ledger stays safely in Pathfinder hands.',
              },
              nextTurnId: 'turn-s3-ledger-close',
            },
            {
              id: 'opt-s3-ledger-copy',
              label: 'Copy the Alkenstar bank accounts for Tessa first so neither the Aspis nor bureaucrats can bury the trail',
              tone: 'Shrewd',
              setsFlag: 's3_ledger_intact',
              choice: {
                id: 's3_vexen_disposition',
                value: 'archive_copy_first',
                summary: 'Safeguarded an encrypted Archive copy of the Alkenstar Ledger before handing Vexen into custody.',
                scope: 'party',
                traits: ['shrewd', 'cautious'],
                dmHook: 'Grand Archive retains unredacted Alkenstar financial records for Act III.',
              },
              outcomes: {
                success:
                  'You transcribe the ledger’s key shipping columns and Alkenstar credit marks before binding Vexen for Valsin’s escort.',
              },
              nextTurnId: 'turn-s3-ledger-close',
            },
          ],
        },
        'turn-s3-ledger-close': {
          id: 'turn-s3-ledger-close',
          speakerName: 'Archivist Tessa Vane',
          speakerRole: 'Grand Archive Liaison',
          text:
            'Tessa hurries onto the rain-washed dock beside Valsin’s carriage, eyes wide as she flips through the scorched ledger pages. “You actually saved it! Look—Diobel, Alkenstar, and… wait. Six brass survey stakes were just shipped north up the Cairnlands Watch-Road! Come back to the Lodge—you’ve earned a warm hearth tonight.”',
          options: [
            {
              id: 'opt-s3-to-downtime',
              label: 'Return to the Grand Lodge with the Alkenstar Ledger',
              setsFlag: 's3_ledger_intact',
              concludesConversation: true,
              outcomes: {
                success:
                  'Dawn breaks silver over the Puddles as your carriage rolls back through the Foreign Quarter toward the Grand Lodge.',
              },
            },
          ],
        },
      },
      returnNodeId: 'node-s3-evidence-preservation',
      nextNodeId: 'node-s3-evidence-preservation',
    },

    'node-s3-evidence-preservation': {
      id: 'node-s3-evidence-preservation',
      type: 'exploration',
      title: 'Recover the Carbon Copies',
      location: 'The Puddles · Seized records room',
      backdropUrl: puddlesBondedYardMap,
      narration: 'Vexen is secured, but soaked carbon copies and damaged seals threaten the case against his buyers. Examine at least two independent evidence sources. A failed examination leaves the testimony incomplete rather than stopping the expedition.',
      minHotspotsRequired: 2,
      hotspots: [
        { id: 'hs-s3-copy-ink', label: 'Recover water-damaged writing', description: 'Separate wet pages without losing the ink impression.', skill: 'crafting', dc: 18, setFlagOnSuccess: 's3_ledger_intact', outcomes: { success: 'The copies reinforce the intact parts of the ledger.', failure: 'The duplicate ink runs; Vexen’s original still survives.' } },
        { id: 'hs-s3-copy-marks', label: 'Authenticate the freight stamps', description: 'Compare the dates and shipping offices.', skill: 'society', dc: 18, alternateLore: {names:['Accounting','Mercantile','Sailing'],dc:16}, setFlagOnSuccess: 's3_diobel_ship_named', outcomes: { success: 'The stamps identify the Gilded Barnacle independently of Vexen.', failure: 'The stamps are too blurred to read.' } },
        { id: 'hs-s3-copy-ward', label: 'Trace the occult countermark', description: 'The margins contain a cipher hidden in harmonic symbols.', skill: 'occultism', dc: 18, setFlagOnSuccess: 's3_alkenstar_broker_traced', outcomes: { success: 'The cipher identifies the Alkenstar intermediary.', failure: 'The mark remains ambiguous.' } },
        { id: 'hs-s3-copy-medicine', label: 'Record the rescued clerk’s injuries', description: 'Document the chemical exposure without making the witness relive it.', skill: 'medicine', dc: 17, setFlagOnSuccess: 's3_witness_care', outcomes: { success: 'A clean medical record corroborates the witnesses’ account.', failure: 'The injuries need examination at the Lodge.' } },
      ],
      nextNodeId: 'node-s3-witness-hearing',
      nextLabel: 'Present the evidence to the harbor watch',
    },
    'node-s3-witness-hearing': {
      id: 'node-s3-witness-hearing',
      type: 'influence',
      title: 'The Case Against Transfer House Four',
      location: 'The Puddles · Harbor watch office',
      backdropUrl: puddlesBondedYardMap,
      narration: 'The rescued freight clerks fear Consortium retaliation, and the harbor watch refuses to act on an uncorroborated ledger. Use three rounds to establish witness protection and corroborate the seized documents. The Archive receives the ledger regardless; success decides how much independent backing survives the raid.',
      totalRounds: 3,
      npcs: [
        { id:'inf-s3-watch-clerk', name:'Harbor Watch Clerk Sela Marr', role:'Evidence registrar', appearance:'A tired watch clerk with a waterproof docket and ink-stained hands.', portraitUrl:NPC_GENERATED_PORTRAITS.watchClerkSela, perceptionDC:18, willDC:18,
          discoverySkills:[{skill:'society',dc:17,reveals:'Sela needs corroboration rather than a confession.'},{skill:'occultism',dc:18,reveals:'She fears the seals have been magically altered.'}],
          influenceSkills:[{skill:'society',dc:18,note:'Lay out a chain of evidence.'},{skill:'crafting',dc:18,note:'Demonstrate seal authenticity.'},{skill:'occultism',dc:18,note:'Explain the hidden countermark.'}],
          biases:['Values records that can be independently verified.'],weaknesses:['Wants to prevent a second cover-up.'],resistances:['Distrusts threats and unsupported claims.'],
          thresholds:[{points:2,rewardTitle:'Verified freight records',rewardDescription:'The watch authenticates the Diobel manifest and hands over a certified copy.',setsFlag:'s3_diobel_ship_named'},{points:4,rewardTitle:'Archive-backed case',rewardDescription:'The watch independently confirms the Alkenstar broker’s trail.',setsFlag:'s3_alkenstar_broker_traced'}]},
        { id:'inf-s3-freed-clerk', name:'Marek Pell', role:'Rescued freight clerk', appearance:'A pale dock worker clutching a wrapped hand.', portraitUrl:NPC_GENERATED_PORTRAITS.freightClerkMarek, perceptionDC:17, willDC:18,
          discoverySkills:[{skill:'medicine',dc:17,reveals:'Marek worries that his injured hand will leave him without work.'},{skill:'diplomacy',dc:18,reveals:'His family is afraid of reprisals.'}],
          influenceSkills:[{skill:'medicine',dc:17,note:'Treat the injury and explain the follow-up care.'},{skill:'diplomacy',dc:18,note:'Arrange secure relocation through the Lodge.'},{skill:'performance',dc:19,note:'Rehearse a calm, clear testimony with Marek.'}],
          biases:['Trusts people who protect workers first.'],weaknesses:['Needs credible reassurance for his family.'],resistances:['Refuses intimidation.'],
          thresholds:[{points:2,rewardTitle:'Protected witness',rewardDescription:'Marek agrees to testify under Society protection.',setsFlag:'s3_witness_protected'},{points:4,rewardTitle:'Survey freight identified',rewardDescription:'Marek confirms the northbound survey-stake shipments.',setsFlag:'s3_cairnlands_stakes_spotted'}]},
      ],
      nextNodeId: 'node-s3-downtime',
    },
    'node-s3-downtime': {
      id: 'node-s3-downtime',
      type: 'downtime',
      title: 'Grand Lodge Evening: Decoding the Pyrite Trail',
      location: 'Absalom · Grand Lodge of the Pathfinder Society',
      backdropUrl: grandLodgeHero,
      narration:
        'With Transfer House Four shuttered and the Alkenstar Ledger drying beside Skyreach’s hearths, your squad has a quiet evening to share a cup of spiced cider and reflect with the allies who helped crack Absalom’s Aspis ring.',
      nextNodeId: 'node-s3-debrief',
      nextLabel: 'Conclude Session 3 Debrief',
      vignettes: [
        {
          id: 'vig-s3-valsin',
          title: 'Iron & Ink in the War Room',
          npcId: 'npc-ambrus-valsin',
          npcName: 'Venture-Captain Ambrus Valsin',
          npcRole: 'Chamberlain of the Grand Lodge',
          location: 'Skyreach War Room',
          setup:
            'Ambrus Valsin pours two fingers of Chelish brandy beside the scorched Alkenstar Ledger, eyeing the bronze Aspis seals stacked in his evidence tray.',
          prompt:
            '“Three operations in Absalom, and you’ve dismantled an Aspis transfer house without losing a single agent. This conspiracy reaches all the way to Diobel and Alkenstar. Tell me plainly—are you ready to step out beyond Absalom’s walls?”',
          responses: [
            {
              id: 'dt-s3-valsin-ready',
              label: '“Point us at the road or the harbor, Captain—we finish what we start.”',
              tone: 'Resolute',
              reply:
                'Valsin raises his glass in quiet salute. “Good. Clear out Dalen’s Cairnlands survey problem first, then I’m signing your travel writs for Diobel.”',
              choice: {
                id: 's3_dt_valsin',
                value: 'ready_for_world',
                scope: 'character',
                summary: '{pc} pledged to follow the Starstone conspiracy beyond Absalom wherever it leads.',
                traits: ['resolute', 'bold'],
              },
            },
            {
              id: 'dt-s3-valsin-cautious',
              label: '“We’ll go—once every local stake in the Cairnlands is pulled up by the root.”',
              tone: 'Measured',
              reply:
                '“Spoken like a veteran,” Valsin nods. “Scout Dalen Korr already sent word from the Northern Watch-Road—he’ll need steady hands.”',
              choice: {
                id: 's3_dt_valsin',
                value: 'secure_home_first',
                scope: 'character',
                summary: '{pc} insisted on uprooting the Cairnlands brass stakes before departing Absalom.',
                traits: ['measured', 'protective'],
              },
            },
          ],
        },
        {
          id: 'vig-s3-dalen',
          title: 'Boots Muddy from the North Road',
          npcId: 'npc-dalen',
          npcName: 'Scout Dalen Korr',
          npcRole: 'Horizon Hunters Pathfinder',
          location: 'Grand Lodge Stables',
          setup:
            'Dalen Korr wipes road-grit off a notched shortbow, a grim expression crossing his face as he reads your copy of the Cairnlands freight bill.',
          prompt:
            '“Six brass survey stakes hauled past the Bonekeep turnoff… that explains why clockwork hounds tore up a pilgrim wagon at dusk yesterday. You’re coming up the Northern Watch-Road with me next, right?”',
          responses: [
            {
              id: 'dt-s3-dalen-in',
              label: '“Pack extra rations, Dalen—we ride north after three days’ preparations.”',
              tone: 'Loyal',
              reply:
                'Dalen’s tense shoulders drop into a grateful grin. “Knew I could count on you. Those hounds won’t know what hit ’em.”',
              choice: {
                id: 's3_dt_dalen',
                value: 'ride_north',
                scope: 'character',
                summary: '{pc} immediately promised Scout Dalen Korr to investigate the Northern Watch-Road.',
                traits: ['loyal'],
              },
            },
            {
              id: 'dt-s3-dalen-gear',
              label: '“Give us time at the Rune Forge to etch Vexen’s Striking rune first—then we hunt.”',
              tone: 'Practical',
              reply:
                'Dalen whistles low. “A fresh Striking rune against iron hounds? Now you’re talking my language!”',
              choice: {
                id: 's3_dt_dalen',
                value: 'forge_then_hunt',
                scope: 'character',
                summary: '{pc} planned to visit the Grand Lodge Rune Forge before heading into the Cairnlands.',
                traits: ['practical'],
              },
            },
          ],
        },
        {
          id: 'vig-s3-tessa',
          title: 'Pyrite Dust & First Age Stars',
          npcId: 'npc-tessa-vane',
          npcName: 'Archivist Tessa Vane',
          npcRole: 'Grand Archive Scholar',
          location: 'Scrolls Wing Reading Alcove',
          setup:
            'Tessa carefully presses charred pages of the Alkenstar Ledger between linen blotters, a silver magnifying glass gleaming in her hand.',
          prompt:
            '“Every single crate paid for in Alkenstar pyrite went either to a Cairnlands survey team or onto the ‘Gilded Barnacle’ in Diobel. Who has the coin—and the patience—to coordinate both?”',
          responses: [
            {
              id: 'dt-s3-tessa-cabal',
              label: '“Someone bigger than the Aspis Consortium. The split astrolabe is their real crest.”',
              tone: 'Perceptive',
              reply:
                'Tessa nods slowly, underlining the cracked astrolabe emblem in red ink. “Agreed. The Aspis are only hired shovels—we’re looking at a hidden cabal.”',
              choice: {
                id: 's3_dt_tessa',
                value: 'identified_cabal',
                scope: 'character',
                summary: '{pc} concluded the Aspis Consortium is merely hired muscle for a deeper split-astrolabe cabal.',
                traits: ['perceptive'],
              },
            },
            {
              id: 'dt-s3-tessa-protect',
              label: '“Keep those pages locked deep in Skyreach—and watch your own back, Tessa.”',
              tone: 'Protective',
              reply:
                'Tessa smiles warmly. “Master Sorrina already warded my study door. You just come back from the Cairnlands in one piece.”',
              choice: {
                id: 's3_dt_tessa',
                value: 'protect_tessa',
                scope: 'character',
                summary: '{pc} urged Archivist Tessa Vane to stay guarded as the cabal grows desperate.',
                traits: ['protective'],
              },
            },
          ],
        },
        {
          id: 'vig-s3-calisro',
          title: 'Tide Charts for Diobel',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Grand Lodge Harbor Gate',
          setup:
            'Calisro Benarry studies the name "Gilded Barnacle" scribbled on your harbor dispatch, tapping a thumb against her brass compass.',
          prompt:
            '“I know that salvage brig—ugly black hull, slick oyster-baron papers out of Diobel! Finish your Cairnlands sweep with Dalen, and I’ll have fast passage waiting to run her down!”',
          responses: [
            {
              id: 'dt-s3-calisro-deal',
              label: '“Keep the sails rigged, Captain—Act II starts the day we get back from the Watch-Road.”',
              tone: 'Eager',
              reply:
                'Calisro grins wide. “Fair winds till then, Pathfinders!”',
              choice: {
                id: 's3_dt_calisro',
                value: 'diobel_bound',
                scope: 'character',
                summary: '{pc} arranged with Calisro Benarry to sail for Diobel right after the Cairnlands sweep.',
                traits: ['adventurous'],
              },
            },
          ],
        },
      ],
    },

    'node-s3-debrief': {
      id: 'node-s3-debrief',
      type: 'debrief',
      title: 'Chronicle Complete: The Alkenstar Ledger',
      location: 'Grand Lodge of Absalom · Skyreach War Room',
      baseSummary:
        'Transfer House Four lies shuttered, Split-Astrolabe Overseer Vexen’s Absalom ring is broken, and the charred Alkenstar Ledger rests securely in the Grand Archive. Its columns expose two urgent fronts: corrupted brass survey stakes newly planted along the Northern Cairnlands Watch-Road, and the coastal salvage brig "Gilded Barnacle" hauling an Azlanti tuning prism out of Diobel.',
      xpAward: 1000,
      goldAwardPerPc: 16,
      reputationAward: 4,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'With 1,000 XP earned, advance your squad to Level 4 and visit the Grand Lodge Rune Forge to etch your new Striking Rune—then ride north with Scout Dalen Korr in Session 4: Wolves of the Cairnlands!',
    },
  },
};
