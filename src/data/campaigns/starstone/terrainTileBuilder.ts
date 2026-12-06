import type { GridTile } from '../../../types/pf2e';

/** Authored flip-mats lay down specific terrain before broad background fills.
 * Keep the first tile at each coordinate, preserving insertion order. */
export function createTerrainTileBuilder() {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };
  return { tiles, add };
}
