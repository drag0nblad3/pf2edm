import React from 'react';
import type { TournamentCareerState } from '../../lib/campaigns/tournament/tournamentCareerStore';
import type { AuthoredTournamentMatchSummary } from '../../lib/campaigns/tournament/tournamentEncounterCompiler';
import { getRivalHeadToHead } from '../../lib/campaigns/tournament/tournamentMatchdayEngine';
import { getCornerBriefingForFormat } from '../../lib/campaigns/tournament/tournamentPaddockEngine';
import { TournamentCrestBadge } from './SideCampaignArtFrame';

interface RankedStandingRow {
  seed: number;
  teamId: string;
  name: string;
  points: number;
  wins: number;
  losses: number;
  isPlayer?: boolean;
}

interface DramaItem {
  id: string;
  headline: string;
  summary: string;
}

interface TournamentBoutCardsSectionProps {
  career: TournamentCareerState;
  stopMatches: AuthoredTournamentMatchSummary[];
  rankedStandings: RankedStandingRow[];
  recentDrama: DramaItem[];
  launchingId: string | null;
  onOpenTaleOfTheTape: (match: AuthoredTournamentMatchSummary) => void;
}

function titleize(id: string): string {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const TournamentBoutCardsSection: React.FC<TournamentBoutCardsSectionProps> = ({
  career,
  stopMatches,
  rankedStandings,
  recentDrama,
  launchingId,
  onOpenTaleOfTheTape,
}) => (
  <div className="space-y-5">
    {/* Active 4-PC Iconic Squad */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
      {career.party.map((pc) => {
        const pct = Math.max(0, Math.min(100, Math.round((pc.currentHp / Math.max(1, pc.maxHp)) * 100)));
        const potionCount = (pc.consumables ?? []).reduce((acc, c) => acc + c.quantity, 0);
        return (
          <div key={pc.id} className="rounded-lg border border-white/10 bg-[#0F131B] p-3 space-y-1.5 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-[#F3F4F6] truncate">{pc.name}</span>
              <span className="text-[11px] text-[#D4A24C] shrink-0">Lv {pc.level} {pc.className}</span>
            </div>
            <svg
              viewBox="0 0 100 4"
              preserveAspectRatio="none"
              className="w-full h-1.5 rounded-full overflow-hidden block"
              aria-hidden="true"
            >
              <rect x={0} y={0} width={100} height={4} fill="rgba(255,255,255,0.1)" />
              <rect x={0} y={0} width={pct} height={4} fill="#52C28E" />
            </svg>
            <div className="flex items-center justify-between text-[11px] text-[#9CA3AF] tabular-nums">
              <span>
                HP {pc.currentHp}/{pc.maxHp}
                {(pc.tempHp ?? 0) > 0 ? ` (+${pc.tempHp})` : ''}
              </span>
              <span>AC {pc.ac} · {pc.speedFt} ft</span>
              <span>Items {potionCount}</span>
            </div>
          </div>
        );
      })}
    </div>

    {/* Authored Bout Cards */}
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {stopMatches.map((m) => {
        const settled = career.settledMatches.find(
          (r) => r.regionId === m.regionId && r.matchId === m.matchId,
        );
        const briefing = getCornerBriefingForFormat(career, m.format);
        const h2h = m.rivalTeamId ? getRivalHeadToHead(career, m.rivalTeamId) : null;
        return (
          <div
            key={m.matchId}
            className={`rounded-lg border p-3.5 flex flex-col justify-between gap-3 ${
              settled ? 'border-[#52C28E]/45 bg-[#0F131B]/80' : 'border-white/10 bg-[#0F131B]'
            }`}
          >
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F3F4F6] leading-tight">{m.title}</p>
                  <p className="text-[11px] text-[#D4A24C] mt-0.5 tabular-nums">
                    {titleize(m.format)} · {m.threat} ({m.xpBudget} XP) · {m.opponentCount} foes
                  </p>
                </div>
                {m.rivalTeamId && <TournamentCrestBadge teamIdOrName={m.rivalTeamId} size="sm" />}
              </div>
              <p className="text-[11px] text-[#9CA3AF] leading-snug">{m.brief}</p>
              {h2h && (h2h.wins + h2h.losses + h2h.draws > 0 || h2h.isGrudgeTarget) && (
                <p className="text-[11px] text-[#F5D38E] tabular-nums">
                  Rivalry: {h2h.statusLabel} ({h2h.wins}W–{h2h.losses}L{h2h.draws > 0 ? `–${h2h.draws}D` : ''})
                </p>
              )}
              {briefing && (
                <p className="text-[11px] text-[#52C28E] leading-snug">
                  Coach Tip: {briefing.focus}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
              {settled ? (
                <span className="text-[11px] font-medium text-[#52C28E] tabular-nums">
                  Settled: {titleize(settled.outcome)} ({settled.playerScore}–{settled.opponentScore})
                </span>
              ) : (
                <span className="text-[11px] text-[#64748B]">
                  {m.optional ? 'Optional Exhibition' : 'Scheduled Card'}
                </span>
              )}
              <button
                type="button"
                disabled={launchingId === m.matchId}
                onClick={() => onOpenTaleOfTheTape(m)}
                className="px-3 py-1.5 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-xs font-semibold text-[#F8FAFC] hover:bg-[#D4A24C]/35 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {launchingId === m.matchId ? 'Loading…' : settled ? 'Rematch Card' : 'Tale of the Tape'}
              </button>
            </div>
          </div>
        );
      })}
    </div>

    {/* Standings + Off-Screen Paddock Drama Wire */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-white/10">
      <div className="lg:col-span-6 rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2">
        <p className="text-xs font-semibold text-[#F3F4F6]">Live World Tour Standings (Top 6)</p>
        <div className="space-y-1 text-xs">
          {rankedStandings.slice(0, 6).map((row) => (
            <div
              key={row.teamId}
              className={`flex items-center justify-between px-2 py-1 rounded ${
                row.isPlayer ? 'bg-[#D4A24C]/18 text-[#F8FAFC] font-semibold' : 'text-[#CBD5E1]'
              }`}
            >
              <span className="truncate">
                #{row.seed} {row.name}
              </span>
              <span className="tabular-nums shrink-0 text-[11px]">
                {row.points} pts · {row.wins}W–{row.losses}L
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-6 rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2 text-xs">
        <p className="font-semibold text-[#F3F4F6]">Off-Screen Paddock Wire</p>
        {recentDrama.length === 0 ? (
          <p className="text-[#9CA3AF]">
            Conclude your first regional stop to simulate off-screen rival upsets, sponsor shakeups, and
            standings swings across Golarion.
          </p>
        ) : (
          <div className="space-y-2">
            {recentDrama.map((d) => (
              <div key={d.id} className="space-y-0.5">
                <p className="font-semibold text-[#F5D38E]">{d.headline}</p>
                <p className="text-[#9CA3AF] leading-snug">{d.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  </div>
);
