import React, { useEffect, useMemo, useState } from 'react';
import regionsRaw from '../../data/campaigns/fightin-round-the-world/regions.json';
import {
  completeRegionalStop,
  createTournamentCareerState,
  deserializeTournamentCareer,
  getCareerSummary,
  recordTournamentMatchSettlement,
  selectCareerStop,
  serializeTournamentCareer,
  TOURNAMENT_CAREER_STORAGE_KEY,
  type TournamentCareerState,
} from '../../lib/campaigns/tournament/tournamentCareerStore';
import {
  compileTournamentEncounter,
  hydrateEncounterRivalPortraits,
  type AuthoredTournamentMatchSummary,
} from '../../lib/campaigns/tournament/tournamentEncounterCompiler';
import { getCornerCoachById } from '../../lib/campaigns/tournament/tournamentCoachingAndContracts';
import {
  applyWearEntryHpCap,
  buildPostMatchBoxScore,
  buildTaleOfTheTape,
  getBoutWearProfile,
  type PostMatchBoxScore,
  type TaleOfTheTapeBriefing,
} from '../../lib/campaigns/tournament/tournamentMatchdayEngine';
import {
  getMaxDowntimeSlotsForState,
  performDowntimeRecovery,
} from '../../lib/campaigns/tournament/tournamentPaddockEngine';
import {
  advanceBilateralRound,
  applyRelicDepositReceipt,
  applyTerritoryRoundSnapshot,
  createBilateralMatchTracker,
  recordBilateralScoreEvent,
  settleTournamentMatch,
  type TournamentMatchOutcomeKind,
} from '../../lib/campaigns/tournament/tournamentSettlement';
import {
  clearSideCampaignSlot,
  getActiveSideSlot,
  readSideCampaignSlotRaw,
  setActiveSideSlot,
  writeSideCampaignSlotRaw,
  type SaveSlotId,
} from '../../lib/campaigns/sideCampaignSaveManager';
import { playSideCampaignSfx } from '../../lib/campaigns/sideCampaignSfx';
import type { CombatCompletionPayload } from '../../lib/rules/integration/encounterSettlement';
import { SideCampaignSaveBar } from './SideCampaignSaveBar';
import { TournamentBoutCardsSection } from './TournamentBoutCardsSection';
import { TournamentLiveBoutRunner, type ActiveLiveBout } from './TournamentLiveBoutRunner';
import { PostMatchBoxScoreModal, TaleOfTheTapeModal } from './TournamentMatchdayModals';
import { TournamentOutfitterPanel } from './TournamentOutfitterPanel';
import { TournamentPaddockPanel } from './TournamentPaddockPanel';
import { TournamentMysteriesPanel } from './TournamentMysteriesPanel';
import { TournamentScoutingPanel } from './TournamentScoutingPanel';

type CareerHubTab = 'bouts' | 'paddock' | 'scouting' | 'outfitter' | 'mysteries';

