import React, { useMemo, useState } from 'react';
import { SideCampaignPlaceholder } from './SideCampaignPlaceholder';
import { WorldBeneathPuzzlesAndDeduction } from './WorldBeneathPuzzlesAndDeduction';
import topologySpec from '../data/campaigns/the-world-beneath/topology.plan.json';
import navData from '../data/campaigns/the-world-beneath/darklands-npcs-and-navigation.plan.json';
import logisticsData from '../data/campaigns/the-world-beneath/delve-logistics-ripples-deduction.plan.json';
import {
  createDarklandsExpeditionState,
  recordDarklandsEvent,
  findShortestDarklandsRoute,
  findNearestSurfaceExit,
  resolveNpcFavor,
} from '../data/campaigns/the-world-beneath/darklandsNavigator.mjs';
import {
  createDelveLogisticsState,
  applyWorldRipple,
  travelDarklandsSegment,
  resupplyAtWaystation,
  evaluateWayfinderDeduction,
} from '../data/campaigns/the-world-beneath/delveLogisticsAndDeduction.mjs';

type WorldBeneathTab = 'map' | 'puzzles' | 'npcs' | 'deduction';

interface WorldBeneathCampaignPanelProps {
  resetSignal: number;
}

export const WorldBeneathCampaignPanel: React.FC<WorldBeneathCampaignPanelProps> = () => {
  const [tab, setTab] = useState<WorldBeneathTab>('map');
  const [navState, setNavState] = useState(() => createDarklandsExpeditionState(navData));
  const [logisticsState, setLogisticsState] = useState(() => createDelveLogisticsState({ currentRegionId: 'gateworks' }));
  const [selectedDestId, setSelectedDestId] = useState<string>('waterways');
  const [travelNotice, setTravelNotice] = useState<string | null>(null);
  const [npcFeedback, setNpcFeedback] = useState<string | null>(null);
  const [collectedRelics, setCollectedRelics] = useState<string[]>(['relic-first-wayfinder']);
  const [factionStandings] = useState<Record<string, number>>({
    'lantern-company': 1, 'iron-compact': 1, 'sepulchral-court': 1, 'mycelial-concord': 1,
    'free-houses': 1, 'blackwater-league': 1, keepers: 1, unbound: 0,
  });

  const currentRegionInfo = useMemo(
    () => logisticsData.regionLogistics.find((r) => r.regionId === logisticsState.currentRegionId)
      ?? logisticsData.regionLogistics[0],
    [logisticsState.currentRegionId],
  );
  const previewRoute = useMemo(
    () => findShortestDarklandsRoute(navState, topologySpec, logisticsState.currentRegionId, selectedDestId),
    [navState, logisticsState.currentRegionId, selectedDestId],
  );
  const nearestSurface = useMemo(
    () => findNearestSurfaceExit(navState, topologySpec, logisticsState.currentRegionId),
    [navState, logisticsState.currentRegionId],
  );
  const deduction = useMemo(
    () => evaluateWayfinderDeduction(collectedRelics, navState.completedNpcFavors, navState.unlockedEvents, logisticsData),
    [collectedRelics, navState.completedNpcFavors, navState.unlockedEvents],
  );

  const triggerEventAndRipple = (eventId: string) => {
    setNavState((prev:ReturnType<typeof createDarklandsExpeditionState>) => recordDarklandsEvent(prev, eventId, navData).state);
    setLogisticsState((prev) => {
      const rip = applyWorldRipple(prev, eventId, logisticsData);
      return rip.ok ? rip.state : prev;
    });
  };

  const handleTravel = () => {
    setTravelNotice(null);
    if (!previewRoute.ok || previewRoute.hops === 0) return;
    const res = travelDarklandsSegment(logisticsState, selectedDestId, (previewRoute.usedShortcuts??[]).length > 0, logisticsData);
    if (res.ok) {
      setLogisticsState(res.state);
      setTravelNotice(res.watchWarning || `Arrived in ${selectedDestId} (-${res.rationCost} rations, -${res.lightCost}h light).`);
    }
  };

  const handleResupply = () => {
    const res = resupplyAtWaystation(logisticsState, logisticsData);
    if (!res.ok) {
      setTravelNotice(res.error || 'No waystation here.');
      return;
    }
    setLogisticsState(res.state);
    setTravelNotice(`Resupplied cleanly at ${res.waystationRegionId} waystation.`);
  };

  const handleResolveNpc = (npcId: string) => {
    const res = resolveNpcFavor(navState, npcId, factionStandings, navData);
    if (!res.ok) {
      setNpcFeedback(res.blockedReason || res.error || 'Requirements not yet met.');
      return;
    }
    setNavState(res.state);
    setNpcFeedback(`Completed "${res.favorTitle}": ${res.payoff}`);
  };

  const toggleRelic = (relicId: string) => {
    setCollectedRelics((prev) => (prev.includes(relicId) ? prev.filter((id) => id !== relicId) : [...prev, relicId]));
  };

  const tabItems: Array<{ id: WorldBeneathTab; label: string }> = [
    { id: 'map', label: 'Map & Logistics' },
    { id: 'puzzles', label: 'Interactive Puzzles' },
    { id: 'npcs', label: 'NPCs & Waystations' },
    { id: 'deduction', label: 'Wayfinder Deduction' },
  ];

  return (
    <div className="space-y-5">
      <SideCampaignPlaceholder
        title={`${currentRegionInfo.regionId.replace(/-/g, ' ')} — ${currentRegionInfo.layer}`}
        subtitle={`Darklands Stratum: ${currentRegionInfo.layer} · Watch Risk: ${currentRegionInfo.campWatchRisk}${currentRegionInfo.hasWaystation ? ' · Waystation Resupply Available' : ''}`}
        aspect="banner"
        slotLabel="Darklands Region Artwork Placeholder"
      />

      <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#D1D5DB] tabular-nums">
          <span>Rations <strong className="text-[#F3F4F6]">{logisticsState.rations}</strong></span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>Light <strong className="text-[#E5B85C]">{logisticsState.lightHours}h</strong></span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>Camp Strain <strong className="text-[#F3F4F6]">{logisticsState.campStrain}/6</strong></span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>Shortcuts <strong className="text-[#62C38E]">{navState.unlockedShortcuts.length}/10</strong></span>
          <span>Surface Exits <strong className="text-[#F3F4F6]">{navState.openSurfaceExits.length}/5</strong></span>
          <span>Secrets <strong className="text-[#E5B85C]">{deduction.synthesizedSecrets.length}/8</strong></span>
        </div>

        <button
          type="button"
          disabled={!currentRegionInfo.hasWaystation}
          onClick={handleResupply}
          className="px-3.5 py-2 rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          Resupply at Waystation
        </button>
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

      {tab === 'map' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <section className="lg:col-span-2 rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#F3F4F6]">16-Region Darklands Topology</h3>
              {nearestSurface.ok && 'accessId' in nearestSurface && (
                <span className="text-xs text-[#9CA3AF] tabular-nums">
                  Nearest Surface Exit: <strong className="text-[#E5B85C]">{nearestSurface.accessId}</strong> ({nearestSurface.hops} hops)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {logisticsData.regionLogistics.map((reg) => {
                const isHere = reg.regionId === logisticsState.currentRegionId;
                const isDest = reg.regionId === selectedDestId;
                return (
                  <button
                    key={reg.regionId}
                    type="button"
                    onClick={() => setSelectedDestId(reg.regionId)}
                    className={`text-left rounded-lg p-2.5 border transition-colors cursor-pointer space-y-0.5 ${
                      isHere
                        ? 'bg-[#D4A24C]/15 border-[#D4A24C]'
                        : isDest
                          ? 'bg-[#161D2C] border-white/40'
                          : 'bg-[#11141B] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="font-semibold text-[#F3F4F6] truncate">{reg.regionId}</div>
                    <div className="text-[11px] text-[#9CA3AF]">
                      {reg.layer}{isHere ? ' · Here' : reg.hasWaystation ? ' · Haven' : ''}
                    </div>
                  </button>
                );
              })}
            </div>

            {previewRoute.ok && (
              <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="text-[#F3F4F6] font-semibold tabular-nums">
                    Shortest Route ({previewRoute.hops} hops): {(previewRoute.path??[]).join(' → ')}
                  </div>
                  <div className="text-[#9CA3AF]">
                    {(previewRoute.usedShortcuts??[]).length > 0
                      ? `Uses unlocked shortcuts: ${(previewRoute.usedShortcuts??[]).join(', ')}`
                      : 'Ordinary Darklands passages (unlock shortcuts to cut hops & light drain)'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={previewRoute.hops === 0}
                  onClick={handleTravel}
                  className="px-3.5 py-2 rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Travel to Region
                </button>
              </div>
            )}

            {travelNotice && <p className="text-xs text-[#E5B85C]">{travelNotice}</p>}
          </section>

          <aside className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4 h-fit">
            <div>
              <h3 className="font-display text-sm font-bold text-[#F3F4F6]">Shortcuts & World Ripples</h3>
              <p className="text-xs text-[#9CA3AF] mt-0.5">Trigger authored milestones to open deep shortcuts.</p>
            </div>
            <div className="space-y-2 text-xs">
              {navData.shortcutTriggers.slice(0, 6).map((sc) => {
                const evId = sc.requiredEventIds[0];
                const unlocked = navState.unlockedShortcuts.includes(sc.shortcutId);
                return (
                  <div key={sc.shortcutId} className="flex items-center justify-between gap-2 pb-2 border-b border-white/5 last:border-0">
                    <div className="min-w-0">
                      <div className="font-medium text-[#F3F4F6] truncate">{sc.shortcutId}</div>
                      <div className="text-[11px] text-[#9CA3AF] truncate">{evId}</div>
                    </div>
                    <button
                      type="button"
                      disabled={unlocked}
                      onClick={() => triggerEventAndRipple(evId)}
                      className="px-2.5 py-1 rounded bg-white/10 hover:bg-[#D4A24C] hover:text-[#11141B] disabled:opacity-45 text-[11px] font-semibold text-[#F3F4F6] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {unlocked ? 'Open' : 'Unlock'}
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {tab === 'npcs' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <section className="lg:col-span-2 rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#F3F4F6]">Darklands Cast & Favors (21)</h3>
              <span className="text-xs text-[#9CA3AF] tabular-nums">{navState.completedNpcFavors.length}/21 completed</span>
            </div>
            {npcFeedback && <p className="text-xs text-[#E5B85C]">{npcFeedback}</p>}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs max-h-[520px] overflow-y-auto pr-1">
              {navData.npcFavors.map((npc) => {
                const done = navState.completedNpcFavors.includes(npc.npcId);
                const eventReady = !npc.requiredEventId || navState.unlockedEvents.includes(npc.requiredEventId);
                return (
                  <div key={npc.npcId} className="rounded-lg bg-[#11141B] border border-white/10 p-3 flex gap-3">
                    <SideCampaignPlaceholder title={npc.npcId.replace(/-/g, ' ')} aspect="portrait" />
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="font-semibold text-[#F3F4F6] truncate">{npc.favorTitle}</div>
                      <div className="text-[11px] text-[#9CA3AF]">{npc.regionId} · {npc.factionId}</div>
                      <p className="text-[11px] text-[#D1D5DB] leading-snug">{npc.request}</p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {!eventReady && npc.requiredEventId && (
                          <button
                            type="button"
                            onClick={() => triggerEventAndRipple(npc.requiredEventId)}
                            className="px-2 py-1 rounded bg-white/10 hover:bg-white/15 text-[11px] text-[#9CA3AF] cursor-pointer whitespace-nowrap"
                          >
                            Log {npc.requiredEventId}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={done}
                          onClick={() => handleResolveNpc(npc.npcId)}
                          className="px-2.5 py-1 rounded bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                        >
                          {done ? 'Completed' : 'Complete Favor'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <aside className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3 h-fit">
            <h3 className="font-display text-sm font-bold text-[#F3F4F6]">Deep Waystation Boards (4)</h3>
            {navData.deepWaystationBoards.map((board) => (
              <div key={board.regionId} className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-1.5 text-xs">
                <div className="font-semibold text-[#E5B85C]">{board.waystationName}</div>
                <div className="text-[11px] text-[#9CA3AF]">{board.regionId} · {board.layer}</div>
                {board.rumors.map((r) => (
                  <p key={r.id} className="text-[#D1D5DB] leading-snug">· {r.lead}</p>
                ))}
              </div>
            ))}
          </aside>
        </div>
      )}

      {(tab === 'puzzles' || tab === 'deduction') && (
        <WorldBeneathPuzzlesAndDeduction
          mode={tab}
          currentRegionId={logisticsState.currentRegionId}
          unlockedShortcuts={navState.unlockedShortcuts}
          collectedRelics={collectedRelics}
          onToggleRelic={toggleRelic}
          onTriggerEventAndRipple={triggerEventAndRipple}
          deduction={deduction}
        />
      )}
    </div>
  );
};
