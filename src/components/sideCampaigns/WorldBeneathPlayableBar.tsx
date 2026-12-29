import React, { useEffect, useMemo, useState } from 'react';
import delveRaw from '../../data/campaigns/the-world-beneath/delve-logistics-ripples-deduction.plan.json';
import topologyRaw from '../../data/campaigns/the-world-beneath/topology.plan.json';
import { useBattleMapImageSrc } from '../../data/sideCampaignExpansionArtAtlas';
import {
  clearSideCampaignSlot,
  getActiveSideSlot,
  readSideCampaignSlotRaw,
  setActiveSideSlot,
  writeSideCampaignSlotRaw,
  type SaveSlotId,
} from '../../lib/campaigns/sideCampaignSaveManager';
import { playSideCampaignSfx } from '../../lib/campaigns/sideCampaignSfx';
import {
  compileWorldBeneathEncounter,
  createWorldBeneathDelveState,
  descendToDarklandsChamber,
  deserializeWorldBeneathState,
  performWayfinderRecon,
  resolveWorldBeneathBattleMap,
  resupplyAtWaystation,
  serializeWorldBeneathState,
  settleWorldBeneathEncounter,
  WORLD_BENEATH_STORAGE_KEY,
  type WorldBeneathDelveState,
} from '../../lib/campaigns/worldBeneathDelveRuntime';
import { hydrateSideCampaignEncounterSprites } from '../../data/sideCampaignSpriteAtlas';
import type { CombatEncounterData } from '../../types/pf2e';
import { InspectProvider } from '../InspectOverlay';
import { TacticalCombatBoard } from '../TacticalCombatBoard';
import { SideCampaignSaveBar } from './SideCampaignSaveBar';

export interface WorldBeneathLaunchRequest {
  encounterId: string;
  encounterName: string;
  regionId: string;
  intendedLevel: number;
  rewardXp: number;
}

interface WorldBeneathPlayableBarProps {
  selectedRegionId: string;
  netLightCost: number;
  netRationCost: number;
  pendingLaunch: WorldBeneathLaunchRequest | null;
  onConsumePendingLaunch: () => void;
  onSyncLiveState: (sync: {
    currentRegionId: string;
    partyLevel: number;
    scoutedRegionIds: readonly string[];
    clearedEncounterIds: readonly string[];
  }) => void;
}

interface ActiveDelveCombat {
  request: WorldBeneathLaunchRequest;
  encounter: CombatEncounterData;
}

function loadDelveSlot(slotId: SaveSlotId): WorldBeneathDelveState {
  const raw = readSideCampaignSlotRaw('world-beneath', slotId, WORLD_BENEATH_STORAGE_KEY);
  return (raw && deserializeWorldBeneathState(raw)) || createWorldBeneathDelveState();
}

