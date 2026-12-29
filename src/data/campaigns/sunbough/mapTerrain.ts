import type { GridTile } from '../../../types/pf2e';
import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import { SUNBOUGH_BOOK2_MAPS, SUNBOUGH_MAPS } from './maps';

function rectWall(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  label: string,
  gaps: ReadonlyArray<readonly [number, number]> = [],
): GridTile[] {
  const gapSet = new Set(gaps.map(([x, y]) => `${x},${y}`));
  const tiles: GridTile[] = [];
  for (let x = x1; x <= x2; x++) {
    for (let y = y1; y <= y2; y++) {
      if ((x === x1 || x === x2 || y === y1 || y === y2) && !gapSet.has(`${x},${y}`)) {
        tiles.push({ x, y, terrain: 'wall', label });
      }
    }
  }
  return tiles;
}

function line(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  terrain: GridTile['terrain'],
  label: string,
): GridTile[] {
  const tiles: GridTile[] = [];
  const dx = Math.sign(x2 - x1);
  const dy = Math.sign(y2 - y1);
  let x = x1;
  let y = y1;
  while (true) {
    tiles.push({ x, y, terrain, label });
    if (x === x2 && y === y2) break;
    x += dx;
    y += dy;
  }
  return tiles;
}

function points(
  coords: ReadonlyArray<readonly [number, number]>,
  terrain: GridTile['terrain'],
  label: string,
): GridTile[] {
  return coords.map(([x, y]) => ({ x, y, terrain, label }));
}

/**
 * Calibrated wall and cover geometry for Sunbough Book 1 and Book 2 VTT maps.
 * Every wall label uses an entry classified in `src/data/mapWalls.ts`.
 */
