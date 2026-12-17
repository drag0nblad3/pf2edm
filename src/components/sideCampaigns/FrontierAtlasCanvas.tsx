import React, { useMemo, useState } from 'react';
import regionsRaw from '../../data/campaigns/beyond-the-frontier/regions.json';
import { useFrontierBiomePlate } from '../../data/sideCampaignArtAtlas';
import { FrontierOperationsDeck } from './FrontierOperationsDeck';
import { FrontierPlayableDeck } from './FrontierPlayableDeck';
import { BiomePlateCard, CampaignHeroBanner } from './SideCampaignArtFrame';
import {
  FrontierFactionItem,
  FrontierSettlementBoard,
  FrontierThreatItem,
} from './FrontierSettlementBoard';
import {
  computeFrontierSitePositions,
  FRONTIER_MAP_VIEWBOX,
  FRONTIER_REGION_ZONES,
} from './sideCampaignLayouts';

type FrontierOverlay = 'roads' | 'discovery' | 'yields' | 'threats';

interface FrontierSite {
  id: string;
  name: string;
  regionId: string;
  level: number;
  kind: string;
  initialDiscovery: 'known' | 'rumored' | 'hidden';
  weeklyYield: Record<string, number>;
  challenge: string;
}

interface FrontierEdge {
  id: string;
  from: string;
  to: string;
  days: number;
}

const RESOURCE_LABELS: Record<string, string> = {
  provisions: 'Provisions',
  materials: 'Materials',
  industry: 'Industry',
  treasury: 'Treasury',
};

