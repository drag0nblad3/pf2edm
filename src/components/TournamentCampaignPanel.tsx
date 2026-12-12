import React, { useMemo, useState } from 'react';
import { SideCampaignPlaceholder } from './SideCampaignPlaceholder';
import { TournamentPressAndExhibitions } from './TournamentPressAndExhibitions';
import regionsSpec from '../data/campaigns/fightin-round-the-world/regions.json';
import rivalsSpec from '../data/campaigns/fightin-round-the-world/rivals.json';
import mediaData from '../data/campaigns/fightin-round-the-world/rival-arcs-and-media.json';
import dramaData from '../data/campaigns/fightin-round-the-world/season-bracket-drama-twists.json';
import {
  createTourMediaState,
  resolveRivalArcBeat,
  resolvePressConference,
  prepareFormatBriefing,
  awardRegionalTrophy,
  buildCareerMediaDigest,
} from '../lib/campaigns/tournament/rivalArcsAndMedia.mjs';
import {
  createWorldTourStandingsState,
  simulateRegionalStopStandings,
  getRankedStandings,
  getVenueArenaTwist,
} from '../lib/campaigns/tournament/seasonBracketAndTwists.mjs';

type TournamentTab = 'bracket' | 'rivals' | 'press-formats' | 'exhibitions';

interface TournamentCampaignPanelProps {
  resetSignal: number;
}

