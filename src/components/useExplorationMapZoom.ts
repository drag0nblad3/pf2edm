import React, {useEffect,useRef,useState} from 'react';

const MIN_ZOOM = 1;
const MAX_ZOOM = 2.6;

/** Exploration-only viewport controls; no gameplay state or travel accounting. */
export function useExplorationMapZoom(){
  // Pinch-zoom & wheel-zoom state
  const [zoomScale, setZoomScale] = useState<number>(1);
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);
  const mapStageRef = useRef<HTMLDivElement | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    startDist: number;
    startScale: number;
    anchorXRatio: number;
    anchorYRatio: number;
  } | null>(null);

  const clampZoom = (val: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(val.toFixed(2))));

  const applyZoomAnchored = (nextScale: number, clientX?: number, clientY?: number) => {
    const clamped = clampZoom(nextScale);
    const wrap = scrollWrapRef.current;
    if (!wrap || clamped === zoomScale) {
      setZoomScale(clamped);
      return;
    }
    const rect = wrap.getBoundingClientRect();
    const focalX = clientX !== undefined ? clientX - rect.left : rect.width / 2;
    const focalY = clientY !== undefined ? clientY - rect.top : rect.height / 2;
    const ratioX = (wrap.scrollLeft + focalX) / Math.max(1, wrap.scrollWidth);
    const ratioY = (wrap.scrollTop + focalY) / Math.max(1, wrap.scrollHeight);

    setZoomScale(clamped);
    requestAnimationFrame(() => {
      if (!scrollWrapRef.current) return;
      scrollWrapRef.current.scrollLeft = Math.max(
        0,
        ratioX * scrollWrapRef.current.scrollWidth - focalX
      );
      scrollWrapRef.current.scrollTop = Math.max(
        0,
        ratioY * scrollWrapRef.current.scrollHeight - focalY
      );
    });
  };

  // Non-passive mouse-wheel / trackpad zoom
  useEffect(() => {
    const el = scrollWrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
        if (!e.ctrlKey && !e.metaKey && zoomScale <= 1 && e.deltaY > 0) return;
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const delta = e.deltaY > 0 ? -0.15 : 0.15;
          applyZoomAnchored(zoomScale + delta, e.clientX, e.clientY);
        }
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomScale]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 2 && scrollWrapRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const wrap = scrollWrapRef.current;
      const rect = wrap.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      pinchStateRef.current = {
        startDist: Math.max(10, dist),
        startScale: zoomScale,
        anchorXRatio: (wrap.scrollLeft + midX) / Math.max(1, wrap.scrollWidth),
        anchorYRatio: (wrap.scrollTop + midY) / Math.max(1, wrap.scrollHeight),
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 2 && pinchStateRef.current && scrollWrapRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextScale = clampZoom(
        pinchStateRef.current.startScale * (dist / pinchStateRef.current.startDist)
      );
      const wrap = scrollWrapRef.current;
      const rect = wrap.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      setZoomScale(nextScale);
      requestAnimationFrame(() => {
        if (!scrollWrapRef.current || !pinchStateRef.current) return;
        scrollWrapRef.current.scrollLeft = Math.max(
          0,
          pinchStateRef.current.anchorXRatio * scrollWrapRef.current.scrollWidth - midX
        );
        scrollWrapRef.current.scrollTop = Math.max(
          0,
          pinchStateRef.current.anchorYRatio * scrollWrapRef.current.scrollHeight - midY
        );
      });
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStateRef.current = null;
    }
  };

  return {zoomScale,setZoomScale,scrollWrapRef,mapStageRef,pinchStateRef,applyZoomAnchored,handlePointerDown,handlePointerMove,handlePointerUpOrCancel,MIN_ZOOM,MAX_ZOOM};
}