export const FrontierAtlasCanvas: React.FC = () => {
  const regions = regionsRaw.regions;
  const sites = regionsRaw.sites as unknown as FrontierSite[];
  const edges = regionsRaw.edges as unknown as FrontierEdge[];
  const threats = regionsRaw.threats as unknown as FrontierThreatItem[];
  const factions = regionsRaw.factions as unknown as FrontierFactionItem[];

  const [overlay, setOverlay] = useState<FrontierOverlay>('roads');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [selectedSiteId, setSelectedSiteId] = useState<string>('fort-wayfarer');
  const [reclaimedSiteIds, setReclaimedSiteIds] = useState<readonly string[]>(['fort-wayfarer']);

  const sitePositions = useMemo(() => computeFrontierSitePositions(sites), [sites]);
  const siteById = useMemo(() => new Map(sites.map((s) => [s.id, s])), [sites]);
  const regionById = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions]);
  const threatSiteSet = useMemo(() => new Set(threats.flatMap((t) => t.siteIds)), [threats]);
  const reclaimedSet = useMemo(() => new Set(reclaimedSiteIds), [reclaimedSiteIds]);

  const selectedSite = siteById.get(selectedSiteId) ?? sites[0];
  const selectedRegion = regionById.get(selectedSite.regionId) ?? regions[0];
  const biomePlateUrl = useFrontierBiomePlate(selectedRegion.id);
  const adjacentRoutes = useMemo(
    () => edges.filter((e) => e.from === selectedSite.id || e.to === selectedSite.id),
    [edges, selectedSite.id]
  );

  return (
    <div className="space-y-8">
      <CampaignHeroBanner campaignId="frontier" eyebrow="Campaign Key Art · Ashwater Marches" />
      <FrontierPlayableDeck
        selectedSiteId={selectedSiteId}
        reclaimedSiteIdsExternal={setReclaimedSiteIds}
      />

      {/* Layer 1: Overland Frontier Map + Site Inspector */}
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 1 · Strategic Overland Cartography</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              Ashwater Marches Territory &amp; Road Graph
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1 tabular-nums">
              {regions.length} territories · {sites.length} explorable sites · {edges.length} road links
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['roads', 'Roads & Travel'],
                ['discovery', 'Discovery Fog'],
                ['yields', 'Resource Yields'],
                ['threats', 'Threat Footholds'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setOverlay(id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  overlay === id
                    ? 'bg-[#D4A24C]/18 border-[#D4A24C] text-[#F3F4F6]'
                    : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setRegionFilter('all')}
            className={`px-2.5 py-1 rounded border transition-colors ${
              regionFilter === 'all'
                ? 'bg-white/10 border-white/30 text-[#F3F4F6]'
                : 'border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            All 8 Territories
          </button>
          {FRONTIER_REGION_ZONES.map((zone) => (
            <button
              key={zone.id}
              type="button"
              onClick={() => setRegionFilter(zone.id)}
              className={`px-2.5 py-1 rounded border transition-colors ${
                regionFilter === zone.id
                  ? 'bg-white/10 border-white/35 text-[#F3F4F6]'
                  : 'border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              {zone.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8 rounded-lg border border-white/10 bg-[#0F131B] p-3 overflow-hidden">
            <svg
              viewBox={`0 0 ${FRONTIER_MAP_VIEWBOX.width} ${FRONTIER_MAP_VIEWBOX.height}`}
              className="w-full h-auto block"
              role="img"
              aria-label="Beyond the Frontier interactive territory and road map"
            >
              <defs>
                <pattern id="frontier-grid" width="50" height="50" patternUnits="userSpaceOnUse">
                  <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width={FRONTIER_MAP_VIEWBOX.width} height={FRONTIER_MAP_VIEWBOX.height} fill="url(#frontier-grid)" />

              {FRONTIER_REGION_ZONES.map((zone) => {
                const dimmed = regionFilter !== 'all' && regionFilter !== zone.id;
                return (
                  <g
                    key={zone.id}
                    opacity={dimmed ? 0.22 : 1}
                    className="cursor-pointer transition-opacity"
                    onClick={() => setRegionFilter((prev) => (prev === zone.id ? 'all' : zone.id))}
                  >
                    <polygon
                      points={zone.polygon}
                      fill={zone.fill}
                      stroke={zone.stroke}
                      strokeWidth={regionFilter === zone.id ? 2.2 : 1.1}
                      strokeOpacity={0.75}
                    />
                    <text
                      x={zone.center.x}
                      y={zone.center.y - 54}
                      textAnchor="middle"
                      fill="#E5E7EB"
                      fontSize="11"
                      fontWeight="600"
                      letterSpacing="0.04em"
                    >
                      {zone.name.toUpperCase()}
                    </text>
                  </g>
                );
              })}

              {edges.map((edge) => {
                const a = sitePositions[edge.from];
                const b = sitePositions[edge.to];
                if (!a || !b) return null;
                const siteA = siteById.get(edge.from);
                const siteB = siteById.get(edge.to);
                const matchesRegion =
                  regionFilter === 'all' ||
                  siteA?.regionId === regionFilter ||
                  siteB?.regionId === regionFilter;
                const isSelectedAdj = edge.from === selectedSite.id || edge.to === selectedSite.id;
                return (
                  <line
                    key={edge.id}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={isSelectedAdj ? '#E5B85C' : '#94A3B8'}
                    strokeWidth={isSelectedAdj ? 2.2 : overlay === 'roads' ? 1 : 0.7}
                    strokeOpacity={isSelectedAdj ? 0.95 : matchesRegion ? (overlay === 'roads' ? 0.34 : 0.16) : 0.05}
                    strokeDasharray={edge.days > 2 ? '3 3' : undefined}
                  />
                );
              })}

              {sites.map((site) => {
                const pt = sitePositions[site.id];
                if (!pt) return null;
                const inFilter = regionFilter === 'all' || site.regionId === regionFilter;
                const isSelected = site.id === selectedSite.id;
                const isFort = site.id === 'fort-wayfarer';
                const hasYield = Object.keys(site.weeklyYield ?? {}).length > 0;
                const isThreat = threatSiteSet.has(site.id);

                const isReclaimed = reclaimedSet.has(site.id);
                let fill = isReclaimed ? '#52C28E' : '#CBD5E1';
                if (isFort) fill = '#E5B85C';
                else if (overlay === 'discovery') {
                  fill =
                    isReclaimed || site.initialDiscovery === 'known'
                      ? '#52C28E'
                      : site.initialDiscovery === 'rumored'
                        ? '#D4A24C'
                        : '#475569';
                } else if (overlay === 'yields') {
                  fill = hasYield ? '#52C28E' : '#475569';
                } else if (overlay === 'threats') {
                  fill = isThreat ? '#EF4444' : '#475569';
                }

                const radius = isFort ? 7.5 : isSelected ? 6.5 : isThreat && overlay === 'threats' ? 5.5 : 4;

                return (
                  <g
                    key={site.id}
                    opacity={inFilter ? 1 : 0.15}
                    className="cursor-pointer"
                    onClick={() => setSelectedSiteId(site.id)}
                  >
                    {isSelected && (
                      <circle cx={pt.x} cy={pt.y} r={11} fill="none" stroke="#E5B85C" strokeWidth="1.8" />
                    )}
                    <circle cx={pt.x} cy={pt.y} r={radius} fill={fill} stroke="#0F131B" strokeWidth="1.2" />
                    <title>{`${site.name} (Lv ${site.level} · ${site.kind})`}</title>
                  </g>
                );
              })}
            </svg>
          </div>

          <aside className="xl:col-span-4 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-4">
            <BiomePlateCard
              src={biomePlateUrl}
              slotType="Territory Biome Plate"
              title={`${selectedRegion.name} — ${selectedSite.name}`}
              caption={selectedRegion.theme}
            />
            <div className="space-y-1.5">
              <p className="text-xs text-[#D4A24C] tabular-nums">
                {selectedRegion.name} · Lv {selectedSite.level} · {selectedSite.kind} · {selectedSite.initialDiscovery}
              </p>
              <h3 className="text-lg font-display font-semibold text-[#F3F4F6]">{selectedSite.name}</h3>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">{selectedSite.challenge}</p>
            </div>
            <div className="border-t border-white/10 pt-3 space-y-2">
              <p className="text-xs font-medium text-[#9CA3AF]">Weekly Site Yield</p>
              <p className="text-sm text-[#F3F4F6] tabular-nums">
                {Object.keys(selectedSite.weeklyYield ?? {}).length > 0
                  ? Object.entries(selectedSite.weeklyYield)
                      .map(([k, v]) => `+${v} ${RESOURCE_LABELS[k] ?? k}`)
                      .join(' · ')
                  : 'Strategic / Story Node (no raw resource extraction)'}
              </p>
            </div>
            <div className="border-t border-white/10 pt-3 space-y-2">
              <p className="text-xs font-medium text-[#9CA3AF] tabular-nums">
                Connected Survey Roads ({adjacentRoutes.length})
              </p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {adjacentRoutes.map((edge) => {
                  const destId = edge.from === selectedSite.id ? edge.to : edge.from;
                  const dest = siteById.get(destId);
                  if (!dest) return null;
                  return (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => setSelectedSiteId(dest.id)}
                      className="w-full flex items-center justify-between text-left px-2.5 py-1.5 rounded border border-white/10 hover:border-[#D4A24C]/60 bg-[#151A24] text-xs"
                    >
                      <span className="text-[#F3F4F6] truncate">{dest.name}</span>
                      <span className="text-[#9CA3AF] tabular-nums shrink-0 ml-2">
                        {edge.days}d · Lv {dest.level}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </section>

      <FrontierSettlementBoard threats={threats} factions={factions} />
      <FrontierOperationsDeck />
    </div>
  );
};
