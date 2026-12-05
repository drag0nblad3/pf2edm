import {beastkinOwner,planBeastkinShape} from '../lib/rules/integration/beastkinShape';
import {canDragonbloodBreath,dragonbloodBreathSpec,planDragonbloodBreath,spendDragonbloodBreath} from '../lib/rules/integration/dragonbloodBreath';
import {liveQuickenedActions} from '../lib/rules/combat/conditionState';
import {effectiveShieldHardness,effectiveShieldWeapon,isShieldAttachment} from '../lib/playerRules';
import {lightningSwapAcquired,lightningSwapChoices,lightningSwapRequest,planLightningSwap} from '../lib/rules/integration/equipmentActions';
import {combatActionRestrictions} from '../lib/rules/integration/combatConditionProjection';
import { chooseExploit, implementHeld, isThaumaturge, wandBoostAvailable } from '../lib/rules/integration/thaumaturge';
import { EXPLOIT_VULNERABILITY, FLING_MAGIC, flingMagicRequest, chooseDiverseLore, DRINK_CHALICE, drinkChaliceRequest, chaliceCanDrain } from '../lib/rules/integration/thaumaturgeActions';
import { RECALL_QUESTIONS } from '../lib/rules/combat/recallKnowledge';
import {maneuverDefenseDC,strikeLethality,nativeNonlethal,resolveTargetedCombatSkillCheck} from '../lib/rules/combat/statistics';
import {openWitchPatronTrigger,witchPatronChoices,planWitchPatronBenefit} from '../lib/rules/integration/witchPatronEffects';
import {sustainedHexCondition,lifeBoostCondition,witchConditionValue,planFreeWitchHex,planCompiledCackle,phaseFamiliarCandidate,planPhaseFamiliar,evilEyeSickenedFloor} from '../lib/rules/integration/witchHexEffects';
import { AlchemistOracleActions } from './AlchemistOracleActions';
import {quickJumpAvailable,horizontalLeapDistance} from '../lib/rules/combat/jumping';
import { createBoardCheckActions, AID_ASSURANCE_SKILLS, type HeroCheckTask } from '../lib/rules/integration/boardCheckActions';
import { weaponGripTraits, canDemoralizeWhileRaging, demoralizeHasIntimidatingGlare, recordedDragonRageType, spiritRageGhostTouch, elementalRageChoices, canSecondWind, recordSuperstitionWitness } from '../lib/playerRules';
import { recordWeaponAttempt, weaponTurnId, countsAsWeaponStrike } from '../lib/rules/integration/weaponHistory';
import { RUNNING_RELOAD, planRunningReload } from '../lib/rules/integration/runningReload';
import { quickDrawRequest } from '../lib/rules/integration/basicCombatActions';
import { QUICK_DRAW, quickDrawIssues } from '../lib/rules/integration/quickDraw';
import { hasActionGrant } from '../lib/rules/imports/actionGrants';
import { planEquipmentAction, CROSSBOW_ACE_COVER,CROSSBOW_ACE_DIVERSION,hasCrossbowAce, type EquipmentActionId, type EquipmentSelection } from '../lib/rules/integration/equipmentActions';
import {recordBasicFeint,consumeFeintAttackEffects,ownsOverextendingFeint,recordOverextendingFeint,consumeOverextendingFeint} from '../lib/rules/integration/feintAttackEffects';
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
import {canPsiBurst,planPsiBurst,type PsiBurstMode} from '../lib/rules/integration/psychicFeats';
import {ownedPsycheAction,canUsePsycheAction,planPsycheAction,restoreMindEligible,type PsycheAction} from '../lib/rules/integration/psychicActions';
import {canUnleashPsyche,unleashPsyche,recordPsychicCast,psycheDamageBonus} from '../lib/rules/integration/psychicPsyche';
import { bardSkillForAction, ownsBardFeat } from '../lib/rules/integration/bardFeatures';
import {planSustainSummon,summonSustainReady,sustainConditionChoices,planSustainCondition,dismissSustainChoices,planNativeEffectLifecycle,compiledSustainChoices,planLiveCompiledSustain,eligibleAuraSustain} from '../lib/rules/integration/combatSustain';
import { OVERTURE_COMBAT_SKILLS, isBardComposition, clearBardComposition, applyBardCompositionCondition, lingeringCompositionOutcome, supportsLingeringComposition } from '../lib/rules/integration/bardComposition';
import {activeClassStance,stanceStrikeProblem} from '../lib/earlyClassFeatures';
import {eligibleSpellstrike,devisedForStrike,canDualWield,lowerFrightened,guidanceBonus,consumeGuidance,effectiveRunicWeapon,runicWeaponEligible,playerTurnActions,combineStrikePackets,baneAffected,withinSpellAura,medicineChoices,investigatorWeapon,strategicDice,stratagemAttributeDelta,swashbucklerPrecision,panacheAfterBravado,swashbucklerBravado,rangerPrecisionDice,knownKineticElements,blastElements,blastDamageDice,playerRecoveryDC,stylishBonus,rageDamageProfile,activeSkillStratagem,canOfferReaction,championReactionInRange,weaponHands,weaponHeld,weaponReady,availableHands,equipWeapon,equipShield,canReloadWeapon} from '../lib/playerRules';
import { assuranceResult, resolveSkillAssurance } from '../lib/rules/exploration/medicineFeats';
import { CastOption, buildCastOptions, heightenSpell, slotSummary } from '../lib/spellcasting';
import {availableCastCosts,resolveCastVariant} from '../lib/rules/integration/spellCastVariants';
import { spendArchetypeItem } from '../lib/dailyResources';
import { ArchetypeItemCounters } from './ArchetypeItemCounters';
import { lookupTactic } from '../lib/pf2eRulesCompendium';
import { CombatActionFilter, PinButton, loadPinnedActions, savePinnedActions } from './CombatActionFilter';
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

