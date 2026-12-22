import {readMapPreference,writeMapPreference,isZoomPreference} from '../lib/battleMapPreferences';
import React, { useEffect, useRef, useState } from 'react';
import type { CombatEncounterData } from '../types/pf2e';
import { FLAT_CAMERA, TABLETOP_CAMERA, screenToPlane } from '../lib/tabletopView';

const MIN_TILE_PX = 12;
const MAX_TILE_PX = 64;

/** Room kept under the map for the combat feed, so the bottom row is never hidden by it. */
const FEED_INSET_PX = 68;

type Point = { x: number; y: number };

/** Keep a large map inside the viewport, or center a map smaller than it. */
export function clampTacticalPan(rawX: number, rawY: number, size: number, gridWidth: number, gridHeight: number, vw: number, vh: number, bottomInset = 0): Point {
  const mapW = gridWidth * size;
  const mapH = gridHeight * size;
  return {
    x: mapW <= vw ? Math.round((vw - mapW) / 2) : Math.max(Math.round(vw - mapW), Math.min(0, Math.round(rawX))),
    y: mapH <= vh - bottomInset ? Math.round((vh - bottomInset - mapH) / 2) : Math.max(Math.round(vh - bottomInset - mapH), Math.min(0, Math.round(rawY))),
  };
}

