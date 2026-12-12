import React, { useMemo, useState } from 'react';
import { SideCampaignPlaceholder } from './SideCampaignPlaceholder';
import { FrontierSiegesAndEpilogue, FRONTIER_FACTION_LABELS } from './FrontierSiegesAndEpilogue';
import regionalSpec from '../data/campaigns/beyond-the-frontier/regional-systems.json';
import governanceData from '../data/campaigns/beyond-the-frontier/frontier-governance-and-side-scenes.json';
import {
  createFrontierGovernanceState,
  getEligiblePetitions,
  resolveTownHallPetition,
  dispatchFrontierExpedition,
  advanceFrontierExpeditionClock,
} from '../data/campaigns/beyond-the-frontier/prototypes/frontierGovernanceAndScouting.mjs';

type FrontierTab = 'town-hall' | 'expeditions' | 'sieges-dungeons' | 'epilogue';

interface FrontierCampaignPanelProps {
  resetSignal: number;
}

export const FrontierCampaignPanel: React.FC<FrontierCampaignPanelProps> = () => {
  const [tab, setTab] = useState<FrontierTab>('town-hall');
  const [govState, setGovState] = useState(() => createFrontierGovernanceState({ settlementTier: 1 }));
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [selectedSceneId, setSelectedSceneId] = useState<string>(governanceData.sideOpportunityScenes[0].opportunityId);

  const eligiblePetitions = useMemo<typeof governanceData.townHallPetitions>(
    () => getEligiblePetitions(govState, governanceData),
    [govState],
  );

  const selectedSideScene = useMemo(
    () => governanceData.sideOpportunityScenes.find((s) => s.opportunityId === selectedSceneId)
      ?? governanceData.sideOpportunityScenes[0],
    [selectedSceneId],
  );

  const handleResolvePetition = (petitionId: string, choiceId: string) => {
    const res = resolveTownHallPetition(govState, petitionId, choiceId, governanceData);
    if (res.ok) setGovState(res.state);
  };

  const handleDispatch = (templateId: string, targetIntelId: string) => {
    setDispatchError(null);
    const res = dispatchFrontierExpedition(govState, templateId, targetIntelId, regionalSpec, governanceData);
    if (!res.ok) {
      setDispatchError(res.error || 'Could not dispatch expedition.');
      return;
    }
    setGovState(res.state);
  };

  const handleAdvanceWeek = () => {
    setGovState(advanceFrontierExpeditionClock(govState, 7).state);
  };

  const tabItems: Array<{ id: FrontierTab; label: string }> = [
    { id: 'town-hall', label: 'Town Hall' },
    { id: 'expeditions', label: 'Expeditions & Side Quests' },
    { id: 'sieges-dungeons', label: 'Sieges & Dungeons' },
    { id: 'epilogue', label: 'Finale Epilogue' },
  ];

  return (
    <div className="space-y-5">
      <SideCampaignPlaceholder
        title="Wayfarer — Frontier Settlement & Valley Sandbox"
        subtitle="Levels 1–20 · Settlement growth, 7 sieges, 17 multi-node dungeons, and 6 frontier factions"
        aspect="banner"
        slotLabel="Frontier Panorama Artwork Placeholder"
      />

      <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#D1D5DB] tabular-nums">
          <span>Day <strong className="text-[#F3F4F6]">{govState.day}</strong></span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>Morale <strong className="text-[#E5B85C]">{govState.morale}/10</strong></span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>Treasury <strong className="text-[#F3F4F6]">{govState.resources.treasury}</strong></span>
          <span>Provisions <strong className="text-[#F3F4F6]">{govState.resources.provisions}</strong></span>
          <span>Timber <strong className="text-[#F3F4F6]">{govState.resources.timber}</strong></span>
          <span>Stone <strong className="text-[#F3F4F6]">{govState.resources.stone}</strong></span>
          <span>Iron <strong className="text-[#F3F4F6]">{govState.resources.iron}</strong></span>
          <span>Arcane <strong className="text-[#F3F4F6]">{govState.resources.arcane}</strong></span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#9CA3AF]">Settlement Tier</span>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#11141B]">
            {[1, 2, 3, 4].map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setGovState((s) => ({ ...s, settlementTier: tier }))}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  govState.settlementTier === tier
                    ? 'bg-[#D4A24C] text-[#11141B]'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                T{tier}
              </button>
            ))}
          </div>
        </div>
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

      {tab === 'town-hall' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-base font-bold text-[#F3F4F6]">Active Town Hall Petitions</h3>
              <span className="text-xs text-[#9CA3AF] tabular-nums">
                {eligiblePetitions.length} open at Tier {govState.settlementTier} · {govState.resolvedPetitions.length}/12 resolved
              </span>
            </div>

            {eligiblePetitions.length === 0 ? (
              <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-5 text-sm text-[#9CA3AF]">
                All petitions for Tier {govState.settlementTier} have been ruled on. Raise the Settlement Tier above to hear later council matters.
              </div>
            ) : (
              <div className="space-y-4">
                {eligiblePetitions.map((petition) => (
                  <article key={petition.id} className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
                    <div className="space-y-1">
                      <div className="text-xs text-[#9CA3AF]">
                        Tier {petition.minSettlementTier} Council · Presented by {petition.presenter}
                      </div>
                      <h4 className="font-display text-base font-bold text-[#F3F4F6]">{petition.title}</h4>
                      <p className="text-sm text-[#D1D5DB] leading-relaxed">{petition.dilemma}</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {petition.choices.map((choice) => (
                        <button
                          key={choice.id}
                          type="button"
                          onClick={() => handleResolvePetition(petition.id, choice.id)}
                          className="text-left rounded-lg bg-[#11141B] hover:bg-[#161C28] border border-white/10 hover:border-[#D4A24C]/60 p-3 space-y-1 transition-colors cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-[#E5B85C]">{choice.label}</div>
                          <div className="text-[11px] text-[#9CA3AF]">
                            Decree: {choice.decree} · Landmark: {choice.landmark}
                          </div>
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <aside className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4 h-fit">
            <div>
              <h3 className="font-display text-sm font-bold text-[#F3F4F6]">Enacted Decrees & Landmarks</h3>
              <p className="text-xs text-[#9CA3AF] mt-0.5">Permanent civic choices shaping Wayfarer.</p>
            </div>
            {govState.activeDecrees.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">No decrees enacted yet.</p>
            ) : (
              <ul className="space-y-2 text-xs text-[#D1D5DB]">
                {govState.activeDecrees.map((decree, idx) => (
                  <li key={decree} className="pb-2 border-b border-white/5 last:border-0">
                    <div className="font-semibold text-[#F3F4F6]">{decree}</div>
                    <div className="text-[#9CA3AF]">Landmark: {govState.landmarks[idx]}</div>
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-2 border-t border-white/10 space-y-2">
              <h4 className="text-xs font-semibold text-[#F3F4F6]">Faction Standings</h4>
              <div className="space-y-1.5 text-xs tabular-nums">
                {Object.entries(FRONTIER_FACTION_LABELS).map(([id, label]) => (
                  <div key={id} className="flex items-center justify-between text-[#D1D5DB]">
                    <span>{label}</span>
                    <span className="font-mono text-[#E5B85C]">
                      {(govState.factionStandings[id] ?? 0) >= 0 ? `+${govState.factionStandings[id] ?? 0}` : govState.factionStandings[id]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {tab === 'expeditions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#F3F4F6]">Expedition Dispatch Board</h3>
                <p className="text-xs text-[#9CA3AF]">
                  4 frontier templates · {govState.activeExpeditions.length} active · {govState.revealedIntelIds.length} intel uncovered
                </p>
              </div>
              <button
                type="button"
                onClick={handleAdvanceWeek}
                className="px-3.5 py-2 rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Advance 7 Days
              </button>
            </div>

            {dispatchError && <p className="text-xs text-[#E26A66]">{dispatchError}</p>}

            <div className="space-y-2.5">
              {governanceData.scoutingTargets.map((target) => {
                const isRevealed = govState.revealedIntelIds.includes(target.id);
                const inFlight = govState.activeExpeditions.find((e) => e.targetIntelId === target.id);
                const tmpl = regionalSpec.expeditionTemplates.find((t) => t.id === target.templateId);
                return (
                  <div key={target.id} className="rounded-lg bg-[#11141B] border border-white/10 p-3 flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs text-[#9CA3AF]">
                        {target.templateId} · {tmpl?.capability} · {tmpl?.durationDays} days
                      </div>
                      <div className="text-xs text-[#F3F4F6] font-medium">
                        {isRevealed ? target.reveal : `Target: ${target.targetDungeonId || target.targetOpportunityId}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isRevealed || Boolean(inFlight)}
                      onClick={() => handleDispatch(target.templateId, target.id)}
                      className="px-3 py-1.5 rounded-md bg-white/10 hover:bg-[#D4A24C] hover:text-[#11141B] disabled:opacity-50 text-xs font-semibold text-[#F3F4F6] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {isRevealed ? 'Revealed' : inFlight ? `Day ${inFlight.completesOnDay}` : 'Dispatch'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#F3F4F6]">Side-Opportunity Scenes (20)</h3>
              <select
                aria-label="Select frontier side opportunity"
                value={selectedSceneId}
                onChange={(e) => setSelectedSceneId(e.target.value)}
                className="px-3 py-1.5 rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
              >
                {governanceData.sideOpportunityScenes.map((s) => (
                  <option key={s.opportunityId} value={s.opportunityId}>L{s.level} · {s.opportunityId}</option>
                ))}
              </select>
            </div>

            <SideCampaignPlaceholder
              title={selectedSideScene.opportunityId.replace(/-/g, ' ')}
              subtitle={`Level ${selectedSideScene.level} Frontier Side Opportunity`}
              aspect="card"
              slotLabel="Scene Backdrop Placeholder"
            />
            <p className="text-sm text-[#D1D5DB] leading-relaxed">{selectedSideScene.openingBeat}</p>
            <div className="space-y-2 pt-1 border-t border-white/10">
              <div className="text-xs font-semibold text-[#E5B85C]">Prepared Approaches</div>
              <ul className="space-y-1.5 text-xs text-[#D1D5DB]">
                {selectedSideScene.approaches.map((a) => <li key={a}>· {a}</li>)}
              </ul>
            </div>
          </section>
        </div>
      )}

      {(tab === 'sieges-dungeons' || tab === 'epilogue') && (
        <FrontierSiegesAndEpilogue mode={tab} settlementTier={govState.settlementTier} />
      )}
    </div>
  );
};
