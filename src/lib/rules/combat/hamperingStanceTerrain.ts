import type { Combatant, GridTile } from '../../../types/pf2e';
import { occupiedSquareKeys, creatureDistanceFt, getTileElevationFt } from './gridGeometry';
import { checkCreatureLine } from './visibility';

const HAMPERING_STANCE_SOURCE = 'feats:UKXaMhb9qlPYw1HD';

/**
 * Leaf-only reader for Guardian Hampering Stance (feats:UKXaMhb9qlPYw1HD):
 * squares adjacent to an active enemy Guardian are difficult terrain for enemies.
 */
export function hamperingStanceDifficultKeys(
  mover: Pick<Combatant, 'side'>,
  state: readonly Combatant[],
  tiles: Map<string, GridTile>,
): Set<string> {
  const keys = new Set<string>();
  for (const guardian of state) {
    if (guardian.defeated || guardian.side === mover.side) continue;
    if (guardian.stanceState?.active?.id !== HAMPERING_STANCE_SOURCE) continue;
    const ownSquares = occupiedSquareKeys(guardian);
    const ownSet = new Set(ownSquares);
    for (const sq of ownSquares) {
      const [gx, gy] = sq.split(',').map(Number);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (dx === 0 && dy === 0) continue;
          const x=gx+dx,y=gy+dy,k=`${x},${y}`;
          if (ownSet.has(k)||keys.has(k)||!tiles.has(k))continue;
          const origin={...guardian,zFt:guardian.zFt??getTileElevationFt(guardian.x,guardian.y,tiles)};
          const square={x,y,zFt:getTileElevationFt(x,y,tiles)};
          if (creatureDistanceFt(origin,square)<=5&&!checkCreatureLine(origin,square,tiles,5).blocked)keys.add(k);
        }
      }
    }
  }
  return keys;
}
