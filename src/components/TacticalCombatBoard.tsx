import { hasLegacyDynamicEffects } from '../lib/rules/integration/combatReadProjection';
import {partyTriggeredTrapKeys,projectVisibleTiles} from '../lib/rules/integration/mapHazardKnowledge';
import {reviewedHorizontalFlightCells} from '../lib/rules/combat/reachability';
import {readMapPreference,writeMapPreference,isMapLayerPreference} from '../lib/battleMapPreferences';
import {battleMapFocus,battleMapPresentation} from '../lib/rules/integration/battleMapPresentation';
import {repositionOptions,repositionResult} from '../lib/rules/combat/reposition';
import {meleeReachFt} from '../lib/rules/combat/sizeEffects';
import {previewMovementRoute,previewSpellTargetPick,visiblePlanningTarget,type BoardActionDraft} from '../lib/rules/integration/boardActionPlanning';
import {forceBarrageProjectiles} from '../lib/rules/integration/spellAllocation';
import {spellTargetCount} from '../lib/rules/integration/spellTargetSelection';
import {useTacticalObjectives} from './useTacticalObjectives';
import {tacticalActionDescriptions} from './tacticalActionDescriptions';
import {buildTacticalActionList} from './buildTacticalActionList';
import {presentTacticalReceipts} from './presentTacticalReceipts';
import {createTacticalVfxActions} from './createTacticalVfxActions';
import {useTacticalEncounterState} from './useTacticalEncounterState';

import { executeLegacyBoardStrike } from './executeLegacyBoardStrike';
import { executeLegacyBoardSpell } from './executeLegacyBoardSpell';
import { executeLegacyBoardSkill } from './executeLegacyBoardSkill';
import { executeLegacyBoardReaction } from './executeLegacyBoardReaction';
import { executeLegacyEnemyTurn } from './executeLegacyEnemyTurn';

import { settleCombatConditionGrants } from '../lib/rules/integration/combatConditionGrants';

import { canDragonbloodBreath, planDragonbloodBreath, spendDragonbloodBreath } from '../lib/rules/integration/dragonbloodBreath';

import { evilEyeSickenedFloor } from '../lib/rules/integration/witchHexEffects';
import { planRetch } from '../lib/rules/integration/conditionRecoveryActions';

import type { StealthShelter } from '../lib/rules/combat/stealthDetection';

import { createBoardClassActions } from '../lib/rules/integration/boardClassActions';
import { createBoardSecretChecks } from '../lib/rules/integration/boardSecretChecks';
import { executeBoardConsumable, presentBombPlan, replayableRandom } from '../lib/rules/integration/boardConsumableActions';
import { planQuickAlchemy, planQuickBomber, planVialHeal, planImproviseAdmixture, combatResearchField, type QuickAlchemyChoice } from '../lib/rules/integration/alchemistActions';
import { planNudgeTheScales, planWhispersOfWeakness } from '../lib/rules/integration/oracleActions';

import { encounterRoundSeconds } from '../lib/rules/integration/encounterTime';
import { executeBoardTurnTransition, executeBoardDyingRecovery } from '../lib/rules/integration/boardTurnLifecycle';
import { createBoardEffectActions } from '../lib/rules/integration/boardEffectActions';
import { initiateBoardSpellCast, createBoardAuraActions } from '../lib/rules/integration/boardSpellEntry';

import { executeBoardMovement } from '../lib/rules/integration/boardMovementActions';
import { createBoardCompanionActions } from '../lib/rules/integration/boardCompanionActions';
import { createBoardCheckActions, type HeroCheckTask } from '../lib/rules/integration/boardCheckActions';
import { projectChargeFirstStride, buildSpellTargetingPreview, buildReachableMovementPreview, buildCombatLightGrid, type BoardMoveMode, type ChargePreviewDraft } from '../lib/rules/integration/combatTargetingPreview';
import { isBoardWallTile, settleRadialForcedMovement } from '../lib/rules/combat/legacyBoardMovement';
import { createEnemyDeductionActions } from '../lib/rules/combat/enemyDeductionUpdates';

import { useTacticalCamera } from './useTacticalCamera';

import type { TurnWeaponAttempt } from '../types/pf2e';

import { equipmentRequest } from '../lib/rules/integration/basicCombatActions';
import { planEquipmentAction, type EquipmentActionId, type EquipmentSelection } from '../lib/rules/integration/equipmentActions';

import { combatLightsForState } from '../lib/rules/integration/wispAbilities';

import { refreshEidolonWeaponLinks } from '../lib/rules/imports/eidolonWeaponLink';

import { saveEncounterCheckpoint, type EncounterCheckpoint } from '../lib/rules/integration/encounterCheckpoint';
import { dispatchCombatAction, resumeCombatAction } from '../lib/rules/integration/basicCombatActions';

import { combatPromptDecision } from '../lib/rules/integration/combatPrompt';
import { SeededRandom } from '../lib/rules/core/transactionSupport';

import type { ActionRequest } from '../lib/rules/core/contracts';
import type { GroundGeometry } from '../lib/rules/integration/groundMovement';
import { planCombatActionDebit } from '../lib/rules/integration/combatActionDebit';

import { planGroundMovement, type BoardMoveMode as ResolverMoveMode } from '../lib/rules/integration/groundMovement';
import { reactiveStrikeCandidates, type LegacyTriggerPhase } from '../lib/rules/integration/legacyReactiveStrike';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { previewBasicAction, executeBasicAction, shieldRequest, standRequest, moveRequest } from '../lib/rules/integration/basicCombatActions';
import { Shield } from 'lucide-react';
import { CharacterSheet, Combatant, CombatEncounterData, CombatLogEntry, SkillKey, ConditionName, DarknessZone, FloatingText, ImportedFeat, MapLightSource, PendingHeroReroll, PendingReaction, SpellEntry, WeaponAttack } from '../types/pf2e';
import { computeReachableCells, resolveRolledEffectSave, cannotAct, resolveCombatSkillCheck, computeSquareLightLevel, getEffectiveAC, getTargetVisibilityState, hasCondition, removeCondition, tileKey, creatureDistanceFt, checkCreatureLine, occupiesSquare } from '../lib/combatEngine';

import { degreeLabel, getLevelDC, rollD20, rollFormula } from '../lib/pf2eRules';

import type { DamagePacket, DamageComponent, DefensiveReactionChoice } from '../types/pf2e';
import { planPsiBurst, type PsiBurstMode } from '../lib/rules/integration/psychicFeats';
import { planPsycheAction, type PsycheAction } from '../lib/rules/integration/psychicActions';

import { basicDamage } from '../lib/spellEffects';

import { rollSpellDisruption } from '../lib/rules/integration/spellDisruption';
import { counterPerformanceModes, planCounterPerformance, type CounterPerformanceResult } from '../lib/rules/integration/bardReactions';

import { clearBardComposition } from '../lib/rules/integration/bardComposition';

import type { PlayerActionKind } from '../lib/playerRules';

import { equipWeapon, equipShield, weaponReady } from '../lib/playerRules';

import { CastOption } from '../lib/spellcasting';

import { planCastExecution, type CastSelection } from '../lib/rules/integration/spellCastResources';

import { ActionListQuery, DEFAULT_ACTION_LIST_QUERY } from '../lib/rulesFilter';
import { loadPinnedActions } from './CombatActionFilter';

import { useDmMode } from '../lib/dmMode';
import { CombatResultBanner, CombatVfxEvent } from './CombatVfxLayer';
import { useInspect } from './InspectOverlay';

export type { CombatCompletionPayload } from '../lib/rules/integration/encounterSettlement';
import { settleEncounter, type CombatCompletionPayload } from '../lib/rules/integration/encounterSettlement';

import type {ReviewedInitiativeAuthority} from '../lib/rules/integration/reviewedInitiativeReplacement';
import type {RestrictedSpellAuthority} from '../lib/rules/integration/restrictedSpellAuthority';

export interface TacticalCombatBoardProps {
  encounter: CombatEncounterData;
  party: CharacterSheet[];
  worldFlags: string[];
  subtierTemplate?: 'none' | 'weak' | 'elite';
  onComplete: (payload: CombatCompletionPayload) => void;
  /** Scoped session checkpoint key; omitted for transient boards. */
  checkpointKey?: string;
  encounterStartSeconds?:number;
  reviewedInitiativeAuthority?: readonly ReviewedInitiativeAuthority[];
  restrictedSpellAuthority?: RestrictedSpellAuthority;
}

