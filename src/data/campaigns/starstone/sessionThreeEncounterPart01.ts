import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';

export const puddlesTransferMap = FUTURE_SESSION_BATTLEMAPS.puddlesTransferMap;
export const puddlesBondedYardMap = FUTURE_SESSION_BATTLEMAPS.puddlesBondedYardMap;
const smugglerPierMap = FUTURE_SESSION_BATTLEMAPS.smugglerPierMap;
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
export function buildPuddlesTransferFlipMatTiles(): GridTile[] {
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
        ...(isCargo ? {objectKind:'crate' as const} : {}),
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
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label, ...(['Pier Cargo Crate','Smuggled Cargo Crates'].includes(label)?{objectKind:'crate' as const}:{}) });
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
 * 24x32 (3:4 portrait) Puddles Nightfall Smuggler's Pier & Moored Skiff Flip-Mat.
 * Aligned to smuggler_pier_battlemap artwork (24 columns x 32 rows).
 */
function buildSmugglerPierFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Moored hooded smuggler skiff deck (open walkable deck surrounded by canal water, x=4..7, y=10..21)
  for (let x = 4; x <= 7; x++) {
    for (let y = 10; y <= 21; y++) {
      if ((y === 10 || y === 21) && (x === 4 || x === 7)) continue;
      add({ x, y, terrain: 'open', elevationFt: 0, label: 'Moored Smuggler Skiff' });
    }
  }
  // Wet boarding gangplank connecting skiff to pier edge (x=8..10, y=15..16)
  for (let x = 8; x <= 10; x++) {
    add({ x, y: 15, terrain: 'open', elevationFt: 0, label: 'Wet Boarding Plank' });
    add({ x, y: 16, terrain: 'open', elevationFt: 0, label: 'Wet Boarding Plank' });
  }

  // Western Puddles harbor canal water (x=0..8, excluding skiff & gangplank)
  for (let x = 0; x <= 8; x++) {
    for (let y = 0; y < 32; y++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Rain-Lashed Puddles Canal' });
    }
  }
  // Southern harbor water edge (y=30..31)
  for (let x = 9; x < 24; x++) {
    add({ x, y: 30, terrain: 'water', elevationFt: -2.5, label: 'Rain-Lashed Puddles Canal' });
    add({ x, y: 31, terrain: 'water', elevationFt: -2.5, label: 'Rain-Lashed Puddles Canal' });
  }

  // NE waterfront warehouse timber facade overhang
  for (let y = 0; y <= 9; y++) {
    const startX = Math.min(23, 17 + Math.floor(y * 0.7));
    for (let x = startX; x <= 23; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Transfer House Waterfront Wall' });
    }
  }

  // Loading crane, stacked cargo crates & tarred barrels (Low Cover +2 AC)
  for (const [cx, cy, label] of [
    [11, 0, 'Pier Cargo Crate'], [12, 0, 'Pier Cargo Crate'],
    [14, 1, 'Tarred Salt Barrels'], [15, 2, 'Tarred Salt Barrels'],
    [10, 8, 'Pier Cargo Crate'], [11, 8, 'Pier Cargo Crate'], [12, 8, 'Pier Cargo Crate'],
    [10, 9, 'Pier Cargo Crate'], [11, 9, 'Pier Cargo Crate'],
    [11, 10, 'Timber Loading Crane'], [12, 10, 'Timber Loading Crane'], [13, 10, 'Timber Loading Crane'],
    [14, 11, 'Pier Cargo Crate'], [15, 11, 'Pier Cargo Crate'],
    [13, 12, 'Pier Cargo Crate'], [14, 12, 'Pier Cargo Crate'],
    [21, 10, 'Warehouse Cargo Stack'], [22, 10, 'Warehouse Cargo Stack'],
    [21, 11, 'Warehouse Cargo Stack'], [22, 11, 'Warehouse Cargo Stack'],
    [22, 13, 'Dock Barrel Stack'], [23, 13, 'Dock Barrel Stack'],
    [12, 19, 'Smuggled Cargo Crates'], [13, 19, 'Smuggled Cargo Crates'], [14, 19, 'Smuggled Cargo Crates'], [15, 19, 'Smuggled Cargo Crates'],
    [12, 20, 'Smuggled Cargo Crates'], [13, 20, 'Smuggled Cargo Crates'], [14, 20, 'Smuggled Cargo Crates'], [15, 20, 'Smuggled Cargo Crates'],
    [12, 21, 'Smuggled Cargo Crates'], [13, 21, 'Smuggled Cargo Crates'], [14, 21, 'Smuggled Cargo Crates'],
    [20, 19, 'Pier Cargo Crate'], [21, 19, 'Pier Cargo Crate'], [22, 19, 'Pier Cargo Crate'],
    [21, 20, 'Dock Barrel Stack'], [22, 20, 'Dock Barrel Stack'], [23, 20, 'Dock Barrel Stack'],
    [21, 22, 'Pier Cargo Crate'], [22, 22, 'Pier Cargo Crate'], [23, 22, 'Pier Cargo Crate'],
    [21, 23, 'Dock Barrel Stack'], [22, 23, 'Dock Barrel Stack'],
    [16, 28, 'Pier Cargo Crate'], [17, 28, 'Pier Cargo Crate'], [18, 28, 'Pier Cargo Crate'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label, ...(label.includes('Crate') ? { objectKind: 'crate' as const } : {}) });
  }

  // Rain puddles, coiled hawsers & tangled fishing nets (Difficult Terrain)
  for (const [rx, ry, label] of [
    [12, 5, 'Rain-Slick Pier Puddle'], [13, 5, 'Rain-Slick Pier Puddle'], [14, 5, 'Rain-Slick Pier Puddle'],
    [18, 9, 'Rain-Slick Pier Puddle'], [19, 9, 'Rain-Slick Pier Puddle'],
    [12, 15, 'Rain-Slick Pier Puddle'], [13, 15, 'Rain-Slick Pier Puddle'], [14, 15, 'Rain-Slick Pier Puddle'],
    [18, 23, 'Rain-Slick Pier Puddle'], [19, 23, 'Rain-Slick Pier Puddle'], [18, 24, 'Rain-Slick Pier Puddle'],
    [20, 27, 'Tangled Cargo Nets'], [21, 27, 'Tangled Cargo Nets'], [22, 27, 'Tangled Cargo Nets'],
  ] as Array<[number, number, string]>) {
    add({ x: rx, y: ry, terrain: 'difficult', elevationFt: 0, label });
  }

  return tiles;
}

