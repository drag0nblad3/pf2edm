import React, { useState } from 'react';
import type { CharacterSheet } from '../../types/pf2e';
import { useBattleMapImageSrc } from '../../data/sideCampaignExpansionArtAtlas';
import { useTournamentRivalSprite } from '../../data/tournamentRivalSpriteAtlas';
import type {
  PostMatchBoxScore,
  TaleOfTheTapeBriefing,
} from '../../lib/campaigns/tournament/tournamentMatchdayEngine';
import { TournamentCrestBadge } from './SideCampaignArtFrame';

const RivalStandeeCard: React.FC<{ spriteId: string; name: string; role: string }> = ({
  spriteId,
  name,
  role,
}) => {
  const url = useTournamentRivalSprite(spriteId);
  return (
    <div className="rounded border border-white/10 bg-[#151A24] p-2 text-center space-y-1">
      <div className="h-20 rounded bg-white/95 flex items-center justify-center overflow-hidden p-1">
        {url ? (
          <img
            src={url}
            alt={name}
            referrerPolicy="no-referrer"
            className="h-full w-auto object-contain block"
          />
        ) : (
          <span className="text-[10px] text-slate-600">{name}</span>
        )}
      </div>
      <p className="text-[11px] font-semibold text-[#F3F4F6] truncate">{name}</p>
      <p className="text-[10px] text-[#9CA3AF] truncate">{role}</p>
    </div>
  );
};

interface TaleOfTheTapeModalProps {
  squadName: string;
  party: CharacterSheet[];
  briefing: TaleOfTheTapeBriefing;
  launching: boolean;
  onConfirmLaunch: () => void;
  onCancel: () => void;
}

