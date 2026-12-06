import type { GridTile } from '../../../types/pf2e';
import { createTerrainTileBuilder } from './terrainTileBuilder';

export function buildSlagFlumeFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (y <= 4 || y >= 27) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Copper Pressure-Pipe Masonry Wall' });
      }
    }
  }

  for (const [cx, cy] of [
    [19, 9], [20, 9], [2, 19], [3, 19], [1, 22], [21, 18], [22, 18],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', label: 'Vitrified Mana-Wastes Slag Boulder' });
  }

  for (let x = 0; x <= 23; x++) {
    for (let y = 14; y <= 16; y++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Riveted Iron Slag-Flume Catwalk (+5 ft)' });
    }
  }
  for (let x = 0; x <= 9; x++) {
    add({ x, y: 6, terrain: 'open', elevationFt: 2.5, label: 'North Grated Pipe-Walk' });
    add({ x, y: 24, terrain: 'open', elevationFt: 2.5, label: 'South Grated Pipe-Walk' });
    add({ x, y: 25, terrain: 'open', elevationFt: 2.5, label: 'South Grated Pipe-Walk' });
  }

  for (let y = 5; y <= 26; y++) {
    for (let x = 0; x <= 23; x++) {
      const onNorthBank = y >= 5 && y <= 8;
      const onNeBank = x >= 17 && y >= 5 && y <= 13;
      const onSwBank = x <= 12 && y >= 17 && y <= 26;
      const onSeBank = x >= 19 && y >= 17 && y <= 20;
      const onSouthLip = y >= 24 && y <= 26 && x <= 14;
      if (onNorthBank || onNeBank || onSwBank || onSeBank || onSouthLip) {
        add({ x, y, terrain: 'open', label: 'Cracked Sandstone Canal Bank' });
      }
    }
  }

  for (let y = 5; y <= 26; y++) {
    for (let x = 0; x <= 23; x++) {
      add({ x, y, terrain: 'difficult', elevationFt: -2.5, label: 'Bubbling Black Tar & Alchemical Slag Channel' });
    }
  }

  return tiles;
}

export function buildLedgerVaultFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x === 0 || x === 23 || y <= 1 || y === 31) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Reinforced Vault Stone Wall' });
      }
    }
  }
  for (const [wx, wy] of [
    [15, 2], [15, 3], [15, 4], [15, 7], [15, 8], [16, 8], [17, 8], [18, 8], [19, 8], [20, 8], [21, 8], [22, 8],
  ] as Array<[number, number]>) {
    add({ x: wx, y: wy, terrain: 'wall', blocksLight: true, label: 'Inner Strongbox Masonry Partition' });
  }

  for (const [cx, cy, label] of [
    [6, 5, 'Vault Factor’s Ledger Desk'],
    [7, 5, 'Vault Factor’s Ledger Desk'],
    [8, 5, 'Vault Factor’s Ledger Desk'],
    [9, 5, 'Vault Factor’s Ledger Desk'],
    [18, 3, 'Gilded Foundry Safe'],
    [19, 3, 'Gilded Foundry Safe'],
    [20, 3, 'Gilded Foundry Safe'],
    [18, 4, 'Gilded Foundry Safe'],
    [19, 4, 'Gilded Foundry Safe'],
    [20, 4, 'Gilded Foundry Safe'],
    [14, 17, 'Stamped Alkenstar Crate Stack'],
    [16, 17, 'Stamped Alkenstar Crate Stack'],
    [16, 20, 'Stamped Alkenstar Crate Stack'],
    [16, 22, 'Stamped Alkenstar Crate Stack'],
    [16, 24, 'Stamped Alkenstar Crate Stack'],
    [8, 21, 'Iron-Bound Pyrite Strongbox'],
    [10, 21, 'Iron-Bound Pyrite Strongbox'],
    [8, 23, 'Iron-Bound Pyrite Strongbox'],
    [10, 23, 'Iron-Bound Pyrite Strongbox'],
    [20, 17, 'Wall-Side Shipping Chest'],
    [20, 20, 'Wall-Side Shipping Chest'],
    [20, 22, 'Wall-Side Shipping Chest'],
    [20, 24, 'Wall-Side Shipping Chest'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 9; y <= 11; y++) {
    for (let x = 2; x <= 22; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Timber Vault Mezzanine Walkway (+5 ft)' });
    }
  }
  for (let y = 12; y <= 20; y++) {
    for (let x = 2; x <= 4; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'West Timber Gallery (+5 ft)' });
    }
  }
  for (let y = 12; y <= 15; y++) {
    for (let x = 7; x <= 12; x++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Mezzanine Timber Stairway (+2.5 ft)' });
    }
  }

  for (let y = 2; y <= 30; y++) {
    for (let x = 1; x <= 22; x++) {
      add({ x, y, terrain: 'open', label: 'Reinforced Vault Flagstone Floor' });
    }
  }

  return tiles;
}

