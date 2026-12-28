import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import { tileKey, nearestLegalAnchor, footprintWidth, footprintCells, verticalDistanceFt, creatureDistanceFt, type Footprint } from './gridGeometry';
export { sizeSquares, occupiedSquareKeys } from './gridGeometry';
import { isWall, openAbove, seePastWall, checkLineAndCover } from './visibility';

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
 * - Line: 5 ft wide, from the side or corner of the caster's space toward the aim square; from a larger
 *   space, along whichever of its rows or columns faces that square.
 * - Emanation: from every side of the caster's space, so larger creatures emanate further.
 * Distances count squares with alternating diagonals; a square is in the area if its distance is within the size.
 */
export function getBurstCells(
  centerX: number,
  centerY: number,
  radiusFt: number,
  encounter: Pick<CombatEncounterData, 'gridWidth' | 'gridHeight'>,
  tileMap?: Map<string, GridTile>
): Set<string> {
  const cells = new Set<string>();
  const rSq = Math.ceil(radiusFt / 5);
  for (let y = Math.max(0, centerY - rSq); y <= Math.min(encounter.gridHeight - 1, centerY + rSq - 1); y++) {
    for (let x = Math.max(0, centerX - rSq); x <= Math.min(encounter.gridWidth - 1, centerX + rSq - 1); x++) {
      if (tileMap && isWall(x, y, tileMap) && !openAbove(x, y, tileMap)) continue;
      if (stepsFromPointFt(centerX, centerY, x, y) > radiusFt) continue;
      // Line of effect from the origin corner: trace from the nearest square that touches it.
      const sx = x < centerX ? centerX - 1 : centerX;
      const sy = y < centerY ? centerY - 1 : centerY;
      if (tileMap && !(x === sx && y === sy)) {
        const corner = tileMap.get(tileKey(sx, sy));
        if (corner?.terrain === 'wall' && !seePastWall(corner) || checkLineAndCover(sx, sy, x, y, tileMap).blocked) continue;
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
  casterSize?: string,
  spaceSquares?: number
): Set<string> {
  const cells = new Set<string>();
  const n = footprintWidth({x:0,y:0,size:casterSize,spaceSquares});
  if (aimX >= originX && aimX < originX + n && aimY >= originY && aimY < originY + n) return cells;
  const { px, py } = directionalOrigin(originX, originY, n, aimX, aimY);
  const aimAngle = Math.atan2(aimY + 0.5 - (originY + n / 2), aimX + 0.5 - (originX + n / 2));
  const snapped = Math.round(aimAngle / (Math.PI / 4)) * (Math.PI / 4);
  const halfSpreadRad = Math.PI / 4 + 1e-6; // 90° cone, 45° each side
  const rSq = Math.ceil(lengthFt / 5) + n;

  for (let y = Math.max(0, originY - rSq); y <= Math.min(encounter.gridHeight - 1, originY + rSq); y++) {
    for (let x = Math.max(0, originX - rSq); x <= Math.min(encounter.gridWidth - 1, originX + rSq); x++) {
      if (x >= originX && x < originX + n && y >= originY && y < originY + n) continue; // not the caster's own space
      if (tileMap && isWall(x, y, tileMap) && !openAbove(x, y, tileMap)) continue;
      if (stepsFromPointFt(px, py, x, y) > lengthFt) continue;
      const cellAngle = Math.atan2(y + 0.5 - py, x + 0.5 - px);
      let angleDiff = Math.abs(cellAngle - snapped);
      if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;
      if (angleDiff > halfSpreadRad) continue;
      if(tileMap&&checkLineAndCover(Math.min(Math.max(x,originX),originX+n-1),Math.min(Math.max(y,originY),originY+n-1),x,y,tileMap).blocked)continue;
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
  casterSize?: string,
  spaceSquares?: number,
  /** A 10-foot-wide line: its second row lies clockwise (1) or counterclockwise (-1) of the first. */
  secondRow?: 1 | -1
): Set<string> {
  const cells = new Set<string>();
  const n = footprintWidth({x:0,y:0,size:casterSize,spaceSquares});
  if(bx>=ax&&bx<ax+n&&by>=ay&&by<ay+n)return cells;
  const { px: sideX, py: sideY, sx, sy } = directionalOrigin(ax, ay, n, bx, by);
  // A straight line leaves a large space from the row or column that faces the aim.
  const px = sx === 0 && n > 1 ? Math.min(Math.max(bx, ax), ax + n - 1) + 0.5 : sideX;
  const py = sy === 0 && n > 1 ? Math.min(Math.max(by, ay), ay + n - 1) + 0.5 : sideY;
  // The direction and origin must use the same octant, even for off-axis aims.
  const maxSteps = Math.ceil(maxRangeFt / 5);
  const roll = (ox: number, oy: number) => {
    let last: { x: number; y: number } | undefined;
    for (let i = 0; i < maxSteps; i++) {
      const x = Math.floor(px + sx * (i+0.5)) + ox;
      const y = Math.floor(py + sy * (i+0.5)) + oy;
      if (x >= ax && x < ax + n && y >= ay && y < ay + n) continue;
      if (x < 0 || y < 0 || x >= encounter.gridWidth || y >= encounter.gridHeight) break;
      if (stepsFromPointFt(px, py, x, y) > maxRangeFt) break;
      const wall = tileMap?.get(tileKey(x, y));
      const stops = wall?.terrain === 'wall' && !seePastWall(wall);
      if (stops && !openAbove(x, y, tileMap!)) break; // Line stops at solid wall (LoE)!
      const before = last ?? { x: Math.min(Math.max(x, ax), ax + n - 1), y: Math.min(Math.max(y, ay), ay + n - 1) };
      if (tileMap && checkLineAndCover(before.x, before.y, x, y, tileMap).blocked) break;
      last = { x, y };
      cells.add(tileKey(x, y));
      if (stops) break; // It caught whoever flies above this one, and goes no farther.
    }
  };
  roll(0, 0);
  // The rows lie side by side across the line's shorter axis.
  if (secondRow && Math.abs(sx) >= Math.abs(sy)) roll(0, secondRow * Math.sign(sx));
  else if (secondRow) roll(-secondRow * Math.sign(sy), 0);
  return cells;
}

export function getEmanationCells(
  originX: number,
  originY: number,
  radiusFt: number,
  encounter: CombatEncounterData,
  tileMap?: Map<string, GridTile>,
  includeOrigin = true,
  casterSize?: string,
  spaceSquares?: number
): Set<string> {
  const cells = new Set<string>();
  const n = footprintWidth({x:0,y:0,size:casterSize,spaceSquares});
  const rSq = Math.ceil(radiusFt / 5);
  for (let y = Math.max(0, originY - rSq); y <= Math.min(encounter.gridHeight - 1, originY + n - 1 + rSq); y++) {
    for (let x = Math.max(0, originX - rSq); x <= Math.min(encounter.gridWidth - 1, originX + n - 1 + rSq); x++) {
      const inside = x >= originX && x < originX + n && y >= originY && y < originY + n;
      if (inside) {
        if (includeOrigin) cells.add(tileKey(x, y));
        continue;
      }
      if (tileMap && isWall(x, y, tileMap) && !openAbove(x, y, tileMap)) continue;
      if (stepsFromSpaceFt(originX, originY, n, x, y) > radiusFt) continue;
      const sx = Math.min(Math.max(x, originX), originX + n - 1);
      const sy = Math.min(Math.max(y, originY), originY + n - 1);
      if (tileMap && checkLineAndCover(sx, sy, x, y, tileMap).blocked) continue;
      cells.add(tileKey(x, y));
    }
  }
  return cells;
}

/** An area as it lies on the map, and how high. The squares say where it is seen
 * from above; `areaCatches` adds the height. */
export interface AreaVolume {
  shape: 'burst' | 'cone' | 'line' | 'emanation';
  sizeFt: number;
  origin: Footprint;
  aim: Footprint;
  cells: ReadonlySet<string>;
  /** Ground height at the aimed square, when nobody is there. */
  floorFt?: number;
  /** Farthest the center of a burst may be from its caster. */
  center?: { from: Footprint; rangeFt: number };
  /** A burst that is a cylinder instead of a sphere: how tall it stands. */
  tallFt?: number;
  /** A shape with a height of its own, judged by its owner. */
  anyHeight?: true;
}
type AreaActor = Footprint & { defeated?: boolean };
/** Two distances at right angles, in feet, as one. */
const joinFt = (a: number, b: number) => Math.max(a, b) + Math.floor(Math.min(a, b) / 10) * 5;
/** Feet from the origin's space up (or down, below zero) to another space. */
const rise = (from: Footprint, to: Footprint) => verticalDistanceFt(from, to) * Math.sign((to.zFt ?? 0) - (from.zFt ?? 0));
/** The caster picks a square. The height follows from who is there: the lowest
 * creature in that square, or else the ground. */
export function areaAimHeight(area: AreaVolume, actors: readonly AreaActor[]): number {
  const level = area.origin.zFt ?? 0, floor = area.floorFt ?? area.aim.zFt ?? level;
  if (area.aim.zFt !== undefined) return area.aim.zFt;
  const key = tileKey(area.aim.x, area.aim.y);
  const heights = actors.filter((c) => !c.defeated && c.zFt !== undefined && footprintCells(c).some((p) => tileKey(p.x, p.y) === key)).map((c) => c.zFt!);
  const height = heights.length ? Math.min(...heights) : floor;
  // The center of a burst has a range; a creature too high up cannot carry it there.
  return area.center && creatureDistanceFt(area.center.from, { ...area.aim, zFt: height }) > area.center.rangeFt ? floor : height;
}
/** Whether any part of a creature's space is inside the area, counting height.
 * - Burst: a sphere around the corner, at the height aimed at.
 * - Cylinder: straight up from the ground, or from the lowest creature in it, but always as high as the aim.
 * - Emanation: from every side of the caster's space, up and down too.
 * - Cone: 45 degrees either side of level, or tilted by 45 degrees when the aim is above or below that.
 * - Line: 5 feet thick, straight at the aim. Going down it stops at the aimed height and runs on level. */
export function areaCatches(area: AreaVolume, c: AreaActor, actors: readonly AreaActor[]): boolean {
  // The squares were drawn from the caster's own size, mounted or not.
  const { x, y, zFt, size, spaceSquares } = area.origin, origin: Footprint = { x, y, zFt, size, spaceSquares };
  const { aim, sizeFt } = area, n = footprintWidth(origin), up = c.zFt === undefined ? 0 : rise(origin, c);
  const own = (x: number, y: number) => x >= origin.x && x < origin.x + n && y >= origin.y && y < origin.y + n;
  const inside = footprintCells(c).filter((p) => area.cells.has(tileKey(p.x, p.y)) || area.shape === 'emanation' && up !== 0 && own(p.x, p.y));
  if (!inside.length) return false;
  if (area.anyHeight || c.zFt === undefined) return true;
  if (area.shape === 'emanation') return inside.some((p) => joinFt(stepsFromSpaceFt(origin.x, origin.y, n, p.x, p.y), Math.abs(up)) <= sizeFt);
  const height = areaAimHeight(area, actors);
  if (area.shape === 'burst' && area.tallFt) {
    const there = actors.filter((a) => !a.defeated && a.zFt !== undefined && footprintCells(a).some((p) => area.cells.has(tileKey(p.x, p.y))));
    const foot = Math.max(Math.min(area.floorFt ?? height, height, ...there.map((a) => a.zFt!)), height + 5 - area.tallFt);
    return c.zFt < foot + area.tallFt && c.zFt + 5 * footprintWidth(c) > foot;
  }
  if (area.shape === 'burst') {
    const below = height - c.zFt - 5 * footprintWidth(c), gap = Math.max(0, c.zFt - height, below);
    return inside.some((p) => joinFt(stepsFromPointFt(aim.x, aim.y, p.x, p.y), 5 * (Math.floor(gap / 5) + 1)) <= sizeFt);
  }
  const { px, py } = directionalOrigin(origin.x, origin.y, n, aim.x, aim.y);
  const slope = rise(origin, { x: aim.x, y: aim.y, zFt: height }), aimFt = stepsFromPointFt(px, py, aim.x, aim.y);
  const level = (h: number, v: number) => v <= 2.5 || v <= h - 2.5;
  const tilt = level(aimFt, Math.abs(slope)) ? 0 : Math.sign(slope);
  return inside.some((p) => {
    const h = stepsFromPointFt(px, py, p.x, p.y);
    if (joinFt(h, Math.abs(up)) > sizeFt) return false;
    if (area.shape === 'cone') return tilt ? up * tilt >= -2.5 : level(h, Math.abs(up));
    const along = slope * h / aimFt, lineFt = slope < 0 ? Math.max(slope, along) : along;
    return verticalDistanceFt({ ...origin, zFt: (origin.zFt ?? 0) + lineFt }, c) <= 2.5;
  });
}

export function findOpenTileNear(
  cx: number,
  cy: number,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  existingCombatants: Combatant[],
  maxRadius = 4,
  size?: string
): { x: number; y: number } {
  const anchor=nearestLegalAnchor({x:cx,y:cy,size},encounter,tileMap,existingCombatants,maxRadius,false);
  if(!anchor)throw new Error('No legal creature placement near '+cx+','+cy);
  return anchor;
}
