import React, { useMemo, useState } from 'react';
import defensesRaw from '../../data/campaigns/beyond-the-frontier/defenses.json';
import regionsRaw from '../../data/campaigns/beyond-the-frontier/regions.json';
import settlementRaw from '../../data/campaigns/beyond-the-frontier/settlement.json';
import { useFrontierSiegePlate } from '../../data/sideCampaignArtAtlas';
import { FRONTIER_BATTLE_MAPS } from '../../data/sideCampaignBattleMaps';
import { BiomePlateCard, FrontierSpecialistPortrait, TopDownBattleMapCard } from './SideCampaignArtFrame';
import { planFrontierExpedition } from './sideCampaignSystems';

interface SpecialistEntry {
  id: string;
  name: string;
  profession: string;
  locationId: string;
  capabilities: string[];
  ancestry: string;
  faith: string;
  personalGoal: string;
  voluntaryTerms: string;
  externalFallback: string;
  flavor: string;
}

interface DefenseScenario {
  id: string;
  level: number;
  opportunityId: string;
  objective: string;
  mapSeed: { grid: string; scaleFeet: number; features: string[] };
  upgradeImpact: string;
  success: string;
  partial: string;
  failure: string;
}

const RANK_STEPS = ['Unrecruited', 'Established', 'Experienced', 'Master'] as const;