export function buildSlagBridgeFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  for (const [cx, cy, label] of [
    [8, 7, 'Iron Coal Hopper'],
    [9, 7, 'Iron Coal Hopper'],
    [8, 8, 'Iron Coal Hopper'],
    [9, 8, 'Iron Coal Hopper'],
    [16, 8, 'East Brass Crane Stanchion'],
    [17, 8, 'East Brass Crane Stanchion'],
    [16, 9, 'East Brass Crane Stanchion'],
    [17, 9, 'East Brass Crane Stanchion'],
    [8, 12, 'Riveted Powder Crates'],
    [8, 13, 'Riveted Powder Crates'],
    [8, 15, 'Heavy Cable Winch'],
    [8, 16, 'Heavy Cable Winch'],
    [8, 19, 'Riveted Powder Crates'],
    [15, 15, 'Mid-Span Coal Hopper'],
    [16, 15, 'Mid-Span Coal Hopper'],
    [15, 16, 'Mid-Span Coal Hopper'],
    [16, 16, 'Mid-Span Coal Hopper'],
    [6, 22, 'West Brass Crane Stanchion'],
    [7, 22, 'West Brass Crane Stanchion'],
    [6, 23, 'West Brass Crane Stanchion'],
    [7, 23, 'West Brass Crane Stanchion'],
    [15, 22, 'South Coal Hopper'],
    [16, 22, 'South Coal Hopper'],
    [15, 23, 'South Coal Hopper'],
    [16, 23, 'South Coal Hopper'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 5; x <= 18; x++) {
      add({
        x,
        y,
        terrain: 'open',
        label: x === 5 || x === 18 ? 'Grated Viaduct Maintenance Walk' : 'Riveted Iron Slag-Viaduct Deck',
      });
    }
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      add({
        x,
        y,
        terrain: 'hazard',
        elevationFt: -15,
        hazardDC: 25,
        hazardDamage: '2d8 fire',
        label: 'Molten Slag Chasm Drop-Off',
      });
    }
  }

  return tiles;
}

export function buildCrucibleOverlookFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x === 0 || x === 23 || y === 0 || y === 31) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Soot-Darkened Crucible Masonry Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [2, 2, 'NW Smelting Furnace'],
    [6, 2, 'North Smelting Furnace'],
    [17, 2, 'North Smelting Furnace'],
    [21, 2, 'NE Smelting Furnace'],
    [6, 24, 'Stacked Skymetal Ingots'],
    [7, 24, 'Stacked Skymetal Ingots'],
    [6, 25, 'Stacked Skymetal Ingots'],
    [16, 24, 'Stacked Skymetal Ingots'],
    [17, 24, 'Stacked Skymetal Ingots'],
    [17, 25, 'Stacked Skymetal Ingots'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 7; y <= 24; y++) {
    add({ x: 11, y, terrain: 'open', elevationFt: 2.5, label: 'Riveted Steel Crucible Gantry (+2.5 ft)' });
    add({ x: 12, y, terrain: 'open', elevationFt: 2.5, label: 'Riveted Steel Crucible Gantry (+2.5 ft)' });
  }
  for (let x = 4; x <= 19; x++) {
    add({ x, y: 15, terrain: 'open', elevationFt: 2.5, label: 'Riveted Steel Crucible Gantry (+2.5 ft)' });
    add({ x, y: 16, terrain: 'open', elevationFt: 2.5, label: 'Riveted Steel Crucible Gantry (+2.5 ft)' });
  }

  for (let y = 11; y <= 20; y++) {
    for (let x = 7; x <= 16; x++) {
      if (Math.hypot(x - 11.5, y - 15.5) <= 4.1) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -5,
          hazardDC: 25,
          hazardDamage: '2d10 fire',
          label: 'Sunken Molten Adamantine Crucible Vat',
        });
      }
    }
  }

  for (let y = 1; y <= 30; y++) {
    for (let x = 1; x <= 22; x++) {
      add({ x, y, terrain: 'open', label: 'Crucible Hall Flagstone & Iron Deck' });
    }
  }

  return tiles;
}

export function buildGunworksFoundryFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x === 0 || x === 23 || y === 0 || y === 31) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Grand Gunworks Exterior Wall' });
      }
    }
  }

  for (const [hx, hy] of [
    [3, 9], [4, 9], [3, 12], [4, 12], [3, 15], [4, 15], [3, 18], [4, 18], [3, 21], [4, 21],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 25,
      hazardDamage: '2d8 fire',
      label: 'Glowing Foundry Smelting Crucible',
    });
  }

  for (const [cx, cy, label] of [
    [11, 6, 'Rifling Workbench'],
    [12, 6, 'Rifling Workbench'],
    [13, 6, 'Rifling Workbench'],
    [11, 11, 'Heavy Gear-Press Machine'],
    [12, 11, 'Heavy Gear-Press Machine'],
    [13, 11, 'Heavy Gear-Press Machine'],
    [11, 12, 'Heavy Gear-Press Machine'],
    [12, 12, 'Heavy Gear-Press Machine'],
    [13, 12, 'Heavy Gear-Press Machine'],
    [11, 13, 'Heavy Gear-Press Machine'],
    [12, 13, 'Heavy Gear-Press Machine'],
    [13, 13, 'Heavy Gear-Press Machine'],
    [11, 17, 'Gunsmith Assembly Bench'],
    [12, 17, 'Gunsmith Assembly Bench'],
    [11, 21, 'Munitions Packing Table'],
    [12, 21, 'Munitions Packing Table'],
    [12, 22, 'Munitions Packing Table'],
    [17, 7, 'Steel Blast Partition'],
    [18, 7, 'Steel Blast Partition'],
    [17, 13, 'Steel Blast Partition'],
    [18, 13, 'Steel Blast Partition'],
    [20, 20, 'Brass Lens-Grinding Lathe'],
    [21, 20, 'Brass Lens-Grinding Lathe'],
    [20, 25, 'Brass Lens-Grinding Lathe'],
    [21, 25, 'Brass Lens-Grinding Lathe'],
    [11, 29, 'South Armorers Bench'],
    [12, 29, 'South Armorers Bench'],
    [13, 29, 'South Armorers Bench'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 1; y <= 30; y++) {
    for (let x = 1; x <= 22; x++) {
      add({ x, y, terrain: 'open', label: 'Grand Gunworks Flagstone & Iron Grate Floor' });
    }
  }

  return tiles;
}

