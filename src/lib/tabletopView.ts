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
  return Math.max(3, tilePx * (0.28 + 0.05 * step));
}

/** Height above the paper for effects drawn over the tokens (never hidden by a piece). `aloft`: over a flier's. */
export function overTokenLiftPx(tilePx: number, aloft = false): number {
  return tokenThicknessPx('Gargantuan', tilePx) + 2 + (aloft ? hoverLiftPx(tilePx) : 0);
}

/** How deep the narrow piece of a raised wall is. The walls are an inch thick; this is just enough to see from above. */
export function wallDepthPx(tilePx: number): number {
  return Math.max(3, tilePx * 0.11);
}

/** Height of a raised piece. The tallest, 20 feet, is half a square, so pieces behind it stay readable. */
export function wallPiecePx(heightFt: number, tilePx: number): number {
  return Math.max(4, tilePx * (heightFt / 40));
}

/** How far above the paper a flier's piece floats: just clear of the tallest raised wall. */
export function hoverLiftPx(tilePx: number): number {
  return wallPiecePx(20, tilePx) + Math.max(2, tilePx * 0.12);
}

export type WoodStain = 'party' | 'companion' | 'ally' | 'enemy' | 'natural';

/** Which stain a piece's wood gets, so sides read at a glance. */
export function woodStainFor(side: 'pc' | 'enemy' | 'ally', isCompanion: boolean): WoodStain {
  if (side === 'enemy') return 'enemy';
  if (isCompanion) return 'companion';
  return side === 'pc' ? 'party' : 'ally';
}

/** Hue rotation from the base brown wood (about 30°) to each stain. */
export const WOOD_STAIN_HUE: Record<WoodStain, number> = {party: 85, companion: 180, ally: 135, enemy: -32, natural: 0};
/** Disc colour (HSL hue) for pieces with no art. */
export const WOOD_STAIN_DISC_HUE: Record<WoodStain, number> = {party: 115, companion: 210, ally: 165, enemy: 0, natural: 30};

/** Width of the wooden rim around a piece's art. */
export function tokenRimPx(tilePx: number): number {
  return Math.max(1.5, Math.min(4, tilePx * 0.06));
}

/**
 * Map sprites that are physical things on the table (dropped items, a summoned
 * protector tree) and so are drawn as wooden pieces rather than printed art.
 */
export function spritePieceStain(key: string, spriteId: string): WoodStain | undefined {
  if (key.startsWith('ground-copy:') || key.startsWith('loot:')) return 'natural';
  if (spriteId === 'vfx_timber_sentinel') return 'party';
  return undefined;
}
