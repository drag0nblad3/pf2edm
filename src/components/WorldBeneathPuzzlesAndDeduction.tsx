import React, { useMemo, useState } from 'react';
import cisternsSpec from '../data/campaigns/the-world-beneath/three-cisterns.plan.json';
import buriedPuzzlesSpec from '../data/campaigns/the-world-beneath/buried-kingdom-puzzles.plan.json';
import deepPuzzlesSpec from '../data/campaigns/the-world-beneath/deep-frontier-puzzles.plan.json';
import relicsData from '../data/campaigns/the-world-beneath/darklands-relics-and-chronicles.plan.json';
import topologySpec from '../data/campaigns/the-world-beneath/topology.plan.json';
import {
  createThreeCisternsState,
  applyThreeCisternsAction,
} from '../data/campaigns/the-world-beneath/delveSystems.mjs';
import {
  createPressureLockState,
  applyPressureLockAction,
  createPrismFoundryState,
  applyPrismFoundryAction,
} from '../data/campaigns/the-world-beneath/remainingPuzzles.mjs';
import { checkEchoRelicResonance } from '../data/campaigns/the-world-beneath/darklandsNavigator.mjs';

const PRESSURE_LOCK_SPEC = buriedPuzzlesSpec.puzzles.find(
  (p) => p.id === 'drowned-halls.puzzle.pressure-lock',
)!;
const PRISM_FOUNDRY_SPEC = deepPuzzlesSpec.puzzles.find(
  (p) => p.id === 'glass-wastes.puzzle.prism-foundry',
)!;

interface WorldBeneathPuzzlesAndDeductionProps {
  mode: 'puzzles' | 'deduction';
  currentRegionId: string;
  unlockedShortcuts: string[];
  collectedRelics: string[];
  onToggleRelic: (relicId: string) => void;
  onTriggerEventAndRipple: (eventId: string) => void;
  deduction: {
    synthesizedSecrets: Array<{ secretId: string; synthesis: string }>;
    endingReadiness: Array<{
      endingId: string;
      illuminated: boolean;
      fullyIlluminated: boolean;
      insight: string | null;
    }>;
  };
}

