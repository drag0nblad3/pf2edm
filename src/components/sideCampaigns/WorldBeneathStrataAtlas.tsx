import React, { useMemo, useState } from 'react';
import topologyRaw from '../../data/campaigns/the-world-beneath/topology.plan.json';
import delveRaw from '../../data/campaigns/the-world-beneath/delve-logistics-ripples-deduction.plan.json';
import { useWorldBeneathChamberPlate } from '../../data/sideCampaignArtAtlas';
import {
  BiomePlateCard,
  CampaignHeroBanner,
  WorldBeneathEndingCard,
  WorldBeneathRelicBadge,
} from './SideCampaignArtFrame';
import {
  findShortestDarklandsRoute,
  WORLD_BENEATH_NODE_COORDS,
  WORLD_BENEATH_STRATA_BANDS,
  WORLD_BENEATH_VIEWBOX,
} from './sideCampaignLayouts';
import { SideCampaignSpriteGallery } from './SideCampaignSpriteGallery';
import { WorldBeneathExpeditionDeck } from './WorldBeneathExpeditionDeck';
import { WorldBeneathExpansionDeck } from './WorldBeneathExpansionDeck';
import { WorldBeneathPlayableBar, type WorldBeneathLaunchRequest } from './WorldBeneathPlayableBar';

interface DarklandsRegion {
  id: string;
  name: string;
  typicalPartyLevels: [number, number];
  targetCombatEncounters: number;
  targetHazardSites: number;
  theme: string;
  ecology: string;
  darklandsStratum: 'Nar-Voth' | 'Sekamina' | 'Orv';
  golarionFlavor: string;
}

interface DarklandsShortcut {
  id: string;
  from: string;
  to: string;
  unlock: string;
}

interface SecretSynthesisEntry {
  secretId: string;
  requiredEvidenceCount: number;
  relicIds: string[];
  npcFavorIds: string[];
  eventIds: string[];
  synthesis: string;
}

