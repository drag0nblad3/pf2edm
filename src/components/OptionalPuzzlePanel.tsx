import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, KeyRound, Lock, Sparkles } from 'lucide-react';
import { CharacterSheet, OptionalPuzzle } from '../types/pf2e';
import {
  degreeColorClass,
  degreeLabel,
  evaluateDegreeOfSuccess,
  formatMod,
  getBestPcForSkill,
  rollD20,
} from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import { VariedPuzzleControls } from './VariedPuzzleControls';
import { bypassOutcome } from '../lib/optionalPuzzleMechanics';

export interface OptionalPuzzleSolvePayload {
  flag: string;
  noticesSeedId?: string;
  lootReward?: { name: string; gpValue: number; description: string; equipmentSourceId?: string };
  detail: string;
}

interface OptionalPuzzlePanelProps {
  puzzle: OptionalPuzzle;
  party: CharacterSheet[];
  sessionFlags: string[];
  solved: boolean;
  onSolve: (payload: OptionalPuzzleSolvePayload) => void;
  onBypassAttempt: (revealedHint: boolean) => void;
  onAttempt?:()=>void;
}

export const OptionalPuzzlePanel: React.FC<OptionalPuzzlePanelProps> = ({
  puzzle,
  party,
  sessionFlags,
  solved,
  onSolve,
  onBypassAttempt,
  onAttempt,
}) => {
  const [open, setOpen] = useState(false);
  const [selections, setSelections] = useState<Record<string, string>>(() =>
    Object.fromEntries(puzzle.dials.map((d) => [d.id, d.options[0] ?? ''])),
  );
  const [attemptsLeft, setAttemptsLeft] = useState(puzzle.maxAttempts ?? 3);
  const [localBypassRolled, setBypassRolled] = useState(false);
  const bypassRolled = localBypassRolled || sessionFlags.includes('puzzle-bypass-attempt:' + puzzle.id);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [localHint, setRevealedHint] = useState<string | undefined>();
  const revealedHint = localHint ?? (sessionFlags.includes('puzzle-bypass-hint:' + puzzle.id) ? puzzle.failureHint : undefined);

  const unlockedClues = useMemo(
    () => (puzzle.clueFlags ?? []).filter((c) => sessionFlags.includes(c.flag)),
    [puzzle.clueFlags, sessionFlags],
  );

  const bestBypass = useMemo(() => {
    if (!puzzle.bypassSkill || party.length === 0) return null;
    const pc = getBestPcForSkill(party, puzzle.bypassSkill);
    if (!pc) return null;
    const bonus = pc.skills?.[puzzle.bypassSkill]?.modifier ?? 0;
    return { pc, bonus };
  }, [puzzle.bypassSkill, party]);

  const submitVaried = (correct: boolean) => {
    if (solved || attemptsLeft <= 0) return;
    onAttempt?.();
    if (correct) {
      playSfx('victory'); setFeedback(puzzle.solveNarration);
      onSolve({flag:puzzle.setsFlagOnSolve, noticesSeedId:puzzle.noticesSeedId, lootReward:puzzle.lootReward, detail:puzzle.solveNarration});
    } else {
      playSfx('click'); const left=attemptsLeft-1; setAttemptsLeft(left);
      setFeedback(left>0 ? 'The solution is not quite right. Review the clues and try again.' : (puzzle.failNarration || 'The secret remains sealed, but the mission can continue.'));
    }
  };

  const handleTestMechanism = () => {
    if (solved || attemptsLeft <= 0 || puzzle.mechanic || !puzzle.dials.length) return;
    onAttempt?.();
    let correctCount = 0;
    for (const d of puzzle.dials) {
      if (selections[d.id] === d.correctOption) correctCount += 1;
    }

    if (correctCount === puzzle.dials.length) {
      playSfx('victory');
      setFeedback(puzzle.solveNarration);
      onSolve({
        flag: puzzle.setsFlagOnSolve,
        noticesSeedId: puzzle.noticesSeedId,
        lootReward: puzzle.lootReward,
        detail: puzzle.solveNarration,
      });
    } else {
      playSfx('click');
      const nextLeft = attemptsLeft - 1;
      setAttemptsLeft(nextLeft);
      setFeedback(
        nextLeft > 0
          ? `The mechanism clicks—${correctCount}/${puzzle.dials.length} alignments feel right, but it stays sealed. (${nextLeft} attempt${nextLeft === 1 ? '' : 's'} remaining)`
          : puzzle.failNarration ||
              'The hidden catch jams tightly—this secret remains sealed, though your mission continues unimpeded.',
      );
    }
  };

  const handleSkillBypass = () => {
    if (solved || bypassRolled || !puzzle.bypassSkill || !puzzle.bypassDc || !bestBypass) return;
    setBypassRolled(true);
    const nat = rollD20();
    const total = nat + bestBypass.bonus;
    const deg = evaluateDegreeOfSuccess(nat, total, puzzle.bypassDc);
    const outcome = bypassOutcome(deg, puzzle.failureHint);
    onBypassAttempt(!!outcome.hint);
    if (outcome.solved) {
      playSfx('victory');
      const msg = `${bestBypass.pc.name} rolled ${puzzle.bypassSkill.toUpperCase()} ${total} vs DC ${puzzle.bypassDc} (${degreeLabel(deg)}): ${puzzle.solveNarration}`;
      setFeedback(msg);
      onSolve({
        flag: puzzle.setsFlagOnSolve,
        noticesSeedId: puzzle.noticesSeedId,
        lootReward: puzzle.lootReward,
        detail: msg,
      });
    } else {
      playSfx('miss');
      setRevealedHint(outcome.hint);
      setFeedback(
        `${bestBypass.pc.name} rolled ${puzzle.bypassSkill.toUpperCase()} ${total} vs DC ${puzzle.bypassDc} (${degreeLabel(deg)}) — couldn't resolve the puzzle through skill alone, though you can still solve it directly!${outcome.hint ? ' A useful clue is revealed.' : ''}`,
      );
    }
  };

  return (
    <div className="rounded-xl bg-[#161B26] border border-[#D4A24C]/35 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {solved ? (
            <CheckCircle2 className="w-4 h-4 text-[#62C38E] shrink-0" />
          ) : (
            <KeyRound className="w-4 h-4 text-[#E5B85C] shrink-0" />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[#F3F4F6]">{puzzle.title}</span>
              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#D4A24C]/15 text-[#E5B85C] border border-[#D4A24C]/30">
                Optional Secret
              </span>
              {solved && (
                <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#62C38E]/15 text-[#62C38E] border border-[#62C38E]/30">
                  Unlocked
                </span>
              )}
            </div>
            {puzzle.subtitle && <div className="text-[11px] text-[#9CA3AF] truncate">{puzzle.subtitle}</div>}
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[#9CA3AF] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#9CA3AF] shrink-0" />
        )}
      </button>

      {
        <div hidden={!open} className="px-3.5 pb-3.5 pt-1 border-t border-white/10 space-y-3">
          <p className="text-xs text-[#D1D5DB] leading-relaxed">{puzzle.prompt}</p>

          {unlockedClues.length > 0 && (
            <div className="rounded-lg bg-[#D4A24C]/10 border border-[#D4A24C]/30 p-2.5 space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-[#E5B85C] font-semibold flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Field Clues Discovered ({unlockedClues.length}/
                {puzzle.clueFlags?.length ?? unlockedClues.length})
              </div>
              {unlockedClues.map((c) => (
                <div key={c.flag} className="text-xs text-[#FDE68A]">
                  • {c.hint}
                </div>
              ))}
            </div>
          )}

          {!solved && revealedHint && <div className="rounded-lg border border-[#D4A24C]/30 bg-[#D4A24C]/10 p-2.5 text-xs text-[#FDE68A]">Character hint: {revealedHint}</div>}

          {!solved && attemptsLeft > 0 && puzzle.mechanic && (
            <VariedPuzzleControls mechanic={puzzle.mechanic} flags={sessionFlags} attemptsLeft={attemptsLeft} submit={submitVaried} />
          )}

          {!solved && attemptsLeft > 0 && !puzzle.mechanic && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {puzzle.dials.map((dial) => (
                <label
                  key={dial.id}
                  className="rounded-lg bg-[#11141B] border border-white/10 p-2 space-y-1 block"
                >
                  <span className="text-[10px] uppercase tracking-wider text-[#9CA3AF] block">{dial.label}</span>
                  <select
                    value={selections[dial.id] ?? ''}
                    onChange={(e) => setSelections((prev) => ({ ...prev, [dial.id]: e.target.value }))}
                    className="w-full rounded bg-[#1A1F2B] border border-white/15 px-2 py-1.5 text-xs text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                  >
                    {dial.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}

          {!solved && (
            <div className="flex flex-wrap items-center gap-2">
              {!puzzle.mechanic && <button
                type="button"
                disabled={attemptsLeft <= 0 || !puzzle.dials.length}
                onClick={handleTestMechanism}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Test Alignment ({attemptsLeft} left)</span>
              </button>}

              {puzzle.bypassSkill && puzzle.bypassDc && bestBypass && !bypassRolled && (
                <button
                  type="button"
                  onClick={handleSkillBypass}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-xs text-[#E5E7EB] cursor-pointer"
                >
                  <span>
                    Attempt skill bypass via {puzzle.bypassSkill.charAt(0).toUpperCase() + puzzle.bypassSkill.slice(1)} (
                    {bestBypass.pc.name} {formatMod(bestBypass.bonus)} vs DC {puzzle.bypassDc})
                  </span>
                </button>
              )}
            </div>
          )}

          {(feedback || solved) && (
            <div
              className={`rounded-lg p-2.5 text-xs border ${
                solved
                  ? 'bg-[#62C38E]/10 border-[#62C38E]/35 text-[#D1FAE5]'
                  : 'bg-[#11141B] border-white/10 text-[#D1D5DB]'
              }`}
            >
              <p className={solved ? degreeColorClass('success') : ''}>{feedback || puzzle.solveNarration}</p>
              {solved && puzzle.lootReward && (
                <div className="mt-1.5 text-[11px] text-[#E5B85C] font-medium">
                  Secret Reward Claimed: {puzzle.lootReward.name} ({puzzle.lootReward.gpValue} gp)
                </div>
              )}
            </div>
          )}
        </div>
      }
    </div>
  );
};
