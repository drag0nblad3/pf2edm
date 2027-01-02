import {formatDuration} from '../lib/restTracking';
import {StoryText} from './StoryText';
import {hubLeadVisible,hubLeadAvailable} from '../lib/campaigns/hubProgress';
import { ChevronDown, ChevronRight, Clock } from 'lucide-react';
import { NextStepBar } from './NextStepBar';
import { ReadMore } from './ReadMore';
import { ExplorationMapBoard } from './ExplorationMapBoard';
import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionHubView({context}: {context:SessionRunnerViewContext}) {
  const { party, liveParty, comebackPlace, recordComeback, inlineDialogueResults,setInlineDialogueResults,longPressProps, visitedLeadIds, timeSegmentsUsed, sessionFlags, selectedPcId, setSelectedPcId, discoveredMarkerIds, goldPurseGp, handleDiscoverMarker, storyChoices, showHubLeadCards, setShowHubLeadCards, currentNode, activePc, resolveNpcPortrait, navigateToNode, allKnownChoices, recordStoryChoice, handleGrantExplorationExtras, handleSelectLead, advanceExplorationTime, shownCost, openOutfitter, canAccessOutfitter } = context;
  const segmentTime = (segments: number) => formatDuration(segments * ((currentNode.type === 'hub' ? currentNode.segmentMinutes : undefined) ?? 60));
  return (<>
      {/* ==================== NODE TYPE: NON-LINEAR HUB ==================== */}
      {currentNode.type === 'hub' && (
        <div className="space-y-2.5">
          <div className="rounded-xl bg-[#1A1F2B] border border-white/10 px-3 py-2 md:p-3.5 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#E5B85C]">{currentNode.location}</p>
                <h2 className="max-md:hidden font-display text-xl font-bold text-[#F3F4F6]">{currentNode.title}</h2>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-[#E5B85C]">
                <Clock className="w-3.5 h-3.5" />{segmentTime(Math.max(0, currentNode.maxTimeSegments - timeSegmentsUsed))} left
              </span>
            </div>
            <ReadMore key={currentNode.id} lines={3} className="text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line"><StoryText text={currentNode.narration}/></ReadMore>
          </div>

          {/* Interactive Single-Party-Token Absalom District Exploration Map */}
          {currentNode.mapConfig && activePc && (() => {
            const minReq = currentNode.minTimeSegmentsRequired ?? 0;
            const remainingReq = Math.max(0, minReq - timeSegmentsUsed);
            const climaxLockReason =
              remainingReq > 0
                ? `Finish ${remainingReq} more lead${remainingReq === 1 ? '' : 's'} first (${timeSegmentsUsed}/${minReq}).`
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
                onAdvanceTime={advanceExplorationTime} shownCost={shownCost} segmentTime={segmentTime}
                comebackPlace={comebackPlace} skillDice={context.skillDice}
                onComeback={recordComeback}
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
                onOpenOutfitter={canAccessOutfitter ? openOutfitter : undefined}
              />
            );
          })()}

          {/* Collapsible Leads Grid */}
          <div className="rounded-xl bg-[#1A1F2B] border border-white/10 px-2.5 md:px-3.5 py-2 space-y-2">
            <button
              type="button"
              onClick={() => setShowHubLeadCards((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <span className="min-h-[28px] text-sm font-semibold text-[#E5B85C] flex items-center gap-1.5">
                {showHubLeadCards ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                <span>Leads · {currentNode.leads.filter((lead) => visitedLeadIds.includes(lead.id)).length}/{currentNode.leads.length} done</span>
              </span>
              <span className="text-[11px] text-[#9CA3AF]">{showHubLeadCards ? 'Hide' : 'Show'}</span>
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
                        badge: visited ? 'Completed' : segmentTime(lead.timeCostSegments),
                        accent: visited ? 'green' : 'gold',
                        stats: [
                          { label: 'Category', value: lead.category },
                          { label: 'Location', value: lead.location },
                          { label: 'Time Cost', value: segmentTime(lead.timeCostSegments) },
                        ],
                        sections: [{ heading: 'Lead', body: lead.description }],
                      }))}
                      className={`rounded-lg px-3 py-2 border space-y-1 ${
                        visited
                          ? 'bg-[#11141B]/70 border-[#62C38E]/35'
                          : outOfTime
                          ? 'bg-[#11141B]/40 border-white/5 opacity-60'
                          : 'bg-[#11141B] border-white/15 hover:border-[#D4A24C]/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-display text-sm md:text-base font-bold text-[#F3F4F6]">{lead.title}</h3>
                          <p className="text-[11px] text-[#E5B85C]">{visited ? 'Done' : segmentTime(lead.timeCostSegments)} · {lead.category} · {lead.location}</p>
                        </div>
                        <button
                          type="button"
                          disabled={outOfTime}
                          aria-label={`${visited ? 'Revisit' : 'Pursue'} ${lead.title}`}
                          onClick={() => handleSelectLead(currentNode, lead)}
                          className={`shrink-0 min-h-[40px] px-3.5 rounded-md text-xs font-semibold cursor-pointer disabled:cursor-not-allowed ${
                            visited
                              ? 'bg-white/5 text-[#62C38E]'
                              : outOfTime
                              ? 'bg-white/5 text-[#6B7280]'
                              : 'bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] border border-[#D4A24C]/40 text-[#E5B85C]'
                          }`}
                        >
                          {visited ? 'Revisit' : outOfTime ? 'No time' : 'Pursue'}
                        </button>
                      </div>
                      <p className="text-xs text-[#B4BAC6] leading-snug"><StoryText text={lead.description}/></p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {(() => {
            const required = currentNode.minTimeSegmentsRequired ?? 0, missing = Math.max(0, required - timeSegmentsUsed);
            return (
              <NextStepBar
                label={currentNode.climaxLabel}
                lockedHint={missing > 0 ? `Finish ${missing} more lead${missing === 1 ? '' : 's'} first (${timeSegmentsUsed}/${required}).` : null}
                onGo={() => navigateToNode(currentNode.climaxNodeId)}
              />
            );
          })()}
        </div>
      )}
  </>);
}
