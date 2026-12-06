import type { GridTile } from '../../../types/pf2e';
import { createTerrainTileBuilder } from './terrainTileBuilder';

export function buildSeawallLockFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  for (const [cx, cy, label] of [
    [14, 1, 'Tarped Naval Supply Crates'],
    [15, 2, 'Tarped Naval Supply Crates'],
    [10, 12, 'Storm-Lashed Cargo Stack'],
    [14, 15, 'Heavy Brass Sluice Capstan'],
    [14, 21, 'Stacked Mooring Barrels'],
    [15, 22, 'Stacked Mooring Barrels'],
    [10, 27, 'South Brass Sluice Capstan'],
    [9, 30, 'Tarped Dock Crates'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [11, 9], [11, 10], [10, 22], [11, 23], [12, 13],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Storm-Slick Flagstone Wash' });
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      const onMainQuay = x >= 9 && x <= 16;
      const onWestCauseway = x <= 9 && y >= 14 && y <= 17;
      const onWestRim = x <= 1 && y >= 2 && y <= 28;
      const onEastJetty = x >= 16 && y >= 22 && y <= 24;
      if (onMainQuay || onWestCauseway || onWestRim || onEastJetty) {
        add({ x, y, terrain: 'open', label: 'Rain-Slick Escadar Seawall Stone' });
      }
    }
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Flooded Harbor Tidal Lock & Surf' });
    }
  }

  return tiles;
}

export function buildSeaCisternFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (y <= 5 || y >= 30 || x <= 1 || x >= 22) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Vaulted Fortress Cistern Wall' });
      }
    }
  }

  for (const [cx, cy] of [
    [20, 10], [21, 10], [20, 13], [21, 13], [20, 18], [21, 18], [20, 22],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', label: 'Stacked Smuggler Barrels & Crates' });
  }

  for (const [sx, sy] of [
    [6, 13], [6, 14], [6, 15], [6, 16], [6, 20], [6, 21], [6, 22], [6, 23],
  ] as Array<[number, number]>) {
    add({ x: sx, y: sy, terrain: 'difficult', label: 'Rocking Timber Smuggler Skiff' });
  }

  for (let y = 6; y <= 29; y++) {
    for (let x = 2; x <= 21; x++) {
      const onWestWalk = x >= 2 && x <= 4;
      const onSouthWalk = y >= 27 && y <= 29;
      const onEastWalk = x >= 18 && x <= 21 && (y <= 14 || y >= 19 || x >= 19);
      const onEastBump = x >= 17 && x <= 21 && y >= 12 && y <= 19;
      const onCenterBridgeNorth = x >= 10 && x <= 13 && y >= 15 && y <= 27;
      const onCenterBridgeEast = x >= 12 && x <= 18 && y >= 14 && y <= 17;
      if (onWestWalk || onSouthWalk || onEastWalk || onEastBump || onCenterBridgeNorth || onCenterBridgeEast) {
        add({
          x,
          y,
          terrain: 'open',
          elevationFt: onCenterBridgeNorth || onCenterBridgeEast ? 2.5 : 0,
          label: onCenterBridgeNorth || onCenterBridgeEast ? 'Arched Stone Cistern Causeway (+2.5 ft)' : 'Damp Cistern Flagstone Walkway',
        });
      }
    }
  }

  for (let y = 6; y <= 26; y++) {
    for (let x = 5; x <= 18; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Deep Subterranean Tidal Basin' });
    }
  }

  return tiles;
}

export function buildCliffSeacaveFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if ((x <= 1 && y >= 20) || (x >= 22 && y <= 4) || (x <= 3 && y >= 28) || (x >= 21 && y >= 29)) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Sheer Sea-Cliff Basalt Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [11, 13, 'Jagged Basalt Pillar'],
    [12, 14, 'Jagged Basalt Pillar'],
    [8, 17, 'Moonlit Stalagmite Cluster'],
    [18, 12, 'Glowing Coral Spire'],
    [19, 20, 'Limestone Outcrop'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [7, 21], [8, 21], [9, 22], [14, 21], [15, 22], [16, 23], [15, 23],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Tangled Kelp & Bioluminescent Coral Shoal' });
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      const onWestLedge = x >= 2 && x <= 12 && y >= 13 && y <= 19;
      const onWestStair = x >= 1 && x <= 5 && y >= 5 && y <= 18;
      const onNorthBridge = x >= 9 && x <= 18 && y >= 4 && y <= 7;
      const onEastTrail = x >= 17 && x <= 22 && y >= 4 && y <= 28;
      const onSouthDock = x >= 9 && x <= 19 && y >= 25 && y <= 31;
      if (onWestLedge || onWestStair || onNorthBridge || onEastTrail || onSouthDock) {
        add({
          x,
          y,
          terrain: 'open',
          elevationFt: onNorthBridge || onWestLedge ? 5 : 0,
          label: onSouthDock ? 'Timber Smuggling Landing Dock' : 'Wet Basalt Grotto Ledge',
        });
      }
    }
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Bioluminescent Sea-Cave Channel' });
    }
  }

  return tiles;
}

