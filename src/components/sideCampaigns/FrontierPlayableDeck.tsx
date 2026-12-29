import React, { useEffect, useMemo, useState } from 'react';
import defensesRaw from '../../data/campaigns/beyond-the-frontier/defenses.json';
import regionsRaw from '../../data/campaigns/beyond-the-frontier/regions.json';
import { useBattleMapImageSrc } from '../../data/sideCampaignExpansionArtAtlas';
import {
  advanceFrontierWeek,
  buildFrontierUpgrade,
  compileFrontierEncounter,
  createFrontierCampaignState,
  deserializeFrontierState,
  FRONTIER_COMBAT_UPGRADES,
  FRONTIER_STORAGE_KEY,
  getFortCombatBuffs,
  getFrontierEpilogueTracking,
  getSeasonForWeek,
  resolveFrontierBattleMapForRegion,
  runFrontierWeeklyOrder,
  serializeFrontierState,
  settleFrontierEncounter,
  type FrontierCampaignState,
} from '../../lib/campaigns/frontierPlayableRuntime';
import {
  clearSideCampaignSlot,
  getActiveSideSlot,
  readSideCampaignSlotRaw,
  setActiveSideSlot,
  writeSideCampaignSlotRaw,
  type SaveSlotId,
} from '../../lib/campaigns/sideCampaignSaveManager';
import { playSideCampaignSfx } from '../../lib/campaigns/sideCampaignSfx';
import { hydrateSideCampaignEncounterSprites } from '../../data/sideCampaignSpriteAtlas';
import type { CharacterSheet, CombatEncounterData } from '../../types/pf2e';
import { InspectProvider } from '../InspectOverlay';
import { TacticalCombatBoard } from '../TacticalCombatBoard';
import { FrontierMysteriesPanel } from './FrontierMysteriesPanel';
import { SideCampaignSaveBar } from './SideCampaignSaveBar';
import { SideCampaignSpriteGallery } from './SideCampaignSpriteGallery';

interface FrontierPlayableDeckProps {
  selectedSiteId: string;
  reclaimedSiteIdsExternal?: (ids: readonly string[]) => void;
}

interface ActiveFrontierBattle {
  kind: 'expedition' | 'siege';
  targetId: string;
  targetLabel: string;
  encounter: CombatEncounterData;
  party: CharacterSheet[];
}

function loadFrontierSlot(slotId: SaveSlotId): FrontierCampaignState {
  const raw = readSideCampaignSlotRaw('frontier', slotId, FRONTIER_STORAGE_KEY);
  return (raw && deserializeFrontierState(raw)) || createFrontierCampaignState();
}

