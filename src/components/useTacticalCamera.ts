import {readMapPreference,writeMapPreference,isBooleanPreference,isZoomPreference} from '../lib/battleMapPreferences';
import React, { startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CombatEncounterData } from '../types/pf2e';
import { cameraForView, normalTurn, screenToPlane, turnPoint, unturnPoint, type MapTurn } from '../lib/tabletopView';

export const MIN_TILE_PX = 12;
export const MAX_TILE_PX = 64;

/** Room kept under the map for the combat feed, so the bottom row is never hidden by it. */
const FEED_INSET_PX = 68;

/** How far a press may wander and still be a tap. A finger is less steady than a mouse. */
const TAP_SLOP_PX = { mouse: 5, touch: 10 };
/** The board is redrawn at a new zoom only once the camera has been still this long. */
const ZOOM_SETTLE_MS = 140;
/** A flick keeps gliding: speeds in px/ms, and the time over which it slows. */
const GLIDE = { minSpeed: 0.15, stopSpeed: 0.02, maxSpeed: 3.5, slowMs: 260 };
/** The table's wood grain repeats at these distances, so it can slide without being redrawn. */
const WOOD_REPEAT = { x: 600, y: 900 };

type Point = { x: number; y: number };
export type CameraView = { tilePx: number; pan: Point };

/** Keep a large map inside the viewport, or center a map smaller than it. */
export function clampTacticalPan(rawX: number, rawY: number, size: number, gridWidth: number, gridHeight: number, vw: number, vh: number, bottomInset = 0): Point {
  const mapW = gridWidth * size;
  const mapH = gridHeight * size;
  return {
    x: mapW <= vw ? (vw - mapW) / 2 : Math.max(vw - mapW, Math.min(0, rawX)),
    y: mapH <= vh - bottomInset ? (vh - bottomInset - mapH) / 2 : Math.max(vh - bottomInset - mapH, Math.min(0, rawY)),
  };
}

const clampTile = (size: number) => Math.max(MIN_TILE_PX, Math.min(MAX_TILE_PX, size));
const wrap = (value: number, period: number) => ((value % period) + period) % period;
const reducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Board camera and gesture state; does not read or mutate combatants.
 *
 * The live camera is a ref painted straight onto the registered layers, so
 * dragging, pinching and camera moves never re-render the board. `tilePx` is
 * the zoom the board was last drawn at: during a zoom the layers are scaled
 * from it, and it catches up once the camera is still.
 */
