import React, { useState } from 'react';
import {
  FRONTIER_MYSTERIES,
  resolveFrontierMysteryAttempt,
  type FrontierMysteryId,
} from '../../lib/campaigns/frontierMysteries';
import type { FrontierCampaignState } from '../../lib/campaigns/frontierPlayableRuntime';
import { playSideCampaignSfx } from '../../lib/campaigns/sideCampaignSfx';
import { transferPressure } from '../../lib/optionalPuzzleMechanics';

interface FrontierMysteriesPanelProps {
  state: FrontierCampaignState;
  onUpdateState: (next: FrontierCampaignState, notice: string) => void;
}

export const FrontierMysteriesPanel: React.FC<FrontierMysteriesPanelProps> = ({
  state,
  onUpdateState,
}) => {
  const [selectedId, setSelectedId] = useState<FrontierMysteryId>('frontier-mystery-jistkan-cipher');
  const [cipherInput, setCipherInput] = useState('');
  const [sluiceValues, setSluiceValues] = useState<number[]>([5, 0, 1]);
  const [sluiceMoves, setSluiceMoves] = useState(0);
  const [selectedCoord, setSelectedCoord] = useState<{ x: number; y: number } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const solvedIds = state.solvedMysteryIds ?? [];
  const active = FRONTIER_MYSTERIES.find((m) => m.id === selectedId) ?? FRONTIER_MYSTERIES[0];
  const isSolved = solvedIds.includes(active.id);
  const failedCount = (state.failedMysteryAttempts ?? {})[active.id] ?? 0;

  const submitAttempt = () => {
    let result;
    if (active.mechanic.kind === 'cipher') {
      result = resolveFrontierMysteryAttempt(state, active.id, {
        kind: 'cipher',
        answer: cipherInput,
      });
    } else if (active.mechanic.kind === 'pressure') {
      result = resolveFrontierMysteryAttempt(state, active.id, {
        kind: 'pressure',
        values: sluiceValues,
        moves: sluiceMoves,
      });
    } else {
      if (!selectedCoord) {
        setFeedback('Select a 5×5 survey square before firing the astral triangulation ping.');
        return;
      }
      result = resolveFrontierMysteryAttempt(state, active.id, {
        kind: 'triangulation',
        x: selectedCoord.x,
        y: selectedCoord.y,
      });
    }
    playSideCampaignSfx(result.solved ? 'crowdSwell' : 'warhorn');
    setFeedback(result.message);
    onUpdateState(result.state, result.message);
  };

  return (
    <div className="rounded-lg border border-[#D4A24C]/35 bg-[#0F131B] p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <p className="font-semibold text-[#D4A24C]">
            Campaign-Long Frontier Mysteries &amp; Relays ({solvedIds.length}/{FRONTIER_MYSTERIES.length} Solved)
          </p>
          <p className="text-[11px] text-[#9CA3AF]">
            Cross-territory puzzles with real Threat Clock suppression, Fort combat buffs, and resource stakes.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FRONTIER_MYSTERIES.map((m, idx) => {
            const done = solvedIds.includes(m.id);
            const current = m.id === active.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedId(m.id);
                  setFeedback(null);
                }}
                className={`px-2.5 py-1 rounded border whitespace-nowrap shrink-0 transition-colors ${
                  current
                    ? 'border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-medium'
                    : done
                      ? 'border-[#52C28E]/50 bg-[#52C28E]/10 text-[#A7F3D0]'
                      : 'border-white/10 bg-[#151A24] text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {done ? 'Solved · ' : `Arc ${idx + 1} · `}
                {m.title.replace(/^The\s+/, '')}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-display font-semibold text-[#F3F4F6]">{active.title}</h3>
            <span className="text-[11px] text-[#D4A24C]">{active.arcStage}</span>
          </div>
          <p className="text-[#CBD5E1] leading-relaxed">{active.prompt}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div className="rounded border border-[#52C28E]/30 bg-[#52C28E]/5 p-2">
              <p className="font-semibold text-[#52C28E]">Payoff on Solve</p>
              <p className="text-[#CBD5E1] mt-0.5">{active.rewardSummary}</p>
            </div>
            <div className="rounded border border-[#F87171]/30 bg-[#F87171]/5 p-2">
              <p className="font-semibold text-[#FCA5A5]">Stake on Failure</p>
              <p className="text-[#CBD5E1] mt-0.5">{active.stakeSummary}</p>
            </div>
          </div>

          <div className="rounded border border-white/10 bg-[#151A24] p-2.5 space-y-1">
            <p className="text-[11px] font-semibold text-[#D4A24C]">Recovered Field Clues</p>
            {active.clueSites.map((clue) => (
              <p key={clue.siteId + clue.hint} className="text-[11px] text-[#9CA3AF]">
                • {clue.hint}
              </p>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-lg border border-white/10 bg-[#151A24] p-3 space-y-3">
          {isSolved ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#52C28E]">Mystery Resolved</p>
              <p className="text-[#CBD5E1] leading-relaxed">{active.solveNarration}</p>
            </div>
          ) : active.mechanic.kind === 'cipher' ? (
            <div className="space-y-2.5">
              <p className="font-semibold text-[#F3F4F6]">Intercepted Jistkan Shift Cipher</p>
              <p className="font-mono text-base tracking-widest text-[#D4A24C] bg-[#0F131B] rounded px-3 py-2 text-center border border-white/10">
                {active.mechanic.ciphertext}
              </p>
              <input
                type="text"
                value={cipherInput}
                onChange={(e) => setCipherInput(e.target.value)}
                placeholder="Enter decoded phrase..."
                aria-label="Decoded Frontier cipher phrase"
                className="w-full px-3 py-1.5 rounded border border-white/15 bg-[#0F131B] text-[#F3F4F6] font-mono uppercase"
              />
              <button
                type="button"
                onClick={submitAttempt}
                className="w-full py-1.5 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-semibold hover:bg-[#D4A24C]/35"
              >
                Transmit Decoded Signal
              </button>
            </div>
          ) : active.mechanic.kind === 'pressure' ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-[#F3F4F6]">Weir Lock Chambers (Target: 2 / 2 / 2)</p>
                <span className="text-[11px] text-[#D4A24C] tabular-nums">
                  Moves: {sluiceMoves}/{active.mechanic.maxMoves}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {active.mechanic.chambers.map((label, idx) => (
                  <div key={label} className="rounded border border-white/10 bg-[#0F131B] p-2">
                    <p className="text-[10px] text-[#9CA3AF] truncate">{label}</p>
                    <p className="text-lg font-bold text-[#F3F4F6] tabular-nums">{sluiceValues[idx]}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {(
                  [
                    [0, 1, 'North -> Crown'],
                    [0, 2, 'North -> South'],
                    [1, 0, 'Crown -> North'],
                    [1, 2, 'Crown -> South'],
                    [2, 0, 'South -> North'],
                    [2, 1, 'South -> Crown'],
                  ] as const
                ).map(([from, to, label]) => (
                  <button
                    key={label}
                    type="button"
                    disabled={sluiceValues[from] <= 0}
                    onClick={() => {
                      setSluiceValues((prev) => transferPressure(prev, from, to));
                      setSluiceMoves((m) => m + 1);
                    }}
                    className="px-2 py-1 rounded border border-white/15 bg-[#0F131B] text-[#CBD5E1] hover:border-[#D4A24C] disabled:opacity-40"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (active.mechanic.kind === 'pressure') {
                      setSluiceValues([...active.mechanic.initial]);
                      setSluiceMoves(0);
                    }
                  }}
                  className="px-3 py-1.5 rounded border border-white/15 bg-[#0F131B] text-[#9CA3AF] hover:text-white"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={submitAttempt}
                  className="flex-1 py-1.5 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-semibold hover:bg-[#D4A24C]/35"
                >
                  Lock Weir Gates
                </button>
              </div>
            </div>
          ) : active.mechanic.kind === 'triangulation' ? (
            <div className="space-y-2.5">
              <p className="font-semibold text-[#F3F4F6]">5×5 Astral Bearing Survey Grid</p>
              <div className="grid grid-cols-5 gap-1">
                {Array.from({ length: 25 }, (_, i) => {
                  const x = i % 5;
                  const y = Math.floor(i / 5);
                  const picked = selectedCoord?.x === x && selectedCoord?.y === y;
                  const isBeacon =
                    active.mechanic.kind === 'triangulation' &&
                    active.mechanic.bearings.some((b) => b.x === x && b.y === y);
                  return (
                    <button
                      key={`${x}-${y}`}
                      type="button"
                      onClick={() => setSelectedCoord({ x, y })}
                      className={`h-8 rounded border font-mono text-[11px] transition-colors ${
                        picked
                          ? 'border-[#D4A24C] bg-[#D4A24C]/30 text-white font-bold'
                          : isBeacon
                            ? 'border-[#38BDF8]/50 bg-[#38BDF8]/10 text-[#7DD3FC]'
                            : 'border-white/10 bg-[#0F131B] text-[#9CA3AF] hover:border-white/30'
                      }`}
                    >
                      {x},{y}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={submitAttempt}
                className="w-full py-1.5 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-semibold hover:bg-[#D4A24C]/35"
              >
                Fire Astral Triangulation ({selectedCoord ? `${selectedCoord.x}, ${selectedCoord.y}` : 'Pick Square'})
              </button>
            </div>
          ) : null}

          {failedCount > 0 && !isSolved && (
            <p className="text-[11px] text-[#FCA5A5] tabular-nums">
              Failed calibration attempts: {failedCount}
            </p>
          )}
          {feedback && (
            <p className="text-[11px] text-[#F5D38E] border-t border-white/10 pt-2">{feedback}</p>
          )}
        </div>
      </div>
    </div>
  );
};
