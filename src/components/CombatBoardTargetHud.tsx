import {MoreHorizontal} from 'lucide-react';
import {visiblePlanningTarget} from '../lib/rules/integration/boardActionPlanning';
import {npcCombatInventory} from '../lib/rules/integration/npcCombatInventory';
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
  dcBoundToModBound,
  deduceBaseTargetFromRoll,
  deduceSaveModFromHiddenSave,
  formatEnemyAcLabel,
  formatEnemyHpStatus,
  formatNumericBound,
  getEnemyKnowledge,
  getEnemyWoundStatus,
  getRecallEscalationInfo,
  mergeBound,
  RecallSkillOption,
  resolveOrganizedPlayRecallKnowledge,
  updateCombatantsWithEnemyIntel,
} from '../lib/enemyIntel';
import { getCombatantConditionSummary } from '../lib/conditionBadges';
import { DM_DIM_TEXT_CLASS, DmTag, useDmMode } from '../lib/dmMode';
import {
  CombatResultBanner,
  CombatResultOverlay,
  CombatVfxEvent,
  CombatVfxLayer,
  PersistentDamageIcon,
  SpellTargetPromptIcon,
  StatModifierIcon,
  vfxColorForDamageType,
} from './CombatVfxLayer';
import {
  buildCombatantInspect,
  buildConsumableInspect,
  buildFeatInspect,
  buildSpellInspect,
  buildWeaponInspect,
  useInspect,
} from './InspectOverlay';
import { CombatAvatarThumb, CombatantStandeeToken } from './CombatBoardTokens';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardTargetHud({context}: {context:TacticalBoardViewContext}) {
  const { encounter, inspect, longPressProps, dmMode, combatants, onPointerDown, activeCombatant, selectedTarget, tileMap, lightSources, darknessZones } = context;
  const compact=context.mapPresentation.aiming;
  return (<>
            {/* TOP-LEFT FLOATING COMPACT TARGET HUD (Zero page space wasted between map & controls!) */}
            {selectedTarget && (() => {
              const targetFlanked = Boolean(
                activeCombatant &&
                  selectedTarget.side !== activeCombatant.side &&
                  isFlankedBy(selectedTarget, activeCombatant, combatants)
              );
              const targetSummary = getCombatantConditionSummary(selectedTarget, targetFlanked);
              const known=activeCombatant&&visiblePlanningTarget(activeCombatant,selectedTarget);
              const line=known&&activeCombatant.id!==selectedTarget.id?checkCreatureLine(activeCombatant,selectedTarget,tileMap):undefined;
              const visibility=known&&activeCombatant.id!==selectedTarget.id?getTargetVisibilityState(activeCombatant,selectedTarget,encounter,tileMap,lightSources,darknessZones):undefined;
              const distFt =
                activeCombatant && activeCombatant.id !== selectedTarget.id
                  ? creatureDistanceFt(activeCombatant,selectedTarget)
                  : undefined;
              const targetLp = longPressProps(() =>
                buildCombatantInspect(selectedTarget, targetFlanked, distFt)
              );
              return (
                <div
                  data-map-control
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute top-1 left-1 z-40 max-w-[calc(100%-120px)] sm:max-w-[290px]"
                >
                  <button
                    type="button"
                    {...targetLp}
                    onClick={(e) => {
                      e.stopPropagation();
                      inspect(buildCombatantInspect(selectedTarget, targetFlanked, distFt));
                    }}
                    title="Tap or hold to inspect target stats & conditions"
                    className="w-full text-left rounded-lg bg-[#11141B]/90 hover:bg-[#161B26]/95 backdrop-blur-md border border-white/15 px-1.5 py-1 shadow-lg cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <CombatAvatarThumb
                        src={selectedTarget.portraitUrl}
                        name={selectedTarget.name}
                        color={selectedTarget.tokenColor}
                        className={`w-6 h-6 ring-1 shrink-0 ${
                          selectedTarget.side === 'pc' ? 'ring-[#62C38E]/80' : 'ring-[#E26A66]/80'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] leading-tight">
                          <span className="font-semibold text-[#F3F4F6] truncate">{selectedTarget.name}</span>
                          {distFt !== undefined && (
                            <span className="font-mono text-[10px] text-[#E5B85C] tabular-nums shrink-0">
                              {distFt}ft
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#9CA3AF] font-mono tabular-nums truncate">
                          {selectedTarget.side === 'enemy' ? (
                            <>
                              {formatEnemyHpStatus(selectedTarget)} · AC {formatEnemyAcLabel(selectedTarget)}
                              {dmMode && (
                                <span className={`ml-1 ${DM_DIM_TEXT_CLASS}`} title="DM Mode: true stats">
                                  [DM: HP {selectedTarget.currentHp}/{selectedTarget.maxHp} · AC {selectedTarget.ac}]
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              HP {selectedTarget.currentHp}/{selectedTarget.maxHp} · AC {selectedTarget.ac}
                            </>
                          )}
                          {!compact&&selectedTarget.zFt !== 0 ? ` · ${selectedTarget.zFt > 0 ? `+${selectedTarget.zFt}` : selectedTarget.zFt}'` : ''}
                        </div>
                      </div>
                    </div>
                    {line&&(!compact||line.blocked||line.coverBonus>0||!!visibility?.flatCheckDC)&&<div className="text-[10px] mt-1 font-medium text-[#FDE68A]">{line.blocked?'Line of effect blocked':line.coverBonus?'Terrain cover +'+line.coverBonus:'Clear line of effect'}{visibility?.flatCheckDC?' · '+visibility.state+' DC '+visibility.flatCheckDC:''}</div>}
                    {!compact&&(targetSummary.persistentDamages.length > 0 || targetSummary.statBadges.length > 0) && (
                      <div className="flex flex-wrap items-center gap-1 mt-1 pt-1 border-t border-white/10">
                        {targetSummary.persistentDamages.map((pd) => (
                          <PersistentDamageIcon key={pd.id} item={pd} compact />
                        ))}
                        {targetSummary.statBadges.slice(0, 4).map((sb) => (
                          <StatModifierIcon key={sb.id} item={sb} compact />
                        ))}
                      </div>
                    )}
                  </button>
                  {!compact&&context.mapFocus==='idle'&&known&&activeCombatant?.side==='pc'&&context.canPay(activeCombatant,1)&&<details className="mt-0.5 inline-block relative rounded bg-[#11141B]/90 border border-white/15 text-[10px]">
                    <summary className="min-h-9 px-2 flex items-center gap-1 cursor-pointer list-none [&::-webkit-details-marker]:hidden"><MoreHorizontal className="w-3.5 h-3.5"/> Actions</summary>
                    <div className="absolute top-full left-0 mt-0.5 w-28 rounded bg-[#11141B] border border-white/15 shadow-xl p-1 space-y-0.5">
                      {selectedTarget.side==='enemy'&&activeCombatant.weapons.length>0&&<button type="button" className="w-full min-h-9 text-left px-1.5 rounded bg-white/5" onClick={e=>{context.setActionTab('strikes');e.currentTarget.closest('details')?.removeAttribute('open');}}>Strikes</button>}
                      {selectedTarget.side==='enemy'&&<button type="button" className="w-full min-h-9 text-left px-1.5 rounded bg-white/5" onClick={e=>{context.setActionTab('tactics');e.currentTarget.closest('details')?.removeAttribute('open');}}>Tactics</button>}
                      {!!activeCombatant.spellcasters?.length&&<button type="button" className="w-full min-h-9 text-left px-1.5 rounded bg-white/5" onClick={e=>{context.setActionTab('spells');e.currentTarget.closest('details')?.removeAttribute('open');}}>Spells</button>}
                      <button type="button" className="w-full min-h-9 text-left px-1.5 rounded bg-white/5" onClick={e=>{context.setActionTab('move');e.currentTarget.closest('details')?.removeAttribute('open');}}>Movement</button>
                    </div>
                  </details>}
                  {!compact&&dmMode && selectedTarget.side==='enemy' && npcCombatInventory(selectedTarget,encounter.id).length>0 && (
                    <div className="text-[10px] font-mono mt-1 p-1.5 bg-[#11141B] rounded text-[#E5B85C]">
                      <div className="font-semibold mb-0.5">DM: Encounter supplies</div>
                      {npcCombatInventory(selectedTarget,encounter.id).map(item=><div key={item.id}>{item.name}: {item.remaining}/{item.quantity}{item.ready!==undefined?(item.ready?' · ready':' · stowed/unloaded'):''}</div>)}
                    </div>
                  )}
                  {!compact&&dmMode && selectedTarget.side === 'enemy' && ((selectedTarget.manualReview?.length ?? 0)>0 || selectedTarget.abilities?.some(a=>a.type==='manual')) && (
                    <details className="text-xs text-[#E5B85C] mt-1 max-h-36 overflow-y-auto p-2 bg-[#11141B] rounded">
                      <summary>DM: published abilities and review notes</summary>
                      {(selectedTarget.manualReview ?? []).map((note,i)=><p key={i}>{note}</p>)}
                      {(selectedTarget.abilities ?? []).filter(a=>a.type==='manual'||a.type==='passive').map((a,i)=><p key={i} className="mt-1"><strong>{a.name}</strong> · {a.actions}: {a.description}</p>)}
                    </details>
                  )}
                </div>
              );
            })()}
  </>);
}
