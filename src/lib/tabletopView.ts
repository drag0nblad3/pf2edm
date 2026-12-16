/**
 * Tabletop camera for the battle board: the map is a sheet of paper lying on a
 * table, seen by a camera tilted back from straight overhead. The board plane
 * is rotated about the viewport centre (CSS rotateX) under a CSS perspective
 * whose origin is also the viewport centre.
 *
 * Board logic (pan, zoom, tile picking) keeps working in flat "plane"
 * coordinates: the position a point would have if the sheet were not tilted.
 * These helpers convert between screen and plane coordinates so pointer input
 * lands on the square that is drawn under it.
 */
type CreatureSize='Tiny'|'Small'|'Medium'|'Large'|'Huge'|'Gargantuan';

export const TABLETOP_TILT_DEG = 36;
export const TABLETOP_PERSPECTIVE_PX = 1500;

export type TabletopCamera = {tiltDeg: number; perspectivePx: number};
export const FLAT_CAMERA: TabletopCamera = {tiltDeg: 0, perspectivePx: TABLETOP_PERSPECTIVE_PX};
export const TABLETOP_CAMERA: TabletopCamera = {tiltDeg: TABLETOP_TILT_DEG, perspectivePx: TABLETOP_PERSPECTIVE_PX};

/**
 * Screen point (relative to the viewport's top-left) to the flat plane point
 * drawn under it, both relative to the viewport's top-left.
 */
export function screenToPlane(sx: number, sy: number, vw: number, vh: number, cam: TabletopCamera): {x: number; y: number} {
  if (!cam.tiltDeg) return {x: sx, y: sy};
  const t = (cam.tiltDeg * Math.PI) / 180, s = Math.sin(t), c = Math.cos(t), p = cam.perspectivePx;
  const dx = sx - vw / 2, dy = sy - vh / 2;
  // Forward: y3 = Y·c, z3 = Y·s, screen = (X, y3)·p/(p − z3). Solve for X, Y.
  const y = (dy * p) / (c * p + dy * s);
  const x = (dx * (p - y * s)) / p;
  return {x: x + vw / 2, y: y + vh / 2};
}

/** Flat plane point to where it is drawn on screen (the inverse of screenToPlane). */
export function planeToScreen(px: number, py: number, vw: number, vh: number, cam: TabletopCamera): {x: number; y: number} {
  if (!cam.tiltDeg) return {x: px, y: py};
  const t = (cam.tiltDeg * Math.PI) / 180, s = Math.sin(t), c = Math.cos(t), p = cam.perspectivePx;
  const X = px - vw / 2, Y = py - vh / 2, k = p / (p - Y * s);
  return {x: X * k + vw / 2, y: Y * c * k + vh / 2};
}

/**
 * Height of a wooden token piece in pixels. Medium and smaller pieces share one
 * thickness; each size step above Medium is slightly thicker.
 */
export function tokenThicknessPx(size: CreatureSize | undefined, tilePx: number): number {
  const step = size === 'Large' ? 1 : size === 'Huge' ? 2 : size === 'Gargantuan' ? 3 : 0;
  return Math.max(3, tilePx * (0.2 + 0.04 * step));
}

/** Height above the paper for effects drawn over the tokens (never hidden by a piece). */
export function overTokenLiftPx(tilePx: number): number {
  return tokenThicknessPx('Gargantuan', tilePx) + 2;
}
