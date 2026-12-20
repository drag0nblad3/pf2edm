import type { Combatant, GridTile } from '../../../types/pf2e';
import { exclusiveScopedEffect } from '../effects/sourceScopedEffects';
import { occupiedSquareKeys } from './gridGeometry';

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
    if (!exclusiveScopedEffect(guardian.sourceScopedEffects ?? [], guardian.id, HAMPERING_STANCE_SOURCE)) continue;
    const ownSquares = occupiedSquareKeys(guardian);
    const ownSet = new Set(ownSquares);
    for (const sq of ownSquares) {
      const [gx, gy] = sq.split(',').map(Number);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (dx === 0 && dy === 0) continue;
          const k = `${gx + dx},${gy + dy}`;
          if (!ownSet.has(k) && tiles.has(k)) keys.add(k);
        }
      }
    }
  }
  return keys;
}
