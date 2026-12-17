import React, { useMemo, useState } from 'react';
import settlementRaw from '../../data/campaigns/beyond-the-frontier/settlement.json';
import { FrontierBuildingTile, FrontierFactionCrest, FrontierThreatPortrait } from './SideCampaignArtFrame';
import { FrontierFinaleEpiloguesStrip } from './SideCampaignShowcasePanels';
import { WAYFARER_BLUEPRINT_VIEWBOX, WAYFARER_DISTRICT_PLOTS } from './sideCampaignLayouts';

export interface FrontierThreatItem {
  id: string;
  name: string;
  minLevel: number;
  maxLevel: number;
  siteIds: string[];
  escalation: string;
  resolution: string;
  maxPressure: number;
  golarionFlavor: string;
}

export interface FrontierFactionItem {
  id: string;
  name: string;
  homeLocationId: string;
  goal: string;
  initialRelationship: string;
  golarionFlavor: string;
}

interface FrontierSettlementBoardProps {
  threats: FrontierThreatItem[];
  factions: FrontierFactionItem[];
}

const STANDING_STEPS = ['Hostile', 'Wary', 'Neutral', 'Friendly', 'Allied'] as const;
const RESOURCE_LABELS: Record<string, string> = {
  provisions: 'Provisions',
  materials: 'Materials',
  industry: 'Industry',
  treasury: 'Treasury',
};