export const FrontierPlayableDeck: React.FC<FrontierPlayableDeckProps> = ({
  selectedSiteId,
  reclaimedSiteIdsExternal,
}) => {
  const [activeSlot, setActiveSlot] = useState<SaveSlotId>(() => getActiveSideSlot('frontier'));
  const [state, setState] = useState<FrontierCampaignState>(() => loadFrontierSlot(getActiveSideSlot('frontier')));
  const [activeBattle, setActiveBattle] = useState<ActiveFrontierBattle | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedSite = useMemo(
    () => regionsRaw.sites.find((s) => s.id === selectedSiteId) ?? regionsRaw.sites[1],
    [selectedSiteId],
  );
  const season = getSeasonForWeek(state.week);
  const buffs = useMemo(() => getFortCombatBuffs(state), [state]);
  const epilogues = useMemo(() => getFrontierEpilogueTracking(state), [state]);

  const expeditionMap = useMemo(
    () => resolveFrontierBattleMapForRegion(selectedSite.regionId, false),
    [selectedSite.regionId],
  );
  const siegeMap = useMemo(() => resolveFrontierBattleMapForRegion('fort-wayfarer', true), []);
  const expeditionMapSrc = useBattleMapImageSrc(expeditionMap);
  const siegeMapSrc = useBattleMapImageSrc(siegeMap);

  const hottestThreat = useMemo(() => {
    return [...regionsRaw.threats].sort(
      (a, b) => (state.threatClocks[b.id] ?? 0) - (state.threatClocks[a.id] ?? 0),
    )[0];
  }, [state.threatClocks]);

  const hottestClock = hottestThreat ? (state.threatClocks[hottestThreat.id] ?? 0) : 0;

  useEffect(() => {
    reclaimedSiteIdsExternal?.(state.reclaimedSiteIds);
  }, [state.reclaimedSiteIds, reclaimedSiteIdsExternal]);

  useEffect(() => {
    writeSideCampaignSlotRaw(
      'frontier',
      activeSlot,
      serializeFrontierState(state),
      {
        summary: `Wk ${state.week} (${season}) · Lv ${state.partyLevel} · ${state.reclaimedSiteIds.length} sites secured`,
        alertText: hottestClock >= 5 && hottestThreat ? `Siege Alert: ${hottestThreat.name}` : null,
      },
      FRONTIER_STORAGE_KEY,
    );
  }, [state, activeSlot, season, hottestClock, hottestThreat]);

  const handleSelectSlot = (slotId: SaveSlotId) => {
    setActiveSideSlot('frontier', slotId);
    setActiveSlot(slotId);
    setState(loadFrontierSlot(slotId));
    setActiveBattle(null);
    setNotice(`Loaded ${slotId.replace('-', ' ').toUpperCase()}.`);
  };

  const launchExpedition = async () => {
    const compiled = compileFrontierEncounter(state, {
      kind: 'expedition',
      siteId: selectedSite.id,
      resolvedMapImageUrl: expeditionMapSrc,
    });
    const hydrated = await hydrateSideCampaignEncounterSprites(compiled.encounter, 'frontier', {
      regionId: selectedSite.regionId,
    });
    playSideCampaignSfx('warhorn');
    setActiveBattle({
      kind: 'expedition',
      targetId: selectedSite.id,
      targetLabel: compiled.targetLabel,
      encounter: hydrated,
      party: compiled.buffedParty,
    });
  };

  const launchSiegeDefense = async () => {
    const defense = defensesRaw.defenses[Math.min(defensesRaw.defenses.length - 1, Math.floor((state.partyLevel - 1) / 3))] ?? defensesRaw.defenses[0];
    const compiled = compileFrontierEncounter(state, {
      kind: 'siege',
      defenseId: defense.id,
      resolvedMapImageUrl: siegeMapSrc,
    });
    const hydrated = await hydrateSideCampaignEncounterSprites(compiled.encounter, 'frontier', {
      regionId: 'fort-wayfarer',
    });
    playSideCampaignSfx('warhorn');
    setActiveBattle({
      kind: 'siege',
      targetId: defense.id,
      targetLabel: compiled.targetLabel,
      encounter: hydrated,
      party: compiled.buffedParty,
    });
  };

  const concludeBattle = (victory: boolean) => {
    if (!activeBattle) return;
    const next = settleFrontierEncounter(state, {
      kind: activeBattle.kind,
      targetId: activeBattle.targetId,
      victory,
    });
    setState(next);
    setActiveBattle(null);
    playSideCampaignSfx(victory ? 'crowdSwell' : 'receiptStamp');
    setNotice(next.recentLog[0] ?? null);
  };

  if (activeBattle) {
    return (
      <section className="rounded-xl border border-[#D4A24C]/60 bg-[#0F131B] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#151A24] p-4">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">
              Live Frontier Combat · {activeBattle.kind === 'siege' ? 'Fort Wayfarer Siege' : 'Territory Expedition'}
            </p>
            <h3 className="text-lg font-display font-semibold text-[#F3F4F6]">{activeBattle.targetLabel}</h3>
            {buffs.labels.length > 0 && (
              <p className="text-xs text-[#52C28E] mt-0.5">Active Fort Buffs: {buffs.labels.join(' · ')}</p>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => concludeBattle(true)}
              className="px-3 py-1.5 rounded border border-[#52C28E]/60 bg-[#52C28E]/15 text-[#A7F3D0] hover:bg-[#52C28E]/25 whitespace-nowrap shrink-0"
            >
              Claim Victory
            </button>
            <button
              type="button"
              onClick={() => concludeBattle(false)}
              className="px-3 py-1.5 rounded border border-white/15 bg-[#0F131B] text-[#CBD5E1] hover:text-white whitespace-nowrap shrink-0"
            >
              Withdraw to Fort
            </button>
          </div>
        </div>
        <InspectProvider>
          <TacticalCombatBoard
            encounter={activeBattle.encounter}
            encounterStartSeconds={0}
            party={activeBattle.party}
            worldFlags={[]}
            onComplete={() => concludeBattle(true)}
            onDefeat={() => concludeBattle(false)}
          />
        </InspectProvider>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-[#D4A24C]/45 bg-[#151A24] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-3">
        <div>
          <p className="text-xs font-medium text-[#D4A24C]">
            Playable Frontier Charter · Weekly Turn Clock &amp; Live Tactical Combat
          </p>
          <h2 className="text-xl font-display font-bold text-[#F3F4F6] mt-0.5">
            {state.charterName} — Week {state.week} ({season}) · Lv {state.partyLevel}
          </h2>
          <p className="text-xs text-[#9CA3AF] tabular-nums mt-0.5">
            {state.reclaimedSiteIds.length} reclaimed sites · {state.weeklyOrdersRemaining}/3 weekly orders left · XP {state.xpTowardNextLevel}/1000
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              void launchExpedition();
            }}
            className="px-3.5 py-2 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-semibold hover:bg-[#D4A24C]/35 whitespace-nowrap shrink-0"
          >
            Launch Expedition: {selectedSite.name}
          </button>
          <button
            type="button"
            onClick={() => {
              void launchSiegeDefense();
            }}
            className={`px-3 py-2 rounded border font-medium whitespace-nowrap shrink-0 ${
              hottestClock >= 5
                ? 'border-[#F87171] bg-[#F87171]/20 text-[#FECACA]'
                : 'border-white/15 bg-[#0F131B] text-[#CBD5E1] hover:border-[#D4A24C]'
            }`}
          >
            Defend Fort Siege ({hottestClock}/6)
          </button>
          <button
            type="button"
            onClick={() => {
              const res = advanceFrontierWeek(state);
              setState(res.state);
              playSideCampaignSfx(res.siegeAlertThreatId ? 'warhorn' : 'receiptStamp');
              setNotice(res.state.recentLog[0] ?? null);
            }}
            className="px-3 py-2 rounded border border-[#52C28E]/60 bg-[#52C28E]/12 text-[#A7F3D0] hover:bg-[#52C28E]/20 whitespace-nowrap shrink-0"
          >
            Advance Week
          </button>
        </div>
      </div>

      <SideCampaignSaveBar
        campaignId="frontier"
        activeSlot={activeSlot}
        legacyKey={FRONTIER_STORAGE_KEY}
        onSelectSlot={handleSelectSlot}
        onExportJson={() => serializeFrontierState(state)}
        onImportJson={(raw) => {
          const parsed = deserializeFrontierState(raw);
          if (!parsed) return { ok: false, message: 'Invalid Frontier save JSON.' };
          setState(parsed);
          return { ok: true, message: 'Imported Frontier charter save.' };
        }}
        onResetSlot={() => {
          clearSideCampaignSlot('frontier', activeSlot, FRONTIER_STORAGE_KEY);
          setState(createFrontierCampaignState());
          setNotice('Reset Fort Wayfarer charter slot.');
        }}
      />

      {notice && (
        <div className="rounded-lg border border-[#D4A24C]/40 bg-[#D4A24C]/10 px-3.5 py-2 text-xs text-[#F5D38E]">
          {notice}
        </div>
      )}

      {/* Resources + Weekly Specialist Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
        <div className="lg:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2.5">
          <p className="font-semibold text-[#F3F4F6]">Fort Stores &amp; Weekly Orders ({state.weeklyOrdersRemaining}/3)</p>
          <div className="grid grid-cols-4 gap-2 tabular-nums text-center">
            {[
              ['Provisions', state.resources.provisions],
              ['Materials', state.resources.materials],
              ['Industry', state.resources.industry],
              ['Treasury', state.resources.treasury],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded border border-white/10 bg-[#151A24] py-1.5 px-1">
                <p className="text-[10px] text-[#9CA3AF]">{label}</p>
                <p className="text-sm font-semibold text-[#F3F4F6]">{val}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['survey-region', 'Survey (+2 Mat)'],
                ['fortify-palisade', 'Patrol (-1 Threat)'],
                ['trade-caravan', 'Caravan (+4 Treas)'],
                ['rest-infirmary', 'Rest Squad'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                disabled={state.weeklyOrdersRemaining < 1}
                onClick={() => {
                  const res = runFrontierWeeklyOrder(state, id);
                  if (res.ok) {
                    setState(res.state);
                    playSideCampaignSfx('receiptStamp');
                    setNotice(res.state.recentLog[0] ?? null);
                  } else if (res.reason) {
                    setNotice(res.reason);
                  }
                }}
                className="px-2.5 py-1 rounded border border-white/15 bg-[#151A24] text-[#CBD5E1] hover:border-[#D4A24C] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Combat-Granting Fort Upgrades */}
        <div className="lg:col-span-4 rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2">
          <p className="font-semibold text-[#F3F4F6]">Fort Combat Upgrades ({state.builtUpgradeIds.length}/4)</p>
          <div className="space-y-1.5">
            {FRONTIER_COMBAT_UPGRADES.map((u) => {
              const built = state.builtUpgradeIds.includes(u.id);
              return (
                <div key={u.id} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={built ? 'text-[#52C28E] font-medium' : 'text-[#CBD5E1]'}>
                    {u.name}
                  </span>
                  {built ? (
                    <span className="text-[#52C28E] shrink-0">Active</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const res = buildFrontierUpgrade(state, u.id);
                        if (res.ok) {
                          setState(res.state);
                          playSideCampaignSfx('stoneLatch');
                          setNotice(res.state.recentLog[0] ?? null);
                        } else if (res.reason) {
                          setNotice(res.reason);
                        }
                      }}
                      className="px-2 py-0.5 rounded border border-[#D4A24C]/60 bg-[#D4A24C]/15 text-[#F5D38E] hover:bg-[#D4A24C]/25 whitespace-nowrap shrink-0 tabular-nums"
                    >
                      Build ({u.materialsCost}M/{u.treasuryCost}T)
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Finale Epilogue Paths */}
        <div className="lg:col-span-3 rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2">
          <p className="font-semibold text-[#F3F4F6]">Finale Epilogue Horizons</p>
          <div className="space-y-1.5">
            {epilogues.map((ep) => (
              <div key={ep.id} className="space-y-0.5 text-[11px]">
                <div className="flex items-center justify-between gap-1 tabular-nums">
                  <span className="text-[#CBD5E1] truncate">{ep.title}</span>
                  <span className="text-[#D4A24C] shrink-0">{ep.progressPct}%</span>
                </div>
                <svg viewBox="0 0 100 4" preserveAspectRatio="none" className="w-full h-1.5 rounded overflow-hidden block" aria-hidden="true">
                  <rect x={0} y={0} width={100} height={4} fill="rgba(255,255,255,0.1)" />
                  <rect x={0} y={0} width={ep.progressPct} height={4} fill="#D4A24C" />
                </svg>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Campaign-Long Cross-Territory Mysteries & Relays */}
      <FrontierMysteriesPanel
        state={state}
        onUpdateState={(next, msg) => {
          setState(next);
          setNotice(msg);
        }}
      />

      {/* Frontier Tactical Enemy Standee Sheets */}
      <SideCampaignSpriteGallery
        campaignId="frontier"
        accentClass="text-[#D4A24C]"
        heading="Ashwater Marches — Tactical Enemy & Threat Standees"
        subtitle="16 Frontier raider, blight, marsh, construct, arctic, and Hollow Star standees mapped by territory."
        defaultCollapsed
      />
    </section>
  );
};
