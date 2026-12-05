import { repositionOptions, repositionResult } from '../lib/rules/combat/reposition';
import { isSizeSpell, sizeSpellMode, planSizeSpell, applySizeSpellPlan, meleeReachFt } from '../lib/rules/combat/sizeEffects';
import { suddenChargeRequest } from '../lib/rules/integration/basicCombatActions';
import { SUDDEN_CHARGE, planSuddenCharge, suddenChargeStrikeChoices } from '../lib/rules/integration/suddenCharge';
import {npcCombatInventory} from '../lib/rules/integration/npcCombatInventory';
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
import {bloodMagicChoices,bloodMagicEligible} from '../lib/rules/integration/sorcererBloodMagic';
import { OVERTURE_COMBAT_SKILLS, isBardComposition, clearBardComposition, applyBardCompositionCondition, lingeringCompositionOutcome, supportsLingeringComposition } from '../lib/rules/integration/bardComposition';
import {spellTargetCount,validateSpellTargetCount,resolveSpellTargetSelection} from '../lib/rules/integration/spellTargetSelection';
import {forceBarrageProjectiles,planProjectileAllocation,rollAllocatedProjectiles} from '../lib/rules/integration/spellAllocation';
import {eligibleSpellstrike,devisedForStrike,canDualWield,lowerFrightened,guidanceBonus,consumeGuidance,effectiveRunicWeapon,runicWeaponEligible,playerTurnActions,combineStrikePackets,baneAffected,withinSpellAura,medicineChoices,investigatorWeapon,strategicDice,stratagemAttributeDelta,swashbucklerPrecision,panacheAfterBravado,swashbucklerBravado,rangerPrecisionDice,knownKineticElements,blastElements,blastDamageDice,playerRecoveryDC,stylishBonus,rageDamageProfile,activeSkillStratagem,canOfferReaction,championReactionInRange,weaponHands,weaponHeld,weaponReady,availableHands,equipWeapon,equipShield,canReloadWeapon} from '../lib/playerRules';
import {planCastResources,planCastExecution,type CastSelection} from '../lib/rules/integration/spellCastResources';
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

