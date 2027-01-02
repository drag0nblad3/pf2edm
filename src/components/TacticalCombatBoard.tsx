import {tongueManeuverReach} from '../lib/ancestryCombatPassives';
import {beginCastRequest} from '../lib/rules/integration/beginCast';
import {mapWallKind} from '../data/mapWalls';
import {mapWall} from '../lib/rules/integration/battlefieldObjectStrike';
import {seePastWall} from '../lib/rules/combat/visibility';
import {IMPLEMENTS_INTERRUPTION,takesUp} from '../lib/rules/integration/implementAdept';
import {attemptedAction,lockBefore} from '../lib/rules/spellcasting/forbiddenThought';
import {packSeekRequest} from '../lib/rules/integration/packAnimalSeek';
import {looseItemGeometry} from '../lib/rules/integration/basicCombatActions';
import {PICKUP_ITEM,RELEASE_ITEM} from '../lib/rules/integration/unattendedItems';
import {containedById} from '../lib/rules/effects/internalContainment';
import {projectLinkedCombatantEncounter} from '../lib/rules/integration/linkedCombatants';
import {settleSustainedObjectives} from '../lib/combatObjectives';
import {openConditionResponses} from '../lib/rules/integration/conditionResponses';
import {coverAllyRequest,coverableAllies,l4ActionModes,l4ClassFeatRequest} from '../lib/rules/integration/l4ClassFeatActions';
import {deathBlastRequest,pendingDeathBlast} from '../lib/rules/integration/deathBlast';
import {sustainTerrainRequest} from '../lib/rules/integration/terrainSustain';
import {airJunctionDestinations,waterJunctionPaths} from '../lib/rules/integration/kineticistMovementJunctions';
import {aimAreaAbility,drawFlight,heldAreaAbility,type AreaAbility,type AreaAbilityAim} from '../lib/rules/integration/playerSaveAbilities';
import {activateAmmunitionRequest,chooseAmmunitionWeapon} from '../lib/rules/integration/ammunitionActivation';
import {applyCoatingRequest,chooseCoatingTarget} from '../lib/rules/integration/itemCoating';
import {activateAffixedIssue,activateAffixedOptions,activateAffixedRequest} from '../lib/rules/integration/affixedArmorActivation';
import {applyPoisonIssue,applyPoisonRequest,poisonableWeapons} from '../lib/rules/integration/injuryPoison';
import type {GustingChoice} from '../lib/rules/integration/directGustingSpell';
import {planCombatLightActivation} from '../lib/rules/integration/combatLightActivation';
import {compiledLight} from '../lib/rules/effects/compiledLights';
import {accompanist} from '../lib/rules/integration/familiarSupport';
import type {GrappleDamageChoice} from '../lib/rules/combat/classFeatPassives';
import {tryBoardObjectItem} from './boardObjectItems';
import {createNativeDamageRoutes,resumeNativeBoardDamage} from './createNativeDamageRoutes';
import {DEFAULT_ACTION_LIST_QUERY,type ActionListQuery} from '../lib/rulesFilter';
import {useStatePerKey} from './useStatePerKey';
import {useTacticalBoardPresentationState} from './useTacticalBoardPresentationState';
import {reviewedHorizontalFlightCells} from '../lib/rules/combat/reachability';
import {battleMapFocus,battleMapPresentation} from '../lib/rules/integration/battleMapPresentation';
import {repositionOptions,repositionResult} from '../lib/rules/combat/reposition';
import {meleeReachFt} from '../lib/rules/combat/sizeEffects';
import {previewMovementRoute,previewSpellTargetPick,visiblePlanningTarget,type BoardActionDraft} from '../lib/rules/integration/boardActionPlanning';
import {forceBarrageProjectiles} from '../lib/rules/integration/spellAllocation';
import {spellTargetCount} from '../lib/rules/integration/spellTargetSelection';
import {primitiveSpellRow} from '../lib/rules/integration/primitiveSpellProfile';
import {emanationCandidates,emanationExclusionLimit,primitiveEmanationTargets} from '../lib/rules/integration/primitiveSpellRecipients';
import {warpedCaster,warpedState} from '../lib/rules/integration/warpSpace';
import {planReviewedMultiAreaCast} from '../lib/rules/integration/atomicSpellTargetPlan';
import {useTacticalObjectives} from './useTacticalObjectives';
import {tacticalActionDescriptions} from './tacticalActionDescriptions';
import {buildTacticalActionList} from './buildTacticalActionList';
import {presentTacticalReceipts} from './presentTacticalReceipts';
import {createTacticalVfxActions} from './createTacticalVfxActions';
import {useTacticalEncounterState} from './useTacticalEncounterState';

import {executeLegacyBoardStrike} from './executeLegacyBoardStrike';
import {executeLegacyBoardSpell} from './executeLegacyBoardSpell';
import {executeLegacyBoardSkill} from './executeLegacyBoardSkill';
import {executeLegacyBoardReaction} from './executeLegacyBoardReaction';
import {executeLegacyEnemyTurn} from './executeLegacyEnemyTurn';
import {callCreature,dueCall} from '../lib/rules/integration/calledCreatures';
import {executeAllyTurn} from './executeAllyTurn';
import {isEncounterGuest} from '../lib/campaigns/encounterGuests';
import {defaultHeadlessDecision} from '../lib/rules/core/actionDecision';

