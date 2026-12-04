import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import { tileKey } from './gridGeometry';
import { isWall, checkLineAndCover } from './visibility';

/** Squares per side a creature occupies (Player Core): Large 2, Huge 3, Gargantuan 4, otherwise 1. Anchored at its top-left square. */
export function sizeSquares(size?: string): number {
  const s = (size ?? '').toLowerCase();
  return s === 'gargantuan' ? 4 : s === 'huge' ? 3 : s === 'large' ? 2 : 1;
}

/** Every square a creature's space covers. */
export function occupiedSquareKeys(c: { x: number; y: number; size?: string }): string[] {
  const n = sizeSquares(c.size);
  const out: string[] = [];
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) out.push(tileKey(c.x + dx, c.y + dy));
  return out;
}

/**
 * PF2e grid distance from a point on the grid lines (a corner or a side of a space) to a square:
 * count squares stepped into, every second diagonal counting double (5/10/5 ft...).
 */
function stepsFromPointFt(px: number, py: number, x: number, y: number): number {
  const a = Math.max(0, Math.ceil(Math.abs(x + 0.5 - px) - 1e-9));
  const b = Math.max(0, Math.ceil(Math.abs(y + 0.5 - py) - 1e-9));
  return 5 * (Math.max(a, b) + Math.floor(Math.min(a, b) / 2));
}

/** Distance from a creature's space (any of its squares) to a square, counting squares outside the space. */
function stepsFromSpaceFt(x0: number, y0: number, n: number, x: number, y: number): number {
  const a = x < x0 ? x0 - x : x > x0 + n - 1 ? x - (x0 + n - 1) : 0;
  const b = y < y0 ? y0 - y : y > y0 + n - 1 ? y - (y0 + n - 1) : 0;
  return 5 * (Math.max(a, b) + Math.floor(Math.min(a, b) / 2));
}

/**
 * Where a cone or line leaves the caster's space: the side facing the aim for straight directions,
 * or the facing corner for diagonal ones (Player Core: cones start at a corner or side of your space).
 */
function directionalOrigin(ox: number, oy: number, n: number, aimX: number, aimY: number): { px: number; py: number; sx:number; sy:number } {
  const cx = ox + n / 2;
  const cy = oy + n / 2;
  const dx = aimX + 0.5 - cx;
  const dy = aimY + 0.5 - cy;
  const ang = Math.atan2(dy, dx);
  const oct = Math.round(ang / (Math.PI / 4)); // -4..4, multiples of 45°
  const sx = Math.round(Math.cos((oct * Math.PI) / 4));
  const sy = Math.round(Math.sin((oct * Math.PI) / 4));
  return {
    px: sx > 0 ? ox + n : sx < 0 ? ox : cx,
    py: sy > 0 ? oy + n : sy < 0 ? oy : cy,
    sx,sy,
  };
}

/**
 * PF2e area geometry (Player Core "Areas"), with line of effect blocked by walls:
 * - Burst: from a grid intersection (the chosen square's top-left corner) out to radiusFt.
 * - Cone: a quarter circle from a corner or side of the caster's space toward the aim square.
 * - Line: 5 ft wide, from the side or corner of the caster's space toward the aim square.
 * - Emanation: from every side of the caster's space, so larger creatures emanate further.
 * Distances count squares with alternating diagonals; a square is in the area if its distance is within the size.
 */
export function getBurstCells(
  centerX: number,
  centerY: number,
  radiusFt: number,
  encounter: CombatEncounterData,
  tileMap?: Map<string, GridTile>
): Set<string> {
  const cells = new Set<string>();
  const rSq = Math.ceil(radiusFt / 5);
  for (let y = Math.max(0, centerY - rSq); y <= Math.min(encounter.gridHeight - 1, centerY + rSq - 1); y++) {
    for (let x = Math.max(0, centerX - rSq); x <= Math.min(encounter.gridWidth - 1, centerX + rSq - 1); x++) {
      if (tileMap && isWall(x, y, tileMap)) continue;
      if (stepsFromPointFt(centerX, centerY, x, y) > radiusFt) continue;
      // Line of effect from the origin corner: trace from the nearest square that touches it.
      const sx = x < centerX ? centerX - 1 : centerX;
      const sy = y < centerY ? centerY - 1 : centerY;
      if (tileMap && !(x === sx && y === sy)) {
        if (isWall(sx, sy, tileMap) || checkLineAndCover(sx, sy, x, y, tileMap).blocked) continue;
      }
      cells.add(tileKey(x, y));
    }
  }
  return cells;
}