/** Board camera and gesture state; does not read or mutate combatants. */
export function useTacticalCamera(encounter: Pick<CombatEncounterData, 'id' | 'gridWidth' | 'gridHeight'>) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [tilePx, setTilePx] = useState<number>(()=>readMapPreference('zoom',36,isZoomPreference));
  useEffect(()=>{const timer=setTimeout(()=>writeMapPreference('zoom',tilePx),450);return ()=>clearTimeout(timer);},[tilePx]);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  // Tabletop view: the map is a tilted sheet of paper. Camera math stays in
  // flat plane coordinates; screen input is converted with screenToPlane.
  const [tabletop, setTabletop] = useState<boolean>(()=>readMapPreference('tabletop',true,(v):v is boolean=>typeof v==='boolean'));
  useEffect(()=>writeMapPreference('tabletop',tabletop),[tabletop]);
  const camera = tabletop ? TABLETOP_CAMERA : FLAT_CAMERA;
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  /** Client point to flat plane point relative to the viewport's padding box. */
  const toPlane = (clientX: number, clientY: number): Point => {
    const vp = viewportRef.current;
    if (!vp) return { x: clientX, y: clientY };
    const rect = vp.getBoundingClientRect();
    return screenToPlane(clientX - rect.left - vp.clientLeft, clientY - rect.top - vp.clientTop, vp.clientWidth, vp.clientHeight, cameraRef.current);
  };
  const tilePxRef = useRef<number>(tilePx);
  const panRef = useRef<{ x: number; y: number }>(pan);
  tilePxRef.current = tilePx;
  panRef.current = pan;

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    initialDist: number;
    initialTilePx: number;
    mapWorldX: number;
    mapWorldY: number;
  } | null>(null);
  const dragStateRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });
  const cameraAnimRafRef = useRef<number | null>(null);
  const cameraReturnTimerRef = useRef<number | null>(null);
  const savedCameraRef = useRef<{ tilePx: number; pan: { x: number; y: number } } | null>(null);

  const clampPan = (rawX: number, rawY: number, size: number): Point => {
    const vp = viewportRef.current;
    if (!vp) return { x: Math.round(rawX), y: Math.round(rawY) };
    return clampTacticalPan(rawX, rawY, size, encounter.gridWidth, encounter.gridHeight, vp.clientWidth, vp.clientHeight, FEED_INSET_PX);
  };

  // Re-clamp map cleanly whenever the viewport resizes (e.g. rotating phone portrait <-> landscape)
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      setPan((prev) => clampPan(prev.x, prev.y, tilePxRef.current));
    });
    ro.observe(vp);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encounter.gridWidth, encounter.gridHeight]);

  // Smooth Camera Animation Engine (always yields immediately to user drag/wheel/pinch!)
  const cancelCameraAnimation = (clearSavedReturn = false) => {
    if (cameraAnimRafRef.current !== null) {
      cancelAnimationFrame(cameraAnimRafRef.current);
      cameraAnimRafRef.current = null;
    }
    if (clearSavedReturn) {
      if (cameraReturnTimerRef.current !== null) {
        window.clearTimeout(cameraReturnTimerRef.current);
        cameraReturnTimerRef.current = null;
      }
      savedCameraRef.current = null;
    }
  };

  const animateCameraTo = (targetTilePx: number, targetPanX: number, targetPanY: number, durationMs = 420) => {
    cancelCameraAnimation(false);
    const startTilePx = tilePxRef.current;
    const startPanX = panRef.current.x;
    const startPanY = panRef.current.y;
    const clampedTargetSize = Math.max(MIN_TILE_PX, Math.min(MAX_TILE_PX, targetTilePx));
    const clampedTarget = clampPan(targetPanX, targetPanY, clampedTargetSize);

    if (
      durationMs <= 16 ||
      (Math.abs(startTilePx - clampedTargetSize) < 0.25 &&
        Math.abs(startPanX - clampedTarget.x) < 2 &&
        Math.abs(startPanY - clampedTarget.y) < 2)
    ) {
      setTilePx(Math.round(clampedTargetSize * 10) / 10);
      setPan(clampedTarget);
      return;
    }

    const startTime = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3); // cubic ease-out
      const curSize = startTilePx + (clampedTargetSize - startTilePx) * eased;
      const curX = startPanX + (clampedTarget.x - startPanX) * eased;
      const curY = startPanY + (clampedTarget.y - startPanY) * eased;
      setTilePx(Math.round(curSize * 10) / 10);
      setPan(clampPan(curX, curY, curSize));
      if (t < 1) {
        cameraAnimRafRef.current = requestAnimationFrame(step);
      } else {
        cameraAnimRafRef.current = null;
      }
    };
    cameraAnimRafRef.current = requestAnimationFrame(step);
  };

  const computeCenteredPan = (gx: number, gy: number, size: number): { x: number; y: number } | null => {
    const vp = viewportRef.current;
    if (!vp) return null;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const desiredX = vw / 2 - (gx + 0.5) * size;
    const desiredY = (vh - FEED_INSET_PX) / 2 + 12 - (gy + 0.5) * size;
    return clampPan(desiredX, desiredY, size);
  };

  // Auto-center camera smoothly on a grid coordinate
  const centerCameraOn = (gx: number, gy: number, customTilePx?: number, durationMs = 340) => {
    const size = customTilePx ?? tilePxRef.current;
    const nextPan = computeCenteredPan(gx, gy, size);
    if (!nextPan) return;
    animateCameraTo(size, nextPan.x, nextPan.y, durationMs);
  };

  // Frame action points dynamically (zooming out smoothly only if needed) and smoothly return to prior zoom
  const focusActionAndReturn = (points: Array<{ x: number; y: number }>, holdMs = 950) => {
    const vp = viewportRef.current;
    if (!vp || points.length === 0) return;

    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const curSize = tilePxRef.current;
    const curPan = panRef.current;

    const minX = Math.min(...points.map((p) => p.x));
    const maxX = Math.max(...points.map((p) => p.x));
    const minY = Math.min(...points.map((p) => p.y));
    const maxY = Math.max(...points.map((p) => p.y));

    const pad = 54;
    const allVisibleNow = points.every((p) => {
      const sx = curPan.x + (p.x + 0.5) * curSize;
      const sy = curPan.y + (p.y + 0.5) * curSize;
      return sx >= pad && sx <= vw - pad && sy >= pad + 24 && sy <= vh - pad - FEED_INSET_PX;
    });
    if (allVisibleNow) return;

    if (!savedCameraRef.current) {
      savedCameraRef.current = { tilePx: curSize, pan: { ...curPan } };
    }
    const restoreSize = savedCameraRef.current.tilePx;

    const spanTilesX = Math.max(4, maxX - minX + 4);
    const spanTilesY = Math.max(4, maxY - minY + 4);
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

  // Smooth zoom around a viewport point (used by wheel zoom, +/- buttons, and pinch-to-zoom)
  const applyZoomAtPoint = (nextSizeRaw: number, focalVpX?: number, focalVpY?: number) => {
    cancelCameraAnimation(true);
    const vp = viewportRef.current;
    const clamped = Math.max(MIN_TILE_PX, Math.min(MAX_TILE_PX, Math.round(nextSizeRaw * 10) / 10));
    const prevSize = tilePxRef.current;
    if (!vp) {
      setTilePx(clamped);
      return;
    }
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const fx = focalVpX ?? vw / 2;
    const fy = focalVpY ?? vh / 2;
    const worldX = (fx - panRef.current.x) / prevSize;
    const worldY = (fy - panRef.current.y) / prevSize;
    const nextPanX = fx - worldX * clamped;
    const nextPanY = fy - worldY * clamped;
    setTilePx(clamped);
    setPan(clampPan(nextPanX, nextPanY, clamped));
  };

  const handleFitFullMat = () => {
    cancelCameraAnimation(true);
    const vp = viewportRef.current;
    if (!vp) {
      setTilePx(16);
      return;
    }
    const fitW = (vp.clientWidth - 16) / encounter.gridWidth;
    const fitH = (vp.clientHeight - 16) / encounter.gridHeight;
    const fitSize = Math.max(MIN_TILE_PX, Math.min(MAX_TILE_PX, Math.floor(Math.min(fitW, fitH))));
    setTilePx(fitSize);
    const mapW = encounter.gridWidth * fitSize;
    const mapH = encounter.gridHeight * fitSize;
    setPan({
      x: Math.round((vp.clientWidth - mapW) / 2),
      y: Math.round((vp.clientHeight - mapH) / 2),
    });
  };

  // Non-passive mouse-wheel / trackpad pinch zoom centered on cursor
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if(e.target instanceof Element&&e.target.closest('[data-map-control]'))return;
      e.preventDefault();
      cancelCameraAnimation(true);
      const focal = toPlane(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      applyZoomAtPoint(tilePxRef.current * factor, focal.x, focal.y);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encounter.id]);

  // Multi-touch pinch-to-zoom & single-pointer drag-to-pan handlers
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    cancelCameraAnimation(true);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2 && viewportRef.current) {
      const pts = Array.from(activePointersRef.current.values()) as Array<{ x: number; y: number }>;
      const { x: midX, y: midY } = toPlane((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2);
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      pinchStateRef.current = {
        initialDist: dist,
        initialTilePx: tilePxRef.current,
        mapWorldX: (midX - panRef.current.x) / tilePxRef.current,
        mapWorldY: (midY - panRef.current.y) / tilePxRef.current,
      };
      dragStateRef.current.active = false;
      dragStateRef.current.moved = true;
      return;
    }

    if (activePointersRef.current.size === 1) {
      dragStateRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origX: panRef.current.x,
        origY: panRef.current.y,
        moved: false,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size >= 2 && pinchStateRef.current && viewportRef.current) {
      const pts = Array.from(activePointersRef.current.values()) as Array<{ x: number; y: number }>;
      const { x: midX, y: midY } = toPlane((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2);
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const nextTilePx = Math.max(
        MIN_TILE_PX,
        Math.min(MAX_TILE_PX, pinchStateRef.current.initialTilePx * (dist / pinchStateRef.current.initialDist))
      );
      const nextPanX = midX - pinchStateRef.current.mapWorldX * nextTilePx;
      const nextPanY = midY - pinchStateRef.current.mapWorldY * nextTilePx;
      const roundedSize = Math.round(nextTilePx * 10) / 10;
      setTilePx(roundedSize);
      setPan(clampPan(nextPanX, nextPanY, roundedSize));
      dragStateRef.current.moved = true;
      return;
    }

    if (!dragStateRef.current.active) return;
    if (Math.hypot(e.clientX - dragStateRef.current.startX, e.clientY - dragStateRef.current.startY) > 6) dragStateRef.current.moved = true;
    if (!dragStateRef.current.moved) return;
    // Drag in plane space so the paper stays under the pointer when tilted.
    const from = toPlane(dragStateRef.current.startX, dragStateRef.current.startY), to = toPlane(e.clientX, e.clientY);
    const dx = to.x - from.x, dy = to.y - from.y;
    setPan(clampPan(dragStateRef.current.origX + dx, dragStateRef.current.origY + dy, tilePxRef.current));
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);

    if (activePointersRef.current.size < 2) {
      pinchStateRef.current = null;
    }

    if (activePointersRef.current.size === 1) {
      const remaining = Array.from(activePointersRef.current.values())[0] as { x: number; y: number };
      dragStateRef.current = {
        active: true,
        startX: remaining.x,
        startY: remaining.y,
        origX: panRef.current.x,
        origY: panRef.current.y,
        moved: true,
      };
      return;
    }

    dragStateRef.current.active = false;
    setTimeout(() => {
      dragStateRef.current.moved = false;
    }, 45);
  };

  useEffect(() => () => cancelCameraAnimation(true), []);
  return { viewportRef, tilePx, pan, tabletop, setTabletop, camera, dragStateRef, centerCameraOn, focusActionAndReturn, applyZoomAtPoint, handleFitFullMat, onPointerDown, onPointerMove, onPointerUp };
}
