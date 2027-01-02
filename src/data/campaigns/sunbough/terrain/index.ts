import type { GridTile } from '../../../../types/pf2e';
import { buildBattleMapTerrain, type PaintedGround } from '../../../battleMapLayout';
import { BOOK3_GROUND } from './book3';
import { BOOK4_GROUND } from './book4';
import { BOOK5_GROUND } from './book5';

/** Every map of Books 3 to 5 whose ground is read off its picture, by battlemap index id. */
export const SUNBOUGH_GROUND: Readonly<Record<string, PaintedGround>> = { ...BOOK3_GROUND, ...BOOK4_GROUND, ...BOOK5_GROUND };

const built = new Map<string, readonly GridTile[]>();
const groundOf = (mapId: string): readonly GridTile[] => {
  const ready = built.get(mapId);
  if (ready) return ready;
  const ground = SUNBOUGH_GROUND[mapId];
  if (!ground) throw new Error(`No ground painted for ${mapId}`);
  const tiles = buildBattleMapTerrain(mapId, ground.cols, ground.rows, { ...ground, heroes: [], foes: [] }).terrainTiles ?? [];
  built.set(mapId, tiles);
  return tiles;
};

/**
 * The painted ground of a map with one fight's own squares on top. A fight's
 * difficult ground only marks floor, so it never opens a wall or fills a river;
 * a hazard shows on anything except a wall.
 */
export function onPaintedGround(mapSpecId: string, own: readonly GridTile[]): GridTile[] {
  const mine = new Map(own.map((tile) => [`${tile.x},${tile.y}`, tile]));
  return groundOf(`sunbough-map-${mapSpecId}`).map((ground) => {
    const tile = mine.get(`${ground.x},${ground.y}`);
    if (!tile) return ground;
    const floor = (ground.terrain === 'open' || ground.terrain === 'difficult') && !ground.elevationFt;
    return floor || (tile.terrain === 'hazard' && ground.terrain !== 'wall') ? { ...ground, ...tile } : ground;
  });
}