type MapLayerMode = 'art_rules' | 'rules_high' | 'clean_art';
type ActionTab = 'strikes' | 'move' | 'feats' | 'spells' | 'tactics' | 'log';

function useTacticalBoardController({
  encounter,
  party,
  worldFlags,
  subtierTemplate = 'none',
  checkpointKey,
  encounterStartSeconds,
  reviewedInitiativeAuthority = [],
  restrictedSpellAuthority,
  onComplete,
}: TacticalCombatBoardProps) {
  const { inspect, longPressProps } = useInspect();
  const { dmMode } = useDmMode();
  const encounterLevel = Math.round(party.reduce((sum, p) => sum + p.level, 0) / Math.max(1, party.length));

  const {trustedAncestries, trustedWornAcquisitions, trustedWornSkills, trustedEidolonWeapons, trustedEidolonArmor, trustedMonsterRoots, trustedStartSeconds, checkpointIdentity, trustedDiehard, initialRestrictedAuthority, restoration, setRestoration, restored, checkpointWarning, setCheckpointWarning, initBundle, combatantSnapshot, setCombatantSnapshot, storedCombatants, tileMap, setCombatants, pilotSequence, presentedPilotReceipts, pilotBusyRef, pilotOwnerRef, pilotError, setPilotError, resolverPending, combatants, turnIndex, setTurnIndex, turnIndexRef}=useTacticalEncounterState({encounter,party,worldFlags,subtierTemplate,checkpointKey,encounterStartSeconds,reviewedInitiativeAuthority,restrictedSpellAuthority});
  const [round, setRound] = useState(restored?.round??1);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [scoundrelStepDraft,setScoundrelStepDraft]=useState<{actorId:string;round:number;x:number;y:number}|null>(null);
  const [repositionDraft,setRepositionDraft]=useState<{actorId:string;targetId:string;assuranceSkill?:SkillKey}|null>(null);
  const [repositionAim,setRepositionAim]=useState<string|null>(null);
  useEffect(()=>setRepositionAim(null),[repositionDraft]);
  const [moveMode, setMoveModeRaw] = useState<BoardMoveMode>('none');
  /** Player's lethality choice for Strikes; a weapon used against its own nonlethal trait takes -2. */
  const [nonlethalStrikes, setNonlethalStrikes] = useState(false);
  const [moveAssurance,setMoveAssurance]=useState<{actorId:string;mode:'climb'|'tumble'|'quick_jump'}|null>(null);
  const setMoveMode=useCallback((mode:BoardMoveMode)=>{setMoveAssurance(null);setMoveModeRaw(mode);},[]);
  const [chargeDraft,setChargeDraft]=useState<ChargePreviewDraft|null>(null);
  const [reloadMoveChoice,setReloadMoveChoice]=useState<{actorId:string;weaponId:string}|null>(null);
  const [actionTab, setActionTab] = useState<ActionTab>('strikes');
  const [spellshapeActive,setSpellshapeActive]=useState<'reach'|'widen'|null>(null);
  const reachSpellActive=spellshapeActive==='reach',widenSpellActive=spellshapeActive==='widen';
  const setReachSpellActive=(active:boolean)=>setSpellshapeActive(active?'reach':null);
  const setWidenSpellActive=(active:boolean)=>setSpellshapeActive(active?'widen':null);
  const [rageChoice,setRageChoice]=useState<{actorId:string;free:boolean}|null>(null);
  const [blastChoice,setBlastChoice]=useState<{actorId:string;channel:boolean;targetId:string|null}|null>(null);
  const [medicineChoice,setMedicineChoice]=useState<{actorId:string;targetId:string;feat:ImportedFeat}|null>(null);
  const [runicTargetId,setRunicTargetId]=useState<string|null>(null);
  const [multiSpellTargetIds,setMultiSpellTargetIds]=useState<string[]>([]);
  const [spellstrikeTarget,setSpellstrikeTarget]=useState<{actorId:string;targetId:string;weaponId:string}|null>(null);

  // Dynamic per-square lighting state (mutable via Light & Darkness spells + Exploration Repeat a Spell!)
  const [storedLightSources, setLightSources] = useState<MapLightSource[]>(() => restored?.lightSources??[
    ...(encounter.lightSources ?? []),
    ...initBundle.extraLightSources,
  ]);
  const lightSources=useMemo(()=>combatLightsForState(storedLightSources,storedCombatants),[storedLightSources,storedCombatants]);
  const [darknessZones, setDarknessZones] = useState<DarknessZone[]>(() => restored?.darknessZones??encounter.darknessZones??[]);
  const [objectiveProgress, setObjectiveProgress] = useState<Record<string, number>>(restored?.objectiveProgress??{});
  const [completedObjectiveIds, setCompletedObjectiveIds] = useState<string[]>(restored?.completedObjectiveIds??[]);
  const [hazardsDisabled, setHazardsDisabled] = useState(()=>!!encounter.objectives?.some(o=>o.tacticalReward==='disable_hazards'&&restored?.completedObjectiveIds?.includes(o.id)));

  // Pan & Pinch-Zoom Flip-Mat Viewport + Map Layer & Tile Inspector
  const { viewportRef, tilePx, pan, dragStateRef, centerCameraOn, focusActionAndReturn, applyZoomAtPoint, handleFitFullMat, onPointerDown, onPointerMove, onPointerUp } = useTacticalCamera(encounter);
  const knownTrapKeys=useMemo(()=>partyTriggeredTrapKeys(combatantSnapshot),[combatantSnapshot]);
  const visibleTileMap=useMemo(()=>projectVisibleTiles(tileMap,knownTrapKeys,dmMode),[tileMap,knownTrapKeys,dmMode]);
  const [mapLayerMode, setMapLayerMode] = useState<MapLayerMode>(()=>readMapPreference('layer','art_rules',isMapLayerPreference));
  useEffect(()=>writeMapPreference('layer',mapLayerMode),[mapLayerMode]);
  const [inspectedTile, setInspectedTile] = useState<{ x: number; y: number } | null>(null);

  // Collapsible UI Sections
  const [showCombatLog, setShowCombatLog] = useState<boolean>(true);
  const [showCompanionsBar, setShowCompanionsBar] = useState<boolean>(true);

  // Combat UX state (seeded with Exploration Activity Round-0 triggers!)
  const [logs, setLogs] = useState<CombatLogEntry[]>(() => restored?.logs??[
    {
      id: 'init-log',
      round: 1,
      actorName: 'Encounter',
      side: 'system',
      action: 'Initiative Rolled',
      detail: `${encounter.title} (${encounter.gridWidth}×${encounter.gridHeight} Flip-Mat · Ambient Light: ${encounter.ambientLight}).`,
    },
    ...initBundle.explorationLogs.map((entry, idx) => ({
      id: `exp-init-${idx}`,
      round: 1,
      actorName: entry.actorName,
      side: 'pc' as const,
      action: entry.summary,
      detail: entry.detail,
    })),
  ]);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [movingUnits, setMovingUnits] = useState<Record<string, number>>({});
  const [vfxEvents, setVfxEvents] = useState<CombatVfxEvent[]>([]);
  const [resultBanner, setResultBanner] = useState<CombatResultBanner | null>(null);
  const [overtureSkill,setOvertureSkill]=useState<SkillKey|undefined>();
  const [pendingSpellCast, setPendingSpellCast] = useState<{ spell: SpellEntry; actionCost: 1 | 2 | 3 } | null>(null);
  const [bloodMagicSelection,setBloodMagicSelection]=useState('');
  /** Which caster/slot the pending spell is cast from (set by initiateSpellCast, read when it resolves). */
  const [castRankChoice, setCastRankChoice] = useState<Record<string, number>>({});
  const castChoiceRef = useRef<CastSelection | null>(null);
  const [actionQuery, setActionQuery] = useState<ActionListQuery>(DEFAULT_ACTION_LIST_QUERY);
  const [pinnedActions, setPinnedActions] = useState<Record<string, string[]>>(() => loadPinnedActions());
  const [abilityAimDraft,setAbilityAimDraft]=useState<{kind:'breath'|'psi';mode?:PsiBurstMode;aim:{x:number;y:number}|null}|null>(null);
  const [boardAim,setBoardAim]=useState<{x:number;y:number}|null>(null);
  const [spellAimTargetId,setSpellAimTargetId]=useState<string|null>(null);
  const [spellHoverTile, setSpellHoverTile] = useState<{ x: number; y: number } | null>(null);

  const bannerTimerRef = useRef<number | null>(null);
  const enemyStepDelayRef = useRef<number>(620);

  const [reactionQueue,setReactionQueue]=useState<PendingReaction[]>([]);
  const pendingReaction=reactionQueue[0]??null;
  const setPendingReaction=(reaction:PendingReaction|null)=>setReactionQueue(prev=>reaction?[...prev,reaction]:prev.slice(1));
  const [pendingHeroReroll, setPendingHeroReroll] = useState<PendingHeroReroll | null>(null);
  const [consumablesUsedByPc, setConsumablesUsedByPc] = useState<Record<string, string[]>>(restored?.consumablesUsedByPc??{});
  const [adjudicationNotes, setAdjudicationNotes] = useState<string[]>(restored?.adjudicationNotes??[]);
  const [showAdjudicate, setShowAdjudicate] = useState(false);
  const [adjNote, setAdjNote] = useState('');
  const [adjHpDelta, setAdjHpDelta] = useState<number>(0);
  const [adjCondition, setAdjCondition] = useState<'' | ConditionName>('');
  const [controlledUnitId, setControlledUnitId] = useState<string | null>(null);
  const [recallSelection,setRecallSelection]=useState<{targetId:string;hunterId?:string}|null>(null);
  const recallModalTargetId=recallSelection?.targetId??null;
  const setRecallModalTargetId=(id:string|null)=>setRecallSelection(id?{targetId:id}:null);
  const [battleOutcome, setBattleOutcome] = useState<'active' | 'victory' | 'defeat'>(restored?.outcome??'active');

  const turnOwner = (pilotOwnerRef.current?combatants.find(c=>c.id===pilotOwnerRef.current):undefined)??combatants[turnIndex];
  const checkpointBlocked=restoration.status==='invalid';
  const linkedCompanions = useMemo(
    () =>
      turnOwner && turnOwner.side === 'pc' && !turnOwner.masterCombatantId
        ? combatants.filter((c) => c.masterCombatantId === turnOwner.id && !c.defeated)
        : [],
    [combatants, turnOwner]
  );
  const activeCombatant = useMemo(() => {
    if (turnOwner && turnOwner.side === 'pc' && controlledUnitId) {
      const match = linkedCompanions.find((c) => c.id === controlledUnitId);
      if (match) return match;
    }
    return turnOwner;
  }, [turnOwner, controlledUnitId, linkedCompanions]);

  const getEffectiveActions = (unit: Combatant | undefined): number => {
    if (!unit) return 0;
    if (unit.companionKind === 'eidolon') {
      const master = combatants.find((c) => c.id === unit.masterCombatantId);
      return (master?.actionsRemaining ?? 0) + (unit.tandemBonusAction ? 1 : 0);
    }
    return unit.actionsRemaining + (unit.tandemBonusAction ? 1 : 0);
  };

  const activeActionsRemaining = getEffectiveActions(activeCombatant);
  const canPay=(unit:Combatant,cost:number,kind:PlayerActionKind='ordinary')=>!!planCombatActionDebit(combatants,unit.id,cost,0,kind);
  const ownerActionsRemaining = getEffectiveActions(turnOwner);
  const selectedTarget = combatants.find((c) => c.id === selectedTargetId) ?? null;
  const repositionChoices=useMemo(()=>{
    if(!repositionDraft||!activeCombatant||!selectedTarget||repositionDraft.actorId!==activeCombatant.id||repositionDraft.targetId!==selectedTarget.id)return [];
    const weapon=activeCombatant.weapons.find(w=>!w.isRanged&&weaponReady(activeCombatant,w)&&w.traits.some(t=>t.toLowerCase()==='reposition'));
    return repositionOptions(activeCombatant,selectedTarget,meleeReachFt(activeCombatant,weapon),10,combatants,encounter,tileMap);
  },[repositionDraft,activeCombatant,selectedTarget,combatants,encounter,tileMap]);
  const repositionPreview=repositionChoices.find(p=>tileKey(p.x,p.y)===repositionAim);
  const selectRepositionAim=(key:string)=>{if(repositionChoices.some(p=>tileKey(p.x,p.y)===key))setRepositionAim(key);};

  const pushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => {
    setLogs((prev) => [
      { ...entry, id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, round },
      ...prev.slice(0, 80),
    ]);
  };

  const previewRaiseShield = useMemo(() => activeCombatant?.shield && !pendingReaction && !pendingHeroReroll && battleOutcome === 'active'
    ? previewBasicAction(combatantSnapshot, shieldRequest('preview:shield', activeCombatant.id)) : null,
    [activeCombatant, pendingReaction, pendingHeroReroll, battleOutcome, combatantSnapshot]);
  const canRaiseShield = previewRaiseShield?.route === 'resolver' && previewRaiseShield.result.allowed;
  const raiseShield = () => {
    if (!activeCombatant || !canRaiseShield) return;
    const request = shieldRequest('board:shield:' + (++pilotSequence.current), activeCombatant.id);
    const expectedRevision = combatantSnapshot.revision;
    setSpellshapeActive(null);
    setCombatantSnapshot(previous => executeBasicAction(previous, request, expectedRevision));
  };
  const previewStand = useMemo(() => activeCombatant && hasCondition(activeCombatant,'Prone') && !pendingReaction && !pendingHeroReroll && battleOutcome==='active'
    ? previewBasicAction(combatantSnapshot,standRequest('preview:stand',activeCombatant.id)) : null,
    [activeCombatant,pendingReaction,pendingHeroReroll,battleOutcome,combatantSnapshot]);
  const canStand = previewStand?.route==='resolver' && previewStand.result.allowed;
  const stand = () => {
    if(!activeCombatant||!canStand)return;
    const request=standRequest('board:stand:'+(++pilotSequence.current),activeCombatant.id);
    const expectedRevision=combatantSnapshot.revision;
    setSpellshapeActive(null);
    setCombatantSnapshot(previous=>executeBasicAction(previous,request,expectedRevision));
  };
  // Ownership is classified before dispatch. Ordinary Strike can consume the
  // shared read-only projection; other actions retain the existing guard.
  const boardStrikeGeometry=(allowDynamicStrike=false):GroundGeometry=>{
    const base:GroundGeometry={encounter,tileMap,movementConsequences:turnOwner?{encounterLevel,hazardsDisabled,turnOwnerId:pilotOwnerRef.current??turnOwner.id}:undefined};
    const dynamic=hasLegacyDynamicEffects(storedCombatants);
    if(!turnOwner||(dynamic&&!allowDynamicStrike))return base;
    return {...base,strike:{encounter,tileMap,lightSources,darknessZones,round,nowSeconds:encounterRoundSeconds(trustedStartSeconds,round),turnOwnerId:pilotOwnerRef.current??turnOwner.id,defensiveWindows:true,outcomeWindows:true,...(dynamic?{legacyDynamicStrike:true}:{})}};
  };
  const dispatchBoardTransaction=(request:ActionRequest,geometry:GroundGeometry)=>{
    if(checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||battleOutcome!=='active')return false;
    const expected=combatantSnapshot.revision;
    const result=dispatchCombatAction(combatantSnapshot,request,expected,geometry,new SeededRandom(Math.floor(Math.random()*0x100000000)));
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
  const respondToPilot=(choiceId:string|null)=>{
    if(!resolverPending||pilotBusyRef.current)return;
    const geometry=boardStrikeGeometry(resolverPending.actionId==='basic:strike');
    if(!geometry.strike){setPilotError('Reaction geometry is unavailable. No changes have been committed.');return;}
    const decision=combatPromptDecision(resolverPending,choiceId);
    const result=resumeCombatAction(combatantSnapshot,decision,resolverPending.revision,geometry,new SeededRandom(0));
    if(result.route.route!=='resolver'||!['completed','pending','disrupted'].includes(result.route.result.status)){
      setPilotError(result.route.route==='resolver'&&result.route.result.status==='rejected'?result.route.result.issues.map(i=>i.message).join('; '):'Reaction could not be committed.');
      return;
    }
    pilotBusyRef.current=true;setPilotError('');
    setCombatantSnapshot(previous=>previous.revision===resolverPending.revision?result.snapshot:previous);
  };
  // Preserve the actual turn owner across a Dying initiative reorder.
  useEffect(()=>{
    pilotBusyRef.current=false;
    if(!resolverPending&&pilotOwnerRef.current){
      const index=storedCombatants.findIndex(c=>c.id===pilotOwnerRef.current);
      if(index>=0){turnIndexRef.current=index;setTurnIndex(index);}
      pilotOwnerRef.current=undefined;
    }
  },[combatantSnapshot]);
  // Enemy reactions follow the existing automatic policy. Player reactions
  // use explicit choices; never call the old callback-based reaction queue.
  useEffect(()=>{
    if(resolverPending?.reactorSide==='enemy'&&!pilotError){
      const timer=setTimeout(()=>respondToPilot(resolverPending.choices[0].id),180);
      return ()=>clearTimeout(timer);
    }
  },[resolverPending?.windowId,resolverPending?.revision,pilotError]);
  const dispatchGroundMove=(actor:Combatant,mode:ResolverMoveMode,x:number,y:number,path?:readonly string[],assured=false)=>{
    if(resolverPending||pilotBusyRef.current)return true;
    const geometry=boardStrikeGeometry();
    const plan=planGroundMovement(combatantSnapshot.state,actor.id,mode,x,y,geometry,path,assured);
    if(plan.route==='legacy')return false;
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
  // Publish presentation only after React commits the authoritative snapshot.
  useEffect(() => {
    presentTacticalReceipts({combatantSnapshot, presentedPilotReceipts, setReachSpellActive, pushLog, spawnFloat, spawnVfx, spawnSaveOverlay, spawnDefenseOverlay, spawnImmunityOverlay, focusActionAndReturn, showResultBanner, triggerUnitSlide, enemyStepDelayRef, combatants, triggerReactiveStrikes});
  }, [combatantSnapshot]);

  // Checkpoint after committed state and receipt presentation. Callback-based
  // legacy decisions cannot be serialized; keep the last stable checkpoint.
  useEffect(()=>{
    if(!checkpointKey||checkpointBlocked||!turnOwner||pendingReaction||pendingHeroReroll)return;
    const value:EncounterCheckpoint={version:1,identity:checkpointIdentity,snapshot:combatantSnapshot,
      ownerId:pilotOwnerRef.current??turnOwner.id,round,sequence:pilotSequence.current,
      presentedReceipts:presentedPilotReceipts.current,lightSources:storedLightSources,darknessZones,logs,consumablesUsedByPc,adjudicationNotes,outcome:battleOutcome,completedObjectiveIds,objectiveProgress};
    try{saveEncounterCheckpoint(localStorage,checkpointKey,value,trustedMonsterRoots,trustedWornAcquisitions,trustedWornSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,encounter,trustedAncestries,trustedDiehard);setCheckpointWarning('');}
    catch(e){setCheckpointWarning('Encounter checkpoint not saved: '+(e instanceof Error?e.message:String(e)));}
  },[checkpointKey,checkpointIdentity,trustedAncestries,trustedMonsterRoots,trustedWornAcquisitions,trustedWornSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,trustedDiehard,checkpointBlocked,combatantSnapshot,turnOwner?.id,round,lightSources,darknessZones,logs,consumablesUsedByPc,adjudicationNotes,battleOutcome,completedObjectiveIds,objectiveProgress,pendingReaction,pendingHeroReroll]);

  const {spawnFloat, spawnVfx, spawnSaveOverlay, spawnDefenseOverlay, spawnImmunityOverlay, showResultBanner, triggerUnitSlide}=createTacticalVfxActions({setFloatingTexts,setVfxEvents,setMovingUnits,setResultBanner,bannerTimerRef,focusActionAndReturn});

  // Clean up banner timer on unmount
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
      if (turnOwner.side === 'pc' && (!selectedTarget || selectedTarget.defeated)) {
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

  // Spell Target Selection helper info (valid tokens & live AoE/Cone/Line/Emanation preview cells with LoE!)
  const spellTargetingInfo = useMemo(() => buildSpellTargetingPreview({ pendingSpellCast, activeCombatant, combatants, tileMap, encounter, reachSpellActive, widenSpellActive, spellHoverTile }), [pendingSpellCast, activeCombatant, combatants, tileMap, encounter, reachSpellActive, widenSpellActive, spellHoverTile]);

  const handleAttemptObjective=useTacticalObjectives({encounter,combatants,battleOutcome,setBattleOutcome,completedObjectiveIds,setCompletedObjectiveIds,round,pushLog,setCombatants,activeCombatant,objectiveProgress,setObjectiveProgress,setHazardsDisabled});

  // Reachable cells for active PC movement mode
  const reachableCells = useMemo(() => buildReachableMovementPreview({ activeCombatant, moveMode, encounter, tileMap, combatants, chargeDraft, quickJumpAssuranceActorId:moveAssurance?.mode==='quick_jump'?moveAssurance.actorId:undefined }), [activeCombatant, moveMode, encounter, tileMap, combatants, chargeDraft, moveAssurance]);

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

  const { applyDamageToCombatant, healCombatant, spendActions } = createBoardEffectActions({ combatants, activeCombatant, setCombatants, setPendingReaction, turnIndexRef, setTurnIndex, setLogs, round, tileMap, spawnFloat, spawnVfx, setReachSpellActive });

  /**
   * Core Strike Executor (handles Sure Strike, Devise a Stratagem, Concealed/Hidden flat checks,
   * Property Runes, Sneak Attack, Rage bonus, Weapon Crit Specializations, Hero Point Rerolls,
   * and Reactive Shield Block / Nimble Dodge / Champion's Reaction!)
   */
  const { runChecksWithHeroPoints, resolvePreparedAid } = createBoardCheckActions({ combatants, setCombatants, setPendingHeroReroll, pushLog });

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
    strikeTarget: Combatant = actor
  ) => {
    const reactors=reactiveStrikeCandidates(actor,from,combatants,phase,(r,p)=>!checkCreatureLine(r,p,tileMap).blocked);
    for(const {reactor:r,weapon:melee} of reactors){
      setCombatants((prev) => prev.map((c) => (c.id === r.id ? { ...c, reactionAvailable: false } : c)));
      pushLog({ actorName: r.name, side: r.side, action: 'Reactive Strike ↺', detail: `Triggered by ${actor.name}’s ${reason}!` });
      executeStrike({ ...r, reactionAvailable: false }, strikeTarget, melee, {
        actionCost: 0,
        mapIncrement: 0,
        mapOverride: 0,
        skipHeroPrompt: true,
        labelOverride: `Reactive Strike (${melee.name})`,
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
          const natural=rollD20(),total=natural+resolveCombatSkillCheck(caster,'performance').total;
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
      autoTripOnHit?: boolean;
      frightenOnHit?: boolean;
      extraSpellDamage?: { formula: string; type: string; persistent?:DamageComponent };
      /** Flat modifier to this attack roll (e.g. Double Slice's -2 on a non-agile second weapon). */
      attackBonusMod?: number;
      skipHeroPrompt?: boolean;
      labelOverride?: string;
      collectDamage?: (packets:DamagePacket[],persistent:DamageComponent[],crit:boolean)=>void;
      basicStrike?: boolean;
      dodgeDecision?:boolean;
      historyAttemptId?:string;
      onWeaponAttempt?:(attempt:TurnWeaponAttempt)=>void;
      onAttackRoll?:()=>void;
      /** Explicit lethality choice; differs from the weapon's own at -2 (Player Core). */
      nonlethal?: boolean;
    }
  ): boolean => executeLegacyBoardStrike({ encounter, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, resolverPending, combatants, round, lightSources, darknessZones, focusActionAndReturn, pendingReaction, setPendingReaction, pendingHeroReroll, setPendingHeroReroll, turnOwner, pushLog, boardStrikeGeometry, dispatchBoardTransaction, spawnFloat, spawnVfx, showResultBanner, recordEnemyAcDeduction, recordEnemySaveOrPercDeduction, isWallTile, forcedMoveAway, applyDamageToCombatant, spendActions, resolvePreparedAid, triggerReactiveStrikes, executeStrike },attacker, target, weapon, options);

  /**
   * Handle Tile Click (Movement, Tumble Through, Climb, Fly, Sudden Charge, or Selecting Token)
   */
  // Drafts are presentation state only; confirmation re-enters the live resolver.
  const lastMoveTap=useRef<{key:string;time:number}|null>(null);
  const [drawnPath,setDrawnPath]=useState<readonly string[]|null>(null);
  const [movementAim,setMovementAim]=useState<{x:number;y:number}|null>(null);
  useEffect(()=>{setBoardAim(null);setSpellAimTargetId(null);setSpellHoverTile(null);},[pendingSpellCast,activeCombatant?.id,round,turnIndex]);
  useEffect(()=>{setAbilityAimDraft(null);},[pendingSpellCast,activeCombatant?.id,round,turnIndex]);
  useEffect(()=>{if(moveMode!=='none')setAbilityAimDraft(null);},[moveMode]);
  useEffect(()=>{setMovementAim(null);setDrawnPath(null);lastMoveTap.current=null;},[moveMode,activeCombatant?.id,activeCombatant?.x,activeCombatant?.y,round,turnIndex,chargeDraft,pendingSpellCast]);
  const canDrawMovement=!!activeCombatant&&(moveMode==='stride'||moveMode==='step'||moveMode==='crawl'||moveMode==='climb'||moveMode==='tumble'||moveMode==='fly'||moveMode==='sneak');
  const movementPreview=useMemo(()=>{
    if(!movementAim)return;
    const key=tileKey(movementAim.x,movementAim.y);
    if(!drawnPath)return reachableCells.get(key);
    if(!activeCombatant||!canDrawMovement)return;
    return (moveMode==='fly'?reviewedHorizontalFlightCells(activeCombatant,encounter,tileMap,combatants,drawnPath):computeReachableCells(activeCombatant,encounter,tileMap,combatants,moveMode,undefined,false,drawnPath)).get(key);
  },[movementAim,drawnPath,activeCombatant,canDrawMovement,moveMode,reachableCells,encounter,tileMap,combatants]);
  const previewDrawnMovement=(path:readonly string[])=>{
    if(!canDrawMovement||!activeCombatant||interactionBlocked()||!path.length)return;
    const [x,y]=path[path.length-1].split(',').map(Number);
    setDrawnPath(path);setMovementAim({x,y});lastMoveTap.current=null;
  };
  const mapFocus=battleMapFocus({resolving:!!resolverPending||!!scoundrelStepDraft||checkpointBlocked,reaction:!!pendingReaction,fortune:!!pendingHeroReroll,spell:!!pendingSpellCast,ability:!!abilityAimDraft,reposition:!!repositionDraft&&repositionDraft.actorId===activeCombatant?.id&&repositionDraft.targetId===selectedTarget?.id,movement:moveMode!=='none'});
  const mapPresentation=battleMapPresentation(mapFocus);
  useEffect(()=>{if(repositionDraft&&(pendingSpellCast||abilityAimDraft||moveMode!=='none'||repositionDraft.actorId!==activeCombatant?.id||repositionDraft.targetId!==selectedTarget?.id))setRepositionDraft(null);},[repositionDraft,pendingSpellCast,abilityAimDraft,moveMode,activeCombatant?.id,selectedTarget?.id]);
  const interactionBlocked=()=>checkpointBlocked||battleOutcome!=='active'||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||pilotBusyRef.current;
  const [aimIssue,setAimIssue]=useState<string|null>(null);
  useEffect(()=>setAimIssue(null),[pendingSpellCast,activeCombatant?.id,round,turnIndex]);
  const clearMovementPreview=()=>{setMovementAim(null);setDrawnPath(null);lastMoveTap.current=null;};
  const firstChargePreview=useMemo(()=>moveMode==='sudden_charge'&&activeCombatant&&chargeDraft?.actorId===activeCombatant.id&&chargeDraft.first?projectChargeFirstStride(activeCombatant,chargeDraft.first,encounter,tileMap,combatants):undefined,[activeCombatant,moveMode,chargeDraft,encounter,tileMap,combatants]);
  const routeDetails=useMemo(()=>activeCombatant&&movementPreview?previewMovementRoute(firstChargePreview?.actor??activeCombatant,moveMode,movementPreview,combatants,visibleTileMap,hazardsDisabled,knownTrapKeys,dmMode):undefined,[activeCombatant,firstChargePreview,moveMode,movementPreview,combatants,visibleTileMap,hazardsDisabled,knownTrapKeys,dmMode]);
  const forcedDraft:BoardActionDraft|undefined=activeCombatant&&repositionDraft&&selectedTarget?.id===repositionDraft.targetId&&repositionDraft.actorId===activeCombatant.id?{actorId:activeCombatant.id,kind:'ability',label:'Reposition',actionCost:1,aim:repositionPreview??null,targetIds:[repositionDraft.targetId],ready:!!repositionPreview&&!interactionBlocked()&&canPay(activeCombatant,1),warnings:repositionPreview&&repositionPreview.distanceFt>5?['Success: '+(repositionResult(repositionPreview,false)?.cost??0)+' ft · Critical success: '+repositionPreview.distanceFt+' ft']:undefined}:undefined;
  const movementDraft:BoardActionDraft|undefined=activeCombatant&&moveMode!=='none'?{actorId:activeCombatant.id,kind:'movement',label:moveMode.replace(/_/g,' '),actionCost:moveMode==='sudden_charge'?2:1,aim:movementAim,ready:!!movementPreview&&!interactionBlocked()&&canPay(activeCombatant,moveMode==='sudden_charge'?2:1,moveMode),warnings:routeDetails?.warnings.map(w=>w.label),issue:drawnPath&&!movementPreview?'Invalid route':undefined}:undefined;
  // Resolve a creature by stable identity, not merely by its shared tile.
  const selectSpellTargetId=(id:string,allocate=true)=>{
    if(interactionBlocked()||!pendingSpellCast||!activeCombatant)return;
    const target=spellTargetingInfo.validTargets.find(c=>c.id===id);
    if(!target){if(allocate){setAimIssue('Choose an available target');setSpellAimTargetId(null);setBoardAim(null);setRunicTargetId(null);}return;}
    setAimIssue(null);
    if(runicTargetId&&runicTargetId!==target.id)setRunicTargetId(null);
    setSpellAimTargetId(target.id);setBoardAim({x:target.x,y:target.y});
    if(allocate){
      const result=previewSpellTargetPick(activeCombatant,pendingSpellCast.spell,pendingSpellCast.actionCost,target,multiSpellTargetIds,combatants,spellTargetingInfo.effectiveRangeFt,encounter,tileMap);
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
  const spellAimReady=!!pendingSpellCast&&!!activeCombatant&&(
    spellTargetingInfo.mode==='fixed'||(spellTargetingInfo.mode==='tile'?!!boardAim&&spellTargetingInfo.previewCells.size>0:!!spellAimTarget)
  )&&!forceBarrageProjectiles(pendingSpellCast.spell,activeCombatant.level,pendingSpellCast.actionCost)&&(pendingSpellCast.spell.manualOnly||!spellTargetCount(pendingSpellCast.spell));
  const castPreview=activeCombatant&&pendingSpellCast&&castChoiceRef.current?planCastExecution(activeCombatant,{...castChoiceRef.current,actionCost:pendingSpellCast.actionCost}):undefined;
  const castResourcesReady=!!activeCombatant&&!!pendingSpellCast&&!interactionBlocked()&&canPay(activeCombatant,pendingSpellCast.actionCost)&&(!castPreview||castPreview.ok);
  const spellDraft:BoardActionDraft|undefined=activeCombatant&&pendingSpellCast?{actorId:activeCombatant.id,kind:'spell',label:pendingSpellCast.spell.name,actionCost:pendingSpellCast.actionCost,aim:boardAim,targetIds:spellTargetingInfo.previewTargetIds.length?spellTargetingInfo.previewTargetIds:multiSpellTargetIds.length?multiSpellTargetIds:spellAimTarget?[spellAimTarget.id]:[],ready:spellAimReady&&castResourcesReady,resource:castPreview?.ok?(castPreview.option.psiAmp||castPreview.option.kind==='focus'?'1 Focus Point':castPreview.option.kind==='prepared'||castPreview.option.kind==='spontaneous'?'Rank '+castPreview.spell.rank+' slot':castPreview.option.kind==='staff'?(castPreview.option.staffCost??0)+' staff charges':castPreview.option.kind==='innate'?'Innate casting':undefined):undefined,issue:aimIssue??(castPreview&&!castPreview.ok?'Casting option no longer available':undefined)}:undefined;
  const confirmSpellAim=()=>{
    if(!spellDraft?.ready||!pendingSpellCast)return;
    executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,spellAimTarget??null,spellAimTarget?{x:spellAimTarget.x,y:spellAimTarget.y}:boardAim);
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
  const initiateSpellCast = (spellOrOption: SpellEntry | CastOption, actionOverride?: 1 | 2 | 3, slotRank?: number) => {
    setBloodMagicSelection('');
    setOvertureSkill(undefined);
    initiateBoardSpellCast({ activeCombatant, combatants, spellstrikeTarget, activeActionsRemaining, executeStrike, setCombatants, setSpellstrikeTarget, pushLog, canPay, castChoiceRef, executeSpellCast, setAdjNote, setShowAdjudicate, setPendingSpellCast, setSpellHoverTile, setMoveMode, setRunicTargetId, setMultiSpellTargetIds, focusActionAndReturn }, spellOrOption, actionOverride, slotRank);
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
    selection?: {weaponId?:string;targetIds?:readonly string[];sizeMode?:'Large'|'Huge';lingering?:boolean}
  ): void => executeLegacyBoardSpell({ encounter, restored, combatantSnapshot, setCombatantSnapshot, tileMap, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, setPilotError, resolverPending, combatants, round, spellshapeActive, reachSpellActive, widenSpellActive, setReachSpellActive, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, setLightSources, lightSources, darknessZones, setDarknessZones, focusActionAndReturn, overtureSkill, setPendingSpellCast, bloodMagicSelection, castChoiceRef, setSpellHoverTile, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, setControlledUnitId, battleOutcome, turnOwner, checkpointBlocked, activeCombatant, canPay, pushLog, boardStrikeGeometry, spawnFloat, spawnVfx, spawnSaveOverlay, spawnImmunityOverlay, showResultBanner, recordEnemyAcDeduction, forcedMoveAway, applyDamageToCombatant, healCombatant, spendActions, runChecksWithHeroPoints, triggerReactiveStrikes, rollBaneSaves },spell, cost, chosenTarget, chosenTile, selection);

  /**
   * Class Feats Execution (Sudden Charge, Vicious Swing, Double Slice, Slam Down,
   * Intimidating Strike, Rage, Hunt Prey, Hunted Shot, Flurry of Blows, Confident Finisher,
   * Spellstrike, Elemental Blast, Exploit Vulnerability, Devise a Stratagem, Reach Spell, Custom Resolved!)
   */
  const dispatchEquipment=(actor:Combatant,id:EquipmentActionId,selection:EquipmentSelection)=>{
    const geometry=boardStrikeGeometry();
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
  const resolveDragonbloodBreath=(aim:{x:number;y:number})=>{
    if(!activeCombatant||!turnOwner||checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||pendingSpellCast||battleOutcome!=='active')return;
    const run=(state:Combatant[])=>planDragonbloodBreath(state,activeCombatant.id,turnOwner.id,round,aim,encounter,tileMap);
    const plan=run(combatants);if(!plan)return;
    const recharge=rollFormula('1d4').total;
    setCombatants(prev=>{const current=run(prev);return current?spendDragonbloodBreath(prev,current,round,recharge):prev;});
    setReachSpellActive(false);
    const damage=rollFormula(plan.spec.dice+'d4').total;
    const notes:string[]=[];
    for(const item of plan.targets){
      const foe=combatants.find(c=>c.id===item.id);if(!foe)continue;
      const save=resolveRolledEffectSave(foe,plan.spec.save,rollD20(),plan.spec.dc,plan.spec.traits,[{source:'area:cover',type:'circumstance',value:item.cover}],activeCombatant.traits);
      const amount=basicDamage(damage,save.degree);
      if(amount>0)applyDamageToCombatant(foe.id,amount,plan.spec.damageType,save.degree==='criticalFailure','Breath of the Dragon',{magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
      notes.push(foe.name+' '+degreeLabel(save.degree)+' ('+amount+')');
    }
    pushLog({actorName:activeCombatant.name,side:'pc',action:'Breath of the Dragon',detail:plan.spec.range+' ft '+plan.spec.shape+', '+plan.spec.dc+' '+plan.spec.save+' DC; '+(notes.join('; ')||'no creatures affected')+'; recharge '+recharge+' rounds.'});
  };
  const resolvePsiBurst=(mode:PsiBurstMode,selectedTarget:Combatant)=>{
    if(!activeCombatant||!turnOwner||!selectedTarget||checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||pendingSpellCast||battleOutcome!=='active')return;
    const run=(state:Combatant[])=>planPsiBurst(state,activeCombatant.id,selectedTarget.id,turnOwner.id,round,mode,encounter,tileMap);
    const plan=run(combatants);if(!plan)return;
    setCombatants(prev=>run(prev)?.state??prev);setReachSpellActive(false);
    const visibility=getTargetVisibilityState(activeCombatant,selectedTarget,encounter,tileMap,lightSources,darknessZones);
    if(visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){pushLog({actorName:activeCombatant.name,side:'pc',action:'Psi Burst',detail:'Targeting flat check failed.'});return;}
    if(mode==='mental'&&selectedTarget.immunities?.some(i=>i.toLowerCase()==='mental')){pushLog({actorName:activeCombatant.name,side:'pc',action:'Psi Burst',detail:selectedTarget.name+' is immune to mental effects.'});return;}
    const save=resolveRolledEffectSave(selectedTarget,plan.save,rollD20(),plan.dc,plan.traits);
    const amount=basicDamage(rollFormula(plan.dice+'d4').total,save.degree);
    if(amount>0)applyDamageToCombatant(selectedTarget.id,amount,plan.damageType,save.degree==='criticalFailure','Psi Burst',{magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
    pushLog({actorName:activeCombatant.name,side:'pc',action:'Psi Burst',detail:selectedTarget.name+' '+degreeLabel(save.degree)+' vs '+plan.save+' DC '+plan.dc+'; '+amount+' '+mode+' damage.',degree:save.degree});
  };
  const selectAbilityAim=(x:number,y:number)=>{
    if(interactionBlocked()||!abilityAimDraft)return;
    setAbilityAimDraft({...abilityAimDraft,aim:{x,y}});
  };
  const abilityAimTarget=abilityAimDraft?.aim&&activeCombatant?combatants.find(c=>visiblePlanningTarget(activeCombatant,c)&&occupiesSquare(c,abilityAimDraft.aim!.x,abilityAimDraft.aim!.y)):undefined;
  const abilityAimPreview=abilityAimDraft?.aim&&activeCombatant&&turnOwner?
    abilityAimDraft.kind==='breath'?planDragonbloodBreath(combatants,activeCombatant.id,turnOwner.id,round,abilityAimDraft.aim,encounter,tileMap):undefined:undefined;
  const abilityAimReady=!!abilityAimDraft&&!!activeCombatant&&!!turnOwner&&(abilityAimDraft.kind==='breath'?!!abilityAimPreview:!!abilityAimTarget&&!!abilityAimDraft.mode&&!!planPsiBurst(combatants,activeCombatant.id,abilityAimTarget.id,turnOwner.id,round,abilityAimDraft.mode,encounter,tileMap));
  const abilityDraft:BoardActionDraft|undefined=activeCombatant&&abilityAimDraft?{actorId:activeCombatant.id,kind:'ability',label:abilityAimDraft.kind==='breath'?'Breath of the Dragon':'Psi Burst',actionCost:abilityAimDraft.kind==='breath'?2:1,aim:abilityAimDraft.aim,ready:abilityAimReady&&!interactionBlocked(),targetIds:abilityAimPreview?.targets.map(t=>t.id).filter(id=>combatants.some(c=>c.id===id&&visiblePlanningTarget(activeCombatant,c)))??(abilityAimTarget?[abilityAimTarget.id]:[])}:undefined;
  const confirmAbilityAim=()=>{
    if(!abilityDraft?.ready||!abilityAimDraft?.aim)return;
    if(abilityAimDraft.kind==='breath')resolveDragonbloodBreath(abilityAimDraft.aim);
    else if(abilityAimDraft.mode&&abilityAimTarget)resolvePsiBurst(abilityAimDraft.mode,abilityAimTarget);
    setAbilityAimDraft(null);
  };
  const handleDragonbloodBreath=()=>{
    if(interactionBlocked()||!activeCombatant||!canDragonbloodBreath(activeCombatant,round)||pendingSpellCast)return;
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
  const handleQuickAlchemy=(choice:QuickAlchemyChoice)=>{
    if(!activeCombatant||!turnOwner)return;
    const r=runEnginePlan('Quick Alchemy (1◆)',s=>planQuickAlchemy(s,activeCombatant.id,turnOwner.id,choice,round));
    if(r)pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Quick Alchemy (1◆)',detail:r.detail+' '+(r.item.effectNote??'')});
  };
  const handleQuickBomber=(choice:QuickAlchemyChoice)=>{
    if(!activeCombatant||!turnOwner||!selectedTarget)return;
    const rnd=replayableRandom(),target=selectedTarget;
    const opts={damageType:choice.mode==='quick-vial'?choice.damageType:undefined,selectiveSplash:combatResearchField(activeCombatant)==='Bomber'};
    const r=runEnginePlan('Quick Bomber (1◆)',s=>planQuickBomber(s,activeCombatant.id,turnOwner.id,target.id,choice,round,rnd(),tileMap,opts));
    if(r)presentBombPlan({spawnVfx,applyDamageToCombatant,pushLog,showResultBanner,setCombatants,recordEnemyAcDeduction,focusActionAndReturn},activeCombatant,target,r.item.name,r.plan,'Quick Bomber (1◆)');
  };
  const handleVialHeal=(itemId:string)=>{
    if(!activeCombatant||!turnOwner)return;
    const target=selectedTarget&&selectedTarget.side===activeCombatant.side?selectedTarget:activeCombatant;
    const rnd=replayableRandom();
    const r=runEnginePlan('Healing vial (1◆)',s=>planVialHeal(s,activeCombatant.id,turnOwner.id,target.id,itemId,rnd()));
    if(r){spawnFloat(target.x,target.y,'+'+r.restored,'heal');pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Healing vial (1◆)',detail:r.detail});}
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
  const { castElementalBlast, startRage, handleClassFeat } = createBoardClassActions({ activeCombatant, blastChoice, canPay, combatants, tileMap, setAdjNote, setShowAdjudicate, spendActions, setCombatants, setBlastChoice, encounter, lightSources, darknessZones, applyDamageToCombatant, pushLog, setRageChoice, pendingHeroReroll, initiateSpellCast, selectedTarget, activeActionsRemaining, boardStrikeGeometry, setChargeDraft, setMoveMode, reachSpellActive, setReachSpellActive, widenSpellActive, setWidenSpellActive, medicineChoice, setMedicineChoice, healCombatant, storedCombatants, dispatchBoardTransaction, pilotSequence, executeStrike, round, setSpellstrikeTarget, setActionQuery, setActionTab, openHuntRecall:(actorId,targetId)=>setRecallSelection({targetId,hunterId:actorId}), spawnVfx });

  /**
   * PF2e Remastered / Organized Play Recall Knowledge confirmation handler
   */
  /** Cover and concealment a creature's position gives it against one observer,
   * ignoring its current Hidden/Undetected state. */
  const stealthShelterFrom=(actor:Combatant,observer:Combatant):StealthShelter=>{
    const seen={...actor,conditions:actor.conditions.filter(c=>c.name!=='Hidden'&&c.name!=='Undetected')};
    return {cover:getEffectiveAC(seen,observer,combatants,tileMap,{ranged:true}).coverBonus,
      concealed:getTargetVisibilityState(observer,seen,encounter,tileMap,lightSources,darknessZones).state!=='observed'};
  };
  const { handleConfirmRecallKnowledge, handleSecretCombatCheck } = createBoardSecretChecks({ activeCombatant, activeActionsRemaining, recallModalTargetId, huntRecallActorId:recallSelection?.hunterId, combatants, tileMap, setRecallModalTargetId, spendActions, setCombatants, showResultBanner, pushLog, pendingHeroReroll, selectedTarget,
    stealthShelterFrom });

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
    assuranceSkill?:SkillKey
  ): void => executeLegacyBoardSkill({ encounter, encounterLevel, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, setScoundrelStepDraft, repositionDraft, setRepositionDraft, setMoveMode, focusActionAndReturn, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, turnOwner, checkpointBlocked, activeCombatant, canPay, selectedTarget, pushLog, boardStrikeGeometry, spawnFloat, spawnVfx, spawnImmunityOverlay, showResultBanner, triggerUnitSlide, recordEnemySaveOrPercDeduction, applyDamageToCombatant, spendActions, runChecksWithHeroPoints, resolvePreparedAid },kind, repositionKey, overextend, choosePerformance, assuranceSkill);

  /**
   * Use Consumable (tracks expended items for Post-Session Character Changes!)
   */
  const handleUseConsumable = (itemId: string) => executeBoardConsumable({ pendingHeroReroll, activeCombatant, activeActionsRemaining, combatants, selectedTarget, showResultBanner, spendActions, focusActionAndReturn, spawnVfx, applyDamageToCombatant, pushLog, tileMap, recordEnemyAcDeduction, setCombatants, healCombatant, spawnFloat, setConsumablesUsedByPc }, itemId);

  /**
   * PF2e Remastered Companion, Eidolon & Minion RAW Controls
   */
  const { handleCommandOrSustainMinion, handleMatureFreeAction, handleActTogether, handleCompanionSupport, handleToggleMount } = createBoardCompanionActions({ turnOwner, ownerActionsRemaining, linkedCompanions, activeCombatant, encounter, tileMap, combatants, spendActions, setCombatants, setControlledUnitId, setMoveMode, centerCameraOn, pushLog });

  /**
   * End Turn: Handles Persistent Damage + DC 15 Flat Check, Frightened decay,
   * Auto-Dismissal of unsustained Summons, and Turn Advance (skipping minions/companions/eidolons!)
   */
  const retchSight=(source:Combatant,target:Combatant)=>!checkCreatureLine(source,target,tileMap).blocked&&['observed','concealed'].includes(getTargetVisibilityState(source,target,encounter,tileMap,lightSources,darknessZones).state);
  const retchFloor=(state:readonly Combatant[],actorId:string)=>evilEyeSickenedFloor(state,actorId,retchSight);
  const canRetch=(actor:Combatant)=>!!turnOwner&&!!planRetch(combatants,actor.id,turnOwner.id,20,retchFloor);
  const retch=(actor:Combatant)=>{
    if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return false;
    if(!canRetch(actor))return false;
    const natural=rollD20();
    const result=planRetch(combatants,actor.id,turnOwner.id,natural,retchFloor);
    if(!result)return false;
    setCombatants(prev=>planRetch(prev,actor.id,turnOwner.id,natural,retchFloor)?.state??prev);
    pushLog({actorName:actor.name,side:actor.side,action:'Retch',degree:result.degree,detail:'Fortitude save vs DC '+result.dc+'; '+(result.remaining?'Sickened '+result.remaining+' remains.':'Sickened removed.')});
    return true;
  };
  const handleEndTurn = () => {
    if (checkpointBlocked||!turnOwner || battleOutcome !== 'active'||pendingReaction||pendingHeroReroll||resolverPending||pilotBusyRef.current) return;
    setMoveMode('none');
    setPendingSpellCast(null);
    setSpellHoverTile(null);
    setPendingHeroReroll(null);
    setReachSpellActive(false);
    setSpellstrikeTarget(null);setRunicTargetId(null);setMultiSpellTargetIds([]);setMedicineChoice(null);setBlastChoice(null);setRageChoice(null);
    setControlledUnitId(null);

    executeBoardTurnTransition({ turnOwner, combatants, sizeGeometry:{encounter,tileMap}, auraGeometry:{encounter,lightSources,darknessZones}, encounterStartSeconds:trustedStartSeconds, turnIndex, round, setRound, setCombatants, setTurnIndex, applyDamageToCombatant, spawnVfx, spawnFloat, showResultBanner, pushLog });
  };

  /**
   * Dying Recovery Check or Hero Point Stabilize
   */
  const handleDyingRecovery = (spendHeroPoint: boolean) => executeBoardDyingRecovery({ activeCombatant, setCombatants, pushLog, handleEndTurn }, spendHeroPoint);

  /**
   * Resolve Pending PC Reaction (Shield Block / Champion's Reaction)
   */
  const handleResolveReaction = (accept: boolean,choice?:DefensiveReactionChoice): void => executeLegacyBoardReaction({ tileMap, setCombatants, combatants, pendingReaction, setPendingReaction, turnOwner, pushLog, spawnVfx, showResultBanner, applyDamageToCombatant, executeStrike },accept, choice);

  /**
   * Safety auto-advance if the current turn owner becomes defeated mid-turn
   */
  useEffect(() => {
    if (checkpointBlocked || battleOutcome !== 'active' || pendingReaction || pendingHeroReroll || resolverPending || pilotBusyRef.current) return;
    if (!turnOwner || !turnOwner.defeated) return;
    const timer = setTimeout(() => {
      handleEndTurn();
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnOwner?.id, turnOwner?.defeated, battleOutcome, pendingReaction, pendingHeroReroll,resolverPending]);

  /**
   * Automated Enemy AI Turn Step
   */
  useEffect(() => executeLegacyEnemyTurn({ encounter, restored, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, moveMode, lightSources, darknessZones, focusActionAndReturn, enemyStepDelayRef, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, battleOutcome, checkpointBlocked, activeCombatant, pushLog, canStand, stand, boardStrikeGeometry, dispatchBoardTransaction, dispatchGroundMove, spawnFloat, spawnVfx, spawnSaveOverlay, spawnImmunityOverlay, showResultBanner, triggerUnitSlide, applyDamageToCombatant, healCombatant, spendActions, triggerReactiveStrikes, runCounterSaveBatch, executeStrike, retch, handleEndTurn }), [activeCombatant, combatants, battleOutcome, pendingReaction, pendingHeroReroll,resolverPending]);

  /**
   * Inline GM Adjudication Drawer Apply
   */
  const handleApplyAdjudication = () => {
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
    if(checkpointBlocked||pendingReaction||pendingHeroReroll||resolverPending||pilotBusyRef.current)return;
    const result = settleEncounter({ party, combatants, initialRestrictedAuthority, encounter, completedObjectiveIds, battleOutcome, round, consumablesUsedByPc, adjudicationNotes });
    if (!result.ok) { setCheckpointWarning('Encounter settlement rejected: ' + result.reason); return; }
    onComplete(result.payload);
  };

  const {castOptions, activeFeats, pinnedSet, togglePin, visibleFeats, spellRanksPresent, visibleCasts}=buildTacticalActionList(activeCombatant,activeActionsRemaining,actionQuery,pinnedActions,setPinnedActions);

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
      rulesList.push('Impassable obstacle — blocks movement and Line of Sight.');
      if (tile?.blocksLight !== false) rulesList.push('Blocks light sources and casts shadow.');
    } else if (terrain === 'water') {
      rulesList.push('Aquatic difficult terrain (10 ft per square; Swim or Wade).');
    } else if (terrain === 'cover') {
      rulesList.push('Low Cover (+2 circumstance bonus to AC against ranged/reach attacks).');
    } else if (terrain === 'difficult') {
      rulesList.push('Difficult Terrain (costs 10 ft of movement per square).');
    } else if (terrain === 'greater_difficult') {
      rulesList.push('Greater Difficult Terrain (costs 15 ft of movement per square).');
    } else if (terrain === 'hazard') {
      rulesList.push(hazardsDisabled?'Hazard disabled.':dmMode?`Hazard: Reflex DC ${tile?.hazardDC ?? getLevelDC(encounterLevel)} (${tile?.hazardDamage ?? '1d8'} damage).`:'Known ground hazard. Entering may require a Reflex save.');
    } else {
      rulesList.push('Open floor (5 ft movement per square).');
    }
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
  const {movementActions,tacticalSkillInfos}=tacticalActionDescriptions(activeCombatant);

  return { mapFocus, mapPresentation, encounter, checkpointKey, inspect, longPressProps, dmMode, setRestoration, restored, checkpointWarning, setCheckpointWarning, storedCombatants, tileMap, visibleTileMap, setCombatants, pilotSequence, pilotBusyRef, pilotError, resolverPending, combatants, turnIndex, round, selectedTargetId, setSelectedTargetId, scoundrelStepDraft, setScoundrelStepDraft, repositionDraft, setRepositionDraft, repositionAim, repositionChoices, repositionPreview, selectRepositionAim, forcedDraft, moveMode, setMoveModeRaw, nonlethalStrikes, setNonlethalStrikes, moveAssurance, setMoveAssurance, setMoveMode, chargeDraft, setChargeDraft, setReloadMoveChoice, actionTab, setActionTab, reachSpellActive, rageChoice, setRageChoice, blastChoice, setBlastChoice, medicineChoice, setMedicineChoice, runicTargetId, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, spellstrikeTarget, setSpellstrikeTarget, lightSources, darknessZones, objectiveProgress, completedObjectiveIds, hazardsDisabled, viewportRef, tilePx, pan, centerCameraOn, applyZoomAtPoint, handleFitFullMat, onPointerDown, onPointerMove, onPointerUp, mapLayerMode, inspectedTile, setInspectedTile, logs, floatingTexts, movingUnits, vfxEvents, resultBanner, setResultBanner, overtureSkill, setOvertureSkill, pendingSpellCast, setPendingSpellCast, bloodMagicSelection, setBloodMagicSelection, castRankChoice, setCastRankChoice, castChoiceRef, actionQuery, setActionQuery, setSpellHoverTile, pendingReaction, pendingHeroReroll, setPendingHeroReroll, showAdjudicate, setShowAdjudicate, adjNote, setAdjNote, adjHpDelta, setAdjHpDelta, adjCondition, setAdjCondition, setControlledUnitId, recallSelection, recallModalTargetId, setRecallModalTargetId, battleOutcome, turnOwner, checkpointBlocked, linkedCompanions, activeCombatant, getEffectiveActions, activeActionsRemaining, canPay, ownerActionsRemaining, selectedTarget, pushLog, canRaiseShield, raiseShield, canStand, stand, boardStrikeGeometry, dispatchBoardTransaction, respondToPilot, triggerUnitSlide, spellTargetingInfo, spellDraft, castResourcesReady, spellAimTargetId, selectSpellTargetId, firstChargePreview, movementDraft, abilityDraft, routeDetails, clearMovementPreview, abilityAimDraft, setAbilityAimDraft, selectAbilityAim, abilityAimPreview, abilityAimReady, confirmAbilityAim, boardAim, selectSpellAim, spellAimReady, confirmSpellAim, movementAim, movementPreview, drawnPath, canDrawMovement, previewDrawnMovement, previewMovementAim, confirmMovementAim, handleAttemptObjective, reachableCells, lightGrid, spendActions, triggerReactiveStrikes, executeStrike, handleTileClick, initiateSpellCast, sustainAura, canSustainAura, cackleAura, executeSpellCast, dispatchEquipment, changeHeldEquipment, handleDragonbloodBreath, handlePsiBurst, handlePsycheAction, handleQuickAlchemy, handleQuickBomber, handleVialHeal, handleImproviseAdmixture, handleNudgeTheScales, handleWhispersOfWeakness, castElementalBlast, startRage, handleClassFeat, handleConfirmRecallKnowledge, handleSecretCombatCheck, handleTacticalSkill, handleUseConsumable, handleCommandOrSustainMinion, handleActTogether, canRetch, retch, handleEndTurn, handleDyingRecovery, handleResolveReaction, handleApplyAdjudication, handleFinishEncounter, castOptions, activeFeats, pinnedSet, togglePin, visibleFeats, spellRanksPresent, visibleCasts, cycleMapLayerMode, inspectTileDetail, movementActions, tacticalSkillInfos, pilotOwnerRef, focusActionAndReturn, setPendingReaction, spawnFloat, spawnVfx, showResultBanner, recordEnemyAcDeduction, recordEnemySaveOrPercDeduction, isWallTile, forcedMoveAway, applyDamageToCombatant, resolvePreparedAid, combatantSnapshot, setCombatantSnapshot, setPilotError, spellshapeActive, widenSpellActive, setReachSpellActive, setLightSources, setDarknessZones, spawnSaveOverlay, spawnImmunityOverlay, healCombatant, runChecksWithHeroPoints, rollBaneSaves, encounterLevel, enemyStepDelayRef, dispatchGroundMove, runCounterSaveBatch };
}

export type TacticalBoardViewContext = ReturnType<typeof useTacticalBoardController>;
import { CombatBoardInitiative } from './CombatBoardInitiative';
import { CombatBoardMapPane } from './CombatBoardMapPane';
import { CombatBoardCommandDeck } from './CombatBoardCommandDeck';
import { CombatBoardRecallDialog } from './CombatBoardRecallDialog';
import { CombatBoardDialogs } from './CombatBoardDialogs';

export const TacticalCombatBoard: React.FC<TacticalCombatBoardProps> = (props) => {
  const context = useTacticalBoardController(props);
  const { encounter, checkpointKey, checkpointWarning, resolverPending, scoundrelStepDraft, pendingReaction, pendingHeroReroll, checkpointBlocked } = context;
  return (<>
    <div inert={!!resolverPending||checkpointBlocked||!!scoundrelStepDraft} className="combat-workspace gap-1.5 select-none">
      {checkpointWarning&&<div role="alert" className="text-xs text-amber-300 p-2 border border-amber-500/40 rounded">{checkpointWarning}</div>}
      {checkpointKey&&(pendingReaction||pendingHeroReroll)&&<div className="text-xs text-amber-300 p-1">Legacy decision: reloading restores the last stable encounter checkpoint.</div>}
<CombatBoardInitiative context={context}/>
<div className="combat-stage-split">
<CombatBoardMapPane context={context}/>
<CombatBoardCommandDeck context={context}/>
</div>
<CombatBoardRecallDialog context={context}/>
</div>
<CombatBoardDialogs context={context}/>
  </>);
};