function titleize(id: string): string {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const FrontierOperationsDeck: React.FC = () => {
  const sites = regionsRaw.sites;
  const edges = regionsRaw.edges;
  const specialists = settlementRaw.specialists as unknown as SpecialistEntry[];
  const defenses = defensesRaw.defenses as unknown as DefenseScenario[];

  // 1. Multi-stop expedition route & calendar planner
  const [waypoints, setWaypoints] = useState<string[]>(['millbrook-homestead', 'old-kings-quarry']);
  const [returnHome, setReturnHome] = useState<boolean>(true);
  const [siteSearch, setSiteSearch] = useState<string>('');

  // 2. Specialist rank & crew staffing roster
  const [rankBySpec, setRankBySpec] = useState<Record<string, number>>(() =>
    Object.fromEntries(specialists.map((s, idx) => [s.id, idx < 3 ? 1 : 0]))
  );

  // 3. Siege defense schematic selection + wall readiness
  const [selectedDefenseId, setSelectedDefenseId] = useState<string>(defenses[0].id);
  const [palisadeTier, setPalisadeTier] = useState<number>(1);
  const [garrisonPatrol, setGarrisonPatrol] = useState<boolean>(true);
  const [siegeView, setSiegeView] = useState<'battlemap' | 'schematic'>('battlemap');
  const [frontierMapIdx, setFrontierMapIdx] = useState<number>(0);

  const siteById = useMemo(() => new Map(sites.map((s) => [s.id, s])), [sites]);

  const expedition = useMemo(
    () => planFrontierExpedition(waypoints, edges, returnHome),
    [waypoints, edges, returnHome]
  );

  const candidateSites = useMemo(() => {
    const q = siteSearch.trim().toLowerCase();
    return sites
      .filter((s) => s.id !== 'fort-wayfarer' && (!q || s.name.toLowerCase().includes(q) || s.regionId.includes(q)))
      .slice(0, 12);
  }, [sites, siteSearch]);

  const recruitedCount = useMemo(
    () => Object.values(rankBySpec).filter((r) => r > 0).length,
    [rankBySpec]
  );

  const selectedDefense = defenses.find((d) => d.id === selectedDefenseId) ?? defenses[0];
  const siegePlateUrl = useFrontierSiegePlate(selectedDefense.id);

  const toggleWaypoint = (siteId: string) => {
    setWaypoints((prev) => (prev.includes(siteId) ? prev.filter((id) => id !== siteId) : [...prev, siteId]));
  };

  return (
    <div className="space-y-8">
      {/* Layer 4: Multi-Stop Expedition Route & Calendar Planner */}
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 4 · Overland Logistics &amp; Settlement Clock</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              Multi-Stop Expedition Route &amp; Calendar Planner
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Chain destinations from Fort Wayfarer to compute shortest road days, ration burn, and settlement weeks ticked while away.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={returnHome}
              onChange={(e) => setReturnHome(e.target.checked)}
              className="accent-[#D4A24C]"
            />
            Include return leg to Fort Wayfarer
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Waypoint Picker */}
          <div className="lg:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
            <input
              type="text"
              value={siteSearch}
              onChange={(e) => setSiteSearch(e.target.value)}
              placeholder="Filter 90 frontier sites by name or territory..."
              className="w-full rounded border border-white/15 bg-[#151A24] px-3 py-1.5 text-xs text-[#F3F4F6] placeholder:text-[#64748B] focus:outline-none focus:border-[#D4A24C]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
              {candidateSites.map((site) => {
                const picked = waypoints.includes(site.id);
                return (
                  <button
                    key={site.id}
                    type="button"
                    onClick={() => toggleWaypoint(site.id)}
                    className={`text-left px-2.5 py-1.5 rounded border text-xs transition-colors ${
                      picked
                        ? 'bg-[#D4A24C]/18 border-[#D4A24C] text-[#F3F4F6]'
                        : 'bg-[#151A24] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                    }`}
                  >
                    <span className="block truncate font-medium text-[#F3F4F6]">{site.name}</span>
                    <span className="text-[10px] text-[#9CA3AF] tabular-nums">
                      Lv {site.level} · {titleize(site.regionId)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Route Itinerary & Settlement Calendar Impact */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3">
                <p className="text-[11px] text-[#9CA3AF]">Expedition Duration</p>
                <p className="text-lg font-display font-semibold text-[#E5B85C] tabular-nums mt-0.5">
                  {expedition.reachable ? `${expedition.totalDays} days` : 'Unreachable'}
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3">
                <p className="text-[11px] text-[#9CA3AF]">Settlement Weeks Ticked</p>
                <p className="text-lg font-display font-semibold text-[#F3F4F6] tabular-nums mt-0.5">
                  +{expedition.settlementWeeksElapsed} wk
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3">
                <p className="text-[11px] text-[#9CA3AF]">Party Ration Pack (4 PCs)</p>
                <p className="text-lg font-display font-semibold text-[#52C28E] tabular-nums mt-0.5">
                  {expedition.estimatedRations} rations
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#9CA3AF]">Planned Survey Itinerary</p>
                {waypoints.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setWaypoints([])}
                    className="text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6]"
                  >
                    Clear waypoints
                  </button>
                )}
              </div>
              {expedition.legs.length === 0 ? (
                <p className="text-xs text-[#64748B]">Select one or more sites on the left to plot a multi-stop route.</p>
              ) : (
                <div className="space-y-1.5">
                  {expedition.legs.map((leg, idx) => (
                    <div
                      key={`${leg.from}-${leg.to}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-white/10 bg-[#151A24] px-3 py-2 text-xs"
                    >
                      <span className="text-[#F3F4F6]">
                        {siteById.get(leg.from)?.name ?? leg.from} → {siteById.get(leg.to)?.name ?? leg.to}
                        {leg.path.length > 2 && (
                          <span className="text-[#9CA3AF] ml-1.5">({leg.path.length - 2} intermediate hops)</span>
                        )}
                      </span>
                      <span className="text-[#D4A24C] tabular-nums font-medium">
                        {Number.isFinite(leg.days) ? `${leg.days}d road` : 'No road link'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-[#9CA3AF] pt-1">
                Includes +1 field day per waypoint; advancing {expedition.settlementWeeksElapsed} settlement week(s)
                triggers weekly upkeep ({settlementRaw.weeklyUpkeep.provisions * expedition.settlementWeeksElapsed} Provisions,{' '}
                {settlementRaw.weeklyUpkeep.treasury * expedition.settlementWeeksElapsed} Treasury) and active build crew progress.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Layer 5: 30-Specialist & Crew Staffing Board */}
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 5 · Fort Wayfarer Personnel</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              30-Specialist Recruitment &amp; Career Rank Board
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Click any specialist&apos;s rank to advance Unrecruited → Established → Experienced → Master and inspect voluntary terms vs external fallback contracts.
            </p>
          </div>
          <p className="text-xs text-[#CBD5E1] tabular-nums">
            {recruitedCount}/{specialists.length} specialists stationed ·{' '}
            {specialists.length - recruitedCount} on external fallback contracts
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[380px] overflow-y-auto pr-1">
          {specialists.map((spec) => {
            const rankIdx = rankBySpec[spec.id] ?? 0;
            const rankLabel = RANK_STEPS[rankIdx];
            return (
              <div key={spec.id} className="rounded-lg border border-white/10 bg-[#0F131B] p-3 flex gap-3">
                <FrontierSpecialistPortrait specialistId={spec.id} name={spec.name} />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-[#F3F4F6] truncate">{spec.name}</p>
                    <button
                      type="button"
                      onClick={() =>
                        setRankBySpec((prev) => ({ ...prev, [spec.id]: ((prev[spec.id] ?? 0) + 1) % 4 }))
                      }
                      className={`px-2 py-0.5 rounded border text-[10px] shrink-0 transition-colors ${
                        rankIdx > 0
                          ? 'bg-[#52C28E]/15 border-[#52C28E]/60 text-[#F3F4F6]'
                          : 'border-white/15 text-[#9CA3AF] hover:text-[#F3F4F6]'
                      }`}
                    >
                      {rankLabel}
                    </button>
                  </div>
                  <p className="text-xs text-[#D4A24C]">
                    {spec.profession} · {spec.ancestry}
                  </p>
                  <p className="text-[11px] text-[#CBD5E1] leading-snug">
                    {rankIdx > 0 ? `Terms: ${spec.voluntaryTerms}` : `Fallback: ${spec.externalFallback}`}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Layer 6: Fort Siege Defense Perimeter Schematic */}
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 6 · Settlement Crisis Defense</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              Fort Wayfarer Siege Defense Schematic
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Preview all 7 threat-clock siege escalations (`Lv 3–20`) and toggle perimeter readiness.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setSiegeView((v) => (v === 'battlemap' ? 'schematic' : 'battlemap'))}
              className="px-2.5 py-1 rounded border border-[#D4A24C]/70 bg-[#D4A24C]/15 text-[#F3F4F6] hover:border-[#E5B85C]"
            >
              View: {siegeView === 'battlemap' ? 'Top-Down Battle Map' : 'Tactical Schematic'}
            </button>
            <button
              type="button"
              onClick={() => setPalisadeTier((t) => (t % 3) + 1)}
              className="px-2.5 py-1 rounded border border-white/15 bg-[#0F131B] text-[#F3F4F6] hover:border-[#D4A24C]"
            >
              Walls: Tier {palisadeTier}
            </button>
            <button
              type="button"
              onClick={() => setGarrisonPatrol((p) => !p)}
              className={`px-2.5 py-1 rounded border ${
                garrisonPatrol
                  ? 'bg-[#52C28E]/15 border-[#52C28E] text-[#F3F4F6]'
                  : 'bg-[#0F131B] border-white/15 text-[#9CA3AF]'
              }`}
            >
              Patrol Warning: {garrisonPatrol ? 'Active' : 'Unposted'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {defenses.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setSelectedDefenseId(d.id)}
              className={`px-2.5 py-1 rounded border text-xs transition-colors ${
                d.id === selectedDefense.id
                  ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                  : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              Lv {d.level} · {titleize(d.id)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Interactive Top-Down Battle Map or SVG Perimeter Schematic */}
          {siegeView === 'battlemap' ? (
            <div className="xl:col-span-7 space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {FRONTIER_BATTLE_MAPS.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setFrontierMapIdx(idx)}
                    className={`px-2.5 py-1 rounded border text-[11px] transition-colors ${
                      frontierMapIdx === idx
                        ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                        : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                    }`}
                  >
                    {m.shortLabel}
                  </button>
                ))}
              </div>
              <TopDownBattleMapCard map={FRONTIER_BATTLE_MAPS[frontierMapIdx]} compact />
            </div>
          ) : (
            <div className="xl:col-span-7 rounded-lg border border-white/10 bg-[#0F131B] p-3">
            <svg viewBox="0 0 640 310" className="w-full h-auto block" role="img" aria-label={`${selectedDefense.id} siege schematic`}>
              {/* Outer approach ground */}
              <rect x="8" y="8" width="624" height="294" rx="6" fill="rgba(255,255,255,0.015)" stroke="rgba(255,255,255,0.1)" />
              {/* Palisade / Stone Perimeter */}
              <rect
                x="110"
                y="48"
                width="420"
                height="214"
                rx="10"
                fill="rgba(212,162,76,0.06)"
                stroke={palisadeTier >= 2 ? '#52C28E' : '#D4A24C'}
                strokeWidth={palisadeTier * 1.4 + 1}
              />
              {/* Approach vectors */}
              {[75, 155, 235].map((y, idx) => (
                <g key={y}>
                  <line
                    x1="22"
                    y1={y}
                    x2="104"
                    y2={y}
                    stroke={garrisonPatrol ? '#F87171' : '#64748B'}
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                  <text x="24" y={y - 6} fill={garrisonPatrol ? '#FCA5A5' : '#64748B'} fontSize="9.5">
                    {garrisonPatrol ? `Spotted Vector ${idx + 1}` : 'Unscouted Approach'}
                  </text>
                </g>
              ))}

              {/* Mapped Scenario Features */}
              {selectedDefense.mapSeed.features.map((feat, idx) => {
                const col = idx % 3;
                const row = Math.floor(idx / 3);
                const x = 148 + col * 130;
                const y = 92 + row * 94;
                return (
                  <g key={feat}>
                    <rect
                      x={x}
                      y={y}
                      width="114"
                      height="56"
                      rx="6"
                      fill="#151A24"
                      stroke="rgba(229,184,92,0.55)"
                      strokeWidth="1.2"
                    />
                    <text x={x + 57} y={y + 26} textAnchor="middle" fill="#F3F4F6" fontSize="10.5" fontWeight="600">
                      {titleize(feat)}
                    </text>
                    <text x={x + 57} y={y + 42} textAnchor="middle" fill="#9CA3AF" fontSize="9">
                      Zone {idx + 1}
                    </text>
                  </g>
                );
              })}
              <text x="522" y="294" textAnchor="end" fill="#9CA3AF" fontSize="9.5">
                Grid {selectedDefense.mapSeed.grid} ({selectedDefense.mapSeed.scaleFeet} ft) · Tier {palisadeTier} Perimeter
              </text>
            </svg>
          </div>
          )}

          {/* Siege Objective & Outcomes */}
          <aside className="xl:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3 text-xs">
            <BiomePlateCard
              src={siegePlateUrl}
              slotType="Siege Crisis Key Art"
              title={`Lv ${selectedDefense.level} — ${titleize(selectedDefense.id)}`}
              caption={selectedDefense.objective}
            />
            <p className="text-[#CBD5E1] leading-relaxed">
              <span className="font-semibold text-[#D4A24C]">Fort Upgrade Impact:</span> {selectedDefense.upgradeImpact}
            </p>
            <div className="space-y-1.5 border-t border-white/10 pt-2.5">
              <p className="text-[#52C28E]">
                <span className="font-semibold">Success:</span> {selectedDefense.success}
              </p>
              <p className="text-[#D4A24C]">
                <span className="font-semibold">Partial:</span> {selectedDefense.partial}
              </p>
              <p className="text-[#F87171]">
                <span className="font-semibold">Failure:</span> {selectedDefense.failure}
              </p>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
};
