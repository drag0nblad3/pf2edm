import React, { useMemo, useState } from 'react';
import regionsRaw from '../../data/campaigns/fightin-round-the-world/regions.json';
import rivalsRaw from '../../data/campaigns/fightin-round-the-world/rivals.json';
import seasonRaw from '../../data/campaigns/fightin-round-the-world/season-bracket-drama-twists.json';
import { useTournamentArenaPlate } from '../../data/sideCampaignArtAtlas';
import { BiomePlateCard, CampaignHeroBanner, TournamentCrestBadge } from './SideCampaignArtFrame';
import {
  SEASON_TRAJECTORY_SERIES,
  TOURNAMENT_MAP_VIEWBOX,
  TOURNAMENT_STOP_COORDS,
} from './sideCampaignLayouts';
import { TournamentTrophyCase } from './SideCampaignShowcasePanels';
import { TournamentPrepDesk } from './TournamentPrepDesk';
import { RivalSquadItem, TournamentRivalRadar } from './TournamentRivalRadar';

type TrajectoryMetric = 'points' | 'hype' | 'purseGp';

interface TournamentStop {
  id: string;
  title: string;
  location: string;
  entryLevel: number;
  climaxLevel: number;
  featuredTeamIds: string[];
  matchConcepts: Array<{ id: string; format: string; targetThreat: string; opposition: string }>;
  golarionLore?: string;
}

const INITIAL_BRACKET_SEEDS = [
  'Your Squad',
  'The Iron Wall',
  'The Scrapyard Saints',
  'The Red Tide',
  'The Arcane Assembly',
  'The Gilded Corsairs',
  'The Fourfold Path',
  'The Sovereigns',
] as const;

