import React from 'react';
import type { TournamentCareerState } from '../../lib/campaigns/tournament/tournamentCareerStore';
import {
  CORNER_COACHES,
  FOCUSED_TRAINING_DRILLS,
  getCornerCoachById,
  type TrainingDrillId,
} from '../../lib/campaigns/tournament/tournamentCoachingAndContracts';
import { TournamentCoachPortrait } from './SideCampaignArtFrame';
import { TournamentDrillIcon } from './SideCampaignExpansionArtFrames';

interface TournamentCoachingSectionProps {
  career: TournamentCareerState;
  slots: number;
  onSelectCoach: (coachId: string) => void;
  onRunDrill: (drillId: TrainingDrillId) => void;
}

export const TournamentCoachingSection: React.FC<TournamentCoachingSectionProps> = ({
  career,
  slots,
  onSelectCoach,
  onRunDrill,
}) => {
  const activeCoach = getCornerCoachById(career.paddockState.activeCoachId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <section className="rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-2.5">
          <div>
            <p className="text-xs text-[#D4A24C]">Corner Staff · Active: {activeCoach.name}</p>
            <h3 className="text-base font-display font-semibold text-[#F3F4F6] mt-0.5">
              Hire or Switch Corner Coach
            </h3>
          </div>
          <span className="text-xs text-[#9CA3AF] tabular-nums">
            Purse: {(career.purseCp / 100).toFixed(2)} gp
          </span>
        </div>
        <div className="space-y-2 text-xs">
          {CORNER_COACHES.map((coach) => {
            const isActive = career.paddockState.activeCoachId === coach.id;
            const isHired = career.paddockState.hiredCoachIds.includes(coach.id);
            const costGp = (coach.hireCostCp / 100).toFixed(0);
            return (
              <div
                key={coach.id}
                className={`rounded border p-2.5 flex items-start justify-between gap-3 ${
                  isActive ? 'border-[#D4A24C]/70 bg-[#D4A24C]/10' : 'border-white/10 bg-[#151A24]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <TournamentCoachPortrait coachId={coach.id} name={coach.name} />
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-semibold text-[#F3F4F6]">
                      {coach.name} <span className="font-normal text-[#9CA3AF]">· {coach.specialty}</span>
                    </p>
                    <p className="text-[11px] text-[#52C28E] leading-snug">{coach.bonusSummary}</p>
                    <p className="text-[11px] text-[#9CA3AF] leading-snug">{coach.tradeoffSummary}</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isActive || (!isHired && career.purseCp < coach.hireCostCp)}
                  onClick={() => onSelectCoach(coach.id)}
                  className="px-2.5 py-1.5 rounded border border-[#D4A24C]/60 bg-[#0F131B] text-[11px] font-medium text-[#F8FAFC] hover:bg-[#D4A24C]/20 disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  {isActive ? 'Active' : isHired ? 'Switch Free' : `Hire (${costGp} gp)`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-2.5">
          <div>
            <p className="text-xs text-[#D4A24C]">
              Temporary Pre-Bout Conditioning · Cost: 1 Slot · Reverts After Bout
            </p>
            <h3 className="text-base font-display font-semibold text-[#F3F4F6] mt-0.5">
              Focused Training Drills
            </h3>
          </div>
          <span className="text-xs text-[#52C28E] tabular-nums">
            {career.paddockState.activeTrainingDrill
              ? `Active: ${career.paddockState.activeTrainingDrill.title}`
              : 'No Drill Active'}
          </span>
        </div>
        <div className="space-y-2 text-xs">
          {FOCUSED_TRAINING_DRILLS.map((drill) => {
            const isCurrent = career.paddockState.activeTrainingDrill?.drillId === drill.id;
            return (
              <div
                key={drill.id}
                className={`rounded border p-2.5 flex items-start justify-between gap-3 ${
                  isCurrent ? 'border-[#52C28E]/70 bg-[#52C28E]/10' : 'border-white/10 bg-[#151A24]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <TournamentDrillIcon drillId={drill.id} title={drill.title} />
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-semibold text-[#F3F4F6]">{drill.title}</p>
                    <p className="text-[11px] text-[#CBD5E1] leading-snug">{drill.effectSummary}</p>
                    <p className="text-[11px] text-[#9CA3AF]">Best for: {drill.idealFor}</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={slots < 1}
                  onClick={() => onRunDrill(drill.id)}
                  className="px-2.5 py-1.5 rounded border border-[#52C28E]/60 bg-[#52C28E]/15 text-[11px] font-medium text-[#A7F3D0] hover:bg-[#52C28E]/25 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  {isCurrent ? 'Re-Run (1 Slot)' : 'Run Drill (1 Slot)'}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
