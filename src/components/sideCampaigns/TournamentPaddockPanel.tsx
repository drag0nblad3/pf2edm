import React, { useMemo, useState } from 'react';
import dossiersRaw from '../../data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json';
import rivalsRaw from '../../data/campaigns/fightin-round-the-world/rivals.json';
import type { TournamentCareerState } from '../../lib/campaigns/tournament/tournamentCareerStore';
import { sponsorDisplayName } from '../../lib/campaigns/tournament/tournamentPaddockData';
import {
  FOCUSED_TRAINING_DRILLS,
  PRESS_STANCE_EFFECTS,
  SPONSOR_CONTRACT_RULES,
  getCornerCoachById,
  type TrainingDrillId,
} from '../../lib/campaigns/tournament/tournamentCoachingAndContracts';
import {
  CORNER_COACH,
  getPf2eLevelDc,
  type PaddockSkillKey,
} from '../../lib/campaigns/tournament/tournamentPaddockData';
import {
  getLiveCareerChronicles,
  getPcPaddockModifier,
  resolveActivePressConference,
  resolveActiveStoryChapter,
  resolveActiveTravelInterlude,
  runCitySignatureHook,
  runFocusedTrainingDrill,
  selectOrHireCornerCoach,
  type PaddockRollSummary,
} from '../../lib/campaigns/tournament/tournamentPaddockEngine';
import { TournamentCoachingSection } from './TournamentCoachingSection';
import { TournamentPressIcon, TournamentStoryActPlate } from './SideCampaignExpansionArtFrames';

interface TournamentPaddockPanelProps {
  career: TournamentCareerState;
  onUpdateCareer: (next: TournamentCareerState, notice: string) => void;
}