export function CombatBoardMapPane({context}: {context:TacticalBoardViewContext}) {
  const { encounter, inspect, longPressProps, dmMode, storedCombatants, tileMap, pilotSequence, combatants, round, selectedTargetId, setSelectedTargetId, repositionDraft, setRepositionDraft, moveMode, setMoveMode, chargeDraft, setChargeDraft, runicTargetId, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, lightSources, objectiveProgress, completedObjectiveIds, hazardsDisabled, viewportRef, tilePx, pan, centerCameraOn, applyZoomAtPoint, handleFitFullMat, onPointerDown, onPointerMove, onPointerUp, mapLayerMode, inspectedTile, setInspectedTile, floatingTexts, movingUnits, vfxEvents, resultBanner, setResultBanner, overtureSkill, setOvertureSkill, pendingSpellCast, setPendingSpellCast, bloodMagicSelection, setBloodMagicSelection, castChoiceRef, setSpellHoverTile, pendingReaction, pendingHeroReroll, setPendingHeroReroll, battleOutcome, activeCombatant, selectedTarget, boardStrikeGeometry, dispatchBoardTransaction, spellTargetingInfo, handleAttemptObjective, reachableCells, lightGrid, handleTileClick, executeSpellCast, handleTacticalSkill, handleResolveReaction, cycleMapLayerMode, inspectTileDetail } = context;
  return (<>
        <div className="combat-map-pane">
          <div
            ref={viewportRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={onPointerUp}
            className="relative flex-1 min-h-0 rounded-xl overflow-hidden border border-white/15 bg-[#0D1017] select-none touch-none overscroll-contain cursor-grab active:cursor-grabbing"
          >
            {/* TOP-LEFT FLOATING COMPACT TARGET HUD (Zero page space wasted between map & controls!) */}
            {selectedTarget && (() => {
              const targetFlanked = Boolean(
                activeCombatant &&
                  selectedTarget.side !== activeCombatant.side &&
                  isFlankedBy(selectedTarget, activeCombatant, combatants)
              );
              const targetSummary = getCombatantConditionSummary(selectedTarget, targetFlanked);
              const distFt =
                activeCombatant && activeCombatant.id !== selectedTarget.id
                  ? creatureDistanceFt(activeCombatant,selectedTarget)
                  : undefined;
              const targetLp = longPressProps(() =>
                buildCombatantInspect(selectedTarget, targetFlanked, distFt)
              );
              return (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute top-2 left-2 z-40 max-w-[calc(100%-136px)] sm:max-w-[290px]"
                >
                  <button
                    type="button"
                    {...targetLp}
                    onClick={(e) => {
                      e.stopPropagation();
                      inspect(buildCombatantInspect(selectedTarget, targetFlanked, distFt));
                    }}
                    title="Tap or hold to inspect target stats & conditions"
                    className="w-full text-left rounded-lg bg-[#11141B]/90 hover:bg-[#161B26]/95 backdrop-blur-md border border-white/15 px-2 py-1.5 shadow-lg cursor-pointer"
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
                          {selectedTarget.zFt !== 0 ? ` · ${selectedTarget.zFt > 0 ? `+${selectedTarget.zFt}` : selectedTarget.zFt}'` : ''}
                        </div>
                      </div>
                    </div>
                    {(targetSummary.persistentDamages.length > 0 || targetSummary.statBadges.length > 0) && (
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
                  {dmMode && selectedTarget.side==='enemy' && npcCombatInventory(selectedTarget,encounter.id).length>0 && (
                    <div className="text-[10px] font-mono mt-1 p-1.5 bg-[#11141B] rounded text-[#E5B85C]">
                      <div className="font-semibold mb-0.5">DM: Encounter supplies</div>
                      {npcCombatInventory(selectedTarget,encounter.id).map(item=><div key={item.id}>{item.name}: {item.remaining}/{item.quantity}{item.ready!==undefined?(item.ready?' · ready':' · stowed/unloaded'):''}</div>)}
                    </div>
                  )}
                  {dmMode && selectedTarget.side === 'enemy' && ((selectedTarget.manualReview?.length ?? 0)>0 || selectedTarget.abilities?.some(a=>a.type==='manual')) && (
                    <details className="text-xs text-[#E5B85C] mt-1 max-h-36 overflow-y-auto p-2 bg-[#11141B] rounded">
                      <summary>DM: published abilities and review notes</summary>
                      {(selectedTarget.manualReview ?? []).map((note,i)=><p key={i}>{note}</p>)}
                      {(selectedTarget.abilities ?? []).filter(a=>a.type==='manual'||a.type==='passive').map((a,i)=><p key={i} className="mt-1"><strong>{a.name}</strong> · {a.actions}: {a.description}</p>)}
                    </details>
                  )}
                </div>
              );
            })()}

            {/* TOP-RIGHT FLOATING COMPACT MAP TOOLS (Center, Fit, Zoom +/-, Layer Cycle) */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-2 right-2 z-40 flex items-center gap-1 rounded-lg bg-[#11141B]/88 backdrop-blur-md border border-white/15 p-1 shadow-lg"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  cycleMapLayerMode();
                }}
                className="h-7 px-1.5 rounded bg-white/5 hover:bg-white/15 text-[10px] font-medium text-[#E5B85C] inline-flex items-center gap-1 cursor-pointer"
                title={`Map Overlay: ${mapLayerMode === 'art_rules' ? 'Art + Rules' : mapLayerMode === 'rules_high' ? 'High Rules' : 'Clean Art'} (tap to cycle)`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {mapLayerMode === 'art_rules' ? 'Art+Rules' : mapLayerMode === 'rules_high' ? 'Rules' : 'Art'}
                </span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  applyZoomAtPoint(tilePx - 6);
                }}
                className="w-7 h-7 rounded bg-white/5 hover:bg-white/15 text-[#D1D5DB] flex items-center justify-center cursor-pointer"
                title="Zoom out"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  applyZoomAtPoint(tilePx + 6);
                }}
                className="w-7 h-7 rounded bg-white/5 hover:bg-white/15 text-[#D1D5DB] flex items-center justify-center cursor-pointer"
                title="Zoom in"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleFitFullMat();
                }}
                className="h-7 px-1.5 rounded bg-white/5 hover:bg-white/15 text-[10px] font-semibold text-[#D1D5DB] cursor-pointer"
                title="Fit full 24×30 Flip-Mat"
              >
                Fit
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (activeCombatant) centerCameraOn(activeCombatant.x, activeCombatant.y);
                }}
                className="w-7 h-7 rounded bg-[#D4A24C]/20 hover:bg-[#D4A24C]/35 text-[#E5B85C] flex items-center justify-center cursor-pointer"
                title="Center on active turn"
              >
                <LocateFixed className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* BOTTOM-RIM FLOATING OVERLAY STACK: Reactions, Spell Targets, Move Mode, Tile Info, & Non-Blocking Result Toast */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute bottom-2 inset-x-2 z-45 flex flex-col items-center gap-1.5 pointer-events-none"
            >
              {/* Pending Reaction Prompt */}
              {pendingReaction && (
                <div className="pointer-events-auto w-full max-w-[460px] rounded-lg bg-[#1F1215]/95 backdrop-blur-md border border-[#E26A66]/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xl">
                  <div className="text-xs text-[#F3F4F6] min-w-0 flex-1">
                    <strong className="text-[#E5B85C]">Reaction ↺:</strong> {pendingReaction.triggerActionLabel}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {pendingReaction.choices?.length?pendingReaction.choices.map(choice=><button key={choice.reactorId+choice.type} type="button" onClick={()=>handleResolveReaction(true,choice)} className="px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold">{choice.label}</button>):<button type="button" onClick={()=>handleResolveReaction(true)} className="px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer">{pendingReaction.type==='counter_performance'?'Counter Performance':pendingReaction.type==='phase_familiar'?'Phase Familiar':pendingReaction.type==='nimble_dodge'?'Nimble Dodge':pendingReaction.type==='magic_shield_block'?'Block with Shield spell':pendingReaction.type==='shield_block'?'Shield Block':'Champion reaction'}</button>}
                    <button
                      type="button"
                      onClick={() => handleResolveReaction(false)}
                      className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/10 text-xs text-[#F3F4F6] cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )}

              {repositionDraft&&activeCombatant?.id===repositionDraft.actorId&&selectedTarget?.id===repositionDraft.targetId&&!pendingReaction&&!pendingHeroReroll&&!pendingSpellCast&&(()=>{
                const weapon=activeCombatant.weapons.find(w=>!w.isRanged&&weaponReady(activeCombatant,w)&&w.traits.some(t=>t.toLowerCase()==='reposition'));
                const choices=repositionOptions(activeCombatant,selectedTarget,meleeReachFt(activeCombatant,weapon),10,combatants,encounter,tileMap);
                return <div className="pointer-events-auto w-full max-w-[460px] rounded-lg bg-[#1D1810]/95 border border-[#D4A24C]/70 px-3 py-2 text-xs text-[#F3F4F6]">
                  <div className="flex justify-between items-center"><strong>Reposition {selectedTarget.name}{repositionDraft.assuranceSkill?' (Assurance)':''}: choose destination</strong><button type="button" onClick={()=>setRepositionDraft(null)} className="px-2 py-1">Cancel</button></div>
                  <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">{choices.map(p=><button key={tileKey(p.x,p.y)} type="button" onClick={()=>handleTacticalSkill('reposition',tileKey(p.x,p.y),false,false,repositionDraft.assuranceSkill)} className="px-2 py-1 rounded border border-[#D4A24C]/70">({p.x+1}, {p.y+1}) · {p.distanceFt} ft</button>)}{!choices.length&&<span>No legal destinations within reach.</span>}</div>
                </div>;})()}
              {/* Pending Hero Point Reroll */}
              {pendingHeroReroll && (
                <div className="pointer-events-auto w-full max-w-[460px] rounded-lg bg-[#1D1810]/95 backdrop-blur-md border border-[#D4A24C]/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xl">
                  <div className="text-xs text-[#F3F4F6] min-w-0 flex-1">
                    <strong className="text-[#E5B85C]">Fortune choice:</strong> {pendingHeroReroll.pcName} rolled{' '}
                    {pendingHeroReroll.previousTotal} (d20={pendingHeroReroll.previousNat}) on {pendingHeroReroll.label} and failed (DC {pendingHeroReroll.dc}). Choose one reroll or keep the result.
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    {pendingHeroReroll.luckOptions?.map(choice=><button key={choice.name} type="button" onClick={()=>{setPendingHeroReroll(null);choice.onUse();}} className="px-3 py-1.5 rounded-md bg-[#62C38E]/20 border border-[#62C38E]/50 text-xs">{choice.name}</button>)}
                    {pendingHeroReroll.heroAvailable!==false&&<button
                      type="button"
                      onClick={() => {
                        const fn = pendingHeroReroll.onReroll;
                        setPendingHeroReroll(null);
                        fn();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Hero Point</span>
                    </button>}
                    <button
                      type="button"
                      onClick={() => {
                        const keep = pendingHeroReroll.onKeep;
                        setPendingHeroReroll(null);
                        keep?.();
                      }}
                      className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/10 text-xs text-[#F3F4F6] cursor-pointer"
                    >
                      Keep
                    </button>
                  </div>
                </div>
              )}

              {/* Interactive Spell Target Picker (Docked right at bottom rim of map — zero scrolling!) */}
              {pendingSpellCast && activeCombatant && (
                <div className="pointer-events-auto w-full max-w-[520px] rounded-lg bg-[#1A160E]/95 backdrop-blur-md border border-[#F5C563]/75 px-3 py-2 space-y-1.5 shadow-xl">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#F3F4F6] flex items-center gap-1.5 min-w-0">
                      <SpellTargetPromptIcon className="w-3.5 h-3.5 text-[#F5C563] shrink-0" />
                      <span className="truncate">
                        <strong className="text-[#F5C563]">{pendingSpellCast.spell.name}</strong> ({pendingSpellCast.actionCost}◆
                        {spellTargetingInfo.shapeLabel ? ` · ${spellTargetingInfo.shapeLabel}` : ` · ${spellTargetingInfo.effectiveRangeFt}ft`}) —{' '}
                        {pendingSpellCast.spell.targetType === 'aoeCone' || pendingSpellCast.spell.targetType === 'aoeLine'
                          ? 'Aim direction & tap'
                          : spellTargetingInfo.mode === 'tile'
                          ? 'Tap square/foe'
                          : 'Tap target'}
                        {spellTargetingInfo.previewCells.size > 0 && (
                          <span className="ml-1.5 font-mono text-[11px] tabular-nums">
                            ({spellTargetingInfo.previewEnemyCount} foe{spellTargetingInfo.previewEnemyCount === 1 ? '' : 's'}
                            {spellTargetingInfo.previewAllyCount > 0 && (
                              <span className="text-[#FCA5A5]"> · {spellTargetingInfo.previewAllyCount} ally!</span>
                            )}
                            )
                          </span>
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingSpellCast(null);
                        setSpellHoverTile(null);setRunicTargetId(null);setMultiSpellTargetIds([]);castChoiceRef.current=null;
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-[#F3F4F6] shrink-0 cursor-pointer"
                    >
                      <X className="w-3 h-3" /> Cancel
                    </button>
                  </div>
                  {(()=>{const selection=castChoiceRef.current;if(!selection)return null;const plan=planCastExecution(activeCombatant,{...selection,actionCost:pendingSpellCast.actionCost});if(!plan.ok)return null;const cast={spell:plan.spell,castKind:plan.option.kind,casterIndex:plan.option.casterIndex};if(!bloodMagicEligible(activeCombatant,cast))return null;const choices=bloodMagicChoices(activeCombatant,cast);return <label className="block text-xs text-[#F5C563]">Blood Magic (direct-save automation only) <select className="bg-[#11141B] text-[#F3F4F6]" value={bloodMagicSelection} onChange={e=>setBloodMagicSelection(e.target.value)}><option value="">Resolve manually</option>{choices.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>;})()}
                  {pendingSpellCast.spell.name.toLowerCase()==='uplifting overture'&&<label className="flex items-center gap-2 text-xs text-[#FDE68A]">Choose skill before tapping an ally <select value={overtureSkill??''} onChange={e=>setOvertureSkill((e.target.value||undefined) as SkillKey|undefined)} className="bg-[#11141B] border border-white/15 rounded p-1"><option value="">Choose</option>{OVERTURE_COMBAT_SKILLS.map(sk=><option key={sk} value={sk}>{sk}</option>)}</select></label>}
                  {runicTargetId&&(()=>{const target=combatants.find(c=>c.id===runicTargetId);return target?<div className="flex flex-wrap gap-1 text-xs text-[#86EFAC]">Choose {target.name}'s weapon: {target.weapons.filter(runicWeaponEligible).map(w=><button key={w.id} type="button" className="px-2 py-1 rounded border border-[#62C38E]" onClick={()=>executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,target,{x:target.x,y:target.y},{weaponId:w.id})}>{w.name}</button>)}</div>:null;})()}
                  {(()=>{const projectileRule=forceBarrageProjectiles(pendingSpellCast.spell,activeCombatant.level,pendingSpellCast.actionCost);if(!projectileRule)return null;
                    const first=combatants.find(c=>c.id===multiSpellTargetIds[0]);
                    const confirmed=planProjectileAllocation(projectileRule,activeCombatant,multiSpellTargetIds,combatants,spellTargetingInfo.effectiveRangeFt,encounter,tileMap);
                    return <div className="flex flex-wrap gap-1 items-center text-xs text-[#FDE68A]">
                      <span>Allocate {projectileRule.count} shards ({multiSpellTargetIds.length} assigned). Tap a target to add one.</span>
                      {Array.from(new Set(multiSpellTargetIds)).map(id=><button key={id} type="button" className="px-2 py-1 rounded border border-[#E5B85C]" onClick={()=>setMultiSpellTargetIds(prev=>{const next=[...prev];const i=next.lastIndexOf(id);if(i>=0)next.splice(i,1);return next;})}>{combatants.find(c=>c.id===id)?.name??id} ×{multiSpellTargetIds.filter(x=>x===id).length} (−1)</button>)}
                      <button type="button" disabled={!confirmed.ok||!first} className="px-2 py-1 rounded border border-[#E5B85C] disabled:opacity-35" onClick={()=>{if(first)executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,first,{x:first.x,y:first.y},{targetIds:multiSpellTargetIds});}}>Cast allocated shards</button>
                    </div>;})()}
                  {(()=>{const countRule=spellTargetCount(pendingSpellCast.spell);if(!countRule)return null;
                    const first=combatants.find(c=>c.id===multiSpellTargetIds[0]);
                    const confirmed=resolveSpellTargetSelection(activeCombatant,pendingSpellCast.spell,multiSpellTargetIds,combatants,spellTargetingInfo.effectiveRangeFt,encounter,tileMap);
                    return <div className="flex flex-wrap gap-1 text-xs text-[#FDE68A] items-center">
                      <span>Choose {countRule.min===countRule.max?countRule.max:countRule.min+'–'+countRule.max} targets ({multiSpellTargetIds.length} selected).</span>
                      {multiSpellTargetIds.map(id=><button key={id} type="button" className="px-2 py-1 rounded border border-[#E5B85C]" onClick={()=>setMultiSpellTargetIds(prev=>prev.filter(x=>x!==id))}>{combatants.find(c=>c.id===id)?.name??id} ×</button>)}
                      {pendingSpellCast.spell.name.toLowerCase()==='enlarge'&&pendingSpellCast.spell.rank>=6?(['Large','Huge'] as const).map(sizeMode=><button key={sizeMode} type="button" disabled={!confirmed.ok||!first} className="px-2 py-1 rounded border border-[#E5B85C] disabled:opacity-35" onClick={()=>{if(first)executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,first,{x:first.x,y:first.y},{targetIds:multiSpellTargetIds,sizeMode});}}>Grow to {sizeMode}</button>):<button type="button" disabled={!confirmed.ok||!first} className="px-2 py-1 rounded border border-[#E5B85C] disabled:opacity-35" onClick={()=>{if(first)executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,first,{x:first.x,y:first.y},{targetIds:multiSpellTargetIds});}}>Cast on selected</button>}
                    </div>;})()}
                  {spellTargetingInfo.validTargets.length > 0 ? (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {spellTargetingInfo.validTargets.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            executeSpellCast(pendingSpellCast.spell, pendingSpellCast.actionCost, t, { x: t.x, y: t.y })
                          }
                          className={`px-2.5 py-1 min-h-[30px] rounded text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                            multiSpellTargetIds.includes(t.id)
                              ? 'bg-[#F5C563] text-[#11141B] border-[#F5C563]'
                              : spellTargetingInfo.mode === 'ally'
                              ? 'bg-[#62C38E]/20 hover:bg-[#62C38E] hover:text-[#11141B] border-[#62C38E]/60 text-[#86EFAC]'
                              : 'bg-[#D4A24C]/25 hover:bg-[#F5C563] hover:text-[#11141B] border-[#F5C563]/65 text-[#FDE68A]'
                          }`}
                        >
                          {t.name} (
                          {t.side === 'enemy' ? getEnemyWoundStatus(t).label : `${t.currentHp}/${t.maxHp}`})
                        </button>
                      ))}
                    </div>
                  ) : (
                    spellTargetingInfo.mode !== 'tile' && (
                      <div className="text-[11px] text-[#FCA5A5]">
                        No valid targets within {spellTargetingInfo.effectiveRangeFt} ft &amp; line of sight.
                      </div>
                    )
                  )}
                </div>
              )}

              {/* Active Movement Mode Strip */}
              {!pendingSpellCast && moveMode !== 'none' && activeCombatant && (
                <div className="pointer-events-auto rounded-lg bg-[#0F1E18]/94 backdrop-blur-md border border-[#62C38E]/65 px-3 py-1.5 flex items-center gap-2.5 text-xs shadow-lg">
                  <Footprints className="w-3.5 h-3.5 text-[#62C38E] shrink-0" />
                  <span className="text-[#D1FAE5] font-medium">
                    {moveMode==='sudden_charge'?(chargeDraft?.second?'Choose a melee Strike or finish without attacking.':chargeDraft?.first?'Choose second Stride destination.':'Choose first Stride destination.'):<span>Tap a green square to <strong className="capitalize">{moveMode.replace(/_/g, ' ')}</strong></span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMoveMode('none')}
                    className="px-2 py-0.5 rounded bg-white/10 text-[11px] text-[#F3F4F6] font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {!pendingSpellCast&&moveMode==='sudden_charge'&&activeCombatant&&chargeDraft?.actorId===activeCombatant.id&&chargeDraft.first&&chargeDraft.second&&(()=>{
                const selection={actorId:activeCombatant.id,first:chargeDraft.first,second:chargeDraft.second};
                const geometry=boardStrikeGeometry();
                const choices=suddenChargeStrikeChoices(storedCombatants,selection,geometry);
                const submit=(strike?:{targetId:string;weaponId:string})=>{
                  if(dispatchBoardTransaction(suddenChargeRequest('board:charge:'+(++pilotSequence.current),{...selection,strike}),geometry)){setChargeDraft(null);setMoveMode('none');}
                };
                return <div className="pointer-events-auto max-w-[440px] rounded-lg border border-[#62C38E]/65 bg-[#0F1E18]/95 p-2 flex flex-wrap gap-1 text-xs">
                  {choices.map(choice=><button key={choice.targetId+':'+choice.weaponId} className="border border-white/20 rounded px-2 py-2" type="button" onClick={()=>submit(choice)}>{choice.weaponName} → {choice.targetName}</button>)}
                  <button type="button" className="border border-white/20 rounded px-2 py-2" onClick={()=>submit()}>Finish without Strike</button>
                </div>;
              })()}

              {/* Compact Inspected Tile Chip */}
              {inspectedTile && !pendingSpellCast && !pendingReaction && !pendingHeroReroll && (() => {
                const detail = inspectTileDetail(inspectedTile.x, inspectedTile.y);
                return (
                  <div className="pointer-events-auto w-full max-w-[440px] rounded-lg bg-[#11141B]/92 backdrop-blur-md border border-[#D4A24C]/50 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] shadow-lg">
                    <button
                      type="button"
                      onClick={() => inspect(detail)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="font-semibold text-[#E5B85C]">{detail.title}</span>{' '}
                      <span className="text-[#9CA3AF] font-mono">({inspectedTile.x},{inspectedTile.y})</span>{' '}
                      <span className="text-[#D1D5DB]">— {detail.sections[0]?.body.split('\n')[0]}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectedTile(null)}
                      className="p-1 rounded bg-white/5 hover:bg-white/10 text-[#9CA3AF] shrink-0 cursor-pointer"
                      title="Close"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })()}

              {/* Secondary Combat Objectives Floating Strip */}
              {encounter.objectives && encounter.objectives.length > 0 && battleOutcome === 'active' && !pendingSpellCast && !pendingReaction && !pendingHeroReroll && (
                <div className="pointer-events-auto w-full max-w-[540px] flex flex-wrap items-center justify-center gap-1.5">
                  {encounter.objectives.map((obj) => {
                    const done = completedObjectiveIds.includes(obj.id);
                    const expired = !done && Boolean(obj.maxRound && round > obj.maxRound);
                    const prog = obj.kind === 'survive_rounds' ? Math.min(round, obj.requiredSuccesses ?? 3) : objectiveProgress[obj.id] ?? 0;
                    const req = obj.requiredSuccesses ?? (obj.kind === 'morale_surrender' ? 1 : obj.kind === 'survive_rounds' ? 3 : 2);
                    const cost = obj.actions ?? 1;
                    const isPcTurn = activeCombatant?.side === 'pc' && !activeCombatant.defeated;
                    const inRange =
                      typeof obj.x !== 'number' ||
                      typeof obj.y !== 'number' ||
                      (activeCombatant
                        ? getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, obj.x, obj.y, 0) <= (obj.rangeFt ?? 10)
                        : false);
                    const totalEnemyMax = combatants.filter((c) => c.side === 'enemy').reduce((s, e) => s + e.maxHp, 0);
                    const totalEnemyCur = combatants.filter((c) => c.side === 'enemy' && !c.defeated).reduce((s, e) => s + Math.max(0, e.currentHp), 0);
                    const enemyHpPct = totalEnemyMax > 0 ? Math.round((totalEnemyCur / totalEnemyMax) * 100) : 100;
                    const moraleUnlocked =
                      obj.kind !== 'morale_surrender' || enemyHpPct <= (obj.unlockWhenEnemyHpPctBelow ?? 55);
                    const canTry =
                      !done &&
                      !expired &&
                      obj.kind !== 'survive_rounds' &&
                      isPcTurn &&
                      (activeCombatant?.actionsRemaining ?? 0) >= cost &&
                      inRange &&
                      moraleUnlocked;

                    return (
                      <div
                        key={obj.id}
                        className={`rounded-lg backdrop-blur-md border px-2.5 py-1.5 flex items-center gap-2 text-[11px] shadow-lg ${
                          done
                            ? 'bg-[#0F1E18]/92 border-[#62C38E]/55 text-[#D1FAE5]'
                            : expired
                            ? 'bg-[#1F1518]/90 border-white/15 text-[#9CA3AF]'
                            : 'bg-[#11141B]/92 border-[#D4A24C]/55 text-[#F3F4F6]'
                        }`}
                        title={obj.description}
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[#E5B85C]">{obj.title}</span>{' '}
                          <span className="font-mono text-[#D1D5DB]">
                            {done ? 'DONE' : expired ? 'MISSED' : `${prog}/${req}`}
                          </span>
                          {!done && !expired && obj.maxRound && (
                            <span className="ml-1 text-[10px] text-[#FCA5A5] font-mono">≤R{obj.maxRound}</span>
                          )}
                          {!done && !expired && typeof obj.x === 'number' && typeof obj.y === 'number' && !inRange && (
                            <span className="ml-1 text-[10px] text-[#9CA3AF]">
                              ({obj.x},{obj.y})
                            </span>
                          )}
                          {!done && !expired && obj.kind === 'morale_surrender' && !moraleUnlocked && (
                            <span className="ml-1 text-[10px] text-[#9CA3AF]">
                              (≤{obj.unlockWhenEnemyHpPctBelow ?? 55}% foe HP)
                            </span>
                          )}
                        </div>
                        {canTry && (
                          <button
                            type="button"
                            onClick={() => handleAttemptObjective(obj)}
                            className="px-2 py-0.5 rounded bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] font-bold text-[10px] whitespace-nowrap cursor-pointer"
                          >
                            Attempt ({cost}◆)
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Non-Blocking Bottom-Rim Combat Result Toast (Tap to dismiss; never blocks center battlefield!) */}
              {!pendingSpellCast && !pendingReaction && !pendingHeroReroll && (
                <CombatResultOverlay banner={resultBanner} onDismiss={() => setResultBanner(null)} />
              )}
            </div>

            {/* Map Stage */}
            <div
              style={{
                width: encounter.gridWidth * tilePx,
                height: encounter.gridHeight * tilePx,
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0)`,
              }}
              className="relative will-change-transform"
            >
              {encounter.backgroundMapUrl && (
                <img
                  src={encounter.backgroundMapUrl}
                  alt={encounter.title}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 w-full h-full object-fill pointer-events-none transition-opacity ${
                    mapLayerMode === 'clean_art'
                      ? 'opacity-100'
                      : mapLayerMode === 'rules_high'
                      ? 'opacity-40'
                      : 'opacity-90'
                  }`}
                />
              )}

              {/* Grid Tiles (24x30) with Functional Terrain Recognition & Long-Press Inspect */}
              <div
                className="absolute inset-0 grid"
                style={{
                  gridTemplateColumns: `repeat(${encounter.gridWidth}, ${tilePx}px)`,
                  gridTemplateRows: `repeat(${encounter.gridHeight}, ${tilePx}px)`,
                }}
              >
                {Array.from({ length: encounter.gridHeight }).map((_, y) =>
                  Array.from({ length: encounter.gridWidth }).map((__, x) => {
                    const k = tileKey(x, y);
                    const tile = tileMap.get(k);
                    const terrain = tile?.terrain ?? 'open';
                    const elev = tile?.elevationFt ?? 0;
                    const reach = reachableCells.get(k);
                    const sqLight = lightGrid.get(k);
                    const isInspected = inspectedTile?.x === x && inspectedTile?.y === y;
                    const highRules = mapLayerMode === 'rules_high';
                    const cleanArt = mapLayerMode === 'clean_art';

                    const nTile = tileMap.get(tileKey(x, y - 1));
                    const sTile = tileMap.get(tileKey(x, y + 1));
                    const wTile = tileMap.get(tileKey(x - 1, y));
                    const eTile = tileMap.get(tileKey(x + 1, y));
                    const nElev = nTile?.elevationFt ?? 0;
                    const sElev = sTile?.elevationFt ?? 0;
                    const wElev = wTile?.elevationFt ?? 0;
                    const eElev = eTile?.elevationFt ?? 0;
                    const nTerrain = nTile?.terrain ?? 'open';
                    const sTerrain = sTile?.terrain ?? 'open';
                    const wTerrain = wTile?.terrain ?? 'open';
                    const eTerrain = eTile?.terrain ?? 'open';

                    let bgClass = 'bg-transparent';
                    const extraStyle: React.CSSProperties = {};

                    if (!cleanArt) {
                      if (terrain === 'wall') {
                        bgClass = highRules ? 'bg-[#1D2433]/82' : 'bg-[#0B0F1A]/18';
                        if (highRules) {
                          extraStyle.backgroundImage =
                            'repeating-linear-gradient(135deg, rgba(148,163,184,0.22) 0px, rgba(148,163,184,0.22) 3px, transparent 3px, transparent 8px)';
                        }
                        const wallEdge = highRules ? '1.5px solid rgba(148,163,184,0.65)' : '1px solid rgba(203,213,225,0.28)';
                        if (y > 0 && nTerrain !== 'wall') extraStyle.borderTop = wallEdge;
                        if (y < encounter.gridHeight - 1 && sTerrain !== 'wall') extraStyle.borderBottom = wallEdge;
                        if (x > 0 && wTerrain !== 'wall') extraStyle.borderLeft = wallEdge;
                        if (x < encounter.gridWidth - 1 && eTerrain !== 'wall') extraStyle.borderRight = wallEdge;
                      } else if (terrain === 'water') {
                        bgClass = highRules ? 'bg-[#0E4A7A]/62' : 'bg-[#0C4A6E]/14';
                        if (highRules) {
                          extraStyle.backgroundImage =
                            'repeating-linear-gradient(0deg, rgba(125,211,252,0.18) 0px, rgba(125,211,252,0.18) 1px, transparent 1px, transparent 6px)';
                        }
                        const shoreEdge = highRules ? '1.5px solid rgba(56,189,248,0.65)' : '1px solid rgba(125,211,252,0.32)';
                        if (y > 0 && nTerrain !== 'water') extraStyle.borderTop = shoreEdge;
                        if (y < encounter.gridHeight - 1 && sTerrain !== 'water') extraStyle.borderBottom = shoreEdge;
                        if (x > 0 && wTerrain !== 'water') extraStyle.borderLeft = shoreEdge;
                        if (x < encounter.gridWidth - 1 && eTerrain !== 'water') extraStyle.borderRight = shoreEdge;
                      } else if (terrain === 'difficult' || terrain === 'greater_difficult') {
                        bgClass = highRules ? 'bg-[#785121]/45' : 'bg-[#785121]/[0.09]';
                        extraStyle.backgroundImage = highRules
                          ? 'repeating-linear-gradient(45deg, rgba(245,197,99,0.22) 0px, rgba(245,197,99,0.22) 1.5px, transparent 1.5px, transparent 7px)'
                          : 'radial-gradient(rgba(245,197,99,0.24) 0.8px, transparent 0.8px)';
                        if (!highRules) {
                          extraStyle.backgroundSize = '7px 7px';
                        }
                        const roughEdge = highRules ? '1.5px dashed rgba(245,197,99,0.6)' : '1px dashed rgba(245,197,99,0.32)';
                        if (nTerrain !== 'difficult' && nTerrain !== 'greater_difficult') extraStyle.borderTop = roughEdge;
                        if (sTerrain !== 'difficult' && sTerrain !== 'greater_difficult') extraStyle.borderBottom = roughEdge;
                        if (wTerrain !== 'difficult' && wTerrain !== 'greater_difficult') extraStyle.borderLeft = roughEdge;
                        if (eTerrain !== 'difficult' && eTerrain !== 'greater_difficult') extraStyle.borderRight = roughEdge;
                      } else if (terrain === 'cover') {
                        bgClass = highRules ? 'bg-[#3B4B6B]/62' : 'bg-[#1E293B]/18';
                        const covEdge = highRules ? '1.5px solid rgba(252,211,77,0.65)' : '1px solid rgba(252,211,77,0.35)';
                        if (nTerrain !== 'cover') extraStyle.borderTop = covEdge;
                        if (sTerrain !== 'cover') extraStyle.borderBottom = covEdge;
                        if (wTerrain !== 'cover') extraStyle.borderLeft = covEdge;
                        if (eTerrain !== 'cover') extraStyle.borderRight = covEdge;
                      } else if (terrain === 'hazard' && !hazardsDisabled) {
                        bgClass = highRules
                          ? 'bg-[#991B1B]/65 ring-1 ring-inset ring-red-400/80'
                          : 'bg-[#991B1B]/30 ring-1 ring-inset ring-red-400/55';
                      } else if (highRules && elev > 0) {
                        if (elev >= 7.5) bgClass = 'bg-[#3C465C]/55';
                        else if (elev >= 5) bgClass = 'bg-[#343C50]/45';
                        else if (elev >= 2.5) bgClass = 'bg-[#282F40]/35';
                      }

                      if (elev > 0 && terrain !== 'wall') {
                        const stepEdge = highRules
                          ? '1.5px solid rgba(245,197,99,0.68)'
                          : '1.5px solid rgba(245,197,99,0.38)';
                        if (nElev < elev && nTerrain !== 'wall') extraStyle.borderTop = stepEdge;
                        if (sElev < elev && sTerrain !== 'wall') extraStyle.borderBottom = stepEdge;
                        if (wElev < elev && wTerrain !== 'wall') extraStyle.borderLeft = stepEdge;
                        if (eElev < elev && eTerrain !== 'wall') extraStyle.borderRight = stepEdge;
                      }
                    }

                    const isPlateauAnchor =
                      elev !== 0 &&
                      terrain !== 'wall' &&
                      terrain !== 'water' &&
                      (nElev !== elev || nTerrain === 'wall') &&
                      (wElev !== elev || wTerrain === 'wall');

                    const chargeWaypoint=moveMode==='sudden_charge'&&chargeDraft?.actorId===activeCombatant?.id
                      ?chargeDraft?.second?.x===x&&chargeDraft.second.y===y?2:chargeDraft?.first?.x===x&&chargeDraft.first.y===y?1:0:0;
                    const isSpellPreview = spellTargetingInfo.previewCells.has(k);
                    const tileLp = longPressProps(() => inspectTileDetail(x, y));

                    return (
                      <div
                        key={k}
                        {...tileLp}
                        onClick={() => handleTileClick(x, y)}
                        onMouseEnter={() => {
                          if (pendingSpellCast && spellTargetingInfo.mode === 'tile') {
                            setSpellHoverTile({ x, y });
                          }
                        }}
                        style={extraStyle}
                        className={`relative border ${
                          cleanArt ? 'border-white/[0.03]' : highRules ? 'border-white/[0.11]' : 'border-white/[0.06]'
                        } ${bgClass} ${
                          isSpellPreview
                            ? 'ring-2 ring-inset ring-[#F5C563] bg-[#F5C563]/30 cursor-crosshair z-[6]'
                            : reach
                            ? 'ring-2 ring-inset ring-[#62C38E] bg-[#62C38E]/28 cursor-pointer'
                            : pendingSpellCast && spellTargetingInfo.mode === 'tile'
                            ? 'cursor-crosshair'
                            : ''
                        } ${isInspected ? 'ring-2 ring-inset ring-[#E5B85C] z-[5]' : ''}`}
                      >
                        {sqLight === 'dim' && (
                          <div className="absolute inset-0 bg-[#070B14]/35 pointer-events-none" />
                        )}
                        {sqLight === 'dark' && (
                          <div className="absolute inset-0 bg-[#04060C]/70 pointer-events-none" />
                        )}

                        {chargeWaypoint!==0&&<span className="absolute inset-0 z-[7] flex items-center justify-center pointer-events-none">
                          <span className="rounded-full bg-[#0F1E18] border-2 border-[#62C38E] text-[#D1FAE5] w-5 h-5 flex items-center justify-center font-bold text-[11px] shadow-md">{chargeWaypoint}</span>
                        </span>}
                        {encounter.objectives?.some(
                          (o) => !completedObjectiveIds.includes(o.id) && o.x === x && o.y === y
                        ) && (
                          <span className="absolute inset-0 z-[6] flex items-center justify-center pointer-events-none">
                            <span className="w-4 h-4 rounded-full border-2 border-[#F5C563] bg-[#D4A24C]/35 animate-pulse shadow-[0_0_8px_rgba(245,197,99,0.85)]" />
                          </span>
                        )}
                        {!cleanArt &&
                          elev !== 0 &&
                          tilePx >= 20 &&
                          terrain !== 'wall' &&
                          (isPlateauAnchor || isInspected) && (
                            <span
                              className={`absolute top-0.5 left-0.5 text-[8px] font-mono leading-none pointer-events-none select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                                isInspected
                                  ? 'px-0.5 rounded bg-[#11141B]/85 text-[#F5C563]'
                                  : highRules
                                  ? 'text-[#F5C563]/90'
                                  : 'text-[#F5C563]/65'
                              }`}
                            >
                              {elev > 0 ? `+${elev}'` : `${elev}'`}
                            </span>
                          )}

                        {!cleanArt &&
                          terrain === 'cover' &&
                          tilePx >= 24 &&
                          (highRules || isInspected || (nTerrain !== 'cover' && wTerrain !== 'cover')) && (
                            <span className="absolute bottom-0.5 right-0.5 text-[7px] font-mono leading-none text-[#E5B85C]/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] pointer-events-none">
                              +2
                            </span>
                          )}
                        {!cleanArt && terrain === 'hazard' && tilePx >= 22 && (
                          <span className="absolute bottom-0.5 right-0.5 px-0.5 rounded bg-[#991B1B]/90 text-[7px] font-mono leading-tight text-white pointer-events-none">
                            !
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Localized Light Sources */}
              {lightSources.map((ls) => (
                <div
                  key={ls.id}
                  style={{
                    left: ls.x * tilePx + tilePx / 2 - 7,
                    top: ls.y * tilePx + tilePx / 2 - 7,
                  }}
                  title={ls.label ?? 'Light Source'}
                  className="absolute w-3.5 h-3.5 rounded-full bg-[#F5C563]/85 shadow-[0_0_16px_4px_rgba(245,197,99,0.55)] pointer-events-none"
                />
              ))}

              {/* Whole-Body Transparent Standee Combat Tokens (Long-press any token to inspect!) */}
              {combatants
                .filter((c) => !c.defeated)
                .map((c) => {
                  const isActive = activeCombatant?.id === c.id;
                  const isTarget = selectedTargetId === c.id;
                  const flanked = Boolean(
                    activeCombatant &&
                      c.side !== activeCombatant.side &&
                      isFlankedBy(c, activeCombatant, combatants)
                  );
                  const isSpellTargetable =
                    Boolean(pendingSpellCast) &&
                    spellTargetingInfo.validTargets.some((t) => t.id === c.id);
                  return (
                    <CombatantStandeeToken
                      key={c.id}
                      combatant={c}
                      tilePx={tilePx}
                      tinySlot={c.size==='Tiny'?Math.max(0,combatants.filter(t=>!t.defeated&&t.size==='Tiny'&&t.x===c.x&&t.y===c.y&&!t.mountedOnId).findIndex(t=>t.id===c.id)):0}
                      isActive={isActive}
                      isTarget={isTarget}
                      flanked={flanked}
                      moveTransitionMs={movingUnits[c.id]}
                      isSpellTargetable={isSpellTargetable}
                      spellTargetTone={spellTargetingInfo.mode === 'ally' ? 'ally' : 'enemy'}
                      onSelect={() => {
                        if (pendingSpellCast) {
                          if (isSpellTargetable || spellTargetingInfo.mode === 'tile') {
                            executeSpellCast(pendingSpellCast.spell, pendingSpellCast.actionCost, c, { x: c.x, y: c.y });
                          }
                          return;
                        }
                        setSelectedTargetId(c.id);
                        setInspectedTile(null);
                      }}
                    />
                  );
                })}

              {/* SVG Special Effects Layer */}
              <CombatVfxLayer
                effects={vfxEvents}
                tilePx={tilePx}
                gridWidth={encounter.gridWidth}
                gridHeight={encounter.gridHeight}
              />

              {/* Large Animated Floating Damage / Heal / Condition Numbers */}
              {floatingTexts.map((ft) => (
                <div
                  key={ft.id}
                  style={{ left: (ft.x + 0.5) * tilePx, top: ft.y * tilePx - 6 }}
                  className={`absolute z-45 pointer-events-none font-mono font-extrabold text-base md:text-lg tracking-tight whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.98)] animate-combat-float ${
                    ft.tone === 'crit'
                      ? 'text-[#F5C563] text-lg md:text-xl'
                      : ft.tone === 'heal'
                      ? 'text-[#6EE7B7]'
                      : ft.tone === 'condition'
                      ? 'text-[#D8B4FE] text-sm md:text-base'
                      : ft.tone === 'miss'
                      ? 'text-[#CBD5E1] text-sm md:text-base'
                      : ft.tone === 'info'
                      ? 'text-[#93C5FD] text-sm'
                      : 'text-[#FF7875]'
                  }`}
                >
                  {ft.text}
                </div>
              ))}
            </div>
          </div>
        </div>
  </>);
}