export const TournamentCampaignPanel: React.FC<TournamentCampaignPanelProps> = () => {
  const [tab, setTab] = useState<TournamentTab>('bracket');
  const [selectedRegionId, setSelectedRegionId] = useState<string>(regionsSpec[0].id);
  const [arenaRound, setArenaRound] = useState<number>(1);
  const [standingsState, setStandingsState] = useState<Omit<ReturnType<typeof createWorldTourStandingsState>,'completedRegionIds'|'dramaFeed'|'stopResults'>&{completedRegionIds:string[];dramaFeed:{id:string;headline:string;summary:string}[];stopResults:unknown[]}>(() =>
    createWorldTourStandingsState(rivalsSpec, 'Your Circuit Squad'),
  );
  const [mediaState, setMediaState] = useState(() => createTourMediaState({ crowdHype: 25 }));
  const [selectedRivalId, setSelectedRivalId] = useState<string>(rivalsSpec[0].id);
  const [rivalCheckLevel, setRivalCheckLevel] = useState<number>(5);
  const [rivalryTier, setRivalryTier] = useState<'respectful' | 'heated' | 'legendary'>('respectful');
  const [activeBeatResult, setActiveBeatResult] = useState<{
    beatKey: string;
    quote: string;
    paddockNote: string;
  } | null>(null);

  const selectedRegion = useMemo(
    () => regionsSpec.find((r) => r.id === selectedRegionId) ?? regionsSpec[0],
    [selectedRegionId],
  );
  const rankedStandings = useMemo(() => getRankedStandings(standingsState), [standingsState]);
  const arenaTwist = useMemo(
    () => getVenueArenaTwist(selectedRegion.id, arenaRound, dramaData),
    [selectedRegion.id, arenaRound],
  );
  const digest = useMemo(() => buildCareerMediaDigest(mediaState), [mediaState]);
  const selectedRival = useMemo(
    () => rivalsSpec.find((r) => r.id === selectedRivalId) ?? rivalsSpec[0],
    [selectedRivalId],
  );

  const handleRecordStop = (placement: 'champion' | 'runner-up' | 'semifinalist' | 'participant') => {
    const res = simulateRegionalStopStandings(standingsState, selectedRegion, placement, dramaData);
    if (res.ok) setStandingsState(res.state);
    if (placement === 'champion' || placement === 'runner-up' || placement === 'semifinalist') {
      const awardTier = placement === 'champion' ? 'champion' : 'podium';
      const trophyRes = awardRegionalTrophy(mediaState, selectedRegion.id, awardTier, mediaData);
      if (trophyRes.ok) setMediaState(trophyRes.state);
    }
  };

  const handleTriggerRivalBeat = () => {
    const res = resolveRivalArcBeat(mediaState, selectedRival.id, rivalCheckLevel, rivalryTier, mediaData);
    if (res.ok) {
      setMediaState(res.state);
      setActiveBeatResult({ beatKey: res.beatKey, quote: res.quote, paddockNote: res.paddockNote });
    }
  };

  const handlePressStance = (stanceId: string, targetRivalId: string) => {
    const res = resolvePressConference(mediaState, selectedRegion.id, stanceId, targetRivalId, mediaData);
    if (res.ok) setMediaState(res.state);
  };

  const handleStudyFormat = (formatId: string) => {
    const res = prepareFormatBriefing(mediaState, formatId, mediaData);
    if (res.ok) setMediaState(res.state);
  };

  const tabItems: Array<{ id: TournamentTab; label: string }> = [
    { id: 'bracket', label: 'Season Bracket' },
    { id: 'rivals', label: 'Rivals & Arcs' },
    { id: 'press-formats', label: 'Press & Formats' },
    { id: 'exhibitions', label: 'Exhibitions (L5–20)' },
  ];

  return (
    <div className="space-y-5">
      <SideCampaignPlaceholder
        title={`${selectedRegion.title} — ${selectedRegion.location}`}
        subtitle={`${selectedRegion.venue} · Levels ${selectedRegion.entryLevel}–${selectedRegion.climaxLevel}`}
        aspect="banner"
        slotLabel="Venue Arena Artwork Placeholder"
      />

      <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#D1D5DB] tabular-nums">
          <span>Stops Run <strong className="text-[#F3F4F6]">{standingsState.completedRegionIds.length}/10</strong></span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>Crowd Hype <strong className="text-[#E5B85C]">{digest.crowdHype}/100</strong></span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>Sponsor Goodwill <strong className="text-[#F3F4F6]">{digest.sponsorGoodwill >= 0 ? `+${digest.sponsorGoodwill}` : digest.sponsorGoodwill}</strong></span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>Titles <strong className="text-[#62C38E]">{digest.championships}</strong></span>
          <span>Rival Beats <strong className="text-[#F3F4F6]">{digest.rivalBeatsUnlocked}</strong></span>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#9CA3AF]">
          <span>Active Stop</span>
          <select
            value={selectedRegionId}
            onChange={(e) => {
              setSelectedRegionId(e.target.value);
              setArenaRound(1);
            }}
            className="px-3 py-1.5 rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
          >
            {regionsSpec.map((r, idx) => (
              <option key={r.id} value={r.id}>{idx + 1}. {r.title} ({r.location})</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#1A1F2B] border border-white/10 w-fit">
        {tabItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'bg-[#D4A24C] text-[#11141B]'
                : 'text-[#B4BAC6] hover:text-[#F3F4F6] hover:bg-white/5'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'bracket' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#F3F4F6]">{selectedRegion.title}</h3>
                  <p className="text-xs text-[#9CA3AF]">
                    {selectedRegion.location} · Featured Teams: {(selectedRegion.featuredTeamIds || []).join(', ')}
                  </p>
                </div>
                <span className="text-xs text-[#E5B85C]">
                  {standingsState.completedRegionIds.includes(selectedRegion.id) ? 'Stop Recorded' : 'Open Stop'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['champion', 'runner-up', 'semifinalist', 'participant'] as const).map((placement) => (
                  <button
                    key={placement}
                    type="button"
                    onClick={() => handleRecordStop(placement)}
                    className="px-3.5 py-2 rounded-md bg-white/10 hover:bg-[#D4A24C] hover:text-[#11141B] text-xs font-semibold text-[#F3F4F6] cursor-pointer whitespace-nowrap"
                  >
                    Finish: {placement}
                  </button>
                ))}
              </div>

              {arenaTwist.ok && (
                <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#F3F4F6]">
                      Venue Arena Twist: {arenaTwist.twistName} ·{' '}
                      <span className={arenaTwist.shiftActive ? 'text-[#E5B85C]' : 'text-[#9CA3AF]'}>
                        {arenaTwist.shiftActive ? 'Shift Active This Round' : 'Standard Floor'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setArenaRound(r)}
                          className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer tabular-nums ${
                            arenaRound === r ? 'bg-[#D4A24C] text-[#11141B]' : 'bg-white/5 text-[#9CA3AF]'
                          }`}
                        >
                          R{r}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-[#D1D5DB] leading-relaxed">{arenaTwist.pf2eTerrainRule}</p>
                  <p className="text-[11px] text-[#9CA3AF]">Coach Cue: {arenaTwist.tacticalCue}</p>
                </div>
              )}
            </section>

            <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
              <h3 className="font-display text-base font-bold text-[#F3F4F6]">World Tour Standings (13 Squads)</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="text-[#9CA3AF] border-b border-white/10">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Seed</th>
                      <th className="py-2 pr-3 font-medium">Squad</th>
                      <th className="py-2 pr-3 font-medium text-right">Pts</th>
                      <th className="py-2 pr-3 font-medium text-right">Titles</th>
                      <th className="py-2 font-medium text-right">W–L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {rankedStandings.map((row) => (
                      <tr key={row.teamId} className={row.isPlayer ? 'text-[#E5B85C] font-semibold' : 'text-[#D1D5DB]'}>
                        <td className="py-2 pr-3 font-mono">#{row.seed}</td>
                        <td className="py-2 pr-3">{row.name}</td>
                        <td className="py-2 pr-3 text-right font-mono">{row.points}</td>
                        <td className="py-2 pr-3 text-right font-mono">{row.regionalTitles}</td>
                        <td className="py-2 text-right font-mono">{row.wins}–{row.losses}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <aside className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3 h-fit">
            <h3 className="font-display text-sm font-bold text-[#F3F4F6]">Paddock Drama Wire</h3>
            <p className="text-xs text-[#9CA3AF]">Off-screen rival upsets, sponsor moves, and referee disputes.</p>
            {standingsState.dramaFeed.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">Record a stop result to publish paddock headlines.</p>
            ) : (
              <ul className="space-y-3 text-xs">
                {standingsState.dramaFeed.map((item) => (
                  <li key={item.id} className="pb-3 border-b border-white/10 last:border-0 space-y-1">
                    <div className="font-semibold text-[#E5B85C]">{item.headline}</div>
                    <p className="text-[#D1D5DB] leading-relaxed">{item.summary}</p>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}

      {tab === 'rivals' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <aside className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3 space-y-1.5">
            {rivalsSpec.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedRivalId(r.id);
                  setActiveBeatResult(null);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  selectedRival.id === r.id ? 'bg-[#D4A24C]/15 text-[#E5B85C]' : 'text-[#D1D5DB] hover:bg-white/5'
                }`}
              >
                {r.name} · L{r.introducedAt}+
              </button>
            ))}
          </aside>

          <section className="lg:col-span-2 rounded-xl bg-[#1A1F2B] border border-white/10 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-start gap-4">
              <SideCampaignPlaceholder
                title={selectedRival.members[0]?.name || selectedRival.name}
                aspect="portrait"
                slotLabel="Captain Portrait"
              />
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-bold text-[#F3F4F6]">{selectedRival.name}</h3>
                <p className="text-xs text-[#9CA3AF]">
                  Introduced Level {selectedRival.introducedAt} · Tactics: {selectedRival.tactics}
                </p>
                <p className="text-xs text-[#D1D5DB]">Counterplay: {selectedRival.counterplay}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {selectedRival.members.map((m) => (
                <div key={m.id} className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-0.5">
                  <div className="font-semibold text-[#F3F4F6]">{m.name}</div>
                  <div className="text-[#9CA3AF]">{m.ancestry} · {m.classTheme} · {m.role}</div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-2 text-[#9CA3AF]">
                <span>Party Level</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={rivalCheckLevel}
                  onChange={(e) => setRivalCheckLevel(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="w-16 px-2 py-1 rounded bg-[#11141B] border border-white/15 text-[#F3F4F6] tabular-nums"
                />
              </label>
              <label className="flex items-center gap-2 text-[#9CA3AF]">
                <span>Rivalry</span>
                <select
                  value={rivalryTier}
                  onChange={(e) => setRivalryTier(e.target.value as 'respectful' | 'heated' | 'legendary')}
                  className="px-2.5 py-1 rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]"
                >
                  <option value="respectful">Respectful</option>
                  <option value="heated">Heated</option>
                  <option value="legendary">Legendary</option>
                </select>
              </label>
              <button
                type="button"
                onClick={handleTriggerRivalBeat}
                className="px-3.5 py-2 rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Play Story Beat
              </button>
            </div>

            {activeBeatResult && (
              <div className="rounded-lg bg-[#11141B] border border-[#D4A24C]/40 p-4 space-y-2">
                <div className="text-xs font-semibold text-[#E5B85C]">Beat: {activeBeatResult.beatKey}</div>
                <p className="text-sm text-[#F3F4F6] italic">{activeBeatResult.quote}</p>
                <p className="text-xs text-[#9CA3AF]">{activeBeatResult.paddockNote}</p>
              </div>
            )}
          </section>
        </div>
      )}

      {(tab === 'press-formats' || tab === 'exhibitions') && (
        <TournamentPressAndExhibitions
          mode={tab}
          selectedRegionId={selectedRegion.id}
          preparedFormats={mediaState.preparedFormats}
          pressHeadlines={digest.pressHeadlines}
          onPressStance={handlePressStance}
          onStudyFormat={handleStudyFormat}
        />
      )}
    </div>
  );
};
