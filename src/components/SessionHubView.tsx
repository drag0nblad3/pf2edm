import {hubLeadVisible,hubLeadAvailable} from '../lib/campaigns/hubProgress';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Clock,
  Coins,
  Feather,
  Compass,
  Copy,
  Heart,
  MessageSquare,
  Moon,
  Package,
  RotateCcw,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
} from 'lucide-react';
import { ExplorationMapBoard } from './ExplorationMapBoard';
import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionHubView({context}: {context:SessionRunnerViewContext}) {
  const { party, liveParty, inlineDialogueResults,setInlineDialogueResults,longPressProps, visitedLeadIds, timeSegmentsUsed, sessionFlags, setShowRecoveryBar, selectedPcId, setSelectedPcId, discoveredMarkerIds, goldPurseGp, setShowOutfitter, handleDiscoverMarker, storyChoices, showHubLeadCards, setShowHubLeadCards, currentNode, activePc, resolveNpcPortrait, navigateToNode, allKnownChoices, recordStoryChoice, handleGrantExplorationExtras, handleSelectLead, advanceExplorationTime } = context;
  return (<>
      {/* ==================== NODE TYPE: NON-LINEAR HUB ==================== */}
      {currentNode.type === 'hub' && (
        <div className="space-y-3">
          <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#E5B85C]">{currentNode.location}</div>
                <h2 className="font-display text-lg md:text-xl font-bold text-[#F3F4F6]">{currentNode.title}</h2>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#11141B] border border-[#D4A24C]/40 text-xs font-mono tabular-nums text-[#E5B85C]">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  Time: {Math.max(0, currentNode.maxTimeSegments - timeSegmentsUsed)} / {currentNode.maxTimeSegments} Segments
                </span>
              </div>
            </div>
            <p className="text-xs md:text-sm text-[#B4BAC6] leading-relaxed whitespace-pre-line">{currentNode.narration}</p>
          </div>

          {/* Interactive Single-Party-Token Absalom District Exploration Map */}
          {currentNode.mapConfig && activePc && (() => {
            const minReq = currentNode.minTimeSegmentsRequired ?? 0;
            const remainingReq = Math.max(0, minReq - timeSegmentsUsed);
            const climaxLockReason =
              remainingReq > 0
                ? `Complete at least ${remainingReq} more Absalom Confirmation lead${remainingReq === 1 ? '' : 's'} before marching north (${timeSegmentsUsed}/${minReq} required).`
                : null;
            return (
              <ExplorationMapBoard
                key={currentNode.id}
                sceneId={currentNode.id}
                sceneTitle={currentNode.title}
                location={currentNode.location}
                mapConfig={currentNode.mapConfig}
                party={liveParty}
                activePc={activePc}
                selectedPcId={selectedPcId}
                onSelectPc={setSelectedPcId}
                hubTravel
                onAdvanceTime={advanceExplorationTime}
                onGrantFlagsSeedsLoot={handleGrantExplorationExtras}
                inlineOptionResults={inlineDialogueResults} setInlineOptionResults={setInlineDialogueResults}
                storyChoices={allKnownChoices}
                onRecordChoice={(spec, actor, sourceName) =>
                  recordStoryChoice(spec, actor, currentNode.title, sourceName)
                }
                resolveNpcPortrait={resolveNpcPortrait}
                hubLeads={currentNode.leads}
                visitedLeadIds={visitedLeadIds}
                timeRemaining={Math.max(0, currentNode.maxTimeSegments - timeSegmentsUsed)}
                onSelectHubLead={(lead) => handleSelectLead(currentNode, lead)}
                onNavigateNode={navigateToNode}
                climaxLockedReason={climaxLockReason}
                sessionFlags={sessionFlags}
                discoveredMarkerIds={discoveredMarkerIds}
                onDiscoverMarker={handleDiscoverMarker}
                partyGoldGp={goldPurseGp}
                onOpenOutfitter={() => {
                  setShowOutfitter(true);
                  setShowRecoveryBar(false);
                }}
              />
            );
          })()}

          {/* Collapsible Leads Grid */}
          <div className="rounded-xl bg-[#1A1F2B] border border-white/10 px-3.5 py-2.5 space-y-2.5">
            <button
              type="button"
              onClick={() => setShowHubLeadCards((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-[#E5B85C] flex items-center gap-1.5">
                {showHubLeadCards ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                <span>Confirmation Docket Leads ({visitedLeadIds.length}/{currentNode.leads.length} Visited)</span>
              </span>
              <span className="text-[11px] text-[#9CA3AF]">{showHubLeadCards ? 'Collapse' : 'Expand List'}</span>
            </button>

            {showHubLeadCards && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {currentNode.leads.filter(lead=>hubLeadVisible(lead,sessionFlags)).map((lead) => {
                  const visited = visitedLeadIds.includes(lead.id);
                  const outOfTime=!hubLeadAvailable(currentNode,lead,visitedLeadIds,sessionFlags);
                  return (
                    <div
                      key={lead.id}
                      {...longPressProps(() => ({
                        title: lead.title,
                        subtitle: `${lead.category} · ${lead.location}`,
                        badge: visited ? 'Completed' : `${lead.timeCostSegments} Seg`,
                        accent: visited ? 'green' : 'gold',
                        stats: [
                          { label: 'Category', value: lead.category },
                          { label: 'Location', value: lead.location },
                          { label: 'Time Cost', value: `${lead.timeCostSegments} Segment` },
                        ],
                        sections: [{ heading: 'Docket Brief', body: lead.description }],
                      }))}
                      className={`rounded-lg p-3 border flex flex-col justify-between gap-2.5 ${
                        visited
                          ? 'bg-[#11141B]/70 border-[#62C38E]/35'
                          : outOfTime
                          ? 'bg-[#11141B]/40 border-white/5 opacity-60'
                          : 'bg-[#11141B] border-white/15 hover:border-[#D4A24C]/50'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-[11px] text-[#E5B85C]">
                          <span>{lead.category} · {lead.location}</span>
                          <span className="font-mono tabular-nums">
                            {visited ? 'Completed' : `${lead.timeCostSegments} Segment`}
                          </span>
                        </div>
                        <h3 className="font-display text-sm md:text-base font-bold text-[#F3F4F6]">{lead.title}</h3>
                        <p className="text-xs text-[#B4BAC6] leading-snug">{lead.description}</p>
                      </div>
                      <button
                        type="button"
                        disabled={outOfTime}
                        onClick={() => handleSelectLead(currentNode, lead)}
                        className={`w-full py-2 min-h-[36px] rounded-md text-xs font-semibold transition-colors ${
                          visited
                            ? 'bg-white/5 text-[#62C38E]'
                            : outOfTime
                            ? 'bg-white/5 text-[#6B7280] cursor-not-allowed'
                            : 'bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] border border-[#D4A24C]/40 text-[#E5B85C]'
                        }`}
                      >
                        {visited ? 'Revisit Lead' : outOfTime ? 'Unavailable' : 'Pursue Lead'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Act II Expedition Launch Banner (Unlocked once minimum leads completed) */}
          {(() => {
            const minReq = currentNode.minTimeSegmentsRequired ?? 0;
            const remainingReq = Math.max(0, minReq - timeSegmentsUsed);
            const climaxLocked = remainingReq > 0;
            return (
              <div
                className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  climaxLocked
                    ? 'bg-[#161B26] border-white/15'
                    : 'bg-[#1F2636] border-[#D4A24C]/55'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="text-xs uppercase tracking-wider text-[#E5B85C] font-semibold flex items-center gap-1.5">
                    <Swords className="w-3.5 h-3.5" />
                    <span>
                      {climaxLocked
                        ? `Act II Locked · Complete ${remainingReq} More Lead${remainingReq === 1 ? '' : 's'} (${timeSegmentsUsed}/${minReq})`
                        : 'Cairnlands Expedition Ready'}
                    </span>
                  </div>
                  <p className="text-xs text-[#D1D5DB]">
                    {climaxLocked
                      ? `Pursue at least ${minReq} Absalom Confirmation leads before dusk unlocks the North Gate—you have ${currentNode.maxTimeSegments} total hours before marching into the Cairnlands.`
                      : timeSegmentsUsed >= currentNode.maxTimeSegments
                      ? `All ${currentNode.maxTimeSegments} Absalom hours have elapsed—march north along the Cairnlands Causeway!`
                      : `North Gate is open! March into the Cairnlands now, or spend your final hour (${currentNode.maxTimeSegments - timeSegmentsUsed} left) on one last Absalom lead.`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={climaxLocked}
                  onClick={() => navigateToNode(currentNode.climaxNodeId)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] disabled:cursor-not-allowed text-[#11141B] text-sm font-semibold shrink-0"
                >
                  <span>{currentNode.climaxLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })()}
        </div>
      )}
  </>);
}