const BOOK1_2_TERRAIN_BY_URL: Readonly<Record<string, readonly GridTile[]>> = {
  // Book 1
  [SUNBOUGH_MAPS.spireDormitory.url]: [
    ...rectWall(0, 0, 32, 21, 'Interior Stone Partition', [
      [15, 21], [16, 21], [17, 21], [16, 0],
    ]),
    ...line(10, 1, 10, 8, 'wall', 'Interior Stone Partition'),
    ...line(22, 1, 22, 8, 'wall', 'Interior Stone Partition'),
    ...points([[13, 10], [19, 10], [13, 15], [19, 15], [6, 12], [26, 12]], 'wall', 'Carved Stone Pillar'),
    ...points([[15, 11], [17, 11], [15, 14], [17, 14], [24, 6], [26, 6], [7, 6], [8, 6]], 'cover', 'Dormitory Lounge Bench'),
  ],
  [SUNBOUGH_MAPS.storageBarn.url]: [
    ...rectWall(0, 0, 11, 15, 'Interior Timber Partition', [
      [11, 6], [11, 7], [11, 8], [5, 15], [6, 15],
    ]),
    ...points([[3, 3], [8, 3], [3, 11], [8, 11]], 'wall', 'Interior Timber Partition'),
    ...points([[2, 5], [2, 6], [2, 9], [2, 10], [6, 8], [7, 8], [9, 11]], 'cover', 'Stacked Supply Crates'),
  ],
  [SUNBOUGH_MAPS.introductionCeremony.url]: [
    ...line(2, 1, 9, 1, 'wall', 'Lodge Courtyard Wall'),
    ...points([[2, 4], [9, 4], [2, 10], [9, 10]], 'wall', 'Carved Stone Pillar'),
    ...points([[3, 6], [8, 6], [3, 12], [8, 12], [5, 3], [6, 3]], 'cover', 'Ceremonial Plinth'),
  ],
  [SUNBOUGH_MAPS.scarletCaps.url]: [
    ...points([[7, 9], [8, 9], [7, 10], [8, 10]], 'wall', 'Living Evergreen Hedge Wall'),
    ...points([[1, 2], [2, 2], [12, 2], [13, 2], [1, 17], [2, 17], [12, 17], [13, 17]], 'wall', 'Living Evergreen Hedge Wall'),
    ...points([[4, 6], [10, 6], [4, 13], [10, 13], [6, 4], [9, 15]], 'cover', 'Gnarled Canopy Root'),
  ],
  [SUNBOUGH_MAPS.auditorium.url]: [
    ...rectWall(0, 0, 17, 23, 'Interior Timber Partition', [
      [8, 0], [9, 0], [8, 23], [9, 23],
    ]),
    ...points([[4, 5], [13, 5], [4, 11], [13, 11], [4, 17], [13, 17]], 'wall', 'Carved Stone Pillar'),
    ...points([[6, 8], [7, 8], [10, 8], [11, 8], [6, 14], [7, 14], [10, 14], [11, 14]], 'cover', 'Tiered Auditorium Pew'),
  ],
  [SUNBOUGH_MAPS.kitchen.url]: [
    ...rectWall(0, 0, 11, 15, 'Interior Stone Partition', [[11, 7], [11, 8], [11, 9]]),
    ...points([[1, 1], [2, 1], [1, 2], [2, 2]], 'wall', 'Brick Blast Furnace'),
    ...points([[5, 6], [6, 6], [5, 7], [6, 7], [2, 12], [3, 12], [8, 12]], 'cover', 'Butcher Block & Produce Crates'),
  ],
  [SUNBOUGH_MAPS.stardayTournament.url]: [
    ...rectWall(0, 0, 14, 19, 'Arena Wall', [
      [6, 0], [7, 0], [8, 0], [6, 19], [7, 19], [8, 19],
    ]),
    ...points([[2, 4], [2, 5], [2, 14], [2, 15], [12, 5], [12, 14]], 'cover', 'Spectator Bench & Weapon Rack'),
  ],
  [SUNBOUGH_MAPS.welcomeWalk.url]: [
    ...points([[4, 3], [7, 3], [10, 3], [13, 3], [16, 3], [4, 10], [7, 10], [10, 10], [13, 10], [16, 10]], 'wall', 'Carved Stone Pillar'),
    ...points([[2, 2], [18, 2], [2, 11], [18, 11]], 'cover', 'Carved Plaza Plinth'),
  ],
  [SUNBOUGH_MAPS.treeStumpLibrary.url]: [
    ...rectWall(0, 0, 23, 15, 'Interior Timber Partition', [
      [11, 0], [12, 0], [11, 15], [12, 15], [0, 7], [0, 8], [23, 7], [23, 8],
    ]),
    ...points([[6, 4], [7, 4], [16, 4], [17, 4], [6, 11], [7, 11], [16, 11], [17, 11]], 'wall', 'Interior Timber Partition'),
    ...points([[9, 6], [14, 6], [9, 9], [14, 9], [4, 7], [19, 7]], 'cover', 'Curved Archive Book Stack'),
  ],
  [SUNBOUGH_MAPS.infestedCaverns.url]: [
    ...rectWall(0, 0, 23, 31, 'Cavern Back Wall', [[11, 0], [12, 0], [11, 31], [12, 31]]),
    ...line(8, 6, 8, 14, 'wall', 'Cavern Back Wall'),
    ...line(15, 16, 15, 24, 'wall', 'Cavern Back Wall'),
    ...points([[5, 10], [18, 9], [6, 22], [18, 25], [11, 14], [12, 19]], 'cover', 'Red-Clay Stalagmite Outcrop'),
  ],

  // Book 2
  [SUNBOUGH_BOOK2_MAPS.storeroomWing.url]: [
    ...rectWall(0, 0, 26, 17, 'Interior Stone Partition', [[13, 17], [14, 17], [13, 0], [14, 0]]),
    ...line(13, 2, 13, 14, 'wall', 'Interior Stone Partition'),
    ...points([[5, 5], [9, 5], [5, 12], [9, 12], [19, 6], [22, 6], [19, 11], [22, 11]], 'cover', 'Terracotta Urn & Crate Stack'),
  ],
  [SUNBOUGH_BOOK2_MAPS.animalLot.url]: [
    ...rectWall(0, 0, 29, 19, 'Lodge Courtyard Wall', [[14, 19], [15, 19], [0, 9], [0, 10]]),
    ...points([[6, 5], [7, 5], [15, 5], [16, 5], [23, 5], [24, 5], [6, 13], [7, 13], [22, 13], [23, 13]], 'wall', 'Interior Timber Partition'),
    ...points([[11, 9], [18, 9], [11, 14], [18, 14], [4, 10], [25, 10]], 'cover', 'Timber Pen Rail & Feed Trough'),
  ],
  [SUNBOUGH_BOOK2_MAPS.rethsShack.url]: [
    ...rectWall(1, 2, 10, 13, 'Interior Timber Partition', [[5, 13], [6, 13], [10, 7], [10, 8]]),
    ...points([[4, 6], [7, 6], [4, 9], [7, 9], [8, 11]], 'cover', 'Firepit Bench & Barrel Stack'),
  ],
  [SUNBOUGH_BOOK2_MAPS.carnivorousGardens.url]: [
    ...rectWall(0, 0, 11, 15, 'Living Evergreen Hedge Wall', [[5, 15], [6, 15], [5, 0], [6, 0]]),
    ...points([[4, 6], [7, 6], [4, 9], [7, 9], [5, 3], [6, 12]], 'cover', 'Overgrown Conservatory Bench'),
  ],
  [SUNBOUGH_BOOK2_MAPS.forcedMigration.url]: [
    ...points([[1, 2], [2, 2], [9, 12], [10, 12], [10, 13]], 'wall', 'Cavern Back Wall'),
    ...points([[4, 5], [6, 8], [8, 6], [3, 11], [7, 12]], 'cover', 'Mid-Stream Stepping Boulder'),
  ],
  [SUNBOUGH_BOOK2_MAPS.woodcarversHouse.url]: [
    ...rectWall(0, 1, 8, 14, 'Interior Timber Partition', [[8, 6], [8, 7], [8, 8], [4, 14]]),
    ...points([[3, 5], [5, 5], [3, 9], [5, 9], [10, 5], [10, 10]], 'cover', 'Carving Bench & Lumber Stack'),
  ],
  [SUNBOUGH_BOOK2_MAPS.subterraneanHideout.url]: [
    ...rectWall(0, 0, 29, 19, 'Cavern Back Wall', [[0, 9], [0, 10], [29, 9], [29, 10]]),
    ...points([[10, 4], [11, 4], [18, 4], [19, 4]], 'wall', 'Brick Blast Furnace'),
    ...points([[8, 9], [14, 8], [21, 9], [8, 14], [15, 14], [22, 13]], 'cover', 'Anvil Plinth & Slag Cart'),
  ],
  [SUNBOUGH_BOOK2_MAPS.thievesSwamp.url]: [
    ...points([[2, 3], [3, 3], [26, 4], [27, 4], [2, 16], [3, 16], [26, 16], [27, 16]], 'wall', 'Living Evergreen Hedge Wall'),
    ...points([[8, 6], [14, 7], [21, 6], [9, 13], [16, 12], [22, 13]], 'cover', 'Cypress Knee & Sunken Pier Post'),
  ],
  [SUNBOUGH_BOOK2_MAPS.floodedManor.url]: [
    ...rectWall(0, 0, 23, 31, 'Interior Stone Partition', [[11, 31], [12, 31], [11, 0], [12, 0]]),
    ...line(1, 10, 9, 10, 'wall', 'Interior Stone Partition'),
    ...line(14, 10, 22, 10, 'wall', 'Interior Stone Partition'),
    ...line(1, 20, 9, 20, 'wall', 'Interior Stone Partition'),
    ...line(14, 20, 22, 20, 'wall', 'Interior Stone Partition'),
    ...points([[6, 5], [17, 5], [6, 15], [17, 15], [6, 25], [17, 25]], 'wall', 'Carved Stone Pillar'),
    ...points([[10, 6], [13, 6], [10, 15], [13, 15], [10, 25], [13, 25]], 'cover', 'Flooded Manor Balustrade'),
  ],
};