function buildClockWedgePath(cx: number, cy: number, r: number, index: number, total: number): string {
  const startAngle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
  const endAngle = -Math.PI / 2 + ((index + 1) * 2 * Math.PI) / total;
  const x1 = cx + r * Math.cos(startAngle);
  const y1 = cy + r * Math.sin(startAngle);
  const x2 = cx + r * Math.cos(endAngle);
  const y2 = cy + r * Math.sin(endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
}

export const FrontierSettlementBoard: React.FC<FrontierSettlementBoardProps> = ({ threats, factions }) => {
  const [plotTiers, setPlotTiers] = useState<Record<string, number>>({
    administration: 1,
    housing: 1,
    agriculture: 1,
    defenses: 1,
  });
  const [threatPressure, setThreatPressure] = useState<Record<string, number>>(() =>
    Object.fromEntries(threats.map((t, i) => [t.id, i < 2 ? 2 : i === 2 ? 1 : 0]))
  );
  const [factionStanding, setFactionStanding] = useState<Record<string, number>>(() =>
    Object.fromEntries(factions.map((f, i) => [f.id, i === 0 ? 3 : 2]))
  );

  const economySummary = useMemo(() => {
    const baseCaps = settlementRaw.initialStockCaps as Record<string, number>;
    const baseStock = settlementRaw.initialStock as Record<string, number>;
    const logisticsBonus = (plotTiers.logistics ?? 0) * 6;
    const weeklyDelta: Record<string, number> = {
      provisions: (plotTiers.agriculture ?? 0) * 3 - settlementRaw.weeklyUpkeep.provisions,
      materials: (plotTiers.construction ?? 0) * 2 + (plotTiers.smithing ?? 0),
      industry: (plotTiers.smithing ?? 0) + (plotTiers.alchemy ?? 0) + (plotTiers.arcane ?? 0),
      treasury: (plotTiers.commerce ?? 0) * 3 - settlementRaw.weeklyUpkeep.treasury,
    };
    const builtCount = Object.values(plotTiers).filter((t) => t > 0).length;
    const totalTiers = Object.values(plotTiers).reduce((a, b) => a + b, 0);
    return {
      builtCount,
      totalTiers,
      crews:
        settlementRaw.initialCrews +
        ((plotTiers.construction ?? 0) >= 2 ? 1 : 0) +
        ((plotTiers.housing ?? 0) >= 2 ? 1 : 0),
      resources: settlementRaw.resourceKeys.map((key) => {
        const cap = (baseCaps[key] ?? 24) + logisticsBonus;
        const stock = Math.min(cap, Math.max(0, (baseStock[key] ?? 0) + Math.max(0, weeklyDelta[key] ?? 0)));
        return { key, label: RESOURCE_LABELS[key] ?? key, stock, cap, delta: weeklyDelta[key] ?? 0 };
      }),
    };
  }, [plotTiers]);

  const cyclePlotTier = (familyId: string) => {
    setPlotTiers((prev) => ({ ...prev, [familyId]: ((prev[familyId] ?? 0) + 1) % 3 }));
  };

  return (
    <div className="space-y-8">
      {/* Layer 2: Fort Wayfarer Settlement Architectural Blueprint */}
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 2 · Fort Wayfarer Master Plan</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              16-Plot Settlement District Blueprint
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Click any district plot to cycle Unbuilt → Tier I → Tier II and preview live settlement economy bars.
            </p>
          </div>
          <p className="text-xs text-[#CBD5E1] tabular-nums">
            {economySummary.builtCount}/16 plots active · {economySummary.totalTiers} total tiers · {economySummary.crews} build crews
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {economySummary.resources.map((res) => (
            <div key={res.key} className="rounded-lg border border-white/10 bg-[#0F131B] p-3">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-[#9CA3AF]">{res.label}</span>
                <span className="text-[#F3F4F6] font-medium tabular-nums">
                  {res.stock}/{res.cap}{' '}
                  <span className={res.delta >= 0 ? 'text-[#52C28E]' : 'text-[#F87171]'}>
                    ({res.delta >= 0 ? `+${res.delta}` : res.delta}/wk)
                  </span>
                </span>
              </div>
              <svg
                viewBox="0 0 100 4"
                preserveAspectRatio="none"
                className="w-full h-1.5 rounded mt-2 overflow-hidden block"
                aria-hidden="true"
              >
                <rect x={0} y={0} width={100} height={4} fill="rgba(255,255,255,0.1)" />
                <rect
                  x={0}
                  y={0}
                  width={Math.min(100, Math.round((res.stock / Math.max(1, res.cap)) * 100))}
                  height={4}
                  fill="#D4A24C"
                />
              </svg>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3">
          <svg
            viewBox={`0 0 ${WAYFARER_BLUEPRINT_VIEWBOX.width} ${WAYFARER_BLUEPRINT_VIEWBOX.height}`}
            className="w-full h-auto block"
            role="img"
            aria-label="Fort Wayfarer interactive 16-plot district blueprint"
          >
            {[
              { label: 'CITADEL WARD', x: 32, y: 28, w: 398, h: 194 },
              { label: 'MARKET QUARTER', x: 490, y: 28, w: 398, h: 194 },
              { label: 'ASHWATER WHARF', x: 32, y: 230, w: 398, h: 176 },
              { label: 'OUTER PALISADE & ARCANA', x: 490, y: 230, w: 398, h: 176 },
            ].map((ward) => (
              <g key={ward.label}>
                <rect
                  x={ward.x}
                  y={ward.y}
                  width={ward.w}
                  height={ward.h}
                  rx="8"
                  fill="rgba(255,255,255,0.02)"
                  stroke="rgba(255,255,255,0.12)"
                  strokeDasharray="5 4"
                />
                <text x={ward.x + 14} y={ward.y + 22} fill="#9CA3AF" fontSize="10.5" fontWeight="600" letterSpacing="0.06em">
                  {ward.label}
                </text>
              </g>
            ))}

            <line x1="460" y1="20" x2="460" y2="408" stroke="#38BDF8" strokeOpacity="0.28" strokeWidth="14" />
            <text x="460" y="216" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" transform="rotate(-90 460 216)">
              ASHWATER MILLRACE
            </text>

            {WAYFARER_DISTRICT_PLOTS.map((plot) => {
              const tier = plotTiers[plot.familyId] ?? 0;
              const fill =
                tier === 0 ? '#151A24' : tier === 1 ? 'rgba(212,162,76,0.16)' : 'rgba(82,194,142,0.18)';
              const stroke = tier === 0 ? 'rgba(255,255,255,0.16)' : tier === 1 ? '#D4A24C' : '#52C28E';
              return (
                <g key={plot.familyId} className="cursor-pointer" onClick={() => cyclePlotTier(plot.familyId)}>
                  <rect
                    x={plot.x}
                    y={plot.y}
                    width={plot.w}
                    height={plot.h}
                    rx="6"
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={tier > 0 ? 1.6 : 1}
                    strokeDasharray={tier === 0 ? '4 3' : undefined}
                  />
                  <text x={plot.x + 10} y={plot.y + 22} fill="#F3F4F6" fontSize="12" fontWeight="600">
                    {plot.label}
                  </text>
                  <text x={plot.x + 10} y={plot.y + 39} fill="#9CA3AF" fontSize="10">
                    {plot.produces}
                  </text>
                  <text x={plot.x + plot.w - 10} y={plot.y + 22} textAnchor="end" fill={stroke} fontSize="10.5" fontWeight="600">
                    {tier === 0 ? 'Unbuilt' : `Tier ${tier}`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {WAYFARER_DISTRICT_PLOTS.map((plot) => (
            <FrontierBuildingTile
              key={plot.familyId}
              familyId={plot.familyId}
              label={plot.label}
              produces={plot.produces}
              tier={plotTiers[plot.familyId] ?? 0}
              onClick={() => cyclePlotTier(plot.familyId)}
            />
          ))}
        </div>
      </section>

      {/* Layer 3: Threat Pressure Radial Clocks + Faction Diplomacy Spectrum */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
          <div className="border-b border-white/10 pb-3">
            <p className="text-xs font-medium text-[#D4A24C]">Layer 3A · Frontier Escalation Board</p>
            <h3 className="text-lg font-display font-semibold text-[#F3F4F6] mt-0.5">
              7 Threat Pressure Clocks
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {threats.map((threat) => {
              const current = threatPressure[threat.id] ?? 0;
              return (
                <div key={threat.id} className="rounded-lg border border-white/10 bg-[#0F131B] p-3 flex items-center gap-3">
                  <FrontierThreatPortrait threatId={threat.id} name={threat.name} />
                  <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" aria-label={`${threat.name} clock ${current} of ${threat.maxPressure}`}>
                    {Array.from({ length: threat.maxPressure }).map((_, i) => (
                      <path
                        key={i}
                        d={buildClockWedgePath(32, 32, 27, i, threat.maxPressure)}
                        fill={i < current ? (current >= 4 ? '#EF4444' : '#D4A24C') : '#1E2534'}
                        stroke="#0F131B"
                        strokeWidth="2"
                      />
                    ))}
                    <circle cx="32" cy="32" r="10" fill="#0F131B" />
                    <text x="32" y="36" textAnchor="middle" fill="#F3F4F6" fontSize="10.5" fontWeight="600">
                      {current}/{threat.maxPressure}
                    </text>
                  </svg>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#F3F4F6] truncate">{threat.name}</p>
                    <p className="text-xs text-[#9CA3AF] tabular-nums">
                      Lv {threat.minLevel}–{threat.maxLevel} · {threat.escalation}
                    </p>
                    <div className="flex items-center gap-1.5 mt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setThreatPressure((prev) => ({ ...prev, [threat.id]: Math.max(0, (prev[threat.id] ?? 0) - 1) }))
                        }
                        className="px-2 py-0.5 rounded border border-white/15 text-xs text-[#CBD5E1] hover:border-white/35"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setThreatPressure((prev) => ({
                            ...prev,
                            [threat.id]: Math.min(threat.maxPressure, (prev[threat.id] ?? 0) + 1),
                          }))
                        }
                        className="px-2 py-0.5 rounded border border-white/15 text-xs text-[#CBD5E1] hover:border-[#D4A24C]"
                      >
                        +1 Pressure
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
          <div className="border-b border-white/10 pb-3">
            <p className="text-xs font-medium text-[#D4A24C]">Layer 3B · Regional Diplomacy</p>
            <h3 className="text-lg font-display font-semibold text-[#F3F4F6] mt-0.5">
              6-Faction Standing Spectrum
            </h3>
          </div>
          <div className="space-y-3">
            {factions.map((faction) => {
              const idx = factionStanding[faction.id] ?? 2;
              return (
                <div key={faction.id} className="rounded-lg border border-white/10 bg-[#0F131B] p-3 space-y-2">
                  <div className="flex items-start gap-3">
                    <FrontierFactionCrest factionId={faction.id} name={faction.name} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-medium text-[#F3F4F6] truncate">{faction.name}</span>
                        <span className="text-xs text-[#D4A24C] shrink-0">{STANDING_STEPS[idx]}</span>
                      </div>
                      <p className="text-xs text-[#9CA3AF] leading-snug">{faction.goal}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-5 gap-1 pt-1">
                    {STANDING_STEPS.map((step, sIdx) => (
                      <button
                        key={step}
                        type="button"
                        onClick={() => setFactionStanding((prev) => ({ ...prev, [faction.id]: sIdx }))}
                        className={`py-1 rounded text-[10px] border transition-colors ${
                          sIdx === idx
                            ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                            : 'border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                        }`}
                      >
                        {step}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <FrontierFinaleEpiloguesStrip />
    </div>
  );
};
