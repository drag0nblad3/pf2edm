import {StoryText} from './StoryText';
import {NativeAuraSustainBar} from './NativeAuraSustainBar';
import {EntreatSpiritControl} from './EntreatSpiritControl';
import {isEncounterGuest} from '../lib/campaigns/encounterGuests';
import {autonomousConstructAction} from '../lib/rules/integration/constructCompanion';
import React, { useLayoutEffect, useRef } from 'react';
import { Eye, Flame, Footprints, ScrollText, Sparkles, Swords, Zap, CheckCircle2, AlertTriangle } from 'lucide-react';
import { ConditionName } from '../types/pf2e';
import { getConditionValue, hasCondition } from '../lib/combatEngine';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
type ActionTab = TacticalBoardViewContext['actionTab'];
import { CombatBoardActiveChoices, CombatBoardActiveHeader } from './CombatBoardActiveHeader';
import { CombatBoardCompanionStrip } from './CombatBoardCompanionStrip';
import { CombatBoardStrikeTab } from './CombatBoardStrikeTab';
import { CombatBoardMovementTab } from './CombatBoardMovementTab';
import { CombatBoardFeatTab } from './CombatBoardFeatTab';
import { CombatBoardSpellTab } from './CombatBoardSpellTab';
import { CombatBoardTacticsTab } from './CombatBoardTacticsTab';
import { CombatPartyStatus } from './CombatPartyStatus';
import { CombatBoardLogTab } from './CombatBoardLogTab';
import { CombatBoardPrompts } from './CombatBoardPrompts';
import { CombatChoicePanel } from './CombatBoardDialogs';

