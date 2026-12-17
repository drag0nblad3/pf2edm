import React, { useMemo, useState } from 'react';
import crossPuzzlesRaw from '../../data/campaigns/the-world-beneath/cross-floor-puzzles.plan.json';
import topologyRaw from '../../data/campaigns/the-world-beneath/topology.plan.json';
import {
  createCrossFloorPuzzleState,
  evaluateCrossFloorPuzzle,
  getCrossFloorPuzzleSummary,
  setCrossFloorNodeState,
} from '../../data/campaigns/the-world-beneath/crossFloorPuzzles.mjs';
import {
  CISTERN_CAPACITY,
  CisternActionId,
  INITIAL_CISTERN_STATE,
  stepThreeCisterns,
} from './sideCampaignSystems';
import { WorldBeneathCrossPuzzlePlate } from './SideCampaignArtFrame';

type PuzzleTab = 'cross-floor' | 'three-cisterns' | 'counterweight' | 'eclipse-lenses';

interface CrossFloorNodeDef {
  nodeId: string;
  regionId: string;
  locationId: string;
  label: string;
  initialState: string;
  targetState: string;
  clue: string;
}

interface CrossFloorPuzzleDef {
  id: string;
  name: string;
  eventId: string;
  strata: string[];
  intendedLevel: number;
  rewardXp: number;
  unlocks: string[];
  summary: string;
  states: string[];
  nodes: CrossFloorNodeDef[];
}