export const WorldBeneathPlayableBar: React.FC<WorldBeneathPlayableBarProps> = ({
  selectedRegionId,
  netLightCost,
  netRationCost,
  pendingLaunch,
  onConsumePendingLaunch,
  onSyncLiveState,
}) => {
  const [activeSlot, setActiveSlot] = useState<SaveSlotId>(() => getActiveSideSlot('world-beneath'));
  const [state, setState] = useState<WorldBeneathDelveState>(() => loadDelveSlot(getActiveSideSlot('world-beneath')));
  const [activeCombat, setActiveCombat] = useState<ActiveDelveCombat | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedRegion = useMemo(
    () => topologyRaw.regions.find((r) => r.id === selectedRegionId) ?? topologyRaw.regions[0],
    [selectedRegionId],
  );
  const currentRegion = useMemo(
    () => topologyRaw.regions.find((r) => r.id === state.currentRegionId) ?? topologyRaw.regions[0],
    [state.currentRegionId],
  );
  const currentLogistics = useMemo(
    () => delveRaw.regionLogistics.find((l) => l.regionId === state.currentRegionId),
    [state.currentRegionId],
  );
  const targetMap = useMemo(
    () => resolveWorldBeneathBattleMap(pendingLaunch?.regionId ?? selectedRegionId),
    [pendingLaunch?.regionId, selectedRegionId],
  );
  const targetMapSrc = useBattleMapImageSrc(targetMap);

  useEffect(() => {
    onSyncLiveState({
      currentRegionId: state.currentRegionId,
      partyLevel: state.partyLevel,
      scoutedRegionIds: state.scoutedRegionIds,
      clearedEncounterIds: state.clearedEncounterIds,
    });
  }, [state.currentRegionId, state.partyLevel, state.scoutedRegionIds, state.clearedEncounterIds, onSyncLiveState]);

  useEffect(() => {
    const lowSupplies = state.lanternOil <= 3 || state.rations <= 3;
    writeSideCampaignSlotRaw(
      'world-beneath',
      activeSlot,
      serializeWorldBeneathState(state),
      {
        summary: `Lv ${state.partyLevel} · ${currentRegion.name} · ${state.clearedEncounterIds.length} cleared · Light ${state.lanternOil}/16`,
        alertText: lowSupplies ? 'Low Delve Supplies — Resupply at Waystation' : null,
      },
      WORLD_BENEATH_STORAGE_KEY,
    );
  }, [state, activeSlot, currentRegion.name]);

  useEffect(() => {
    if (!pendingLaunch) return;
    let alive = true;
    const req = pendingLaunch;
    const region = topologyRaw.regions.find((r) => r.id === req.regionId);
    const compiled = compileWorldBeneathEncounter(state, {
      encounterId: req.encounterId,
      encounterName: req.encounterName,
      regionId: req.regionId,
      intendedLevel: req.intendedLevel,
      nominalXp: req.rewardXp,
      resolvedMapImageUrl: targetMapSrc,
    });
    onConsumePendingLaunch();
    void hydrateSideCampaignEncounterSprites(compiled.encounter, 'world-beneath', {
      regionId: req.regionId,
      stratum: region?.darklandsStratum,
    }).then((hydrated) => {
      if (!alive) return;
      playSideCampaignSfx('stoneLatch');
      setActiveCombat({ request: req, encounter: hydrated });
    });
    return () => {
      alive = false;
    };
  }, [pendingLaunch, state, targetMapSrc, onConsumePendingLaunch]);

  const handleSelectSlot = (slotId: SaveSlotId) => {
    setActiveSideSlot('world-beneath', slotId);
    setActiveSlot(slotId);
    setState(loadDelveSlot(slotId));
    setActiveCombat(null);
    setNotice(`Loaded ${slotId.replace('-', ' ').toUpperCase()}.`);
  };

  const concludeCombat = (victory: boolean) => {
    if (!activeCombat) return;
    const next = settleWorldBeneathEncounter(state, {
      encounterId: activeCombat.request.encounterId,
      encounterName: activeCombat.request.encounterName,
      rewardXp: activeCombat.request.rewardXp,
      victory,
    });
    setState(next);
    setActiveCombat(null);
    playSideCampaignSfx(victory ? 'crowdSwell' : 'receiptStamp');
    setNotice(next.recentLog[0] ?? null);
  };

  const isSelectedScouted = state.scoutedRegionIds.includes(selectedRegion.id);
  const canResupply = state.currentRegionId === 'gateworks' || Boolean(currentLogistics?.hasWaystation);

  if (activeCombat) {
    return (
      <section className="rounded-xl border border-[#A78BFA]/60 bg-[#0F131B] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#151A24] p-4">
          <div>
            <p className="text-xs font-medium text-[#A78BFA]">
              Live Darklands Encounter · {activeCombat.request.regionId.replace(/-/g, ' ')} · Fixed Lv {activeCombat.request.intendedLevel}
            </p>
            <h3 className="text-lg font-display font-semibold text-[#F3F4F6]">
              {activeCombat.request.encounterName}
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => concludeCombat(true)}
              className="px-3 py-1.5 rounded border border-[#52C28E]/60 bg-[#52C28E]/15 text-[#A7F3D0] hover:bg-[#52C28E]/25 whitespace-nowrap shrink-0"
            >
              Log Victory (+{activeCombat.request.rewardXp} XP)
            </button>
            <button
              type="button"
              onClick={() => concludeCombat(false)}
              className="px-3 py-1.5 rounded border border-white/15 bg-[#0F131B] text-[#CBD5E1] hover:text-white whitespace-nowrap shrink-0"
            >
              Retreat Along Tether
            </button>
          </div>
        </div>
        <InspectProvider>
          <TacticalCombatBoard
            encounter={activeCombat.encounter}
            encounterStartSeconds={0}
            party={state.party}
            worldFlags={[]}
            onComplete={() => concludeCombat(true)}
            onDefeat={() => concludeCombat(false)}
          />
        </InspectProvider>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-[#A78BFA]/45 bg-[#151A24] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-3">
        <div>
          <p className="text-xs font-medium text-[#A78BFA]">
            Playable Darklands Delve · Live Tether, Wayfinder Recon &amp; 12-Map Tactical Launch
          </p>
          <h2 className="text-xl font-display font-bold text-[#F3F4F6] mt-0.5">
            {state.expeditionName} — Positioned in {currentRegion.name} ({currentRegion.darklandsStratum})
          </h2>
          <p className="text-xs text-[#9CA3AF] tabular-nums mt-0.5">
            Party Lv {state.partyLevel} ({state.xpTowardNextLevel}/1000 XP) · Lantern Oil {state.lanternOil}/16 · Rations {state.rations}/16 · {state.scoutedRegionIds.length}/22 floors scouted
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              const res = descendToDarklandsChamber(state, selectedRegion.id, netLightCost, netRationCost);
              if (res.ok) {
                setState(res.state);
                playSideCampaignSfx('stoneLatch');
                setNotice(res.state.recentLog[0] ?? null);
              } else if (res.reason) {
                setNotice(res.reason);
              }
            }}
            className="px-3.5 py-2 rounded border border-[#A78BFA] bg-[#A78BFA]/20 text-[#F8FAFC] font-semibold hover:bg-[#A78BFA]/30 whitespace-nowrap shrink-0"
          >
            Move Party to {selectedRegion.name}
          </button>
          <button
            type="button"
            disabled={isSelectedScouted}
            onClick={() => {
              const res = performWayfinderRecon(state, selectedRegion.id);
              setState(res.state);
              playSideCampaignSfx(res.succeeded ? 'scoutPing' : 'receiptStamp');
              setNotice(res.state.recentLog[0] ?? null);
            }}
            className="px-3 py-2 rounded border border-[#38BDF8]/60 bg-[#38BDF8]/12 text-[#BAE6FD] hover:bg-[#38BDF8]/20 disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            {isSelectedScouted ? `${selectedRegion.name} Scouted` : `Wayfinder Recon: ${selectedRegion.name}`}
          </button>
          <button
            type="button"
            disabled={!canResupply}
            onClick={() => {
              const res = resupplyAtWaystation(state, canResupply);
              if (res.ok) {
                setState(res.state);
                playSideCampaignSfx('receiptStamp');
                setNotice(res.state.recentLog[0] ?? null);
              } else if (res.reason) {
                setNotice(res.reason);
              }
            }}
            className="px-3 py-2 rounded border border-[#52C28E]/60 bg-[#52C28E]/12 text-[#A7F3D0] hover:bg-[#52C28E]/20 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Resupply at Waystation
          </button>
        </div>
      </div>

      <SideCampaignSaveBar
        campaignId="world-beneath"
        activeSlot={activeSlot}
        legacyKey={WORLD_BENEATH_STORAGE_KEY}
        onSelectSlot={handleSelectSlot}
        onExportJson={() => serializeWorldBeneathState(state)}
        onImportJson={(raw) => {
          const parsed = deserializeWorldBeneathState(raw);
          if (!parsed) return { ok: false, message: 'Invalid World Beneath save JSON.' };
          setState(parsed);
          return { ok: true, message: 'Imported World Beneath delve save.' };
        }}
        onResetSlot={() => {
          clearSideCampaignSlot('world-beneath', activeSlot, WORLD_BENEATH_STORAGE_KEY);
          setState(createWorldBeneathDelveState());
          setNotice('Reset World Beneath delve save slot.');
        }}
      />

      {notice && (
        <div className="rounded-lg border border-[#A78BFA]/45 bg-[#A78BFA]/10 px-3.5 py-2 text-xs text-[#E9D5FF]">
          {notice}
        </div>
      )}
    </section>
  );
};