/**
 * Encounter 1 (Pre-Heist Sabotage Raid — Optional Moderate Duo, 80 XP for Level 3 PCs):
 * Clockwork Quarter Pyrite Foundry Raid (1x L4 Weak Alkenstar Prototype Stalker Automaton [60] + 1x L1 Foundry Slag Earth Scamp [20] = 80 XP).
 */
export const RAW_FOUNDRY_RAID_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s3-foundry-raid',
  title: 'Raid on the Pyrite Lens Foundry',
  subtitle: '24×32 Clockwork Quarter Workshop Flip-Mat · Elevated Iron Catwalk & Molten Crucible',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Hissing copper pipes vent acrid green vapor over a workshop inlaid with spinning brass gears. Beneath the roar of the brick furnace, an Alkenstar Prototype Stalker Automaton uncoils from the catwalk gantry while a bound slag earth scamp darts out of the pyrite crucible—both surging across the foundry floor to seal the workshop!',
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
      equipmentSourceId: 'equipment:DKWuJb2rSgiotOG7',
      gpValue: 35,
      description: 'Precision-etched Alkenstar alloy runestone ready to etch onto a squad weapon at the Grand Lodge Rune Forge (no transfer fee from a runestone).',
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
    instantiateCreature({compendiumId:'pathfinder-monster-core-2:DPPATAIrZ7rJJtJG',id:'s3-clockwork-stalker-boss',name:'Alkenstar Prototype Stalker Automaton',template:'weak',spawnX:12,spawnY:16,portraitUrl:FULLBODY_TOKEN_ASSETS.stalkerAutomaton,tokenColor:'#B87333',falseRecallFact:'Alkenstar stalker automatons are slow brutes incapable of leaping or striking silently.'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:4n0nhynklrs2iHUJ',id:'s3-foundry-earth-scamp',name:'Foundry Slag Earth Scamp',spawnX:15,spawnY:15,portraitUrl:FULLBODY_TOKEN_ASSETS.earthScamp,tokenColor:'#8B6B4A',falseRecallFact:'Earth scamps are fragile constructs that shatter immediately if struck by bludgeoning weapons.'}),
  ],
};