export const WorldBeneathPuzzlesAndDeduction: React.FC<WorldBeneathPuzzlesAndDeductionProps> = ({
  mode,
  currentRegionId,
  unlockedShortcuts,
  collectedRelics,
  onToggleRelic,
  onTriggerEventAndRipple,
  deduction,
}) => {
  const [cisternState, setCisternState] = useState(() => createThreeCisternsState(cisternsSpec));
  const [pressureState, setPressureState] = useState(() => createPressureLockState(PRESSURE_LOCK_SPEC));
  const [prismState, setPrismState] = useState(() => createPrismFoundryState(PRISM_FOUNDRY_SPEC));
  const [puzzleNotice, setPuzzleNotice] = useState<string | null>(null);

  const resonance = useMemo(
    () => checkEchoRelicResonance(collectedRelics, currentRegionId, relicsData, topologySpec, unlockedShortcuts),
    [collectedRelics, currentRegionId, unlockedShortcuts],
  );

  const handleCisternAction = (actionId: string) => {
    const res = applyThreeCisternsAction(cisternState, cisternsSpec, actionId);
    if (!res.ok) {
      setPuzzleNotice(res.reason || 'Blocked action.');
      return;
    }
    setCisternState(res.state);
    if (res.state.latched) {
      onTriggerEventAndRipple('three-cisterns');
      setPuzzleNotice('Three Cisterns latched! Waterways cross-layer ripple activated.');
    } else {
      setPuzzleNotice(null);
    }
  };

  const handlePressureAction = (actionId: string) => {
    const res = applyPressureLockAction(pressureState, PRESSURE_LOCK_SPEC, actionId);
    if (!res.ok) {
      setPuzzleNotice(res.reason || 'Blocked action.');
      return;
    }
    setPressureState(res.state);
    if (res.state.latched) {
      onTriggerEventAndRipple('drowned-halls.puzzle.pressure-lock');
      setPuzzleNotice('Pressure Lock crossed dry and latched! Drowned Halls ripple activated.');
    } else {
      setPuzzleNotice(null);
    }
  };

  const handlePrismAction = (actionId: string) => {
    const res = applyPrismFoundryAction(prismState, PRISM_FOUNDRY_SPEC, actionId);
    if (!res.ok) {
      setPuzzleNotice(res.reason || 'Blocked action.');
      return;
    }
    setPrismState(res.state);
    if (actionId === 'test') {
      if (res.solved) {
        onTriggerEventAndRipple('glass-wastes.puzzle.prism-foundry');
        onTriggerEventAndRipple('prism-latched');
        setPuzzleNotice('Prism Foundry solved and latched! Glass Wastes cooling ripple activated.');
      } else if (res.diagnostics?.overload) {
        setPuzzleNotice('Diagnostic warning: beam overload detected!');
      } else {
        setPuzzleNotice(
          `Test result: Red ${res.diagnostics?.redReceiver ? 'aligned' : 'off'} · Blue ${res.diagnostics?.blueReceiver ? 'aligned' : 'off'} · Shield ${res.diagnostics?.shielded ? 'aligned' : 'off'}.`,
        );
      }
    } else {
      setPuzzleNotice(null);
    }
  };

  if (mode === 'puzzles') {
    return (
      <div className="space-y-4">
        {puzzleNotice && (
          <div className="rounded-lg bg-[#1A1F2B] border border-[#D4A24C]/50 px-4 py-2.5 text-xs text-[#E5B85C]">
            {puzzleNotice}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-sm font-bold text-[#F3F4F6]">Three Cisterns (Nar-Voth)</h3>
              <span className="text-xs text-[#E5B85C]">{cisternState.latched ? 'Latched' : 'Active'}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
              <div className="rounded bg-[#11141B] p-2">
                <div className="text-[#9CA3AF]">Upper</div>
                <div className="font-mono text-base font-bold text-[#F3F4F6]">{cisternState.upper}</div>
              </div>
              <div className="rounded bg-[#11141B] p-2">
                <div className="text-[#9CA3AF]">Middle</div>
                <div className="font-mono text-base font-bold text-[#F3F4F6]">{cisternState.middle}</div>
              </div>
              <div className="rounded bg-[#11141B] p-2">
                <div className="text-[#9CA3AF]">Lower</div>
                <div className="font-mono text-base font-bold text-[#F3F4F6]">{cisternState.lower}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['transfer', 'spill', 'return', 'drain', 'recover'].map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => handleCisternAction(act)}
                  className="px-2.5 py-1.5 rounded bg-[#11141B] hover:bg-[#D4A24C] hover:text-[#11141B] border border-white/10 text-xs font-medium text-[#F3F4F6] cursor-pointer whitespace-nowrap"
                >
                  {act}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-sm font-bold text-[#F3F4F6]">Pressure Lock (Drowned Halls)</h3>
              <span className="text-xs text-[#E5B85C]">{pressureState.latched ? 'Latched' : `Gate ${pressureState.gate}`}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
              <div className="rounded bg-[#11141B] p-2">
                <div className="text-[#9CA3AF]">Chamber A</div>
                <div className="font-mono text-base font-bold text-[#F3F4F6]">{pressureState.a}/2</div>
              </div>
              <div className="rounded bg-[#11141B] p-2">
                <div className="text-[#9CA3AF]">Chamber B</div>
                <div className="font-mono text-base font-bold text-[#F3F4F6]">{pressureState.b}/2</div>
              </div>
              <div className="rounded bg-[#11141B] p-2">
                <div className="text-[#9CA3AF]">Party</div>
                <div className="font-mono text-base font-bold text-[#E5B85C] uppercase">{pressureState.party}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['fill-a', 'drain-a', 'fill-b', 'drain-b', 'open', 'close', 'cross'].map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => handlePressureAction(act)}
                  className="px-2.5 py-1.5 rounded bg-[#11141B] hover:bg-[#D4A24C] hover:text-[#11141B] border border-white/10 text-xs font-medium text-[#F3F4F6] cursor-pointer whitespace-nowrap"
                >
                  {act}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-sm font-bold text-[#F3F4F6]">Prism Foundry (Glass Wastes)</h3>
              <span className="text-xs text-[#E5B85C]">{prismState.latched ? 'Latched' : 'Align Mirrors'}</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 text-center text-xs tabular-nums">
              {(['red', 'blue', 'gate', 'shield'] as const).map((k) => (
                <div key={k} className="rounded bg-[#11141B] p-2">
                  <div className="text-[#9CA3AF] capitalize">{k}</div>
                  <div className="font-mono text-base font-bold text-[#F3F4F6]">{prismState[k]}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['rotate-red', 'rotate-blue', 'rotate-gate', 'rotate-shield', 'test'].map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => handlePrismAction(act)}
                  className={`px-2.5 py-1.5 rounded border text-xs font-medium cursor-pointer whitespace-nowrap ${
                    act === 'test'
                      ? 'bg-[#D4A24C] border-[#D4A24C] text-[#11141B] font-semibold'
                      : 'bg-[#11141B] hover:bg-white/10 border-white/10 text-[#F3F4F6]'
                  }`}
                >
                  {act}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
        <h3 className="font-display text-sm font-bold text-[#F3F4F6]">Collected Echo-Relics (12)</h3>
        <div className="space-y-1.5 text-xs">
          {relicsData.echoRelics.map((relic) => (
            <label key={relic.id} className="flex items-start gap-2 text-[#D1D5DB] cursor-pointer">
              <input
                type="checkbox"
                checked={collectedRelics.includes(relic.id)}
                onChange={() => onToggleRelic(relic.id)}
                className="mt-0.5 accent-[#D4A24C]"
              />
              <span>
                <strong className="text-[#F3F4F6]">{relic.name}</strong>
                <span className="block text-[11px] text-[#9CA3AF]">{relic.regionId} · {relic.secretId}</span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="lg:col-span-2 space-y-4">
        <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-2.5">
          <h3 className="font-display text-base font-bold text-[#F3F4F6]">
            Active Resonance in {currentRegionId}
          </h3>
          {resonance.resonances.length === 0 ? (
            <p className="text-xs text-[#9CA3AF]">No collected Echo-Relics resonate in or adjacent to {currentRegionId}.</p>
          ) : (
            resonance.resonances.map((r) => (
              <div key={r.relicId} className="rounded-lg bg-[#11141B] border border-[#D4A24C]/40 p-3 text-xs space-y-0.5">
                <div className="font-semibold text-[#E5B85C]">{r.name} · {r.intensity} resonance</div>
                <p className="text-[#D1D5DB]">{r.echo}</p>
              </div>
            ))
          )}
        </div>

        <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
          <h3 className="font-display text-base font-bold text-[#F3F4F6]">
            Synthesized Secrets ({deduction.synthesizedSecrets.length}/8) & Heart Endings (5)
          </h3>
          {deduction.synthesizedSecrets.length > 0 && (
            <div className="space-y-2 text-xs">
              {deduction.synthesizedSecrets.map((s) => (
                <div key={s.secretId} className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-1">
                  <div className="font-semibold text-[#62C38E]">{s.secretId}</div>
                  <p className="text-[#D1D5DB] leading-relaxed">{s.synthesis}</p>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 border-t border-white/10 text-xs">
            {deduction.endingReadiness.map((end) => (
              <div key={end.endingId} className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-1">
                <div className="font-semibold text-[#F3F4F6]">
                  {end.endingId} ·{' '}
                  <span className={end.fullyIlluminated ? 'text-[#62C38E]' : end.illuminated ? 'text-[#E5B85C]' : 'text-[#9CA3AF]'}>
                    {end.fullyIlluminated ? 'Fully Illuminated' : end.illuminated ? 'Partially Illuminated' : 'Uncharted'}
                  </span>
                </div>
                <p className="text-[#9CA3AF] leading-snug">
                  {end.insight || 'Synthesize linked Wayfinder secrets to uncover this ending path.'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
