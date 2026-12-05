import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  Gavel,
  Heart,
  Layers,
  LocateFixed,
  Minus,
  Plus,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Wind,
  X,
  Zap,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  CharacterSheet,
  Combatant,
  CombatEncounterData,
  CombatLogEntry,
  ConditionInstance,
  SkillKey,
  ConditionName,
  DarknessZone,
  DegreeOfSuccess,
  FloatingText,
  ImportedFeat,
  MapLightSource,
  PendingHeroReroll,
  CombatObjective,
  PendingReaction,
  RecallQuestionKey,
  SaveKey,
  SpellEntry,
  SpellcasterProfile,
  DailyResources,
  WeaponAttack,
} from '../types/pf2e';
import {
  addOrUpdateCondition,
  resolveRolledEffectSave,
  buildTileMap,
  cannotAct,
  checkLineAndCover,
  getAreaCoverBonus,
  resolveCombatPerceptionDC,
  getEffectiveSkill,
  resolveCombatSkillCheck,
  isOffGuardAgainst,
  isShieldBroken,
  statusBonus,
  statusPenalty,
  tickConditionDurations,
  unseenStateFor,
  computeReachableCells,
  computeSquareLightLevel,
  decideEnemyAction,
  findOpenTileNear,
  getBurstCells,
  getConeCells,
  getConditionValue,
  getEffectiveAC,
  getEffectiveAttackBonus,
  getEffectiveSave,
  resolveAthleticsDefenseDC,
  getEmanationCells,
  getLineCells,
  getPf2eDistanceFt3D,
  getTargetVisibilityState,
  getTileElevationFt,
  hasCondition,
  initializeEncounterWithExploration,
  isFlankedBy,
  removeCondition,
  tileKey,
  occupiedSquareKeys,
  creatureDistanceFt, withinCreatureReach, checkCreatureLine, occupiesSquare, canPlaceFootprint, creatureSizeRank, nearestLegalAnchor,
} from '../lib/combatEngine';
import {
  computeMAP,
  degreeColorClass,
  degreeLabel,
  evaluateDegreeOfSuccess,
  extractCritTraitDie,
  formatMod,
  getLevelDC,
  rollD20,
  rollDie,
  rollFormula,
  rollSecretCheck,
  formatSecretRollText,
} from '../lib/pf2eRules';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
type ActionTab = TacticalBoardViewContext['actionTab'];
import { CombatBoardActiveHeader } from './CombatBoardActiveHeader';
import { CombatBoardCompanionStrip } from './CombatBoardCompanionStrip';
import { CombatBoardStrikeTab } from './CombatBoardStrikeTab';
import { CombatBoardMovementTab } from './CombatBoardMovementTab';
import { CombatBoardFeatTab } from './CombatBoardFeatTab';
import { CombatBoardSpellTab } from './CombatBoardSpellTab';
import { CombatBoardTacticsTab } from './CombatBoardTacticsTab';
import { CombatBoardLogTab } from './CombatBoardLogTab';

export function CombatBoardCommandDeck({context}: {context:TacticalBoardViewContext}) {
  const { round, setMoveMode, actionTab, setActionTab, logs, pendingReaction, showAdjudicate, setShowAdjudicate, adjNote, setAdjNote, adjHpDelta, setAdjHpDelta, adjCondition, setAdjCondition, battleOutcome, activeCombatant, selectedTarget, handleEndTurn, handleDyingRecovery, handleApplyAdjudication, handleFinishEncounter } = context;
  return (<>
        <div className="combat-dock-pane">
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
                  : 'All four Pathfinder agents fell unconscious. Retreat to regroup.'}
              </p>
              <button
                type="button"
                onClick={handleFinishEncounter}
                className="w-full py-2.5 min-h-[44px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-semibold cursor-pointer"
              >
                Continue Chronicle
              </button>
            </div>
          ) : activeCombatant?.side === 'pc' ? (
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 flex flex-col flex-1 min-h-0 overflow-hidden">
              <CombatBoardActiveHeader context={context}/>

              <CombatBoardCompanionStrip context={context}/>

              {/* Dying Recovery Override OR 6-Tab Command Deck */}
              {hasCondition(activeCombatant, 'Dying') ? (
                <div className="p-3 space-y-2 flex-1 overflow-y-auto">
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
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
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

                  {/* Scrollable Action Area (Inner scroll only — outer page NEVER scrolls!) */}
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1.5">
                    {showAdjudicate ? (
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
              <CombatBoardFeatTab context={context}/>
              <CombatBoardSpellTab context={context}/>
              <CombatBoardTacticsTab context={context}/>
              <CombatBoardLogTab context={context}/>
                      </>
                    )}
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
                    Skip Enemy Turn
                  </button>
                )}
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto space-y-1 border-t border-white/10 pt-1.5">
                {logs.slice(0, 8).map((l) => (
                  <div key={l.id} className="text-[11px] leading-snug text-[#D1D5DB]">
                    <span className="text-[#6B7280] font-mono">R{l.round}</span>{' '}
                    <strong className={l.side === 'pc' ? 'text-[#62C38E]' : l.side === 'enemy' ? 'text-[#E26A66]' : 'text-[#E5B85C]'}>
                      {l.actorName}
                    </strong>{' '}
                    <span className={l.degree ? degreeColorClass(l.degree) : ''}>{l.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
  </>);
}