function titleize(id: string): string {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const TaleOfTheTapeModal: React.FC<TaleOfTheTapeModalProps> = ({
  squadName,
  party,
  briefing,
  launching,
  onConfirmLaunch,
  onCancel,
}) => {
  const [showTwistZones, setShowTwistZones] = useState(true);
  const mapSrc = useBattleMapImageSrc(briefing.battleMap);

  const wearColor =
    briefing.wear.tier === 3
      ? 'text-[#F87171] border-[#F87171]/40 bg-[#F87171]/10'
      : briefing.wear.tier === 2
        ? 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10'
        : 'text-[#52C28E] border-[#52C28E]/40 bg-[#52C28E]/10';

  return (
    <section
      aria-label="Tale of the Tape Pre-Match Card"
      className="rounded-xl border border-[#D4A24C]/60 bg-[#151A24] p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#D4A24C]">
            Pre-Bout Broadcast Card · {briefing.match.regionTitle} · {titleize(briefing.match.format)}
          </p>
          <h2 className="text-2xl font-display font-bold text-[#F3F4F6]">{briefing.match.title}</h2>
          <p className="text-xs text-[#CBD5E1]">
            {briefing.formatObjective} · Crowd: <span className="text-[#F5D38E]">{briefing.crowdLeanLabel}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded border border-white/15 bg-[#0F131B] text-xs font-medium text-[#CBD5E1] hover:text-white whitespace-nowrap shrink-0"
          >
            Back to Paddock
          </button>
          <button
            type="button"
            disabled={launching}
            onClick={onConfirmLaunch}
            className="px-4 py-2 rounded border border-[#D4A24C] bg-[#D4A24C]/25 text-xs font-semibold text-[#F8FAFC] hover:bg-[#D4A24C]/40 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {launching ? 'Entering Ring…' : 'Enter the Ring'}
          </button>
        </div>
      </div>

      {/* Main Split: Lineups & Prep (left) + Arena Twist Preview (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          {/* Your Squad Lineup + Wear Check */}
          <div className="rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#F3F4F6]">{squadName} (Active Corner)</p>
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${wearColor}`}>
                Stamina: {briefing.wear.label} (Tier {briefing.wear.tier}/3)
              </span>
            </div>
            <p className="text-xs text-[#9CA3AF]">{briefing.wear.advisory}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {party.map((pc) => (
                <div key={pc.id} className="rounded border border-white/10 bg-[#151A24] p-2 space-y-0.5 tabular-nums">
                  <p className="font-semibold text-[#F3F4F6] truncate">{pc.name}</p>
                  <p className="text-[11px] text-[#52C28E]">
                    HP {pc.currentHp}/{pc.maxHp}
                    {(pc.tempHp ?? 0) > 0 ? ` (+${pc.tempHp})` : ''}
                  </p>
                  <p className="text-[10px] text-[#9CA3AF]">AC {pc.ac} · {pc.speedFt} ft</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#CBD5E1] pt-1 border-t border-white/10">
              <span>Coach: <strong className="text-[#F3F4F6]">{briefing.coachName}</strong></span>
              <span>
                Focused Drill:{' '}
                <strong className={briefing.activeDrillTitle ? 'text-[#52C28E]' : 'text-[#9CA3AF]'}>
                  {briefing.activeDrillTitle ?? 'None selected'}
                </strong>
              </span>
            </div>
          </div>

          {/* Rival Squad Lineup & Head-to-Head History */}
          <div className="rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {briefing.match.rivalTeamId && (
                  <TournamentCrestBadge
                    teamIdOrName={briefing.match.rivalTeamId}
                    size="sm"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F3F4F6] truncate">
                    {briefing.match.rivalTeamName ?? 'Regional Challengers'}
                  </p>
                  <p className="text-xs text-[#9CA3AF] tabular-nums">
                    {briefing.match.threat} Threat · {briefing.match.xpBudget} XP · {briefing.match.opponentCount} foes
                  </p>
                </div>
              </div>
              {briefing.headToHead && (
                <div className="text-right text-xs tabular-nums shrink-0">
                  <p className="font-semibold text-[#F5D38E]">
                    H2H {briefing.headToHead.wins}W–{briefing.headToHead.losses}L–{briefing.headToHead.draws}D
                  </p>
                  <p className="text-[11px] text-[#9CA3AF]">
                    {briefing.headToHead.statusLabel} · Heat {briefing.headToHead.heat}/10
                  </p>
                </div>
              )}
            </div>

            {briefing.rivalStandees.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {briefing.rivalStandees.map((fighter) => (
                  <RivalStandeeCard
                    key={fighter.id}
                    spriteId={fighter.id}
                    name={fighter.name}
                    role={fighter.teamName}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Active Sponsor Contract Reminders */}
          {briefing.sponsorWarnings.length > 0 && (
            <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-1.5 text-xs">
              <p className="font-semibold text-[#D4A24C]">Active Sponsor Contract Clauses</p>
              {briefing.sponsorWarnings.map((warn) => (
                <p key={warn} className="text-[#CBD5E1] leading-snug">
                  · {warn}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Right: Interactive Arena Map + Twist Zone Preview */}
        <div className="lg:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#D4A24C]">Venue Twist &amp; Floor Preview</p>
              <p className="text-sm font-semibold text-[#F3F4F6]">{briefing.twistName}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowTwistZones((v) => !v)}
              className="px-2.5 py-1 rounded border border-white/15 bg-[#151A24] text-[11px] text-[#CBD5E1] hover:border-[#D4A24C] whitespace-nowrap shrink-0"
            >
              {showTwistZones ? 'Hide Zone Overlay' : 'Show Zone Overlay'}
            </button>
          </div>
          <p className="text-xs text-[#CBD5E1] leading-snug">{briefing.twistRule}</p>

          <div className="relative rounded-lg overflow-hidden border border-white/15 bg-[#0B0E14]">
            {mapSrc ? (
              <img
                src={mapSrc}
                alt={briefing.battleMap.title}
                referrerPolicy="no-referrer"
                className="w-full aspect-[3/4] max-h-96 object-cover block"
              />
            ) : (
              <div className="w-full aspect-[3/4] max-h-96 flex items-center justify-center text-xs text-[#9CA3AF]">
                {briefing.battleMap.title}
              </div>
            )}

            {showTwistZones && (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-label="Arena venue twist zone overlay"
              >
                {briefing.twistZones.map((zone) => {
                  const stroke =
                    zone.tone === 'hazard' ? '#F59E0B' : zone.tone === 'objective' ? '#38BDF8' : '#52C28E';
                  const fill =
                    zone.tone === 'hazard'
                      ? 'rgba(245,158,11,0.22)'
                      : zone.tone === 'objective'
                        ? 'rgba(56,189,248,0.20)'
                        : 'rgba(82,194,142,0.16)';
                  return (
                    <g key={zone.id}>
                      <rect
                        x={zone.xPct}
                        y={zone.yPct}
                        width={zone.wPct}
                        height={zone.hPct}
                        rx="2"
                        fill={fill}
                        stroke={stroke}
                        strokeWidth="0.9"
                        strokeDasharray={zone.tone === 'hazard' ? '2 1.5' : undefined}
                      />
                      <text
                        x={zone.xPct + zone.wPct / 2}
                        y={zone.yPct + zone.hPct / 2 + 1}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="3.4"
                        fontWeight="700"
                      >
                        {zone.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
          <p className="text-[11px] text-[#9CA3AF]">
            {briefing.battleMap.title} ({briefing.battleMap.gridCols}×{briefing.battleMap.gridRows}) · {briefing.twistCadence}
          </p>
        </div>
      </div>
    </section>
  );
};

interface PostMatchBoxScoreModalProps {
  boxScore: PostMatchBoxScore;
  onDismiss: () => void;
}

export const PostMatchBoxScoreModal: React.FC<PostMatchBoxScoreModalProps> = ({
  boxScore,
  onDismiss,
}) => {
  const outcomeTone =
    boxScore.receipt.outcome === 'win'
      ? 'text-[#52C28E]'
      : boxScore.receipt.outcome === 'draw'
        ? 'text-[#38BDF8]'
        : 'text-[#F59E0B]';

  return (
    <section
      aria-label="Post-Match Box Score"
      className="rounded-xl border border-[#D4A24C]/60 bg-[#151A24] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-3">
        <div>
          <p className="text-xs font-medium text-[#D4A24C]">Official League Box Score &amp; Press Wire</p>
          <h3 className="text-xl font-display font-bold text-[#F3F4F6] mt-0.5">
            {boxScore.matchTitle} — <span className={outcomeTone}>{titleize(boxScore.receipt.outcome)}</span>
          </h3>
          <p className="text-xs text-[#F5D38E] mt-1">{boxScore.pressTickerLine}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="px-4 py-2 rounded border border-[#D4A24C] bg-[#D4A24C]/25 text-xs font-semibold text-[#F8FAFC] hover:bg-[#D4A24C]/40 whitespace-nowrap shrink-0"
        >
          Return to Career Hub
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
        <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3">
          <p className="text-[#9CA3AF]">Final Score</p>
          <p className="text-lg font-bold text-[#F3F4F6] mt-0.5">
            {boxScore.receipt.playerScore} – {boxScore.receipt.opponentScore}
          </p>
          <p className="text-[11px] text-[#9CA3AF]">{boxScore.receipt.rounds} rounds fought</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3">
          <p className="text-[#9CA3AF]">Purse Payout</p>
          <p className="text-lg font-bold text-[#52C28E] mt-0.5">
            +{(boxScore.totalCreditedCp / 100).toFixed(2)} gp
          </p>
          <p className="text-[11px] text-[#9CA3AF]">
            Base {(boxScore.basePurseCp / 100).toFixed(2)} · Bonus {(boxScore.bonusPurseCp / 100).toFixed(2)}
          </p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3">
          <p className="text-[#9CA3AF]">Squad Stamina</p>
          <p className="text-base font-semibold text-[#F3F4F6] mt-0.5">
            {boxScore.wearBefore.label} → {boxScore.wearAfter.label}
          </p>
          <p className="text-[11px] text-[#9CA3AF]">+1 Downtime Slot earned</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3">
          <p className="text-[#9CA3AF]">Crowd &amp; Rivalry</p>
          <p className="text-base font-semibold text-[#F5D38E] mt-0.5">
            Hype {boxScore.crowdHypeAfter >= 0 ? `+${boxScore.crowdHypeAfter}` : boxScore.crowdHypeAfter} / 5
          </p>
          <p className="text-[11px] text-[#9CA3AF]">
            {boxScore.headToHeadAfter
              ? `H2H ${boxScore.headToHeadAfter.wins}W–${boxScore.headToHeadAfter.losses}L · Heat ${boxScore.headToHeadAfter.heat}`
              : 'Exhibition card'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs border-t border-white/10 pt-3">
        <p className="text-[#CBD5E1]">
          {boxScore.breachedSponsors.length > 0
            ? `Sponsor Breaches: ${boxScore.breachedSponsors.map(titleize).join(', ')}`
            : boxScore.activeSponsorsClean.length > 0
              ? `All active sponsors compliant (${boxScore.activeSponsorsClean.map(titleize).join(', ')})`
              : 'No active sponsor contracts audited.'}
        </p>
        <p className="text-[#9CA3AF]">{boxScore.wearAfter.advisory}</p>
      </div>
    </section>
  );
};