import {settleCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';

import {createBoardPlayerSaveActions} from '../lib/rules/integration/boardPlayerSaveActions';
import {canDragonbloodBreath,planDragonbloodBreath} from '../lib/rules/integration/dragonbloodBreath';
import {DRAGON_EIDOLON} from '../lib/rules/integration/eidolonBreathChoice';
import {canEidolonDragonBreath,planEidolonDragonBreath} from '../lib/rules/integration/eidolonDragonBreath';

import {evilEyeSickenedFloor} from '../lib/rules/integration/witchHexEffects';
import {planExpelWater} from '../lib/rules/integration/waterInLungs';
import {planPullFree} from '../lib/rules/integration/stuckWeapon';
import {reconcileAquaticBreath} from '../lib/rules/integration/aquaticBreath';
import {planRetch} from '../lib/rules/integration/conditionRecoveryActions';

import type {StealthShelter} from '../lib/rules/combat/stealthDetection';

import {createBoardClassActions} from '../lib/rules/integration/boardClassActions';
import {preciseSightPossible} from '../lib/rules/combat/visibility';
import {createBoardSecretChecks} from '../lib/rules/integration/boardSecretChecks';
import {executeBoardConsumable,presentBombPlan,replayableRandom} from '../lib/rules/integration/boardConsumableActions';
import {ownsSoothingVials,mentalEffects} from '../lib/rules/integration/soothingVials';
import {planQuickAlchemy,planQuickBomber,planVialHeal,planImproviseAdmixture,combatResearchField,type QuickAlchemyChoice} from '../lib/rules/integration/alchemistActions';
import {planForetellHarm,planNudgeTheScales,planTranceOfCelerity,planWhispersOfWeakness} from '../lib/rules/integration/oracleActions';

import {grantAuraRecovery} from '../lib/rules/integration/creatureSaveAuras';
import {encounterRoundSeconds} from '../lib/rules/integration/encounterTime';
import {useBoardReviewedAuras} from './useBoardReviewedAuras';
import {compelledApproachAction} from '../lib/rules/integration/approachCompulsionLifecycle';
import {END_TURN,endTurnRequest,previewEndTurn,executeEndTurn,resumeEndTurn} from '../lib/rules/integration/nativeTurnBoundary';
import {executeBoardTurnTransition,executeBoardDyingRecovery} from '../lib/rules/integration/boardTurnLifecycle';
import {createBoardEffectActions} from '../lib/rules/integration/boardEffectActions';
import {initiateBoardSpellCast,createBoardAuraActions} from '../lib/rules/integration/boardSpellEntry';

import {executeBoardMovement} from '../lib/rules/integration/boardMovementActions';
import {createBoardCompanionActions} from '../lib/rules/integration/boardCompanionActions';
import {createBoardCheckActions,type HeroCheckTask} from '../lib/rules/integration/boardCheckActions';
import {projectChargeFirstStride,buildSpellTargetingPreview,buildReachableMovementPreview,buildCombatLightGrid} from '../lib/rules/integration/combatTargetingPreview';
import {isBoardWallTile,settleRadialForcedMovement} from '../lib/rules/combat/legacyBoardMovement';
import {createEnemyDeductionActions} from '../lib/rules/combat/enemyDeductionUpdates';


import type {TurnWeaponAttempt} from '../types/pf2e';

import {equipmentRequest} from '../lib/rules/integration/basicCombatActions';
import {planEquipmentAction,type EquipmentActionId,type EquipmentSelection} from '../lib/rules/integration/equipmentActions';


import {refreshEidolonWeaponLinks} from '../lib/rules/imports/eidolonWeaponLink';

import {useTacticalCheckpointPersistence} from './useTacticalCheckpointPersistence';
import {dispatchCombatAction,resumeCombatAction,updateLegacyCombatants} from '../lib/rules/integration/basicCombatActions';

import {combatPromptDecision} from '../lib/rules/integration/combatPrompt';
import {useBoardMapChoice} from './useBoardMapChoice';
import {modeOptions} from '../lib/rules/integration/boardMapChoice';
import {settleScoundrelStep} from '../lib/rules/integration/groundMovement';
import {SeededRandom} from '../lib/rules/core/transactionSupport';

import type {ActionRequest} from '../lib/rules/core/contracts';
import type {GroundGeometry} from '../lib/rules/integration/groundMovement';
import {planCombatActionDebit} from '../lib/rules/integration/combatActionDebit';

import {planGroundMovement,type BoardMoveMode as ResolverMoveMode} from '../lib/rules/integration/groundMovement';
import {reactiveStrikeCandidates,type LegacyTriggerPhase} from '../lib/rules/integration/legacyReactiveStrike';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {useBoardConditionActions} from './useBoardConditionActions';
import {previewBasicAction,executeBasicAction,moveRequest} from '../lib/rules/integration/basicCombatActions';
import {CharacterSheet,Combatant,CombatEncounterData,CombatLogEntry,SkillKey,SpellEntry,WeaponAttack} from '../types/pf2e';
import {computeReachableCells,cannotAct,resolveCombatSkillCheck,computeSquareLightLevel,getEffectiveAC,getTargetVisibilityState,hasCondition,removeCondition,tileKey,creatureDistanceFt,checkCreatureLine,occupiesSquare} from '../lib/combatEngine';

import {getLevelDC,rollD20} from '../lib/pf2eRules';

import type {DamagePacket,DamageComponent,DefensiveReactionChoice} from '../types/pf2e';
import {planPsiBurst,type PsiBurstMode} from '../lib/rules/integration/psychicFeats';
import {planPsycheAction,type PsycheAction} from '../lib/rules/integration/psychicActions';


import {rollSpellDisruption} from '../lib/rules/integration/spellDisruption';
import {counterPerformanceModes,planCounterPerformance,type CounterPerformanceResult} from '../lib/rules/integration/bardReactions';

import {clearBardComposition} from '../lib/rules/integration/bardComposition';

import type {PlayerActionKind} from '../lib/playerRules';

import {equipWeapon,equipShield,weaponReady} from '../lib/playerRules';

import {CastOption} from '../lib/spellcasting';

import {previewCastExecution,castResourceLabel} from '../lib/rules/integration/spellCastResources';


import {useDmMode} from '../lib/dmMode';
import {useInspect} from './InspectOverlay';

export type { CombatCompletionPayload } from '../lib/rules/integration/encounterSettlement';
import {settleEncounter,type CombatCompletionPayload} from '../lib/rules/integration/encounterSettlement';

import type {ReviewedInitiativeAuthority} from '../lib/rules/integration/reviewedInitiativeReplacement';
import type {RestrictedSpellAuthority} from '../lib/rules/integration/restrictedSpellAuthority';

export interface TacticalCombatBoardProps {
  encounter: CombatEncounterData;
  party: CharacterSheet[];
  worldFlags: string[];
  subtierTemplate?: 'none' | 'weak' | 'elite';
  onComplete: (payload: CombatCompletionPayload) => void;
  onDefeat?:()=>void;
  /** The scene's own words for how the fight ends in victory. */
  victoryNarration?:string;
  checkpointKey?: string;
  encounterStartSeconds?:number;
  reviewedInitiativeAuthority?: readonly ReviewedInitiativeAuthority[];
  restrictedSpellAuthority?: RestrictedSpellAuthority;
  /** Explicit native-only admission: unsupported legacy actions are unavailable. */
  nativeRegeneration?:boolean;
  /** Characters who chose After You when combat began (start-of-combat prompt). */
  afterYou?:readonly string[];
  /** Investigators' pre-combat lead picks (character id -> authored enemy index, -1 none). */
  investigationLeads?:Readonly<Record<string,number>>;
  /** Initiative-trigger free actions chosen when combat began ("key:characterId"). */
  initiativeActions?:readonly string[];
}

function useTacticalBoardController({
  encounter,
  party,
  worldFlags,
  subtierTemplate = 'none',
  checkpointKey,
  encounterStartSeconds,
  reviewedInitiativeAuthority = [],
  restrictedSpellAuthority,
  nativeRegeneration=false,
  afterYou=[],
  investigationLeads,
  initiativeActions,
  onComplete,onDefeat,victoryNarration,
}: TacticalCombatBoardProps) {
  const { inspect, longPressProps } = useInspect();
  const { dmMode } = useDmMode();
  const heroes = party.filter((p) => !encounter.guests?.some((guest) => guest.id === p.id));
  const encounterLevel = Math.round(heroes.reduce((sum, p) => sum + p.level, 0) / Math.max(1, heroes.length));

  const encounterState=useTacticalEncounterState({encounter,party,worldFlags,subtierTemplate,checkpointKey,encounterStartSeconds,reviewedInitiativeAuthority,restrictedSpellAuthority,nativeRegeneration,afterYou,investigationLeads,initiativeActions});
  const {regeneration,regenerationIssue,      trustedStartSeconds,   initialRestrictedAuthority, restoration, setRestoration, restored, checkpointWarning, setCheckpointWarning,  initBundle, combatantSnapshot, setCombatantSnapshot, storedCombatants, tileMap, setCombatants, pilotSequence, presentedPilotReceipts, pilotBusyRef, pilotOwnerRef, pilotError, setPilotError, resolverPending, combatants, turnIndex, setTurnIndex, turnIndexRef}=encounterState;
  const presentationState=useTacticalBoardPresentationState(encounter, dmMode, { restored, initBundle, storedCombatants, combatantSnapshot, tileMap });
  const {
    round, setRound, selectedTargetId, setSelectedTargetId, scoundrelStepDraft, setScoundrelStepDraft, boardChoice, setBoardChoice,
    repositionDraft, setRepositionDraft, repositionAim, setRepositionAim, moveMode, setMoveModeRaw,
    nonlethalStrikes, setNonlethalStrikes, moveAssurance, setMoveAssurance, setMoveMode, chargeDraft,
    setChargeDraft, reloadMoveChoice, setReloadMoveChoice, actionTab, setActionTab, spellshapeActive,
    setSpellshapeActive, reachSpellActive, widenSpellActive, setReachSpellActive, setWidenSpellActive,
    medicineChoice, setMedicineChoice, runicTargetId,
    setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, spellstrikeTarget, setSpellstrikeTarget, storedLightSources,
    setLightSources, lightSources, darknessZones, setDarknessZones, objectiveProgress, setObjectiveProgress,
    completedObjectiveIds, setCompletedObjectiveIds, hazardsDisabled, setHazardsDisabled, viewportRef, tilePx,
    mapTurn, turnMap, toMapPlane, getCameraView, watchCamera, boardLayerRef, tableLayerRef, squareAt, tabletop, setTabletop, standing, setStanding, showThreat, setShowThreat, camera, dragStateRef, centerCameraOn, focusActionAndReturn, zoomBy, handleFitFullMat,
    onPointerDown, onPointerMove, onPointerUp, knownTrapKeys, visibleTileMap, mapLayerMode,
    setMapLayerMode, inspectedTile, setInspectedTile, logs, setLogs, floatingTexts,
    setFloatingTexts, movingUnits, setMovingUnits, vfxEvents, setVfxEvents, resultBanner,
    setResultBanner, overtureSkill, setOvertureSkill, pendingSpellCast, setPendingSpellCast, bloodMagicSelection,
    setBloodMagicSelection, castChoiceRef,
    pinnedActions, setPinnedActions, abilityAimDraft, setAbilityAimDraft, boardAim, setBoardAim,
    spellAimTargetId, setSpellAimTargetId, spellHoverTile, setSpellHoverTile, bannerTimerRef, enemyStepDelayRef,
    pendingReaction, setPendingReaction, pendingHeroReroll, setPendingHeroReroll, consumablesUsedByPc, setConsumablesUsedByPc,
    adjudicationNotes, setAdjudicationNotes, showAdjudicate, setShowAdjudicate, adjNote, setAdjNote,
    adjHpDelta, setAdjHpDelta, adjCondition, setAdjCondition, controlledUnitId, setControlledUnitId,
    recallSelection, setRecallSelection, recallModalTargetId, setRecallModalTargetId, battleOutcome, setBattleOutcome,
    enemyBattleMemory, setEnemyBattleMemory, enemyBattleMemoryRef, recordEnemyObservation, enemyBarks, emitEnemyBark,
  }=presentationState;

  const turnOwner = (pilotOwnerRef.current?combatants.find(c=>c.id===pilotOwnerRef.current):undefined)??combatants[turnIndex];
  const checkpointBlocked=restoration.status==='invalid'||!!regenerationIssue;
  const linkedCompanions = useMemo(
    () =>
      turnOwner && turnOwner.side === 'pc' && !turnOwner.masterCombatantId
        ? combatants.filter((c) => c.masterCombatantId === turnOwner.id && !c.defeated)
        : [],
    [combatants, turnOwner]
  );
  const activeCombatant = useMemo(() => {
    if (turnOwner && turnOwner.side === 'pc' && controlledUnitId) {
      const match = linkedCompanions.find((c) => !c.mergedFamiliar && c.id === controlledUnitId);
      if (match) return match;
    }
    return turnOwner;
  }, [turnOwner, controlledUnitId, linkedCompanions]);
  // The deck is shared by every turn, so each combatant keeps its own filters (one per tab) and spell ranks.
  const deckOwner = activeCombatant?.id ?? '';
  const [featQuery, setFeatQuery] = useStatePerKey<ActionListQuery>(deckOwner, DEFAULT_ACTION_LIST_QUERY);
  const [spellQuery, setSpellQuery] = useStatePerKey<ActionListQuery>(deckOwner, DEFAULT_ACTION_LIST_QUERY);
  const [castRankChoice, setCastRankChoice] = useStatePerKey<Record<string, number>>(deckOwner, {});

  const getEffectiveActions = (unit: Combatant | undefined): number => {
    if (!unit) return 0;
    if (unit.companionKind === 'eidolon') {
      const master = combatants.find((c) => c.id === unit.masterCombatantId);
      return (master?.actionsRemaining ?? 0) + (unit.tandemBonusAction ? 1 : 0);
    }
    return unit.actionsRemaining + (unit.tandemBonusAction ? 1 : 0);
  };

  const activeActionsRemaining = getEffectiveActions(activeCombatant);
  const canPay=(unit:Combatant,cost:number,kind:PlayerActionKind='ordinary')=>!!planCombatActionDebit(combatants,unit.id,cost,0,kind,kind==='strike'?'any':undefined);
  const ownerActionsRemaining = getEffectiveActions(turnOwner);
  const selectedTarget = combatants.find((c) => c.id === selectedTargetId) ?? null;
  const repositionChoices=useMemo(()=>{
    if(!repositionDraft||!activeCombatant||!selectedTarget||repositionDraft.actorId!==activeCombatant.id||repositionDraft.targetId!==selectedTarget.id)return [];
    const weapon=activeCombatant.weapons.find(w=>!w.isRanged&&weaponReady(activeCombatant,w)&&w.traits.some(t=>t.toLowerCase()==='reposition'));
    return repositionOptions(activeCombatant,selectedTarget,meleeReachFt(activeCombatant,weapon)+(weapon?0:tongueManeuverReach(activeCombatant,'reposition')??0),10,combatants,encounter,tileMap);
  },[repositionDraft,activeCombatant,selectedTarget,combatants,encounter,tileMap]);
  const repositionPreview=repositionChoices.find(p=>tileKey(p.x,p.y)===repositionAim);
  const selectRepositionAim=(key:string)=>{if(repositionChoices.some(p=>tileKey(p.x,p.y)===key))setRepositionAim(key);};

  const pushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => {
    setLogs((prev) => [
      { ...entry, id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, round },
      ...prev.slice(0, 80),
    ]);
  };

  const {reviewedAuras,setReviewedAuras}=useBoardReviewedAuras(encounter,combatantSnapshot,setCombatantSnapshot,encounterRoundSeconds(trustedStartSeconds,round),!nativeRegeneration,setPilotError,encounterState.restoredAuras);
  const boardStrikeGeometry=():GroundGeometry=>{
    const liveEncounter=projectLinkedCombatantEncounter(encounter,storedCombatants);
    const base:GroundGeometry={encounter:liveEncounter,tileMap,movementConsequences:turnOwner?{encounterLevel,hazardsDisabled:nativeRegeneration?false:hazardsDisabled,turnOwnerId:pilotOwnerRef.current??turnOwner.id}:undefined};
    if(!turnOwner)return base;
    return {...base,strike:{encounter:liveEncounter,tileMap,lightSources,darknessZones,round,nowSeconds:encounterRoundSeconds(trustedStartSeconds,round),turnOwnerId:pilotOwnerRef.current??turnOwner.id,defensiveWindows:true,outcomeWindows:true,regeneration,...(reviewedAuras.applications.length?{reviewedAuras}:{}),}};
  };
  const {canRaiseShield,raiseShield,canStand,standFree,stand}=useBoardConditionActions({activeCombatant,pendingReaction,pendingHeroReroll,battleOutcome,combatantSnapshot,setCombatantSnapshot,pilotSequence,setSpellshapeActive,nativeRegeneration,boardStrikeGeometry,dispatchBoardTransaction:(request,geometry)=>dispatchBoardTransaction(request,geometry)});
  const dispatchBoardTransaction=(request:ActionRequest,geometry:GroundGeometry)=>{
    if(checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||battleOutcome!=='active')return false;
    const expected=combatantSnapshot.revision;
    // A foe surmounts a forbidden thought first; its turn then goes on.
    const lock=lockBefore(combatantSnapshot.state.find(c=>c.id===request.actorId&&c.side==='enemy'),attemptedAction(request),turnOwner?.id,request.id+':surmount');
    const result=dispatchCombatAction(combatantSnapshot,lock??request,expected,geometry,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(result.route.route!=='resolver'||!['completed','pending','disrupted'].includes(result.route.result.status)){
      pushLog({actorName:'Rules engine',side:'system',action:'Action rejected',detail:result.route.route==='resolver'&&result.route.result.status==='rejected'?result.route.result.issues.map(i=>i.message).join('; '):'Action was not committed.'});
      return false;
    }
    pilotBusyRef.current=true;
    pilotOwnerRef.current=turnOwner?.id;
    setPilotError('');
    setSpellshapeActive(null);
    setCombatantSnapshot(previous=>previous.revision===expected?result.snapshot:previous);
    return true;
  };
  const turnGeometry=()=>({turnOwnerId:turnOwner!.id,round,encounterId:encounter.id,regeneration,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources,darknessZones},encounterStartSeconds:trustedStartSeconds,approachGeometry:boardStrikeGeometry()});
  /** The round is over: an objective nobody sustained calls its reinforcement in the same update. */
  const endRoundObjectives=(ended:readonly Combatant[])=>{
    const {state,lapsed}=settleSustainedObjectives(ended,encounter,round,objectiveProgress,tileMap);
    for(const {objective,arrival} of lapsed){
      pushLog({actorName:objective.title,side:'system',action:'Not sustained this round',detail:arrival?arrival.name+' joins the fight.':'Nobody succeeded at the check.'});
    }
    return lapsed.some(l=>l.arrival)?state:undefined;
  };
  const publishTurnBoundary=(result:ReturnType<typeof executeEndTurn>)=>{
    if(result.status==='rejected'){setPilotError(result.issues.map(i=>i.message).join('; '));return;}
    if(result.status!=='completed'&&result.status!=='pending')return;
    pilotBusyRef.current=true;setPilotError('');
    pilotOwnerRef.current=result.status==='pending'?turnOwner?.id:undefined;
    const boundary=result.status==='completed'?result.receipt.changes.find(c=>c.type==='lifecycle.turn-boundary')!:undefined;
    const joined=boundary&&Number(boundary.data.nextRound)>round?endRoundObjectives(result.snapshot.state):undefined;
    const next=joined?updateLegacyCombatants(result.snapshot,()=>joined):result.snapshot;
    setCombatantSnapshot(previous=>previous.revision===combatantSnapshot.revision?next:previous);
    if(boundary){
      const index=Number(boundary.data.nextIndex);turnIndexRef.current=index;setTurnIndex(index);setRound(()=>Number(boundary.data.nextRound));
    }
  };
  const respondToPilot=(choiceId:string|null)=>{
    if(!resolverPending||pilotBusyRef.current)return;
    if(resolverPending.actionId===END_TURN&&turnOwner){
      publishTurnBoundary(resumeEndTurn(combatantSnapshot,combatPromptDecision(resolverPending,choiceId),turnGeometry(),resolverPending.revision,new SeededRandom(0)));
      return;
    }
    const geometry=boardStrikeGeometry();
    if(!geometry.strike){setPilotError('Reaction geometry is unavailable. No changes have been committed.');return;}
    const decision=combatPromptDecision(resolverPending,choiceId);
    if(resumeNativeBoardDamage(combatantSnapshot,decision,geometry.strike,{pilotBusyRef,setPilotError,setCombatantSnapshot,setConsumablesUsedByPc}))return;
    const result=resumeCombatAction(combatantSnapshot,decision,resolverPending.revision,geometry,new SeededRandom(0));
    if(result.route.route!=='resolver'||!['completed','pending','disrupted'].includes(result.route.result.status)){
      setPilotError(result.route.route==='resolver'&&result.route.result.status==='rejected'?result.route.result.issues.map(i=>i.message).join('; '):'Reaction could not be committed.');
      return;
    }
    pilotBusyRef.current=true;setPilotError('');
    setCombatantSnapshot(previous=>previous.revision===resolverPending.revision?result.snapshot:previous);
  };
  useEffect(()=>{
    pilotBusyRef.current=false;
    if(!resolverPending&&pilotOwnerRef.current){
      const index=storedCombatants.findIndex(c=>c.id===pilotOwnerRef.current);
      if(index>=0){turnIndexRef.current=index;setTurnIndex(index);}
      pilotOwnerRef.current=undefined;
    }
  },[combatantSnapshot]);
  useEffect(()=>{
    if(resolverPending?.reactorSide==='enemy'&&!pilotError){
      const timer=setTimeout(()=>respondToPilot(resolverPending.choices[0].id),180);
      return ()=>clearTimeout(timer);
    }
  },[resolverPending?.windowId,resolverPending?.revision,pilotError]);
  // A choice that belongs only to the party's guests is the game's to answer.
  const guestWindow=resolverPending&&combatantSnapshot.pending?.choices.every(o=>isEncounterGuest(encounter,combatants.find(c=>c.id===o.reactorId)))?combatantSnapshot.pending:undefined;
  useEffect(()=>{
    if(!guestWindow||pilotError)return;
    const timer=setTimeout(()=>respondToPilot(defaultHeadlessDecision(guestWindow,0).choiceId),180);
    return ()=>clearTimeout(timer);
  },[resolverPending?.windowId,resolverPending?.revision,pilotError]);
  const dispatchGroundMove=(actor:Combatant,mode:ResolverMoveMode,x:number,y:number,path?:readonly string[],assured=false)=>{
    if(resolverPending||pilotBusyRef.current)return true;
    const geometry=boardStrikeGeometry();
    const plan=planGroundMovement(combatantSnapshot.state,actor.id,mode,x,y,geometry,path,assured);
    if(plan.route==='legacy'){if(nativeRegeneration){setPilotError('Movement requires an unsupported legacy action.');return true;}return false;}
    if(pendingReaction||pendingHeroReroll||battleOutcome!=='active')return true;
    if(plan.route==='rejected'){
      pushLog({actorName:actor.name,side:actor.side,action:'Movement unavailable',detail:plan.reason});
      if(actor.side==='enemy')handleEndTurn();
      return true;
    }
    const request=moveRequest('board:move:'+(++pilotSequence.current),actor.id,mode,x,y,path,assured);
    const preview=previewBasicAction(combatantSnapshot,request,geometry);
    if(preview.route!=='resolver'||!preview.result.allowed){
      if(actor.side==='enemy')handleEndTurn();
      return true;
    }
    const expectedRevision=combatantSnapshot.revision;
    if(geometry.strike||geometry.movementConsequences){if(!dispatchBoardTransaction(request,geometry)&&actor.side==='enemy')handleEndTurn();}
    else setCombatantSnapshot(previous=>executeBasicAction(previous,request,expectedRevision,geometry));
    return true;
  };
  useEffect(() => {
    presentTacticalReceipts({setConsumablesUsedByPc,combatantSnapshot, presentedPilotReceipts, setReachSpellActive, pushLog, spawnFloat, spawnVfx, spawnSaveOverlay, spawnDefenseOverlay, spawnImmunityOverlay, focusActionAndReturn, showResultBanner, triggerUnitSlide, enemyStepDelayRef, combatants, triggerReactiveStrikes});
  }, [combatantSnapshot]);

  // An ally who steps in mid-blow speaks through the log, whichever action it was.
  const nemesisReports=combatants.flatMap(c=>c.oldNemesis?.reports?.map(detail=>({name:c.oldNemesis!.name,detail}))??[]),loggedReports=useRef(nemesisReports.length);
  useEffect(()=>{
    for(const {name,detail} of nemesisReports.slice(loggedReports.current))pushLog({actorName:name,side:'ally',action:'Steps In',detail});
    loggedReports.current=nemesisReports.length;
  },[nemesisReports.length]);

  useTacticalCheckpointPersistence(encounter,checkpointKey,checkpointBlocked,turnOwner,encounterState,presentationState,reviewedAuras);

  const {spawnFloat, spawnVfx, spawnSaveOverlay, spawnDefenseOverlay, spawnImmunityOverlay, showResultBanner, triggerUnitSlide}=createTacticalVfxActions({setFloatingTexts,setVfxEvents,setMovingUnits,setResultBanner,bannerTimerRef,focusActionAndReturn});

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setControlledUnitId(null);
    setPendingSpellCast(null);
    setSpellHoverTile(null);
    if (turnOwner && !turnOwner.defeated) {
      centerCameraOn(turnOwner.x, turnOwner.y);
      const interior=containedById(turnOwner);
      if(turnOwner.side==='pc'&&interior&&combatants.some(c=>c.id===interior&&!c.defeated))setSelectedTargetId(interior);
      else if (turnOwner.side === 'pc' && (!selectedTarget || selectedTarget.defeated)) {
        const nearestEnemy = combatants
          .filter((c) => c.side === 'enemy' && !c.defeated)
          .sort(
            (a, b) =>
              creatureDistanceFt(turnOwner,a) -
              creatureDistanceFt(turnOwner,b)
          )[0];
        if (nearestEnemy) setSelectedTargetId(nearestEnemy.id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnIndex]);

  // Spell target and area previews.
  const spellTargetingInfo = useMemo(() => buildSpellTargetingPreview({ programChoice:castChoiceRef.current?.programChoice,pendingSpellCast, activeCombatant:activeCombatant&&warpedCaster(activeCombatant,castChoiceRef.current?.warpFrom,tileMap), combatants, tileMap, encounter, reachSpellActive, widenSpellActive, spellHoverTile }), [pendingSpellCast, activeCombatant, combatants, tileMap, encounter, reachSpellActive, widenSpellActive, spellHoverTile]);

  // What a death does to those around it comes before anything else, the end of the fight included.
  const [failedBlasts,setFailedBlasts]=useState<readonly string[]>([]);
  const dying=pendingDeathBlast(combatantSnapshot.state,{encounter}),blastOwner=dying&&!failedBlasts.includes(dying.id)?dying:undefined;
  useEffect(()=>{
    if(!blastOwner||checkpointBlocked||resolverPending||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||pilotBusyRef.current)return;
    const timer=setTimeout(()=>{if(!dispatchBoardTransaction(deathBlastRequest('death-blast:'+blastOwner.id+':'+(++pilotSequence.current),blastOwner.id),boardStrikeGeometry())&&!pilotBusyRef.current)setFailedBlasts(ids=>[...ids,blastOwner.id]);},120);
    return ()=>clearTimeout(timer);
  },[blastOwner?.id,combatantSnapshot,resolverPending,pendingReaction,pendingHeroReroll,battleOutcome,checkpointBlocked]);
  const handleAttemptObjective=useTacticalObjectives({unsettled:!!blastOwner,encounter,combatants,battleOutcome,setBattleOutcome,completedObjectiveIds,setCompletedObjectiveIds,round,pushLog,setCombatants,activeCombatant,objectiveProgress,setObjectiveProgress,setHazardsDisabled});

  const reachableCells = useMemo(() => buildReachableMovementPreview({ activeCombatant, moveMode, encounter, tileMap, combatants, chargeDraft, quickJumpAssuranceActorId:moveAssurance?.mode==='quick_jump'?moveAssurance.actorId:undefined,nowSeconds:encounterRoundSeconds(trustedStartSeconds,round) }), [activeCombatant, moveMode, encounter, tileMap, combatants, chargeDraft, moveAssurance,trustedStartSeconds,round]);

  const lightGrid = useMemo(() => buildCombatLightGrid({ encounter, tileMap, lightSources, darknessZones }), [encounter, tileMap, lightSources, darknessZones]);

  const { recordEnemyAcDeduction, recordEnemySaveOrPercDeduction } = createEnemyDeductionActions(setCombatants);

  const isWallTile = (x: number, y: number) => isBoardWallTile(x, y, encounter, tileMap);
  const forcedMoveAway = (targetId:string,originId:string,feet:number,label:string) => {
    const preview=settleRadialForcedMovement(combatants,originId,targetId,{direction:'away',feet},encounter,tileMap);
    const target=combatants.find(c=>c.id===targetId),destination=preview.state.find(c=>c.id===targetId);
    if(preview.status==='manual'){setAdjNote(label+': '+preview.reason);setShowAdjudicate(true);return;}
    if(preview.status!=='moved'||!target||!destination)return;
    triggerUnitSlide([target.id],target.x,target.y,destination.x,destination.y,target.side);
    setCombatants(prev=>settleRadialForcedMovement(prev,originId,targetId,{direction:'away',feet},encounter,tileMap).state);
  };

  const { applyDamageToCombatant, healCombatant, spendActions } = createBoardEffectActions({ combatants, activeCombatant, setCombatants, setPendingReaction, turnIndexRef, setTurnIndex, setLogs, round, nowSeconds:encounterRoundSeconds(trustedStartSeconds,round), tileMap, spawnFloat, spawnVfx, setReachSpellActive });

  /**
   * Core Strike Executor (handles Sure Strike, Devise a Stratagem, Concealed/Hidden flat checks,
   * Property Runes, Sneak Attack, Rage bonus, Weapon Crit Specializations, Hero Point Rerolls,
   * and Reactive Shield Block / Nimble Dodge / Champion's Reaction!)
   */
  const { runChecksWithHeroPoints, offerGuidance, resolvePreparedAid } = createBoardCheckActions({ combatants, tileMap, setCombatants, setPendingHeroReroll, pushLog });

  /**
   * Reactive Strike (RAW): triggers when a creature within reach uses a manipulate or move action,
   * makes a ranged attack, or leaves a square during a move action. Every foe (PC or enemy) with the
   * reaction available and in reach responds with a melee Strike.
   */
  const triggerReactiveStrikes = (
    actor: Combatant,
    from: { x: number; y: number; zFt: number },
    reason: string,
    phase: LegacyTriggerPhase,
    strikeTarget: Combatant = actor,
    onlyReactorIds?: readonly string[]
  ) => {
    const reactors=reactiveStrikeCandidates(actor,from,combatants,phase,(r,p)=>!checkCreatureLine(r,p,tileMap).blocked,{turnOwnerId:turnOwner?.id,round});
    for(const {reactor:r,weapon:melee,actionId} of reactors){
      const implement=actionId===IMPLEMENTS_INTERRUPTION,name=implement?"Implement's Interruption":'Reactive Strike';
      if(onlyReactorIds&&!onlyReactorIds.includes(r.id))continue;
      setCombatants((prev) => prev.map((c) => (c.id === r.id ? { ...(implement?takesUp(c,'weapon'):c), reactionAvailable: false } : c)));
      recordEnemyObservation({ kind: 'reaction_triggered', actorId: r.id, reactionType: 'reactive_strike', reachFt: meleeReachFt(r, melee) });
      pushLog({ actorName: r.name, side: r.side, action: name+' ↺', detail: `Triggered by ${actor.name}’s ${reason}!` });
      executeStrike({ ...(implement?takesUp(r,'weapon'):r), reactionAvailable: false }, strikeTarget, melee, {
        actionCost: 0,
        mapIncrement: 0,
        mapOverride: 0,
        skipHeroPrompt: true,
        labelOverride: `${name} (${melee.name})`,
        movementReactionFrom: phase==='departure'||phase==='stationary'?from:undefined,
      });
    }
  };

  /** One Performance check per accepted reaction, shared across qualifying saves.
   * The pending reaction owns the explicit opt-in before any save settles. */
  const runCounterSaveBatch=(tasks:HeroCheckTask[],traits:readonly string[]|undefined,label:string,sourceId:string,results:Map<string,CounterPerformanceResult>,done?:()=>void)=>{
    const modes=counterPerformanceModes(traits);
    const offers=combatants.flatMap(c=>modes.map(mode=>({caster:c,mode,plan:planCounterPerformance(c,tasks.map(t=>t.pc),combatants,tileMap,mode)}))).filter(o=>o.plan);
    const proceed=(index:number)=>{
      const offer=offers[index];
      if(!offer){runChecksWithHeroPoints(tasks,done);return;}
      const {caster,mode,plan}=offer;
      if(!plan){proceed(index+1);return;}
      let decided=false;
      setPendingReaction({type:'counter_performance',reactorId:caster.id,triggerActorId:sourceId,triggerActionLabel:caster.name+' can use Counter Performance ('+mode+', 1 Focus Point) against '+label+' for '+plan.recipientIds.length+' eligible saving throw(s).',onDecision:accept=>{
        if(decided)return;decided=true;
        if(!accept){proceed(index+1);return;}
        const disrupted=!rollSpellDisruption(caster,plan.spell,()=>rollD20()).success;
        setCombatants(prev=>{
          const next=prev.map(c=>c.id===caster.id?{...c,...plan.resources,reactionAvailable:false,compositionUsedThisTurn:true}:c);
          return disrupted?next:clearBardComposition(next,caster.id);
        });
        if(!disrupted){
          const natural=rollD20(),total=natural+resolveCombatSkillCheck(caster,'performance',accompanist(combatants,caster,'performance')).total;
          for(const id of plan.recipientIds)results.set(id,{natural,total});
          pushLog({actorName:caster.name,side:'pc',action:'Counter Performance',detail:'Performance '+total+'; eligible allies use the better saving throw result.'});
        }else pushLog({actorName:caster.name,side:'pc',action:'Counter Performance',detail:'Composition disrupted; reaction and focus point spent.'});
        runChecksWithHeroPoints(tasks,done);
      }});
    };
    proceed(0);
  };

  const executeStrike = (
    attacker: Combatant,
    target: Combatant,
    weapon: WeaponAttack,
    options?: {
      actionCost?: number;
      extraDice?: number;
      furiousFinish?:boolean;
      mapOverride?: number;
      mapIncrement?: number;
      bonusPrecisionDice?: number;
      halfPrecisionOnFail?: boolean;
      frightenOnHit?: boolean;
      extraSpellDamage?: { formula: string; type: string; persistent?:DamageComponent };
      /** Flat modifier to this attack roll (e.g. Double Slice's -2 on a non-agile second weapon). */
      attackBonusMod?: number;
      skipHeroPrompt?: boolean;
      labelOverride?: string;
      collectDamage?: (packets:DamagePacket[],persistent:DamageComponent[],crit:boolean)=>void;
      basicStrike?: boolean;
      dodgeDecision?:boolean;
      movementReactionFrom?:{x:number;y:number;zFt:number};
      historyAttemptId?:string;
      onWeaponAttempt?:(attempt:TurnWeaponAttempt)=>void;
      onAttackRoll?:()=>void;
      /** Explicit lethality choice; differs from the weapon's own at -2 (Player Core). */
      nonlethal?: boolean;
    }
  ): boolean => executeLegacyBoardStrike({ encounter, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, resolverPending, combatants, round, lightSources, darknessZones, focusActionAndReturn, pendingReaction, setPendingReaction, pendingHeroReroll, setPendingHeroReroll, turnOwner, pushLog, boardStrikeGeometry, dispatchBoardTransaction, spawnFloat, spawnVfx, showResultBanner, recordEnemyAcDeduction, recordEnemySaveOrPercDeduction, isWallTile, forcedMoveAway, applyDamageToCombatant, spendActions, resolvePreparedAid, triggerReactiveStrikes, executeStrike },attacker, target, weapon, options);

  /** Handle tile clicks for movement or token selection. */
  const lastMoveTap=useRef<{key:string;time:number}|null>(null);
  const [drawnPath,setDrawnPath]=useState<readonly string[]|null>(null);
  const [movementAim,setMovementAim]=useState<{x:number;y:number}|null>(null);
  const [multiAreaAims,setMultiAreaAims]=useState<readonly {x:number;y:number}[]>([]);
  const castProfile=activeCombatant&&pendingSpellCast?primitiveSpellRow(pendingSpellCast.spell,activeCombatant,pendingSpellCast.actionCost,castChoiceRef.current?.programChoice):undefined;
  const multiAreaLayout=castProfile?.multiArea;
  const [areaExcludedIds,setAreaExcludedIds]=useState<readonly string[]>([]);
  const areaExclusionLimit=activeCombatant&&castProfile?emanationExclusionLimit(activeCombatant,castProfile):0;
  const areaExclusionCandidates=activeCombatant&&castProfile&&areaExclusionLimit?emanationCandidates(combatantSnapshot.state,activeCombatant,castProfile,{encounter,tileMap})?.filter(c=>c.id===activeCombatant.id||visiblePlanningTarget(activeCombatant,c))??[]:[];
  const areaIncludedIds=activeCombatant&&castProfile&&areaExclusionLimit?primitiveEmanationTargets(combatantSnapshot.state,activeCombatant,castProfile,{encounter,tileMap},areaExcludedIds):undefined;
  useEffect(()=>{setBoardAim(null);setSpellAimTargetId(null);setSpellHoverTile(null);setMultiAreaAims([]);setAreaExcludedIds([]);},[pendingSpellCast,activeCombatant?.id,round,turnIndex]);
  useEffect(()=>{setAbilityAimDraft(null);},[pendingSpellCast,activeCombatant?.id,round,turnIndex]);
  useEffect(()=>{if(moveMode!=='none')setAbilityAimDraft(null);},[moveMode]);
  useEffect(()=>{setMovementAim(null);setDrawnPath(null);lastMoveTap.current=null;},[moveMode,activeCombatant?.id,activeCombatant?.x,activeCombatant?.y,round,turnIndex,chargeDraft,pendingSpellCast]);
  const canDrawMovement=!!activeCombatant&&(moveMode==='stride'||moveMode==='step'||moveMode==='crawl'||moveMode==='climb'||moveMode==='tumble'||moveMode==='fly'||moveMode==='sneak'||moveMode==='swim');
  const movementPreview=useMemo(()=>{
    if(!movementAim)return;
    const key=tileKey(movementAim.x,movementAim.y);
    if(!drawnPath)return reachableCells.get(key);
    if(!activeCombatant||!canDrawMovement)return;
    return (moveMode==='fly'?reviewedHorizontalFlightCells(activeCombatant,encounter,tileMap,combatants,drawnPath,encounterRoundSeconds(trustedStartSeconds,round)):computeReachableCells(activeCombatant,encounter,tileMap,combatants,moveMode,undefined,false,drawnPath,5,encounterRoundSeconds(trustedStartSeconds,round))).get(key);
  },[movementAim,drawnPath,activeCombatant,canDrawMovement,moveMode,reachableCells,encounter,tileMap,combatants,trustedStartSeconds,round]);
  const previewDrawnMovement=(path:readonly string[])=>{
    if(!canDrawMovement||!activeCombatant||interactionBlocked()||!path.length)return;
    const [x,y]=path[path.length-1].split(',').map(Number);
    setDrawnPath(path);setMovementAim({x,y});lastMoveTap.current=null;
  };
  const stepper=scoundrelStepDraft?storedCombatants.find(c=>c.id===scoundrelStepDraft.actorId):undefined;
  const canStep=!!stepper&&turnOwner?.id===stepper.id&&round===scoundrelStepDraft!.round&&stepper.x===scoundrelStepDraft!.x&&stepper.y===scoundrelStepDraft!.y&&battleOutcome==='active';
  useEffect(()=>{if(scoundrelStepDraft&&!canStep&&!resolverPending)setScoundrelStepDraft(null);},[scoundrelStepDraft,canStep,resolverPending]);
  const mapChoice=useBoardMapChoice({viewportRef,getCameraView,toMapPlane,centerCameraOn,blocked:checkpointBlocked,resolverPending,respondToPilot,boardChoice,setBoardChoice,
    shown:combatantSnapshot.pending?.workingState??storedCombatants,
    scoundrel:canStep?{draft:scoundrelStepDraft!,actorId:stepper!.id,state:storedCombatants,geometry:boardStrikeGeometry(),stay:()=>setScoundrelStepDraft(null),step:({x,y})=>{
      const geometry=boardStrikeGeometry();
      setScoundrelStepDraft(null);
      triggerUnitSlide([stepper!.id],stepper!.x,stepper!.y,x,y,stepper!.side);
      setCombatants(prev=>settleScoundrelStep(prev,stepper!.id,x,y,geometry));
      pushLog({actorName:stepper!.name,side:'pc',action:'Scoundrel · Step (free)',detail:'Moved 5 ft after Feint.'});
    }}:undefined});
  /** A tap on the map while a question is open. Moving the map is not a tap. */
  const tapMapChoice=(at:{x:number;y:number}|undefined,creatureId?:string)=>{if(!dragStateRef.current.moved&&!pilotBusyRef.current)mapChoice?.tap(at,creatureId);};
  const mapFocus=battleMapFocus({resolving:!!mapChoice||!!resolverPending||checkpointBlocked,reaction:!!pendingReaction,fortune:!!pendingHeroReroll,spell:!!pendingSpellCast,ability:!!abilityAimDraft,reposition:!!repositionDraft&&repositionDraft.actorId===activeCombatant?.id&&repositionDraft.targetId===selectedTarget?.id,movement:moveMode!=='none'});
  const mapPresentation=battleMapPresentation(mapFocus);
  useEffect(()=>{if(repositionDraft&&(pendingSpellCast||abilityAimDraft||moveMode!=='none'||repositionDraft.actorId!==activeCombatant?.id||repositionDraft.targetId!==selectedTarget?.id))setRepositionDraft(null);},[repositionDraft,pendingSpellCast,abilityAimDraft,moveMode,activeCombatant?.id,selectedTarget?.id]);
  const interactionBlocked=()=>checkpointBlocked||battleOutcome!=='active'||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||pilotBusyRef.current;
  const [aimIssue,setAimIssue]=useState<string|null>(null);
  useEffect(()=>setAimIssue(null),[pendingSpellCast,activeCombatant?.id,round,turnIndex]);
  const clearMovementPreview=()=>{setMovementAim(null);setDrawnPath(null);lastMoveTap.current=null;};
  const firstChargePreview=useMemo(()=>moveMode==='sudden_charge'&&activeCombatant&&chargeDraft?.actorId===activeCombatant.id&&chargeDraft.first?projectChargeFirstStride(activeCombatant,chargeDraft.first,encounter,tileMap,combatants):undefined,[activeCombatant,moveMode,chargeDraft,encounter,tileMap,combatants]);
  const routeDetails=useMemo(()=>activeCombatant&&movementPreview?previewMovementRoute(firstChargePreview?.actor??activeCombatant,moveMode,movementPreview,combatants,visibleTileMap,hazardsDisabled,knownTrapKeys,dmMode):undefined,[activeCombatant,firstChargePreview,moveMode,movementPreview,combatants,visibleTileMap,hazardsDisabled,knownTrapKeys,dmMode]);
  const forcedDraft:BoardActionDraft|undefined=activeCombatant&&repositionDraft&&selectedTarget?.id===repositionDraft.targetId&&repositionDraft.actorId===activeCombatant.id?{actorId:activeCombatant.id,kind:'ability',label:'Reposition',actionCost:1,aim:repositionPreview??null,targetIds:[repositionDraft.targetId],ready:!!repositionPreview&&!interactionBlocked()&&canPay(activeCombatant,1,'reposition'),warnings:repositionPreview&&repositionPreview.distanceFt>5?['Success: '+(repositionResult(repositionPreview,false)?.cost??0)+' ft · Critical success: '+repositionPreview.distanceFt+' ft']:undefined}:undefined;
  const movementDraft:BoardActionDraft|undefined=activeCombatant&&moveMode!=='none'?{actorId:activeCombatant.id,kind:'movement',label:moveMode.replace(/_/g,' '),actionCost:moveMode==='sudden_charge'||moveMode==='long_jump'?2:1,aim:movementAim,ready:!!movementPreview&&!interactionBlocked()&&canPay(activeCombatant,moveMode==='sudden_charge'||moveMode==='long_jump'?2:1,moveMode),warnings:routeDetails?.warnings.map(w=>w.label),issue:drawnPath&&!movementPreview?'Invalid route':undefined}:undefined;
  const toggleAreaExclusion=(id:string)=>{
    if(interactionBlocked()||!areaExclusionLimit||!areaExclusionCandidates.some(c=>c.id===id))return;
    setAreaExcludedIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):prev.length<areaExclusionLimit?[...prev,id]:prev);
  };
  const selectSpellTargetId=(id:string,allocate=true)=>{
    if(interactionBlocked()||!pendingSpellCast||!activeCombatant)return;
    const target=spellTargetingInfo.validTargets.find(c=>c.id===id);
    if(!target){if(allocate){setAimIssue('Choose an available target');setSpellAimTargetId(null);setBoardAim(null);setRunicTargetId(null);}return;}
    setAimIssue(null);
    if(runicTargetId&&runicTargetId!==target.id)setRunicTargetId(null);
    setSpellAimTargetId(target.id);setBoardAim({x:target.x,y:target.y});
    if(allocate){
      const result=previewSpellTargetPick(warpedCaster(activeCombatant,castChoiceRef.current?.warpFrom,tileMap),pendingSpellCast.spell,pendingSpellCast.actionCost,target,multiSpellTargetIds,combatants,spellTargetingInfo.effectiveRangeFt,encounter,tileMap);
      if(!result.ok){setAimIssue(result.reason);return;}
      if(result.targetIds)setMultiSpellTargetIds(result.targetIds);
      if(result.weaponTargetId)setRunicTargetId(result.weaponTargetId);
    }
  };
  const selectSpellAim=(x:number,y:number,allocate=true)=>{
    if(interactionBlocked()||!pendingSpellCast||!activeCombatant)return;
    if(spellTargetingInfo.mode==='tile'){
      setAimIssue(null);setSpellAimTargetId(null);setBoardAim({x,y});setSpellHoverTile({x,y});return;
    }
    const occupants=spellTargetingInfo.validTargets.filter(c=>occupiesSquare(c,x,y));
    const target=occupants.find(c=>c.id===spellAimTargetId)??occupants[0];
    if(!target){if(allocate){setAimIssue('Choose an available target');setSpellAimTargetId(null);setBoardAim(null);setRunicTargetId(null);}return;}
    selectSpellTargetId(target.id,allocate);
  };
  const spellAimTarget=spellTargetingInfo.validTargets.find(c=>c.id===spellAimTargetId);
  const multiAreaPreview=multiAreaLayout&&activeCombatant&&pendingSpellCast&&boardAim?planReviewedMultiAreaCast(warpedState(combatantSnapshot.state,activeCombatant.id,castChoiceRef.current?.warpFrom,tileMap),activeCombatant.id,pendingSpellCast.spell,multiAreaLayout,[...multiAreaAims,boardAim],encounter,tileMap,true):undefined;
  const multiAreaCommitted=multiAreaLayout&&activeCombatant&&pendingSpellCast&&multiAreaAims.length?planReviewedMultiAreaCast(warpedState(combatantSnapshot.state,activeCombatant.id,castChoiceRef.current?.warpFrom,tileMap),activeCombatant.id,pendingSpellCast.spell,multiAreaLayout,multiAreaAims,encounter,tileMap,true):undefined;
  const multiAreaProgress=multiAreaLayout?{confirmed:multiAreaAims.length,total:multiAreaLayout.keys.length,group:multiAreaLayout.keys[multiAreaAims.length],plans:multiAreaCommitted?.ok?multiAreaCommitted.plans:[],canFinish:multiAreaLayout.minimum!==undefined&&multiAreaAims.length>=multiAreaLayout.minimum&&!!multiAreaCommitted?.ok&&multiAreaCommitted.targetIds.length>0}:undefined;
  const undoMultiArea=()=>{if(!interactionBlocked()&&multiAreaAims.length){setMultiAreaAims(prev=>prev.slice(0,-1));setBoardAim(null);setSpellHoverTile(null);}};
  const spellAimReady=!!pendingSpellCast&&!!activeCombatant&&(
    multiAreaLayout?!!multiAreaPreview?.ok&&(multiAreaAims.length+1<multiAreaLayout.keys.length||multiAreaPreview.targetIds.length>0):spellTargetingInfo.mode==='fixed'||(spellTargetingInfo.mode==='tile'?!!boardAim&&spellTargetingInfo.previewCells.size>0:!!spellAimTarget)
  )&&(!areaExclusionLimit||!!areaIncludedIds?.length)&&!forceBarrageProjectiles(pendingSpellCast.spell,activeCombatant.level,pendingSpellCast.actionCost)&&(pendingSpellCast.spell.manualOnly||!spellTargetCount(pendingSpellCast.spell));
  const castPreview=activeCombatant&&pendingSpellCast&&castChoiceRef.current?previewCastExecution({...activeCombatant,castScene:combatants},{...castChoiceRef.current,actionCost:pendingSpellCast.actionCost}):undefined;
  const castResourcesReady=!!activeCombatant&&!!pendingSpellCast&&!interactionBlocked()&&canPay(activeCombatant,pendingSpellCast.actionCost)&&(!castPreview||castPreview.ok);
  const spellDraft:BoardActionDraft|undefined=activeCombatant&&pendingSpellCast?{actorId:activeCombatant.id,kind:'spell',label:pendingSpellCast.spell.name,actionCost:pendingSpellCast.actionCost,aim:boardAim,targetIds:areaExclusionLimit?areaIncludedIds??[]:multiAreaPreview?.ok?multiAreaPreview.targetIds:spellTargetingInfo.previewTargetIds.length?spellTargetingInfo.previewTargetIds:multiSpellTargetIds.length?multiSpellTargetIds:spellAimTarget?[spellAimTarget.id]:[],ready:spellAimReady&&castResourcesReady,resource:castResourceLabel(castPreview),issue:aimIssue??(multiAreaPreview&&!multiAreaPreview.ok?multiAreaPreview.reason:castPreview&&!castPreview.ok?'Casting option no longer available':undefined)}:undefined;
  const finishMultiArea=()=>{if(!pendingSpellCast||!castResourcesReady||!multiAreaProgress?.canFinish)return;executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,null,null,{areaAims:multiAreaAims});};
  const confirmSpellAim=()=>{
    if(!spellDraft?.ready||!pendingSpellCast)return;
    if(areaExclusionLimit){executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,null,null,{areaExcludedIds});return;}
    if(multiAreaLayout){
      if(!boardAim||!multiAreaPreview?.ok)return;
      const aims=[...multiAreaAims,boardAim];
      if(aims.length<multiAreaLayout.keys.length){setMultiAreaAims(aims);setBoardAim(null);setSpellHoverTile(null);return;}
      executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,null,null,{areaAims:aims});return;
    }
    executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,spellAimTarget??null,spellAimTarget?{x:spellAimTarget.x,y:spellAimTarget.y}:boardAim,pendingSpellCast.deliveryId?{deliveryId:pendingSpellCast.deliveryId}:undefined);
  };
  const previewMovementAim=(x:number,y:number)=>{
    if(interactionBlocked()||!reachableCells.has(tileKey(x,y)))return;
    if(movementAim?.x!==x||movementAim?.y!==y)setDrawnPath(null);
    setMovementAim({x,y});
  };
  const confirmMovementAim=()=>{
    if(!movementDraft?.ready||!movementAim||!movementPreview)return;
    const {x,y}=movementAim;
    const confirmedCells=new Map(reachableCells);confirmedCells.set(tileKey(x,y),movementPreview);
    setMovementAim(null);setDrawnPath(null);lastMoveTap.current=null;
    executeBoardMovement({ activeCombatant, moveMode, assuranceChoice:moveAssurance, canPay, pushLog, setMoveMode, reachableCells:confirmedCells, chargeDraft, boardStrikeGeometry, storedCombatants, setChargeDraft, reloadMoveChoice, dispatchBoardTransaction, pilotSequence, tileMap, dispatchGroundMove, combatants, setCombatants, spendActions, applyDamageToCombatant, triggerUnitSlide, encounterLevel, triggerReactiveStrikes, stealthShelterFrom }, x, y);
  };
  const handleTileClick = (x: number, y: number) => {
    if(mapChoice){tapMapChoice({x,y});return;}
    if (dragStateRef.current.moved||interactionBlocked()) return;

    if(mapFocus==='spell'){selectSpellAim(x,y);return;}
    if(mapFocus==='ability'){selectAbilityAim(x,y);return;}
    if(mapFocus==='reposition'){selectRepositionAim(tileKey(x,y));return;}
    const occupant = combatants.find((c) => !c.defeated && occupiesSquare(c,x,y));
    if (occupant && moveMode === 'none') {
      setSelectedTargetId(occupant.id);
      setInspectedTile(null);
      return;
    }

    if (moveMode === 'none') {
      setInspectedTile({ x, y });
      return;
    }

    if(interactionBlocked()||!reachableCells.has(tileKey(x,y)))return;
    const key=tileKey(x,y),time=Date.now(),previous=lastMoveTap.current;
    if(previous?.key===key&&time-previous.time<=400&&movementAim?.x===x&&movementAim.y===y&&movementPreview){
      confirmMovementAim();return;
    }
    lastMoveTap.current={key,time};previewMovementAim(x,y);
  };

  /**
   * Spell Casting Entry Point: enters interactive target selection on the Flip-Mat
   * for targeted / AoE / Darkness / Summon / Single-Ally spells, or casts immediately for Self/Emanation/Light.
   */
  const initiateSpellCast = (spellOrOption: SpellEntry | CastOption, actionOverride?: 1 | 2 | 3, slotRank?: number, programChoice?:string) => {
    setBloodMagicSelection('');
    setOvertureSkill(undefined);
    initiateBoardSpellCast({ shaped:!!spellshapeActive||reachSpellActive||widenSpellActive, activeCombatant, selectedTarget, strikeGeometry:()=>boardStrikeGeometry().strike, tryNativeForceFling, tryNativeThunderousStrike, dispatchSpinningStaff:request=>dispatchBoardTransaction(request,boardStrikeGeometry()), nextSpinningStaffId:()=> 'board:spinning-staff:'+(++pilotSequence.current), tryNativeForceFang, encounter, tileMap, spendActions, combatants, spellstrikeTarget, activeActionsRemaining, executeStrike, setCombatants, setSpellstrikeTarget, pushLog, canPay, castChoiceRef, executeSpellCast, setAdjNote, setShowAdjudicate, setPendingSpellCast, setSpellHoverTile, setMoveMode, setRunicTargetId, setMultiSpellTargetIds, focusActionAndReturn,setBoardChoice,
      pickSquare:(title,group,squares,onPick)=>setBoardChoice({title,options:squares.map(p=>({label:'Square '+(p.x+1)+', '+(p.y+1),square:{x:p.x,y:p.y,group}})),onPick:i=>onPick(squares[i])}) }, spellOrOption, actionOverride, slotRank,programChoice);
  };

  /**
   * Spell Casting Execution Engine (called after target selection or immediately for Self/Emanation spells)
   */
  const { rollBaneSaves, sustainAura,canSustainAura,cackleAura } = createBoardAuraActions({ combatants,turnOwnerId:turnOwner?.id, tileMap, pushLog, round, canPay, spendActions, setCombatants });
  const executeSpellCast = (
    spell: SpellEntry,
    cost: 1 | 2 | 3,
    chosenTarget?: Combatant | null,
    chosenTile?: { x: number; y: number } | null,
    selection?: {counteractGroupId?:string;areaExcludedIds?:readonly string[];areaAims?:readonly {x:number;y:number}[];deliveryId?:string;weaponId?:string;targetIds?:readonly string[];sizeMode?:'Large'|'Huge';lingering?:boolean;fortissimo?:boolean;harmonize?:boolean;extendBoost?:boolean;gustingAfter?:{x:number;y:number};gusting?:GustingChoice}
  ): void => {
    if (activeCombatant && (activeCombatant.side === 'pc' || activeCombatant.side === 'ally')) {
      const isHealing = Boolean(spell.healFormula || spell.traits?.some((t) => t.toLowerCase() === 'healing'));
      if (spell.areaRadiusFt && spell.areaRadiusFt > 0) {
        recordEnemyObservation({ kind: 'area_effect', actorId: activeCombatant.id, radiusFt: spell.areaRadiusFt, damageType: spell.damageType });
      } else {
        recordEnemyObservation({ kind: 'spell_seen', actorId: activeCombatant.id, damageType: spell.damageType, isHealing });
      }
    }
    executeLegacyBoardSpell({ setBoardChoice,recastSpell:executeSpellCast,beginCast:(actorId,cast)=>{const id='board:cast-start:'+(++pilotSequence.current);begunCast.current={id,cast};if(!dispatchBoardTransaction(beginCastRequest(id,actorId),boardStrikeGeometry()))begunCast.current=undefined;},reviewedAuras, setReviewedAuras, setConsumablesUsedByPc, encounter, restored, combatantSnapshot, setCombatantSnapshot, tileMap, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, setPilotError, resolverPending, combatants, round, spellshapeActive, reachSpellActive, widenSpellActive, setReachSpellActive, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, setLightSources, lightSources, darknessZones, setDarknessZones, focusActionAndReturn, overtureSkill, setPendingSpellCast, bloodMagicSelection, castChoiceRef, setSpellHoverTile, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, setControlledUnitId, battleOutcome, turnOwner, checkpointBlocked, activeCombatant, canPay, pushLog, boardStrikeGeometry, spawnFloat, spawnVfx, spawnSaveOverlay, spawnImmunityOverlay, showResultBanner, recordEnemyAcDeduction, forcedMoveAway, applyDamageToCombatant, healCombatant, spendActions, runChecksWithHeroPoints, triggerReactiveStrikes, rollBaneSaves },spell, cost, chosenTarget, chosenTile, selection);
  };

  // A cast that waited for reactions to its start goes on once they are settled, however they went.
  const begunCast=useRef<{id:string;cast:Parameters<typeof executeSpellCast>}|undefined>(undefined);
  useEffect(()=>{
    const waiting=begunCast.current;
    if(!waiting||resolverPending||combatantSnapshot.receipts.at(-1)?.request.id!==waiting.id)return;
    begunCast.current=undefined;
    const caster=combatants.find(c=>c.id===combatantSnapshot.receipts.at(-1)!.request.actorId);
    if(!caster||caster.defeated||caster.currentHp<=0){
      castChoiceRef.current=null;setPendingSpellCast(null);
      if(caster)pushLog({actorName:caster.name,side:caster.side,action:waiting.cast[0].name,detail:caster.name+' goes down before the spell is cast.'});
      return;
    }
    executeSpellCast(...waiting.cast);
  },[combatantSnapshot,resolverPending]);

  /**
   * Class Feats Execution (Sudden Charge, Vicious Swing, Double Slice, Slam Down,
   * Intimidating Strike, Rage, Hunt Prey, Hunted Shot, Flurry of Blows, Confident Finisher,
   * Spellstrike, Elemental Blast, Exploit Vulnerability, Devise a Stratagem, Reach Spell, Custom Resolved!)
   */
  const dispatchEquipment=(actor:Combatant,id:EquipmentActionId,selection:EquipmentSelection)=>{
    const base=boardStrikeGeometry();
    const geometry=id===PICKUP_ITEM||id===RELEASE_ITEM?looseItemGeometry(combatantSnapshot,base):base;
    const plan=planEquipmentAction(combatantSnapshot.state,actor.id,id,selection,geometry);
    if(plan.route==='legacy')return false;
    if(plan.route==='rejected'){pushLog({actorName:actor.name,side:actor.side,action:'Equipment unavailable',detail:plan.reason});return true;}
    dispatchBoardTransaction(equipmentRequest('board:equipment:'+(++pilotSequence.current),actor.id,id,selection),geometry);
    return true;
  };
  const changeHeldEquipment=(weapon:WeaponAttack|null,draw:boolean)=>{
    const actor=activeCombatant;if(!actor||actor.side!=='pc'||!canPay(actor,1)||cannotAct(actor)||hasCondition(actor,'Restrained'))return;
    if(dispatchEquipment(actor,draw?'basic:draw':'basic:stow',weapon?{kind:'weapon',weaponId:weapon.id}:{kind:'shield'}))return;
    const next=weapon?equipWeapon(actor,weapon,draw):equipShield(actor,draw);if(!next)return;
    spendActions(actor.id,1);
    if(hasCondition(actor,'Grabbed')&&rollD20()<5){pushLog({actorName:actor.name,side:'pc',action:'Interact',detail:'Failed Grabbed flat check.'});return;}
    triggerReactiveStrikes(actor,actor,'Interact with equipment','manipulate');
    setCombatants(prev=>refreshEidolonWeaponLinks(prev.map(c=>c.id===actor.id?{...c,...next,conditions:!weapon&&!draw?removeCondition(c.conditions,'Shield Raised'):c.conditions}:c)));
    pushLog({actorName:actor.name,side:'pc',action:draw?'Draw (1◆)':'Stow (1◆)',detail:weapon?.name??actor.shield?.name??'Shield'});
  };
  const {tryAnimatedTree,tryFireSpellgun,tryNativeBomb,tryNativeAbility,tryNativeBlast,tryNativeForceFling,tryNativeThunderousStrike,tryNativeForceFang,tryNativeDamageItem,tryNativeHealingItem,tryNativeDamageFeat,tryNativeMonsterAbility}=createNativeDamageRoutes({dispatchBoardTransaction,activeCombatant,turnOwner,combatantSnapshot,boardStrikeGeometry,blocked:()=>interactionBlocked()||!!pendingSpellCast,pilotSequence,pilotBusyRef,pilotOwnerRef,setPilotError,setSpellshapeActive,setCombatantSnapshot,setConsumablesUsedByPc,setBoardChoice,enemyBattleMemoryRef});
  const {resolveDragonbloodBreath,resolvePsiBurst}=createBoardPlayerSaveActions({activeCombatant,turnOwner,combatants,round,nowSeconds:encounterRoundSeconds(trustedStartSeconds,round),encounter,tileMap,lightSources,darknessZones,blocked:()=>interactionBlocked()||!!pendingSpellCast,tryNativeAbility,setCombatants,setReachSpellActive,applyDamageToCombatant,pushLog});
  const selectAbilityAim=(x:number,y:number,targetId?:string)=>{
    if(interactionBlocked()||!abilityAimDraft)return;
    if(abilityAimDraft.ability?.kind==='flying-flame'){if(activeCombatant){const path=drawFlight(activeCombatant,abilityAimDraft.path??[],{x,y});setAbilityAimDraft({...abilityAimDraft,path,aim:path.at(-1)??null});}return;}
    setAbilityAimDraft({...abilityAimDraft,aim:{x,y},targetId});
  };
  const abilityAimTarget=abilityAimDraft?.aim&&activeCombatant?combatants.find(c=>visiblePlanningTarget(activeCombatant,c)&&occupiesSquare(c,abilityAimDraft.aim!.x,abilityAimDraft.aim!.y)):undefined;
  const dragonBreath=activeCombatant?.eidolonFeatureSourceId===DRAGON_EIDOLON;
  const areaGeometry=abilityAimDraft?.kind==='area'?boardStrikeGeometry().strike:undefined;
  const areaAim=abilityAimDraft?.ability&&areaGeometry&&activeCombatant?aimAreaAbility(combatants,activeCombatant,abilityAimDraft.ability,abilityAimDraft,areaGeometry):undefined;
  const abilityAimPreview=areaAim?{area:{cells:areaAim.cells??new Set<string>()},targets:areaAim.targetIds.map(id=>({id}))}:abilityAimDraft?.aim&&activeCombatant&&turnOwner?
    abilityAimDraft.kind==='breath'?(dragonBreath?planEidolonDragonBreath:planDragonbloodBreath)(combatants,activeCombatant.id,turnOwner.id,round,abilityAimDraft.aim,encounter,tileMap):undefined:undefined;
  const abilityAimReady=!!abilityAimDraft&&!!activeCombatant&&!!turnOwner&&(abilityAimDraft.kind==='area'?!!(areaAim?.request||areaAim?.choice||areaAim?.feat||areaAim?.sustain||areaAim?.blast)&&canPay(activeCombatant,areaAim.actions):abilityAimDraft.kind==='breath'?!!abilityAimPreview:!!abilityAimTarget&&!!abilityAimDraft.mode&&!!planPsiBurst(combatants,activeCombatant.id,abilityAimTarget.id,turnOwner.id,round,abilityAimDraft.mode,encounter,tileMap));
  const abilityDraft:BoardActionDraft|undefined=activeCombatant&&abilityAimDraft?{actorId:activeCombatant.id,kind:'ability',label:areaAim?.label??(abilityAimDraft.kind==='breath'?(dragonBreath?'Dragon Breath':'Breath of the Dragon'):'Psi Burst'),actionCost:areaAim?.actions??(abilityAimDraft.kind==='breath'?2:1),aim:areaAim?.around?undefined:abilityAimDraft.aim,resource:areaAim?.usesUp,issue:areaAim?.issue,ready:abilityAimReady&&!interactionBlocked(),targetIds:abilityAimPreview?.targets.map(t=>t.id).filter(id=>combatants.some(c=>c.id===id&&visiblePlanningTarget(activeCombatant,c)))??(abilityAimTarget?[abilityAimTarget.id]:[])}:undefined;
  /** Plays the aimed blast, first asking for the square of a junction that moves someone after it. */
  const confirmBlast=({choice,targetId,after}:NonNullable<AreaAbilityAim['blast']>)=>{
    const strike=boardStrikeGeometry().strike,target=combatants.find(c=>c.id===targetId);
    if(!after||!strike||!target||!activeCombatant){castElementalBlast(choice,targetId);return;}
    const squares=after==='water'?[...waterJunctionPaths(storedCombatants,target,strike).keys()].map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};}):airJunctionDestinations(storedCombatants,activeCombatant,after,'after',strike);
    const group=after==='water'?'Move '+target.name:after==='step'?'Step':'Stride';
    setBoardChoice({title:after==='water'?'Water junction: if the blast hits':'Air junction: after the blast',...(squares.length?{}:{text:'There is no open square to move to.'}),
      options:[...squares.map(p=>({label:'Square '+(p.x+1)+', '+(p.y+1),square:{...p,group}})),{label:'Blast without moving'}],
      onPick:i=>{const destination=squares[i];castElementalBlast(destination?{...choice,movementJunction:after==='water'?{kind:'water',destination}:{kind:'air',mode:after,timing:'after',destination}}:choice,targetId);}});
  };
  const confirmAbilityAim=()=>{
    if(!abilityDraft?.ready||!abilityAimDraft)return;
    if(areaAim){
      setAbilityAimDraft(null);
      if(areaAim.request){dispatchBoardTransaction({...areaAim.request,id:'board:innovation-line:'+(++pilotSequence.current)},boardStrikeGeometry());return;}
      if(areaAim.blast){confirmBlast(areaAim.blast);return;}
      if(areaAim.feat){
        const {actionId,targetId,mode}=areaAim.feat,actorId=activeCombatant!.id;
        const send=(key?:string)=>dispatchBoardTransaction(l4ClassFeatRequest('board:class-feat:'+(++pilotSequence.current),actorId,actionId,targetId?[targetId]:[],key===undefined?undefined:{mode:key}),boardStrikeGeometry());
        const modes=mode===undefined?l4ActionModes(combatants,actorId,actionId,targetId,boardStrikeGeometry().strike):[];
        if(modes.length>1)setBoardChoice({title:areaAim.label,options:modeOptions(modes,areaAim.label),onPick:i=>send(modes[i].key)});
        else send(mode??modes[0]?.key);
        return;
      }
      if(areaAim.sustain){dispatchBoardTransaction(sustainTerrainRequest('board:move-zone:'+(++pilotSequence.current),activeCombatant!.id,areaAim.sustain.grantId,areaAim.sustain.choice),boardStrikeGeometry());return;}
      if(areaAim.choice&&!tryNativeAbility(areaAim.choice))showResultBanner({actorName:activeCombatant!.name,actionName:areaAim.label,headline:'Cannot use '+areaAim.label,detail:'A creature in the area or a reaction is not supported; nothing was spent.',tone:'info'});
      return;
    }
    if(!abilityAimDraft.aim)return;
    if(abilityAimDraft.kind==='breath')resolveDragonbloodBreath(abilityAimDraft.aim);
    else if(abilityAimDraft.mode&&abilityAimTarget)resolvePsiBurst(abilityAimDraft.mode,abilityAimTarget);
    setAbilityAimDraft(null);
  };
  /** Puts an area ability on the map to aim; nothing is spent until it is confirmed. */
  const startAreaAim=(ability:AreaAbility)=>{
    if(interactionBlocked()||!activeCombatant||pendingSpellCast)return;
    const strike=boardStrikeGeometry().strike,pickable=strike&&aimAreaAbility(combatants,activeCombatant,ability,{},strike)?.pickable;
    const aim=ability.kind==='flying-flame'||ability.kind==='moved-area'?null:pickable?selectedTarget&&pickable.includes(selectedTarget.id)?selectedTarget:null:selectedTarget??inspectedTile;
    setMoveMode('none');setAbilityAimDraft({kind:'area',ability,aim:aim?{x:aim.x,y:aim.y}:null,...(pickable&&aim?{targetId:selectedTarget?.id}:{})});
  };
  const handleDragonbloodBreath=()=>{
    if(interactionBlocked()||!activeCombatant||!(dragonBreath?turnOwner&&canEidolonDragonBreath(combatants,activeCombatant,turnOwner.id,round,encounter.id):canDragonbloodBreath(activeCombatant,round,encounter.id))||pendingSpellCast)return;
    setMoveMode('none');setAbilityAimDraft({kind:'breath',aim:selectedTarget?{x:selectedTarget.x,y:selectedTarget.y}:null});
  };
  const handlePsiBurst=(mode:PsiBurstMode)=>{
    if(interactionBlocked()||!activeCombatant||pendingSpellCast)return;
    setMoveMode('none');setAbilityAimDraft({kind:'psi',mode,aim:selectedTarget?{x:selectedTarget.x,y:selectedTarget.y}:null});
  };
  const handlePsycheAction=(action:PsycheAction,mode?:'heal'|'mental')=>{
    if(!activeCombatant||!turnOwner||checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||pendingSpellCast||battleOutcome!=='active')return;
    const run=(state:Combatant[])=>planPsycheAction(state,activeCombatant.id,turnOwner.id,action,tileMap,selectedTarget?.id,mode);
    const result=run(combatants);
    if(!result.ok){pushLog({actorName:activeCombatant.name,side:'pc',action,detail:result.reason});return;}
    setCombatants(prev=>{const next=run(prev);return next.ok?next.state:prev;});
    setReachSpellActive(false);
    pushLog({actorName:activeCombatant.name,side:'pc',action,detail:result.detail});
  };
  const alchemyBusy=()=>!activeCombatant||!turnOwner||checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||pendingSpellCast||battleOutcome!=='active';
  /** Dispatch a rules-engine plan against the rendered state, then commit it against the latest state. */
  const runEnginePlan=<R extends {ok:true;state:Combatant[];detail:string}|{ok:false;reason:string}>(action:string,run:(state:Combatant[])=>R):Extract<R,{ok:true}>|undefined=>{
    if(alchemyBusy()||!activeCombatant)return;
    const first=run(combatants);
    if(!first.ok){pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action,detail:(first as {reason:string}).reason});return;}
    setCombatants(prev=>{const next=run(prev);return next.ok?(next as Extract<R,{ok:true}>).state:prev;});
    setReachSpellActive(false);
    return first as Extract<R,{ok:true}>;
  };
  const handleQuickAlchemy=(choice:QuickAlchemyChoice,assistantId?:string)=>{
    if(!activeCombatant||!turnOwner)return;
    const label=choice.mode==='tincture'?'Quick Tincture (1◆)':'Quick Alchemy (1◆)';
    const r=runEnginePlan(label,s=>planQuickAlchemy(s,activeCombatant.id,turnOwner.id,choice,round,assistantId,encounter.id));
    if(r)pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:assistantId?'Lab Assistant (1◆)':label,detail:r.detail+' '+(r.item.effectNote??'')});
  };
  const handleQuickBomber=(choice:QuickAlchemyChoice)=>{
    if(!activeCombatant||!turnOwner||!selectedTarget)return;
    if(tryNativeBomb({kind:'quick',choice},selectedTarget.id))return;
    const rnd=replayableRandom(),target=selectedTarget;
    const opts={damageType:choice.mode==='quick-vial'?choice.damageType:undefined,selectiveSplash:combatResearchField(activeCombatant)==='Bomber',encounterId:encounter.id};
    const r=runEnginePlan('Quick Bomber (1◆)',s=>planQuickBomber(s,activeCombatant.id,turnOwner.id,target.id,choice,round,rnd(),tileMap,opts));
    if(r)presentBombPlan({spawnVfx,applyDamageToCombatant,pushLog,showResultBanner,setCombatants,recordEnemyAcDeduction,focusActionAndReturn},activeCombatant,target,r.item.name,r.plan,'Quick Bomber (1◆)');
  };
  const handleVialHeal=(itemId:string)=>{
    if(!activeCombatant||!turnOwner)return;
    const target=selectedTarget&&selectedTarget.side===activeCombatant.side?selectedTarget:activeCombatant;
    const heal=(soothing?:string)=>{
      const rnd=replayableRandom();
      const r=runEnginePlan('Healing vial (1◆)',s=>planVialHeal(s,activeCombatant.id,turnOwner.id,target.id,itemId,rnd(),soothing));
      if(r){spawnFloat(target.x,target.y,'+'+r.restored,'heal');pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Healing vial (1◆)',detail:r.detail});}
    };
    // Soothing Vials: the healed creature picks which mental effect to save against.
    const effects=ownsSoothingVials(activeCombatant)?mentalEffects(target):[];
    if(!effects.length)return heal();
    setBoardChoice({title:'Soothing Vials',text:target.name+' may attempt a new Will save (+1 item bonus) to end one mental effect if the vial restores HP.',options:[...effects.map(e=>({label:'Save against '+e.label})),{label:'No new save'}],onPick:i=>heal(effects[i]?.key)});
  };
  const handleImproviseAdmixture=()=>{
    if(!activeCombatant||!turnOwner)return;
    const rnd=replayableRandom();
    const r=runEnginePlan('Improvise Admixture (1◆)',s=>planImproviseAdmixture(s,activeCombatant.id,turnOwner.id,rnd()));
    if(r)pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Improvise Admixture (1◆)',detail:r.detail,degree:r.degree});
  };
  const handleNudgeTheScales=()=>{
    if(!activeCombatant||!turnOwner)return;
    const target=selectedTarget&&selectedTarget.side===activeCombatant.side?selectedTarget:activeCombatant;
    const r=runEnginePlan('Nudge the Scales (1◆)',s=>planNudgeTheScales(s,activeCombatant.id,turnOwner.id,target.id,tileMap));
    if(r){spawnFloat(target.x,target.y,'+'+r.restored,'heal');pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Nudge the Scales (1◆)',detail:r.detail+' Cursebound +1.'});}
  };
  const handleWhispersOfWeakness=()=>{
    if(!activeCombatant||!turnOwner||!selectedTarget)return;
    const target=selectedTarget;
    const r=runEnginePlan('Whispers of Weakness (1◆)',s=>planWhispersOfWeakness(s,activeCombatant.id,turnOwner.id,target.id));
    if(r)pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Whispers of Weakness (1◆)',detail:r.detail+' Cursebound +1.'});
  };
  const handleForetellHarm=()=>{
    if(!activeCombatant||!turnOwner||!selectedTarget)return;
    const target=selectedTarget;
    const r=runEnginePlan('Foretell Harm (free)',s=>planForetellHarm(s,activeCombatant.id,turnOwner.id,target.id,undefined,encounterRoundSeconds(trustedStartSeconds,round)));
    if(r)pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Foretell Harm (free)',detail:r.detail+' Cursebound +1.'});
  };
  const handleTranceOfCelerity=()=>{
    if(!activeCombatant||!turnOwner)return;
    const r=runEnginePlan('Trance of Celerity (1◆)',s=>planTranceOfCelerity(s,activeCombatant.id,turnOwner.id));
    if(r)pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Trance of Celerity (1◆)',detail:r.detail+' Cursebound +1.'});
  };
  const { castElementalBlast, handleClassFeat } = createBoardClassActions({ setBoardChoice, startAreaAim, activeCombatant, tryNativeBlast, tryNativeDamageFeat, tryNativeAbility, canPay, combatants, tileMap, setAdjNote, setShowAdjudicate, spendActions, setCombatants, encounter, lightSources, darknessZones, applyDamageToCombatant, pushLog, pendingHeroReroll, initiateSpellCast, selectedTarget, activeActionsRemaining, boardStrikeGeometry, setChargeDraft, setMoveMode, spellshapeActive, setSpellshapeActive, medicineChoice, setMedicineChoice, healCombatant, storedCombatants, dispatchBoardTransaction, pilotSequence, executeStrike, round, nowSeconds:encounterRoundSeconds(trustedStartSeconds,round), setSpellstrikeTarget, setSpellQuery, setActionTab, openRecall:setRecallModalTargetId,openHuntRecall:(actorId,targetId)=>setRecallSelection({targetId,hunterId:actorId}), spawnVfx });

  /**
   * PF2e Remastered / Organized Play Recall Knowledge confirmation handler
   */
  /** Cover and concealment a creature's position gives it against one observer,
   * ignoring its current Hidden/Undetected state. */
  const stealthShelterFrom=(actor:Combatant,observer:Combatant):StealthShelter=>{
    const seen={...actor,conditions:actor.conditions.filter(c=>c.name!=='Hidden'&&c.name!=='Undetected')};
    return {cover:getEffectiveAC(seen,observer,combatants,tileMap,{ranged:true}).coverBonus,
      concealed:getTargetVisibilityState(observer,seen,encounter,tileMap,lightSources,darknessZones,false,true,encounterRoundSeconds(trustedStartSeconds,round)).state!=='observed'};
  };
  const retchSight=(source:Combatant,target:Combatant)=>!checkCreatureLine(source,target,tileMap).blocked&&['observed','concealed'].includes(getTargetVisibilityState(source,target,encounter,tileMap,lightSources,darknessZones,false,false,encounterRoundSeconds(trustedStartSeconds,round)).state);
  const inspectionNowSeconds=encounterRoundSeconds(trustedStartSeconds,round);
  const { handleConfirmRecallKnowledge,finishStratagem, handleSecretCombatCheck:legacySecretCombatCheck } = createBoardSecretChecks({ setBoardChoice,offerGuidance,preciseSight:(a,t)=>preciseSightPossible(a,t,encounter,tileMap,lightSources,darknessZones,inspectionNowSeconds),canSeeTarget:retchSight,activeCombatant, activeActionsRemaining, encounterClock:{encounterId:encounter.id,round,nowSeconds:inspectionNowSeconds},turnOwnerId:turnOwner?.id,recallModalTargetId, huntRecallActorId:recallSelection?.hunterId, combatants, tileMap, setRecallModalTargetId, spendActions, setCombatants, showResultBanner, pushLog, pendingHeroReroll, selectedTarget,
    stealthShelterFrom });
  const handleSecretCombatCheck:typeof legacySecretCombatCheck=(kind,useAssurance,inspection,clueHelperId)=>{
    // Authored concealed loose objects use the common receipt-backed Seek.
    // Keep the existing special inspection/Clue In routes until migrated.
    if(kind==='seek'&&!useAssurance&&!inspection&&!clueHelperId&&activeCombatant?.side==='pc'&&encounter.unattendedItems?.some(i=>i.concealmentDC!==undefined)){
      dispatchBoardTransaction(packSeekRequest('board:seek:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    legacySecretCombatCheck(kind,useAssurance,inspection,clueHelperId);
  };

  /**
   * PF2e Remastered Tactical Maneuvers & Skill Actions:
   * Demoralize (10-min immunity), Trip, Shove (hazard/fall trigger), Grapple, Disarm,
   * Feint, Escape (MAP + Crit Fail lock), Aid (DC 15 -> +1/+2/+3/+4 circ), Take Cover, Regrip!
   * Full MAP, Agile/Flurry/Weapon Maneuver Traits, Status penalties, and RAW Crit Failure penalties!
   */
  const handleTacticalSkill = (
    kind: 'demoralize' | 'trip' | 'shove' | 'reposition' | 'grapple' | 'disarm' | 'feint' | 'escape' | 'aid' | 'take_cover' | 'regrip',
    repositionKey?:string,
    overextend=false,
    choosePerformance=false,
    assuranceSkill?:SkillKey,
    crush?:GrappleDamageChoice,
    raisedItemActivation=false
  ): void => executeLegacyBoardSkill({ encounter, encounterLevel, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, setScoundrelStepDraft, repositionDraft, setRepositionDraft, setMoveMode, focusActionAndReturn, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, turnOwner, checkpointBlocked, activeCombatant, canPay, selectedTarget, pushLog, boardStrikeGeometry, dispatchBoardTransaction, spawnFloat, spawnVfx, spawnImmunityOverlay, showResultBanner, triggerUnitSlide, recordEnemySaveOrPercDeduction, applyDamageToCombatant, spendActions, runChecksWithHeroPoints, resolvePreparedAid },kind, repositionKey, overextend, choosePerformance, assuranceSkill,crush,raisedItemActivation);

  /**
   * Use Consumable (tracks expended items for Post-Session Character Changes!)
   */
  const handleUseConsumable = (itemId: string,mutagenSkill?:string) => {
    const item=activeCombatant?.consumables?.find(i=>i.id===itemId);
    if(item?.quickAlchemyExpiry&&compiledLight(item.equipmentSourceId)){
      if(!activeCombatant||!turnOwner)return;
      const result=runEnginePlan('Activate '+item.name,s=>planCombatLightActivation(s,activeCombatant.id,turnOwner.id,itemId,round,encounterRoundSeconds(trustedStartSeconds,round)));
      if(result)pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Activate '+item.name,detail:result.detail});
      return;
    }
    return executeBoardConsumable({ tryFireSpellgun, tryActivateAffixed:id=>{const options=activateAffixedOptions(combatantSnapshot.state,activeCombatant?.id,id,turnOwner?.id);if(!options.length)return activateAffixedIssue(combatantSnapshot.state,activeCombatant?.id,id,turnOwner?.id);const activate=(o:typeof options[number])=>dispatchBoardTransaction(activateAffixedRequest('board:activate-affixed:'+(++pilotSequence.current),activeCombatant!.id,id,o.material),boardStrikeGeometry());if(options.some(o=>o.material))setBoardChoice({title:'Which material?',options:options.map(o=>({label:o.label})),onPick:i=>{activate(options[i]);}});else activate(options[0]);return undefined;}, tryItemActivity:id=>{if(!activeCombatant)return undefined;const held=heldAreaAbility(activeCombatant,id);if(typeof held==='string')return held;startAreaAim(held);return undefined;}, tryActivateAmmunition:id=>activeCombatant?chooseAmmunitionWeapon(combatantSnapshot.state,activeCombatant.id,id,boardStrikeGeometry().strike,setBoardChoice,weaponId=>dispatchBoardTransaction(activateAmmunitionRequest('board:activate-ammunition:'+(++pilotSequence.current),activeCombatant,id,weaponId),boardStrikeGeometry())):undefined, tryApplyCoating:id=>activeCombatant?chooseCoatingTarget(combatantSnapshot.state,activeCombatant.id,id,boardStrikeGeometry().strike,setBoardChoice,(target,item)=>dispatchBoardTransaction(applyCoatingRequest('board:apply-coating:'+(++pilotSequence.current),activeCombatant.id,item,target),boardStrikeGeometry())):undefined, tryApplyPoison:id=>{const weapons=activeCombatant?poisonableWeapons(activeCombatant):[];const apply=(w:typeof weapons[number]|undefined)=>{const issue=applyPoisonIssue(activeCombatant??undefined,id,w?.id,turnOwner?.id);if(issue)return issue;dispatchBoardTransaction(applyPoisonRequest('board:apply-poison:'+(++pilotSequence.current),activeCombatant!.id,id,w!.id),boardStrikeGeometry());return undefined;};if(weapons.length<2)return apply(weapons[0]);setBoardChoice({title:'Apply poison to which weapon?',options:weapons.map(w=>({label:w.name})),onPick:i=>{const reason=apply(weapons[i]);if(reason)showResultBanner({actorName:activeCombatant!.name,actionName:'Apply Poison',headline:'Cannot apply poison',detail:reason,tone:'info'});}});return undefined;}, tryObjectItem:id=>tryBoardObjectItem(activeCombatant,combatantSnapshot.state,id,inspectedTile,boardStrikeGeometry(),dispatchBoardTransaction,()=>++pilotSequence.current,showResultBanner), pendingHeroReroll, tryNativeDamageItem, tryNativeHealingItem, tryNativeBomb:(itemId,targetId)=>tryNativeBomb({kind:'held',itemId},targetId), activeCombatant, activeActionsRemaining, combatants, selectedTarget, showResultBanner, spendActions, focusActionAndReturn, spawnVfx, applyDamageToCombatant, pushLog, tileMap, recordEnemyAcDeduction, setCombatants, healCombatant, spawnFloat, setConsumablesUsedByPc }, itemId,mutagenSkill);
  };

  /**
   * PF2e Remastered Companion, Eidolon & Minion RAW Controls
   */
  const { handleCommandOrSustainMinion, handleMatureFreeAction, handleCompanionSupport } = createBoardCompanionActions({ turnOwner, ownerActionsRemaining, linkedCompanions, activeCombatant, encounter, tileMap, combatants, spendActions, setCombatants, setControlledUnitId, setMoveMode, centerCameraOn, pushLog, boardStrikeGeometry, dispatchBoardTransaction, nextCommandId:()=> 'board:command:'+(++pilotSequence.current) });

  /**
   * End Turn: Handles Persistent Damage + DC 15 Flat Check, Frightened decay,
   * Auto-Dismissal of unsustained Summons, and Turn Advance (skipping minions/companions/eidolons!)
   */
  const retchFloor=(state:readonly Combatant[],actorId:string)=>evilEyeSickenedFloor(state,actorId,retchSight);
  const canRetch=(actor:Combatant)=>!!turnOwner&&!!planRetch(combatants,actor.id,turnOwner.id,20,retchFloor);
  const retch=(actor:Combatant)=>{
    if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return false;
    if(nativeRegeneration||!canRetch(actor))return false;
    const natural=rollD20();
    const result=planRetch(combatants,actor.id,turnOwner.id,natural,retchFloor);
    if(!result)return false;
    setCombatants(prev=>{const next=planRetch(prev,actor.id,turnOwner.id,natural,retchFloor)?.state;return next?grantAuraRecovery(prev,next,encounterRoundSeconds(trustedStartSeconds,round)):prev;});
    pushLog({actorName:actor.name,side:actor.side,action:'Retch',degree:result.degree,detail:'Fortitude save vs DC '+result.dc+'; '+(result.remaining?'Sickened '+result.remaining+' remains.':'Sickened removed.')});
    return true;
  };
  const planExpel=(state:readonly Combatant[],actor:Combatant,natural:number)=>turnOwner?planExpelWater(state,actor.id,turnOwner.id,natural,a=>reconcileAquaticBreath(a,tileMap)):undefined;
  const canExpelWater=(actor:Combatant)=>!checkpointBlocked&&!resolverPending&&!pendingReaction&&!pendingHeroReroll&&battleOutcome==='active'&&!!planExpel(combatants,actor,20);
  const expelWater=(actor:Combatant)=>{
    if(pilotBusyRef.current||!canExpelWater(actor))return false;
    const natural=rollD20(),result=planExpel(combatants,actor,natural);
    if(!result)return false;
    setCombatants(prev=>planExpel(prev,actor,natural)?.state??prev);
    pushLog({actorName:actor.name,side:actor.side,action:'Expel Water',degree:result.degree,detail:'Fortitude save vs DC '+result.dc+'; '+(result.cleared?'coughs up the water and can breathe again.':'the water stays, still holding its breath.')});
    return true;
  };
  const canPullFree=(actor:Combatant)=>!checkpointBlocked&&!resolverPending&&!pendingReaction&&!pendingHeroReroll&&battleOutcome==='active'&&!!turnOwner&&!!planPullFree(combatants,actor.id,turnOwner.id,20);
  const pullFree=(actor:Combatant)=>{
    if(pilotBusyRef.current||!turnOwner||!canPullFree(actor))return false;
    const natural=rollD20(),result=planPullFree(combatants,actor.id,turnOwner.id,natural);
    if(!result)return false;
    setCombatants(prev=>planPullFree(prev,actor.id,turnOwner.id,natural)?.state??prev);
    pushLog({actorName:actor.name,side:actor.side,action:'Pull '+result.weapon+' free',degree:result.degree,detail:'Athletics '+result.total+' vs DC '+result.dc+'; '+(result.freed?'the weapon comes loose.':'it stays stuck.')});
    return true;
  };
  const finishTurn = (recovery?:'check'|'heroic',legacyRecovery=false) => {
    if (checkpointBlocked||!turnOwner || battleOutcome !== 'active'||pendingReaction||pendingHeroReroll||resolverPending||pilotBusyRef.current) return;
    setMoveMode('none');
    setPendingSpellCast(null);
    setSpellHoverTile(null);
    setPendingHeroReroll(null);
    setReachSpellActive(false);
    setSpellstrikeTarget(null);setRunicTargetId(null);setMultiSpellTargetIds([]);setMedicineChoice(null);
    setControlledUnitId(null);

    const geometry=turnGeometry();
    const request=endTurnRequest('board:turn:'+(++pilotSequence.current),turnOwner.id,recovery);
    const compelled=compelledApproachAction(combatantSnapshot.state,turnOwner.id,geometry.approachGeometry,request.id+':approach');
    if(compelled){
      if(!dispatchBoardTransaction(compelled,geometry.approachGeometry))setPilotError('Compulsory approach movement is required before ending the turn.');
      return;
    }
    if(!legacyRecovery&&previewEndTurn(combatantSnapshot,request,geometry).allowed){
      const result=executeEndTurn(combatantSnapshot,request,geometry,combatantSnapshot.revision,new SeededRandom(Math.floor(Math.random()*0x100000000)));
      publishTurnBoundary(result);
      return;
    }
    if(nativeRegeneration||combatants.some(a=>a.temporaryTerrain?.length||a.conditions.some(c=>c.name==='Lodged Projectile'))){setPilotError('Native turn boundary unavailable; legacy advancement refused.');return;}
    if(recovery&&!legacyRecovery){
      executeBoardDyingRecovery({activeCombatant,setCombatants,pushLog,handleEndTurn:()=>finishTurn(undefined,true)},recovery==='heroic');return;
    }
    let roundOver=false;
    executeBoardTurnTransition({ turnOwner, combatants, sizeGeometry:{encounter,tileMap}, auraGeometry:{encounter,lightSources,darknessZones}, encounterStartSeconds:trustedStartSeconds, turnIndex, round, setRound:next=>{roundOver=true;setRound(next);}, setCombatants, setTurnIndex, applyDamageToCombatant, spawnVfx, spawnFloat, showResultBanner, pushLog });
    if(roundOver&&endRoundObjectives(combatants))setCombatants(prev=>settleSustainedObjectives(prev,encounter,round,objectiveProgress,tileMap).state);
  };

  /**
   * Dying Recovery Check or Hero Point Stabilize
   */
  // Reactions to a condition or a fallen ally: ask the player before play goes on.
  const awaitedResponse=openConditionResponses(combatantSnapshot.state,{encounterId:encounter.id,round,...(boardStrikeGeometry().strike?.nowSeconds!==undefined?{nowSeconds:boardStrikeGeometry().strike!.nowSeconds}:{})})[0];
  useEffect(()=>{
    if(!awaitedResponse||boardChoice||interactionBlocked())return;
    const {actorId,actionId,name,text,uses,squares}=awaitedResponse;
    if(squares){
      const modes=l4ActionModes(combatantSnapshot.state,actorId,actionId,undefined,boardStrikeGeometry().strike);
      setBoardChoice({title:name,text,answerRequired:true,options:modeOptions(modes,name),onPick:i=>{
        dispatchBoardTransaction(l4ClassFeatRequest('board:response:'+(++pilotSequence.current),actorId,actionId,[],{mode:modes[i]?.key??'skip'}),boardStrikeGeometry());
      }});
      return;
    }
    setBoardChoice({title:name,text,answerRequired:true,options:[...uses.map(({label})=>({label})),{label:'Do not use it'}],onPick:i=>{
      dispatchBoardTransaction(l4ClassFeatRequest('board:response:'+(++pilotSequence.current),actorId,actionId,[],{mode:uses[i]?.mode??'skip'}),boardStrikeGeometry());
    }});
  },[awaitedResponse?.key,boardChoice,combatantSnapshot,resolverPending,pendingReaction,pendingHeroReroll]);
  // Covering Stance: "at the end of each of your turns ... choose one ally adjacent to you".
  const endAfterCover=useRef(false);
  const handleEndTurn=()=>{
    const allies=turnOwner?.side==='pc'?coverableAllies(combatantSnapshot.state,turnOwner.id):[];
    if(!allies.length||interactionBlocked()){finishTurn();return;}
    setBoardChoice({title:'Covering Stance',text:'Choose one adjacent ally to gain lesser cover until the start of your next turn.',options:[...allies.map(a=>({label:a.name,targetId:a.id})),{label:'No one'}],onPick:i=>{
      const ally=allies[i];
      if(ally&&dispatchBoardTransaction(coverAllyRequest('board:cover:'+(++pilotSequence.current),turnOwner!.id,ally.id),boardStrikeGeometry()))endAfterCover.current=true;
      else finishTurn();
    }});
  };
  const knownFalls=useRef(new Map(combatants.map(c=>[c.id,c.lastFall?.count??0])));
  useEffect(()=>{
    // Falls come out of pushes of every kind, so they are told here and not by each of them.
    for(const c of combatants){
      const fall=c.lastFall,seen=knownFalls.current.get(c.id)??0;
      if(!fall||fall.count<=seen)continue;
      knownFalls.current.set(c.id,fall.count);
      const tried=fall.check?' ('+fall.check.statistic+' '+fall.check.total+' vs DC '+fall.check.dc+')':'';
      if(fall.saved==='edge'){spawnFloat(c.x,c.y,'HOLDS ON','miss');pushLog({actorName:c.name,side:c.side,action:'Grab an Edge',detail:'Holds on with a reaction'+tried+'.'});continue;}
      spawnFloat(c.x,c.y,fall.damage?'FALLS -'+fall.damage:'FALLS',fall.damage?'hit':'miss');
      pushLog({actorName:c.name,side:c.side,action:'Falls',detail:'Falls '+fall.feet+' ft'+(fall.damage?', takes '+fall.damage+' damage and lands prone.':fall.saved==='arrest'?' and slows the fall with a reaction':' and lands unhurt.')+(fall.saved==='arrest'?tried+'.':tried?' The reaction to stop it failed'+tried+'.':'')});
    }
  },[combatants]);
  useEffect(()=>{if(endAfterCover.current&&!resolverPending){endAfterCover.current=false;finishTurn();}},[combatantSnapshot]);
  const handleDyingRecovery = (spendHeroPoint: boolean) => {if(activeCombatant?.id===turnOwner?.id)finishTurn(spendHeroPoint?'heroic':'check');};

  /**
   * Resolve Pending PC Reaction (Shield Block / Champion's Reaction)
   */
  const handleResolveReaction = (accept: boolean,choice?:DefensiveReactionChoice): void => executeLegacyBoardReaction({ encounter, tileMap, setCombatants, combatants, pendingReaction, setPendingReaction, turnOwner, pushLog, spawnVfx, showResultBanner, applyDamageToCombatant, executeStrike },accept, choice,encounterRoundSeconds(trustedStartSeconds,round));

  /**
   * Safety auto-advance if the current turn owner becomes defeated mid-turn
   */
  useEffect(() => {
    if (checkpointBlocked || battleOutcome !== 'active' || pendingReaction || pendingHeroReroll || resolverPending || pilotBusyRef.current) return;
    if (!turnOwner || !turnOwner.defeated || blastOwner) return;
    const timer = setTimeout(() => {
      handleEndTurn();
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnOwner?.id, turnOwner?.defeated, battleOutcome, pendingReaction, pendingHeroReroll,resolverPending,blastOwner?.id]);

  // An enemy who brings others into the fight does that before anything else on its turn.
  const calling=!!dueCall(combatants,encounter,activeCombatant?.id);
  useEffect(()=>{
    if(!calling||awaitedResponse||blastOwner||interactionBlocked())return;
    const timer=setTimeout(()=>{
      const called=callCreature(combatants,encounter,round,tileMap,activeCombatant!.id);
      if(!called){handleEndTurn();return;}
      setCombatants(()=>called.state);
      pushLog({actorName:activeCombatant!.name,side:'enemy',action:called.label,detail:called.arrival.name+' joins the fight.'});
    },620);
    return ()=>clearTimeout(timer);
  },[calling,combatants,battleOutcome,pendingReaction,pendingHeroReroll,resolverPending,blastOwner?.id]);

  /**
   * Automated Enemy AI Turn Step
   */
  useEffect(() => awaitedResponse||blastOwner||calling?undefined:executeLegacyEnemyTurn({ reviewedAuras,setReviewedAuras,setCombatantSnapshot,tryNativeMonsterAbility, combatantSnapshot, encounter, restored, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, moveMode, lightSources, darknessZones, focusActionAndReturn, enemyStepDelayRef, pendingReaction, setPendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, battleOutcome, checkpointBlocked, activeCombatant, pushLog, canStand, stand, boardStrikeGeometry, dispatchBoardTransaction, dispatchGroundMove, spawnFloat, spawnVfx, spawnSaveOverlay, spawnImmunityOverlay, showResultBanner, triggerUnitSlide, applyDamageToCombatant, healCombatant, spendActions, triggerReactiveStrikes, runCounterSaveBatch, executeStrike, retch, handleEndTurn, enemyBattleMemoryRef, setEnemyBattleMemory, emitEnemyBark }), [activeCombatant, combatants, battleOutcome, pendingReaction, pendingHeroReroll,resolverPending,blastOwner?.id]);

  /** The turn of a friend who fights beside the party. */
  useEffect(()=>awaitedResponse||blastOwner?undefined:executeAllyTurn({encounter,combatantSnapshot,setCombatantSnapshot,pilotSequence,pilotBusyRef,pilotOwnerRef,resolverPending,pendingReaction,pendingHeroReroll,battleOutcome,checkpointBlocked,activeCombatant,enemyStepDelayRef,boardStrikeGeometry,dispatchBoardTransaction,handleEndTurn}),[activeCombatant,combatants,battleOutcome,pendingReaction,pendingHeroReroll,resolverPending,blastOwner?.id]);

  /**
   * Inline GM Adjudication Drawer Apply
   */
  const handleApplyAdjudication = () => {
    if(nativeRegeneration){setPilotError('Manual HP or condition changes require a native transaction.');return;}
    if(pendingHeroReroll)return;
    if (!adjNote.trim() && adjHpDelta === 0 && !adjCondition) return;
    const target = selectedTarget ?? activeCombatant;
    if (target && adjHpDelta !== 0) {
      if (adjHpDelta > 0) healCombatant(target.id, adjHpDelta);
      else applyDamageToCombatant(target.id, Math.abs(adjHpDelta), 'untyped', false, 'Adjudicated');
    }
    if (target && adjCondition) {
      const origin={sourceId:'gm',applicationId:'adjudication:'+(++pilotSequence.current)};
      setCombatants(prev=>settleCombatConditionGrants(prev,target.id,[{name:adjCondition,value:1}],origin));
    }
    const noteLine = `R${round} (${activeCombatant?.name ?? 'Party'} → ${target?.name ?? 'Scene'}): ${adjNote.trim() || 'Custom Ruling'}${adjHpDelta !== 0 ? ` [${adjHpDelta > 0 ? `+${adjHpDelta}` : adjHpDelta} HP]` : ''}${adjCondition ? ` [${adjCondition}]` : ''}`;
    setAdjudicationNotes((prev) => [...prev, noteLine]);
    pushLog({ actorName: 'Adjudicated', side: 'system', action: 'Table Ruling', detail: noteLine });
    setAdjNote('');
    setAdjHpDelta(0);
    setAdjCondition('');
    setShowAdjudicate(false);
  };

  const handleFinishEncounter = () => {
    if(battleOutcome==='active'||checkpointBlocked||pendingReaction||pendingHeroReroll||resolverPending||pilotBusyRef.current)return;
    if(battleOutcome==='defeat'&&onDefeat){onDefeat();return;}
    const result = settleEncounter({ party, combatants, initialRestrictedAuthority, encounter, completedObjectiveIds, battleOutcome, round, encounterStartSeconds:trustedStartSeconds, consumablesUsedByPc, adjudicationNotes });
    if (!result.ok) { setCheckpointWarning('Encounter settlement rejected: ' + result.reason); return; }
    onComplete(result.payload);
  };

  const {castOptions, activeFeats, impulses, visibleImpulses, pinnedSet, togglePin, visibleFeats, spellRanksPresent, visibleCasts}=useMemo(
    ()=>buildTacticalActionList(activeCombatant,activeActionsRemaining,featQuery,spellQuery,pinnedActions,setPinnedActions,combatants),
    [activeCombatant,activeActionsRemaining,featQuery,spellQuery,pinnedActions,setPinnedActions,combatants],
  );

  const cycleMapLayerMode = () => {
    setMapLayerMode((prev) =>
      prev === 'art_rules' ? 'rules_high' : prev === 'rules_high' ? 'clean_art' : 'art_rules'
    );
  };

  const inspectTileDetail = (x: number, y: number) => {
    const tile = visibleTileMap.get(tileKey(x, y));
    const terrain = tile?.terrain ?? 'open';
    const elev = tile?.elevationFt ?? 0;
    const light = computeSquareLightLevel(x, y, encounter, tileMap, lightSources, darknessZones);
    const rulesList: string[] = [];
    if (terrain === 'wall') {
      const kind = mapWallKind(tile?.label), standing = mapWall(tile), past = !!tile && seePastWall(tile);
      rulesList.push(past ? 'Blocks movement. Sight and shots pass, with cover.' : 'Impassable obstacle — blocks movement and Line of Sight.');
      if (!past) rulesList.push('Blocks light sources and casts shadow.');
      if (kind.heightFt) rulesList.push(`${kind.heightFt} ft high; fliers pass over it.`);
      rulesList.push(standing ? `${standing.hp}/${standing.maxHp} HP, Hardness ${standing.hardness}.` : 'Too massive to break in a fight.');
    } else if (terrain === 'water') {
      rulesList.push('Aquatic difficult terrain (10 ft per square; Swim or Wade).');
    } else if (tile?.mound) {
      rulesList.push('An earthen mound that fills the square and gives cover. Climb onto it (Athletics DC 15) or go around; fliers pass over.');
    } else if (terrain === 'cover') {
      rulesList.push('Low Cover (+2 circumstance bonus to AC against ranged/reach attacks).');
    } else if (terrain === 'difficult') {
      rulesList.push('Difficult Terrain (costs 10 ft of movement per square).');
    } else if (terrain === 'greater_difficult') {
      rulesList.push('Greater Difficult Terrain (costs 15 ft of movement per square).');
    } else if (terrain === 'hazard') {
      rulesList.push(hazardsDisabled?'Hazard disabled.':dmMode?`Hazard: ${tile?.hazardSaveType??'reflex'} DC ${tile?.hazardDC ?? getLevelDC(encounterLevel)} (${tile?.hazardDamage ?? '1d8'} damage).`:'Known ground hazard. Entering may require a save.');
    } else {
      rulesList.push('Open floor (5 ft movement per square).');
    }
    const sides = ([['north', tile?.raised?.north], ['west', tile?.raised?.west], ['south', visibleTileMap.get(tileKey(x, y + 1))?.raised?.north], ['east', visibleTileMap.get(tileKey(x + 1, y))?.raised?.west]] as const).filter(([, wall]) => wall);
    for (const [side, wall] of sides) rulesList.push(`${wall!.name} on the ${side} side (${wall!.hp}/${wall!.maxHp} HP, ${wall!.heightFt} ft high) — blocks movement and Line of Sight for anyone on the ground. Fliers pass over it.`);
    if (elev > 0) rulesList.push(`Elevated +${elev} ft (+2.5 ft counts as difficult step-up; +7.5 ft requires Climb).`);
    else if (elev < 0) rulesList.push(`Sunken ${elev} ft below baseline.`);
    return {
      title: tile?.label ?? (terrain === 'open' ? 'Open Floor' : terrain.replace('_', ' ')),
      subtitle: `Flip-Mat Square (${x}, ${y})`,
      badge: elev !== 0 ? `${elev > 0 ? '+' : ''}${elev} ft` : '0 ft',
      accent: terrain === 'hazard' ? ('red' as const) : ('gold' as const),
      stats: [
        { label: 'Terrain', value: terrain.replace('_', ' ') },
        { label: 'Elevation', value: `${elev >= 0 ? `+${elev}` : elev} ft` },
        { label: 'Light Level', value: light },
      ],
      sections: [{ heading: 'PF2e Tactical Rules', body: rulesList.join('\n') }],
    };
  };
  const {movementActions,tacticalSkillInfos}=useMemo(
    ()=>tacticalActionDescriptions(activeCombatant,combatants,inspectionNowSeconds),
    [activeCombatant,combatants,inspectionNowSeconds],
  );

  return { impulses,visibleImpulses,canExpelWater,expelWater,canPullFree,pullFree,tryAnimatedTree,tryNativeBomb,boardChoice,setBoardChoice,inspectionNowSeconds,canSeeTarget:retchSight,tryNativeAbility,startAreaAim,areaAim,reviewedAuras,setReviewedAuras,onDefeat,victoryNarration,regenerationIssue,nativeRegeneration,mapFocus, mapPresentation, encounter, checkpointKey, inspect, longPressProps, dmMode, setRestoration, restored, checkpointWarning, setCheckpointWarning, storedCombatants, tileMap, visibleTileMap, setCombatants, pilotSequence, pilotBusyRef, pilotError, resolverPending, combatants, turnIndex, round, selectedTargetId, setSelectedTargetId, setScoundrelStepDraft, repositionDraft, setRepositionDraft, repositionAim, repositionChoices, repositionPreview, selectRepositionAim, forcedDraft, moveMode, setMoveModeRaw, nonlethalStrikes, setNonlethalStrikes, moveAssurance, setMoveAssurance, setMoveMode, chargeDraft, setChargeDraft, setReloadMoveChoice, actionTab, setActionTab, reachSpellActive, medicineChoice, setMedicineChoice, runicTargetId, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, spellstrikeTarget, setSpellstrikeTarget, lightSources, darknessZones, objectiveProgress, completedObjectiveIds, hazardsDisabled, viewportRef, tilePx, mapTurn, turnMap, toMapPlane, getCameraView, watchCamera, boardLayerRef, tableLayerRef, squareAt, tabletop, setTabletop, standing, setStanding, showThreat, setShowThreat, camera, centerCameraOn, zoomBy, handleFitFullMat, onPointerDown, onPointerMove, onPointerUp, mapLayerMode, inspectedTile, setInspectedTile, logs, floatingTexts, movingUnits, vfxEvents, resultBanner, setResultBanner, overtureSkill, setOvertureSkill, pendingSpellCast, setPendingSpellCast, bloodMagicSelection, setBloodMagicSelection, castRankChoice, setCastRankChoice, castChoiceRef, featQuery, setFeatQuery, spellQuery, setSpellQuery, setSpellHoverTile, pendingReaction, pendingHeroReroll, setPendingHeroReroll, showAdjudicate, setShowAdjudicate, adjNote, setAdjNote, adjHpDelta, setAdjHpDelta, adjCondition, setAdjCondition, setControlledUnitId, recallSelection, recallModalTargetId, setRecallModalTargetId, battleOutcome, turnOwner, checkpointBlocked, linkedCompanions, activeCombatant, getEffectiveActions, activeActionsRemaining, canPay, ownerActionsRemaining, selectedTarget, pushLog, canRaiseShield, raiseShield, canStand, standFree, stand, boardStrikeGeometry, dispatchBoardTransaction, respondToPilot, triggerUnitSlide, spellTargetingInfo, spellDraft, castResourcesReady, spellAimTargetId, selectSpellTargetId, firstChargePreview, movementDraft, abilityDraft, routeDetails, clearMovementPreview, abilityAimDraft, setAbilityAimDraft, selectAbilityAim, abilityAimPreview, abilityAimReady, confirmAbilityAim, boardAim, selectSpellAim, spellAimReady, confirmSpellAim, multiAreaProgress, undoMultiArea, finishMultiArea, areaExcludedIds, areaExclusionLimit, areaExclusionCandidates, toggleAreaExclusion, movementAim, movementPreview, drawnPath, canDrawMovement, previewDrawnMovement, previewMovementAim, confirmMovementAim, handleAttemptObjective, reachableCells, lightGrid, spendActions, triggerReactiveStrikes, executeStrike, handleTileClick, mapChoice, tapMapChoice, initiateSpellCast, sustainAura, canSustainAura, cackleAura, executeSpellCast, dispatchEquipment, changeHeldEquipment, handleDragonbloodBreath, handlePsiBurst, handlePsycheAction, handleQuickAlchemy, handleQuickBomber, handleVialHeal, handleImproviseAdmixture, handleNudgeTheScales, handleWhispersOfWeakness, handleForetellHarm, handleTranceOfCelerity, castElementalBlast, handleClassFeat, handleConfirmRecallKnowledge,finishStratagem, handleSecretCombatCheck, handleTacticalSkill, handleUseConsumable, handleCommandOrSustainMinion, handleCompanionSupport, canRetch, retch, handleEndTurn, handleDyingRecovery, handleResolveReaction, handleApplyAdjudication, handleFinishEncounter, castOptions, activeFeats, pinnedSet, togglePin, visibleFeats, spellRanksPresent, visibleCasts, cycleMapLayerMode, inspectTileDetail, movementActions, tacticalSkillInfos, pilotOwnerRef, focusActionAndReturn, setPendingReaction, spawnFloat, spawnVfx, showResultBanner, recordEnemyAcDeduction, recordEnemySaveOrPercDeduction, isWallTile, forcedMoveAway, applyDamageToCombatant, resolvePreparedAid, combatantSnapshot, setCombatantSnapshot, setPilotError, spellshapeActive, widenSpellActive, setReachSpellActive, setLightSources, setDarknessZones, spawnSaveOverlay, spawnImmunityOverlay, healCombatant, runChecksWithHeroPoints, rollBaneSaves, encounterLevel, enemyStepDelayRef, dispatchGroundMove, runCounterSaveBatch, enemyBattleMemory, setEnemyBattleMemory, enemyBattleMemoryRef, enemyBarks, emitEnemyBark };
}

export type TacticalBoardViewContext = ReturnType<typeof useTacticalBoardController>;
import {CombatBoardInitiative} from './CombatBoardInitiative';
import {CombatBoardMapPane} from './CombatBoardMapPane';
import {CombatBoardCommandDeck} from './CombatBoardCommandDeck';
import {CombatBoardRecallDialog} from './CombatBoardRecallDialog';
import {CombatBoardDialogs} from './CombatBoardDialogs';

import {TacticalRegenerationAdmission} from './TacticalRegenerationAdmission';
import {TacticalInitiativeChoices} from './TacticalInitiativeChoices';
const TacticalCombatBoardSession: React.FC<TacticalCombatBoardProps> = (props) => {
  const context = useTacticalBoardController(props);
  const { encounter, checkpointKey, checkpointWarning, regenerationIssue,nativeRegeneration, pendingReaction, pendingHeroReroll, checkpointBlocked } = context;
  return (<>
    {regenerationIssue&&<div role="alert" className="text-xs text-amber-300 p-2">{regenerationIssue}</div>}
    {nativeRegeneration&&!regenerationIssue&&<div className="text-xs text-amber-300 p-1">Native regeneration: only replayable actions are available.</div>}
    <div inert={checkpointBlocked} className="combat-workspace gap-1.5 select-none">
      {checkpointWarning&&<div role="alert" className="text-xs text-amber-300 p-2 border border-amber-500/40 rounded">{checkpointWarning}</div>}
      {checkpointKey&&(pendingReaction||pendingHeroReroll)&&<div className="text-xs text-amber-300 p-1">Legacy decision: reloading restores the last stable encounter checkpoint.</div>}
<div className="contents" inert={!!context.mapChoice}><CombatBoardInitiative context={context}/></div>
<div className="combat-stage-split">
<CombatBoardMapPane context={context}/>
<CombatBoardCommandDeck context={context}/>
</div>
<CombatBoardRecallDialog context={context}/>
</div>
<CombatBoardDialogs context={context}/>
  </>);
};

export const TacticalCombatBoard:React.FC<TacticalCombatBoardProps>=props=><TacticalRegenerationAdmission key={props.checkpointKey??props.encounter.id} props={props} render={mode=><TacticalInitiativeChoices props={props} render={(afterYou,investigationLeads,initiativeActions)=><TacticalCombatBoardSession {...props} nativeRegeneration={mode} afterYou={afterYou} investigationLeads={investigationLeads} initiativeActions={initiativeActions}/>}/>}/>;

