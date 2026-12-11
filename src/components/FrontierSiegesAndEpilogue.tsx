import React, { useMemo, useState } from 'react';
import { SideCampaignPlaceholder } from './SideCampaignPlaceholder';
import defensesSpec from '../data/campaigns/beyond-the-frontier/defenses.json';
import dungeonsSpec from '../data/campaigns/beyond-the-frontier/dungeons.json';
import regionalSpec from '../data/campaigns/beyond-the-frontier/regional-systems.json';
import defenseDepthData from '../data/campaigns/beyond-the-frontier/frontier-defenses-and-endings.json';
import {
  evaluateDefenseReadiness,
  resolveSiegeOutcome,
  createDungeonDelveState,
  advanceDungeonDelve,
  assembleFrontierEpilogue,
} from '../data/campaigns/beyond-the-frontier/prototypes/frontierSiegesAndDelves.mjs';

export const FRONTIER_FACTION_LABELS: Record<string, string> = {
  'ironhold-consortium': 'Ironhold Consortium',
  'crosswater-free-company': 'Crosswater Free Company',
  'rootwatch-circle': 'Rootwatch Circle',
  'southgate-authority': 'Southgate Authority',
  'red-banner-company': 'Red Banner Company',
  'frostspine-clans': 'Frostspine Clans',
};

interface FrontierSiegesAndEpilogueProps {
  mode: 'sieges-dungeons' | 'epilogue';
  settlementTier: number;
}

