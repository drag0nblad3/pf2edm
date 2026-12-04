import type { GridTile } from '../../../types/pf2e';

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function buildTileMap(tiles: GridTile[]): Map<string, GridTile> {
  const map = new Map<string, GridTile>();
  for (const t of tiles) {
    map.set(tileKey(t.x, t.y), t);
  }
  return map;
}

export function getTileElevationFt(x: number, y: number, tileMap: Map<string, GridTile>): number {
  return tileMap.get(tileKey(x, y))?.elevationFt ?? 0;
}

/**
 * PF2e alternating 5/10/5/10 diagonal distance in feet (horizontal 2D)
 */
export function getPf2eDistanceFt(ax: number, ay: number, bx: number, by: number): number {
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  const diag = Math.min(dx, dy);
  const straight = Math.max(dx, dy) - diag;
  const diagSquares = diag + Math.floor(diag / 2);
  return (straight + diagSquares) * 5;
}

/**
 * PF2e 3D Distance accounting for 2.5-ft granular elevation deltas.
 * Horizontal PF2e distance combined with vertical elevation difference.
 */
export function getPf2eDistanceFt3D(
  ax: number,
  ay: number,
  azFt: number,
  bx: number,
  by: number,
  bzFt: number
): number {
  const horiz = getPf2eDistanceFt(ax, ay, bx, by);
  const dz = Math.abs(azFt - bzFt);
  if (dz <= 2.5) return horiz;
  // In PF2e, elevation counts toward reach/range using max + half min approximation
  const maxD = Math.max(horiz, dz);
  const minD = Math.min(horiz, dz);
  return Math.round((maxD + Math.floor(minD / 10) * 5) / 2.5) * 2.5;
}
