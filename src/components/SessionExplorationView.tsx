import {StoryText} from './StoryText';
import {detectMagicExplorationRank} from '../lib/rules/exploration/utilitySpellAccess';
import {rewardCashGp} from '../lib/campaigns/sessionInventory';
import {ExplorationSceneIntro} from './ExplorationSceneIntro';
import {formatDuration} from '../lib/restTracking';
import { EXPLORATION_TIME, hotspotMinutes } from '../lib/campaigns/explorationTime';
import { ArrowRight, ChevronDown, ChevronRight, Sparkles } from 'lucide-react';
import { ExplorationActivity } from '../types/pf2e';
import { assuranceResult } from '../lib/rules/exploration/medicineFeats';
import { squeezeEligibility } from '../lib/rules/exploration/squeeze';
import { hotspotAttempted, explorationLock, resolveExplorationCheck, resolveExplorationAssurance, requiresExplorationCheck, requiredRankLabel } from '../lib/campaignExploration';
import { formatMod } from '../lib/pf2eRules';
import { OptionalPuzzlePanel } from './OptionalPuzzlePanel';
import { ExplorationMapBoard } from './ExplorationMapBoard';
import { CheckLine } from './CheckLine';
import { buildCharacterInspect } from './InspectOverlay';
import { DM_DIM_TEXT_CLASS, DmTag } from '../lib/dmMode';
import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionExplorationView({context}: {context:SessionRunnerViewContext}) {
  const { session, party, liveParty, inlineDialogueResults,setInlineDialogueResults, onUpdateExplorationActivity, EXPLORATION_ACTIVITIES, EXPLORATION_ACTIVITY_HINTS, longPressProps, dmMode, sessionFlags, setLootFound, partyHp, setShowRecoveryBar, selectedPcId, setSelectedPcId, hotspotResults, squeezeProgress, hotspotGmDetails, trapRetryNotes, discoveredMarkerIds, goldPurseGp, setGoldPurseGp, setShowOutfitter, awardXp, handleDiscoverMarker, storyChoices, showSquadDossier, setShowSquadDossier, showExplorationBar, setShowExplorationBar, showSceneProse, setShowSceneProse, currentNode, isAutoBest, activePc, renderAvatar, resolveNpcPortrait, routeFor, navigateToNode, addFlagsAndSeeds, allKnownChoices, recordStoryChoice, handleGrantExplorationExtras, currentRestRules, freeExplorationInspection, handleInspectHotspot, lockShotChoices, handleSqueeze, utilityChoices, handleUtilitySpell, advanceExplorationTime, previewTravel, canAccessOutfitter } = context;
  return (<>
      {/* ==================== NODE TYPE: EXPLORATION ==================== */}
      {currentNode.type === 'exploration' && (
        <div className="space-y-3">
          <ExplorationSceneIntro node={currentNode} context={context} />

          {/* Interactive Single-Party-Token Explorable Map */}
          {currentNode.mapConfig && activePc && (() => {
            const resolvedHere = currentNode.hotspots.filter((h) => hotspotAttempted(hotspotResults,h.id)).length;
            const reqHotspots = currentNode.minHotspotsRequired ?? 0;
            const lockReason = explorationLock(currentNode, hotspotResults, squeezeProgress);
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
                onAdvanceTime={advanceExplorationTime}
                hotspots={currentNode.hotspots}
                hotspotResults={hotspotResults}
                hotspotGmDetails={hotspotGmDetails}
                onInspectHotspot={(hsId,useAssurance,shot) => handleInspectHotspot(currentNode, hsId,useAssurance,shot)} lockShotChoices={lockShotChoices}
                onGrantFlagsSeedsLoot={handleGrantExplorationExtras}
                inlineOptionResults={inlineDialogueResults} setInlineOptionResults={setInlineDialogueResults}
                storyChoices={allKnownChoices}
                onRecordChoice={(spec, actor, sourceName) =>
                  recordStoryChoice(spec, actor, currentNode.title, sourceName)
                }
                resolveNpcPortrait={resolveNpcPortrait}
                onNavigateNode={navigateToNode}
                climaxLockedReason={lockReason}
                exitLockedReason={lockReason}
                sessionFlags={sessionFlags}
                discoveredMarkerIds={discoveredMarkerIds}
                onDiscoverMarker={handleDiscoverMarker}
                partyGoldGp={goldPurseGp}
                onOpenOutfitter={
                  canAccessOutfitter
                    ? () => {
                        setShowOutfitter(true);
                        setShowRecoveryBar(false);
                      }
                    : undefined
                }
              />
            );
          })()}

          {/* Squad Story & Background Weave on Opening Scene */}
          {currentNode.id === session.startNodeId && (
            <div className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/25 px-3.5 py-2.5 space-y-2">
              <button
                type="button"
                onClick={() => setShowSquadDossier((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left"
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-[#E5B85C] flex items-center gap-1.5">
                  {showSquadDossier ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                  <span>Your Squad · {session.golarionRegion}</span>
                </span>
                <span className="text-[11px] text-[#9CA3AF]">{showSquadDossier ? 'Hide' : `${party.length} Agents`}</span>
              </button>
              {showSquadDossier && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs pt-0.5">
                  {party.map((pc) => (
                    <div key={pc.id} className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 flex items-start gap-2.5">
                      {renderAvatar(pc.portraitUrl, pc.name, pc.portraitColor, 'w-10 h-10 rounded-full ring-1 ring-[#D4A24C]/60 shrink-0')}
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold text-[#F3F4F6]">
                          {pc.name}{' '}
                          <span className="font-normal text-[#9CA3AF]">
                            · {pc.ancestry} {pc.className} ({pc.faction})
                          </span>
                        </div>
                        {pc.physicalDescription && (
                          <p className="text-[#B4BAC6] leading-snug">{pc.physicalDescription}</p>
                        )}
                        {pc.backgroundSummary && (
                          <p className="text-[#9CA3AF] leading-snug">{pc.backgroundSummary}</p>
                        )}
                        {pc.personalHooks && (
                          <p className="text-[#E5B85C]/90 italic">Hook: {pc.personalHooks}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Exploration Activity Picker (available on every exploration scene!) */}
          <div className="rounded-xl bg-[#1A1F2B] border border-white/10 px-3.5 py-2.5 space-y-2">
            <button
              type="button"
              onClick={() => setShowExplorationBar((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1.5 min-w-0">
                {showExplorationBar ? <ChevronDown className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" />}
                <span className="truncate">Exploration Activities ({party.map((p) => `${p.name}: ${p.explorationActivity}`).join(' · ')})</span>
              </span>
              <span className="text-[11px] text-[#9CA3AF] shrink-0">{showExplorationBar ? 'Hide' : 'Edit'}</span>
            </button>
            {showExplorationBar && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                {party.map((pc) => (
                  <div key={pc.id} className="rounded-lg bg-[#11141B] border border-white/10 p-2 space-y-1">
                    <div className="text-xs font-semibold text-[#F3F4F6] truncate">{pc.name}</div>
                    <select
                      value={pc.explorationActivity}
                      onChange={(e) => onUpdateExplorationActivity(pc.id, e.target.value as ExplorationActivity)}
                      className="w-full px-2 py-1.5 min-h-[34px] rounded bg-[#1A1F2B] border border-white/15 text-xs text-[#E5B85C]"
                    >
                      {EXPLORATION_ACTIVITIES.map((act) => (
                        <option key={act} value={act} disabled={act==='Detect Magic'&&!detectMagicExplorationRank(liveParty.find(p=>p.id===pc.id)??pc)}>{act}</option>
                      ))}
                    </select>
                    <div className="text-[10px] text-[#9CA3AF] leading-snug">
                      {EXPLORATION_ACTIVITY_HINTS[pc.explorationActivity]}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {currentNode.hotspots.some(h => h.utilitySpell) && (
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3 space-y-2">
              <h3 className="text-sm font-semibold text-[#E5B85C]">Magical approaches</h3>
              {currentNode.hotspots.filter(h => h.utilitySpell).map(h => (
                <div key={h.id} className="rounded bg-[#11141B] p-2 space-y-1.5 text-xs">
                  <p className="text-[#F3F4F6] font-semibold">{h.label}</p><p className="text-[#9CA3AF]">{h.description}</p>
                  {hotspotResults[h.id] ? <p className="text-[#E5B85C]"><StoryText text={hotspotResults[h.id]}/></p> : utilityChoices(h).length ? (
                    <div className="flex flex-wrap gap-1">{utilityChoices(h).map(({pc,option,rank}) => (
                      <button key={pc.id+option.key+rank} type="button" onClick={() => handleUtilitySpell(currentNode,h.id,pc.id,option.key,rank)} className="px-2 py-2 rounded bg-[#D4A24C] text-[#11141B] font-semibold">{pc.name} · {option.spell.name}{option.kind === 'cantrip' ? ' (cantrip)' : ` (rank ${rank})`}</button>
                    ))}</div>
                  ) : <p className="text-[#9CA3AF]">No eligible prepared or available spell; use the ordinary approaches.</p>}
                </div>
              ))}
            </div>
          )}
          {currentNode.hotspots.some(h=>h.squeeze)&&(
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3 space-y-2">
              <h3 className="text-sm font-semibold text-[#E5B85C]">Tight passages · Squeeze</h3>
              {currentNode.hotspots.filter(h=>h.squeeze).map(h=>{
                const attempt=squeezeProgress[h.id],resolved=hotspotResults[h.id],blocked=currentNode.hotspots.some(other=>other.id!==h.id&&squeezeProgress[other.id]?.stuck);
                return <div key={h.id} className="rounded bg-[#11141B] p-2 space-y-2 text-xs">
                  <p className="font-semibold text-[#F3F4F6]">{h.label} · {h.squeeze!.distanceFt} ft</p><p className="text-[#9CA3AF]">{h.description}</p>
                  {(resolved||attempt)&&<p className={attempt?.stuck?'text-[#F87171]':'text-[#E5B85C]'}>{resolved??attempt?.message}</p>}
                  {!resolved&&!blocked&&<div className="flex flex-wrap gap-1">{party.filter(pc=>!attempt?.stuck||pc.id===attempt.actorId).map(pc=>{
                    const e=squeezeEligibility(pc,h.squeeze!);
                    const fixed=e.ok&&(e.requiresCheck||attempt?.stuck)?assuranceResult(pc,'acrobatics',pc.level,pc.skills?.acrobatics?.profRank??0):undefined;
                    return <div key={pc.id} className="flex flex-wrap gap-1"><button type="button" disabled={!e.ok||(partyHp[pc.id]??pc.currentHp)<=0} title={e.ok?undefined:e.reason} onClick={()=>handleSqueeze(currentNode,h.id,pc.id)} className="px-2 py-2 rounded bg-[#D4A24C] text-[#11141B] disabled:bg-white/10 disabled:text-[#9CA3AF] font-semibold">{!attempt?.stuck&&e.ok&&e.requiresCheck?<CheckLine actor={pc.name} label="Acrobatics" modifier={e.modifier} dc={h.squeeze!.dc}/>:<>{pc.name} · {attempt?.stuck?'Get free (1 min)':e.ok?'Fits without check':e.reason}</>}</button>{fixed!==undefined&&<button type="button" disabled={(partyHp[pc.id]??pc.currentHp)<=0} onClick={()=>handleSqueeze(currentNode,h.id,pc.id,true)} className="px-2 py-2 rounded bg-[#D4A24C]/20 text-[#E5B85C] disabled:opacity-45">{pc.name} · Assurance {fixed}</button>}</div>;
                  })}</div>}
                </div>;
              })}
            </div>
          )}
          {/* Classic Hotspot List (when scene has no spatial map) + Always-Available Continue Bar */}
          {!currentNode.mapConfig ? (
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] shrink-0">
                  Agent:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPcId('auto')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    isAutoBest ? 'bg-[#D4A24C] text-[#11141B]' : 'bg-[#11141B] text-[#F3F4F6] border border-white/10'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Auto</span>
                </button>
                {party.map((pc) => (
                  <button
                    key={pc.id}
                    type="button"
                    {...longPressProps(() => buildCharacterInspect(pc))}
                    onClick={() => setSelectedPcId(pc.id)}
                    className={`px-2.5 py-1 min-h-[32px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      !isAutoBest && activePc?.id === pc.id ? 'bg-[#D4A24C] text-[#11141B]' : 'bg-[#11141B] text-[#F3F4F6] border border-white/10'
                    }`}
                  >
                    {pc.name}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {currentNode.hotspots.filter(hs => !hs.utilitySpell&&!hs.squeeze).map((hs) => {
                  const res = hotspotResults[hs.id];
                  const check = resolveExplorationCheck(hs, liveParty, selectedPcId);
                  const assurance=resolveExplorationAssurance(hs,liveParty,selectedPcId);
                  const actor = check?.actor ?? activePc;
                  const mod = check?.modifier ?? 0;
                  const minutes=hotspotMinutes(hs,check?.actor,check?.actionSkill);
                  const freeInspection=!!check&&freeExplorationInspection(check.actor,hs.checkAction,minutes);
                  return (
                    <div
                      key={hs.id}
                      {...longPressProps(() => ({
                        title: hs.label,
                        subtitle: hs.skill ? `${(check?.label ?? hs.skill).toUpperCase()} Investigation` : 'Scene Hotspot',
                        badge: hs.skill ? `${formatMod(mod)}${hs.isSecret ? ' (Secret)' : ` vs DC ${(check?.dc ?? hs.dc)}`}` : undefined,
                        accent: res ? 'green' : 'gold',
                        stats: hs.isSecret ? [{ label: 'True DC', value: `DC ${(check?.dc ?? hs.dc) ?? '—'}`, dmOnly: true }] : undefined,
                        sections: [
                          { heading: 'Description', body: hs.description },
                          ...(res ? [{ heading: 'Findings', body: res }] : []),
                        ],
                      }))}
                      className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-1.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-[#F3F4F6]">{hs.label} <span className="text-[10px] font-normal whitespace-nowrap text-[#E5B85C]">· {freeInspection?'Expeditious Inspection · Free':formatDuration(minutes)}</span></div>
                          <p className="text-xs text-[#9CA3AF] mt-0.5">{hs.description}</p>
                        </div>
                        {!res && (
                          <div className="flex flex-wrap gap-1 min-w-0 sm:max-w-[60%] sm:shrink-0 sm:justify-end"><button
                            type="button"
                            disabled={requiresExplorationCheck(hs)&&!check}
                            onClick={() => handleInspectHotspot(currentNode, hs.id)}
                            className="px-3 py-1.5 min-h-[36px] rounded-md bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] border border-[#D4A24C]/45 text-xs font-semibold text-[#E5B85C] min-w-0 max-w-full cursor-pointer"
                          >
                            {hs.animalEmpathy&&!check?'Requires Ranger Animal Empathy':hs.requiredRank&&!check?requiredRankLabel(hs):hs.springsTrap?'Go ahead':hs.skill
                              ? <CheckLine actor={isAutoBest ? actor?.name : undefined} label={check?.label ?? hs.skill} modifier={mod} dc={hs.isSecret ? undefined : check?.dc ?? hs.dc}/>
                              : 'Inspect'}
                            {dmMode && hs.isSecret && <span className="ml-1 opacity-60 italic">[DM: DC {(check?.dc ?? hs.dc)}]</span>}
                          </button>{assurance&&<button type="button" onClick={()=>handleInspectHotspot(currentNode,hs.id,true)} className="min-w-0 max-w-full px-3 py-1.5 min-h-[36px] rounded-md border border-[#D4A24C]/45 text-xs text-[#E5B85C]"><CheckLine actor={assurance.actor.name} label={assurance.label}>Assurance {assurance.fixedTotal}{hs.isSecret?' (Secret)':''}</CheckLine></button>}{lockShotChoices(hs).map(shot=><button key={shot.actor.id+shot.weaponId} type="button" onClick={()=>handleInspectHotspot(currentNode,hs.id,false,{pcId:shot.actor.id,weaponId:shot.weaponId})} className="min-w-0 max-w-full px-3 py-1.5 min-h-[36px] rounded-md border border-[#D4A24C]/45 text-xs text-[#E5B85C]"><CheckLine actor={shot.actor.name} label={shot.label} modifier={shot.modifier} dc={shot.dc}/></button>)}</div>
                        )}
                      </div>
                      {!res&&trapRetryNotes[hs.id]&&<p role="status" className="text-xs text-[#E5B85C] leading-relaxed">{trapRetryNotes[hs.id]}</p>}
                      {res && (
                        <div className="text-xs text-[#E5B85C] bg-[#D4A24C]/10 border border-[#D4A24C]/25 rounded p-2 leading-relaxed">
                          {res}
                        </div>
                      )}
                      {dmMode && hotspotGmDetails[hs.id] && (
                        <div className={`text-[11px] ${DM_DIM_TEXT_CLASS}`}>
                          <DmTag /> {hotspotGmDetails[hs.id]}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {(() => {
                const resolvedHere = currentNode.hotspots.filter((h) => hotspotAttempted(hotspotResults,h.id)).length;
                const reqHotspots = currentNode.minHotspotsRequired ?? 0;
                const locked = Boolean(explorationLock(currentNode, hotspotResults, squeezeProgress));
                return (
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                    {locked ? (
                      <span className="text-xs text-[#E5B85C]">
                        {currentNode.minHotspotsHint ||
                          `Investigate at least ${reqHotspots} clue(s) before proceeding (${resolvedHere}/${reqHotspots}).`}
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => navigateToNode(currentNode.nextNodeId)}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] disabled:cursor-not-allowed text-[#11141B] text-sm font-semibold"
                    >
                      <span>{routeFor(currentNode.nextNodeId)?.label ?? (currentNode.nextLabel || 'Continue')}{(()=>{const t=previewTravel(currentNode.nextNodeId);return t&&t.minutes>0?' · '+formatDuration(t.minutes):'';})()}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                );
              })()}
            </div>
          ) : (() => {
            const resolvedHere = currentNode.hotspots.filter((h) => hotspotAttempted(hotspotResults,h.id)).length;
            const reqHotspots = currentNode.minHotspotsRequired ?? 0;
            const locked = Boolean(explorationLock(currentNode, hotspotResults, squeezeProgress));
            return (
              <div className="flex flex-wrap items-center justify-between gap-2">
                {locked ? (
                  <span className="text-xs text-[#E5B85C]">
                    {currentNode.minHotspotsHint ||
                      `Investigate at least ${reqHotspots} clue(s) on the map before advancing (${resolvedHere}/${reqHotspots}).`}
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => navigateToNode(currentNode.nextNodeId)}
                  className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] disabled:cursor-not-allowed text-[#11141B] text-sm font-semibold max-w-full text-left cursor-pointer"
                >
                  <span>{routeFor(currentNode.nextNodeId)?.label ?? (currentNode.nextLabel || 'Continue')}{(()=>{const t=previewTravel(currentNode.nextNodeId);return t&&t.minutes>0?' · '+formatDuration(t.minutes):'';})()}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })()}

          {currentNode.optionalPuzzle && (
            <OptionalPuzzlePanel
              key={currentNode.optionalPuzzle.id}
              puzzle={currentNode.optionalPuzzle}
              party={liveParty}
              sessionFlags={sessionFlags}
              solved={sessionFlags.includes(currentNode.optionalPuzzle.setsFlagOnSolve)}
              onAttempt={(attemptFlag)=>{
                addFlagsAndSeeds([attemptFlag],[]);
                advanceExplorationTime(EXPLORATION_TIME.puzzle,'Test puzzle mechanism');
              }}
              onBypassAttempt={(hint) => {
                advanceExplorationTime(EXPLORATION_TIME.puzzleBypass,'Attempt puzzle bypass');
                const id = currentNode.optionalPuzzle!.id;
                addFlagsAndSeeds(['puzzle-bypass-attempt:' + id, ...(hint ? ['puzzle-bypass-hint:' + id] : [])], []);
              }}
              onSolve={(res) => {
                if(sessionFlags.includes(currentNode.optionalPuzzle!.setsFlagOnSolve))return;
                addFlagsAndSeeds([res.flag], res.noticesSeedId ? [res.noticesSeedId] : []);
                awardXp({
                  id: `xp-puzzle-${currentNode.optionalPuzzle!.id}`,
                  label: `Secret Solved: ${currentNode.optionalPuzzle!.title}`,
                  xp: 30,
                  category: 'discovery',
                });
                if (res.lootReward) {
                  const creditedGoldGp=rewardCashGp(res.lootReward);
                  if(creditedGoldGp>0)setGoldPurseGp(g=>g+creditedGoldGp);
                  setLootFound((prev) => [
                    ...prev,
                    {
                      id: `puzzle-loot-${session.id}-${currentNode.optionalPuzzle!.id}`,
                      ...res.lootReward!,creditedGoldGp,
                      assignedToPcId: party[0]?.id ?? '',
                    },
                  ]);
                }
              }}
            />
          )}
        </div>
      )}
  </>);
}