function humanizeId(raw: string): string {
  return raw
    .replace(/^relic-/, '')
    .replace(/^.*\.puzzle\./, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const WorldBeneathStrataAtlas: React.FC = () => {
  const regions = topologyRaw.regions as unknown as DarklandsRegion[];
  const ordinaryConnections = topologyRaw.ordinaryConnections;
  const shortcuts = topologyRaw.shortcuts as unknown as DarklandsShortcut[];
  const logisticsByRegion = useMemo(
    () => new Map(delveRaw.regionLogistics.map((l) => [l.regionId, l])),
    []
  );
  const regionById = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions]);
  const secrets = delveRaw.secretSynthesis as unknown as SecretSynthesisEntry[];

  const [selectedRegionId, setSelectedRegionId] = useState<string>('iron-roads');
  const [unlockedShortcuts, setUnlockedShortcuts] = useState<string[]>(['freight-lift']);
  const [activeRipples, setActiveRipples] = useState<string[]>(['ripple-cistern-flow']);
  const [discoveredClues, setDiscoveredClues] = useState<string[]>([
    'relic-lockkeepers-gauge',
    'jorek-slate',
    'relic-spore-amber-lens',
    'speaker-of-threads',
  ]);
  const [pendingLaunch, setPendingLaunch] = useState<WorldBeneathLaunchRequest | null>(null);
  const [liveDelve, setLiveDelve] = useState<{
    currentRegionId: string;
    partyLevel: number;
    scoutedRegionIds: readonly string[];
    clearedEncounterIds: readonly string[];
  }>({ currentRegionId: 'gateworks', partyLevel: 1, scoutedRegionIds: ['gateworks'], clearedEncounterIds: [] });

  const unlockedSet = useMemo(() => new Set(unlockedShortcuts), [unlockedShortcuts]);
  const activeRippleSet = useMemo(() => new Set(activeRipples), [activeRipples]);
  const discoveredClueSet = useMemo(() => new Set(discoveredClues), [discoveredClues]);

  const route = useMemo(
    () => findShortestDarklandsRoute(selectedRegionId, unlockedSet, ordinaryConnections, shortcuts),
    [selectedRegionId, unlockedSet, ordinaryConnections, shortcuts]
  );

  const routeEdgeSet = useMemo(() => {
    const pairs = new Set<string>();
    for (let i = 0; i < route.path.length - 1; i++) {
      pairs.add(`${route.path[i]}::${route.path[i + 1]}`);
      pairs.add(`${route.path[i + 1]}::${route.path[i]}`);
    }
    return pairs;
  }, [route.path]);

  const selectedRegion = regionById.get(selectedRegionId) ?? regions[0];
  const selectedLogistics = logisticsByRegion.get(selectedRegion.id);
  const chamberPlateUrl = useWorldBeneathChamberPlate(selectedRegion.id);

  // Apply active cross-layer ripple supply reductions
  const rippleSavings = useMemo(() => {
    let light = 0;
    let rations = 0;
    for (const r of delveRaw.crossLayerRipples) {
      if (activeRippleSet.has(r.id) && r.affectedRegions.some((rid) => route.path.includes(rid))) {
        light += r.lightReduction;
        rations += r.rationReduction;
      }
    }
    return { light, rations };
  }, [activeRippleSet, route.path]);

  const netLightCost = Math.max(1, route.estimatedLightCost - rippleSavings.light);
  const netRationCost = Math.max(1, route.estimatedRationCost - rippleSavings.rations);

  const synthesizedSecrets = useMemo(() => {
    const unlocked = new Set<string>();
    for (const s of secrets) {
      const clues = [...s.relicIds, ...s.npcFavorIds, ...s.eventIds];
      const count = clues.filter((c) => discoveredClueSet.has(c)).length;
      if (count >= s.requiredEvidenceCount) unlocked.add(s.secretId);
    }
    return unlocked;
  }, [secrets, discoveredClueSet]);

  const toggleItem = (id: string, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-8">
      {/* Header Banner & Live Delve Bar */}
      <CampaignHeroBanner campaignId="world-beneath" eyebrow="Vertical Descent Key Art · Nar-Voth to Orv" />
      <WorldBeneathPlayableBar
        selectedRegionId={selectedRegion.id}
        netLightCost={netLightCost}
        netRationCost={netRationCost}
        pendingLaunch={pendingLaunch}
        onConsumePendingLaunch={() => setPendingLaunch(null)}
        onSyncLiveState={setLiveDelve}
      />

      {/* Layer 1: 3-Stratum Vertical Geological Cross-Section & Live BFS Tether */}
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 1 · Subterranean Elevation Atlas</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              3-Stratum Darklands Cross-Section &amp; Expedition Tether
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Click any chamber to compute shortest surface-to-target descent; click dashed shaft lines to toggle shortcut locks.
            </p>
          </div>
          <div className="text-xs text-[#CBD5E1] tabular-nums">
            Route from Gateworks: <span className="text-[#E5B85C] font-semibold">{route.hops} hops</span> ·{' '}
            Light {netLightCost} · Rations {netRationCost}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Interactive Vertical Strata SVG */}
          <div className="xl:col-span-8 rounded-lg border border-white/10 bg-[#0F131B] p-3">
            <svg
              viewBox={`0 0 ${WORLD_BENEATH_VIEWBOX.width} ${WORLD_BENEATH_VIEWBOX.height}`}
              className="w-full h-auto block"
              role="img"
              aria-label="The World Beneath 3-stratum geological cross-section"
            >
              {/* Surface Horizon */}
              <rect x="0" y="0" width={WORLD_BENEATH_VIEWBOX.width} height="56" fill="rgba(148,163,184,0.06)" />
              <line x1="0" y1="56" x2={WORLD_BENEATH_VIEWBOX.width} y2="56" stroke="rgba(229,184,92,0.45)" strokeWidth="1.5" />
              <text x="20" y="34" fill="#CBD5E1" fontSize="11" fontWeight="600" letterSpacing="0.08em">
                SURFACE · FIVE KINGS FOOTHILLS · EXPEDITION CAMP
              </text>
              <line x1="540" y1="42" x2="540" y2="98" stroke="#E5B85C" strokeWidth="2" strokeDasharray="3 3" />

              {/* 3 Geological Strata Bands */}
              {WORLD_BENEATH_STRATA_BANDS.map((band) => (
                <g key={band.id}>
                  <rect
                    x="8"
                    y={band.yStart}
                    width={WORLD_BENEATH_VIEWBOX.width - 16}
                    height={band.height}
                    rx="6"
                    fill={band.fill}
                    stroke={band.accent}
                    strokeOpacity="0.25"
                  />
                  <text x="22" y={band.yStart + 24} fill={band.accent} fontSize="12" fontWeight="700" letterSpacing="0.06em">
                    {band.label.toUpperCase()}
                  </text>
                  <text x="22" y={band.yStart + 40} fill="#9CA3AF" fontSize="10">
                    {band.depthLabel} · {band.levelLabel}
                  </text>
                </g>
              ))}

              {/* 29 Ordinary Passages */}
              {ordinaryConnections.map((conn) => {
                const a = WORLD_BENEATH_NODE_COORDS[conn.from];
                const b = WORLD_BENEATH_NODE_COORDS[conn.to];
                if (!a || !b) return null;
                const onRoute = routeEdgeSet.has(`${conn.from}::${conn.to}`);
                return (
                  <line
                    key={conn.id}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={onRoute ? '#E5B85C' : '#64748B'}
                    strokeWidth={onRoute ? 3 : 1.3}
                    strokeOpacity={onRoute ? 0.95 : 0.35}
                  />
                );
              })}

              {/* 10 Clickable Shortcut Shafts */}
              {shortcuts.map((sc) => {
                const a = WORLD_BENEATH_NODE_COORDS[sc.from];
                const b = WORLD_BENEATH_NODE_COORDS[sc.to];
                if (!a || !b) return null;
                const isOpen = unlockedSet.has(sc.id);
                const used = route.usedShortcutIds.includes(sc.id);
                return (
                  <g
                    key={sc.id}
                    className="cursor-pointer"
                    onClick={() => toggleItem(sc.id, setUnlockedShortcuts)}
                  >
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={used ? '#52C28E' : isOpen ? '#38BDF8' : '#475569'}
                      strokeWidth={used ? 3.2 : isOpen ? 2 : 1.4}
                      strokeDasharray={isOpen ? '6 3' : '2 4'}
                    />
                    <title>{`${humanizeId(sc.id)} (${isOpen ? 'Unlocked' : 'Locked'}) — ${sc.unlock}`}</title>
                  </g>
                );
              })}

              {/* Active Cross-Layer Ripple Arcs */}
              {delveRaw.crossLayerRipples
                .filter((r) => activeRippleSet.has(r.id))
                .map((ripple) => {
                  const sourceId = ripple.affectedRegions[0];
                  const src = WORLD_BENEATH_NODE_COORDS[sourceId];
                  if (!src) return null;
                  return ripple.affectedRegions.slice(1).map((targetId) => {
                    const dst = WORLD_BENEATH_NODE_COORDS[targetId];
                    if (!dst) return null;
                    const mx = (src.x + dst.x) / 2 + 28;
                    const my = (src.y + dst.y) / 2;
                    return (
                      <path
                        key={`${ripple.id}-${targetId}`}
                        d={`M ${src.x} ${src.y} Q ${mx} ${my} ${dst.x} ${dst.y}`}
                        fill="none"
                        stroke="#A78BFA"
                        strokeWidth="1.8"
                        strokeOpacity="0.7"
                      />
                    );
                  });
                })}

              {/* 22 Darklands Region Nodes */}
              {regions.map((reg) => {
                const pt = WORLD_BENEATH_NODE_COORDS[reg.id];
                if (!pt) return null;
                const isSelected = reg.id === selectedRegion.id;
                const isPartyHere = reg.id === liveDelve.currentRegionId;
                const inPath = route.path.includes(reg.id);
                const logistics = logisticsByRegion.get(reg.id);
                return (
                  <g
                    key={reg.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedRegionId(reg.id)}
                  >
                    <rect
                      x={pt.x - 58}
                      y={pt.y - 16}
                      width="116"
                      height="32"
                      rx="6"
                      fill={isPartyHere ? '#2B2246' : isSelected ? '#232B3D' : '#131824'}
                      stroke={isPartyHere ? '#A78BFA' : isSelected ? '#E5B85C' : inPath ? '#52C28E' : 'rgba(255,255,255,0.22)'}
                      strokeWidth={isPartyHere || isSelected ? 2 : inPath ? 1.6 : 1}
                    />
                    <text x={pt.x} y={pt.y - 2} textAnchor="middle" fill="#F3F4F6" fontSize="10" fontWeight="600">
                      {isPartyHere ? `★ ${reg.name}` : reg.name}
                    </text>
                    <text x={pt.x} y={pt.y + 10} textAnchor="middle" fill="#9CA3AF" fontSize="8.5">
                      Lv {reg.typicalPartyLevels[0]}–{reg.typicalPartyLevels[1]} · {logistics?.hasWaystation ? 'Waystation' : 'Wild'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Chamber & Shortcut Controls */}
          <aside className="xl:col-span-4 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-4">
            <BiomePlateCard
              src={chamberPlateUrl}
              slotType={`${selectedRegion.darklandsStratum} Chamber Plate`}
              title={selectedRegion.name}
              caption={selectedRegion.theme}
            />
            <div className="space-y-1.5">
              <p className="text-xs text-[#D4A24C] tabular-nums">
                {selectedRegion.darklandsStratum} · Lv {selectedRegion.typicalPartyLevels[0]}–{selectedRegion.typicalPartyLevels[1]} ·{' '}
                {selectedRegion.targetCombatEncounters} combats · {selectedRegion.targetHazardSites} hazards
              </p>
              <h3 className="text-lg font-display font-semibold text-[#F3F4F6]">{selectedRegion.name}</h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">{selectedRegion.golarionFlavor}</p>
            </div>

            {/* Live Tether Readout */}
            <div className="rounded border border-white/10 bg-[#151A24] p-3 space-y-1.5 text-xs">
              <p className="font-semibold text-[#F3F4F6]">Live Surface Tether Path</p>
              <p className="text-[#CBD5E1] leading-relaxed">
                {route.path.map((id) => regionById.get(id)?.name ?? id).join(' → ')}
              </p>
              <p className="text-[#9CA3AF] tabular-nums">
                Camp Watch Risk: {selectedLogistics?.campWatchRisk ?? 'unknown'} · Supply Burn: {netLightCost} Light /{' '}
                {netRationCost} Rations
                {rippleSavings.light + rippleSavings.rations > 0
                  ? ` (saved ${rippleSavings.light}L / ${rippleSavings.rations}R via ripples)`
                  : ''}
              </p>
            </div>

            {/* Unlockable Vertical Shortcuts */}
            <div className="border-t border-white/10 pt-3 space-y-2">
              <p className="text-xs font-medium text-[#9CA3AF] tabular-nums">
                Vertical Shortcuts ({unlockedShortcuts.length}/{shortcuts.length} open)
              </p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {shortcuts.map((sc) => {
                  const open = unlockedSet.has(sc.id);
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => toggleItem(sc.id, setUnlockedShortcuts)}
                      className={`w-full flex items-center justify-between text-left px-2.5 py-1.5 rounded border text-xs transition-colors ${
                        open
                          ? 'bg-[#52C28E]/15 border-[#52C28E]/60 text-[#F3F4F6]'
                          : 'bg-[#151A24] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                      }`}
                    >
                      <span className="truncate">{humanizeId(sc.id)}</span>
                      <span className="shrink-0 ml-2 text-[11px]">{open ? 'Open' : 'Locked'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>

        {/* Cross-Layer World Ripples Toggle Strip */}
        <div className="border-t border-white/10 pt-4 space-y-2">
          <p className="text-xs font-medium text-[#9CA3AF]">
            Cross-Layer World Ripples (toggle resolved engineering puzzles to inspect cascading Darklands supply relief)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
            {delveRaw.crossLayerRipples.map((r) => {
              const active = activeRippleSet.has(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleItem(r.id, setActiveRipples)}
                  className={`text-left p-2.5 rounded-lg border text-xs transition-colors ${
                    active
                      ? 'bg-[#A78BFA]/15 border-[#A78BFA] text-[#F3F4F6]'
                      : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                  }`}
                >
                  <p className="font-medium text-[#F3F4F6]">{humanizeId(r.id.replace('ripple-', ''))}</p>
                  <p className="text-[11px] text-[#9CA3AF] mt-0.5 tabular-nums">
                    -{r.lightReduction} Light · -{r.rationReduction} Rations · {r.affectedRegions.length} chambers
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <WorldBeneathExpansionDeck
        selectedRegionId={selectedRegion.id}
        onSelectRegion={setSelectedRegionId}
        liveScouted={liveDelve.scoutedRegionIds.includes(selectedRegion.id)}
        clearedEncounterIds={liveDelve.clearedEncounterIds}
        onLaunchEncounter={(req) => setPendingLaunch(req)}
      />

      {/* Layer 2: Interactive Buried-Truth Deduction Web & Ending Synthesis */}
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 2 · Wayfinder Evidence Corkboard</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              Buried-Truth Deduction Web &amp; Heart Ending Synthesis
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Click any Relic, NPC Favor, or Puzzle Clue below to toggle evidence and watch the 8 secrets synthesize into the 5 Heart endings.
            </p>
          </div>
          <p className="text-xs text-[#CBD5E1] tabular-nums">
            {discoveredClues.length} clues pinned · {synthesizedSecrets.size}/{secrets.length} secrets synthesized
          </p>
        </div>

        {/* 8 Secret Synthesis Nodes */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {secrets.map((secret) => {
            const unlocked = synthesizedSecrets.has(secret.secretId);
            const allClues = [
              ...secret.relicIds.map((id) => ({ id, kind: 'Relic' })),
              ...secret.npcFavorIds.map((id) => ({ id, kind: 'Favor' })),
              ...secret.eventIds.map((id) => ({ id, kind: 'Puzzle' })),
            ];
            const foundCount = allClues.filter((c) => discoveredClueSet.has(c.id)).length;
            return (
              <div
                key={secret.secretId}
                className={`rounded-lg border p-3.5 space-y-2.5 transition-colors ${
                  unlocked
                    ? 'bg-[#D4A24C]/10 border-[#D4A24C]/70'
                    : 'bg-[#0F131B] border-white/10'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-display font-semibold text-[#F3F4F6]">
                    {humanizeId(secret.secretId)}
                  </h3>
                  <span className={`text-[11px] tabular-nums ${unlocked ? 'text-[#52C28E]' : 'text-[#9CA3AF]'}`}>
                    {foundCount}/{secret.requiredEvidenceCount}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {allClues.map((clue) => {
                    const pinned = discoveredClueSet.has(clue.id);
                    return (
                      <button
                        key={clue.id}
                        type="button"
                        onClick={() => toggleItem(clue.id, setDiscoveredClues)}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] text-left transition-colors ${
                          pinned
                            ? 'bg-[#52C28E]/18 border-[#52C28E] text-[#F3F4F6]'
                            : 'bg-[#151A24] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                        }`}
                      >
                        {clue.kind === 'Relic' && (
                          <WorldBeneathRelicBadge relicId={clue.id} label={humanizeId(clue.id)} />
                        )}
                        <span>
                          {clue.kind}: {humanizeId(clue.id)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className={`text-xs leading-relaxed ${unlocked ? 'text-[#F3F4F6]' : 'text-[#64748B]'}`}>
                  {unlocked ? secret.synthesis : 'Pin at least 2 linked clues to synthesize this Darklands truth.'}
                </p>
              </div>
            );
          })}
        </div>

        {/* 5 Heart Ending Insights Illuminated by Synthesized Secrets */}
        <div className="border-t border-white/10 pt-4 space-y-2.5">
          <p className="text-xs font-medium text-[#D4A24C]">Heart of the Vault — 5 Illuminated Ending Paths</p>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {delveRaw.endingInsights.map((ending) => {
              const litCount = ending.illuminatedBySecrets.filter((sid) => synthesizedSecrets.has(sid)).length;
              return (
                <WorldBeneathEndingCard
                  key={ending.endingId}
                  endingId={ending.endingId}
                  title={humanizeId(ending.endingId)}
                  litCount={litCount}
                  totalSecrets={ending.illuminatedBySecrets.length}
                  insight={ending.insight}
                />
              );
            })}
          </div>
        </div>
      </section>

      <WorldBeneathExpeditionDeck
        routePath={route.path}
        netLightCost={netLightCost}
        netRationCost={netRationCost}
        discoveredClues={discoveredClues}
        synthesizedSecrets={synthesizedSecrets}
        onToggleClue={(clueId) => toggleItem(clueId, setDiscoveredClues)}
      />

      <SideCampaignSpriteGallery
        campaignId="world-beneath"
        accentClass="text-[#A78BFA]"
        heading="The World Beneath — Darklands Creature Standees"
        subtitle="16 Nar-Voth, Sekamina, and Orv subterranean enemy standees automatically matched to delve encounters."
        defaultCollapsed
      />
    </div>
  );
};