export const FrontierSiegesAndEpilogue: React.FC<FrontierSiegesAndEpilogueProps> = ({
  mode,
  settlementTier,
}) => {
  const [buildingTiers] = useState<Record<string, number>>({
    military: 1, defenses: 1, housing: 1, agriculture: 1, construction: 1,
    medicine: 1, smithing: 1, logistics: 1, intelligence: 1, research: 1, arcane: 1,
  });
  const [activeTreaties, setActiveTreaties] = useState<string[]>(['rootwatch-circle']);
  const [completedWonders, setCompletedWonders] = useState<string[]>([]);
  const [siegeState, setSiegeState] = useState<{
    morale: number;
    resources: Record<string, number>;
    resolvedSieges: Record<string, { outcome: string; chronicle: string }>;
    chronicle: Array<{ type: string; defenseId: string; outcome: string; note: string }>;
  }>(() => ({
    morale: 5,
    resources: { timber: 6, provisions: 6, stone: 4, iron: 3, treasury: 8, arcane: 1 },
    resolvedSieges: {},
    chronicle: [],
  }));
  const [selectedDefenseId, setSelectedDefenseId] = useState<string>(defensesSpec.defenses[0].id);
  const [selectedDungeonId, setSelectedDungeonId] = useState<string>(dungeonsSpec.dungeons[0].id);
  const [delveByDungeon, setDelveByDungeon] = useState<Record<string, ReturnType<typeof createDungeonDelveState>>>({});
  const [delveFeedback, setDelveFeedback] = useState<string | null>(null);
  const [finalePathId, setFinalePathId] = useState<string>('seal-fracture');

  const selectedDungeon = useMemo(
    () => dungeonsSpec.dungeons.find((d) => d.id === selectedDungeonId) ?? dungeonsSpec.dungeons[0],
    [selectedDungeonId],
  );
  const activeDelve = useMemo(
    () => delveByDungeon[selectedDungeon.id] ?? createDungeonDelveState(selectedDungeon),
    [delveByDungeon, selectedDungeon],
  );
  const currentDungeonNode = useMemo(
    () => selectedDungeon.nodes.find((n) => n.id === activeDelve.currentNodeId) ?? selectedDungeon.nodes[0],
    [selectedDungeon, activeDelve.currentNodeId],
  );
  const adjacentEdges = useMemo(
    () => selectedDungeon.edges.filter(
      (e) => e.from === activeDelve.currentNodeId || (e.bidirectional && e.to === activeDelve.currentNodeId),
    ),
    [selectedDungeon, activeDelve.currentNodeId],
  );

  const siegeReadiness = useMemo(
    () => evaluateDefenseReadiness(
      selectedDefenseId,
      { buildingTiers, activeTreaties, completedWonders },
      defenseDepthData,
    ),
    [selectedDefenseId, buildingTiers, activeTreaties, completedWonders],
  );

  const epiloguePreview = useMemo(
    () => assembleFrontierEpilogue(
      {
        finalePathId,
        settlementTier,
        activeTreaties,
        completedWonders,
        resolvedThreatIds: Object.keys(siegeState.resolvedSieges),
        resolvedSieges: siegeState.resolvedSieges,
      },
      defenseDepthData,
    ),
    [finalePathId, settlementTier, activeTreaties, completedWonders, siegeState.resolvedSieges],
  );

  const handleRecordSiege = (outcome: 'success' | 'partial' | 'failure') => {
    const res = resolveSiegeOutcome(siegeState, selectedDefenseId, outcome, defenseDepthData);
    if (res.ok) setSiegeState(res.state);
  };

  const handleDelveAction = (action: { type: string; toNodeId?: string; encounterId?: string }) => {
    const res = advanceDungeonDelve(activeDelve, selectedDungeon, action);
    if (!res.ok) {
      setDelveFeedback(res.error || 'Action blocked.');
      return;
    }
    setDelveFeedback(null);
    setDelveByDungeon((prev) => ({ ...prev, [selectedDungeon.id]: res.state }));
  };

  const toggleItem = (list: string[], id: string, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  if (mode === 'sieges-dungeons') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#F3F4F6]">Settlement Sieges (7)</h3>
            <select
              aria-label="Select settlement siege"
              value={selectedDefenseId}
              onChange={(e) => setSelectedDefenseId(e.target.value)}
              className="px-3 py-1.5 rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
            >
              {defensesSpec.defenses.map((d) => (
                <option key={d.id} value={d.id}>L{d.level} · {d.id}</option>
              ))}
            </select>
          </div>

          {siegeReadiness.ok && (
            <div className="space-y-3">
              <div className="text-xs text-[#9CA3AF]">
                Level {siegeReadiness.level} · Readiness: <strong className="text-[#E5B85C]">{siegeReadiness.readinessTier}</strong> ({(siegeReadiness.metChecks??[]).length}/3 checks met)
              </div>
              <p className="text-sm text-[#D1D5DB]">{siegeReadiness.commandBrief}</p>

              <div className="space-y-2 text-xs">
                {(siegeReadiness.metChecks??[]).map((m) => (
                  <div key={m.id} className="rounded-lg bg-[#11141B] border border-[#62C38E]/30 p-2.5 text-[#D1D5DB]">
                    <strong className="text-[#62C38E]">Ready:</strong> {m.benefit}
                  </div>
                ))}
                {(siegeReadiness.unmetChecks??[]).map((u) => (
                  <div key={u.id} className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 text-[#9CA3AF]">
                    <strong>Unmet ({u.id}):</strong> Requires {u.requirement.buildingFamily ? `${u.requirement.buildingFamily} T${u.requirement.minTier}` : u.requirement.factionTreaty || u.requirement.legendaryProject}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                {(['success', 'partial', 'failure'] as const).map((outcome) => (
                  <button
                    key={outcome}
                    type="button"
                    onClick={() => handleRecordSiege(outcome)}
                    className="px-3 py-1.5 rounded-md bg-white/10 hover:bg-[#D4A24C] hover:text-[#11141B] text-xs font-semibold text-[#F3F4F6] cursor-pointer whitespace-nowrap"
                  >
                    Record {outcome}
                  </button>
                ))}
              </div>

              {siegeState.resolvedSieges[selectedDefenseId] && (
                <p className="text-xs text-[#E5B85C]">
                  Recorded ({siegeState.resolvedSieges[selectedDefenseId].outcome}): {siegeState.resolvedSieges[selectedDefenseId].chronicle}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#F3F4F6]">Dungeon Delve Runner (17)</h3>
            <select
              aria-label="Select frontier dungeon"
              value={selectedDungeonId}
              onChange={(e) => {
                setSelectedDungeonId(e.target.value);
                setDelveFeedback(null);
              }}
              className="px-3 py-1.5 rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
            >
              {dungeonsSpec.dungeons.map((d) => (
                <option key={d.id} value={d.id}>L{d.level} · {d.id}</option>
              ))}
            </select>
          </div>

          <div className="text-xs text-[#9CA3AF] tabular-nums">
            Current Room: <strong className="text-[#F3F4F6]">{currentDungeonNode.name}</strong> ({currentDungeonNode.role}) · Visited {activeDelve.visitedNodeIds.length}/{selectedDungeon.nodes.length} · {activeDelve.completed ? 'Objective Complete' : 'In Progress'}
          </div>
          <p className="text-xs text-[#D1D5DB]">{currentDungeonNode.description}</p>

          {delveFeedback && <p className="text-xs text-[#E26A66]">{delveFeedback}</p>}

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#E5B85C]">Connected Passages</div>
            <div className="flex flex-wrap gap-2">
              {adjacentEdges.map((edge, idx) => {
                const destId = edge.from === activeDelve.currentNodeId ? edge.to : edge.from;
                const destNode = selectedDungeon.nodes.find((n) => n.id === destId);
                const locked = Boolean(edge.condition && !activeDelve.shortcutUnlocked);
                return (
                  <button
                    key={`${destId}-${idx}`}
                    type="button"
                    onClick={() => handleDelveAction({ type: 'move', toNodeId: destId })}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer whitespace-nowrap ${
                      locked
                        ? 'bg-[#11141B] border-white/10 text-[#9CA3AF]'
                        : 'bg-[#11141B] border-[#D4A24C]/40 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#F3F4F6]'
                    }`}
                  >
                    {locked ? `Locked: ${destNode?.name}` : `Move to ${destNode?.name}`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => handleDelveAction({ type: 'resolve-puzzle' })}
              className="px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#E5B85C] cursor-pointer whitespace-nowrap"
            >
              {activeDelve.shortcutUnlocked ? 'Shortcut Unlocked' : 'Unlock Shortcut / Puzzle'}
            </button>
            <button
              type="button"
              onClick={() => handleDelveAction({ type: 'retreat' })}
              className="px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-xs font-medium text-[#D1D5DB] cursor-pointer whitespace-nowrap"
            >
              Retreat to Entrance
            </button>
            {currentDungeonNode.role === 'climax' && (
              <button
                type="button"
                onClick={() => handleDelveAction({ type: 'complete-climax' })}
                className="px-3 py-1.5 rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Complete Climax
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <aside className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4">
        <div className="space-y-2">
          <h3 className="font-display text-sm font-bold text-[#F3F4F6]">Finale Resolution Path</h3>
          {defenseDepthData.finaleEpilogues.map((ep) => (
            <button
              key={ep.id}
              type="button"
              onClick={() => setFinalePathId(ep.id)}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                finalePathId === ep.id
                  ? 'bg-[#D4A24C]/15 border-[#D4A24C] text-[#E5B85C]'
                  : 'bg-[#11141B] border-white/10 text-[#D1D5DB]'
              }`}
            >
              {ep.policyLabel}
            </button>
          ))}
        </div>

        <div className="space-y-1.5 pt-2 border-t border-white/10">
          <div className="text-xs font-semibold text-[#F3F4F6]">Allied Faction Treaties</div>
          {Object.entries(FRONTIER_FACTION_LABELS).map(([id, label]) => (
            <label key={id} className="flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
              <input
                type="checkbox"
                checked={activeTreaties.includes(id)}
                onChange={() => toggleItem(activeTreaties, id, setActiveTreaties)}
                className="accent-[#D4A24C]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <div className="space-y-1.5 pt-2 border-t border-white/10">
          <div className="text-xs font-semibold text-[#F3F4F6]">Completed Legendary Wonders</div>
          {regionalSpec.legendaryProjects.map((w) => (
            <label key={w.id} className="flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
              <input
                type="checkbox"
                checked={completedWonders.includes(w.id)}
                onChange={() => toggleItem(completedWonders, w.id, setCompletedWonders)}
                className="accent-[#D4A24C]"
              />
              <span>{w.id.replace(/-/g, ' ')}</span>
            </label>
          ))}
        </div>
      </aside>

      {epiloguePreview.ok && (
        <section className="lg:col-span-2 rounded-xl bg-[#1A1F2B] border border-white/10 p-5 space-y-4">
          <SideCampaignPlaceholder
            title={epiloguePreview.title}
            subtitle={`Path: ${epiloguePreview.policyLabel} · Settlement Tier ${epiloguePreview.settlementTier} · ${(epiloguePreview.completedWonders??[]).length} Wonders`}
            aspect="card"
            slotLabel="Ending Tableau Placeholder"
          />
          <p className="text-sm font-semibold text-[#E5B85C]">{epiloguePreview.headline}</p>
          <p className="text-sm text-[#D1D5DB] leading-relaxed">{epiloguePreview.body}</p>
          <p className="text-xs text-[#9CA3AF]">{epiloguePreview.longTermLegacy}</p>

          <div className="pt-3 border-t border-white/10 space-y-2">
            <h4 className="font-display text-sm font-bold text-[#F3F4F6]">Six-Faction Frontier Legacy</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {(epiloguePreview.factionSummaries??[]).map((f:{factionId:string;allied:boolean;summary:string}) => (
                <div key={f.factionId} className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-1">
                  <div className="font-semibold text-[#F3F4F6]">
                    {FRONTIER_FACTION_LABELS[f.factionId]} ·{' '}
                    <span className={f.allied ? 'text-[#62C38E]' : 'text-[#9CA3AF]'}>
                      {f.allied ? 'Treaty' : 'Independent'}
                    </span>
                  </div>
                  <p className="text-[#9CA3AF] leading-relaxed">{f.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