export const WorldBeneathPuzzleSchematics: React.FC = () => {
  const crossPuzzles = crossPuzzlesRaw.puzzles as CrossFloorPuzzleDef[];
  const regionNameById = useMemo(
    () => new Map(topologyRaw.regions.map((r) => [r.id, r.name])),
    []
  );

  const [activePuzzle, setActivePuzzle] = useState<PuzzleTab>('cross-floor');
  const [selectedCrossId, setSelectedCrossId] = useState<string>(crossPuzzles[0].id);
  const [crossState, setCrossState] = useState(() => createCrossFloorPuzzleState(crossPuzzlesRaw));

  const [cistern, setCistern] = useState(INITIAL_CISTERN_STATE);
  const [plumbRings, setPlumbRings] = useState<boolean[]>([true, false, false]);
  const [eclipseAngles, setEclipseAngles] = useState<number[]>([0, 90, 180]);

  const plumbAnchored = plumbRings.every(Boolean);
  const eclipseAligned = eclipseAngles.every((deg) => deg % 360 === 180);

  const selectedCrossDef =
    crossPuzzles.find((p) => p.id === selectedCrossId) ?? crossPuzzles[0];
  const crossSummary = useMemo(
    () => getCrossFloorPuzzleSummary(crossState, crossPuzzlesRaw),
    [crossState]
  );
  const crossDiag = useMemo(
    () => evaluateCrossFloorPuzzle(crossState, crossPuzzlesRaw, selectedCrossDef.id),
    [crossState, selectedCrossDef.id]
  );

  const handleSetNode = (nodeId: string, nextVal: string) => {
    setCrossState((prev) => setCrossFloorNodeState(prev, crossPuzzlesRaw, selectedCrossDef.id, nodeId, nextVal).state);
  };

  return (
    <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
        <div>
          <p className="text-xs font-medium text-[#D4A24C]">Layer 5 · Darklands Engineering &amp; Cross-Floor Mechanisms</p>
          <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
            Interactive Cross-Floor &amp; Chamber Puzzle Schematics
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Coordinate 6 multi-floor engineering chains spanning 3–5 strata alongside individual chamber mechanisms.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['cross-floor', `Cross-Floor Chains (${crossSummary.solvedCount}/6)`],
              ['three-cisterns', 'Three Cisterns'],
              ['counterweight', 'Plumb-Rings'],
              ['eclipse-lenses', 'Eclipse Prisms'],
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

      {activePuzzle === 'cross-floor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* 6 Cross-Floor Puzzle Selector */}
          <div className="lg:col-span-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#CBD5E1] tabular-nums px-1">
              <span>6 Multi-Floor Networks</span>
              <span className="text-[#52C28E]">+{crossSummary.totalXpAwarded} XP earned</span>
            </div>
            {crossPuzzles.map((pz) => {
              const diag = evaluateCrossFloorPuzzle(crossState, crossPuzzlesRaw, pz.id);
              const selected = pz.id === selectedCrossDef.id;
              return (
                <button
                  key={pz.id}
                  type="button"
                  onClick={() => setSelectedCrossId(pz.id)}
                  className={`w-full text-left rounded-lg border p-3 transition-colors space-y-1 ${
                    selected
                      ? 'bg-[#232B3D] border-[#E5B85C] text-[#F3F4F6]'
                      : 'bg-[#0F131B] border-white/10 text-[#CBD5E1] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F3F4F6]">{pz.name}</span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        diag.solved ? 'text-[#52C28E] font-semibold' : 'text-[#D4A24C]'
                      }`}
                    >
                      {diag.solved ? 'Solved' : `${diag.alignedCount}/${diag.totalNodes}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9CA3AF]">
                    {pz.strata.join(' → ')} · {pz.nodes.length} floors · Lv {pz.intendedLevel} · +{pz.rewardXp} XP
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Multi-Floor Node Control Matrix */}
          <div className="lg:col-span-8 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-4">
            <div className="flex flex-col sm:flex-row items-start justify-between gap-4 border-b border-white/10 pb-3">
              <WorldBeneathCrossPuzzlePlate
                puzzleId={selectedCrossDef.id}
                title={selectedCrossDef.name}
                solved={crossDiag.solved}
              />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#F3F4F6]">{selectedCrossDef.name}</p>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">{selectedCrossDef.summary}</p>
                </div>
                <div className="text-xs tabular-nums">
                  <p className={crossDiag.solved ? 'text-[#52C28E] font-semibold' : 'text-[#E5B85C] font-semibold'}>
                    {crossDiag.solved
                      ? `Circuit Harmonized (+${selectedCrossDef.rewardXp} XP)`
                      : `${crossDiag.alignedCount}/${crossDiag.totalNodes} Nodes Aligned`}
                  </p>
                  <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                    Unlocks: {selectedCrossDef.unlocks.join(', ')}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {selectedCrossDef.nodes.map((node) => {
                const currentVal = ((crossState.puzzles as Record<string, { nodeStates: Record<string, string | undefined> }>)[selectedCrossDef.id]?.nodeStates ?? {})[node.nodeId];
                const aligned = currentVal === node.targetState;
                return (
                  <div
                    key={node.nodeId}
                    className={`rounded-lg border p-3 space-y-2 ${
                      aligned ? 'bg-[#52C28E]/10 border-[#52C28E]/50' : 'bg-[#151A24] border-white/10'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#F3F4F6]">
                          {regionNameById.get(node.regionId) ?? node.regionId} — {node.label}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF] mt-0.5">{node.clue}</p>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {selectedCrossDef.states.map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleSetNode(node.nodeId, st)}
                            className={`px-2.5 py-1 rounded border text-[11px] capitalize transition-colors ${
                              currentVal === st
                                ? aligned
                                  ? 'bg-[#52C28E]/25 border-[#52C28E] text-[#F3F4F6] font-semibold'
                                  : 'bg-[#E5B85C]/20 border-[#E5B85C] text-[#F3F4F6] font-semibold'
                                : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <p className="text-[#9CA3AF]">
                {crossDiag.solved
                  ? 'All strata nodes locked in harmony — shortcut & cross-layer supply relief active.'
                  : `${crossDiag.mismatches?.length ?? 0} floor node(s) still misaligned across the strata.`}
              </p>
              <button
                type="button"
                onClick={() => setCrossState(createCrossFloorPuzzleState(crossPuzzlesRaw))}
                className="px-2.5 py-1 rounded border border-white/15 bg-[#151A24] text-[#CBD5E1] hover:border-white/30"
              >
                Reset All 6 Chains
              </button>
            </div>
          </div>
        </div>
      )}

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