/**
 * Enrich a Sunbough Book 1–2 encounter spec with calibrated wall/cover tiles
 * for its battlemap while strictly preserving existing tiles and never blocking
 * any PC or enemy spawn coordinate.
 */
export function enrichSunboughEncounterTerrain<T extends AdventurePathEncounterSpec>(spec: T): T {
  const baseTiles = spec.backgroundMapUrl ? BOOK1_2_TERRAIN_BY_URL[spec.backgroundMapUrl] : undefined;
  if (!baseTiles || baseTiles.length === 0) return spec;

  const blocked = new Set<string>();
  for (const t of spec.terrainTiles ?? []) blocked.add(`${t.x},${t.y}`);
  for (const p of spec.pcSpawns) blocked.add(`${p.x},${p.y}`);
  for (const c of spec.creatures) blocked.add(`${c.spawnX},${c.spawnY}`);

  const additions = baseTiles.filter(
    (t) =>
      t.x >= 0 &&
      t.y >= 0 &&
      t.x < spec.gridWidth &&
      t.y < spec.gridHeight &&
      !blocked.has(`${t.x},${t.y}`),
  );
  if (additions.length === 0) return spec;

  return {
    ...spec,
    terrainTiles: [...(spec.terrainTiles ?? []), ...additions],
  };
}
