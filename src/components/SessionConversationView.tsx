import { useLayoutEffect, useRef } from 'react';
import {StoryText} from './StoryText';
import {taleBoard} from '../lib/campaigns/conversationContest';
import {StoryContestPanel} from './StoryContestPanel';
import {dialogueMinutes} from '../lib/campaigns/explorationTime';
import { ArrowRight, Feather, MessageSquare, Sparkles } from 'lucide-react';
import { formatMod } from '../lib/pf2eRules';
import { buildCharacterInspect } from './InspectOverlay';
import { CheckLine } from './CheckLine';
import { DM_DIM_CLASS, DM_DIM_TEXT_CLASS, DmTag } from '../lib/dmMode';
import { describeFlagGate } from '../lib/storyChoices';
import type { SessionRunnerViewContext } from './SessionRunner';
import { ResolvedArtImg } from './ResolvedArtImg';

export function SessionConversationView({context}: {context:SessionRunnerViewContext}) {
  const { session, party, longPressProps, dmMode, setSelectedPcId, convTurnId, convTranscript, convCompleted, askedOptionIds, currentNode, isAutoBest, activePc, dialogueCheck, dialogueActor, dialogueSpeakers, freeExplorationInspection, shownCost, renderAvatar, resolveNpcPortrait, routeFor, navigateToNode, previewTravel, optionAvailability, handleDialogueOption } = context;
  const log = useRef<HTMLDivElement>(null);
  const read = useRef<{ nodeId: string; count: number } | null>(null);
  // Show new lines from the first of them, so a long reply is read from its start.
  useLayoutEffect(() => {
    if (currentNode.type !== 'conversation' || !log.current) return;
    const before = read.current, count = convTranscript.length;
    read.current = { nodeId: currentNode.id, count };
    if (before?.nodeId === currentNode.id && before.count === count) return;
    const resumed = !before && askedOptionIds.length > 0;
    const first = before?.nodeId === currentNode.id && count > before.count ? before.count
      : resumed ? Math.max(0, convTranscript.findLastIndex((entry) => entry.isPc)) : 0;
    const line = log.current.children[first];
    if (!line) return;
    const top = first === 0 ? 0 : log.current.scrollTop + line.getBoundingClientRect().top - log.current.getBoundingClientRect().top - 8;
    log.current.scrollTo({ top, behavior: before && first > 0 ? 'smooth' : 'auto' });
  }, [currentNode, convTranscript, askedOptionIds.length]);
  const travelNote = (nodeId: string) => { const cost = shownCost(previewTravel(nodeId)?.minutes ?? 0); return cost ? ' · ' + cost : ''; };
  return (<>
      {/* ==================== NODE TYPE: MULTI-TURN CONVERSATION (VIEWPORT-FITTED CHAT) ==================== */}
      {currentNode.type === 'conversation' && (
        <div className="rounded-xl overflow-hidden bg-[#1A1F2B] border border-white/10 play-height min-h-[400px] flex flex-col">
          {currentNode.backdropUrl && (
            <div className="h-9 md:h-24 relative shrink-0">
              <ResolvedArtImg src={currentNode.backdropUrl} alt={currentNode.title} className="w-full h-full object-cover opacity-75" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2B] via-[#1A1F2B]/55 to-transparent" />
              <div className="absolute bottom-1.5 sm:bottom-2.5 left-3 right-3">
                <div className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#E5B85C] truncate">{currentNode.location}</div>
                <h2 className="max-md:hidden font-display text-xl font-bold text-[#F3F4F6] truncate">{currentNode.title}</h2>
              </div>
            </div>
          )}

          {/* Unified Conversation Chat Log (Scrolls independently inside the viewport card) */}
          <div ref={log} className="flex-1 min-h-0 p-2.5 sm:p-3.5 space-y-2 overflow-y-auto border-b border-white/10">
            {convTranscript.map((entry, idx) => {
              if (entry.isNarrator) {
                return (
                  <p key={idx} className="text-xs md:text-sm text-[#B4BAC6] leading-relaxed italic px-1 pb-1 border-b border-white/5 whitespace-pre-line">
                    <StoryText text={entry.text}/>
                  </p>
                );
              }
              if (entry.isPc) {
                const speakingPc = party.find((p) => p.name === entry.speaker);
                return (
                  <div key={idx} className="flex items-start justify-end gap-2">
                    <div
                      {...(speakingPc ? longPressProps(() => buildCharacterInspect(speakingPc)) : {})}
                      className="rounded-lg bg-[#D4A24C]/12 border border-[#D4A24C]/30 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs md:text-sm text-[#F3F4F6] max-w-[85%] leading-relaxed"
                    >
                      <div className="text-[10px] uppercase tracking-wider text-[#E5B85C] font-semibold mb-0.5">
                        {entry.speaker}
                      </div>
                      <StoryText text={entry.text}/>
                    </div>
                    {speakingPc &&
                      renderAvatar(
                        speakingPc.portraitUrl,
                        speakingPc.name,
                        speakingPc.portraitColor,
                        'w-7 h-7 rounded-full ring-1 ring-[#D4A24C]/60 shrink-0 mt-0.5'
                      )}
                  </div>
                );
              }

              const npcSrc = entry.isSecret ? null : resolveNpcPortrait(entry.npcId, entry.speaker);
              return (
                <div
                  key={idx}
                  {...longPressProps(() => ({
                    title: entry.speaker,
                    subtitle: entry.speakerRole || (entry.isSecret ? 'Secret Impression' : currentNode.location),
                    accent: entry.isSecret ? 'gold' : 'blue',
                    sections: [{ heading: 'Dialogue Entry', body: entry.text }],
                  }))}
                  className={`rounded-lg p-2.5 sm:p-3 flex items-start gap-2.5 ${
                    entry.isSecret
                      ? 'bg-[#D4A24C]/10 border border-[#D4A24C]/30 text-[#E5B85C] italic'
                      : 'bg-[#11141B] border border-white/10 text-[#F3F4F6]'
                  }`}
                >
                  {!entry.isSecret &&
                    renderAvatar(
                      npcSrc,
                      entry.speaker,
                      '#3B4A66',
                      'w-9 h-9 sm:w-10 sm:h-10 rounded-full ring-1 ring-[#D4A24C]/65 shrink-0 mt-0.5'
                    )}
                  <div className="min-w-0 space-y-1 flex-1">
                    <div className="text-[11px] font-semibold text-[#E5B85C]">
                      {entry.speaker}
                      {entry.speakerRole && (
                        <span className="text-[#9CA3AF] font-normal"> · {entry.speakerRole}</span>
                      )}
                    </div>
                    <p className="text-xs md:text-sm leading-relaxed whitespace-pre-line">
                      <StoryText text={entry.text}/>
                    </p>
                    {dmMode && entry.gmDetail && (
                      <p className={`text-[11px] not-italic ${DM_DIM_TEXT_CLASS}`}>
                        <DmTag /> {entry.gmDetail}
                      </p>
                    )}
                    {entry.hubPrompt && (
                      <p className="text-xs text-[#E5B85C]/90 italic pt-0.5">{entry.hubPrompt}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pinned Bottom Decisions & PC Speaker Picker */}
          <div key={convTurnId ?? 'end'} className="shrink-0 max-h-[48%] overflow-y-auto p-2.5 sm:p-3.5 space-y-2 bg-[#151923]">
            {(() => {
              const activeTurn = !convCompleted && convTurnId ? currentNode.turns[convTurnId] : null;
              const unaskedOptions = activeTurn
                ? activeTurn.options.filter(opt=>dialogueSpeakers(opt).length>0)
                : [];
              const remainingOptions = unaskedOptions.filter(
                (opt) => optionAvailability(opt, dialogueActor(opt)) === 'open'
              );
              const gatedOptions = dmMode
                ? unaskedOptions.filter(
                    (opt) => optionAvailability(opt, dialogueActor(opt)) === 'gated'
                  )
                : [];

              if (currentNode.contest && !convCompleted && !taleBoard(convTranscript).closed)
                return <StoryContestPanel contest={currentNode.contest} context={context}/>;

              if (activeTurn && (remainingOptions.length>0||unaskedOptions.some(opt=>opt.choice?.scope==='character'&&dialogueSpeakers(opt).some(p=>optionAvailability(opt,p)==='open')))) {
                return (
                  <>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      <span className="max-md:hidden text-[11px] text-[#9CA3AF] shrink-0">Speaker:</span>
                      <button
                        type="button"
                        onClick={() => setSelectedPcId('auto')}
                        className={`inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          isAutoBest ? 'bg-[#D4A24C] text-[#11141B]' : 'bg-[#11141B] text-[#F3F4F6] border border-white/10'
                        }`}
                        title="Automatically pick the party member with the highest bonus for each skill check"
                      >
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span>Auto</span>
                      </button>
                      {party.map((pc) => (
                        <button
                          key={pc.id}
                          type="button"
                          {...longPressProps(() => buildCharacterInspect(pc))}
                          onClick={() => setSelectedPcId(pc.id)}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 min-h-[30px] rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                            !isAutoBest && activePc?.id === pc.id ? 'bg-[#D4A24C] text-[#11141B]' : 'bg-[#11141B] text-[#F3F4F6] border border-white/10'
                          }`}
                        >
                          {renderAvatar(pc.portraitUrl, pc.name, pc.portraitColor, 'w-4 h-4 rounded-full shrink-0')}
                          <span>{pc.name}</span>
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1.5">
                      {remainingOptions.length===0&&<p className="text-xs text-[#B4BAC6]">Choose another speaker or Auto to answer the remaining choices.</p>}
                      {remainingOptions.map((opt) => {
                        const actor = dialogueActor(opt);
                        const bgMatch =
                          opt.requiresTraitOrBgKeyword &&
                          actor &&
                          `${actor.background} ${actor.backgroundSummary} ${actor.personalHooks} ${actor.className}`
                            .toLowerCase()
                            .includes(opt.requiresTraitOrBgKeyword.toLowerCase());
                        const check = dialogueCheck(opt);
                        const cost = shownCost(dialogueMinutes(opt,dialogueActor(opt),check?.actionSkill));
                        const mod = check?.modifier ?? 0;
                        const skillLabel = check?.label ?? opt.skill ?? (opt.checkAction==='sense-motive'?'Perception · Sense Motive':opt.checkAction==='seek'?'Perception · Seek':undefined);
                        const checked = !!(opt.skill || opt.checkAction || opt.isSecret || opt.dc!==undefined);
                        const unavailable = !actor || (checked && !check);

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            {...longPressProps(() => ({
                              title: opt.label,
                              subtitle: `${activeTurn.speakerName}${opt.topicTag ? ` · ${opt.topicTag}` : ''}`,
                              badge: checked ? formatMod(mod) : opt.concludesConversation ? 'Conclude' : 'Free',
                              accent: 'gold',
                              stats: [
                                { label: 'Speaker', value: actor?.name ?? 'Party' },
                                ...(checked
                                  ? [
                                      { label: 'Skill', value: `${skillLabel} ${formatMod(mod)}` },
                                      { label: 'Target DC', value: opt.isSecret ? 'Secret' : `DC ${opt.dc ?? '—'}` },
                                      ...(opt.isSecret ? [{ label: 'True DC', value: `DC ${opt.dc ?? '—'}`, dmOnly: true }] : []),
                                    ]
                                  : [{ label: 'Check', value: 'No roll required' }]),
                              ],
                              sections: [
                                {
                                  heading: 'Dialogue Option',
                                  body: checked
                                    ? opt.isSecret
                                      ? `Secret ${skillLabel} check rolled by ${actor?.name ?? 'agent'} (${formatMod(mod)}).`
                                      : `Open ${skillLabel} check (${formatMod(mod)}) against DC ${opt.dc}.`
                                    : 'Direct dialogue reply with no roll required.',
                                },
                                ...(bgMatch
                                  ? [
                                      {
                                        heading: 'Background Tie-In',
                                        body: `${actor?.name} has a personal or background connection to this topic!`,
                                      },
                                    ]
                                  : []),
                              ],
                            }))}
                            disabled={unavailable}
                            onClick={() => handleDialogueOption(currentNode, opt.id)}
                            className={`w-full text-left px-3 py-2 min-h-[38px] rounded-lg border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-1 cursor-pointer ${
                              opt.concludesConversation
                                ? 'bg-[#D4A24C]/12 hover:bg-[#D4A24C]/22 border-[#D4A24C]/55 text-[#F3F4F6]'
                                : bgMatch
                                ? 'bg-[#D4A24C]/15 border-[#D4A24C]/55 text-[#F3F4F6]'
                                : 'bg-[#11141B] hover:bg-white/5 border-white/10 text-[#F3F4F6]'
                            }`}
                          >
                            <div className="text-[13px] md:text-sm leading-snug font-semibold flex items-start gap-2">
                              {opt.concludesConversation ? (
                                <ArrowRight className="w-3.5 h-3.5 mt-0.5 text-[#E5B85C] shrink-0" />
                              ) : (
                                <MessageSquare className="w-3.5 h-3.5 mt-0.5 text-[#D4A24C] shrink-0" />
                              )}
                              <span className="min-w-0">
                                {opt.topicTag && <span className="text-[11px] font-medium text-[#E5B85C]">{opt.topicTag} · </span>}
                                {opt.label} <span className="text-[10px] font-normal whitespace-nowrap text-[#E5B85C]">{cost&&(check&&freeExplorationInspection(actor,opt.checkAction,dialogueMinutes(opt,actor,check.actionSkill))?'· Expeditious Inspection · Free':'· '+cost)}</span>
                              {opt.choice && (
                                <span
                                  className="ml-1.5 inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded bg-[#62C38E]/15 text-[#8FD9AE] text-[10px] font-bold uppercase tracking-wider"
                                  title="A role-play decision. The chronicle remembers it."
                                >
                                  <Feather className="w-2.5 h-2.5" />
                                  Choice
                                </span>
                              )}
                              {bgMatch && (
                                <span className="text-[11px] text-[#E5B85C]">· {actor?.name} Tie</span>
                              )}
                              </span>
                            </div>
                            {checked && (
                              <CheckLine actor={unavailable ? 'No eligible speaker' : isAutoBest ? actor?.name : undefined} label={skillLabel ?? ''} modifier={mod} dc={opt.isSecret ? undefined : opt.dc}
                                className="text-[11px] text-[#E5B85C] sm:max-w-[60%] sm:shrink-0">
                                {dmMode && opt.isSecret && (
                                  <span className={DM_DIM_TEXT_CLASS}>[DM: DC {opt.dc}]</span>
                                )}
                              </CheckLine>
                            )}
                          </button>
                        );
                      })}
                      {gatedOptions.map((opt) => (
                        <div
                          key={opt.id}
                          className={`${DM_DIM_CLASS} px-3 py-2 text-xs text-[#DDD6FE] flex items-start gap-1.5`}
                        >
                          <DmTag label="Locked" className="mt-[1px]" />
                          <div className="min-w-0">
                            <div className="font-semibold">{opt.label}</div>
                            <div className="text-[11px] opacity-80">{describeFlagGate(opt)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                );
              }

              return (
                <div className="flex flex-wrap justify-end gap-2">
                  {currentNode.returnNodeId && currentNode.returnNodeId !== currentNode.nextNodeId && (
                    <button
                      type="button"
                      onClick={() => navigateToNode(currentNode.returnNodeId)}
                      className="px-3.5 py-2 min-h-[38px] rounded-md bg-white/10 text-xs font-semibold text-[#F3F4F6] cursor-pointer"
                    >
                      Return to {session.nodes[currentNode.returnNodeId]?.title ?? 'Hub'}{travelNote(currentNode.returnNodeId)}
                    </button>
                  )}
                  {currentNode.nextNodeId && (
                    <button
                      type="button"
                      onClick={() => navigateToNode(currentNode.nextNodeId!)}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-semibold cursor-pointer"
                    >
                      <span>{routeFor(currentNode.nextNodeId)?.label ?? `Proceed to ${session.nodes[currentNode.nextNodeId]?.title ?? 'Next Scene'}`}{travelNote(currentNode.nextNodeId)}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}
  </>);
}
