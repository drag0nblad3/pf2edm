import React, { useState } from 'react';
import {
  CISTERN_CAPACITY,
  CisternActionId,
  INITIAL_CISTERN_STATE,
  stepThreeCisterns,
} from './sideCampaignSystems';

type PuzzleTab = 'three-cisterns' | 'counterweight' | 'eclipse-lenses';

export const WorldBeneathPuzzleSchematics: React.FC = () => {
  const [activePuzzle, setActivePuzzle] = useState<PuzzleTab>('three-cisterns');
  const [cistern, setCistern] = useState(INITIAL_CISTERN_STATE);
  const [plumbRings, setPlumbRings] = useState<boolean[]>([true, false, false]);
  const [eclipseAngles, setEclipseAngles] = useState<number[]>([0, 90, 180]);

  const plumbAnchored = plumbRings.every(Boolean);
  const eclipseAligned = eclipseAngles.every((deg) => deg % 360 === 180);

  return (
    <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
        <div>
          <p className="text-xs font-medium text-[#D4A24C]">Layer 5 · Darklands Engineering Mechanisms</p>
          <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
            Interactive Puzzle Mini-Schematics
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Operate live valve gates, gravity plumb-rings, and eclipse prisms that trigger cross-layer world ripples.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['three-cisterns', 'Three Cisterns (Waterways)'],
              ['counterweight', 'Plumb-Rings (Inverted Keep)'],
              ['eclipse-lenses', 'Eclipse Prisms (Hollow Sun)'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActivePuzzle(id)}
              className={`px-3 py-1.5 rounded border text-xs transition-colors ${
                activePuzzle === id
                  ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                  : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {activePuzzle === 'three-cisterns' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 rounded-lg border border-white/10 bg-[#0F131B] p-4">
            <svg viewBox="0 0 560 210" className="w-full h-auto block" role="img" aria-label="Three Cisterns interactive water schematic">
              {(
                [
                  { key: 'upper', label: 'Upper Basin', x: 32, target: '>= 3' },
                  { key: 'middle', label: 'Middle Lock', x: 164, target: '= 3' },
                  { key: 'lower', label: 'Lower Vault', x: 296, target: '<= 1' },
                  { key: 'sump', label: 'Dry Sump', x: 428, target: '<= 2' },
                ] as const
              ).map((tank) => {
                const val = cistern[tank.key];
                const cap = CISTERN_CAPACITY[tank.key];
                const fillH = Math.round((val / cap) * 110);
                const flooded = tank.key === 'sump' && val >= 3;
                return (
                  <g key={tank.key}>
                    <rect x={tank.x} y="34" width="96" height="114" rx="6" fill="#151A24" stroke="rgba(255,255,255,0.22)" />
                    <rect
                      x={tank.x + 2}
                      y={146 - fillH}
                      width="92"
                      height={fillH}
                      rx="4"
                      fill={flooded ? 'rgba(239,68,68,0.45)' : 'rgba(56,189,248,0.38)'}
                    />
                    <text x={tank.x + 48} y="22" textAnchor="middle" fill="#CBD5E1" fontSize="10.5" fontWeight="600">
                      {tank.label}
                    </text>
                    <text x={tank.x + 48} y="96" textAnchor="middle" fill="#F3F4F6" fontSize="14" fontWeight="700">
                      {val}/{cap}
                    </text>
                    <text x={tank.x + 48} y="168" textAnchor="middle" fill="#9CA3AF" fontSize="9.5">
                      Target {tank.target}
                    </text>
                  </g>
                );
              })}
              <text x="280" y="198" textAnchor="middle" fill={cistern.latched ? '#52C28E' : '#D4A24C'} fontSize="11" fontWeight="600">
                {cistern.latched
                  ? cistern.sump <= 2
                    ? 'LOWER DOOR LATCHED OPEN · DRY MAINTENANCE PRESERVED'
                    : 'LOWER DOOR LATCHED OPEN · MAINTENANCE SUMP FLOODED'
                  : `ALIGN UPPER >=3, MIDDLE =3, LOWER <=1 (${cistern.steps} valve actions)`}
              </text>
            </svg>
          </div>
          <div className="lg:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3 text-xs">
            <p className="font-semibold text-[#F3F4F6]">Marked Gate &amp; Manual Pump Controls</p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['transfer', 'Transfer (Upper → Mid)'],
                  ['spill', 'Spill (Mid → Lower)'],
                  ['return', 'Pump Return (Lower → Up)'],
                  ['drain', 'Drain (Lower → Sump)'],
                  ['recover', 'Recover (Sump → Up)'],
                ] as Array<[CisternActionId, string]>
              ).map(([action, label]) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => setCistern((s) => stepThreeCisterns(s, action))}
                  className="px-2.5 py-2 rounded border border-white/15 bg-[#151A24] hover:border-[#D4A24C] text-left text-[#F3F4F6]"
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCistern(INITIAL_CISTERN_STATE)}
                className="px-2.5 py-2 rounded border border-white/10 bg-[#0F131B] hover:border-white/30 text-left text-[#9CA3AF]"
              >
                Reset Basins
              </button>
            </div>
            <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
              Ripple Effect: Latching the cisterns drops stagnant flood levels in Waterways and Drowned Halls (-1 Light burn).
            </p>
          </div>
        </div>
      )}

      {activePuzzle === 'counterweight' && (
        <div className="rounded-lg border border-white/10 bg-[#0F131B] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <p className="font-semibold text-[#F3F4F6]">Inverted Keep — Three Gravity Plumb-Rings</p>
            <p className="text-[#9CA3AF]">
              Lock all three counterweight rings to anchor vertigo tremors between Inverted Keep and Engineworks (-1 Light, -1 Ration).
            </p>
          </div>
          <div className="flex items-center gap-2">
            {plumbRings.map((locked, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPlumbRings((prev) => prev.map((v, i) => (i === idx ? !v : v)))}
                className={`px-3 py-2 rounded border ${
                  locked
                    ? 'bg-[#52C28E]/18 border-[#52C28E] text-[#F3F4F6]'
                    : 'bg-[#151A24] border-white/15 text-[#9CA3AF]'
                }`}
              >
                Ring {idx + 1}: {locked ? 'Anchored' : 'Drifting'}
              </button>
            ))}
            <span className={plumbAnchored ? 'text-[#52C28E] font-semibold' : 'text-[#D4A24C]'}>
              {plumbAnchored ? 'Gravity Stabilized' : 'Unanchored'}
            </span>
          </div>
        </div>
      )}

      {activePuzzle === 'eclipse-lenses' && (
        <div className="rounded-lg border border-white/10 bg-[#0F131B] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <p className="font-semibold text-[#F3F4F6]">Hollow Sun — Calibration Prism Alignment</p>
            <p className="text-[#9CA3AF]">
              Rotate all three Orvian lenses to 180° to spill regulated daylight toward Roots of Night &amp; Heart (-2 Light, -1 Ration).
            </p>
          </div>
          <div className="flex items-center gap-2">
            {eclipseAngles.map((deg, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  setEclipseAngles((prev) => prev.map((v, i) => (i === idx ? (v + 90) % 360 : v)))
                }
                className={`px-3 py-2 rounded border tabular-nums ${
                  deg === 180
                    ? 'bg-[#E5B85C]/20 border-[#E5B85C] text-[#F3F4F6]'
                    : 'bg-[#151A24] border-white/15 text-[#9CA3AF]'
                }`}
              >
                Lens {idx + 1}: {deg}°
              </button>
            ))}
            <span className={eclipseAligned ? 'text-[#52C28E] font-semibold' : 'text-[#D4A24C]'}>
              {eclipseAligned ? 'Daylight Regulated' : 'Misaligned'}
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
