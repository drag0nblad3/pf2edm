import React, { useEffect, useMemo, useRef } from 'react';
import {
  buildCurvedTravelPath,
  inferExplorationAtmosphere,
} from '../lib/vfx/explorationAtmosphere';

interface ExplorationAtmosphereLayerProps {
  sceneTitle: string;
  location: string;
  partyPos: { x: number; y: number };
  prevPos: { x: number; y: number } | null;
  discoveredPos?: { x: number; y: number } | null;
  enabled: boolean;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  secondary: boolean;
}

export const ExplorationAtmosphereLayer: React.FC<ExplorationAtmosphereLayerProps> = ({
  sceneTitle,
  location,
  partyPos,
  prevPos,
  discoveredPos,
  enabled,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const preset = useMemo(
    () => inferExplorationAtmosphere(sceneTitle, location),
    [sceneTitle, location],
  );

  const travelPath = useMemo(
    () => (prevPos ? buildCurvedTravelPath(prevPos, partyPos) : null),
    [prevPos, partyPos],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      !enabled ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    if (reducedMotion) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();

    const motes: AmbientMote[] = Array.from({ length: preset.particleCount }, (_, i) => {
      const seed = (i + 1) * 9301;
      const r1 = ((seed * 49297 + 233280) % 233280) / 233280;
      const r2 = ((seed * 16807 + 7919) % 233280) / 233280;
      const r3 = ((seed * 48271 + 104729) % 233280) / 233280;
      const isRain = preset.particleKind === 'rain';
      const isRising = preset.particleKind === 'ember' || preset.particleKind === 'starlight';
      return {
        x: r1,
        y: r2,
        vx: isRain ? -0.055 : (r3 - 0.5) * 0.018,
        vy: isRain ? 0.34 + r3 * 0.16 : isRising ? -(0.015 + r3 * 0.022) : (r3 - 0.5) * 0.012,
        size: isRain ? 9 + r3 * 7 : 1.4 + r3 * 2.4,
        alpha: 0.22 + r3 * 0.34,
        phase: r2 * Math.PI * 2,
        secondary: i % 3 === 0,
      };
    });

    let rafId = 0;
    let lastTs = performance.now();

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) {
        lastTs = now;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      resize();
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (const m of motes) {
        m.phase += dt * 1.4;
        m.x += (m.vx + (preset.particleKind === 'rain' ? 0 : Math.sin(m.phase) * 0.004)) * dt;
        m.y += m.vy * dt;

        if (m.x < -0.04) m.x = 1.04;
        if (m.x > 1.04) m.x = -0.04;
        if (m.y < -0.04) m.y = 1.04;
        if (m.y > 1.04) m.y = -0.04;

        const px = m.x * w;
        const py = m.y * h;
        const pulse = 0.65 + 0.35 * Math.sin(m.phase * 1.6);
        const col = m.secondary ? preset.secondaryColor : preset.primaryColor;

        ctx.save();
        ctx.globalAlpha = m.alpha * pulse;
        if (preset.particleKind === 'rain') {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - m.size * 0.28, py + m.size);
          ctx.stroke();
        } else {
          ctx.globalCompositeOperation = 'lighter';
          const grad = ctx.createRadialGradient(px, py, 0, px, py, m.size * 2.1);
          grad.addColorStop(0, col);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, m.size * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [preset, enabled]);

  return (
    <>
      {/* Subtle Biome Tint & Editorial Edge Vignette */}
      {enabled && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-[4]"
          style={{
            background: `radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 48%, rgba(8,10,16,${preset.vignetteOpacity}) 100%), ${preset.ambientTint}`,
          }}
        />
      )}

      {/* Dynamic Warm Party Torchlight Pool */}
      {enabled && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-[5] vfx-torch-flicker transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle at ${partyPos.x}% ${partyPos.y}%, rgba(245, 197, 99, ${preset.torchIntensity}) 0%, rgba(251, 146, 60, ${(preset.torchIntensity * 0.42).toFixed(3)}) ${Math.round(preset.torchRadiusPct * 0.55)}%, rgba(0,0,0,0) ${preset.torchRadiusPct}%)`,
          }}
        />
      )}

      {/* Biome Weather & Ambient Mote Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none z-[6]"
      />

      {/* Animated Curved Ink-and-Gold Parchment Travel Trail + Discovery Flare */}
      {(travelPath || discoveredPos) && (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none z-[7]"
        >
          {travelPath && prevPos && (
            <g>
              <path
                d={travelPath}
                fill="none"
                stroke="rgba(17,20,27,0.68)"
                strokeWidth="0.95"
                strokeLinecap="round"
              />
              <path
                d={travelPath}
                fill="none"
                stroke="#E5B85C"
                strokeWidth="0.48"
                strokeDasharray="1.4 1.3"
                strokeLinecap="round"
                strokeOpacity="0.88"
                className={enabled ? 'vfx-travel-march' : undefined}
              />
              <circle
                cx={prevPos.x}
                cy={prevPos.y}
                r="0.7"
                fill="#11141B"
                stroke="#E5B85C"
                strokeWidth="0.28"
                opacity="0.85"
              />
            </g>
          )}
          {discoveredPos && (
            <g>
              <circle
                cx={discoveredPos.x}
                cy={discoveredPos.y}
                r="3.2"
                fill="none"
                stroke="#67D5E8"
                strokeWidth="0.45"
                opacity="0.85"
                className={enabled ? 'vfx-discovery-ping' : undefined}
              />
              <circle
                cx={discoveredPos.x}
                cy={discoveredPos.y}
                r="1.9"
                fill="none"
                stroke="#E5B85C"
                strokeWidth="0.35"
                strokeDasharray="0.9 0.7"
                opacity="0.9"
              />
            </g>
          )}
        </svg>
      )}
    </>
  );
};