export function CombatBoardCommandDeck({context}: {context:TacticalBoardViewContext}) {
  const { onDefeat,victoryNarration,round, setMoveMode, actionTab, setActionTab, pendingReaction, showAdjudicate, setShowAdjudicate, adjNote, setAdjNote, adjHpDelta, setAdjHpDelta, adjCondition, setAdjCondition, battleOutcome, activeCombatant, selectedTarget, handleEndTurn, handleDyingRecovery, handleApplyAdjudication, handleFinishEncounter } = context;
  const actions = useRef<HTMLDivElement>(null);
  const tabContent = useRef<HTMLDivElement>(null);
  const openChoices = useRef<string[]>([]);
  const bringToTop = (element: HTMLElement | null) => {
    const list = actions.current;
    if (list && element) list.scrollTop += element.getBoundingClientRect().top - list.getBoundingClientRect().top;
  };
  // Another tab starts at the top of its own list, another creature at the top of everything.
  useLayoutEffect(() => bringToTop(tabContent.current), [actionTab, showAdjudicate]);
  useLayoutEffect(() => { if (actions.current) actions.current.scrollTop = 0; }, [activeCombatant?.id]);
  // A choice the player just opened (Battle Medicine, Exploit Vulnerability) sits above the list they tapped it in.
  useLayoutEffect(() => {
    const shown = [...(actions.current?.querySelectorAll<HTMLElement>('[data-deck-choice]') ?? [])];
    const opened = shown.find((e) => !openChoices.current.includes(e.dataset.deckChoice!));
    openChoices.current = shown.map((e) => e.dataset.deckChoice!);
    if (opened) bringToTop(opened);
  });
  const guestTurn=isEncounterGuest(context.encounter,activeCombatant);
  const autonomous=!!activeCombatant&&autonomousConstructAction(activeCombatant);
  return (<>
        <div className="combat-dock-pane">
          <div className="contents" inert={!!context.mapChoice}>
          {battleOutcome !== 'active' ? (
            <div className="rounded-xl bg-[#1F2636] border border-[#D4A24C]/60 p-3.5 space-y-2.5 flex-1 flex flex-col justify-center">
              <div className="flex items-center gap-2 font-display text-base sm:text-lg font-bold text-[#F3F4F6]">
                {battleOutcome === 'victory' ? (
                  <CheckCircle2 className="w-5 h-5 text-[#62C38E]" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-[#E26A66]" />
                )}
                <span>{battleOutcome === 'victory' ? 'Encounter Victory!' : 'Party Overwhelmed'}</span>
              </div>
              <p className="text-xs text-[#B4BAC6]">
                {battleOutcome === 'victory'
                  ? `All hostile forces neutralized in ${round} rounds.`
                  : onDefeat?'The party has been overwhelmed. Restore the last long-rest autosave (or expedition entry if no long rest was taken).':'The party has been overwhelmed.'}
              </p>
              {battleOutcome==='victory'&&victoryNarration&&<p className="text-xs text-[#D1D5DB] leading-relaxed whitespace-pre-line max-h-40 overflow-y-auto"><StoryText text={victoryNarration}/></p>}
              <button
                type="button"
                onClick={handleFinishEncounter}
                className="w-full py-2.5 min-h-[44px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-semibold cursor-pointer"
              >
                {battleOutcome==='victory'?'Continue Chronicle':onDefeat?'Reload last rest':'Recover from Defeat'}
              </button>
            </div>
          ) : activeCombatant?.side === 'pc' && !guestTurn ? (
            <div className="combat-command-deck rounded-xl bg-[#1A1F2B] border border-white/10 flex flex-col flex-1 min-h-0 overflow-hidden">
              <CombatBoardActiveHeader context={context}/>
              <CombatBoardCompanionStrip context={context}/>

              {/* Dying Recovery Override OR 6-Tab Command Deck */}
              {hasCondition(activeCombatant, 'Dying') ? (
                <div ref={actions} className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
                  <CombatBoardActiveChoices context={context}/>
                  <NativeAuraSustainBar context={context}/>
                  <EntreatSpiritControl context={context}/>
                  <div className="p-3 space-y-2">
                  <p className="text-xs text-[#E26A66]">
                    {activeCombatant.name} is Dying {getConditionValue(activeCombatant, 'Dying')}! Roll a Recovery Check or spend Hero Points to stabilize.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleDyingRecovery(false)}
                      className="py-2.5 min-h-[44px] rounded-md bg-[#E26A66]/20 border border-[#E26A66]/50 text-xs font-semibold text-[#F3F4F6] cursor-pointer"
                    >
                      Roll Recovery Check
                    </button>
                    {activeCombatant.heroPoints > 0 && (
                      <button
                        type="button"
                        onClick={() => handleDyingRecovery(true)}
                        className="py-2.5 min-h-[44px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                      >
                        Hero Point Stabilize
                      </button>
                    )}
                  </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* 6-Tab Command Bar (includes Log tab so no scrolling below the dock!) */}
                  <div className="grid grid-cols-6 gap-0.5 p-1 border-b border-white/10 bg-[#141822] shrink-0">
                    {(
                      [
                        { id: 'strikes', label: 'Strike', icon: <Swords className="w-3.5 h-3.5" /> },
                        { id: 'move', label: 'Move', icon: <Footprints className="w-3.5 h-3.5" /> },
                        { id: 'feats', label: 'Feats', icon: <Zap className="w-3.5 h-3.5" /> },
                        { id: 'spells', label: 'Spells', icon: <Sparkles className="w-3.5 h-3.5" /> },
                        { id: 'tactics', label: 'Tactics', icon: <Eye className="w-3.5 h-3.5" /> },
                        { id: 'log', label: 'Log', icon: <ScrollText className="w-3.5 h-3.5" /> },
                      ] as Array<{ id: ActionTab; label: string; icon: React.ReactNode }>
                    ).filter(t=>!autonomous||['strikes','move','log'].includes(t.id)).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          if (actionTab === t.id) bringToTop(tabContent.current);
                          setActionTab(t.id);
                          setShowAdjudicate(false);
                          if (t.id !== 'move') setMoveMode('none');
                        }}
                        className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[38px] rounded text-[10px] font-medium transition-colors cursor-pointer ${
                          actionTab === t.id && !showAdjudicate
                            ? 'bg-[#D4A24C] text-[#11141B] font-bold'
                            : 'text-[#B4BAC6] hover:bg-white/5'
                        }`}
                      >
                        {t.icon}
                        <span className="leading-none">{t.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Everything below the tabs scrolls together, so no class control can push the list out of view. */}
                  <div ref={actions} className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
                    <CombatBoardActiveChoices context={context}/>
                    <NativeAuraSustainBar context={context}/>
                    <EntreatSpiritControl context={context}/>
                    <div ref={tabContent} className="p-2 space-y-1.5">
                    {showAdjudicate&&!autonomous ? (
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#E5B85C]">Adjudicate Custom Stunt / Ruling</span>
                          <button
                            type="button"
                            onClick={() => setShowAdjudicate(false)}
                            className="text-[#9CA3AF] hover:text-white cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                        <p className="text-[11px] text-[#9CA3AF]">
                          Applies to <strong>{selectedTarget?.name ?? activeCombatant?.name}</strong> and logs to Post-Session Report.
                        </p>
                        <input
                          type="text"
                          value={adjNote}
                          onChange={(e) => setAdjNote(e.target.value)}
                          placeholder="Ruling note (e.g. Swung from sconce chain)"
                          className="w-full px-2.5 py-1.5 min-h-[36px] rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="number"
                            value={adjHpDelta}
                            onChange={(e) => setAdjHpDelta(parseInt(e.target.value || '0', 10))}
                            placeholder="HP delta"
                            className="px-2.5 py-1.5 min-h-[36px] rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]"
                          />
                          <select
                            value={adjCondition}
                            onChange={(e) => setAdjCondition(e.target.value as '' | ConditionName)}
                            className="px-2.5 py-1.5 min-h-[36px] rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]"
                          >
                            <option value="">No Condition</option>
                            <option value="Off-Guard">Off-Guard</option>
                            <option value="Prone">Prone</option>
                            <option value="Frightened">Frightened 1</option>
                            <option value="Slowed">Slowed 1</option>
                            <option value="Dazzled">Dazzled</option>
                            <option value="Concealed">Concealed</option>
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={handleApplyAdjudication}
                          className="w-full py-2 min-h-[38px] rounded bg-[#D4A24C] text-[#11141B] font-semibold cursor-pointer"
                        >
                          Apply &amp; Log Ruling
                        </button>
                      </div>
                    ) : (
                      <>
              <CombatBoardStrikeTab context={context}/>
              <CombatBoardMovementTab context={context}/>
              {!autonomous&&<CombatBoardFeatTab context={context}/>}
              {!autonomous&&<CombatBoardSpellTab context={context}/>}
              {!autonomous&&<CombatBoardTacticsTab context={context}/>}
              <CombatBoardLogTab context={context}/>
                      </>
                    )}
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3 flex flex-col justify-between gap-2 flex-1 min-h-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 text-xs text-[#B4BAC6]">
                  <Flame className="w-4 h-4 text-[#E26A66] shrink-0" />
                  <span className="truncate font-medium">
                    Resolving {activeCombatant?.name}’s turn…
                  </span>
                </div>
                {battleOutcome === 'active' && !pendingReaction && (
                  <button
                    type="button"
                    onClick={handleEndTurn}
                    className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6] shrink-0 cursor-pointer"
                  >
                    {guestTurn?'Skip Ally Turn':'Skip Enemy Turn'}
                  </button>
                )}
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto space-y-1 border-t border-white/10 pt-1.5">
                <CombatPartyStatus context={context}/>
              </div>
            </div>
          )}
          </div>
          <CombatBoardPrompts context={context}/>
          <CombatChoicePanel context={context}/>
        </div>
  </>);
}
