import React, { useState } from 'react';
import { playSideCampaignSfx } from '../../lib/campaigns/sideCampaignSfx';
import type { TournamentCareerState } from '../../lib/campaigns/tournament/tournamentCareerStore';
import {
  resolveTournamentMysteryAttempt,
  TOURNAMENT_MYSTERIES,
  type TournamentMysteryId,
} from '../../lib/campaigns/tournament/tournamentMysteries';

interface TournamentMysteriesPanelProps {
  career: TournamentCareerState;
  onUpdateCareer: (next: TournamentCareerState, notice: string) => void;
}

export const TournamentMysteriesPanel: React.FC<TournamentMysteriesPanelProps> = ({
  career,
  onUpdateCareer,
}) => {
  const [selectedId, setSelectedId] = useState<TournamentMysteryId>('tour-mystery-loaded-chronometer');
  const [cipherInput, setCipherInput] = useState('');
  const [dialSelections, setDialSelections] = useState<Record<string, string>>({
    'dial-tour-crest': 'Iron Anvil',
    'dial-tour-official': 'Ring Announcer',
    'dial-tour-leg': 'Alkenstar',
  });
  const [melodySeq, setMelodySeq] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const solvedIds = career.solvedMysteryIds ?? [];
  const active = TOURNAMENT_MYSTERIES.find((m) => m.id === selectedId) ?? TOURNAMENT_MYSTERIES[0];
  const isSolved = solvedIds.includes(active.id);
  const failedCount = (career.failedMysteryAttempts ?? {})[active.id] ?? 0;

  const submitCase = () => {
    let result;
    if (active.mechanic?.kind === 'cipher') {
      result = resolveTournamentMysteryAttempt(career, active.id, {
        kind: 'cipher',
        answer: cipherInput,
      });
    } else if (active.dials?.length) {
      result = resolveTournamentMysteryAttempt(career, active.id, {
        kind: 'dials',
        selections: dialSelections,
      });
    } else {
      result = resolveTournamentMysteryAttempt(career, active.id, {
        kind: 'melody',
        notes: melodySeq,
      });
    }
    playSideCampaignSfx(result.solved ? 'crowdSwell' : 'receiptStamp');
    setFeedback(result.message);
    onUpdateCareer(result.state, result.message);
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-display font-semibold text-[#F3F4F6]">
            The Syndicate of the Rigged Bell ({solvedIds.length}/{TOURNAMENT_MYSTERIES.length} Cases Cracked)
          </h3>
          <p className="text-[#9CA3AF]">
            Season-long circuit investigation spanning Alkenstar to the Grand Irorium with real purse, Hype, Downtime, and Wear stakes.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TOURNAMENT_MYSTERIES.map((m) => {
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
                className={`px-3 py-1.5 rounded border whitespace-nowrap shrink-0 transition-colors ${
                  current
                    ? 'border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-medium'
                    : done
                      ? 'border-[#52C28E]/50 bg-[#52C28E]/10 text-[#A7F3D0]'
                      : 'border-white/10 bg-[#0F131B] text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {done ? `Solved · Case ${m.caseNumber}` : `Case ${m.caseNumber}`}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-display font-semibold text-[#F3F4F6]">{active.title}</p>
            <span className="text-[11px] text-[#D4A24C]">{active.circuitSpan}</span>
          </div>
          <p className="text-[#CBD5E1] leading-relaxed">{active.prompt}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div className="rounded border border-[#52C28E]/30 bg-[#52C28E]/5 p-2.5">
              <p className="font-semibold text-[#52C28E]">Circuit Payoff</p>
              <p className="text-[#CBD5E1] mt-0.5">{active.rewardSummary}</p>
            </div>
            <div className="rounded border border-[#F87171]/30 bg-[#F87171]/5 p-2.5">
              <p className="font-semibold text-[#FCA5A5]">Commission / Paddock Stake</p>
              <p className="text-[#CBD5E1] mt-0.5">{active.stakeSummary}</p>
            </div>
          </div>

          <div className="rounded border border-white/10 bg-[#151A24] p-2.5 space-y-1">
            <p className="text-[11px] font-semibold text-[#D4A24C]">Paddock &amp; Broadcast Clues</p>
            {active.clueHints.map((c) => {
              const locked = c.requiresMysteryId && !solvedIds.includes(c.requiresMysteryId);
              return (
                <p key={c.hint} className="text-[11px] text-[#9CA3AF]">
                  • {locked ? `Crack earlier Case to verify additional cross-check.` : c.hint}
                </p>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
          {isSolved ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#52C28E]">Syndicate Case Cracked</p>
              <p className="text-[#CBD5E1] leading-relaxed">{active.solveNarration}</p>
            </div>
          ) : active.mechanic?.kind === 'cipher' ? (
            <div className="space-y-2.5">
              <p className="font-semibold text-[#F3F4F6]">Smokeside Chronometer Slip</p>
              <p className="font-mono text-base tracking-widest text-[#D4A24C] bg-[#151A24] rounded px-3 py-2 text-center border border-white/10">
                {active.mechanic.ciphertext}
              </p>
              <input
                type="text"
                value={cipherInput}
                onChange={(e) => setCipherInput(e.target.value)}
                placeholder="Enter syndicate code name..."
                aria-label="Syndicate code name"
                className="w-full px-3 py-1.5 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6] font-mono uppercase"
              />
              <button
                type="button"
                onClick={submitCase}
                className="w-full py-1.5 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-semibold hover:bg-[#D4A24C]/35"
              >
                File Live Broadcast Expose
              </button>
            </div>
          ) : active.dials?.length ? (
            <div className="space-y-2.5">
              <p className="font-semibold text-[#F3F4F6]">Counterfeit Sponsor Audit Dials</p>
              {active.dials.map((dial) => (
                <label key={dial.id} className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">{dial.label}</span>
                  <select
                    value={dialSelections[dial.id] ?? dial.options[0]}
                    onChange={(e) =>
                      setDialSelections((prev) => ({ ...prev, [dial.id]: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6]"
                  >
                    {dial.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <button
                type="button"
                onClick={submitCase}
                className="w-full py-1.5 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-semibold hover:bg-[#D4A24C]/35"
              >
                Submit Audit to League Marshals
              </button>
            </div>
          ) : active.mechanic?.kind === 'melody' ? (
            <div className="space-y-2.5">
              <p className="font-semibold text-[#F3F4F6]">Four-Gong Harmonic Lock</p>
              <div className="grid grid-cols-2 gap-1.5">
                {active.mechanic.notes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      playSideCampaignSfx('arenaBell');
                      setMelodySeq((prev) => (prev.length >= 4 ? [n.id] : [...prev, n.id]));
                    }}
                    className="px-2.5 py-2 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6] hover:border-[#D4A24C]"
                  >
                    {n.label}
                  </button>
                ))}
              </div>
              <p className="font-mono text-[11px] text-[#D4A24C] bg-[#151A24] rounded px-2.5 py-1.5 border border-white/10">
                Sequence: {melodySeq.length ? melodySeq.join(' -> ').toUpperCase() : '(Strike 4 gongs)'}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMelodySeq([])}
                  className="px-3 py-1.5 rounded border border-white/15 bg-[#151A24] text-[#9CA3AF] hover:text-white"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={submitCase}
                  className="flex-1 py-1.5 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-semibold hover:bg-[#D4A24C]/35"
                >
                  Sound Vault Chord
                </button>
              </div>
            </div>
          ) : null}

          {failedCount > 0 && !isSolved && (
            <p className="text-[11px] text-[#FCA5A5] tabular-nums">Blown filings: {failedCount}</p>
          )}
          {feedback && (
            <p className="text-[11px] text-[#F5D38E] border-t border-white/10 pt-2">{feedback}</p>
          )}
        </div>
      </div>
    </div>
  );
};