export function CombatBoardCommandDeck({context}: {context:TacticalBoardViewContext}) {
  const { encounter, inspect, longPressProps, dmMode, restored, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, moveMode, setMoveModeRaw, nonlethalStrikes, setNonlethalStrikes, moveAssurance, setMoveAssurance, setMoveMode, setReloadMoveChoice, actionTab, setActionTab, reachSpellActive, rageChoice, setRageChoice, blastChoice, setBlastChoice, medicineChoice, setMedicineChoice, spellstrikeTarget, setSpellstrikeTarget, lightSources, darknessZones, centerCameraOn, logs, pendingSpellCast, castRankChoice, setCastRankChoice, castChoiceRef, actionQuery, setActionQuery, pendingReaction, pendingHeroReroll, showAdjudicate, setShowAdjudicate, adjNote, setAdjNote, adjHpDelta, setAdjHpDelta, adjCondition, setAdjCondition, setControlledUnitId, battleOutcome, turnOwner, checkpointBlocked, linkedCompanions, activeCombatant, getEffectiveActions, activeActionsRemaining, canPay, ownerActionsRemaining, selectedTarget, pushLog, canRaiseShield, raiseShield, canStand, stand, boardStrikeGeometry, dispatchBoardTransaction, spendActions, triggerReactiveStrikes, executeStrike, initiateSpellCast, sustainAura, canSustainAura, cackleAura, executeSpellCast, dispatchEquipment, changeHeldEquipment, handleDragonbloodBreath, handlePsiBurst, handlePsycheAction, handleQuickAlchemy, handleQuickBomber, handleVialHeal, handleImproviseAdmixture, handleNudgeTheScales, handleWhispersOfWeakness, castElementalBlast, startRage, handleClassFeat, handleSecretCombatCheck, handleTacticalSkill, handleUseConsumable, handleCommandOrSustainMinion, handleActTogether, canRetch, retch, handleEndTurn, handleDyingRecovery, handleApplyAdjudication, handleFinishEncounter, castOptions, activeFeats, pinnedSet, togglePin, visibleFeats, spellRanksPresent, visibleCasts, movementActions, tacticalSkillInfos } = context;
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
              {/* Compact Active PC Header + Inline End Turn & Adjudicate */}
              {(() => {
                const activeSummary = getCombatantConditionSummary(activeCombatant, false);
                const heroLp = longPressProps(() => buildCombatantInspect(activeCombatant, false));
                return (
                  <div className="px-2.5 py-1.5 border-b border-white/10 shrink-0 space-y-1 bg-[#161B26]">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        {...heroLp}
                        onClick={() => centerCameraOn(activeCombatant.x, activeCombatant.y)}
                        title="Tap to center camera · Hold to inspect hero"
                        className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                      >
                        <CombatAvatarThumb
                          src={activeCombatant.portraitUrl}
                          name={activeCombatant.name}
                          color={activeCombatant.tokenColor}
                          className="w-7 h-7 ring-1 ring-[#E5B85C]/80 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-display text-sm font-bold text-[#F3F4F6] truncate">
                              {activeCombatant.name}
                            </span>
                            <span className="text-xs font-bold text-[#E5B85C] tracking-wider shrink-0">
                              {'◆'.repeat(Math.min(4, activeActionsRemaining))}
                              <span className="text-white/20">
                                {'◆'.repeat(
                                  Math.max(
                                    0,
                                    (activeCombatant.masterCombatantId && activeCombatant.companionKind !== 'eidolon' ? 2 : 3) -
                                      activeActionsRemaining
                                  )
                                )}
                              </span>
                            </span>
                          </div>
                          <div className="text-[10px] text-[#9CA3AF] font-mono tabular-nums truncate">
                            HP {activeCombatant.currentHp}/{activeCombatant.maxHp} · AC {activeCombatant.ac}
                            {activeCombatant.reactionAvailable ? ' · ↺' : ''}{activeCombatant.quickenedAction?' · +1 '+(liveQuickenedActions(activeCombatant.conditions)?.join('/')??'any action'):''}
                            {!activeCombatant.masterCombatantId && ` · HPt ${activeCombatant.heroPoints}`}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowAdjudicate((v) => !v)}
                          className={`w-8 h-8 rounded-md flex items-center justify-center border cursor-pointer ${
                            showAdjudicate
                              ? 'bg-[#D4A24C]/25 border-[#D4A24C]/60 text-[#E5B85C]'
                              : 'bg-white/5 hover:bg-white/10 border-white/10 text-[#B4BAC6]'
                          }`}
                          title="Adjudicate custom stunt or ruling"
                        >
                          <Gavel className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleEndTurn}
                          className="px-2.5 h-8 rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          End Turn
                        </button>
                      </div>
                    </div>

                    {(activeCombatant.hasReactiveStrike||activeCombatant.preparedAidForId||activeCombatant.conditions.some(c=>c.name==='Uplifting Overture'))&&<div className="flex flex-wrap items-center gap-1 text-xs">{activeCombatant.hasReactiveStrike&&<button type="button" className="border rounded px-2 py-1" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,reserveReactiveStrike:!c.reserveReactiveStrike}:c))}>Reactive Strike: {activeCombatant.reserveReactiveStrike?'reserved':'automatic'}</button>}{(activeCombatant.preparedAidForId||activeCombatant.conditions.some(c=>c.name==='Uplifting Overture'))&&<button type="button" className="border rounded px-2 py-1" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,reserveAid:!c.reserveAid}:c))}>Aid: {activeCombatant.reserveAid?'reserved':'automatic'}</button>}</div>}
                    {activeCombatant.conditions.some(c=>c.name==='Sickened'&&c.spellDC)&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-40" disabled={!canRetch(activeCombatant)} onClick={()=>retch(activeCombatant)}>Retch (1◆)</button>}
                    {activeCombatant.className?.toLowerCase()==='psychic'&&<div className="flex items-center gap-2 text-xs"><span>Psyche: {activeCombatant.psychicPsyche?.activeTurns?('unleashed ('+activeCombatant.psychicPsyche.activeTurns+' turns)'):activeCombatant.psychicPsyche?.recoveryTurns?('recovering ('+activeCombatant.psychicPsyche.recoveryTurns+' turns)'):'calm'}</span>{canUnleashPsyche(activeCombatant)&&<button type="button" className="border rounded px-2 py-1 text-[#E5B85C]" disabled={checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id} onClick={()=>{if(pilotBusyRef.current||!canUnleashPsyche(activeCombatant))return;setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?unleashPsyche(c):c));pushLog({actorName:activeCombatant.name,side:'pc',action:'Unleash Psyche',detail:'Psychic damage bonus active for two rounds.'});}}>Unleash Psyche (free)</button>}</div>}
                    {(()=>{const action=ownedPsycheAction(activeCombatant);if(!action||!canUsePsycheAction(activeCombatant,action))return null;const blocked=!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id;return action==='Restore the Mind'?<div className="flex flex-wrap items-center gap-1 text-xs"><span>Restore the Mind (select ally)</span>{(['heal','mental'] as const).map(mode=><button key={mode} type="button" disabled={blocked||!selectedTarget||!restoreMindEligible(activeCombatant,selectedTarget,tileMap)} className="border rounded px-2 py-1 disabled:opacity-35" onClick={()=>handlePsycheAction(action,mode)}>{mode==='heal'?'Heal '+(2+2*activeCombatant.level)+' HP':'+1 mental saves'} · 1◆</button>)}</div>:<button type="button" disabled={blocked} className="border rounded px-2 py-1 text-xs disabled:opacity-35" onClick={()=>handlePsycheAction(action)}>{action} (1◆)</button>;})()}
                    {beastkinOwner(activeCombatant)&&activeCombatant.beastkinForm&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-35" disabled={!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id} onClick={()=>{const form=activeCombatant.beastkinForm==='hybrid'?'humanoid':'hybrid';const plan=planBeastkinShape(combatants,activeCombatant.id,turnOwner!.id,form);if(!plan)return;setCombatants(prev=>planBeastkinShape(prev,activeCombatant.id,turnOwner!.id,form)??prev);pushLog({actorName:activeCombatant.name,side:'pc',action:'Change Shape',detail:'Assumes '+form+' form.'});}}>Change Shape: {activeCombatant.beastkinForm==='hybrid'?'Humanoid':'Hybrid'} · 1◆</button>}
                    {dragonbloodBreathSpec(activeCombatant)&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-35" disabled={!canDragonbloodBreath(activeCombatant,round)||!canPay(activeCombatant,2)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id||!selectedTarget} onClick={handleDragonbloodBreath}>Breath of the Dragon · {dragonbloodBreathSpec(activeCombatant)!.range} ft {dragonbloodBreathSpec(activeCombatant)!.shape} · 2◆ (aim at selected creature)</button>}
                    {canPsiBurst(activeCombatant,round)&&<div className="flex flex-wrap gap-1 items-center text-xs"><span>Psi Burst (select foe)</span>{(['bludgeoning','mental'] as const).map(mode=><button key={mode} type="button" className="border rounded px-2 py-1 disabled:opacity-35" disabled={!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id||!selectedTarget||selectedTarget.side==='pc'||selectedTarget.defeated||creatureDistanceFt(activeCombatant,selectedTarget)>30||checkCreatureLine(activeCombatant,selectedTarget,tileMap).blocked} onClick={()=>handlePsiBurst(mode)}>{mode==='mental'?'Mental (Will)':'Bludgeoning (Reflex)'} · 1◆</button>)}</div>}
                    {activeCombatant.quickTemperAvailable&&<button type="button" className="border rounded px-2 py-1 text-xs text-[#E5B85C]" onClick={()=>handleClassFeat(activeCombatant.feats!.find(f=>f.combatActionKey==='rage')!)}>Quick-Tempered: Rage (free)</button>}
                    {rageChoice?.actorId===activeCombatant.id&&(()=>{const instinct=[activeCombatant.playerSubclass,...(activeCombatant.playerSpecials??[])].join(' ');const elements=elementalRageChoices(activeCombatant),dragon=recordedDragonRageType(instinct);const choices: Array<{mode:'normal'|'spirit'|'dragon'|'elemental';type?:string;label:string}>=elements.length?elements.map(type=>({mode:'elemental' as const,type,label:type})):[{mode:'normal',label:'Weapon type'},...(/spirit instinct/i.test(instinct)?[{mode:'spirit' as const,label:'Spirit'}]:[]),...(dragon?[{mode:'dragon' as const,type:dragon,label:dragon}]:[])];return <div className="flex flex-wrap gap-1 text-xs">Choose Rage damage: {choices.flatMap(choice=>(canSecondWind(activeCombatant)?[false,true]:[false]).map(wind=><button key={choice.mode+(choice.type??'')+String(wind)} type="button" className="border rounded px-2 py-1" onClick={()=>startRage(choice.mode,choice.type,rageChoice.free,wind)}>{choice.label}{wind?' · Second Wind':''}</button>))}<button type="button" className="border rounded px-2 py-1" onClick={()=>setRageChoice(null)}>Cancel</button></div>;})()}
                    {activeCombatant.className?.toLowerCase()==='kineticist'&&<div className="flex gap-1 items-center text-xs"><span>Kinetic aura: {activeCombatant.kineticAuraActive?'active':'inactive'}</span><button type="button" className="border rounded px-2 py-1" disabled={!activeCombatant.kineticAuraActive&&!canPay(activeCombatant,1)} onClick={()=>{if(activeCombatant.kineticAuraActive){setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,kineticAuraActive:false}:c));}else setBlastChoice({actorId:activeCombatant.id,channel:true,targetId:selectedTarget?.side==='enemy'?selectedTarget.id:null});}}>{activeCombatant.kineticAuraActive?'Dismiss aura':'Channel Elements'}</button></div>}
                    {blastChoice?.actorId===activeCombatant.id&&<div className="flex flex-wrap items-center gap-1 text-xs text-[#86EFAC]">{blastChoice.channel?'Channel Elements (1◆)':'Elemental Blast'} {blastChoice.channel&&<button className="border rounded px-2 py-1" type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>{spendActions(activeCombatant.id,1);setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,kineticAuraActive:true}:c));setBlastChoice(null);}}>Activate only</button>}{blastChoice.targetId&&knownKineticElements([activeCombatant.playerSubclass??'',...(activeCombatant.playerSpecials??[])]).flatMap(el=>blastElements[el].types.flatMap(type=>(['melee','ranged'] as const).flatMap(mode=>(blastChoice.channel?[1] as const:[1,2] as const).map(cost=><button type="button" key={el+type+mode+cost} className="border rounded px-2 py-1" disabled={!canPay(activeCombatant,cost)} onClick={()=>castElementalBlast(el,type,mode,cost)}>{el} {type} {mode} {cost}◆</button>))))}<button type="button" className="px-2 py-1 rounded bg-white/10" onClick={()=>setBlastChoice(null)}>Cancel</button></div>}
                    {activeCombatant.stratagemMode==='pending'&&<div className="flex flex-wrap items-center gap-1 text-xs text-[#86EFAC]">Stratagem d20: {activeCombatant.devisedRoll}. Choose {(['attack','skill'] as const).map(mode=><button key={mode} type="button" className="px-2 py-1 border rounded" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,stratagemMode:mode}:c))}>{mode==='attack'?'Attack Stratagem':'Skill Stratagem'}</button>)}</div>}
                    {activeCombatant.stratagemMode==='attack'&&activeCombatant.devisedRoll!=null&&<button type="button" className="px-2 py-1 rounded border text-xs" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,stratagemUseInt:c.stratagemUseInt===false}:c))}>Stratagem {activeCombatant.devisedRoll} · {activeCombatant.stratagemUseInt===false?'normal attribute':'INT if eligible'} (toggle)</button>}
                    {activeCombatant.thaumaturgeImplement==='lantern'&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-40" disabled={!implementHeld(activeCombatant)||cannotAct(activeCombatant)||!!resolverPending||combatActionRestrictions(activeCombatant,{id:'class:lantern-toggle',traits:['concentrate']}).length>0||['Confused','Fleeing','Controlled','Raging'].some(n=>activeCombatant.conditions.some(c=>c.name===n))} onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,lanternLit:!c.lanternLit}:c))}>{activeCombatant.lanternLit?'Extinguish':'Light'} lantern (free)</button>}
                    {activeCombatant.thaumaturgeImplement==='chalice'&&<div className="flex flex-wrap gap-1 text-xs"><span>Chalice · {chaliceCanDrain(activeCombatant,round)?'full':'refilling'} · {selectedTarget?.side==='pc'?selectedTarget.name:'self'}</span>{(['sip','drain'] as const).map(mode=><button key={mode} type="button" className="border rounded px-2 py-1 disabled:opacity-40" disabled={!canPay(activeCombatant,1)||!implementHeld(activeCombatant)||activeCombatant.chaliceUsedRound===round||mode==='drain'&&!chaliceCanDrain(activeCombatant,round)||selectedTarget?.side==='pc'&&creatureDistanceFt(activeCombatant,selectedTarget)>5} onClick={()=>dispatchBoardTransaction(drinkChaliceRequest('board:chalice:'+(++pilotSequence.current),activeCombatant.id,selectedTarget?.side==='pc'?selectedTarget.id:activeCombatant.id,mode),boardStrikeGeometry())}>{mode==='sip'?'Sip':'Drain'} (1◆)</button>)}</div>}
                    {activeCombatant.thaumaturgeImplement==='wand'&&<div className="flex flex-wrap gap-1 text-xs"><span>Wand · {activeCombatant.thaumaturgeWandType??'attunement required'}</span>{[false,true].map(boost=><button key={String(boost)} type="button" className="border rounded px-2 py-1 disabled:opacity-40" disabled={!selectedTarget||selectedTarget.side!=='enemy'||!canPay(activeCombatant,2)||!implementHeld(activeCombatant)||!activeCombatant.thaumaturgeWandType||boost&&!wandBoostAvailable(activeCombatant,round)} onClick={()=>selectedTarget&&dispatchBoardTransaction(flingMagicRequest('board:wand:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,boost),boardStrikeGeometry())}>{boost?'Boosted':'Fling Magic'} (2◆)</button>)}</div>}
                    {activeCombatant.diverseLorePending&&<div className="flex flex-wrap gap-1 text-xs text-[#86EFAC]">Diverse Lore — free fact: {RECALL_QUESTIONS.map(q=><button key={q.key} type="button" className="px-2 py-1 rounded border" onClick={()=>setCombatants(prev=>chooseDiverseLore(prev,activeCombatant.id,q.key))}>{q.label}</button>)}</div>}
                    {activeCombatant.exploitPending&&<div className="flex flex-wrap gap-1 text-xs text-[#86EFAC]">Exploit Vulnerability: {activeCombatant.exploitPending.choices.map(choice=><button key={choice.mode+choice.type} type="button" className="px-2 py-1 rounded border" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?chooseExploit(c,choice):c))}>{choice.mode==='personal'?'Personal Antithesis':'Mortal Weakness: '+choice.type} {choice.amount}</button>)}</div>}
                    {activeCombatant.exploitedVulnerability&&<p className="text-xs text-[#86EFAC]">Exploited: {combatants.find(c=>c.id===activeCombatant.exploitedVulnerability?.targetId)?.name??'Creature'} · {activeCombatant.exploitedVulnerability.mode==='personal'?'Personal Antithesis':activeCombatant.exploitedVulnerability.type} {activeCombatant.exploitedVulnerability.amount}</p>}
                    {medicineChoice?.actorId===activeCombatant.id&&<div className="flex flex-wrap gap-1 items-center text-xs text-[#86EFAC]">Battle Medicine: choose DC {medicineChoices(activeCombatant.skillRanks?.medicine??0).map(t=><button key={t.dc} type="button" className="px-2 py-1 border rounded border-[#62C38E]" onClick={()=>handleClassFeat(medicineChoice.feat,t.dc)}>DC {t.dc} (+{t.bonus} HP)</button>)}{assuranceResult(activeCombatant,'medicine',activeCombatant.level,activeCombatant.skillRanks?.medicine??0)!==undefined&&medicineChoices(activeCombatant.skillRanks?.medicine??0).map(t=><button key={'assurance-'+t.dc} type="button" className="px-2 py-1 border rounded border-[#62C38E]" onClick={()=>handleClassFeat(medicineChoice.feat,t.dc,true)}>Assurance {assuranceResult(activeCombatant,'medicine',activeCombatant.level,activeCombatant.skillRanks?.medicine??0)} vs DC {t.dc}</button>)}<button type="button" className="px-2 py-1 rounded bg-white/10" onClick={()=>setMedicineChoice(null)}>Cancel</button></div>}
                    {hasCondition(activeCombatant,'Guidance')&&<button type="button" className="px-2 py-1 rounded border border-[#62C38E]/60 text-xs text-[#86EFAC]" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:hasCondition(c,'Guidance Armed')?removeCondition(c.conditions,'Guidance Armed'):addOrUpdateCondition(c.conditions,{name:'Guidance Armed',durationRounds:1})}:c))}>{hasCondition(activeCombatant,'Guidance Armed')?'Guidance armed — tap to cancel':'Use Guidance on next attack / maneuver'}</button>}
                    {activeCombatant.conditions.filter(c=>c.auraSustain&&c.sourceId===activeCombatant.id).map(effect=><button key={effect.name} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!canSustainAura(activeCombatant,effect.name)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending} onClick={()=>{if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active')return;sustainAura(activeCombatant,effect.name);}}>Sustain {effect.name.replace(' Aura','')} (+{effect.auraSustain!.expandFt} ft)</button>)}
                    {activeCombatant.focusSpells?.some(s=>s.name.toLowerCase()==='cackle')&&activeCombatant.conditions.filter(c=>c.auraSustain&&c.sourceId===activeCombatant.id&&c.sustainSourceKind==='spell'&&!!eligibleAuraSustain(activeCombatant,c.name,round)).map(effect=><button key={'cackle-aura:'+effect.name} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!!activeCombatant.hexCastThisTurn||(activeCombatant.focusPointsCurrent??0)<1} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      cackleAura(activeCombatant,effect.name,rollD20());
                    }}>Cackle · {effect.name} (free, 1 FP)</button>)}
                    {activeCombatant.witchPuppetWindow&&linkedCompanions.filter(c=>c.companionKind==='familiar'&&!c.defeated&&!c.commandedThisTurn).map(fam=><button key={'puppet:'+fam.id} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!!activeCombatant.hexCastThisTurn||(activeCombatant.focusPointsCurrent??0)<1} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      const natural=rollD20();const result=planFreeWitchHex(combatants,activeCombatant.id,turnOwner.id,'puppet',fam.id,undefined,natural);if(!result)return;
                      setCombatants(prev=>{const next=planFreeWitchHex(prev,activeCombatant.id,turnOwner.id,'puppet',fam.id,undefined,natural);return next?(next.disrupted?next.state:openWitchPatronTrigger(next.state,activeCombatant.id,round)):prev;});
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Patron’s Puppet',detail:result.disrupted?'Hex disrupted; Focus Point spent.':fam.name+' gains two minion actions.'});
                    }}>Patron’s Puppet · {fam.name} (free, 1 FP)</button>)}
                    {compiledSustainChoices(combatants,activeCombatant.id).map(choice=><button key={choice.key} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!turnOwner||!planLiveCompiledSustain(combatants,activeCombatant.id,turnOwner.id,choice)||checkpointBlocked||!!resolverPending||!!pendingReaction||!!pendingHeroReroll} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      if(!planLiveCompiledSustain(combatants,activeCombatant.id,turnOwner.id,choice))return;
                      setCombatants(prev=>planLiveCompiledSustain(prev,activeCombatant.id,turnOwner.id,choice)??prev);
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Sustain '+choice.name,detail:choice.recipientName+' remains affected.'});
                    }}>Sustain {choice.name} · {choice.recipientName} (1◆)</button>)}
                    {activeCombatant.focusSpells?.some(s=>s.name.toLowerCase()==='cackle')&&compiledSustainChoices(combatants,activeCombatant.id).map(choice=><button key={'cackle:'+choice.key} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!!activeCombatant.hexCastThisTurn||(activeCombatant.focusPointsCurrent??0)<1} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      const natural=rollD20(),result=planCompiledCackle(combatants,activeCombatant.id,turnOwner.id,choice,natural);if(!result)return;
                      setCombatants(prev=>{const next=planCompiledCackle(prev,activeCombatant.id,turnOwner.id,choice,natural);return next?(next.disrupted?next.state:openWitchPatronTrigger(next.state,activeCombatant.id,round)):prev;});
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Cackle',detail:result.disrupted?'Hex disrupted; Focus Point spent.':choice.recipientName+' remains affected.'});
                    }}>Cackle · {choice.name} (free, 1 FP)</button>)}
                    {dismissSustainChoices(combatants,activeCombatant.id).map(choice=><button key={choice.key} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!turnOwner||!planNativeEffectLifecycle(combatants,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId,'dismiss')||checkpointBlocked||!!resolverPending||!!pendingReaction||!!pendingHeroReroll} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      if(!planNativeEffectLifecycle(combatants,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId,'dismiss'))return;
                      setCombatants(prev=>planNativeEffectLifecycle(prev,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId,'dismiss')??prev);
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Dismiss '+choice.name,detail:'The selected effect ends.'});
                    }}>Dismiss {choice.name} · {choice.targetName} (1◆)</button>)}
                    {sustainConditionChoices(combatants,activeCombatant.id).map(choice=><React.Fragment key={choice.key}><button key={choice.key} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!turnOwner||!planSustainCondition(combatants,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId)||checkpointBlocked||!!resolverPending||!!pendingReaction||!!pendingHeroReroll} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      if(!planSustainCondition(combatants,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId))return;
                      setCombatants(prev=>{const next=planSustainCondition(prev,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId);return next?(choice.patronTrigger?openWitchPatronTrigger(next,activeCombatant.id,round):next):prev;});
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Sustain '+choice.name,detail:choice.targetName+' remains affected.'});
                    }}>Sustain {choice.name} · {choice.targetName}{choice.applicationId?' · '+choice.applicationId:''} (1◆)</button>
                    {choice.spell&&activeCombatant.focusSpells?.some(s=>s.name.toLowerCase()==='cackle')&&<button type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!!activeCombatant.hexCastThisTurn||(activeCombatant.focusPointsCurrent??0)<1} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      const natural=rollD20();const result=planFreeWitchHex(combatants,activeCombatant.id,turnOwner.id,'cackle',choice.targetId,choice.name,natural,choice.applicationId);if(!result)return;
                      setCombatants(prev=>{const next=planFreeWitchHex(prev,activeCombatant.id,turnOwner.id,'cackle',choice.targetId,choice.name,natural,choice.applicationId);return next?(next.disrupted?next.state:openWitchPatronTrigger(next.state,activeCombatant.id,round)):prev;});
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Cackle',detail:result.disrupted?'Hex disrupted; Focus Point spent.':choice.targetName+' remains affected by '+choice.name+'.'});
                    }}>Cackle · {choice.name} (free, 1 FP)</button>}</React.Fragment>)}
                    {activeCombatant.focusSpells?.some(s=>s.name.toLowerCase()==='cackle')&&combatants.filter(c=>summonSustainReady(c,activeCombatant.id)).map(comp=><button key={'cackle-summon:'+comp.id} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!!activeCombatant.hexCastThisTurn||(activeCombatant.focusPointsCurrent??0)<1} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      const natural=rollD20();const result=planFreeWitchHex(combatants,activeCombatant.id,turnOwner.id,'cackle',comp.id,undefined,natural);if(!result)return;
                      setCombatants(prev=>{const next=planFreeWitchHex(prev,activeCombatant.id,turnOwner.id,'cackle',comp.id,undefined,natural);return next?(next.disrupted?next.state:openWitchPatronTrigger(next.state,activeCombatant.id,round)):prev;});
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Cackle',detail:result.disrupted?'Hex disrupted; Focus Point spent.':comp.name+' remains summoned.'});
                    }}>Cackle · {comp.name} (free, 1 FP)</button>)}
                    {witchPatronChoices(combatants,activeCombatant.id,round,{concealedToEnemy:(fam,enemy)=>['concealed','hidden','undetected'].includes(getTargetVisibilityState(enemy,fam,encounter,tileMap,lightSources,darknessZones).state)}).map(choice=><button key={choice.benefit+choice.targetId+(choice.conditionIndex??'')} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C]" onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      if(!planWitchPatronBenefit(combatants,activeCombatant.id,turnOwner.id,round,choice.targetId,choice.benefit,choice.conditionIndex,{concealedToEnemy:(fam,enemy)=>['concealed','hidden','undetected'].includes(getTargetVisibilityState(enemy,fam,encounter,tileMap,lightSources,darknessZones).state)}))return;
                      setCombatants(prev=>planWitchPatronBenefit(prev,activeCombatant.id,turnOwner.id,round,choice.targetId,choice.benefit,choice.conditionIndex,{concealedToEnemy:(fam,enemy)=>['concealed','hidden','undetected'].includes(getTargetVisibilityState(enemy,fam,encounter,tileMap,lightSources,darknessZones).state)})??prev);
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Patron Familiar',detail:choice.benefit+' · '+choice.targetName});
                    }}>{choice.benefit==='luck-bonus'?'+1 AC':choice.benefit==='luck-penalty'?'−1 AC':choice.benefit==='flowing-script'?'Flanking familiar':choice.benefit==='restored-spirit'?'Temporary HP':choice.benefit==='stalking-night'?'Frighten 1':'Extend '+choice.conditionName} · {choice.targetName}</button>)}
                    {(activeSummary.persistentDamages.length > 0 || activeSummary.statBadges.length > 0) && (
                      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                        {activeSummary.persistentDamages.map((pd) => (
                          <PersistentDamageIcon key={pd.id} item={pd} compact />
                        ))}
                        {activeSummary.statBadges.map((sb) => (
                          <StatModifierIcon key={sb.id} item={sb} compact />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Slim Companion Switcher Strip (only when active hero has companions/eidolons) */}
              {turnOwner && linkedCompanions.length > 0 && !hasCondition(turnOwner, 'Dying') && (
                <div className="px-2 py-1 border-b border-white/10 bg-[#11141B] shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      setControlledUnitId(null);
                      setMoveMode('none');
                      centerCameraOn(turnOwner.x, turnOwner.y);
                    }}
                    className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCombatant.id === turnOwner.id
                        ? 'bg-[#D4A24C] text-[#11141B]'
                        : 'bg-[#1A1F2B] text-[#B4BAC6] border border-white/10'
                    }`}
                  >
                    {turnOwner.name.split(' ')[0]} ({ownerActionsRemaining}◆)
                  </button>
                  {linkedCompanions.map((comp) => {
                    const isSel = activeCombatant.id === comp.id;
                    const compActs = getEffectiveActions(comp);
                    const needsSustain = !!turnOwner&&summonSustainReady(comp,turnOwner.id);
                    const compLp = longPressProps(() => buildCombatantInspect(comp, false));
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        {...compLp}
                        onClick={() => {
                          setControlledUnitId(comp.id);
                          setMoveMode('none');
                          centerCameraOn(comp.x, comp.y);
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          isSel
                            ? 'bg-[#D4A24C] text-[#11141B]'
                            : needsSustain
                            ? 'bg-[#E26A66]/20 text-[#F3F4F6] border border-[#E26A66]/50'
                            : 'bg-[#1A1F2B] text-[#F3F4F6] border border-white/10'
                        }`}
                      >
                        {comp.name.split(' ')[0]} {comp.companionKind === 'eidolon' ? 'EID' : needsSustain ? '!Sus' : `${compActs}◆`}
                      </button>
                    );
                  })}
                  {linkedCompanions.some((c) => c.companionKind === 'eidolon') && !turnOwner.actTogetherUsedThisTurn && (
                    <button
                      type="button"
                      onClick={handleActTogether}
                      className="px-2 py-1 rounded bg-[#D4A24C]/20 text-[#E5B85C] text-[10px] font-semibold border border-[#D4A24C]/40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Act Together +1◆
                    </button>
                  )}
                  {linkedCompanions
                    .filter((c) => c.companionKind !== 'eidolon' && !c.commandedThisTurn)
                    .map((comp) => (
                      <button
                        key={`cmd-${comp.id}`}
                        type="button"
                        disabled={comp.isSummoned?(!turnOwner||!planSustainSummon(combatants,turnOwner.id,turnOwner.id,comp.id)):ownerActionsRemaining < 1}
                        onClick={() => handleCommandOrSustainMinion(comp)}
                        className="px-2 py-1 rounded bg-[#62C38E]/20 text-[#62C38E] text-[10px] font-semibold border border-[#62C38E]/40 whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
                      >
                        {comp.isSummoned ? 'Sustain' : 'Command'} {comp.name.split(' ')[0]}
                      </button>
                    ))}
                </div>
              )}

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
                        {/* TAB: Strikes */}
                        {actionTab === 'strikes' && (
                          <div className="space-y-1.5">
                            {activeCombatant.weapons.length === 0 && (
                              <p className="text-xs text-[#9CA3AF]">
                                {activeCombatant.companionKind === 'familiar'
                                  ? 'Familiars cannot make Strikes (use Move or Tactics).'
                                  : 'No weapons equipped on this unit.'}
                              </p>
                            )}
                            {lightningSwapAcquired(activeCombatant)&&activeCombatant.heldWeaponHands&&<div className="rounded-lg border border-[#D4A24C]/40 p-2 space-y-1">
                              <p className="text-xs font-semibold text-[#E5B85C]">Lightning Swap (1◆ · Flourish)</p>
                              <p className="text-[10px] text-[#9CA3AF]">Choose your final held equipment.</p>
                              <div className="flex flex-wrap gap-1">{lightningSwapChoices(activeCombatant).map(({selection,label})=><button key={JSON.stringify(selection)} type="button" className="text-xs rounded border border-white/20 px-2 py-2 disabled:opacity-40"
                                disabled={!canPay(activeCombatant,1)||activeCombatant.flourishUsed||planLightningSwap(storedCombatants,activeCombatant.id,selection,boardStrikeGeometry()).route!=='resolver'}
                                onClick={()=>dispatchBoardTransaction(lightningSwapRequest('board:lightning-swap:'+(++pilotSequence.current),activeCombatant.id,selection),boardStrikeGeometry())}>{label}</button>)}</div>
                            </div>}
                            {isThaumaturge(activeCombatant)&&activeCombatant.thaumaturgeImplement&&activeCombatant.thaumaturgeImplement!=='weapon'&&<button type="button" className="w-full text-xs border rounded px-2 py-2 disabled:opacity-40" disabled={!canPay(activeCombatant,1)||!implementHeld(activeCombatant)&&availableHands(activeCombatant)<1} onClick={()=>dispatchEquipment(activeCombatant,implementHeld(activeCombatant)?'basic:stow':'basic:draw',{kind:'implement'})}>{implementHeld(activeCombatant)?'Stow':'Draw'} {activeCombatant.thaumaturgeImplement} implement (1◆)</button>}
                            {activeCombatant.heldWeaponHands&&<p className="text-xs text-[#9CA3AF]">Hands free: {availableHands(activeCombatant)}/2 · Draw and stow equipment for 1 action.</p>}
                            <label className="flex items-center gap-2 text-xs text-[#9CA3AF]"><input type="checkbox" checked={nonlethalStrikes} onChange={e=>setNonlethalStrikes(e.target.checked)}/>Nonlethal attacks (−2 with a weapon that lacks the nonlethal trait)</label>
                            {activeCombatant.weapons.filter(w=>!w.requiresBeastkinHybrid||activeCombatant.beastkinForm==='hybrid').filter(w=>!w.bestialRageAttack||hasCondition(activeCombatant,'Raging')).filter(w=>!w.requiresStance||activeClassStance(activeCombatant)===w.requiresStance).map((w) => {
                              const lethality = nonlethalStrikes!==nativeNonlethal(w)?{nonlethal:nonlethalStrikes}:undefined;
                              const atkInfo = getEffectiveAttackBonus(activeCombatant, w, selectedTarget,undefined,{weaponHistoryTurnId:weaponTurnId(activeCombatant,turnOwner?.id,round),nonlethal:lethality?.nonlethal});
                              const needsReload = w.reload > 0 && w.loaded === false;
                              const held=weaponHeld(activeCombatant,w);const ready=weaponReady(activeCombatant,w);
                              const grip=activeCombatant.heldWeaponHands?.[w.id],gripTraits=weaponGripTraits(w);
                              const gripAction=grip===1?'basic:grip-two':gripTraits.fatalAim?'basic:grip-one':'basic:release-grip';
                              const wLp = longPressProps(() =>
                                buildWeaponInspect(w, atkInfo.bonus, atkInfo.breakdown)
                              );
                              return (
                                <div key={w.id} className="flex gap-1.5">
                                  <button
                                    type="button"
                                    {...wLp}
                                    disabled={!canPay(activeCombatant,1,'strike')||activeCombatant.finisherUsed || !selectedTarget || selectedTarget.side !== 'enemy' || needsReload||!ready||!!stanceStrikeProblem(activeCombatant,w)}
                                    onClick={() => selectedTarget && executeStrike(activeCombatant, selectedTarget, w, lethality)}
                                    className="flex-1 text-left px-2.5 py-2 min-h-[44px] rounded-lg bg-[#11141B] hover:bg-white/5 disabled:opacity-45 border border-white/10 text-xs flex items-center justify-between gap-2 cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-semibold text-[#F3F4F6] truncate">{w.name} (1◆) {!held?' · Stowed':!ready?' · Needs free hand':''}</div>
                                      <div className="text-[10px] text-[#9CA3AF] truncate">
                                        {w.damageDice}d{effectiveShieldWeapon(activeCombatant,w).damageDie}
                                        {w.damageBonus >= 0 ? `+${w.damageBonus}` : w.damageBonus} {w.damageType}
                                        {w.isRanged ? ` · ${w.rangeIncrementFt ?? 30}ft` : ''}
                                      </div>
                                    </div>
                                    <span className="font-mono font-bold text-[#E5B85C] tabular-nums shrink-0">
                                      {formatMod(atkInfo.bonus)}
                                    </span>
                                  </button>
                                  {activeCombatant.heldWeaponHands&&weaponHands(w)>0&&!isShieldAttachment(w)&&<button type="button" disabled={!canPay(activeCombatant,1)||!held&&availableHands(activeCombatant)<weaponHands(w)} onClick={()=>changeHeldEquipment(w,!held)} className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40">{held?'Stow':'Draw'} (1◆)</button>}
                                  {held&&(grip===1||grip===2)&&weaponHands(w)===1&&(gripTraits.twoHand||gripTraits.fatalAim)&&<button type="button" disabled={gripAction!=='basic:release-grip'&&!canPay(activeCombatant,1)||grip===1&&availableHands(activeCombatant)<1||cannotAct(activeCombatant)||hasCondition(activeCombatant,'Restrained')} onClick={()=>{
                                    if(!dispatchEquipment(activeCombatant,gripAction,{kind:'weapon',weaponId:w.id}))pushLog({actorName:activeCombatant.name,side:'pc',action:'Grip unavailable',detail:'Unsupported reaction window; no action spent.'});
                                  }} className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40">{grip===1?'1H → 2H (1◆)':gripTraits.fatalAim?'2H → 1H (1◆)':'2H → 1H (free)'}</button>}
                                  {!held&&hasActionGrant(activeCombatant,QUICK_DRAW)&&(
                                    <button type="button" className="px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40"
                                      disabled={!selectedTarget||!canPay(activeCombatant,1)||quickDrawIssues(storedCombatants,activeCombatant.id,selectedTarget.id,w.id,boardStrikeGeometry()).length>0}
                                      onClick={()=>selectedTarget&&dispatchBoardTransaction(quickDrawRequest('board:quick-draw:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,w.id),boardStrikeGeometry())}>Quick Draw (1◆)</button>
                                  )}
                                  {needsReload&&w.reload===1&&hasActionGrant(activeCombatant,RUNNING_RELOAD)&&(
                                    <div className="flex flex-col gap-1">
                                      {(['stride','step'] as const).map(mode=><button key={mode} type="button" className="px-2 py-1 border border-[#D4A24C]/60 rounded text-[10px] disabled:opacity-40"
                                        disabled={!canPay(activeCombatant,1)||!canReloadWeapon(activeCombatant,w)||!boardStrikeGeometry().strike}
                                        onClick={()=>{setReloadMoveChoice({actorId:activeCombatant.id,weaponId:w.id});setMoveMode(mode==='stride'?'running_reload_stride':'running_reload_step');}}>Reload + {mode}</button>)}
                                    </div>
                                  )}
                                  {needsReload&&w.group==='crossbow'&&w.reload===1&&hasCrossbowAce(activeCombatant)&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,CROSSBOW_ACE_COVER,{kind:'weapon',weaponId:w.id},boardStrikeGeometry()).route!=='resolver'} onClick={()=>dispatchEquipment(activeCombatant,CROSSBOW_ACE_COVER,{kind:'weapon',weaponId:w.id})}>Crossbow Ace: Cover + Reload (1◆)</button>}
                                  {needsReload&&w.group==='crossbow'&&w.reload===1&&hasCrossbowAce(activeCombatant)&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!selectedTarget||!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,CROSSBOW_ACE_DIVERSION,{kind:'weapon',weaponId:w.id,diversionTargetId:selectedTarget.id},boardStrikeGeometry()).route!=='resolver'} onClick={()=>selectedTarget&&dispatchEquipment(activeCombatant,CROSSBOW_ACE_DIVERSION,{kind:'weapon',weaponId:w.id,diversionTargetId:selectedTarget.id})}>Crossbow Ace: Distract + Reload (1◆)</button>}
                                  {needsReload && (
                                    <button
                                      type="button"
                                      disabled={!canPay(activeCombatant,w.reload)||!canReloadWeapon(activeCombatant,w)}
                                      onClick={() => {
                                        if(!canReloadWeapon(activeCombatant,w)||!canPay(activeCombatant,w.reload))return;
                                        if(dispatchEquipment(activeCombatant,'basic:reload',{kind:'weapon',weaponId:w.id}))return;
                                        spendActions(activeCombatant.id,w.reload);
                                        triggerReactiveStrikes(activeCombatant,activeCombatant,'Reload','manipulate');
                                        if(hasCondition(activeCombatant,'Grabbed')&&rollD20()<5)return;
                                        setCombatants((prev) =>
                                          prev.map((c) =>
                                            c.id === activeCombatant.id
                                              ? { ...c, weapons: c.weapons.map((wp) => (wp.id === w.id ? { ...wp, loaded: true } : wp)) }
                                              : c
                                          )
                                        );
                                        pushLog({ actorName: activeCombatant.name, side: 'pc', action: `Reload (${w.reload}◆)`, detail: `Reloaded ${w.name}.` });
                                      }}
                                      className="px-3 min-h-[44px] rounded-lg bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                                    >
                                      Reload ({w.reload}◆)
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                            {activeCombatant.shield&&activeCombatant.heldWeaponHands&&<button type="button" disabled={!canPay(activeCombatant,1)||!activeCombatant.shieldHeld&&availableHands(activeCombatant)<1} onClick={()=>changeHeldEquipment(null,!activeCombatant.shieldHeld)} className="w-full text-xs border rounded px-2 py-2 disabled:opacity-40">{activeCombatant.shieldHeld?'Stow':'Draw'} {activeCombatant.shield.name} (1◆)</button>}
                            {activeCombatant.shield && (
                              <button
                                type="button"
                                {...longPressProps(() => ({
                                  title: `Raise ${activeCombatant.shield!.name} (1◆)`,
                                  subtitle: 'Defensive Shield Action',
                                  badge: `+${activeCombatant.shield!.acBonus} AC`,
                                  accent: 'blue',
                                  stats: [
                                    { label: 'Circ. Bonus', value: `+${activeCombatant.shield!.acBonus} AC` },
                                    { label: 'Hardness', value: `${effectiveShieldHardness(activeCombatant)}` },
                                    { label: 'Shield HP', value: `${activeCombatant.shield!.currentHp}/${activeCombatant.shield!.maxHp}` },
                                  ],
                                  sections: [
                                    {
                                      heading: 'PF2e Rule',
                                      body: 'Gain the shield’s circumstance bonus to AC until the start of your next turn and enable your Shield Block ↺ reaction.',
                                    },
                                  ],
                                }))}
                                disabled={!canRaiseShield}
                                onClick={raiseShield}
                                className="w-full px-2.5 py-2 min-h-[42px] rounded-lg bg-[#11141B] hover:bg-white/5 disabled:opacity-45 border border-white/10 text-xs flex items-center justify-between cursor-pointer"
                              >
                                <span className="inline-flex items-center gap-1.5 text-[#F3F4F6] font-medium truncate">
                                  <Shield className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" /> Raise {activeCombatant.shield.name} (1◆)
                                </span>
                                <span className="text-[#E5B85C] font-mono shrink-0">+{activeCombatant.shield.acBonus} AC</span>
                              </button>
                            )}
                          </div>
                        )}

                        {/* TAB: Movement */}
                        {actionTab === 'move' && (
                          <div className="grid grid-cols-3 sm:grid-cols-2 gap-1.5">
                            {movementActions.filter(m=>hasCondition(activeCombatant,'Prone')?m.mode==='crawl':m.mode!=='crawl'&&(m.mode!=='quick_jump'||quickJumpAvailable(activeCombatant))&&(m.mode!=='leap'||horizontalLeapDistance(activeCombatant)>0)).map((m) => (
                              <button
                                key={m.mode}
                                type="button"
                                {...longPressProps(() => ({
                                  title: `${m.label} (1◆)`,
                                  subtitle: 'Movement Action',
                                  badge: m.shortDesc,
                                  accent: 'green',
                                  sections: [{ heading: 'PF2e Movement Rule', body: m.rules }],
                                }))}
                                disabled={!canPay(activeCombatant,1,m.mode)}
                                onClick={() => setMoveMode(moveMode === m.mode&&!moveAssurance ? 'none' : m.mode)}
                                className={`px-2 py-2 min-h-[44px] rounded-lg text-left border text-xs cursor-pointer ${
                                  moveMode === m.mode&&!moveAssurance
                                    ? 'bg-[#62C38E]/20 border-[#62C38E] text-[#F3F4F6]'
                                    : 'bg-[#11141B] border-white/10 text-[#F3F4F6]'
                                }`}
                              >
                                <div className="font-semibold leading-tight truncate">{m.label}</div>
                                <div className="text-[10px] text-[#9CA3AF] truncate">{m.shortDesc}</div>
                              </button>
                            ))}
                            {!hasCondition(activeCombatant,'Prone')&&(['climb','tumble','quick_jump'] as const).map(mode=>{
                              const skill=mode==='tumble'?'acrobatics':'athletics';
                              if(mode==='quick_jump'&&!quickJumpAvailable(activeCombatant))return null;
                              const fixed=assuranceResult(activeCombatant,skill,activeCombatant.level,activeCombatant.skillRanks?.[skill]??0);
                              if(fixed===undefined)return null;
                              const chosen=moveAssurance?.actorId===activeCombatant.id&&moveAssurance.mode===mode&&moveMode===mode;
                              return <button key={'assurance-'+mode} type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>{if(chosen){setMoveMode('none');return;}setMoveModeRaw(mode);setMoveAssurance({actorId:activeCombatant.id,mode});}} className={`px-2 py-2 min-h-[44px] rounded-lg text-left border text-xs disabled:opacity-40 ${chosen?'bg-[#62C38E]/20 border-[#62C38E]':'bg-[#D4A24C]/10 border-[#D4A24C]/50'}`}><div className="font-semibold">{mode==='climb'?'Climb':mode==='tumble'?'Tumble':'Quick Jump'} Assurance</div><div className="text-[10px] text-[#E5B85C]">{skill} · {fixed}</div></button>;
                            })}
                            {hasCondition(activeCombatant, 'Prone') ? (
                              <button
                                type="button"
                                {...longPressProps(() => ({
                                  title: 'Stand Up (1◆)',
                                  subtitle: 'Move Action',
                                  accent: 'gold',
                                  sections: [{ heading: 'PF2e Rule', body: 'Remove Prone if your space is not occupied by another non-Tiny creature. Crawl or Shove to clear your space first. Triggers Reactive Strike from foes within reach.' }],
                                }))}
                                disabled={!canStand}
                                onClick={stand}
                                className="px-2 py-2 min-h-[44px] rounded-lg bg-[#D4A24C]/20 border border-[#D4A24C]/50 text-xs font-semibold text-[#E5B85C] cursor-pointer"
                              >
                                Stand (1◆)
                              </button>
                            ) : (
                              <button
                                type="button"
                                {...longPressProps(() => ({
                                  title: 'Take Cover (1◆)',
                                  subtitle: 'Defensive Action',
                                  badge: '+2/+4 AC',
                                  accent: 'blue',
                                  sections: [{ heading: 'PF2e Rule', body: 'Take Cover raises standard cover to greater cover (+4 circumstance to AC, Reflex and Stealth), or gives +2 when you have no cover (or +4 against ranged attacks while prone). Lasts until you move, attack, become unconscious, or end it.' }],
                                }))}
                                disabled={activeActionsRemaining < 1}
                                onClick={() => {
                                  spendActions(activeCombatant.id, 1);
                                  setCombatants((prev) =>
                                    prev.map((c) =>
                                      c.id === activeCombatant.id
                                        ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Taking Cover' }) }
                                        : c
                                    )
                                  );
                                  pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Take Cover (1◆)', detail: 'Taking Cover: +4 behind standard cover (or prone vs ranged), otherwise +2.' });
                                }}
                                className="px-2 py-2 min-h-[44px] rounded-lg bg-[#11141B] border border-white/10 text-left text-xs text-[#F3F4F6] cursor-pointer"
                              >
                                <div className="font-semibold leading-tight truncate">Cover</div>
                                <div className="text-[10px] text-[#9CA3AF]">+2/+4 AC</div>
                              </button>
                            )}
                          </div>
                        )}

                        {/* TAB: Class Feats */}
                        {actionTab === 'feats' && (
                          <div className="space-y-1.5">
                            <AlchemistOracleActions
                              actor={activeCombatant}
                              actionsRemaining={activeActionsRemaining}
                              hasTarget={Boolean(selectedTarget && !selectedTarget.defeated)}
                              onQuickAlchemy={handleQuickAlchemy}
                              onQuickBomber={handleQuickBomber}
                              onVialHeal={handleVialHeal}
                              onImproviseAdmixture={handleImproviseAdmixture}
                              onNudgeTheScales={handleNudgeTheScales}
                              onWhispersOfWeakness={handleWhispersOfWeakness}
                            />
                            <ArchetypeItemCounters
                              daily={activeCombatant.daily}
                              onUse={(key, label) => {
                                setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, daily: spendArchetypeItem(c.daily, key) } : c)));
                                pushLog({ actorName: activeCombatant.name, side: 'pc', action: label, detail: `Used one of today's ${label.toLowerCase()}. Resolve its effect with Adjudicate.` });
                              }}
                            />
                            {(activeCombatant.daily?.preparedTactics ?? []).map((name) => {
                              const tactic = lookupTactic(name);
                              const cost = tactic && /^[123]$/.test(tactic.a) ? Number(tactic.a) : tactic?.a === 'f' ? 0 : 1;
                              return (
                                <div key={`tactic-${name}`} className="flex items-stretch gap-1">
                                  <button
                                    type="button"
                                    {...longPressProps(() => ({
                                      title: name,
                                      subtitle: `Tactic${tactic?.t.length ? ` · ${tactic.t.join(', ')}` : ''}`,
                                      badge: tactic ? (tactic.a === 'f' ? 'Free' : tactic.a === 'r' ? 'Reaction' : `${tactic.a}◆`) : undefined,
                                      accent: 'blue',
                                      sections: [{ heading: 'Rules', body: tactic?.d ?? 'Prepared tactic.' }],
                                    }))}
                                    disabled={activeActionsRemaining < cost}
                                    onClick={() => {
                                      if (cost > 0) spendActions(activeCombatant.id, cost);
                                      pushLog({
                                        actorName: activeCombatant.name,
                                        side: 'pc',
                                        action: `${name}${cost ? ` (${cost}◆)` : ''}`,
                                        detail: `Tactic signalled. ${(tactic?.d ?? '').slice(0, 220)}`,
                                      });
                                    }}
                                    className="flex-1 min-w-0 text-left px-2.5 py-2 min-h-[42px] rounded-lg bg-[#11141B] hover:bg-white/5 border border-[#7C8CF0]/35 text-xs cursor-pointer disabled:opacity-40"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-[#F3F4F6] truncate">{name}</span>
                                      <span className="font-mono text-[#9DB4FF] shrink-0">{tactic?.a ?? ''} · tactic</span>
                                    </div>
                                    <div className="text-[10px] text-[#9CA3AF] truncate mt-0.5">{tactic?.d ?? ''}</div>
                                  </button>
                                </div>
                              );
                            })}
                            {activeFeats.length > 5 && (
                              <CombatActionFilter
                                query={actionQuery}
                                onChange={setActionQuery}
                                actionKeys={['1', '2', '3', 'f']}
                                shown={visibleFeats.length}
                                total={activeFeats.length}
                                placeholder="Search feats & abilities"
                              />
                            )}
                            {activeFeats.length === 0 ? (
                              activeCombatant.daily?.vials || activeCombatant.daily?.archetypeItems?.length || activeCombatant.daily?.preparedTactics?.length ? null : <p className="text-xs text-[#9CA3AF]">
                                No active combat feats bound yet. Hold any action to inspect or use Adjudicate (gavel icon).
                              </p>
                            ) : visibleFeats.length === 0 ? (
                              <p className="text-xs text-[#9CA3AF]">No feats match these filters.</p>
                            ) : (
                              visibleFeats.map((ft) => (
                                <div key={ft.id} className="flex items-stretch gap-1">
                                  <button
                                    type="button"
                                    {...longPressProps(() => buildFeatInspect(ft))}
                                    onClick={() => handleClassFeat(ft)}
                                    className="flex-1 min-w-0 text-left px-2.5 py-2 min-h-[42px] rounded-lg bg-[#11141B] hover:bg-white/5 border border-white/10 text-xs cursor-pointer"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-[#F3F4F6] truncate">{ft.name}</span>
                                      <span className="font-mono text-[#E5B85C] shrink-0">{ft.actions}</span>
                                    </div>
                                    <div className="text-[10px] text-[#9CA3AF] truncate mt-0.5">{ft.summary}</div>
                                  </button>
                                  <PinButton pinned={pinnedSet.has(`feat:${ft.name}`)} onToggle={() => togglePin(`feat:${ft.name}`)} />
                                </div>
                              ))
                            )}
                          </div>
                        )}

                        {/* TAB: Spells & Focus (Compact 1-row cards; hold any spell for full description!) */}
                        {actionTab === 'spells' && (
                          <div className="space-y-1.5">
                            {spellstrikeTarget?.actorId===activeCombatant.id&&<div className="flex justify-between items-center bg-[#243024] rounded p-2 text-xs text-[#86EFAC]">Choose a spell attack for Spellstrike (2◆)<button type="button" className="px-2 py-1 bg-white/10 rounded" onClick={()=>setSpellstrikeTarget(null)}>Cancel</button></div>}
                            {castOptions.length > 5 && (
                              <CombatActionFilter
                                query={actionQuery}
                                onChange={setActionQuery}
                                actionKeys={['1', '2', '3', 'r', 'v']}
                                ranks={spellRanksPresent}
                                shown={visibleCasts.length}
                                total={castOptions.length}
                                placeholder="Search spells"
                              />
                            )}
                            {(activeCombatant.spellcasters ?? []).some((sc) => sc.castingType !== 'innate' && Object.keys(sc.slotsMax ?? {}).length > 0) && (
                              <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-[#9CA3AF]">
                                {(activeCombatant.spellcasters ?? []).map((sc, i) =>
                                  sc.castingType === 'innate' ? null : (
                                    <span key={i} className="inline-flex items-center gap-1">
                                      <span className="text-[#B4BAC6]">{sc.castingType === 'prepared' ? 'Prepared' : 'Spontaneous'}:</span>
                                      {slotSummary(sc).map((r) => (
                                        <span key={r.rank} className={`tabular-nums ${r.free === 0 ? 'text-[#6B7280] line-through' : ''}`}>
                                          R{r.rank} {r.free}/{r.max}
                                        </span>
                                      ))}
                                    </span>
                                  )
                                )}
                                {(activeCombatant.focusPointsMax ?? 0) > 0 && (
                                  <span className="tabular-nums">Focus {activeCombatant.focusPointsCurrent ?? 0}/{activeCombatant.focusPointsMax}</span>
                                )}
                                {activeCombatant.daily?.staff && (
                                  <span className="tabular-nums">
                                    {activeCombatant.daily.staff.name}: {activeCombatant.daily.staff.charges}/{activeCombatant.daily.staff.maxCharges} charges
                                  </span>
                                )}
                              </div>
                            )}
                            {castOptions.length === 0 ? (
                              <p className="text-xs text-[#9CA3AF]">No spells prepared or known for this character.</p>
                            ) : visibleCasts.length === 0 ? (
                              <p className="text-xs text-[#9CA3AF]">No spells match these filters.</p>
                            ) : (
                              visibleCasts.filter(opt=>!spellstrikeTarget||eligibleSpellstrike(opt)).map((opt) => {
                                const chosenRank = castRankChoice[opt.key] ?? opt.defaultRank ?? undefined;
                                const sp=chosenRank!==undefined&&chosenRank!==opt.spell.rank?heightenSpell(opt.spell,chosenRank):opt.spell;
                                const isVar=sp.actions==='variable';
                                const castCosts=availableCastCosts(sp,activeCombatant.level);
                                const spLp = longPressProps(() => buildSpellInspect(sp));
                                const chosen = opt.ranks.find((r) => r.rank === chosenRank);
                                const canCast = opt.ranks.length ? (chosen?.free ?? 0) > 0 : opt.usable;
                                const badge =
                                  opt.bondedRecall ? `R${opt.defaultRank} · ${activeCombatant.daily?.arcaneBond?.familiarId?'Drain Familiar':'Drain Bonded Item'}` :
                                  opt.psiAmp ? `Amp · ${opt.remaining} FP` : opt.kind === 'cantrip'
                                    ? 'C'
                                    : opt.kind === 'focus'
                                    ? 'Focus'
                                    : opt.kind === 'innate'
                                    ? (opt.remaining===Infinity?'Innate · manual uses':`Innate · ${opt.remaining} left`)
                                    : opt.kind === 'staff'
                                    ? `Staff${opt.staffCost ? ` · ${opt.staffCost} ch` : ''}`
                                    : opt.kind === 'prepared'
                                    ? `R${opt.defaultRank} · ${opt.remaining}/${opt.prepared} ${opt.preparedPool === 'divine-font' ? 'font' : opt.preparedPool === 'curriculum' ? 'curriculum' : 'prep'}`
                                    : `R${chosenRank} · ${chosen?.free ?? 0} slot${(chosen?.free ?? 0) === 1 ? '' : 's'}`;
                                const isPending = pendingSpellCast?.spell.name === sp.name;
                                return (
                                  <div
                                    key={opt.key}
                                    {...spLp}
                                    className={`px-2 py-1.5 rounded-lg bg-[#11141B] border border-white/10 text-xs flex items-center justify-between gap-1.5 ${
                                      opt.usable ? '' : 'opacity-50'
                                    }`}
                                  >
                                    <PinButton pinned={pinnedSet.has(`spell:${sp.name}`)} onToggle={() => togglePin(`spell:${sp.name}`)} />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-semibold text-[#F3F4F6] truncate">{sp.name}</span>
                                        {sp.manualOnly && <span className="text-[10px] text-[#E5B85C]">Manual</span>}
                                        {opt.isSignature && <span className="text-[10px] text-[#E5B85C]" title="Signature spell">✦</span>}
                                        <span className="text-[10px] font-mono text-[#E5B85C] shrink-0">{badge}</span>
                                      </div>
                                      <div className="text-[10px] text-[#9CA3AF] truncate">{sp.description}</div>
                                    </div>
                                    {opt.ranks.length > 1 && (
                                      <select
                                        value={chosenRank}
                                        onClick={(e) => e.stopPropagation()}
                                        onChange={(e) => setCastRankChoice((prev) => ({ ...prev, [opt.key]: Number(e.target.value) }))}
                                        title="Cast from a higher slot to heighten"
                                        className="px-1 py-1 min-h-[32px] rounded bg-[#1A1F2B] border border-white/15 text-[10px] text-[#F3F4F6] shrink-0"
                                      >
                                        {opt.ranks.map((r) => (
                                          <option key={r.rank} value={r.rank} disabled={r.free === 0}>
                                            R{r.rank} ({r.free})
                                          </option>
                                        ))}
                                      </select>
                                    )}
                                    {!spellstrikeTarget&&supportsLingeringComposition(sp)&&castOptions.some(o=>o.kind==='focus'&&o.spell.name.toLowerCase()==='lingering composition'&&o.usable)&&(
                                      <button type="button" disabled={!canCast||!canPay(activeCombatant,1)||activeCombatant.compositionUsedThisTurn||reachSpellActive} className="px-2 py-1 text-[10px] rounded border border-[#E5B85C] text-[#E5B85C] disabled:opacity-35" onClick={()=>{castChoiceRef.current={actorId:activeCombatant.id,optionKey:opt.key,rank:opt.spell.rank};executeSpellCast(opt.spell,1,null,null,{lingering:true});}}>Lingering + Cast</button>
                                    )}
                                    {isVar ? (
                                      <div className="flex items-center gap-1 shrink-0">
                                        {!castCosts.length&&<span className="text-[10px] text-[#E5B85C]">Variant unavailable</span>}
                                        {castCosts.map((a) => (
                                          <button
                                            key={a}
                                            type="button"
                                            disabled={!canPay(activeCombatant,a) || !canCast}
                                            onClick={() => initiateSpellCast(opt, a, chosenRank)}
                                            className={`px-2 py-1.5 min-h-[34px] rounded text-[11px] font-semibold disabled:opacity-35 cursor-pointer ${
                                              isPending && pendingSpellCast?.actionCost === a
                                                ? 'bg-[#F5C563] text-[#11141B]'
                                                : 'bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#E5B85C]'
                                            }`}
                                          >
                                            {a}◆
                                          </button>
                                        ))}
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={!canPay(activeCombatant,spellstrikeTarget?2:typeof sp.actions === 'number'?sp.actions:sp.actions==='reaction'||sp.actions==='free'?0:2) || !canCast}
                                        onClick={() => initiateSpellCast(opt, undefined, chosenRank)}
                                        className={`px-2.5 py-1.5 min-h-[34px] rounded text-[11px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-35 cursor-pointer ${
                                          isPending
                                            ? 'bg-[#F5C563] text-[#11141B]'
                                            : 'bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#E5B85C]'
                                        }`}
                                      >
                                        {spellstrikeTarget?'Channel 2◆':sp.manualOnly ? (typeof sp.actions === 'number' ? `Manual ${sp.actions}◆` : 'Rules') : isPending ? 'Target…' : `Cast ${sp.actions}◆`}
                                      </button>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}

                        {/* TAB: Tactics, Secret Checks & Consumables */}
                        {actionTab === 'tactics' && (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-1.5">
                              {(
                                [
                                  {
                                    key: 'recall',
                                    label: (() => {
                                      if (!selectedTarget || selectedTarget.side !== 'enemy') return 'Recall (1◆)';
                                      const tIntel = getEnemyKnowledge(selectedTarget);
                                      if (tIntel.rkFailedPcIds.includes(activeCombatant.id)) return 'Recall (Locked)';
                                      const esc = getRecallEscalationInfo(tIntel);
                                      if (esc.exhausted) return 'Recall (Maxed)';
                                      return esc.adjustment > 0 ? `Recall (+${esc.adjustment} DC)` : 'Recall (1◆)';
                                    })(),
                                    needsEnemy: true,
                                    secret: true,
                                    onClick: () => handleSecretCombatCheck('recall'),
                                  },
                                  { key: 'hide', label: 'Hide (Secret)', needsEnemy: false, secret: true, onClick: () => handleSecretCombatCheck('hide') },
                                  { key: 'seek', label: 'Seek (Secret)', needsEnemy: false, secret: false, onClick: () => handleSecretCombatCheck('seek') },
                                  {
                                    key: 'demoralize',
                                    label:
                                      selectedTarget?.side === 'enemy' && activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id)
                                        ? 'Demoralize (Imm.)'
                                        : 'Demoralize (1◆)',
                                    needsEnemy: true,
                                    secret: false,
                                    onClick: () => handleTacticalSkill('demoralize'),
                                  },
                                  { key: 'trip', label: 'Trip (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('trip') },
                                  { key: 'shove', label: 'Shove (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('shove') },
                                  { key: 'reposition', label:'Reposition (1◆)',needsEnemy:false,secret:false,onClick:()=>handleTacticalSkill('reposition') },
                                  { key: 'grapple', label: 'Grapple (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('grapple') },
                                  { key: 'disarm', label: 'Disarm (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('disarm') },
                                  { key: 'feint', label: 'Feint (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('feint') },
                                  ...(ownsOverextendingFeint(activeCombatant)?[{key:'overextending_feint' as const,label:'Overextending Feint (1◆)',needsEnemy:true,secret:false,onClick:()=>handleTacticalSkill('feint',undefined,true)}]:[]),
                                  { key: 'aid', label: 'Aid Ally (1◆)', needsEnemy: false, secret: false, onClick: () => handleTacticalSkill('aid') },
                                  { key: 'take_cover', label: 'Take Cover (1◆)', needsEnemy: false, secret: false, onClick: () => handleTacticalSkill('take_cover') },
                                  ...(hasCondition(activeCombatant, 'Grabbed') ||
                                  hasCondition(activeCombatant, 'Restrained') ||
                                  hasCondition(activeCombatant, 'Immobilized')
                                    ? [{ key: 'escape' as const, label: 'Escape (1◆)', needsEnemy: false, secret: false, onClick: () => handleTacticalSkill('escape') }]
                                    : []),
                                  ...(hasCondition(activeCombatant, 'Disarmed')
                                    ? [{ key: 'regrip' as const, label: 'Regrip (1◆)', needsEnemy: false, secret: false, onClick: () => handleTacticalSkill('regrip') }]
                                    : []),
                                ] as const
                              ).map((act) => {
                                const info = tacticalSkillInfos[act.key];
                                const recallBlocked =
                                  act.key === 'recall' &&
                                  selectedTarget?.side === 'enemy' &&
                                  (getRecallEscalationInfo(getEnemyKnowledge(selectedTarget)).exhausted ||
                                    getEnemyKnowledge(selectedTarget).rkFailedPcIds.includes(activeCombatant.id));
                                const demoralizeImmune =
                                  act.key === 'demoralize' &&
                                  selectedTarget?.side === 'enemy' &&
                                  Boolean(activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id));
                                return (
                                  <button
                                    key={act.key}
                                    type="button"
                                    {...longPressProps(() => ({
                                      title: info.title,
                                      subtitle: info.subtitle,
                                      accent: act.secret ? 'gold' : 'purple',
                                      sections: [{ heading: 'PF2e Tactical Action', body: info.body }],
                                    }))}
                                    disabled={
                                      activeActionsRemaining < 1 ||
                                      recallBlocked ||
                                      demoralizeImmune ||
                                      (act.needsEnemy && (!selectedTarget || selectedTarget.side !== 'enemy'))
                                    }
                                    onClick={act.onClick}
                                    className={`px-2 py-1.5 min-h-[38px] rounded-lg border text-xs font-medium flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer ${
                                      act.key === 'recall'
                                        ? 'bg-[#D4A24C]/15 border-[#D4A24C]/40 text-[#E5B85C]'
                                        : 'bg-[#11141B] border-white/10 text-[#F3F4F6]'
                                    }`}
                                  >
                                    {act.secret && <EyeOff className="w-3 h-3 text-[#E5B85C] shrink-0" />}
                                    <span className="truncate">{act.label}</span>
                                  </button>
                                );
                              })}
                            </div>

                            {ownsBardFeat(activeCombatant,'Versatile Performance')&&<button type="button" disabled={activeActionsRemaining<1||selectedTarget?.side!=='enemy'||Boolean(selectedTarget&&activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id))} onClick={()=>handleTacticalSkill('demoralize',undefined,false,true)} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-[#E5B85C]/40 text-xs text-[#E5B85C] disabled:opacity-40">Demoralize with Performance (1◆)</button>}

                            {(['athletics','acrobatics','deception','intimidation'] as const).map(skill=>{
                              const total=assuranceResult(activeCombatant,skill,activeCombatant.level,activeCombatant.skillRanks?.[skill]??0);
                              if(total===undefined)return null;
                              const held=hasCondition(activeCombatant,'Grabbed')||hasCondition(activeCombatant,'Restrained')||hasCondition(activeCombatant,'Immobilized');
                              const kinds=skill==='athletics'?(['trip','shove','reposition','grapple','disarm',...(held?['escape' as const]:[])] as const):skill==='acrobatics'?(held?['escape' as const]:[]):skill==='deception'?['feint' as const]:['demoralize' as const];
                              return kinds.length>0?<div key={skill} className="space-y-1"><div className="text-[10px] text-[#E5B85C] font-semibold">Assurance · {skill} {total}</div><div className="grid grid-cols-2 gap-1">{kinds.map(kind=><button key={kind} type="button" disabled={!canPay(activeCombatant,1)||(kind==='escape'?activeCombatant.escapeLockedThisTurn:!selectedTarget||selectedTarget.defeated||kind!=='reposition'&&selectedTarget.side!=='enemy'||hasCondition(activeCombatant,'Restrained')||kind==='demoralize'&&activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id))} onClick={()=>handleTacticalSkill(kind,undefined,false,false,skill)} className="px-2 py-1.5 min-h-[34px] rounded border border-[#D4A24C]/45 text-xs text-[#E5B85C] capitalize disabled:opacity-40">{kind} · {total}</button>)}</div></div>:null;
                            })}

                            {AID_ASSURANCE_SKILLS.map(skill=>{
                              const total=assuranceResult(activeCombatant,skill,activeCombatant.level,activeCombatant.skillRanks?.[skill]??0);
                              if(total===undefined)return null;
                              return <button key={'aid-assurance-'+skill} type="button" disabled={!canPay(activeCombatant,1)||cannotAct(activeCombatant)||hasCondition(activeCombatant,'Restrained')||!selectedTarget||selectedTarget.id===activeCombatant.id||selectedTarget.side!=='pc'||selectedTarget.defeated||hasCondition(selectedTarget,'Dying')} onClick={()=>handleTacticalSkill('aid',undefined,false,false,skill)} className="px-2 py-1.5 min-h-[34px] rounded border border-[#D4A24C]/45 text-xs text-[#E5B85C] disabled:opacity-40">Prepare Aid · {skill} Assurance {total}</button>;
                            })}
                            {/* Consumables */}
                            {activeCombatant.consumables && activeCombatant.consumables.some((i) => i.quantity > i.usedThisSession) && (
                              <div className="space-y-1">
                                <div className="text-[10px] font-semibold text-[#9CA3AF]">
                                  Supplies &amp; Consumables (1◆ · hold to inspect)
                                </div>
                                {activeCombatant.consumables
                                  .filter((i) => i.quantity > i.usedThisSession)
                                  .map((item) => (
                                    <button
                                      key={item.id}
                                      type="button"
                                      {...longPressProps(() => buildConsumableInspect(item))}
                                      disabled={activeActionsRemaining < 1}
                                      onClick={() => handleUseConsumable(item.id)}
                                      className="w-full px-2.5 py-1.5 min-h-[38px] rounded-lg bg-[#62C38E]/15 border border-[#62C38E]/35 text-xs text-[#62C38E] flex items-center justify-between gap-2 disabled:opacity-40 cursor-pointer"
                                    >
                                      <span className="inline-flex items-center gap-1.5 truncate">
                                        <Heart className="w-3.5 h-3.5 shrink-0" />
                                        <span className="truncate">{item.name}</span>
                                      </span>
                                      <span className="font-mono shrink-0">×{item.quantity - item.usedThisSession}</span>
                                    </button>
                                  ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* TAB: Integrated Combat Log */}
                        {actionTab === 'log' && (
                          <div className="space-y-1.5">
                            {logs.map((l) => (
                              <div key={l.id} className="text-[11px] leading-snug border-b border-white/5 pb-1">
                                <span className="text-[#6B7280] font-mono">R{l.round}</span>{' '}
                                <strong className={l.side === 'pc' ? 'text-[#62C38E]' : l.side === 'enemy' ? 'text-[#E26A66]' : 'text-[#E5B85C]'}>
                                  {l.actorName}
                                </strong>{' '}
                                <span className="text-[#9CA3AF]">[{l.action}]</span>{' '}
                                <span className={l.isSecret ? 'text-[#E5B85C] italic' : l.degree ? degreeColorClass(l.degree) : 'text-[#D1D5DB]'}>
                                  {l.detail}
                                </span>
                                {dmMode && l.gmDetail && (
                                  <span className={`block mt-0.5 ${DM_DIM_TEXT_CLASS}`}>
                                    <DmTag /> {l.gmDetail}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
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
