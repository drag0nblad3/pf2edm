import { repositionOptions, repositionResult } from '../lib/rules/combat/reposition';
import { isSizeSpell, sizeSpellMode, planSizeSpell, applySizeSpellPlan, meleeReachFt } from '../lib/rules/combat/sizeEffects';
import { suddenChargeRequest } from '../lib/rules/integration/basicCombatActions';
import { SUDDEN_CHARGE, planSuddenCharge, suddenChargeStrikeChoices } from '../lib/rules/integration/suddenCharge';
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
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardMapOverlays({context}: {context:TacticalBoardViewContext}) {
  const { encounter, inspect, storedCombatants, tileMap, pilotSequence, combatants, round, repositionDraft, setRepositionDraft, moveMode, setMoveMode, chargeDraft, setChargeDraft, runicTargetId, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, objectiveProgress, completedObjectiveIds, onPointerDown, inspectedTile, setInspectedTile, resultBanner, setResultBanner, overtureSkill, setOvertureSkill, pendingSpellCast, setPendingSpellCast, bloodMagicSelection, setBloodMagicSelection, castChoiceRef, setSpellHoverTile, pendingReaction, pendingHeroReroll, setPendingHeroReroll, battleOutcome, activeCombatant, selectedTarget, boardStrikeGeometry, dispatchBoardTransaction, spellTargetingInfo, boardAim, selectSpellAim, spellAimReady, confirmSpellAim, movementPreview, drawnPath, canDrawMovement, confirmMovementAim, abilityAimDraft, setAbilityAimDraft, abilityAimReady, confirmAbilityAim, abilityAimPreview, handleAttemptObjective, executeSpellCast, handleTacticalSkill, handleResolveReaction, inspectTileDetail } = context;
  return (<>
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
                          ? 'Drag or tap to aim'
                          : spellTargetingInfo.mode === 'tile'
                          ? 'Drag or tap to aim'
                          : spellTargetingInfo.mode==='fixed'?'Review effect':'Choose target'}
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
                  {spellAimReady&&!runicTargetId&&<button type="button" onClick={confirmSpellAim} className="px-3 py-2 rounded bg-[#F5C563] text-[#11141B] font-semibold text-xs">Confirm cast</button>}
                  {spellTargetingInfo.validTargets.length > 0 ? (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {spellTargetingInfo.validTargets.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            selectSpellAim(t.x,t.y)
                          }
                          className={`px-2.5 py-1 min-h-[30px] rounded text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                            (multiSpellTargetIds.includes(t.id)||(boardAim?.x===t.x&&boardAim?.y===t.y))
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
                    spellTargetingInfo.mode !== 'tile' && spellTargetingInfo.mode !== 'fixed' && (
                      <div className="text-[11px] text-[#FCA5A5]">
                        No valid targets within {spellTargetingInfo.effectiveRangeFt} ft &amp; line of sight.
                      </div>
                    )
                  )}
                </div>
              )}

              {abilityAimDraft&&<div className="pointer-events-auto rounded-lg border border-[#F5C563]/75 bg-[#1A160E]/95 p-2 text-xs flex flex-wrap gap-2 items-center">
                <strong>{abilityAimDraft.kind==='breath'?'Breath of the Dragon':'Psi Burst'} · Tap or drag to aim</strong>
                {abilityAimPreview&&<span>{abilityAimPreview.targets.length} creatures in area</span>}
                <button type="button" disabled={!abilityAimReady} onClick={confirmAbilityAim} className="px-3 py-2 rounded bg-[#F5C563] text-[#11141B] disabled:opacity-35 font-semibold">Confirm ability</button>
                <button type="button" onClick={()=>setAbilityAimDraft(null)} className="px-2 py-2 rounded bg-white/10">Cancel</button>
              </div>}
              {/* Active Movement Mode Strip */}
              {!pendingSpellCast && moveMode !== 'none' && activeCombatant && (
                <div className="pointer-events-auto rounded-lg bg-[#0F1E18]/94 backdrop-blur-md border border-[#62C38E]/65 px-3 py-1.5 flex items-center gap-2.5 text-xs shadow-lg">
                  <Footprints className="w-3.5 h-3.5 text-[#62C38E] shrink-0" />
                  <span className="text-[#D1FAE5] font-medium">
                    {moveMode==='sudden_charge'?(chargeDraft?.second?'Choose a melee Strike or finish without attacking.':chargeDraft?.first?'Choose second Stride destination.':'Choose first Stride destination.'):<span>Tap to preview; double-tap to confirm  <strong className="capitalize">{moveMode.replace(/_/g, ' ')}</strong></span>}
                  </span>
                  {canDrawMovement&&<span className="text-[10px]">Drag from your token to draw.</span>}
                  {drawnPath&&!movementPreview&&<span className="text-red-300">Invalid route</span>}
                  {movementPreview&&<button type="button" onClick={confirmMovementAim} className="px-2 py-1 rounded bg-[#62C38E] text-[#11141B] font-bold">Confirm · {movementPreview.cost} ft</button>}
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
  </>);
}