export function getConeCells(
  originX: number,
  originY: number,
  aimX: number,
  aimY: number,
  lengthFt: number,
  encounter: CombatEncounterData,
  tileMap?: Map<string, GridTile>,
  casterSize?: string
): Set<string> {
  const cells = new Set<string>();
  const n = sizeSquares(casterSize);
  if (aimX >= originX && aimX < originX + n && aimY >= originY && aimY < originY + n) return cells;
  const { px, py } = directionalOrigin(originX, originY, n, aimX, aimY);
  const aimAngle = Math.atan2(aimY + 0.5 - (originY + n / 2), aimX + 0.5 - (originX + n / 2));
  const snapped = Math.round(aimAngle / (Math.PI / 4)) * (Math.PI / 4);
  const halfSpreadRad = Math.PI / 4 + 1e-6; // 90° cone, 45° each side
  const rSq = Math.ceil(lengthFt / 5) + n;

  for (let y = Math.max(0, originY - rSq); y <= Math.min(encounter.gridHeight - 1, originY + rSq); y++) {
    for (let x = Math.max(0, originX - rSq); x <= Math.min(encounter.gridWidth - 1, originX + rSq); x++) {
      if (x >= originX && x < originX + n && y >= originY && y < originY + n) continue; // not the caster's own space
      if (tileMap && isWall(x, y, tileMap)) continue;
      if (stepsFromPointFt(px, py, x, y) > lengthFt) continue;
      const cellAngle = Math.atan2(y + 0.5 - py, x + 0.5 - px);
      let angleDiff = Math.abs(cellAngle - snapped);
      if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;
      if (angleDiff > halfSpreadRad) continue;
      if (tileMap && checkLineAndCover(originX, originY, x, y, tileMap).blocked) continue;
      cells.add(tileKey(x, y));
    }
  }
  return cells;
}

export function getLineCells(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  maxRangeFt: number,
  encounter: CombatEncounterData,
  tileMap?: Map<string, GridTile>,
  casterSize?: string
): Set<string> {
  const cells = new Set<string>();
  const n = sizeSquares(casterSize);
  if(bx>=ax&&bx<ax+n&&by>=ay&&by<ay+n)return cells;
  const { px, py, sx, sy } = directionalOrigin(ax, ay, n, bx, by);
  // The direction and origin must use the same octant, even for off-axis aims.
  const maxSteps = Math.ceil(maxRangeFt / 5);
  for (let i = 0; i < maxSteps; i++) {
    const x = Math.floor(px + sx * (i+0.5));
    const y = Math.floor(py + sy * (i+0.5));
    if (x >= ax && x < ax + n && y >= ay && y < ay + n) continue;
    if (x < 0 || y < 0 || x >= encounter.gridWidth || y >= encounter.gridHeight) break;
    if (stepsFromPointFt(px, py, x, y) > maxRangeFt) break;
    if (tileMap && isWall(x, y, tileMap)) break; // Line stops at solid wall (LoE)!
    cells.add(tileKey(x, y));
  }
  return cells;
}

export function getEmanationCells(
  originX: number,
  originY: number,
  radiusFt: number,
  encounter: CombatEncounterData,
  tileMap?: Map<string, GridTile>,
  includeOrigin = true,
  casterSize?: string
): Set<string> {
  const cells = new Set<string>();
  const n = sizeSquares(casterSize);
  const rSq = Math.ceil(radiusFt / 5);
  for (let y = Math.max(0, originY - rSq); y <= Math.min(encounter.gridHeight - 1, originY + n - 1 + rSq); y++) {
    for (let x = Math.max(0, originX - rSq); x <= Math.min(encounter.gridWidth - 1, originX + n - 1 + rSq); x++) {
      const inside = x >= originX && x < originX + n && y >= originY && y < originY + n;
      if (inside) {
        if (includeOrigin) cells.add(tileKey(x, y));
        continue;
      }
      if (tileMap && isWall(x, y, tileMap)) continue;
      if (stepsFromSpaceFt(originX, originY, n, x, y) > radiusFt) continue;
      const sx = Math.min(Math.max(x, originX), originX + n - 1);
      const sy = Math.min(Math.max(y, originY), originY + n - 1);
      if (tileMap && checkLineAndCover(sx, sy, x, y, tileMap).blocked) continue;
      cells.add(tileKey(x, y));
    }
  }
  return cells;
}

export function findOpenTileNear(
  cx: number,
  cy: number,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  existingCombatants: Combatant[],
  maxRadius = 4
): { x: number; y: number } {
  const occupied = new Set(
    existingCombatants.filter((c) => !c.defeated).map((c) => tileKey(c.x, c.y))
  );
  for (let r = 1; r <= maxRadius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= encounter.gridWidth || ny >= encounter.gridHeight) continue;
        if (isWall(nx, ny, tileMap)) continue;
        if (!occupied.has(tileKey(nx, ny))) return { x: nx, y: ny };
      }
    }
  }
  return { x: Math.min(encounter.gridWidth - 2, cx + 1), y: cy };
}
