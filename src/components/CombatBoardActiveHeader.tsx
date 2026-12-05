import {beastkinOwner,planBeastkinShape} from '../lib/rules/integration/beastkinShape';
import {canDragonbloodBreath,dragonbloodBreathSpec,planDragonbloodBreath,spendDragonbloodBreath} from '../lib/rules/integration/dragonbloodBreath';
import {liveQuickenedActions} from '../lib/rules/combat/conditionState';
import {combatActionRestrictions} from '../lib/rules/integration/combatConditionProjection';
import { chooseExploit, implementHeld, isThaumaturge, wandBoostAvailable } from '../lib/rules/integration/thaumaturge';
import { EXPLOIT_VULNERABILITY, FLING_MAGIC, flingMagicRequest, chooseDiverseLore, DRINK_CHALICE, drinkChaliceRequest, chaliceCanDrain } from '../lib/rules/integration/thaumaturgeActions';
import { RECALL_QUESTIONS } from '../lib/rules/combat/recallKnowledge';
import {openWitchPatronTrigger,witchPatronChoices,planWitchPatronBenefit} from '../lib/rules/integration/witchPatronEffects';
import {sustainedHexCondition,lifeBoostCondition,witchConditionValue,planFreeWitchHex,planCompiledCackle,phaseFamiliarCandidate,planPhaseFamiliar,evilEyeSickenedFloor} from '../lib/rules/integration/witchHexEffects';
import { weaponGripTraits, canDemoralizeWhileRaging, demoralizeHasIntimidatingGlare, recordedDragonRageType, spiritRageGhostTouch, elementalRageChoices, canSecondWind, recordSuperstitionWitness } from '../lib/playerRules';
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
import {canPsiBurst,planPsiBurst,type PsiBurstMode} from '../lib/rules/integration/psychicFeats';
import {ownedPsycheAction,canUsePsycheAction,planPsycheAction,restoreMindEligible,type PsycheAction} from '../lib/rules/integration/psychicActions';
import {canUnleashPsyche,unleashPsyche,recordPsychicCast,psycheDamageBonus} from '../lib/rules/integration/psychicPsyche';
import {planSustainSummon,summonSustainReady,sustainConditionChoices,planSustainCondition,dismissSustainChoices,planNativeEffectLifecycle,compiledSustainChoices,planLiveCompiledSustain,eligibleAuraSustain} from '../lib/rules/integration/combatSustain';
import {eligibleSpellstrike,devisedForStrike,canDualWield,lowerFrightened,guidanceBonus,consumeGuidance,effectiveRunicWeapon,runicWeaponEligible,playerTurnActions,combineStrikePackets,baneAffected,withinSpellAura,medicineChoices,investigatorWeapon,strategicDice,stratagemAttributeDelta,swashbucklerPrecision,panacheAfterBravado,swashbucklerBravado,rangerPrecisionDice,knownKineticElements,blastElements,blastDamageDice,playerRecoveryDC,stylishBonus,rageDamageProfile,activeSkillStratagem,canOfferReaction,championReactionInRange,weaponHands,weaponHeld,weaponReady,availableHands,equipWeapon,equipShield,canReloadWeapon} from '../lib/playerRules';
import { assuranceResult, resolveSkillAssurance } from '../lib/rules/exploration/medicineFeats';
import { getCombatantConditionSummary } from '../lib/conditionBadges';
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

export function CombatBoardActiveHeader({context}: {context:TacticalBoardViewContext}) {
  const { encounter, inspect, longPressProps, restored, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, rageChoice, setRageChoice, blastChoice, setBlastChoice, medicineChoice, setMedicineChoice, lightSources, darknessZones, centerCameraOn, pendingSpellCast, pendingReaction, pendingHeroReroll, showAdjudicate, setShowAdjudicate, battleOutcome, turnOwner, checkpointBlocked, linkedCompanions, activeCombatant, activeActionsRemaining, canPay, selectedTarget, pushLog, boardStrikeGeometry, dispatchBoardTransaction, spendActions, sustainAura, canSustainAura, cackleAura, handleDragonbloodBreath, handlePsiBurst, handlePsycheAction, castElementalBlast, startRage, handleClassFeat, canRetch, retch, handleEndTurn } = context;
  if(!activeCombatant)return null;
  return (<>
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
  </>);
}
