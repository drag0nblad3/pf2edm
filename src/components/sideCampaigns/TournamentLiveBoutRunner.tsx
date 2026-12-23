import React from 'react';
import type { AuthoredTournamentMatchSummary } from '../../lib/campaigns/tournament/tournamentEncounterCompiler';
import {
  evaluateVenueArenaTwist,
  getFormatRuleContract,
  type BilateralMatchTracker,
  type TournamentMatchOutcomeKind,
} from '../../lib/campaigns/tournament/tournamentSettlement';
import type { CombatCompletionPayload } from '../../lib/rules/integration/encounterSettlement';
import type { CharacterSheet, CombatEncounterData } from '../../types/pf2e';
import { InspectProvider } from '../InspectOverlay';
import { TacticalCombatBoard } from '../TacticalCombatBoard';

export interface ActiveLiveBout {
  readonly match: AuthoredTournamentMatchSummary;
  readonly encounter: CombatEncounterData;
  readonly tracker: BilateralMatchTracker;
  readonly eventSeq: number;
}

interface TournamentLiveBoutRunnerProps {
  squadName: string;
  party: CharacterSheet[];
  activeBout: ActiveLiveBout;
  onScorePoint: (side: 'player' | 'opponent') => void;
  onAdvanceRound: () => void;
  onSettleExplicit: (outcome: TournamentMatchOutcomeKind, note: string) => void;
  onSettleCombat: (payload: CombatCompletionPayload) => void;
  onExit: () => void;
}

function titleize(id: string): string {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const TournamentLiveBoutRunner: React.FC<TournamentLiveBoutRunnerProps> = ({
  squadName,
  party,
  activeBout,
  onScorePoint,
  onAdvanceRound,
  onSettleExplicit,
  onSettleCombat,
  onExit,
}) => {
  const formatRule = getFormatRuleContract(activeBout.match.format);
  const twist = evaluateVenueArenaTwist(activeBout.match.regionId, activeBout.tracker.round);

  return (
    <section className="rounded-xl border border-[#D4A24C]/60 bg-[#0F131B] p-4 space-y-4">
      <div className="rounded-lg border border-white/10 bg-[#151A24] p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D4A24C]">
              Live Sanctioned Bout · {activeBout.match.regionTitle} · {titleize(activeBout.match.format)}
            </p>
            <h2 className="text-lg font-display font-semibold text-[#F3F4F6]">
              {activeBout.encounter.title}
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">{formatRule.objective}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() =>
                onSettleExplicit('draw', 'Referee called a sanctioned circuit draw at time limit.')
              }
              className="px-2.5 py-1.5 rounded border border-sky-400/50 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20"
            >
              Referee Draw
            </button>
            <button
              type="button"
              onClick={() =>
                onSettleExplicit(
                  'withdrawal',
                  'Squad threw in the towel (tactical withdrawal — bracket continues).',
                )
              }
              className="px-2.5 py-1.5 rounded border border-amber-400/50 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
            >
              Tactical Withdrawal
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-2.5 py-1.5 rounded border border-white/15 bg-[#0F131B] text-[#CBD5E1] hover:text-white"
            >
              Exit to Hub
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
          <div className="lg:col-span-6 rounded-md border border-white/10 bg-[#0F131B] p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#9CA3AF]">
                Bilateral Scoreboard · Round {activeBout.tracker.round}/{activeBout.tracker.maxRounds} (Target {activeBout.tracker.targetScore})
              </p>
              <p className="text-sm font-semibold text-[#F3F4F6] tabular-nums">
                {squadName}: <span className="text-[#52C28E]">{activeBout.tracker.playerScore}</span>
                <span className="text-white/30 mx-2">vs</span>
                {activeBout.match.rivalTeamName ?? 'Opponents'}: <span className="text-[#F87171]">{activeBout.tracker.opponentScore}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onScorePoint('player')}
                className="px-2 py-1 rounded border border-[#52C28E]/60 bg-[#52C28E]/15 text-[#A7F3D0] hover:bg-[#52C28E]/25"
              >
                +Score Us
              </button>
              <button
                type="button"
                onClick={() => onScorePoint('opponent')}
                className="px-2 py-1 rounded border border-[#F87171]/60 bg-[#F87171]/15 text-[#FECACA] hover:bg-[#F87171]/25"
              >
                +Score Rival
              </button>
              <button
                type="button"
                onClick={onAdvanceRound}
                className="px-2 py-1 rounded border border-white/15 bg-[#151A24] text-[#CBD5E1] hover:border-[#D4A24C]"
              >
                End Obj Round
              </button>
            </div>
          </div>

          {twist && (
            <div
              className={`lg:col-span-6 rounded-md border p-3 ${
                twist.shiftActive
                  ? 'border-[#F59E0B] bg-[#F59E0B]/12'
                  : 'border-white/10 bg-[#0F131B]'
              }`}
            >
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#D4A24C] font-semibold">
                Arena Twist: {twist.twistName} · {twist.shiftActive ? 'ACTIVE THIS ROUND' : 'Standby'}
              </p>
              <p className="text-[#E2E8F0] mt-0.5 leading-snug">{twist.pf2eTerrainRule}</p>
            </div>
          )}
        </div>
      </div>

      <InspectProvider>
        <TacticalCombatBoard
          encounter={activeBout.encounter}
          encounterStartSeconds={0}
          party={party}
          worldFlags={[]}
          onComplete={onSettleCombat}
          onDefeat={() =>
            onSettleExplicit(
              'loss',
              'Squad knocked out under nonlethal ring rules — referee medical recovery applied; bracket continues.',
            )
          }
        />
      </InspectProvider>
    </section>
  );
};
