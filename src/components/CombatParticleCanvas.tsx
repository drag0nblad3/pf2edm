import React, { useEffect, useRef } from 'react';
import { CombatParticleSimulation } from '../lib/vfx/combatParticleEngine';
import type { CombatVfxEvent } from './CombatVfxLayer';

interface CombatParticleCanvasProps {
  effects: readonly CombatVfxEvent[];
  tilePx: number;
  gridWidth: number;
  gridHeight: number;
  richVfx?: boolean;
}

/**
 * High-FPS painterly fantasy particle, arcane rune, lightning, and martial smear
 * overlay. Runs its rAF loop strictly while active particles exist (0% idle CPU).
 */
export const CombatParticleCanvas: React.FC<CombatParticleCanvasProps> = React.memo(({
  effects,
  tilePx,
  gridWidth,
  gridHeight,
  richVfx = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const simRef = useRef<CombatParticleSimulation>(new CombatParticleSimulation());
  const seenIdsRef = useRef<Set<string>>(new Set());
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  // Particles keep the square size they were born with; drawing scales them to the
  // current zoom, so they stay on their squares while the camera moves.
  const bornTilePxRef = useRef(tilePx);
  const tilePxRef = useRef(tilePx);
  tilePxRef.current = tilePx;

  const widthPx = Math.max(1, Math.round(gridWidth * tilePx));
  const heightPx = Math.max(1, Math.round(gridHeight * tilePx));
  const dprRef = useRef<number>(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    dprRef.current = dpr;
    canvas.width = Math.round(widthPx * dpr);
    canvas.height = Math.round(heightPx * dpr);
    const ctx = canvas.getContext('2d');
    ctxRef.current = ctx;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }, [widthPx, heightPx]);

  useEffect(() => {
    const sim = simRef.current;
    const reducedMotion =
      !richVfx ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const activeIds = new Set(effects.map((e) => e.id));
    for (const id of Array.from(seenIdsRef.current)) {
      if (!activeIds.has(id)) seenIdsRef.current.delete(id);
    }

    if (!sim.isActive) bornTilePxRef.current = tilePx;
    let ingested = false;
    for (const fx of effects) {
      if (seenIdsRef.current.has(fx.id)) continue;
      seenIdsRef.current.add(fx.id);
      sim.ingestEvent(fx, bornTilePxRef.current, { reducedMotion });
      ingested = true;
    }

    if (!ingested || !sim.isActive) return;

    const ensureLoop = () => {
      if (rafRef.current !== null) return;
      lastTimeRef.current = performance.now();
      const tick = (now: number) => {
        const dt = (now - lastTimeRef.current) / 1000;
        lastTimeRef.current = now;
        const ctx = ctxRef.current ?? canvasRef.current?.getContext('2d') ?? null;
        sim.step(dt);
        if (ctx) {
          const born = bornTilePxRef.current;
          const scale = (dprRef.current * tilePxRef.current) / born;
          ctx.setTransform(scale, 0, 0, scale, 0, 0);
          sim.render(ctx, gridWidth * born, gridHeight * born);
        }
        if (sim.isActive) {
          rafRef.current = window.requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
          if (ctx) ctx.clearRect(0, 0, gridWidth * bornTilePxRef.current, gridHeight * bornTilePxRef.current);
        }
      };
      rafRef.current = window.requestAnimationFrame(tick);
    };

    ensureLoop();
  }, [effects, tilePx, gridWidth, gridHeight, richVfx]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      simRef.current.clear();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      width={widthPx}
      height={heightPx}
      className="absolute inset-0 z-39 pointer-events-none"
      style={{ width: widthPx, height: heightPx }}
    />
  );
});