export function useTacticalCamera(encounter: Pick<CombatEncounterData, 'id' | 'gridWidth' | 'gridHeight'>) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [tilePx, setTilePx] = useState<number>(()=>readMapPreference('zoom',36,isZoomPreference));
  useEffect(()=>{const timer=setTimeout(()=>writeMapPreference('zoom',tilePx),450);return ()=>clearTimeout(timer);},[tilePx]);
  // Tabletop view: the map is a tilted sheet of paper. Camera math stays in
  // flat plane coordinates; screen input is converted with screenToPlane.
  const [tabletop, setTabletop] = useState<boolean>(()=>readMapPreference('tabletop',true,isBooleanPreference));
  useEffect(()=>writeMapPreference('tabletop',tabletop),[tabletop]);
  const [standing, setStanding] = useState<boolean>(()=>readMapPreference('standing',false,isBooleanPreference));
  useEffect(()=>writeMapPreference('standing',standing),[standing]);
  /** Whether planning a move marks where enemies could attack in melee. */
  const [showThreat, setShowThreat] = useState<boolean>(()=>readMapPreference('threat',true,isBooleanPreference));
  useEffect(()=>writeMapPreference('threat',showThreat),[showThreat]);
  const camera = cameraForView(tabletop, standing);
  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  const view = useRef<CameraView>({ tilePx, pan: { x: 0, y: 0 } });
  /** The zoom the layers' own pixels were laid out at. */
  const drawnTilePx = useRef(tilePx);
  const layers = useRef(new Map<HTMLElement, 'board' | 'table'>());
  const watchers = useRef(new Set<() => void>());
  const settleTimer = useRef<number | undefined>(undefined);

  /** The viewport's place on screen, read once per gesture so that moving never waits for layout. */
  const frame = useRef({ left: 0, top: 0, w: 0, h: 0 });
  // The map can be turned a quarter at a time. `pan` places the turned map's top left.
  const [mapTurn, setMapTurn] = useState<MapTurn>(0);
  const turnRef = useRef<MapTurn>(0);
  /** Degrees still to go of a turn being shown. */
  const spin = useRef(0);
  const turnedW = () => (turnRef.current % 2 ? encounter.gridHeight : encounter.gridWidth);
  const turnedH = () => (turnRef.current % 2 ? encounter.gridWidth : encounter.gridHeight);

  const paintLayer = (el: HTMLElement, kind: 'board' | 'table') => {
    const { pan, tilePx: size } = view.current;
    if (kind === 'table') {
      el.style.transform = `translate3d(${wrap(pan.x, WOOD_REPEAT.x)}px, ${wrap(pan.y, WOOD_REPEAT.y)}px, -1px)`;
      return;
    }
    const scale = size / drawnTilePx.current;
    const turn = turnRef.current, drawn = drawnTilePx.current, { w, h } = frame.current;
    const swing = spin.current ? `translate(${w / 2}px, ${h / 2}px) rotate(${spin.current}deg) translate(${-w / 2}px, ${-h / 2}px) ` : '';
    const corner = turnPoint(0, 0, encounter.gridWidth, encounter.gridHeight, turn);
    el.style.transform = `${swing}translate3d(${pan.x}px, ${pan.y}px, 0)${scale === 1 ? '' : ` scale3d(${scale}, ${scale}, ${scale})`}${turn ? ` translate(${corner.x * drawn}px, ${corner.y * drawn}px) rotate(${turn * 90}deg)` : ''}`;
    const angle = turn * 90 + spin.current, rad = (angle * Math.PI) / 180;
    el.style.setProperty('--face', `${-angle}deg`);
    // Which way on the sheet is toward the viewer, for its thickness and shadow.
    el.style.setProperty('--near-x', Math.sin(rad).toFixed(3));
    el.style.setProperty('--near-y', Math.cos(rad).toFixed(3));
  };
  const paint = () => {
    layers.current.forEach((kind, el) => paintLayer(el, kind));
    watchers.current.forEach((watch) => watch());
  };
  const layerRef = (kind: 'board' | 'table') => (el: HTMLElement | null) => {
    if (!el) return;
    layers.current.set(el, kind);
    paintLayer(el, kind);
    return () => { layers.current.delete(el); };
  };
  /** Refs for whatever moves with the map: its contents, and the table under it. */
  const boardLayerRef = useCallback(layerRef('board'), []);
  const tableLayerRef = useCallback(layerRef('table'), []);
  const getCameraView = useCallback(() => view.current, []);
  /** Calls back on every camera change, for overlays placed in screen space. */
  const watchCamera = useCallback((watch: () => void) => {
    watchers.current.add(watch);
    return () => { watchers.current.delete(watch); };
  }, []);

  useLayoutEffect(() => {
    drawnTilePx.current = tilePx;
    paint();
    settleZoom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tilePx]);

  const settleZoom = () => {
    window.clearTimeout(settleTimer.current);
    if (view.current.tilePx === drawnTilePx.current) return;
    settleTimer.current = window.setTimeout(() => {
      if (activePointersRef.current.size > 0 || motionRaf.current !== null) { settleZoom(); return; }
      startTransition(() => setTilePx(view.current.tilePx));
    }, ZOOM_SETTLE_MS);
  };
  const setView = (size: number, pan: Point) => {
    view.current = { tilePx: size, pan };
    paint();
    settleZoom();
  };

  const measure = () => {
    const vp = viewportRef.current;
    if (!vp) return false;
    const rect = vp.getBoundingClientRect();
    frame.current = { left: rect.left + vp.clientLeft, top: rect.top + vp.clientTop, w: vp.clientWidth, h: vp.clientHeight };
    return true;
  };
  /** Client point to flat plane point relative to the viewport's padding box. */
  const toPlane = (clientX: number, clientY: number): Point => {
    const f = frame.current;
    return screenToPlane(clientX - f.left, clientY - f.top, f.w, f.h, cameraRef.current);
  };
  /** The square drawn under a client point, or null off the map. */
  const squareAt = (clientX: number, clientY: number): Point | null => {
    if (!measure()) return null;
    const plane = toPlane(clientX, clientY), { pan, tilePx: size } = view.current;
    const at = unturnPoint((plane.x - pan.x) / size, (plane.y - pan.y) / size, encounter.gridWidth, encounter.gridHeight, turnRef.current);
    const x = Math.floor(at.x), y = Math.floor(at.y);
    return x >= 0 && y >= 0 && x < encounter.gridWidth && y < encounter.gridHeight ? { x, y } : null;
  };
  const clampPan = (rawX: number, rawY: number, size: number): Point => {
    if (!frame.current.w && !measure()) return { x: rawX, y: rawY };
    return clampTacticalPan(rawX, rawY, size, turnedW(), turnedH(), frame.current.w, frame.current.h, FEED_INSET_PX);
  };

  const activePointersRef = useRef<Map<number, Point>>(new Map());
  const pinchStateRef = useRef<{ dist: number; tilePx: number; worldX: number; worldY: number } | null>(null);
  const dragStateRef = useRef<{ active: boolean; from: Point; orig: Point; moved: boolean }>({ active: false, from: { x: 0, y: 0 }, orig: { x: 0, y: 0 }, moved: false });
  /** Recent map positions of a drag, for the speed of a flick. */
  const trail = useRef<Array<Point & { t: number }>>([]);
  const motionRaf = useRef<number | null>(null);
  const wheelTarget = useRef<{ tilePx: number; focal: Point } | null>(null);
  const cameraReturnTimerRef = useRef<number | null>(null);
  const savedCameraRef = useRef<CameraView | null>(null);

  // Re-clamp map cleanly whenever the viewport resizes (e.g. rotating phone portrait <-> landscape)
  useLayoutEffect(() => {
    const vp = viewportRef.current;
    const reclamp = () => {
      measure();
      const { pan, tilePx: size } = view.current;
      setView(size, clampPan(pan.x, pan.y, size));
    };
    reclamp();
    if (!vp || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(reclamp);
    ro.observe(vp);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encounter.gridWidth, encounter.gridHeight]);

  // One motion runs at a time, and any touch, wheel or newer motion stops it.
  const cancelCameraAnimation = (clearSavedReturn = false) => {
    if (motionRaf.current !== null) {
      cancelAnimationFrame(motionRaf.current);
      motionRaf.current = null;
      // A turn cut short by a touch or a newer motion snaps to its end.
      if (spin.current) { spin.current = 0; paint(); }
    }
    wheelTarget.current = null;
    if (clearSavedReturn) {
      if (cameraReturnTimerRef.current !== null) {
        window.clearTimeout(cameraReturnTimerRef.current);
        cameraReturnTimerRef.current = null;
      }
      savedCameraRef.current = null;
    }
  };
  /** Runs a step each frame until it returns false. */
  const runMotion = (step: (dtMs: number, elapsedMs: number) => boolean) => {
    cancelCameraAnimation(false);
    const start = performance.now();
    let last = start;
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(64, now - last));
      last = now;
      motionRaf.current = null;
      if (step(dt, now - start)) motionRaf.current = requestAnimationFrame(tick);
    };
    motionRaf.current = requestAnimationFrame(tick);
  };

  const glideTo = (size: number, pan: Point, durationMs: number) => {
    const from = view.current;
    if (
      durationMs <= 16 || reducedMotion() ||
      (Math.abs(from.tilePx - size) < 0.25 && Math.abs(from.pan.x - pan.x) < 2 && Math.abs(from.pan.y - pan.y) < 2)
    ) {
      cancelCameraAnimation(false);
      setView(size, pan);
      return;
    }
    runMotion((_dt, elapsed) => {
      const t = Math.max(0, Math.min(1, elapsed / durationMs));
      const eased = 1 - Math.pow(1 - t, 3); // cubic ease-out
      const mix = (a: number, b: number) => (t === 1 ? b : a + (b - a) * eased);
      setView(mix(from.tilePx, size), { x: mix(from.pan.x, pan.x), y: mix(from.pan.y, pan.y) });
      return t < 1;
    });
  };
  const animateCameraTo = (targetTilePx: number, targetPanX: number, targetPanY: number, durationMs = 420) => {
    // The player's own hand on the map outranks any automatic move.
    if (activePointersRef.current.size > 0) return;
    const size = Math.round(clampTile(targetTilePx) * 10) / 10;
    glideTo(size, clampPan(targetPanX, targetPanY, size), durationMs);
  };

  const computeCenteredPan = (gx: number, gy: number, size: number): Point | null => {
    if (!measure()) return null;
    const { w, h } = frame.current, at = turnPoint(gx + 0.5, gy + 0.5, encounter.gridWidth, encounter.gridHeight, turnRef.current);
    return clampPan(w / 2 - at.x * size, (h - FEED_INSET_PX) / 2 + 12 - at.y * size, size);
  };

  /** A point of the map, in squares, to the flat plane point it is drawn at. */
  const toMapPlane = (x: number, y: number): Point => {
    const { pan, tilePx: size } = view.current, at = turnPoint(x, y, encounter.gridWidth, encounter.gridHeight, turnRef.current);
    return { x: pan.x + at.x * size, y: pan.y + at.y * size };
  };

  /** Turn the map a quarter around the middle of the view, clockwise for 1 and back for -1. */
  const turnMap = (by: 1 | -1) => {
    if (!measure()) return;
    cancelCameraAnimation(true);
    const { pan, tilePx: size } = view.current, { w, h } = frame.current;
    const middle = unturnPoint((w / 2 - pan.x) / size, (h / 2 - pan.y) / size, encounter.gridWidth, encounter.gridHeight, turnRef.current);
    const next = normalTurn(turnRef.current + by), left = spin.current - by * 90;
    turnRef.current = next;
    setMapTurn(next);
    const at = turnPoint(middle.x, middle.y, encounter.gridWidth, encounter.gridHeight, next);
    const from = { x: w / 2 - at.x * size, y: h / 2 - at.y * size }, to = clampPan(from.x, from.y, size);
    if (reducedMotion()) { spin.current = 0; setView(size, to); return; }
    spin.current = left;
    setView(size, from);
    runMotion((_dt, elapsed) => {
      const t = Math.max(0, Math.min(1, elapsed / 340)), eased = 1 - Math.pow(1 - t, 3);
      spin.current = t === 1 ? 0 : left * (1 - eased);
      setView(size, t === 1 ? to : { x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased });
      return t < 1;
    });
  };

  // Auto-center camera smoothly on a grid coordinate
  const centerCameraOn = (gx: number, gy: number, customTilePx?: number, durationMs = 340) => {
    const size = customTilePx ?? view.current.tilePx;
    const nextPan = computeCenteredPan(gx, gy, size);
    if (!nextPan) return;
    animateCameraTo(size, nextPan.x, nextPan.y, durationMs);
  };

  // Frame action points dynamically (zooming out smoothly only if needed) and smoothly return to prior zoom
  const focusActionAndReturn = (points: Array<{ x: number; y: number }>, holdMs = 950) => {
    if (points.length === 0 || activePointersRef.current.size > 0 || !measure()) return;

    const { w: vw, h: vh } = frame.current;
    const { tilePx: curSize, pan: curPan } = view.current;

    const minX = Math.min(...points.map((p) => p.x));
    const maxX = Math.max(...points.map((p) => p.x));
    const minY = Math.min(...points.map((p) => p.y));
    const maxY = Math.max(...points.map((p) => p.y));

    const pad = 54;
    const allVisibleNow = points.every((p) => {
      const { x: sx, y: sy } = toMapPlane(p.x + 0.5, p.y + 0.5);
      return sx >= pad && sx <= vw - pad && sy >= pad + 24 && sy <= vh - pad - FEED_INSET_PX;
    });
    if (allVisibleNow) return;

    if (!savedCameraRef.current) {
      savedCameraRef.current = { tilePx: curSize, pan: { ...curPan } };
    }
    const restoreSize = savedCameraRef.current.tilePx;

    const across = turnRef.current % 2 ? maxY - minY : maxX - minX, down = turnRef.current % 2 ? maxX - minX : maxY - minY;
    const spanTilesX = Math.max(4, across + 4);
    const spanTilesY = Math.max(4, down + 4);
    const fitSize = Math.min((vw - 64) / spanTilesX, (vh - 64 - FEED_INSET_PX) / spanTilesY);
    const targetSize = Math.max(MIN_TILE_PX, Math.min(curSize, fitSize));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const targetPan = computeCenteredPan(midX, midY, targetSize);
    if (!targetPan) return;

    animateCameraTo(targetSize, targetPan.x, targetPan.y, 400);

    if (cameraReturnTimerRef.current !== null) {
      window.clearTimeout(cameraReturnTimerRef.current);
    }
    cameraReturnTimerRef.current = window.setTimeout(() => {
      cameraReturnTimerRef.current = null;
      const saved = savedCameraRef.current;
      savedCameraRef.current = null;
      if (!saved) return;
      const finalFocus = points[points.length - 1];
      const returnPan = computeCenteredPan(finalFocus.x, finalFocus.y, restoreSize) ?? saved.pan;
      animateCameraTo(restoreSize, returnPan.x, returnPan.y, 520);
    }, Math.max(600, holdMs));
  };

  /** The camera at another zoom with the same map point under `focal`. */
  const zoomedAt = (size: number, focal: Point): CameraView => {
    const { tilePx: prev, pan } = view.current;
    return { tilePx: size, pan: clampPan(focal.x - ((focal.x - pan.x) / prev) * size, focal.y - ((focal.y - pan.y) / prev) * size, size) };
  };
  /** One zoom step around the middle of the map (the + and − buttons). */
  const zoomBy = (deltaPx: number) => {
    if (!measure()) return;
    cancelCameraAnimation(true);
    const next = zoomedAt(clampTile(view.current.tilePx + deltaPx), { x: frame.current.w / 2, y: frame.current.h / 2 });
    glideTo(next.tilePx, next.pan, 180);
  };

  const handleFitFullMat = () => {
    if (!measure()) return;
    cancelCameraAnimation(true);
    const { w, h } = frame.current;
    const fitSize = clampTile(Math.floor(Math.min((w - 16) / turnedW(), (h - 16) / turnedH())));
    glideTo(fitSize, { x: (w - turnedW() * fitSize) / 2, y: (h - turnedH() * fitSize) / 2 }, 260);
  };

  // Non-passive mouse-wheel / trackpad pinch zoom centered on cursor
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if(e.target instanceof Element&&e.target.closest('[data-map-control]'))return;
      e.preventDefault();
      const running = wheelTarget.current;
      if (!running) { cancelCameraAnimation(true); measure(); }
      // A trackpad pinch arrives as many small ctrl+wheel steps, a mouse notch as one of about 100.
      const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 100 : 1);
      const factor = Math.exp(-Math.max(-120, Math.min(120, px)) * (e.ctrlKey ? 0.008 : 0.00115));
      const target = { tilePx: clampTile((running?.tilePx ?? view.current.tilePx) * factor), focal: toPlane(e.clientX, e.clientY) };
      if (!running) runMotion((dt) => {
        const goal = wheelTarget.current;
        if (!goal) return false;
        const gap = goal.tilePx - view.current.tilePx, near = Math.abs(gap) < 0.05 || reducedMotion();
        const next = zoomedAt(near ? goal.tilePx : view.current.tilePx + gap * (1 - Math.exp(-dt / 45)), goal.focal);
        if (near) wheelTarget.current = null;
        setView(next.tilePx, next.pan);
        return !near;
      });
      wheelTarget.current = target;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encounter.id]);

  // Multi-touch pinch-to-zoom & single-pointer drag-to-pan handlers
  const pinchPoints = () => {
    const [a, b] = [...activePointersRef.current.values()];
    return { mid: toPlane((a.x + b.x) / 2, (a.y + b.y) / 2), dist: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)) };
  };
  const startDrag = (at: Point, moved: boolean) => {
    dragStateRef.current = { active: true, from: at, orig: view.current.pan, moved };
    trail.current = [];
  };
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    cancelCameraAnimation(true);
    // A new first finger means none are down: forget any whose lift never arrived.
    if (e.isPrimary) activePointersRef.current.clear();
    measure();
    const at = { x: e.clientX, y: e.clientY };
    activePointersRef.current.set(e.pointerId, at);
    if (activePointersRef.current.size === 2) {
      const { mid, dist } = pinchPoints(), { pan, tilePx: size } = view.current;
      pinchStateRef.current = { dist, tilePx: size, worldX: (mid.x - pan.x) / size, worldY: (mid.y - pan.y) / size };
      dragStateRef.current.active = false;
      dragStateRef.current.moved = true;
    } else if (activePointersRef.current.size === 1) {
      pinchStateRef.current = null;
      startDrag(at, false);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    const at = { x: e.clientX, y: e.clientY };
    activePointersRef.current.set(e.pointerId, at);

    const pinch = pinchStateRef.current;
    if (pinch && activePointersRef.current.size >= 2) {
      const { mid, dist } = pinchPoints();
      const size = clampTile(pinch.tilePx * (dist / pinch.dist));
      setView(size, clampPan(mid.x - pinch.worldX * size, mid.y - pinch.worldY * size, size));
      return;
    }

    const drag = dragStateRef.current;
    if (!drag.active) return;
    if (!drag.moved) {
      if (Math.hypot(at.x - drag.from.x, at.y - drag.from.y) <= (e.pointerType === 'mouse' ? TAP_SLOP_PX.mouse : TAP_SLOP_PX.touch)) return;
      // Pick the map up from here, so it does not jump by the distance that made this a drag.
      startDrag(at, true);
      // Touches already keep their target; a mouse would lose the map at its edge.
      if (e.pointerType === 'mouse') viewportRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    // Drag in plane space so the paper stays under the pointer when tilted.
    const from = toPlane(drag.from.x, drag.from.y), to = toPlane(at.x, at.y);
    const pan = clampPan(drag.orig.x + to.x - from.x, drag.orig.y + to.y - from.y, view.current.tilePx);
    setView(view.current.tilePx, pan);
    const now = performance.now();
    trail.current = [...trail.current.filter((p) => now - p.t < 90), { ...pan, t: now }];
  };

  /** Let a flicked map glide on and slow down. */
  const flick = () => {
    const now = performance.now(), points = trail.current.filter((p) => now - p.t < 90);
    trail.current = [];
    const first = points[0], last = points.at(-1);
    // A finger that rested before lifting meant to stop.
    if (!first || !last || now - last.t > 45 || last.t - first.t < 8 || reducedMotion()) return;
    let vx = (last.x - first.x) / (last.t - first.t), vy = (last.y - first.y) / (last.t - first.t);
    const speed = Math.hypot(vx, vy);
    if (speed < GLIDE.minSpeed) return;
    const limit = Math.min(1, GLIDE.maxSpeed / speed);
    vx *= limit; vy *= limit;
    runMotion((dt) => {
      const { pan, tilePx: size } = view.current, next = clampPan(pan.x + vx * dt, pan.y + vy * dt, size);
      const slow = Math.exp(-dt / GLIDE.slowMs);
      vx *= slow; vy *= slow;
      const stuck = dt > 0 && next.x === pan.x && next.y === pan.y;
      setView(size, next);
      return !stuck && Math.hypot(vx, vy) > GLIDE.stopSpeed;
    });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.delete(e.pointerId)) return;
    if (activePointersRef.current.size >= 2) return;
    pinchStateRef.current = null;
    if (activePointersRef.current.size === 1) {
      startDrag([...activePointersRef.current.values()][0], true);
      return;
    }
    const drag = dragStateRef.current;
    drag.active = false;
    if (!drag.moved) return;
    if (e.type === 'pointerup') flick();
    settleZoom();
    // The click that ends a drag must not pick a square. The next press starts afresh on its own.
    window.setTimeout(() => { if (dragStateRef.current === drag) drag.moved = false; }, 120);
  };

  useEffect(() => () => { cancelCameraAnimation(true); window.clearTimeout(settleTimer.current); }, []);
  return { mapTurn, turnMap, toMapPlane, viewportRef, tilePx, getCameraView, watchCamera, boardLayerRef, tableLayerRef, squareAt, tabletop, setTabletop, standing, setStanding, showThreat, setShowThreat, camera, dragStateRef, centerCameraOn, focusActionAndReturn, zoomBy, handleFitFullMat, onPointerDown, onPointerMove, onPointerUp };
}