export function buildEscadarFortressFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  for (const [cx, cy, label] of [
    [6, 7, 'Fortress Supply Crates'],
    [7, 7, 'Fortress Supply Crates'],
    [8, 7, 'Fortress Supply Crates'],
    [6, 11, 'Stacked Repair Timbers'],
    [15, 9, 'Naval Bombard Cannon'],
    [16, 12, 'Timber Guard-Shed'],
    [17, 12, 'Timber Guard-Shed'],
    [16, 13, 'Timber Guard-Shed'],
    [17, 13, 'Timber Guard-Shed'],
    [9, 14, 'Iron-Banded Powder Crate'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 2; y <= 18; y++) {
    for (let x = 2; x <= 21; x++) {
      const onNeTower = Math.hypot(x - 19, y - 4.5) <= 3.6;
      const onNorthWall = y >= 3 && y <= 5 && x >= 3 && x <= 15;
      const onWestWall = x >= 3 && x <= 5 && y >= 5 && y <= 15;
      const onSwTurret = Math.hypot(x - 4.5, y - 16) <= 2.4;
      const onEastWall = x >= 19 && x <= 20 && y >= 8 && y <= 16;
      if (onNeTower || onNorthWall || onWestWall || onSwTurret || onEastWall) {
        add({ x, y, terrain: 'open', elevationFt: 10, label: 'Escadar Bastion Rampart (+10 ft)' });
      }
    }
  }

  for (let y = 6; y <= 16; y++) {
    for (let x = 5; x <= 18; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Escadar Bastion Cobblestone Courtyard (+5 ft)' });
    }
  }

  for (let y = 16; y <= 26; y++) {
    for (let x = 11; x <= 15; x++) {
      add({ x, y, terrain: 'open', elevationFt: y <= 19 ? 2.5 : 0, label: 'Fortress Landing Pier & Cliff Stair' });
    }
  }
  for (let y = 25; y <= 27; y++) {
    for (let x = 10; x <= 20; x++) {
      add({ x, y, terrain: 'open', label: 'Escadar Naval Landing Jetty' });
    }
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (y <= 19) {
        add({ x, y, terrain: 'difficult', label: 'Steep Fortress Coastal Cliff' });
      } else {
        add({ x, y, terrain: 'water', elevationFt: -5, label: 'Churning Escadar Harbor Surf' });
      }
    }
  }

  return tiles;
}

export function buildEscadarSemaphoreFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  for (const [hx, hy] of [
    [11, 15], [12, 15], [11, 16], [12, 16],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 25,
      hazardDamage: '2d8 sonic',
      label: 'Overcharged Azlanti Triangulation Ring',
    });
  }

  for (const [cx, cy, label] of [
    [11, 10, 'Brass Azlanti Heliograph Pedestal'],
    [12, 10, 'Brass Azlanti Heliograph Pedestal'],
    [7, 10, 'Semaphore Shutter Winch'],
    [8, 11, 'Semaphore Shutter Winch'],
    [5, 15, 'West Naval Signal Desk'],
    [5, 16, 'West Naval Signal Desk'],
    [18, 15, 'East Cipher Chart Desk'],
    [18, 16, 'East Cipher Chart Desk'],
    [7, 20, 'South Semaphore Winch'],
    [8, 21, 'South Semaphore Winch'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', elevationFt: 5, label });
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      const dx = Math.abs(x - 11.5);
      const dy = Math.abs(y - 15.5);
      const octDist = Math.max(dx, dy, (dx + dy) * 0.72);
      if (octDist <= 8.2) {
        add({
          x,
          y,
          terrain: 'open',
          elevationFt: octDist >= 6.4 ? 5 : 0,
          label: octDist >= 6.4 ? 'Semaphore Tower Battlement Walk (+5 ft)' : 'Octagonal Semaphore Flagstone Deck',
        });
      } else if (octDist <= 9.4) {
        add({ x, y, terrain: 'wall', blocksLight: false, label: 'Crenellated Sea-Tower Parapet' });
      } else {
        add({ x, y, terrain: 'water', elevationFt: -40, label: 'Drop to Escadar Harbor Below' });
      }
    }
  }

  return tiles;
}