function titleize(id: string): string {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function loadCareerForSlot(slotId: SaveSlotId): TournamentCareerState {
  const raw = readSideCampaignSlotRaw('tournament', slotId, TOURNAMENT_CAREER_STORAGE_KEY);
  return (raw && deserializeTournamentCareer(raw)) || createTournamentCareerState();
}

export const TournamentLivePlayDeck: React.FC = () => {
  const [activeSlot, setActiveSlot] = useState<SaveSlotId>(() => getActiveSideSlot('tournament'));
  const [career, setCareer] = useState<TournamentCareerState>(() => loadCareerForSlot(getActiveSideSlot('tournament')));
  const [activeTab, setActiveTab] = useState<CareerHubTab>('bouts');
  const [previewBriefing, setPreviewBriefing] = useState<TaleOfTheTapeBriefing | null>(null);
  const [lastBoxScore, setLastBoxScore] = useState<PostMatchBoxScore | null>(null);
  const [activeBout, setActiveBout] = useState<ActiveLiveBout | null>(null);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const summary = useMemo(() => getCareerSummary(career), [career]);
  const wear = useMemo(() => getBoutWearProfile(career), [career]);
  const slotsLeft = career.paddockState.downtimeSlotsRemaining;
  const maxSlots = getMaxDowntimeSlotsForState(career);
  const activeCoach = getCornerCoachById(career.paddockState.activeCoachId);
  const overnightSlotCost = career.paddockState.activeCoachId === 'coach-korrin' ? 1 : 2;

  useEffect(() => {
    const alertText =
      wear.tier >= 3 ? 'Squad Battered — rest before next bout' : career.paddockState.grudgeTargetRivalId ? 'Active Grudge Match' : null;
    writeSideCampaignSlotRaw(
      'tournament',
      activeSlot,
      serializeTournamentCareer(career),
      {
        summary: `Lv ${career.squadLevel} · ${summary.activeRegion.title} · #${summary.playerSeed} · ${summary.purseGp} gp`,
        alertText,
      },
      TOURNAMENT_CAREER_STORAGE_KEY,
    );
  }, [career, activeSlot, summary.activeRegion.title, summary.playerSeed, summary.purseGp, wear.tier]);

  const handleSelectSlot = (slotId: SaveSlotId) => {
    setActiveSideSlot('tournament', slotId);
    setActiveSlot(slotId);
    setCareer(loadCareerForSlot(slotId));
    setPreviewBriefing(null);
    setLastBoxScore(null);
    setActiveBout(null);
    setStatusMessage(`Loaded ${slotId.replace('-', ' ').toUpperCase()}.`);
  };

  const handleUpdateCareer = (next: TournamentCareerState, notice: string) => {
    setCareer(next);
    setStatusMessage(notice);
  };

  const handleOpenTaleOfTheTape = (match: AuthoredTournamentMatchSummary) => {
    setLastBoxScore(null);
    setPreviewBriefing(buildTaleOfTheTape(career, match));
    playSideCampaignSfx('scoutPing');
  };

  const handleLaunchMatch = async (match: AuthoredTournamentMatchSummary) => {
    setLaunchingId(match.matchId);
    setStatusMessage(null);
    try {
      const compiled = compileTournamentEncounter(match.regionId, match.matchId);
      const hydrated = await hydrateEncounterRivalPortraits(compiled);
      const tracker = createBilateralMatchTracker({
        format: match.format,
        playerTeamId: 'player',
        opponentTeamId: match.rivalTeamId ?? 'opponent',
      });
      const entryParty = applyWearEntryHpCap(career.party, wear);
      if (entryParty !== career.party) {
        setCareer((prev) => ({ ...prev, party: entryParty }));
      }
      setPreviewBriefing(null);
      playSideCampaignSfx('arenaBell');
      setActiveBout({ match, encounter: hydrated, tracker, eventSeq: 1 });
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to launch bout.');
    } finally {
      setLaunchingId(null);
    }
  };

  const commitSettlement = (
    bout: ActiveLiveBout,
    opts: {
      combatPayload?: CombatCompletionPayload | null;
      explicitOutcome?: {
        outcome: TournamentMatchOutcomeKind;
        note?: string;
      };
    },
  ) => {
    const receiptId = `bout:${bout.match.regionId}:${bout.match.matchId}:${career.settledMatches.length + 1}`;
    const receipt = settleTournamentMatch({
      receiptId,
      regionId: bout.match.regionId,
      matchId: bout.match.matchId,
      format: bout.match.format,
      rivalTeamId: bout.match.rivalTeamId,
      tracker: bout.tracker,
      combatPayload: opts.combatPayload,
      explicitOutcome: opts.explicitOutcome,
      nonlethalRingRule: true,
    });
    const prevPurse = career.purseCp;
    const res = recordTournamentMatchSettlement(career, receipt, opts.combatPayload);
    const basePurseCp = Math.max(0, Math.min(res.creditedCp, res.state.purseCp - prevPurse));
    setCareer(res.state);
    setActiveBout(null);
    setLastBoxScore(
      buildPostMatchBoxScore({
        beforeState: career,
        afterState: res.state,
        match: bout.match,
        receipt,
        totalCreditedCp: res.creditedCp,
        basePurseCp,
      }),
    );
    playSideCampaignSfx(receipt.outcome === 'win' ? 'crowdSwell' : 'receiptStamp');
    setStatusMessage(
      `${receipt.summary} Earned +${(res.creditedCp / 100).toFixed(2)} gp and +1 Downtime Slot.`,
    );
  };

  const handleScorePoint = (side: 'player' | 'opponent') => {
    if (!activeBout) return;
    const { tracker, eventSeq } = activeBout;
    let next = tracker;
    if (tracker.format === 'territory') {
      next = applyTerritoryRoundSnapshot(tracker, tracker.round, [
        { zoneId: 'zone-north', eligibleTeamIds: side === 'player' ? [tracker.playerTeamId] : [tracker.opponentTeamId] },
        { zoneId: 'zone-center', eligibleTeamIds: [tracker.playerTeamId, tracker.opponentTeamId] },
        { zoneId: 'zone-south', eligibleTeamIds: [] },
      ]);
    } else if (tracker.format === 'relic-scramble') {
      const securedIds = new Set((tracker.relicState?.deposits ?? []).map((d: { relicId: string }) => d.relicId));
      const nextRelicId = (tracker.relicState?.relicIds ?? []).find((id: string) => !securedIds.has(id));
      if (nextRelicId) {
        next = applyRelicDepositReceipt(tracker, {
          receiptId: `relic-ui-${eventSeq}`,
          relicId: nextRelicId,
          teamId: side === 'player' ? tracker.playerTeamId : tracker.opponentTeamId,
          round: tracker.round,
        });
      }
    } else {
      next = recordBilateralScoreEvent(tracker, {
        eventId: `score-ui-${eventSeq}`,
        side,
        delta: tracker.format === 'siege' ? 20 : 1,
        siegeDamage: 20,
      });
    }
    const updatedBout: ActiveLiveBout = { ...activeBout, tracker: next, eventSeq: eventSeq + 1 };
    if (next.outcome) {
      commitSettlement(updatedBout, {});
    } else {
      setActiveBout(updatedBout);
    }
  };

  const handleAdvanceObjectiveRound = () => {
    if (!activeBout) return;
    const next = advanceBilateralRound(activeBout.tracker);
    const updatedBout: ActiveLiveBout = { ...activeBout, tracker: next };
    if (next.outcome) {
      commitSettlement(updatedBout, {});
    } else {
      setActiveBout(updatedBout);
    }
  };

  const handleCompleteStop = () => {
    const res = completeRegionalStop(career);
    setCareer(res.state);
    setStatusMessage(
      `Finished ${summary.activeRegion.title} as ${titleize(res.placement)} (+${(res.purseBonusCp / 100).toFixed(2)} gp bonus). Advanced to ${titleize(res.nextRegionId)} (Lv ${res.state.squadLevel}, ${res.state.paddockState.downtimeSlotsRemaining} Downtime Slots).`,
    );
  };

  const handleDowntimeRecovery = (kind: 'short' | 'overnight') => {
    const res = performDowntimeRecovery(career, kind);
    if (res.ok) {
      setCareer(res.state);
      setStatusMessage(
        kind === 'overnight'
          ? `Overnight Rest completed (-${overnightSlotCost} ${overnightSlotCost === 1 ? 'Slot' : 'Slots'}): Full HP, Focus, and Shields restored.`
          : '10-Min Recovery completed (-1 Downtime Slot): Patched HP and restored Focus.',
      );
    } else if (res.reason) {
      setStatusMessage(res.reason);
    }
  };

  if (activeBout) {
    return (
      <TournamentLiveBoutRunner
        squadName={career.squadName}
        party={career.party}
        activeBout={activeBout}
        onScorePoint={handleScorePoint}
        onAdvanceRound={handleAdvanceObjectiveRound}
        onSettleExplicit={(outcome, note) =>
          commitSettlement(activeBout, { explicitOutcome: { outcome, note } })
        }
        onSettleCombat={(payload) => commitSettlement(activeBout, { combatPayload: payload })}
        onExit={() => setActiveBout(null)}
      />
    );
  }

  if (previewBriefing) {
    return (
      <TaleOfTheTapeModal
        squadName={career.squadName}
        party={career.party}
        briefing={previewBriefing}
        launching={launchingId === previewBriefing.match.matchId}
        onConfirmLaunch={() => void handleLaunchMatch(previewBriefing.match)}
        onCancel={() => setPreviewBriefing(null)}
      />
    );
  }

  const stopIndex = regionsRaw.findIndex((r) => r.id === summary.activeRegion.id) + 1;
  const recentDrama = (career.standingsState.dramaFeed ?? []).slice(-3).reverse();

  return (
    <section className="rounded-xl border border-[#D4A24C]/45 bg-[#151A24] p-5 space-y-5">
      {/* Career Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#D4A24C]">
            Playable Tournament Career · Real PF2e Tactical Combat &amp; Between-Match Paddock
          </p>
          <h2 className="text-2xl font-display font-bold text-[#F3F4F6]">
            {career.squadName} — Stop {stopIndex}: {summary.activeRegion.title}
          </h2>
          <p className="text-xs text-[#9CA3AF]">
            {summary.activeRegion.venue} · Levels {summary.activeRegion.entryLevel}–{summary.activeRegion.climaxLevel} · Local Sandbox Save
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Select Golarion Circuit Stop"
            value={career.activeRegionId}
            onChange={(e) => setCareer((prev) => selectCareerStop(prev, e.target.value))}
            className="px-2.5 py-1.5 rounded border border-white/15 bg-[#0F131B] text-[#F3F4F6]"
          >
            {regionsRaw.map((r, idx) => (
              <option key={r.id} value={r.id}>
                Stop {idx + 1}: {r.title} (Lv {r.entryLevel}–{r.climaxLevel})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={slotsLeft < 1}
            onClick={() => handleDowntimeRecovery('short')}
            className="px-3 py-1.5 rounded border border-[#52C28E]/60 bg-[#52C28E]/12 text-[#A7F3D0] hover:bg-[#52C28E]/20 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Short Recovery (1 Slot)
          </button>
          <button
            type="button"
            disabled={slotsLeft < overnightSlotCost}
            onClick={() => handleDowntimeRecovery('overnight')}
            className="px-3 py-1.5 rounded border border-white/15 bg-[#0F131B] text-[#CBD5E1] hover:border-[#D4A24C] disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Overnight Rest ({overnightSlotCost} {overnightSlotCost === 1 ? 'Slot' : 'Slots'})
          </button>
          <button
            type="button"
            onClick={handleCompleteStop}
            className="px-3 py-1.5 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-medium hover:bg-[#D4A24C]/30 whitespace-nowrap shrink-0"
          >
            Conclude Stop &amp; Advance
          </button>
        </div>
      </div>

      {/* Multi-Slot Save Manager & Audio Bar */}
      <SideCampaignSaveBar
        campaignId="tournament"
        activeSlot={activeSlot}
        legacyKey={TOURNAMENT_CAREER_STORAGE_KEY}
        onSelectSlot={handleSelectSlot}
        onExportJson={() => serializeTournamentCareer(career)}
        onImportJson={(raw) => {
          const parsed = deserializeTournamentCareer(raw);
          if (!parsed) return { ok: false, message: 'Invalid Tournament save JSON.' };
          setCareer(parsed);
          return { ok: true, message: 'Imported Tournament career save.' };
        }}
        onResetSlot={() => {
          clearSideCampaignSlot('tournament', activeSlot, TOURNAMENT_CAREER_STORAGE_KEY);
          setCareer(createTournamentCareerState());
          setLastBoxScore(null);
          setStatusMessage('Started a fresh Fightin\' \'Round the World career save.');
        }}
      />

      {lastBoxScore && (
        <PostMatchBoxScoreModal boxScore={lastBoxScore} onDismiss={() => setLastBoxScore(null)} />
      )}

      {/* Career KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
        {[
          ['Downtime Slots', `${slotsLeft} / ${maxSlots} left`],
          ['Squad Level', `Lv ${career.squadLevel}`],
          ['Circuit Rank', `#${summary.playerSeed} · ${summary.playerPoints} pts`],
          ['Purse Treasury', `${summary.purseGp} gp`],
          ['Crowd Hype', `${summary.crowdHype >= 0 ? `+${summary.crowdHype}` : summary.crowdHype} / 5`],
          ['Ledger Clues', `${career.paddockState.ledgerClues} / 10`],
        ].map(([label, val]) => (
          <div key={label} className="rounded-lg border border-white/10 bg-[#0F131B] px-3 py-2">
            <p className="text-[11px] text-[#9CA3AF]">{label}</p>
            <p className="text-sm font-semibold text-[#F3F4F6] tabular-nums mt-0.5">{val}</p>
          </div>
        ))}
      </div>

      {/* Active Corner Coach, Stamina Wear, Focused Drill & Grudge Summary Line */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#CBD5E1] tabular-nums">
        <span>
          <span className="text-[#9CA3AF]">Corner Coach:</span>{' '}
          <span className="font-medium text-[#F3F4F6]">{activeCoach.name}</span>
        </span>
        <span>
          <span className="text-[#9CA3AF]">Stamina:</span>{' '}
          <span className={wear.tier >= 3 ? 'font-medium text-[#F87171]' : wear.tier === 2 ? 'font-medium text-[#F59E0B]' : 'font-medium text-[#52C28E]'}>
            {wear.label} ({wear.tier}/3)
          </span>
        </span>
        <span>
          <span className="text-[#9CA3AF]">Next-Bout Drill:</span>{' '}
          <span className={career.paddockState.activeTrainingDrill ? 'font-medium text-[#52C28E]' : 'text-[#9CA3AF]'}>
            {career.paddockState.activeTrainingDrill?.title ?? 'None (Prep in Paddock)'}
          </span>
        </span>
        {career.paddockState.grudgeTargetRivalId && (
          <span className="text-[#F59E0B] font-medium">
            Grudge Match vs {titleize(career.paddockState.grudgeTargetRivalId)} (+
            {((250 * career.squadLevel) / 100).toFixed(2)} gp win bonus)
          </span>
        )}
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-[#D4A24C]/40 bg-[#D4A24C]/10 px-3.5 py-2 text-xs text-[#F5D38E]">
          {statusMessage}
        </div>
      )}

      {/* Segmented Between-Match Workspace Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 pb-3">
        {(
          [
            ['bouts', `Bout Card (${summary.completedStopMatchIds.size}/${summary.stopMatches.length})`],
            ['paddock', 'Paddock & Story'],
            ['scouting', 'Scouting & Rivals'],
            ['outfitter', `Outfitter & Sponsors (${summary.purseGp} gp)`],
            ['mysteries', `Syndicate Cases (${(career.solvedMysteryIds ?? []).length}/3)`],
          ] as const
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => setActiveTab(tabId)}
            className={`px-3.5 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tabId
                ? 'border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC]'
                : 'border-white/10 bg-[#0F131B] text-[#CBD5E1] hover:border-white/25'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Bout Card & Live Standings */}
      {activeTab === 'bouts' && (
        <TournamentBoutCardsSection
          career={career}
          stopMatches={summary.stopMatches}
          rankedStandings={summary.rankedStandings}
          recentDrama={recentDrama}
          launchingId={launchingId}
          onOpenTaleOfTheTape={handleOpenTaleOfTheTape}
        />
      )}

      {activeTab === 'paddock' && (
        <TournamentPaddockPanel career={career} onUpdateCareer={handleUpdateCareer} />
      )}

      {activeTab === 'scouting' && (
        <TournamentScoutingPanel career={career} onUpdateCareer={handleUpdateCareer} />
      )}

      {activeTab === 'outfitter' && (
        <TournamentOutfitterPanel career={career} onUpdateCareer={handleUpdateCareer} />
      )}

      {activeTab === 'mysteries' && (
        <TournamentMysteriesPanel career={career} onUpdateCareer={handleUpdateCareer} />
      )}
    </section>
  );
};