function titleize(id: string): string {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const TournamentPaddockPanel: React.FC<TournamentPaddockPanelProps> = ({
  career,
  onUpdateCareer,
}) => {
  const chronicles = useMemo(() => getLiveCareerChronicles(career), [career]);
  const [selectedPcId, setSelectedPcId] = useState<string>(career.party[0]?.id ?? '');
  const [selectedSkill, setSelectedSkill] = useState<PaddockSkillKey>(
    chronicles.activeCityHook.allowedSkills[0] ?? 'society',
  );
  const [calloutRivalId, setCalloutRivalId] = useState<string>(rivalsRaw[0]?.id ?? '');
  const [lastRoll, setLastRoll] = useState<PaddockRollSummary | null>(null);

  const effectiveSkill: PaddockSkillKey = chronicles.activeCityHook.allowedSkills.includes(selectedSkill)
    ? selectedSkill
    : chronicles.activeCityHook.allowedSkills[0];
  const activePc = career.party.find((p) => p.id === selectedPcId) ?? career.party[0];
  const levelDc = getPf2eLevelDc(career.squadLevel);
  const stopBoutCount = career.settledMatches.filter((m) => m.regionId === career.activeRegionId).length;
  const slots = career.paddockState.downtimeSlotsRemaining;
  const activeDiscount = career.paddockState.shopDiscountPercentByRegion[career.activeRegionId] ?? 0;

  const handleStoryChoice = (choiceId: string) => {
    const res = resolveActiveStoryChapter(career, choiceId);
    if (res.ok) onUpdateCareer(res.state, res.outcomeText ?? 'Story chapter resolved.');
    else if (res.reason) onUpdateCareer(career, res.reason);
  };

  const handleCityHook = () => {
    if (!activePc) return;
    const res = runCitySignatureHook(career, {
      pcId: activePc.id,
      skill: effectiveSkill,
    });
    if (res.roll) setLastRoll(res.roll);
    if (res.ok) {
      const r = res.roll!;
      onUpdateCareer(
        res.state,
        `${chronicles.activeCityHook.title}: ${r.pcName} rolled ${r.d20} + ${r.modifier} = ${r.total} vs DC ${r.dc} (${titleize(r.degree)}).`,
      );
    } else if (res.reason) {
      onUpdateCareer(career, res.reason);
    }
  };

  const handleInterlude = (choiceId: string) => {
    const res = resolveActiveTravelInterlude(career, choiceId);
    if (res.ok) onUpdateCareer(res.state, 'Travel interlude completed (-1 Downtime Slot).');
    else if (res.reason) onUpdateCareer(career, res.reason);
  };

  const pressSlotCost = career.paddockState.activeCoachId === 'coach-sola' ? 0 : 1;

  const handlePress = (stanceId: string) => {
    const res = resolveActivePressConference(
      career,
      stanceId,
      stanceId === 'bold-callout' ? calloutRivalId : undefined,
    );
    if (res.ok) {
      const breachMsg =
        res.breachedSponsors && res.breachedSponsors.length > 0
          ? ` WARNING: Breached ${res.breachedSponsors.map(titleize).join(', ')}!`
          : '';
      onUpdateCareer(
        res.state,
        `${res.broadsheet}: "${res.headline}" (${pressSlotCost === 0 ? '0 Slots · Coach Sola' : '-1 Downtime Slot'}).${breachMsg}`,
      );
    } else if (res.reason) {
      onUpdateCareer(career, res.reason);
    }
  };

  const handleSelectCoach = (coachId: string) => {
    const res = selectOrHireCornerCoach(career, coachId);
    if (res.ok) {
      const coach = getCornerCoachById(coachId);
      onUpdateCareer(res.state, `Corner Coach active: ${coach.name} (${coach.specialty}).`);
    } else if (res.reason) {
      onUpdateCareer(career, res.reason);
    }
  };

  const handleRunDrill = (drillId: TrainingDrillId) => {
    const res = runFocusedTrainingDrill(career, drillId);
    if (res.ok) {
      const drill = FOCUSED_TRAINING_DRILLS.find((d) => d.id === drillId);
      onUpdateCareer(res.state, `Pre-bout drill ready: ${drill?.title ?? drillId} (-1 Downtime Slot).`);
    } else if (res.reason) {
      onUpdateCareer(career, res.reason);
    }
  };

  const integrityTone =
    career.paddockState.leagueIntegrity >= 3
      ? 'Clean-Ring Reformers'
      : career.paddockState.leagueIntegrity <= -3
        ? 'Syndicate Pragmatists'
        : 'Unaligned Contenders';

  return (
    <div className="space-y-6">
      {/* Overarching Campaign Storyline: The Gilded Ledger Conspiracy */}
      <section className="rounded-lg border border-[#D4A24C]/40 bg-[#0F131B] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-start gap-4 border-b border-white/10 pb-3">
          <TournamentStoryActPlate
            actNumber={chronicles.activeStory.actNumber}
            chapterTitle={chronicles.activeStory.chapterTitle}
          />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-[#D4A24C]">
                  Act {chronicles.activeStory.actNumber} · The Gilded Ledger Storyline · {CORNER_COACH.name}
                </p>
                <h3 className="text-lg font-display font-semibold text-[#F3F4F6] mt-0.5">
                  {chronicles.activeStory.chapterTitle}
                </h3>
              </div>
              <p className="text-xs text-[#CBD5E1] tabular-nums">
                Evidence Clues: {career.paddockState.ledgerClues} / 10 · Standing: {integrityTone} (
                {career.paddockState.leagueIntegrity >= 0 ? `+${career.paddockState.leagueIntegrity}` : career.paddockState.leagueIntegrity})
              </p>
            </div>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">{chronicles.activeStory.briefing}</p>
          </div>
        </div>

        {chronicles.storyCompleted ? (
          <p className="text-xs text-[#52C28E]">
            Chapter resolved:{' '}
            {
              chronicles.activeStory.choices.find(
                (c) => c.id === career.paddockState.storyChoicesByRegion[chronicles.activeStory.regionId],
              )?.outcomeText
            }
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
            {chronicles.activeStory.choices.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleStoryChoice(ch.id)}
                className="text-left rounded-lg border border-white/15 bg-[#151A24] p-3 hover:border-[#D4A24C] transition-colors space-y-1.5"
              >
                <p className="text-xs font-semibold text-[#F3F4F6] leading-snug">{ch.label}</p>
                <p className="text-[11px] text-[#9CA3AF] tabular-nums">
                  {[
                    ch.cluesGained > 0 ? `+${ch.cluesGained} Clue` : null,
                    ch.integrityDelta !== 0
                      ? `${ch.integrityDelta > 0 ? '+' : ''}${ch.integrityDelta} Integrity`
                      : null,
                    ch.hypeDelta !== 0 ? `${ch.hypeDelta > 0 ? '+' : ''}${ch.hypeDelta} Hype` : null,
                    ch.purseDeltaCp > 0 ? `+${(ch.purseDeltaCp / 100).toFixed(0)} gp` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Story choice'}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Corner Coach Roster & Next-Bout Focused Training Drills */}
      <TournamentCoachingSection
        career={career}
        slots={slots}
        onSelectCoach={handleSelectCoach}
        onRunDrill={handleRunDrill}
      />

      {/* City Signature Activity + Travel Interlude */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
          <div className="border-b border-white/10 pb-2.5">
            <p className="text-xs text-[#D4A24C]">
              City Paddock Activity · {chronicles.activeCityHook.venue} · Cost: 1 Downtime Slot
            </p>
            <h3 className="text-base font-display font-semibold text-[#F3F4F6] mt-0.5">
              {chronicles.activeCityHook.title}
            </h3>
          </div>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">{chronicles.activeCityHook.summary}</p>
          {activeDiscount > 0 && (
            <p className="text-xs text-[#52C28E] tabular-nums">
              Active Outfitter Voucher: {activeDiscount}% off gear at this stop.
            </p>
          )}

          {chronicles.cityHookCompleted ? (
            <p className="text-xs text-[#52C28E]">Completed for this stop.</p>
          ) : (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <label className="space-y-1">
                  <span className="text-[#9CA3AF] block">Assign Squad Member</span>
                  <select
                    value={activePc?.id ?? ''}
                    onChange={(e) => setSelectedPcId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6]"
                  >
                    {career.party.map((pc) => (
                      <option key={pc.id} value={pc.id}>
                        {pc.name} ({titleize(effectiveSkill)} +{getPcPaddockModifier(pc, effectiveSkill)})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[#9CA3AF] block">PF2e Skill Check (DC {levelDc})</span>
                  <select
                    value={effectiveSkill}
                    onChange={(e) => setSelectedSkill(e.target.value as PaddockSkillKey)}
                    className="w-full px-2.5 py-2 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6]"
                  >
                    {chronicles.activeCityHook.allowedSkills.map((sk) => (
                      <option key={sk} value={sk}>
                        {titleize(sk)} (
                        {activePc ? `+${getPcPaddockModifier(activePc, sk)}` : '+0'})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <button
                type="button"
                disabled={slots < 1}
                onClick={handleCityHook}
                className="px-4 py-2 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-xs font-semibold text-[#F8FAFC] hover:bg-[#D4A24C]/30 disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                Roll City Activity Check (1 Slot)
              </button>
            </div>
          )}

          {lastRoll && (
            <p className="text-xs text-[#CBD5E1] tabular-nums border-t border-white/10 pt-2">
              Last Roll: {lastRoll.pcName} · {titleize(lastRoll.skill)} d20({lastRoll.d20}) +{' '}
              {lastRoll.modifier} = {lastRoll.total} vs DC {lastRoll.dc} · {titleize(lastRoll.degree)}
            </p>
          )}
        </section>

        <section className="rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
          <div className="border-b border-white/10 pb-2.5">
            <p className="text-xs text-[#D4A24C]">
              Regional Interlude · {chronicles.activeInterlude?.setting ?? 'Circuit Paddock'} · Cost: 1 Slot
            </p>
            <h3 className="text-base font-display font-semibold text-[#F3F4F6] mt-0.5">
              {chronicles.activeInterlude?.title ?? 'Paddock Interlude'}
            </h3>
          </div>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            {chronicles.activeInterlude?.summary}
          </p>

          {chronicles.interludeCompleted ? (
            <p className="text-xs text-[#52C28E]">Travel interlude logged in your Tour Chronicle.</p>
          ) : (
            <div className="space-y-2 pt-1">
              {chronicles.activeInterlude?.choices.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  disabled={slots < 1}
                  onClick={() => handleInterlude(ch.id)}
                  className="w-full text-left rounded border border-white/15 bg-[#151A24] px-3 py-2 hover:border-[#D4A24C] disabled:opacity-45 transition-colors space-y-0.5"
                >
                  <p className="text-xs font-medium text-[#F3F4F6]">{ch.label}</p>
                  <p className="text-[11px] text-[#9CA3AF] tabular-nums">
                    {[
                      ch.crowdHypeDelta ? `+${ch.crowdHypeDelta} Crowd Hype` : null,
                      ch.scoutRivalId ? `Intel Lead: ${titleize(ch.scoutRivalId)}` : null,
                      ch.sponsorGoodwillId ? `Goodwill: ${titleize(ch.sponsorGoodwillId)}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Post-Bout Press Conference + Broadsheet Archive + Recent Paddock Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-2.5">
            <div>
              <p className="text-xs text-[#D4A24C]">
                Post-Bout Press Conference · {chronicles.activePress?.broadsheet} · Cost:{' '}
                {pressSlotCost === 0 ? '0 Slots (Coach Sola)' : '1 Slot'}
              </p>
              <h3 className="text-base font-display font-semibold text-[#F3F4F6] mt-0.5">
                {chronicles.activePress?.venue}
              </h3>
            </div>
            <span className="text-xs text-[#9CA3AF] tabular-nums">
              {stopBoutCount >= 1 ? 'Press Ready' : 'Fight 1 Bout to Unlock'}
            </span>
          </div>

          <p className="text-xs text-[#CBD5E1] italic leading-relaxed">
            {chronicles.activePress?.prompt}
          </p>

          {chronicles.pressCompleted ? (
            <p className="text-xs text-[#52C28E]">
              Published in {chronicles.activePress?.broadsheet}: &ldquo;
              {chronicles.broadsheetArchive.find((b: { regionId: string }) => b.regionId === career.activeRegionId)?.headline}
              &rdquo;
            </p>
          ) : (
            <div className="space-y-3">
              <label className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                <span>Callout Rival Target (for Bold Callout Grudge Match):</span>
                <select
                  value={calloutRivalId}
                  onChange={(e) => setCalloutRivalId(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6]"
                >
                  {rivalsRaw.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {chronicles.pressStances.map((st) => {
                  const fx = PRESS_STANCE_EFFECTS[st.id];
                  const breachingNames = career.metaState.activeSponsorIds
                    .filter((sid) => SPONSOR_CONTRACT_RULES[sid]?.forbiddenPressStance === st.id)
                    .map(
                      (sid) =>
                        sponsorDisplayName(sid),
                    );
                  return (
                    <button
                      key={st.id}
                      type="button"
                      disabled={stopBoutCount < 1 || slots < pressSlotCost}
                      onClick={() => handlePress(st.id)}
                      className={`text-left rounded border px-3 py-2 disabled:opacity-45 transition-colors flex items-start gap-2.5 ${
                        breachingNames.length > 0
                          ? 'border-[#F87171]/60 bg-[#151A24] hover:border-[#F87171]'
                          : 'border-white/15 bg-[#151A24] hover:border-[#D4A24C]'
                      }`}
                    >
                      <TournamentPressIcon stanceId={st.id} label={st.label} />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs font-semibold text-[#F3F4F6]">{st.label}</p>
                        {fx && (
                          <p className="text-[11px] text-[#CBD5E1] leading-snug">{fx.mechanicalSummary}</p>
                        )}
                        {breachingNames.length > 0 && (
                          <p className="text-[11px] font-medium text-[#F87171]">
                            Warning: Breaches {breachingNames.join(', ')} for this stop
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
          <p className="text-xs font-semibold text-[#F3F4F6] border-b border-white/10 pb-2">
            Broadsheet Wire &amp; Paddock Log
          </p>
          {chronicles.broadsheetArchive.length > 0 && (
            <div className="space-y-1.5 pb-2 border-b border-white/10">
              {chronicles.broadsheetArchive
                .slice(-3)
                .reverse()
                .map((b: { regionId: string; broadsheet: string; headline: string }) => (
                  <p key={b.regionId} className="text-xs text-[#F5D38E] leading-snug">
                    {b.broadsheet}: {b.headline}
                  </p>
                ))}
            </div>
          )}
          <ul className="space-y-1.5 text-xs text-[#9CA3AF]">
            {career.paddockState.recentLog.slice(0, 6).map((line, idx) => (
              <li key={`${idx}-${line.slice(0, 20)}`} className="leading-snug">
                {line}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