/**
 * Encounter 2 (Blown-Cover Pier Ambush — Moderate 90 XP base / 60 XP conditional for Level 3 PCs):
 * Puddles Smuggler Pier Ambush (L3 Pier Watch-Bosun [40] + L1 Watchman [20] + L0 Skiff Hand and L0 Grindylow [30] = 90 XP).
 * With s3_watch_warrant flag, Harbor Watch flares drive off the skiff hand and grindylow = 60 XP (Conditional Low).
 */
export const RAW_PIER_AMBUSH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s3-pier-ambush',
  title: 'Nightfall Ambush on Smuggler’s Pier',
  subtitle: '24×32 Puddles Transfer House Flip-Mat · Rain-Slick Wharf & Moored Smuggler Skiff',
  severity: 'Moderate',
  xpReward: 90,
  description:
    'Sheets of coastal rain lash the sunken pilings of Transfer House Four. A hooded skiff rocks beside the loading crane while Aspis Consortium dock guards and a hired grindylow fan across the wet timber boardwalk—determined to keep anyone from reaching the warehouse doors before the midnight barge clears the ledger!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'pt-l1', x: 16, y: 3, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Loading Bay Oil Lantern' },
    { id: 'pt-l2', x: 21, y: 8, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Warehouse Corner Lantern' },
  ],
  backgroundMapUrl: smugglerPierMap,
  terrainTiles: buildSmugglerPierFlipMatTiles(),
  pcSpawns: [
    { x: 11, y: 28 },
    { x: 13, y: 28 },
    { x: 14, y: 28 },
    { x: 15, y: 28 },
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
      description: 'Harbor Watch signal flares drive off the smuggler skiff hand and grindylow before combat (drops fight to 60 XP) and grant +2 Party Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  objectives: [
    {
      id: 'obj-s3-cut-mooring',
      title: 'Cut the Smuggler Skiff’s Mooring Line',
      description: 'Reach the wet boarding plank (9, 16) before Round 4 and sever the skiff’s hawser so Vexen’s escape boat drifts out on the tide.',
      kind: 'interact_check',
      x: 9,
      y: 16,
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
    instantiateCreature({compendiumId:'pathfinder-npc-core:XrXTfNGxEWLE9Qqb',id:'s3-pier-enforcer-captain',name:'Aspis Pier Watch-Bosun',spawnX:11,spawnY:17,portraitUrl:FULLBODY_TOKEN_ASSETS.pierWatchBosun,tokenColor:'#9E3D32'}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Aktz95gNNzfAiTzk',id:'s3-pier-guard-1',name:'Aspis Wharf Watchman',spawnX:10,spawnY:22,portraitUrl:FULLBODY_TOKEN_ASSETS.wharfWatchman,tokenColor:'#5B6E8C'}),
    instantiateCreature({compendiumId:'pathfinder-monster-core:sC4B1pjGrKFXhjOQ',id:'s3-pier-deckhand-1',name:'Smuggler’s Grindylow Lookout',spawnX:5,spawnY:18,portraitUrl:FULLBODY_TOKEN_ASSETS.grindylowLookout,tokenColor:'#64748B',conditionalFlag:'s3_watch_warrant',spawnOnlyIfFlag:false}),
    instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'s3-pier-deckhand-2',name:'Smuggler Skiff Hand (East)',spawnX:17,spawnY:19,portraitUrl:FULLBODY_TOKEN_ASSETS.smugglerSkiffHand,tokenColor:'#64748B',conditionalFlag:'s3_watch_warrant',spawnOnlyIfFlag:false}),
  ],
};

/**
 * Encounter 3 (Mandatory Inner Breach — Severe Combat, 120 XP for Level 3 PCs):
 * Lower Warehouse Breach (L4 Transfer Captain [60] + L3 Ledger Arcanist [40] + L1 Lookout [20] = 120 XP).
 */
