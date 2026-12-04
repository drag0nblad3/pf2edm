import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import { tileKey, getTileElevationFt, canPlaceFootprint, footprintCenter, footprintStepFits, countPathDiagonals, diagonalSteps } from './gridGeometry';
import { removeCondition } from './conditionState';

export function isBoardWallTile(x: number, y: number, encounter: Pick<CombatEncounterData, 'gridWidth' | 'gridHeight'>, tileMap: Map<string, GridTile>): boolean {
  return x < 0 || y < 0 || x >= encounter.gridWidth || y >= encounter.gridHeight || tileMap.get(tileKey(x, y))?.terrain === 'wall';
}

/** Forced movement validates the entire destination footprint. */
export function planLegacyForcedMove(target: Combatant, fromX: number, fromY: number, squares: number, combatants: Combatant[], encounter: CombatEncounterData, tileMap: Map<string, GridTile>) {
    if (squares <= 0) return null;
    const t = target;
    const from=footprintCenter(combatants.find(c=>c.x===fromX&&c.y===fromY&&c.id!==target.id)??{x:fromX,y:fromY});
    const to=footprintCenter(t);
    const dx = Math.sign(to.x-from.x);
    const dy = Math.sign(to.y-from.y);
    if (!dx && !dy) return null;
    let destX = t.x;
    let destY = t.y;
    for (let step = 1; step <= squares; step++) {
      const nx = t.x + dx * step;
      const ny = t.y + dy * step;
      if(!footprintStepFits({...t,x:destX,y:destY},{...t,x:nx,y:ny},encounter,tileMap)||!canPlaceFootprint({...t,x:nx,y:ny},encounter,tileMap,combatants))break;
      destX = nx;
      destY = ny;
    }
    if (destX === t.x && destY === t.y) return null;
    return { x: destX, y: destY, zFt: getTileElevationFt(destX, destY, tileMap) };
}

/** Apply a legacy movement placement, including riders and released grapples. */
export function applyLegacyMovementPlacement(combatants: Combatant[], activeCombatant: Combatant, x: number, y: number, nextZ: number, voluntaryPath?:readonly string[]): Combatant[] {
  const riderId = activeCombatant.mountedRiderId;
  return combatants.map((c) => {
        if (c.id === activeCombatant.id || (riderId && c.id === riderId)) {
          // Moving ends Take Cover.
          return { ...c, x, y, zFt: nextZ, ...(c.id===activeCombatant.id&&voluntaryPath?{diagonalStepsThisTurn:diagonalSteps(c)+countPathDiagonals(voluntaryPath)}:{}), conditions: removeCondition(c.conditions, 'Taking Cover') };
        }
        // A grappler that moves away releases its hold (Grabbed/Restrained end).
        if (c.conditions.some((k) => (k.name === 'Grabbed' || k.name === 'Restrained') && k.sourceId === activeCombatant.id)) {
          return {
            ...c,
            conditions: c.conditions.filter(
              (k) => !((k.name === 'Grabbed' || k.name === 'Restrained') && k.sourceId === activeCombatant.id)
            ),
          };
        }
        return c;
  });
}