export const TournamentBroadcastDesk: React.FC = () => {
  const stops = regionsRaw as unknown as TournamentStop[];
  const rivals = rivalsRaw as unknown as RivalSquadItem[];
  const twistsByRegion = useMemo(
    () => new Map(seasonRaw.venueArenaTwists.map((t) => [t.regionId, t])),
    []
  );
  const stopById = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);
  const rivalById = useMemo(() => new Map(rivals.map((r) => [r.id, r])), [rivals]);

  const [selectedStopId, setSelectedStopId] = useState<string>(stops[0].id);
  const [selectedRivalId, setSelectedRivalId] = useState<string>(rivals[0].id);
  const [chartMetric, setChartMetric] = useState<TrajectoryMetric>('points');

  const [qfWinners, setQfWinners] = useState<string[]>([
    INITIAL_BRACKET_SEEDS[0],
    INITIAL_BRACKET_SEEDS[3],
    INITIAL_BRACKET_SEEDS[4],
    INITIAL_BRACKET_SEEDS[7],
  ]);
  const [sfWinners, setSfWinners] = useState<string[]>([INITIAL_BRACKET_SEEDS[0], INITIAL_BRACKET_SEEDS[7]]);
  const [champion, setChampion] = useState<string>(INITIAL_BRACKET_SEEDS[0]);

  const selectedStop = stopById.get(selectedStopId) ?? stops[0];
  const selectedTwist = twistsByRegion.get(selectedStop.id);
  const arenaPlateUrl = useTournamentArenaPlate(selectedStop.id);
  const stopDrama = useMemo(
    () => seasonRaw.paddockDrama.filter((d) => d.regionId === selectedStop.id),
    [selectedStop.id]
  );

  const pickQfWinner = (matchIdx: number, team: string) => {
    setQfWinners((prev) => {
      const next = [...prev];
      next[matchIdx] = team;
      const sfIdx = Math.floor(matchIdx / 2);
      const validSfPair = [next[sfIdx * 2], next[sfIdx * 2 + 1]];
      setSfWinners((prevSf) => {
        const nextSf = [...prevSf];
        if (!validSfPair.includes(nextSf[sfIdx])) nextSf[sfIdx] = team;
        setChampion((prevChamp) => (nextSf.includes(prevChamp) ? prevChamp : nextSf[0]));
        return nextSf;
      });
      return next;
    });
  };

  const pickSfWinner = (sfIdx: number, team: string) => {
    setSfWinners((prev) => {
      const next = [...prev];
      next[sfIdx] = team;
      setChampion((prevChamp) => (next.includes(prevChamp) ? prevChamp : team));
      return next;
    });
  };

  const chartMax = chartMetric === 'points' ? 200 : chartMetric === 'hype' ? 100 : 55000;

  return (
    <div className="space-y-8">
      <CampaignHeroBanner campaignId="tournament" eyebrow="Championship Broadcast Banner · Grand Irorium" />

      {/* Layer 1: Golarion 10-Stop World Tour Flight-Path Map */}
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 1 · Global Circuit Flight-Path</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              10-Stop Golarion Championship Tour Map
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Click any stop pin to inspect its arena blueprint slot, PF2e venue terrain cadence, and paddock drama.
            </p>
          </div>
          <p className="text-xs text-[#CBD5E1] tabular-nums">
            Stop {TOURNAMENT_STOP_COORDS.find((c) => c.id === selectedStop.id)?.stopNumber ?? 1} of 10 · Levels{' '}
            {selectedStop.entryLevel}–{selectedStop.climaxLevel}
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8 rounded-lg border border-white/10 bg-[#0F131B] p-3">
            <svg
              viewBox={`0 0 ${TOURNAMENT_MAP_VIEWBOX.width} ${TOURNAMENT_MAP_VIEWBOX.height}`}
              className="w-full h-auto block"
              role="img"
              aria-label="Golarion 10-stop world tournament circuit map"
            >
              <path
                d="M 140 70 L 580 55 L 620 175 L 440 212 L 260 198 L 155 145 Z"
                fill="rgba(148,163,184,0.08)"
                stroke="rgba(148,163,184,0.22)"
              />
              <path
                d="M 165 275 L 665 255 L 690 398 L 410 412 L 180 392 Z"
                fill="rgba(212,162,76,0.07)"
                stroke="rgba(212,162,76,0.22)"
              />
              <path
                d="M 735 95 L 955 110 L 945 340 L 760 325 Z"
                fill="rgba(167,139,250,0.08)"
                stroke="rgba(167,139,250,0.22)"
              />
              <text x="235" y="132" fill="#64748B" fontSize="11" letterSpacing="0.16em">AVISTAN</text>
              <text x="415" y="232" fill="#475569" fontSize="10" letterSpacing="0.14em">INNER SEA</text>
              <text x="425" y="395" fill="#64748B" fontSize="11" letterSpacing="0.16em">GARUND</text>
              <text x="815" y="148" fill="#64748B" fontSize="11" letterSpacing="0.16em">TIAN XIA</text>

              {TOURNAMENT_STOP_COORDS.slice(0, -1).map((from, idx) => {
                const to = TOURNAMENT_STOP_COORDS[idx + 1];
                const midX = (from.x + to.x) / 2;
                const midY = (from.y + to.y) / 2 - 26;
                const active = from.id === selectedStop.id || to.id === selectedStop.id;
                return (
                  <path
                    key={`${from.id}-${to.id}`}
                    d={`M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`}
                    fill="none"
                    stroke={active ? '#E5B85C' : '#64748B'}
                    strokeWidth={active ? 2.2 : 1.3}
                    strokeDasharray="5 4"
                    strokeOpacity={active ? 0.95 : 0.45}
                  />
                );
              })}

              {TOURNAMENT_STOP_COORDS.map((coord) => {
                const isSelected = coord.id === selectedStop.id;
                return (
                  <g key={coord.id} className="cursor-pointer" onClick={() => setSelectedStopId(coord.id)}>
                    {isSelected && (
                      <circle cx={coord.x} cy={coord.y} r="17" fill="rgba(229,184,92,0.16)" stroke="#E5B85C" strokeWidth="1.5" />
                    )}
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r="11"
                      fill={isSelected ? '#E5B85C' : '#1E2534'}
                      stroke={isSelected ? '#0F131B' : '#E5B85C'}
                      strokeWidth="1.6"
                    />
                    <text
                      x={coord.x}
                      y={coord.y + 4}
                      textAnchor="middle"
                      fill={isSelected ? '#0F131B' : '#F3F4F6'}
                      fontSize="10.5"
                      fontWeight="700"
                    >
                      {coord.stopNumber}
                    </text>
                    <text
                      x={coord.x}
                      y={coord.y + 24}
                      textAnchor="middle"
                      fill={isSelected ? '#F3F4F6' : '#CBD5E1'}
                      fontSize="10"
                      fontWeight={isSelected ? '600' : '400'}
                    >
                      {coord.location}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <aside className="xl:col-span-4 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-4">
            <BiomePlateCard
              src={arenaPlateUrl}
              slotType="Arena Cutaway Plate"
              title={`${selectedStop.title} — ${selectedStop.location}`}
              caption={selectedTwist ? `${selectedTwist.twistName} (Every ${selectedTwist.cadenceRounds} rounds)` : undefined}
            />
            <div>
              <p className="text-xs text-[#D4A24C] tabular-nums">
                {selectedStop.location} · Levels {selectedStop.entryLevel}–{selectedStop.climaxLevel} ·{' '}
                {selectedStop.matchConcepts.length} bout concepts
              </p>
              <h3 className="text-lg font-display font-semibold text-[#F3F4F6] mt-0.5">{selectedStop.title}</h3>
              {selectedTwist && (
                <p className="text-xs text-[#CBD5E1] mt-2 leading-relaxed">
                  <span className="font-semibold text-[#F3F4F6]">{selectedTwist.twistName}:</span>{' '}
                  {selectedTwist.pf2eTerrainRule}
                </p>
              )}
            </div>
            <div className="border-t border-white/10 pt-3 space-y-1.5">
              <p className="text-xs font-medium text-[#9CA3AF]">Featured Rival Squads</p>
              <div className="flex flex-wrap gap-1.5">
                {selectedStop.featuredTeamIds.map((rid) => {
                  const rival = rivalById.get(rid);
                  if (!rival) return null;
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => setSelectedRivalId(rid)}
                      className="px-2.5 py-1 rounded border border-white/15 bg-[#151A24] hover:border-[#D4A24C] text-xs text-[#F3F4F6]"
                    >
                      Scout {rival.name}
                    </button>
                  );
                })}
              </div>
            </div>
            {stopDrama[0] && (
              <div className="border-t border-white/10 pt-3">
                <p className="text-[11px] font-medium text-[#D4A24C]">Paddock Wire</p>
                <p className="text-xs font-semibold text-[#F3F4F6] mt-1">{stopDrama[0].headline}</p>
                <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">{stopDrama[0].summary}</p>
              </div>
            )}
          </aside>
        </div>
      </section>

      {/* Layer 2: Interactive 8-Team Knockout Bracket Tree + Season Trajectory Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
          <div className="border-b border-white/10 pb-3 flex items-baseline justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#D4A24C]">Layer 2A · Championship Bracket Tree</p>
              <h3 className="text-lg font-display font-semibold text-[#F3F4F6] mt-0.5">
                Interactive 8-Seed Knockout Simulator
              </h3>
            </div>
            <span className="text-xs text-[#CBD5E1]">Champion: {champion}</span>
          </div>

          <div className="grid grid-cols-3 gap-4 items-center">
            <div className="space-y-3">
              <p className="text-[11px] font-medium text-[#9CA3AF]">Quarterfinals</p>
              {[0, 1, 2, 3].map((mIdx) => {
                const a = INITIAL_BRACKET_SEEDS[mIdx * 2];
                const b = INITIAL_BRACKET_SEEDS[mIdx * 2 + 1];
                return (
                  <div key={mIdx} className="rounded border border-white/10 bg-[#0F131B] divide-y divide-white/10 overflow-hidden">
                    {[a, b].map((team) => (
                      <button
                        key={team}
                        type="button"
                        onClick={() => pickQfWinner(mIdx, team)}
                        className={`w-full text-left px-2.5 py-1.5 text-xs transition-colors ${
                          qfWinners[mIdx] === team
                            ? 'bg-[#D4A24C]/18 text-[#F3F4F6] font-semibold'
                            : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                        }`}
                      >
                        {team}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>

            <div className="space-y-8">
              <p className="text-[11px] font-medium text-[#9CA3AF]">Semifinals</p>
              {[0, 1].map((sfIdx) => (
                <div key={sfIdx} className="rounded border border-white/10 bg-[#0F131B] divide-y divide-white/10 overflow-hidden">
                  {[qfWinners[sfIdx * 2], qfWinners[sfIdx * 2 + 1]].map((team) => (
                    <button
                      key={team}
                      type="button"
                      onClick={() => pickSfWinner(sfIdx, team)}
                      className={`w-full text-left px-2.5 py-2 text-xs transition-colors ${
                        sfWinners[sfIdx] === team
                          ? 'bg-[#D4A24C]/18 text-[#F3F4F6] font-semibold'
                          : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                      }`}
                    >
                      {team}
                    </button>
                  ))}
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-medium text-[#9CA3AF]">Grand Final</p>
              <div className="rounded border border-[#D4A24C]/50 bg-[#0F131B] divide-y divide-white/10 overflow-hidden">
                {sfWinners.map((team) => (
                  <button
                    key={team}
                    type="button"
                    onClick={() => setChampion(team)}
                    className={`w-full text-left px-3 py-2.5 text-xs transition-colors ${
                      champion === team
                        ? 'bg-[#D4A24C]/25 text-[#F3F4F6] font-semibold'
                        : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                    }`}
                  >
                    {team}
                  </button>
                ))}
              </div>
              <div className="rounded-lg border border-[#D4A24C]/40 bg-[#0F131B] p-3 flex items-center gap-3">
                <TournamentCrestBadge teamIdOrName={champion} size="lg" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-[#D4A24C] font-medium">
                    Projected Title Holder
                  </p>
                  <p className="text-sm font-display font-semibold text-[#F3F4F6] truncate mt-0.5">{champion}</p>
                  <p className="text-[11px] text-[#9CA3AF] mt-0.5">Grand Irorium Championship Crest</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="xl:col-span-5 rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <p className="text-xs font-medium text-[#D4A24C]">Layer 2B · Season Standings Curve</p>
              <h3 className="text-lg font-display font-semibold text-[#F3F4F6] mt-0.5">
                10-Stop Trajectory Graph
              </h3>
            </div>
            <div className="flex items-center gap-1">
              {(
                [
                  ['points', 'Points'],
                  ['hype', 'Hype'],
                  ['purseGp', 'Purse gp'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setChartMetric(m)}
                  className={`px-2 py-1 rounded text-xs border ${
                    chartMetric === m
                      ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                      : 'border-white/10 text-[#9CA3AF]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3">
            <svg viewBox="0 0 420 220" className="w-full h-auto block" role="img" aria-label="10-stop season trajectory chart">
              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const y = 190 - frac * 165;
                return (
                  <g key={frac}>
                    <line x1="36" y1={y} x2="404" y2={y} stroke="rgba(255,255,255,0.08)" />
                    <text x="30" y={y + 3} textAnchor="end" fill="#64748B" fontSize="9">
                      {Math.round(chartMax * frac)}
                    </text>
                  </g>
                );
              })}
              {SEASON_TRAJECTORY_SERIES.map((series) => {
                const vals = series[chartMetric];
                const pts = vals
                  .map((v, i) => {
                    const x = 40 + (i * 360) / 9;
                    const y = 190 - (v / chartMax) * 165;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ');
                return (
                  <polyline
                    key={series.id}
                    points={pts}
                    fill="none"
                    stroke={series.color}
                    strokeWidth={series.id === 'player-squad' ? 2.5 : 1.5}
                    strokeOpacity={series.id === 'player-squad' ? 1 : 0.75}
                  />
                );
              })}
              {Array.from({ length: 10 }).map((_, i) => (
                <text key={i} x={40 + (i * 360) / 9} y="208" textAnchor="middle" fill="#64748B" fontSize="9">
                  S{i + 1}
                </text>
              ))}
            </svg>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#CBD5E1]">
            {SEASON_TRAJECTORY_SERIES.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5">
                <svg viewBox="0 0 12 4" className="w-3 h-1 shrink-0" aria-hidden="true">
                  <rect x={0} y={1} width={12} height={2} fill={s.color} />
                </svg>
                {s.name}
              </span>
            ))}
          </div>
        </section>
      </div>

      <TournamentRivalRadar
        rivals={rivals}
        selectedRivalId={selectedRivalId}
        onSelectRival={setSelectedRivalId}
      />
      <TournamentPrepDesk
        selectedStopId={selectedStop.id}
        selectedStopTitle={selectedStop.title}
        selectedRival={rivalById.get(selectedRivalId) ?? rivals[0]}
      />
      <TournamentTrophyCase />
    </div>
  );
};
