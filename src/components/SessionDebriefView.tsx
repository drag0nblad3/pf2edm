import {StoryText} from './StoryText';
import {usesMilestoneAdvancement} from '../lib/campaigns/milestoneAdvancement';
import { ArrowRight, Award, Check, ChevronDown, ChevronRight, BookOpen, Feather, Compass, Copy, Shield, Sparkles } from 'lucide-react';
import { buildChatHandoffPacket } from '../lib/handoffPacket';
import { findNextRoadmapSessionInfo } from '../lib/roadmapSessionBuilder';
import { DmOnly } from '../lib/dmMode';
import {captureChapterRecovery} from '../lib/campaigns/chapterRecovery';
import {completeSessionGameTime} from '../lib/campaigns/campaignElapsedTime';
import { ChoiceChronicle } from './ChoiceChronicle';
import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionDebriefView({context}: {context:SessionRunnerViewContext}) {
  const { campaign, session, party, onCompleteSession, trialActiveMs, trialTimingPartial, sessionFlags: playedFlags, noticedSeeds, adjudicationNotes, consumablesUsedByPc, lootFound, partyHp, xpLedger, goldPurseGp, purchasedConsumablesByPc, totalEarnedXp, storyChoices, sessionNotes, reflectionAnswers, setReflectionAnswers, showDebriefDeltas, setShowDebriefDeltas, copiedHandoff, setCopiedHandoff, currentNode, renderAvatar, reflection, buildReflectionNotes, buildCompletedRecord } = context;
  // The debrief's own flag is earned by finishing the chapter.
  const sessionFlags = currentNode.type === 'debrief' && currentNode.setsFlag ? [...new Set([...playedFlags, currentNode.setsFlag])] : playedFlags;
  return (<>
      {/* ==================== NODE TYPE: DEBRIEF & PER-CHARACTER CHANGES ==================== */}
      {currentNode.type === 'debrief' && (() => {
        const record = {...buildCompletedRecord(currentNode),gameTime:completeSessionGameTime(context.restClock),partyCompiledEffects:context.partyCompiledEffects,recoveryState:captureChapterRecovery(context.restClock,context.battleMedicineImmunity)};
        const handoffText = buildChatHandoffPacket(
          {
            ...campaign,
            worldFlags: Array.from(new Set([...campaign.worldFlags, ...sessionFlags])),
            foreshadowingLedger: campaign.foreshadowingLedger.map((s) =>
              noticedSeeds.includes(s.id) ? { ...s, status: 'noticed' } : s
            ),
            choiceLog: [...(campaign.choiceLog ?? []), ...storyChoices],
            characterNotes: [...(campaign.characterNotes ?? []), ...sessionNotes, ...buildReflectionNotes()],
          },
          record
        );

        return (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/45 p-5 space-y-3">
              <div className="text-xs uppercase tracking-wider text-[#E5B85C] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Chronicle Complete · {currentNode.location}
              </div>
              <h2 className="font-display text-2xl font-bold text-[#F3F4F6]">{currentNode.title}</h2>
              <p className="text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line"><StoryText text={currentNode.baseSummary}/></p>
              <p className="text-xs text-[#9CA3AF]">Session-length trial: {Math.round(trialActiveMs / 60000)} min active foreground time{trialTimingPartial ? ' (partial timing)' : ''} · {totalEarnedXp} earned XP · {xpLedger.filter(e => e.category === 'combat').length} completed combats · {xpLedger.filter(e => e.id.startsWith('xp-route-')).length} bypassed encounters. Time excludes background and prolonged inactivity; Lodge time is not included.</p>
            </div>

            {/* PF2e Remastered Earned XP Ledger Breakdown */}
            {xpLedger.length > 0 && (
              <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#E5B85C] flex items-center gap-1.5">
                    <Award className="w-4 h-4 shrink-0" />
                    <span>PF2e Remastered XP Earned This Session</span>
                  </h3>
                  <span className="font-mono tabular-nums text-sm font-bold text-[#62C38E]">
                    Encounter & accomplishment XP: {totalEarnedXp}; {usesMilestoneAdvancement(campaign) ? 'milestone advancement' : `advancement: +${session.advancementXp ?? totalEarnedXp} XP per Agent`}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                  {xpLedger.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded bg-[#11141B] border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-[#D1D5DB] truncate">{entry.label}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#62C38E] shrink-0">
                        +{entry.xp} XP
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Per-Character Post-Session Changes (Pathbuilder Sync Card!) */}
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 md:p-5 space-y-3">
              <button
                type="button"
                onClick={() => setShowDebriefDeltas((v) => !v)}
                className="w-full flex items-center justify-between flex-wrap gap-2 text-left"
              >
                <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                  {showDebriefDeltas ? <ChevronDown className="w-4 h-4 text-[#D4A24C]" /> : <ChevronRight className="w-4 h-4 text-[#D4A24C]" />}
                  <Shield className="w-4 h-4 text-[#D4A24C]" />
                  <span>Per-Character Summary of Changes</span>
                </h3>
                <span className="text-xs text-[#9CA3AF]">{showDebriefDeltas ? 'Collapse' : `${record.perCharacterDeltas.length} Agents`}</span>
              </button>
              {showDebriefDeltas && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {record.perCharacterDeltas.map((d) => {
                    const pcObj = party.find((p) => p.id === d.characterId);
                    const totalXpNow = (pcObj?.xp ?? 0) + d.xpGained;
                    return (
                    <div key={d.characterId} className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#F3F4F6]">{d.characterName}</span>
                        <span className="font-mono text-[#62C38E] tabular-nums">
                          +{d.xpGained} XP {usesMilestoneAdvancement(campaign) ? '(informational)' : `(${Math.min(1000,totalXpNow)}/1000)`} · +{d.goldGained} gp
                        </span>
                      </div>
                      {d.leveledUp && (
                        <div className="text-[#E5B85C] font-semibold">
                          Level Up Ready: Level {d.previousLevel} → Level {d.newLevel}! (Choose advancement in the Lodge or sync via Pathbuilder)
                        </div>
                      )}
                      <div className="text-[#B4BAC6]">
                        <strong>Loot Claimed:</strong> {d.lootClaimed.length ? d.lootClaimed.join(', ') : 'None'}
                      </div>
                      <div className="text-[#B4BAC6]">
                        <strong>Consumables Expended:</strong> {d.consumablesUsed.length ? d.consumablesUsed.join(', ') : 'None'}
                      </div>
                      <div className="text-[#9CA3AF]">
                        <strong>Faction Reputation:</strong> {d.reputationChange}
                        {d.newNpcTies.length > 0 ? ` · Ties: ${d.newNpcTies.join(', ')}` : ''}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Uncovered Clues & Unvisited District Leads (Spoiler-Free) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-1.5 text-xs">
                <div className="font-semibold text-[#E5B85C] uppercase tracking-wider">Field Notes &amp; Clues</div>
                {(() => {
                  const uncovered = session.foreshadowingSeeds.filter((s) => noticedSeeds.includes(s.id));
                  if (uncovered.length === 0) {
                    return (
                      <p className="text-[#9CA3AF]">
                        Your squad completed the assignment cleanly; no unusual extra clues were logged in your field journal.
                      </p>
                    );
                  }
                  return uncovered.map((seed) => (
                    <div key={seed.id} className="text-[#D1D5DB]">
                      <strong className="text-[#62C38E]">{seed.title}</strong>
                      <p className="text-[#9CA3AF] mt-0.5">{seed.hintText}</p>
                    </div>
                  ));
                })()}
              </div>
              <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-1.5 text-xs">
                <div className="font-semibold text-[#E5B85C] uppercase tracking-wider">District Leads</div>
                <p className="text-[#9CA3AF]">
                  {record.skippedLeads.length > 0
                    ? `Unvisited today: ${record.skippedLeads.join(' · ')}.`
                    : 'Your squad visited every lead in this district.'}
                </p>
                {adjudicationNotes.length > 0 && (
                  <div className="pt-1.5 border-t border-white/10">
                    <div className="font-semibold text-[#F3F4F6] mb-1">Table Rulings:</div>
                    {adjudicationNotes.map((n, i) => (
                      <div key={i} className="text-[#9CA3AF]">• {n}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Role-Play Choices This Session */}
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#E5B85C] flex items-center gap-1.5">
                <Feather className="w-4 h-4 shrink-0" />
                <span>Choices the Chronicle Remembers</span>
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                These decisions carry into later chapters. People you helped, crossed, or confided in will remember.
              </p>
              <ChoiceChronicle records={storyChoices} emptyText="No role-play choices were made this session." />
            </div>

            {/* End-of-Session Reflection */}
            <div className="rounded-xl bg-[#1A1F2B] border border-[#62C38E]/35 p-4 space-y-3">
              <div className="space-y-1">
                <h3 className="font-display text-sm font-bold text-[#8FD9AE] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>End-of-Session Reflection</span>
                </h3>
                <p className="text-sm md:text-base text-[#F3F4F6] leading-relaxed">{reflection.question}</p>
                <p className="text-xs text-[#9CA3AF]">
                  Answer in each character's voice. Answers are saved to their journal and shape how future chapters treat them.
                </p>
                <DmOnly>
                  {reflection.reason}
                  {reflection.dmNote ? ` ${reflection.dmNote}` : ''}
                </DmOnly>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {party.map((pc) => (
                  <label key={pc.id} className="block rounded-lg bg-[#11141B] border border-white/10 p-2.5 space-y-1.5">
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#E5B85C]">
                      {renderAvatar(pc.portraitUrl, pc.name, pc.portraitColor, 'w-6 h-6 rounded-full shrink-0')}
                      {pc.name}
                    </span>
                    <textarea
                      rows={3}
                      value={reflectionAnswers[pc.id] ?? ''}
                      onChange={(e) => setReflectionAnswers((prev) => ({ ...prev, [pc.id]: e.target.value }))}
                      placeholder={`How does ${pc.name} answer?`}
                      className="w-full px-2.5 py-2 rounded-md bg-[#1A1F2B] border border-white/15 text-sm text-[#F3F4F6]"
                    />
                  </label>
                ))}
              </div>
              <p className="text-[11px] text-[#9CA3AF] tabular-nums">
                {party.filter((pc) => reflectionAnswers[pc.id]?.trim()).length} of {party.length} answered. Blank answers are skipped.
              </p>
            </div>

            {/* Continue Directly to Next Session or Return to Lodge */}
            {(() => {
              const nextSessionInfo = findNextRoadmapSessionInfo(campaign, session.sessionNumber);
              const needsLevelChoices = usesMilestoneAdvancement(campaign) && !!nextSessionInfo && party.some(pc=>pc.level<nextSessionInfo.levelRange.min);
              const finishPayload = () => {
                // Parent commits the campaign and removes checkpoints in one transaction.
                return {
                  partyConditions:context.partyConditions,
                  partyShieldHp:context.partyShieldHp,partyShieldPatches:context.partyShieldPatches,
                  partyDaily:context.partyDaily,
                  partyFocus:context.partyFocus,
                  partyCasters:context.partyCasters,
                  partyCompanionHp:context.partyCompanionHp,
                  remainingGoldGp: goldPurseGp,
                  debriefGoldAwardPerPc: currentNode.goldAwardPerPc,
                  lootFound,
                  purchasedConsumablesByPc,
                  consumablesUsedByPc,
                  storyChoices,
                  characterNotes: [...sessionNotes, ...buildReflectionNotes()],
                };
              };

              return (
                <div className="rounded-xl bg-[#1F2636] border border-[#D4A24C]/50 p-4 space-y-3">
                  <p className="text-xs md:text-sm text-[#D1D5DB]">{currentNode.nextArcTeaser}</p>
                  <div className="flex flex-wrap gap-2.5">
                    {nextSessionInfo && !session.downtimeDays && session.sessionNumber!==0 && !needsLevelChoices && (
                      <button
                        type="button"
                        onClick={() => {
                          const extras = finishPayload();
                          onCompleteSession(
                            record,
                            sessionFlags,
                            noticedSeeds,
                            { faction: currentNode.factionAffected, amount: currentNode.reputationAward },
                            partyHp,
                            extras,
                            { continueToNextSession: true }
                          );
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-bold transition-colors cursor-pointer"
                      >
                        <ArrowRight className="w-4 h-4" />
                        <span>
                          Continue to Session {nextSessionInfo.sessionNumber}: {nextSessionInfo.title}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const extras = finishPayload();
                        onCompleteSession(
                          record,
                          sessionFlags,
                          noticedSeeds,
                          { faction: currentNode.factionAffected, amount: currentNode.reputationAward },
                          partyHp,
                          extras
                        );
                      }}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                        nextSessionInfo
                          ? 'bg-white/10 hover:bg-white/15 border border-[#D4A24C]/45 text-[#F3F4F6]'
                          : 'bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B]'
                      }`}
                    >
                      <Compass className="w-4 h-4" />
                      <span>{session.downtimeDays ? `Record Chronicle · ${session.downtimeDays} days at the Lodge` : 'Record Chronicle & Return to Lodge'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(handoffText);
                        setCopiedHandoff(true);
                        setTimeout(() => setCopiedHandoff(false), 2500);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-xs md:text-sm font-semibold text-[#E5B85C] cursor-pointer"
                    >
                      {copiedHandoff ? <Check className="w-4 h-4 text-[#62C38E]" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedHandoff ? 'Copied Chat Handoff Packet!' : 'Copy Handoff Packet (Optional)'}</span>
                    </button>
                  </div>
                  {nextSessionInfo && (
                    <p className="text-[11px] text-[#9CA3AF]">
                      {needsLevelChoices ? 'Return to the Lodge to complete the earned level-up choices before departing.' : session.downtimeDays ? `The next expedition leaves after ${session.downtimeDays} days of leave. Return to the Lodge to spend them on training, work, preparations or personal projects; you may depart without spending every day.` : `Continuing saves this chronicle and launches Session ${nextSessionInfo.sessionNumber} directly in-app. Return to the Lodge for downtime or the Rune Forge first.`}
                    </p>
                  )}
                </div>
              );
            })()}
          </div>
        );
      })()}
  </>);
}
