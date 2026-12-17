import React, { useMemo, useState } from 'react';
import regionsRaw from '../../data/campaigns/fightin-round-the-world/regions.json';
import rivalsRaw from '../../data/campaigns/fightin-round-the-world/rivals.json';
import { useTournamentRivalSprite } from '../../data/tournamentRivalSpriteAtlas';
import type { TournamentCareerState } from '../../lib/campaigns/tournament/tournamentCareerStore';
import {
  getPf2eLevelDc,
  type PaddockSkillKey,
} from '../../lib/campaigns/tournament/tournamentPaddockData';
import {
  getLiveRivalView,
  getPcPaddockModifier,
  getTotalScoutingBonus,
  runSkillScoutingAction,
  type PaddockRollSummary,
} from '../../lib/campaigns/tournament/tournamentPaddockEngine';
import { TournamentCrestBadge } from './SideCampaignArtFrame';

interface TournamentScoutingPanelProps {
  career: TournamentCareerState;
  onUpdateCareer: (next: TournamentCareerState, notice: string) => void;
}

const SCOUT_SKILLS: readonly PaddockSkillKey[] = ['society', 'perception', 'stealth', 'deception'];

function titleize(id: string): string {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const CaptainPortrait: React.FC<{ memberId: string; name: string }> = ({ memberId, name }) => {
  const spriteUrl = useTournamentRivalSprite(memberId);
  if (!spriteUrl) {
    return (
      <div className="w-20 h-28 shrink-0 rounded border border-white/10 bg-[#151A24] flex items-center justify-center text-[11px] text-[#9CA3AF]">
        {name.split(' ')[0]}
      </div>
    );
  }
  return (
    <div className="w-20 h-28 shrink-0 rounded border border-[#D4A24C]/30 bg-gradient-to-b from-[#1D2433] to-[#0B0E14] p-1 flex items-end justify-center overflow-hidden">
      <img
        src={spriteUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain object-bottom"
      />
    </div>
  );
};

export const TournamentScoutingPanel: React.FC<TournamentScoutingPanelProps> = ({
  career,
  onUpdateCareer,
}) => {
  const activeRegion = useMemo(
    () => regionsRaw.find((r) => r.id === career.activeRegionId) ?? regionsRaw[0],
    [career.activeRegionId],
  );
  const featuredIds = useMemo(() => new Set(activeRegion.featuredTeamIds ?? []), [activeRegion]);

  const orderedRivals = useMemo(() => {
    const featured = rivalsRaw.filter((r) => featuredIds.has(r.id));
    const others = rivalsRaw.filter((r) => !featuredIds.has(r.id));
    return [...featured, ...others];
  }, [featuredIds]);

  const [selectedRivalId, setSelectedRivalId] = useState<string>(
    orderedRivals[0]?.id ?? rivalsRaw[0].id,
  );
  const [selectedPcId, setSelectedPcId] = useState<string>(career.party[0]?.id ?? '');
  const [selectedSkill, setSelectedSkill] = useState<PaddockSkillKey>('society');
  const [lastRoll, setLastRoll] = useState<PaddockRollSummary | null>(null);

  const selectedRival =
    rivalsRaw.find((r) => r.id === selectedRivalId) ?? orderedRivals[0] ?? rivalsRaw[0];
  const activePc = career.party.find((p) => p.id === selectedPcId) ?? career.party[0];
  const levelDc = getPf2eLevelDc(career.squadLevel);
  const slots = career.paddockState.downtimeSlotsRemaining;
  const scoutBonus = getTotalScoutingBonus(career);

  const rivalView = useMemo(
    () => getLiveRivalView(career, selectedRival.id),
    [career, selectedRival.id],
  );
  const visible = rivalView.visible;

  const handleRollScouting = () => {
    if (!activePc) return;
    const res = runSkillScoutingAction(career, {
      rivalId: selectedRival.id,
      pcId: activePc.id,
      skill: selectedSkill,
    });
    if (res.roll) setLastRoll(res.roll);
    if (res.ok && res.roll) {
      const msg =
        res.roll.degree === 'critical-success'
          ? `Critical Success (${res.roll.total} vs DC ${res.roll.dc}): Unlocked Counterplay and cleared rumors on ${selectedRival.name}.`
          : res.roll.degree === 'success'
            ? `Success (${res.roll.total} vs DC ${res.roll.dc}): Uncovered a verified tactic on ${selectedRival.name}.`
            : res.roll.degree === 'critical-failure'
              ? `Critical Failure (${res.roll.total} vs DC ${res.roll.dc}): ${activePc.name} brought back an unverified paddock rumor.`
              : `Failure (${res.roll.total} vs DC ${res.roll.dc}): ${selectedRival.name} masked their warm-up drills.`;
      onUpdateCareer(res.state, msg);
    } else if (res.reason) {
      onUpdateCareer(career, res.reason);
    }
  };

  return (
    <div className="space-y-5">
      {/* Rival Squad Selector */}
      <div className="flex flex-wrap gap-1.5">
        {orderedRivals.map((r) => {
          const isFeatured = featuredIds.has(r.id);
          const isSelected = r.id === selectedRival.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRivalId(r.id)}
              className={`px-3 py-1.5 rounded border text-xs transition-colors whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-semibold'
                  : 'border-white/10 bg-[#0F131B] text-[#CBD5E1] hover:border-white/25'
              }`}
            >
              {r.name}
              {isFeatured ? ' *' : ''}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: PF2e Skill-Check Scouting Console */}
        <section className="lg:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-4">
          <div className="flex items-center gap-3 border-b border-white/10 pb-3">
            <TournamentCrestBadge teamId={selectedRival.id} teamName={selectedRival.name} size="md" />
            <div className="min-w-0">
              <p className="text-xs text-[#D4A24C]">
                {featuredIds.has(selectedRival.id) ? 'Featured at Active Stop' : 'World Tour Rival'} ·{' '}
                Stage: {titleize(rivalView.rivalryTier)}
              </p>
              <h3 className="text-base font-display font-semibold text-[#F3F4F6] truncate">
                {selectedRival.name}
              </h3>
              {visible && (
                <p className="text-xs text-[#9CA3AF] tabular-nums">
                  Record: {visible.headToHead.wins}W–{visible.headToHead.losses}L–{visible.headToHead.draws}D ·
                  Heat {visible.rivalryHeat}/10
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <p className="text-[#CBD5E1] leading-relaxed">
              Assign a squad member to scout {selectedRival.name} against PF2e Level {career.squadLevel} DC{' '}
              <span className="font-semibold text-[#F3F4F6] tabular-nums">{levelDc}</span>. Success reveals a
              verified tactic; Critical Failure plants an unverified false lead until cleared by a live bout or
              Critical Success.
            </p>
            {scoutBonus > 0 && (
              <p className="text-[#52C28E] tabular-nums">
                Active Scouting Circumstance Bonus: +{scoutBonus} (Coach / Sponsor / Press)
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[#9CA3AF] block">Scout Assigned</span>
                <select
                  value={activePc?.id ?? ''}
                  onChange={(e) => setSelectedPcId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6]"
                >
                  {career.party.map((pc) => (
                    <option key={pc.id} value={pc.id}>
                      {pc.name} (+{getPcPaddockModifier(pc, selectedSkill) + scoutBonus})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[#9CA3AF] block">Scouting Skill</span>
                <select
                  value={selectedSkill}
                  onChange={(e) => setSelectedSkill(e.target.value as PaddockSkillKey)}
                  className="w-full px-2.5 py-2 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6]"
                >
                  {SCOUT_SKILLS.map((sk) => (
                    <option key={sk} value={sk}>
                      {titleize(sk)} ({activePc ? `+${getPcPaddockModifier(activePc, sk) + scoutBonus}` : '+0'})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="button"
              disabled={slots < 1}
              onClick={handleRollScouting}
              className="w-full px-4 py-2 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-xs font-semibold text-[#F8FAFC] hover:bg-[#D4A24C]/35 disabled:opacity-45 whitespace-nowrap"
            >
              Roll Scouting Check (1 Slot · {slots} left{scoutBonus > 0 ? ` · +${scoutBonus} bonus` : ''})
            </button>

            {lastRoll && (
              <p className="text-xs text-[#F5D38E] tabular-nums border-t border-white/10 pt-2">
                {lastRoll.pcName} ({titleize(lastRoll.skill)}): d20({lastRoll.d20}) + {lastRoll.modifier} ={' '}
                {lastRoll.total} vs DC {lastRoll.dc} · {titleize(lastRoll.degree)}
              </p>
            )}
          </div>
        </section>

        {/* Right: Fog-of-War Dossier + Unlocked Rival Story Arc Beat */}
        <section className="lg:col-span-7 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-4">
          <div className="flex items-start gap-3.5 border-b border-white/10 pb-3">
            {rivalView.arcBeat && (
              <CaptainPortrait
                memberId={rivalView.arcBeat.captainMemberId}
                name={selectedRival.members[0]?.name ?? selectedRival.name}
              />
            )}
            <div className="min-w-0 space-y-1.5">
              <p className="text-xs text-[#D4A24C]">
                Rival Story Arc · {titleize(rivalView.arcBeat?.beatKey ?? 'first-meeting')}
              </p>
              <p className="text-sm text-[#F3F4F6] italic leading-relaxed">
                {rivalView.arcBeat?.quote ?? visible?.pressCallout}
              </p>
              {rivalView.arcBeat?.paddockNote && (
                <p className="text-xs text-[#9CA3AF] leading-relaxed">{rivalView.arcBeat.paddockNote}</p>
              )}
            </div>
          </div>

          {/* Fog-of-War Verified Facts vs Hidden Slots */}
          <div className="space-y-2 text-xs">
            <p className="font-semibold text-[#F3F4F6] tabular-nums">
              Verified Tactical Intel ({visible?.revealedFacts.length ?? 0}/
              {(visible?.revealedFacts.length ?? 0) + (visible?.unknownFactCount ?? 0)} uncovered)
            </p>
            {visible && visible.revealedFacts.length > 0 ? (
              <ul className="space-y-1.5 text-[#CBD5E1]">
                {visible.revealedFacts.map((f: { id: string; summary: string }) => (
                  <li key={f.id} className="leading-snug">
                    - {f.summary}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[#9CA3AF]">
                No verified intel logged yet. Roll a Scouting Check or face {selectedRival.name} in the ring.
              </p>
            )}
            {visible && visible.unknownFactCount > 0 && (
              <p className="text-[#64748B] tabular-nums">
                {visible.unknownFactCount} tactic(s) still unscouted.
              </p>
            )}
          </div>

          {/* Counterplay Unlock */}
          <div className="border-t border-white/10 pt-3 text-xs space-y-1">
            <p className="font-semibold text-[#F3F4F6]">Corner Counterplay Plan</p>
            {visible?.counterplayNote ? (
              <p className="text-[#52C28E] leading-relaxed">{visible.counterplayNote}</p>
            ) : (
              <p className="text-[#9CA3AF]">
                Locked — uncover at least 2 verified tactics (or score a Critical Success scouting) to unlock
                Coach Bramwell’s counterplay plan.
              </p>
            )}
          </div>

          {/* Unverified Rumors / False Leads */}
          {visible && visible.unverifiedRumors.length > 0 && (
            <div className="border-t border-white/10 pt-3 text-xs space-y-1">
              <p className="font-semibold text-[#F59E0B]">Unverified Paddock Rumors (Treat With Caution)</p>
              <ul className="space-y-1 text-[#FCD34D]">
                {visible.unverifiedRumors.map((r: { id: string; text: string }) => (
                  <li key={r.id}>- {r.text}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
