import { createBoardStrikeActions } from '../lib/rules/integration/boardStrikeActions';
import { createBoardSpellExecution } from '../lib/rules/integration/boardSpellExecution';
import { createBoardReactionActions } from '../lib/rules/integration/boardReactionActions';
import { presentBoardReceipts } from '../lib/rules/integration/boardReceiptPresentation';
import { buildBoardActionMenu, type MapLayerMode } from './boardActionMenu';
import { createBoardTacticalSkillActions } from '../lib/rules/integration/boardTacticalSkillActions';
import { useBoardEnemyTurn } from '../lib/rules/integration/useBoardEnemyTurn';
import { useBoardObjectives } from '../lib/rules/integration/useBoardObjectives';
import { createBoardClassActions } from '../lib/rules/integration/boardClassActions';
import { createBoardSecretChecks } from '../lib/rules/integration/boardSecretChecks';
import { executeBoardConsumable } from '../lib/rules/integration/boardConsumableActions';
import { executeBoardTurnTransition, executeBoardDyingRecovery } from '../lib/rules/integration/boardTurnLifecycle';
import { createBoardEffectActions } from '../lib/rules/integration/boardEffectActions';
import { initiateBoardSpellCast, createBoardAuraActions } from '../lib/rules/integration/boardSpellEntry';
import { executeBoardMovement } from '../lib/rules/integration/boardMovementActions';
import { createBoardCompanionActions } from '../lib/rules/integration/boardCompanionActions';
import { createBoardCheckActions, type HeroCheckTask } from '../lib/rules/integration/boardCheckActions';
import { buildSpellTargetingPreview, buildReachableMovementPreview, buildCombatLightGrid, type BoardMoveMode, type ChargePreviewDraft } from '../lib/rules/integration/combatTargetingPreview';
import { isBoardWallTile, planLegacyForcedMove, applyLegacyMovementPlacement } from '../lib/rules/combat/legacyBoardMovement';
import { createEnemyDeductionActions } from '../lib/rules/combat/enemyDeductionUpdates';
import { useTacticalCamera } from './useTacticalCamera';
import { weaponGripTraits } from '../lib/playerRules';
import { recordWeaponAttempt, weaponTurnId } from '../lib/rules/integration/weaponHistory';
import type { TurnWeaponAttempt } from '../types/pf2e';
import { suddenChargeRequest } from '../lib/rules/integration/basicCombatActions';
import { SUDDEN_CHARGE, planSuddenCharge, suddenChargeStrikeChoices } from '../lib/rules/integration/suddenCharge';
import { runningReloadRequest } from '../lib/rules/integration/basicCombatActions';
import { RUNNING_RELOAD, planRunningReload } from '../lib/rules/integration/runningReload';
import { quickDrawRequest } from '../lib/rules/integration/basicCombatActions';
import { QUICK_DRAW, quickDrawIssues } from '../lib/rules/integration/quickDraw';
import { hasActionGrant } from '../lib/rules/imports/actionGrants';
import { resolveScopedModifier } from '../lib/rules/imports/scopedModifiers';
import { equipmentRequest } from '../lib/rules/integration/basicCombatActions';
import { planEquipmentAction, type EquipmentActionId, type EquipmentSelection } from '../lib/rules/integration/equipmentActions';
import { pairedActivityIssues,type PairedActivityId } from '../lib/rules/integration/pairedActivities';
import { pairedActivityRequest } from '../lib/rules/integration/basicCombatActions';
import {expectedEidolonWeaponLinks,refreshEidolonWeaponLinks} from '../lib/rules/imports/eidolonWeaponLink';
import {expectedEidolonArmor} from '../lib/rules/imports/eidolonEquipment';
import { expectedWornSaveAcquisitions, expectedSharedEidolonSkills } from '../lib/rules/imports/wornItemModifiers';
import { followupAbility } from '../lib/monsterRules';
import { settleDyingRecovery } from '../lib/rules/integration/dyingState';
import {strikeDamageSource} from '../lib/rules/integration/strikeDamageSource';
import type { DamageSourceContext } from '../lib/rules/imports/monsterDamageDefenses';
import { expectedMonsterSaveRoots } from '../lib/rules/imports/monsterSaveModifiers';
import { loadEncounterCheckpoint, saveEncounterCheckpoint, encounterCheckpointIdentity, type EncounterCheckpoint } from '../lib/rules/integration/encounterCheckpoint';
import { dispatchCombatAction, resumeCombatAction, strikeRequest } from '../lib/rules/integration/basicCombatActions';
import { strikePilotIssues } from '../lib/rules/integration/atomicStrike';
import { pendingCombatPrompt, combatPromptDecision } from '../lib/rules/integration/combatPrompt';
import { SeededRandom } from '../lib/rules/core/transactionSupport';
import {canRouteDirectSaveSpell,directSaveSpellRequest,executeDirectSaveSpell} from '../lib/rules/integration/atomicSpellSave';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../lib/rules/integration/atomicSpellEffect';
import type { ActionRequest } from '../lib/rules/core/contracts';
import type { GroundGeometry } from '../lib/rules/integration/groundMovement';
import { planCombatActionDebit, applyCombatActionDebit } from '../lib/rules/integration/combatActionDebit';
import { validateStrike, rollStrikeCheck } from '../lib/rules/integration/strikeCheck';
import { planStrikeDamage } from '../lib/rules/integration/strikeDamage';
import { applyCombatDamage } from '../lib/rules/integration/combatDamage';
import { applyCombatHealing } from '../lib/rules/integration/combatHealing';
import { planPersistentDamageTicks, removePersistentDamageType } from '../lib/rules/integration/persistentDamage';
import { planGroundMovement, type GroundMoveMode } from '../lib/rules/integration/groundMovement';
import { reactiveStrikeCandidates, type LegacyTriggerPhase } from '../lib/rules/integration/legacyReactiveStrike';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { initialCombatantSnapshot, updateLegacyCombatants, previewBasicAction, executeBasicAction, shieldRequest, standRequest, moveRequest } from '../lib/rules/integration/basicCombatActions';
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
import { createSummonedMinionCombatant } from '../lib/pf2eCompanions';
import { getCritSpecDescription } from '../lib/pf2eCompendium';
import {
  calculateFallingDamage,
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
import { playSfx } from '../lib/sfx';
import { groupDamage, physicalDamage, reduceDamagePackets, supportedAdditionalDamage } from '../lib/damagePackets';
import type { DamagePacket, DamageComponent, DefensiveReactionChoice } from '../types/pf2e';
import { basicDamage, vitalSpellMode,rollSpellDamagePackets,scaleSpellAttackPackets } from '../lib/spellEffects';
import { effectiveSpellRank,resolveSpellAttackRoll,resolveSpellSave,resolveSpellDC } from '../lib/rules/integration/spellChecks';
import {validateSpellSaveOutcomes,resolveSpellSaveOutcome,applySpellOutcomeConditions} from '../lib/rules/integration/spellSaveOutcomes';
import {validateSpellImmunity,isImmuneToSpell,applySpellSaveImmunity} from '../lib/rules/integration/spellImmunity';
import {resolveSpellArea,spellAreaShape,spellAreaTargets,validateSpellPoint} from '../lib/rules/integration/spellTargeting';
import {spellActionTraits,rollSpellDisruption,spellEffectImmunity} from '../lib/rules/integration/spellDisruption';
import {spellTargetCount,validateSpellTargetCount,resolveSpellTargetSelection} from '../lib/rules/integration/spellTargetSelection';
import {planMonsterSpellTargets} from '../lib/rules/integration/monsterSpellTargeting';
import {forceBarrageProjectiles,planProjectileAllocation,rollAllocatedProjectiles} from '../lib/rules/integration/spellAllocation';
import type {PlayerActionKind,BlastElement} from '../lib/playerRules';
import { resolveContextualFeatCheck } from '../lib/rules/imports/runtimeModifiers';
import { maneuverWeaponItemModifier } from '../lib/rules/imports/wornItemModifiers';
import { inheritedActionCheckDegree,receivedAidBonus,waivesAidFailurePenalty } from '../lib/rules/imports/inheritedCheckEffects';
import {eligibleSpellstrike,devisedForTarget,canDualWield,lowerFrightened,guidanceBonus,consumeGuidance,effectiveRunicWeapon,runicWeaponEligible,playerTurnActions,playerActionPayment,combineStrikePackets,baneAffected,withinSpellAura,medicineChoices,investigatorWeapon,strategicDice,stratagemAttributeDelta,swashbucklerPrecision,panacheAfterBravado,styleBravado,rangerPrecisionDice,vulnerabilityChoices,knownKineticElements,blastElements,blastDamageDice,playerRecoveryDC,stylishBonus,rageDamageProfile,activeSkillStratagem,canOfferReaction,championReactionInRange,weaponHands,weaponHeld,weaponReady,availableHands,equipWeapon,equipShield,canReloadWeapon} from '../lib/playerRules';
import { CastOption, buildCastOptions, heightenSpell, slotSummary } from '../lib/spellcasting';
import {planCastResources,planCastExecution,type CastSelection} from '../lib/rules/integration/spellCastResources';
import {availableCastCosts,resolveCastVariant} from '../lib/rules/integration/spellCastVariants';
import { spendVial } from '../lib/dailyResources';
import { lookupTactic } from '../lib/pf2eRulesCompendium';
import { ActionListQuery, DEFAULT_ACTION_LIST_QUERY, matchesActionQuery } from '../lib/rulesFilter';
import { CombatActionFilter, PinButton, loadPinnedActions, savePinnedActions } from './CombatActionFilter';
import { getCharacterInitials, useTransparentTokenSrc } from '../lib/portraitRenderer';
import { getCombatantConditionSummary } from '../lib/conditionBadges';
import { RecallKnowledgeModal } from './RecallKnowledgeModal';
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

export type { CombatCompletionPayload } from '../lib/rules/integration/encounterSettlement';
import { settleEncounter, type CombatCompletionPayload } from '../lib/rules/integration/encounterSettlement';

import type {ReviewedInitiativeAuthority} from '../lib/rules/integration/reviewedInitiativeReplacement';
import type {RestrictedSpellAuthority} from '../lib/rules/integration/restrictedSpellAuthority';

interface TacticalCombatBoardProps {
  encounter: CombatEncounterData;
  party: CharacterSheet[];
  worldFlags: string[];
  subtierTemplate?: 'none' | 'weak' | 'elite';
  onComplete: (payload: CombatCompletionPayload) => void;
  /** Scoped session checkpoint key; omitted for transient boards. */
  checkpointKey?: string;
  reviewedInitiativeAuthority?: readonly ReviewedInitiativeAuthority[];
  restrictedSpellAuthority?: RestrictedSpellAuthority;
}

type ActionTab = 'strikes' | 'move' | 'feats' | 'spells' | 'tactics' | 'log';

export const TacticalCombatBoard: React.FC<TacticalCombatBoardProps> = ({
  encounter,
  party,
  worldFlags,
  subtierTemplate = 'none',
  checkpointKey,
  reviewedInitiativeAuthority = [],
  restrictedSpellAuthority,
  onComplete,
}) => {
  const { inspect, longPressProps } = useInspect();
  const { dmMode } = useDmMode();
  const tileMap = useMemo(() => buildTileMap(encounter.terrainTiles), [encounter]);
  const encounterLevel = Math.round(party.reduce((sum, p) => sum + p.level, 0) / Math.max(1, party.length));

  const trustedWornAcquisitions=useMemo(()=>expectedWornSaveAcquisitions(party),[party]);
  const trustedSharedSkills=useMemo(()=>expectedSharedEidolonSkills(party),[party]);
  const trustedEidolonWeapons=useMemo(()=>expectedEidolonWeaponLinks(party),[party]);
  const trustedEidolonArmor=useMemo(()=>expectedEidolonArmor(party),[party]);
  const trustedMonsterRoots=useMemo(()=>expectedMonsterSaveRoots(encounter.enemies,worldFlags,encounter.flagEffects),[encounter.enemies,worldFlags,encounter.flagEffects]);
  const checkpointIdentity=encounterCheckpointIdentity(checkpointKey??'',encounter.id,encounter.creatureTemplates&&Object.keys(encounter.creatureTemplates).length?subtierTemplate+':'+JSON.stringify(Object.entries(encounter.creatureTemplates).sort()):subtierTemplate,party,worldFlags);
  // Freeze trusted encounter-start authority, never derive it from a restored snapshot.
  const [initialRestrictedAuthority]=useState<RestrictedSpellAuthority>(()=>restrictedSpellAuthority??new Map());
  const [restoration,setRestoration]=useState(()=>{
    try{return checkpointKey?loadEncounterCheckpoint(localStorage,checkpointKey,checkpointIdentity,trustedMonsterRoots,trustedWornAcquisitions,trustedSharedSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority):{status:'empty' as const};}
    catch(e){return {status:'invalid' as const,reason:e instanceof Error?e.message:String(e)};}
  });
  const restored=restoration.status==='loaded'?restoration.value:undefined;
  const [checkpointWarning,setCheckpointWarning]=useState(restoration.status==='invalid'?restoration.reason:'');
  const [initBundle] = useState(() =>
    initializeEncounterWithExploration(party, encounter, worldFlags, subtierTemplate, reviewedInitiativeAuthority)
  );
  const [combatantSnapshot, setCombatantSnapshot] = useState(() => restored?.snapshot??initialCombatantSnapshot(initBundle.combatants));
  const storedCombatants = combatantSnapshot.state;
  const setCombatants = useCallback((update: React.SetStateAction<Combatant[]>) => {
    setCombatantSnapshot(previous => updateLegacyCombatants(previous, state => typeof update === 'function' ? update(state) : update));
  }, []);
  const pilotSequence = useRef(restored?.sequence??0);
  const presentedPilotReceipts = useRef(restored?.presentedReceipts??0);
  const pilotBusyRef=useRef(false);
  const pilotOwnerRef=useRef<string|undefined>(restored?.snapshot.pending?restored.ownerId:undefined);
  const [pilotError,setPilotError]=useState('');
  const resolverPending=useMemo(()=>pendingCombatPrompt(combatantSnapshot),[combatantSnapshot]);
  // A moving Bless aura is derived from current positions, not copied into lasting buffs.
  const combatants=useMemo(()=>storedCombatants.map(c=>{
    if(c.defeated)return c;
    const inAura=(a:Combatant,r:number)=>withinSpellAura(r,getPf2eDistanceFt3D(a.x,a.y,a.zFt,c.x,c.y,c.zFt),checkLineAndCover(a.x,a.y,c.x,c.y,tileMap).blocked);
    const bane=storedCombatants.find(a=>a.side==='pc'&&c.side==='enemy'&&!a.defeated&&a.conditions.some(k=>k.name==='Bane Aura'&&k.affectedIds?.includes(c.id)&&inAura(a,k.auraRadiusFt??10)));
    if(c.side!=='pc')return bane?{...c,conditions:[...c.conditions,{name:'Baned' as const,value:1,sourceId:bane.id}]}:c;
    const aura=!hasCondition(c,'Blessed')&&storedCombatants.find(a=>a.side==='pc'&&!a.defeated&&a.conditions.some(k=>k.name==='Bless Aura'&&inAura(a,k.auraRadiusFt??15)));
    const runic=c.conditions.filter(k=>k.name==='Runic Weapon');
    const weapons=runic.length?c.weapons.map(w=>{const effects=runic.filter(k=>k.weaponId===w.id);return effects.length?effectiveRunicWeapon(w,Math.max(...effects.map(k=>k.value??1))):w;}):c.weapons;
    return aura||runic.length?{...c,weapons,conditions:aura?[...c.conditions,{name:'Blessed' as const,sourceId:aura.id}]:c.conditions}:c;
  }),[storedCombatants,tileMap]);
  const [turnIndex, setTurnIndex] = useState(()=>restored?restored.snapshot.state.findIndex(c=>c.id===restored.ownerId):0);
  const turnIndexRef = useRef<number>(turnIndex);
  turnIndexRef.current = turnIndex;
  const [round, setRound] = useState(restored?.round??1);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [moveMode, setMoveMode] = useState<BoardMoveMode>('none');
  const [chargeDraft,setChargeDraft]=useState<ChargePreviewDraft|null>(null);
  const [reloadMoveChoice,setReloadMoveChoice]=useState<{actorId:string;weaponId:string}|null>(null);
  const [actionTab, setActionTab] = useState<ActionTab>('strikes');
  const [reachSpellActive, setReachSpellActive] = useState(false);
  const [rageChoice,setRageChoice]=useState<{actorId:string;free:boolean}|null>(null);
  const [blastChoice,setBlastChoice]=useState<{actorId:string;channel:boolean;targetId:string|null}|null>(null);
  const [vulnerabilityChoice,setVulnerabilityChoice]=useState<{actorId:string;targetId:string;choices:ReturnType<typeof vulnerabilityChoices>}|null>(null);
  const [medicineChoice,setMedicineChoice]=useState<{actorId:string;targetId:string;feat:ImportedFeat}|null>(null);
  const [runicTargetId,setRunicTargetId]=useState<string|null>(null);
  const [multiSpellTargetIds,setMultiSpellTargetIds]=useState<string[]>([]);
  const [spellstrikeTarget,setSpellstrikeTarget]=useState<{actorId:string;targetId:string;weaponId:string}|null>(null);

  // Dynamic per-square lighting state (mutable via Light & Darkness spells + Exploration Repeat a Spell!)
  const [lightSources, setLightSources] = useState<MapLightSource[]>(() => restored?.lightSources??[
    ...(encounter.lightSources ?? []),
    ...initBundle.extraLightSources,
  ]);
  const [darknessZones, setDarknessZones] = useState<DarknessZone[]>(() => restored?.darknessZones??encounter.darknessZones??[]);

  // Pan & Pinch-Zoom Flip-Mat Viewport + Map Layer & Tile Inspector
  const { viewportRef, tilePx, pan, dragStateRef, centerCameraOn, focusActionAndReturn, applyZoomAtPoint, handleFitFullMat, onPointerDown, onPointerMove, onPointerUp } = useTacticalCamera(encounter);
  const [mapLayerMode, setMapLayerMode] = useState<MapLayerMode>('art_rules');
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
  const [pendingSpellCast, setPendingSpellCast] = useState<{ spell: SpellEntry; actionCost: 1 | 2 | 3 } | null>(null);
  /** Which caster/slot the pending spell is cast from (set by initiateSpellCast, read when it resolves). */
  const [castRankChoice, setCastRankChoice] = useState<Record<string, number>>({});
  const castChoiceRef = useRef<CastSelection | null>(null);
  const [actionQuery, setActionQuery] = useState<ActionListQuery>(DEFAULT_ACTION_LIST_QUERY);
  const [pinnedActions, setPinnedActions] = useState<Record<string, string[]>>(() => loadPinnedActions());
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
  const [recallModalTargetId, setRecallModalTargetId] = useState<string | null>(null);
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
  const canPay=(unit:Combatant,cost:number,kind:PlayerActionKind='ordinary')=>{
    const regular=unit.companionKind==='eidolon'?(combatants.find(c=>c.id===unit.masterCombatantId)?.actionsRemaining??0):unit.actionsRemaining;
    return !!playerActionPayment(regular,!!unit.quickenedAction,!!unit.tandemBonusAction,cost,kind);
  };
  const ownerActionsRemaining = getEffectiveActions(turnOwner);
  const selectedTarget = combatants.find((c) => c.id === selectedTargetId) ?? null;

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
    setCombatantSnapshot(previous=>executeBasicAction(previous,request,expectedRevision));
  };
  // Ownership is classified before dispatch, never after a failed execution.
  // Aura and Runic Weapon are still render projections. Do not route a
  // transaction through raw state when it would miss a dynamic modifier.
  const boardStrikeGeometry=():GroundGeometry=>{
    const base={encounter,tileMap};
    if(!turnOwner||storedCombatants.some(c=>c.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name))))return base;
    return {...base,strike:{encounter,tileMap,lightSources,darknessZones,round,turnOwnerId:pilotOwnerRef.current??turnOwner.id,defensiveWindows:true,outcomeWindows:true}};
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
    setCombatantSnapshot(previous=>previous.revision===expected?result.snapshot:previous);
    return true;
  };
  const respondToPilot=(choiceId:string|null)=>{
    if(!resolverPending||pilotBusyRef.current)return;
    const geometry=boardStrikeGeometry();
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
  const dispatchGroundMove=(actor:Combatant,mode:GroundMoveMode,x:number,y:number)=>{
    if(resolverPending||pilotBusyRef.current)return true;
    const geometry=boardStrikeGeometry();
    const plan=planGroundMovement(combatantSnapshot.state,actor.id,mode,x,y,geometry);
    if(plan.route==='legacy')return false;
    if(pendingReaction||pendingHeroReroll||battleOutcome!=='active')return true;
    if(plan.route==='rejected'){
      if(actor.side==='enemy')handleEndTurn();
      return true;
    }
    const request=moveRequest('board:move:'+(++pilotSequence.current),actor.id,mode,x,y);
    const preview=previewBasicAction(combatantSnapshot,request,geometry);
    if(preview.route!=='resolver'||!preview.result.allowed){
      if(actor.side==='enemy')handleEndTurn();
      return true;
    }
    const expectedRevision=combatantSnapshot.revision;
    if(geometry.strike){if(!dispatchBoardTransaction(request,geometry)&&actor.side==='enemy')handleEndTurn();}
    else setCombatantSnapshot(previous=>executeBasicAction(previous,request,expectedRevision,geometry));
    return true;
  };
  // Publish presentation only after React commits the authoritative snapshot.
  useEffect(() => {
    presentBoardReceipts({ combatantSnapshot, presentedPilotReceipts, setReachSpellActive, pushLog, spawnFloat, spawnVfx, showResultBanner, focusActionAndReturn, triggerUnitSlide, enemyStepDelayRef, triggerReactiveStrikes });
  }, [combatantSnapshot]);

  // Checkpoint after committed state and receipt presentation. Callback-based
  // legacy decisions cannot be serialized; keep the last stable checkpoint.
  useEffect(()=>{
    if(!checkpointKey||checkpointBlocked||!turnOwner||pendingReaction||pendingHeroReroll)return;
    const value:EncounterCheckpoint={version:1,identity:checkpointIdentity,snapshot:combatantSnapshot,
      ownerId:pilotOwnerRef.current??turnOwner.id,round,sequence:pilotSequence.current,
      presentedReceipts:presentedPilotReceipts.current,lightSources,darknessZones,logs,consumablesUsedByPc,adjudicationNotes,outcome:battleOutcome};
    try{saveEncounterCheckpoint(localStorage,checkpointKey,value,trustedMonsterRoots,trustedWornAcquisitions,trustedSharedSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority);setCheckpointWarning('');}
    catch(e){setCheckpointWarning('Encounter checkpoint not saved: '+(e instanceof Error?e.message:String(e)));}
  },[checkpointKey,checkpointIdentity,trustedMonsterRoots,trustedWornAcquisitions,trustedSharedSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,checkpointBlocked,combatantSnapshot,turnOwner?.id,round,lightSources,darknessZones,logs,consumablesUsedByPc,adjudicationNotes,battleOutcome,pendingReaction,pendingHeroReroll]);

  const spawnFloat = (x: number, y: number, text: string, tone: FloatingText['tone']) => {
    const id = `ft-${Date.now()}-${Math.random()}`;
    setFloatingTexts((prev) => [...prev, { id, x, y, text, tone }]);
    window.setTimeout(() => {
      setFloatingTexts((prev) => prev.filter((f) => f.id !== id));
    }, 1650);
  };

  const spawnVfx = (fx: Omit<CombatVfxEvent, 'id'>, durationMs = 760) => {
    const id = `vfx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setVfxEvents((prev) => [...prev, { ...fx, id }]);
    window.setTimeout(() => {
      setVfxEvents((prev) => prev.filter((e) => e.id !== id));
    }, durationMs);
  };

  const showResultBanner = (banner: Omit<CombatResultBanner, 'id'>, durationMs = 2600) => {
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    const id = `ban-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setResultBanner({ ...banner, id });
    bannerTimerRef.current = window.setTimeout(() => {
      setResultBanner((cur) => (cur?.id === id ? null : cur));
    }, durationMs);
  };

  // Strict Map Edge Clamping — never allows dragging or zooming past the Flip-Mat border!

  // Trigger smooth sliding token animation + fading path trail + camera framing
  const triggerUnitSlide = (
    unitIds: string[],
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    side: 'pc' | 'enemy' | 'ally'
  ): number => {
    const distTiles = Math.hypot(toX - fromX, toY - fromY);
    const durMs = Math.round(Math.min(950, Math.max(420, distTiles * 125)));
    setMovingUnits((prev) => {
      const next = { ...prev };
      for (const id of unitIds) next[id] = durMs;
      return next;
    });
    window.setTimeout(() => {
      setMovingUnits((prev) => {
        const next = { ...prev };
        for (const id of unitIds) {
          if (next[id] === durMs) delete next[id];
        }
        return next;
      });
    }, durMs + 90);

    spawnVfx(
      {
        kind: 'move_trail',
        fromX,
        fromY,
        toX,
        toY,
        color: side === 'enemy' ? '#E26A66' : '#62C38E',
      },
      durMs + 360
    );
    focusActionAndReturn([{ x: fromX, y: fromY }, { x: toX, y: toY }], durMs + 340);
    return durMs;
  };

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
              getPf2eDistanceFt3D(turnOwner.x, turnOwner.y, turnOwner.zFt, a.x, a.y, a.zFt) -
              getPf2eDistanceFt3D(turnOwner.x, turnOwner.y, turnOwner.zFt, b.x, b.y, b.zFt)
          )[0];
        if (nearestEnemy) setSelectedTargetId(nearestEnemy.id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnIndex]);


  // Spell Target Selection helper info (valid tokens & live AoE/Cone/Line/Emanation preview cells with LoE!)
  const spellTargetingInfo = useMemo(() => buildSpellTargetingPreview({ pendingSpellCast, activeCombatant, combatants, tileMap, encounter, reachSpellActive, spellHoverTile }), [pendingSpellCast, activeCombatant, combatants, tileMap, encounter, reachSpellActive, spellHoverTile]);

  const { objectiveProgress, completedObjectiveIds, hazardsDisabled, handleAttemptObjective } = useBoardObjectives({ combatants, activeCombatant, encounter, round, battleOutcome, setBattleOutcome, setCombatants, pushLog });

  // Reachable cells for active PC movement mode
  const reachableCells = useMemo(() => buildReachableMovementPreview({ activeCombatant, moveMode, encounter, tileMap, combatants, chargeDraft }), [activeCombatant, moveMode, encounter, tileMap, combatants, chargeDraft]);

  const lightGrid = useMemo(() => buildCombatLightGrid({ encounter, tileMap, lightSources, darknessZones }), [encounter, tileMap, lightSources, darknessZones]);

  const { recordEnemyAcDeduction, recordEnemySaveOrPercDeduction } = createEnemyDeductionActions(setCombatants);

  const isWallTile = (x: number, y: number) => isBoardWallTile(x, y, encounter, tileMap);
  const forcedMoveAway = (targetId: string, fromX: number, fromY: number, squares: number) => {
    const target = combatants.find(c => c.id === targetId);
    if (!target) return;
    const destination = planLegacyForcedMove(target, fromX, fromY, squares, combatants, encounter, tileMap);
    if (!destination) return;
    triggerUnitSlide([target.id], target.x, target.y, destination.x, destination.y, target.side);
    setCombatants(prev => prev.map(c => c.id === target.id ? { ...c, ...destination } : c));
  };

  const { applyDamageToCombatant, healCombatant, spendActions } = createBoardEffectActions({ combatants, activeCombatant, setCombatants, setPendingReaction, turnIndexRef, setTurnIndex, setLogs, round, spawnFloat, spawnVfx, setReachSpellActive });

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
    const reactors=reactiveStrikeCandidates(actor,from,combatants,phase,(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,tileMap).blocked);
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

  const { executeStrike } = createBoardStrikeActions({ tileMap, storedCombatants, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, resolverPending, combatants, round, lightSources, darknessZones, focusActionAndReturn, pendingReaction, setPendingReaction, pendingHeroReroll, setPendingHeroReroll, turnOwner, pushLog, boardStrikeGeometry, dispatchBoardTransaction, spawnFloat, spawnVfx, showResultBanner, recordEnemyAcDeduction, recordEnemySaveOrPercDeduction, isWallTile, forcedMoveAway, applyDamageToCombatant, spendActions, resolvePreparedAid, triggerReactiveStrikes, encounter });

  /**
   * Handle Tile Click (Movement, Tumble Through, Climb, Fly, Sudden Charge, or Selecting Token)
   */
  const handleTileClick = (x: number, y: number) => {
    if (dragStateRef.current.moved||pendingHeroReroll||resolverPending||pilotBusyRef.current) return;

    // Interactive Spell Target Selection on the Flip-Mat!
    if (pendingSpellCast && activeCombatant) {
      const occupant = combatants.find((c) => !c.defeated && c.x === x && c.y === y);
      if (spellTargetingInfo.mode === 'tile') {
        executeSpellCast(pendingSpellCast.spell, pendingSpellCast.actionCost, occupant ?? null, { x, y });
        return;
      }
      if (occupant && spellTargetingInfo.validTargets.some((t) => t.id === occupant.id)) {
        executeSpellCast(pendingSpellCast.spell, pendingSpellCast.actionCost, occupant, { x, y });
        return;
      }
      return;
    }

    const occupant = combatants.find((c) => !c.defeated && c.x === x && c.y === y);
    if (occupant && moveMode === 'none') {
      setSelectedTargetId(occupant.id);
      setInspectedTile(null);
      return;
    }

    if (moveMode === 'none') {
      setInspectedTile({ x, y });
      return;
    }

    executeBoardMovement({ activeCombatant, moveMode, canPay, pushLog, setMoveMode, reachableCells, chargeDraft, boardStrikeGeometry, storedCombatants, setChargeDraft, reloadMoveChoice, dispatchBoardTransaction, pilotSequence, tileMap, dispatchGroundMove, combatants, setCombatants, spendActions, applyDamageToCombatant, triggerUnitSlide, encounterLevel, triggerReactiveStrikes }, x, y);
  };

  /**
   * Spell Casting Entry Point: enters interactive target selection on the Flip-Mat
   * for targeted / AoE / Darkness / Summon / Single-Ally spells, or casts immediately for Self/Emanation/Light.
   */
  const initiateSpellCast = (spellOrOption: SpellEntry | CastOption, actionOverride?: 1 | 2 | 3, slotRank?: number) =>
    initiateBoardSpellCast({ activeCombatant, combatants, spellstrikeTarget, activeActionsRemaining, executeStrike, setCombatants, setSpellstrikeTarget, pushLog, canPay, castChoiceRef, executeSpellCast, setAdjNote, setShowAdjudicate, setPendingSpellCast, setSpellHoverTile, setMoveMode, setRunicTargetId, setMultiSpellTargetIds, focusActionAndReturn }, spellOrOption, actionOverride, slotRank);

  /**
   * Spell Casting Execution Engine (called after target selection or immediately for Self/Emanation spells)
   */
  const { rollBaneSaves, sustainAura } = createBoardAuraActions({ combatants, tileMap, pushLog, round, canPay, spendActions, setCombatants });
  const { executeSpellCast } = createBoardSpellExecution({ tileMap, combatantSnapshot, setCombatantSnapshot, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, setPilotError, resolverPending, combatants, round, reachSpellActive, setReachSpellActive, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, lightSources, setLightSources, darknessZones, setDarknessZones, focusActionAndReturn, setPendingSpellCast, castChoiceRef, setSpellHoverTile, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, setControlledUnitId, battleOutcome, turnOwner, checkpointBlocked, activeCombatant, canPay, pushLog, boardStrikeGeometry, spawnFloat, spawnVfx, showResultBanner, triggerUnitSlide, recordEnemyAcDeduction, applyDamageToCombatant, healCombatant, spendActions, runChecksWithHeroPoints, triggerReactiveStrikes, rollBaneSaves, encounter });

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
  const { castElementalBlast, startRage, handleClassFeat } = createBoardClassActions({ activeCombatant, blastChoice, canPay, combatants, tileMap, setAdjNote, setShowAdjudicate, spendActions, setCombatants, setBlastChoice, encounter, lightSources, darknessZones, applyDamageToCombatant, pushLog, setRageChoice, pendingHeroReroll, initiateSpellCast, selectedTarget, activeActionsRemaining, boardStrikeGeometry, setChargeDraft, setMoveMode, reachSpellActive, setReachSpellActive, medicineChoice, setMedicineChoice, healCombatant, storedCombatants, dispatchBoardTransaction, pilotSequence, executeStrike, round, setSpellstrikeTarget, setActionQuery, setActionTab, setVulnerabilityChoice });

  /**
   * PF2e Remastered / Organized Play Recall Knowledge confirmation handler
   */
  const { handleConfirmRecallKnowledge, handleSecretCombatCheck } = createBoardSecretChecks({ activeCombatant, activeActionsRemaining, recallModalTargetId, combatants, setRecallModalTargetId, spendActions, setCombatants, showResultBanner, pushLog, pendingHeroReroll, selectedTarget });

  /**
   * PF2e Remastered Tactical Maneuvers & Skill Actions:
   * Demoralize (10-min immunity), Trip, Shove (hazard/fall trigger), Grapple, Disarm,
   * Feint, Escape (MAP + Crit Fail lock), Aid (DC 15 -> +1/+2/+3/+4 circ), Take Cover, Regrip!
   * Full MAP, Agile/Flurry/Weapon Maneuver Traits, Status penalties, and RAW Crit Failure penalties!
   */
  const { handleTacticalSkill } = createBoardTacticalSkillActions({ tileMap, encounterLevel, setCombatants, combatants, focusActionAndReturn, pendingHeroReroll, activeCombatant, activeActionsRemaining, selectedTarget, pushLog, spawnFloat, spawnVfx, showResultBanner, triggerUnitSlide, recordEnemySaveOrPercDeduction, applyDamageToCombatant, spendActions, runChecksWithHeroPoints, resolvePreparedAid, encounter });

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
  const handleEndTurn = () => {
    if (checkpointBlocked||!turnOwner || battleOutcome !== 'active'||pendingReaction||pendingHeroReroll||resolverPending||pilotBusyRef.current) return;
    setMoveMode('none');
    setPendingSpellCast(null);
    setSpellHoverTile(null);
    setPendingHeroReroll(null);
    setReachSpellActive(false);
    setSpellstrikeTarget(null);setRunicTargetId(null);setMultiSpellTargetIds([]);setMedicineChoice(null);setVulnerabilityChoice(null);setBlastChoice(null);setRageChoice(null);
    setControlledUnitId(null);

    executeBoardTurnTransition({ turnOwner, combatants, turnIndex, setRound, setCombatants, setTurnIndex, applyDamageToCombatant, spawnVfx, spawnFloat, showResultBanner, pushLog });
  };

  /**
   * Dying Recovery Check or Hero Point Stabilize
   */
  const handleDyingRecovery = (spendHeroPoint: boolean) => executeBoardDyingRecovery({ activeCombatant, setCombatants, pushLog, handleEndTurn }, spendHeroPoint);

  /**
   * Resolve Pending PC Reaction (Shield Block / Champion's Reaction)
   */
  const { handleResolveReaction } = createBoardReactionActions({ setCombatants, combatants, pendingReaction, setPendingReaction, pushLog, spawnVfx, showResultBanner, applyDamageToCombatant, executeStrike });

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
  useBoardEnemyTurn({ tileMap, setCombatants, pilotBusyRef, resolverPending, combatants, lightSources, darknessZones, focusActionAndReturn, enemyStepDelayRef, pendingReaction, pendingHeroReroll, battleOutcome, checkpointBlocked, activeCombatant, pushLog, canStand, stand, dispatchGroundMove, spawnFloat, spawnVfx, showResultBanner, triggerUnitSlide, applyDamageToCombatant, spendActions, runChecksWithHeroPoints, triggerReactiveStrikes, executeStrike, handleEndTurn, encounter });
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
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: adjCondition, value: 1 }) } : c
        )
      );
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


  const { castOptions, activeFeats, pinnedSet, togglePin, visibleFeats, spellRanksPresent, visibleCasts, cycleMapLayerMode, inspectTileDetail, movementActions, tacticalSkillInfos } = buildBoardActionMenu({ activeCombatant, activeActionsRemaining, actionQuery, pinnedActions, setPinnedActions, setMapLayerMode, tileMap, encounter, lightSources, darknessZones, encounterLevel });

  return (
    <>
    <div inert={!!resolverPending||checkpointBlocked} className="combat-workspace gap-1.5 select-none">
      {checkpointWarning&&<div role="alert" className="text-xs text-amber-300 p-2 border border-amber-500/40 rounded">{checkpointWarning}</div>}
      {checkpointKey&&(pendingReaction||pendingHeroReroll)&&<div className="text-xs text-amber-300 p-1">Legacy decision: reloading restores the last stable encounter checkpoint.</div>}
      {/* Slim 1-Row Initiative Ribbon (Zero wrapping on phones; hold any chip to inspect!) */}
      <div className="shrink-0 rounded-lg bg-[#1A1F2B] border border-white/10 px-2 py-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
        <span className="text-[11px] font-mono font-bold text-[#E5B85C] shrink-0 mr-1 tabular-nums">
          R{round}
        </span>
        {combatants.map((c, idx) => {
          if (c.masterCombatantId) return null;
          const isCur = idx === turnIndex;
          const petCount = combatants.filter((p) => p.masterCombatantId === c.id && !p.defeated).length;
          const chipLp = longPressProps(() =>
            buildCombatantInspect(
              c,
              Boolean(activeCombatant && c.side !== activeCombatant.side && isFlankedBy(c, activeCombatant, combatants))
            )
          );
          return (
            <button
              key={c.id}
              type="button"
              {...chipLp}
              onClick={() => {
                setSelectedTargetId(c.id);
                setInspectedTile(null);
                centerCameraOn(c.x, c.y);
              }}
              className={`inline-flex items-center gap-1 pl-1 pr-2 py-0.5 min-h-[30px] rounded-md text-[11px] whitespace-nowrap border transition-colors shrink-0 cursor-pointer ${
                c.defeated
                  ? 'bg-white/5 border-white/5 text-[#6B7280] line-through'
                  : isCur
                  ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-bold'
                  : selectedTargetId === c.id
                  ? 'bg-[#262E40] border-white/50 text-[#F3F4F6]'
                  : c.side === 'pc'
                  ? 'bg-[#11141B] border-[#62C38E]/35 text-[#F3F4F6]'
                  : 'bg-[#11141B] border-[#E26A66]/40 text-[#F3F4F6]'
              }`}
            >
              <CombatAvatarThumb
                src={c.portraitUrl}
                name={c.name}
                color={c.tokenColor}
                className={`w-4 h-4 ${c.defeated ? 'opacity-40 grayscale' : ''}`}
              />
              <span>
                {c.name.split(' ')[0]}
                {petCount > 0 && <span className="ml-0.5 opacity-75">+{petCount}</span>}{' '}
                <span className="font-mono tabular-nums opacity-85">
                  {c.side === 'enemy' ? getEnemyWoundStatus(c).shortLabel : c.currentHp}
                </span>
                {dmMode && c.side === 'enemy' && (
                  <span className={`ml-1 font-mono tabular-nums ${DM_DIM_TEXT_CLASS}`} title="DM Mode: true HP">
                    {c.currentHp}/{c.maxHp}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Viewport-Locked Split: Flip-Mat Canvas (Top/Left) + Docked Command Deck (Bottom/Right) */}
      <div className="combat-stage-split">
        {/* 24x30 Official Paizo Flip-Mat Pan/Zoom Viewport */}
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
                  ? getPf2eDistanceFt3D(
                      activeCombatant.x,
                      activeCombatant.y,
                      activeCombatant.zFt,
                      selectedTarget.x,
                      selectedTarget.y,
                      selectedTarget.zFt
                    )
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
                    {pendingReaction.choices?.length?pendingReaction.choices.map(choice=><button key={choice.reactorId+choice.type} type="button" onClick={()=>handleResolveReaction(true,choice)} className="px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold">{choice.label}</button>):<button type="button" onClick={()=>handleResolveReaction(true)} className="px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer">{pendingReaction.type==='nimble_dodge'?'Nimble Dodge':pendingReaction.type==='magic_shield_block'?'Block with Shield spell':pendingReaction.type==='shield_block'?'Shield Block':'Champion reaction'}</button>}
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

              {/* Pending Hero Point Reroll */}
              {pendingHeroReroll && (
                <div className="pointer-events-auto w-full max-w-[460px] rounded-lg bg-[#1D1810]/95 backdrop-blur-md border border-[#D4A24C]/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xl">
                  <div className="text-xs text-[#F3F4F6] min-w-0 flex-1">
                    <strong className="text-[#E5B85C]">Hero Point:</strong> {pendingHeroReroll.pcName} rolled{' '}
                    {pendingHeroReroll.previousTotal} (d20={pendingHeroReroll.previousNat}) on {pendingHeroReroll.label} and failed (DC {pendingHeroReroll.dc}). Spend 1 to reroll and use the new result?
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const fn = pendingHeroReroll.onReroll;
                        setPendingHeroReroll(null);
                        fn();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reroll</span>
                    </button>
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
                      <button type="button" disabled={!confirmed.ok||!first} className="px-2 py-1 rounded border border-[#E5B85C] disabled:opacity-35" onClick={()=>{if(first)executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,first,{x:first.x,y:first.y},{targetIds:multiSpellTargetIds});}}>Cast on selected</button>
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

        {/* DOCKED COMMAND DECK (Zero page scrolling — sits in thumb zone on portrait & side-by-side in landscape/desktop!) */}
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
                            {activeCombatant.reactionAvailable ? ' · ↺' : ''}{activeCombatant.quickenedAction?' · +1 Stride/Strike':''}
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

                    {(activeCombatant.hasReactiveStrike||activeCombatant.preparedAidForId)&&<div className="flex flex-wrap items-center gap-1 text-xs">{activeCombatant.hasReactiveStrike&&<button type="button" className="border rounded px-2 py-1" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,reserveReactiveStrike:!c.reserveReactiveStrike}:c))}>Reactive Strike: {activeCombatant.reserveReactiveStrike?'reserved':'automatic'}</button>}{activeCombatant.preparedAidForId&&<button type="button" className="border rounded px-2 py-1" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,reserveAid:!c.reserveAid}:c))}>Aid: {activeCombatant.reserveAid?'reserved':'automatic'}</button>}</div>}
                    {activeCombatant.quickTemperAvailable&&<button type="button" className="border rounded px-2 py-1 text-xs text-[#E5B85C]" onClick={()=>handleClassFeat(activeCombatant.feats!.find(f=>f.combatActionKey==='rage')!)}>Quick-Tempered: Rage (free)</button>}
                    {rageChoice?.actorId===activeCombatant.id&&<div className="flex gap-1 text-xs">Choose Rage damage: <button type="button" className="border rounded px-2 py-1" onClick={()=>startRage('normal',undefined,rageChoice.free)}>Weapon type</button><button type="button" className="border rounded px-2 py-1" onClick={()=>startRage('spirit',undefined,rageChoice.free)}>Spirit</button><button type="button" className="border rounded px-2 py-1" onClick={()=>setRageChoice(null)}>Cancel</button></div>}
                    {activeCombatant.className?.toLowerCase()==='kineticist'&&<div className="flex gap-1 items-center text-xs"><span>Kinetic aura: {activeCombatant.kineticAuraActive?'active':'inactive'}</span><button type="button" className="border rounded px-2 py-1" disabled={!activeCombatant.kineticAuraActive&&!canPay(activeCombatant,1)} onClick={()=>{if(activeCombatant.kineticAuraActive){setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,kineticAuraActive:false}:c));}else setBlastChoice({actorId:activeCombatant.id,channel:true,targetId:selectedTarget?.side==='enemy'?selectedTarget.id:null});}}>{activeCombatant.kineticAuraActive?'Dismiss aura':'Channel Elements'}</button></div>}
                    {blastChoice?.actorId===activeCombatant.id&&<div className="flex flex-wrap items-center gap-1 text-xs text-[#86EFAC]">{blastChoice.channel?'Channel Elements (1◆)':'Elemental Blast'} {blastChoice.channel&&<button className="border rounded px-2 py-1" type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>{spendActions(activeCombatant.id,1);setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,kineticAuraActive:true}:c));setBlastChoice(null);}}>Activate only</button>}{blastChoice.targetId&&knownKineticElements([activeCombatant.playerSubclass??'',...(activeCombatant.playerSpecials??[])]).flatMap(el=>blastElements[el].types.flatMap(type=>(['melee','ranged'] as const).flatMap(mode=>(blastChoice.channel?[1] as const:[1,2] as const).map(cost=><button type="button" key={el+type+mode+cost} className="border rounded px-2 py-1" disabled={!canPay(activeCombatant,cost)} onClick={()=>castElementalBlast(el,type,mode,cost)}>{el} {type} {mode} {cost}◆</button>))))}<button type="button" className="px-2 py-1 rounded bg-white/10" onClick={()=>setBlastChoice(null)}>Cancel</button></div>}
                    {activeCombatant.stratagemMode==='pending'&&<div className="flex flex-wrap items-center gap-1 text-xs text-[#86EFAC]">Stratagem d20: {activeCombatant.devisedRoll}. Choose {(['attack','skill'] as const).map(mode=><button key={mode} type="button" className="px-2 py-1 border rounded" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,stratagemMode:mode}:c))}>{mode==='attack'?'Attack Stratagem':'Skill Stratagem'}</button>)}</div>}
                    {activeCombatant.stratagemMode==='attack'&&activeCombatant.devisedRoll!=null&&<button type="button" className="px-2 py-1 rounded border text-xs" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,stratagemUseInt:c.stratagemUseInt===false}:c))}>Stratagem {activeCombatant.devisedRoll} · {activeCombatant.stratagemUseInt===false?'normal attribute':'INT if eligible'} (toggle)</button>}
                    {vulnerabilityChoice?.actorId===activeCombatant.id&&<div className="flex flex-wrap gap-1 text-xs text-[#86EFAC]">Exploit Vulnerability: {vulnerabilityChoice.choices.map(choice=><button key={choice.mode+choice.type} type="button" className="px-2 py-1 rounded border" onClick={()=>{setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,exploitedVulnerability:{targetId:vulnerabilityChoice.targetId,...choice}}:c));setVulnerabilityChoice(null);}}>{choice.mode==='personal'?'Personal Antithesis':'Mortal Weakness: '+choice.type} {choice.amount}</button>)}</div>}
                    {medicineChoice?.actorId===activeCombatant.id&&<div className="flex flex-wrap gap-1 items-center text-xs text-[#86EFAC]">Battle Medicine: choose DC {medicineChoices(activeCombatant.skillRanks?.medicine??2).map(t=><button key={t.dc} type="button" className="px-2 py-1 border rounded border-[#62C38E]" onClick={()=>handleClassFeat(medicineChoice.feat,t.dc)}>DC {t.dc} (+{t.bonus} HP)</button>)}<button type="button" className="px-2 py-1 rounded bg-white/10" onClick={()=>setMedicineChoice(null)}>Cancel</button></div>}
                    {hasCondition(activeCombatant,'Guidance')&&<button type="button" className="px-2 py-1 rounded border border-[#62C38E]/60 text-xs text-[#86EFAC]" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:hasCondition(c,'Guidance Armed')?removeCondition(c.conditions,'Guidance Armed'):addOrUpdateCondition(c.conditions,{name:'Guidance Armed',durationRounds:1})}:c))}>{hasCondition(activeCombatant,'Guidance Armed')?'Guidance armed — tap to cancel':'Use Guidance on next attack / maneuver'}</button>}
                    {(['Bless Aura','Bane Aura'] as const).map(name=>activeCombatant.conditions.some(c=>c.name===name)&&<button key={name} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!canPay(activeCombatant,1)||activeCombatant.conditions.some(c=>c.name===name&&c.sustainedRound===round)} onClick={()=>sustainAura(activeCombatant,name)}>Sustain {name.replace(' Aura','')} (+10 ft)</button>)}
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
                    const needsSustain = comp.isSummoned && !comp.sustainedThisTurn;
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
                        disabled={ownerActionsRemaining < 1}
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
                            {activeCombatant.heldWeaponHands&&<p className="text-xs text-[#9CA3AF]">Hands free: {availableHands(activeCombatant)}/2 · Draw and stow equipment for 1 action.</p>}
                            {activeCombatant.weapons.map((w) => {
                              const atkInfo = getEffectiveAttackBonus(activeCombatant, w, selectedTarget,undefined,{weaponHistoryTurnId:weaponTurnId(activeCombatant,turnOwner?.id,round)});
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
                                    disabled={!canPay(activeCombatant,1,'strike')||activeCombatant.finisherUsed || !selectedTarget || selectedTarget.side !== 'enemy' || needsReload||!ready}
                                    onClick={() => selectedTarget && executeStrike(activeCombatant, selectedTarget, w)}
                                    className="flex-1 text-left px-2.5 py-2 min-h-[44px] rounded-lg bg-[#11141B] hover:bg-white/5 disabled:opacity-45 border border-white/10 text-xs flex items-center justify-between gap-2 cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-semibold text-[#F3F4F6] truncate">{w.name} (1◆) {!held?' · Stowed':!ready?' · Needs free hand':''}</div>
                                      <div className="text-[10px] text-[#9CA3AF] truncate">
                                        {w.damageDice}d{w.damageDie}
                                        {w.damageBonus >= 0 ? `+${w.damageBonus}` : w.damageBonus} {w.damageType}
                                        {w.isRanged ? ` · ${w.rangeIncrementFt ?? 30}ft` : ''}
                                      </div>
                                    </div>
                                    <span className="font-mono font-bold text-[#E5B85C] tabular-nums shrink-0">
                                      {formatMod(atkInfo.bonus)}
                                    </span>
                                  </button>
                                  {activeCombatant.heldWeaponHands&&weaponHands(w)>0&&<button type="button" disabled={!canPay(activeCombatant,1)||!held&&availableHands(activeCombatant)<weaponHands(w)} onClick={()=>changeHeldEquipment(w,!held)} className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40">{held?'Stow':'Draw'} (1◆)</button>}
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
                                    { label: 'Hardness', value: `${activeCombatant.shield!.hardness}` },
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
                            {movementActions.map((m) => (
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
                                disabled={!canPay(activeCombatant,1,m.mode==='stride'?'stride':'ordinary')}
                                onClick={() => setMoveMode(moveMode === m.mode ? 'none' : m.mode)}
                                className={`px-2 py-2 min-h-[44px] rounded-lg text-left border text-xs cursor-pointer ${
                                  moveMode === m.mode
                                    ? 'bg-[#62C38E]/20 border-[#62C38E] text-[#F3F4F6]'
                                    : 'bg-[#11141B] border-white/10 text-[#F3F4F6]'
                                }`}
                              >
                                <div className="font-semibold leading-tight truncate">{m.label}</div>
                                <div className="text-[10px] text-[#9CA3AF] truncate">{m.shortDesc}</div>
                              </button>
                            ))}
                            {hasCondition(activeCombatant, 'Prone') ? (
                              <button
                                type="button"
                                {...longPressProps(() => ({
                                  title: 'Stand Up (1◆)',
                                  subtitle: 'Move Action',
                                  accent: 'gold',
                                  sections: [{ heading: 'PF2e Rule', body: 'Remove the Prone condition. Triggers Reactive Strike from adjacent foes.' }],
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
                            {activeCombatant.daily?.vials && (
                              <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#11141B] border border-[#62C38E]/30 text-xs">
                                <div className="min-w-0 flex-1">
                                  <div className="font-semibold text-[#F3F4F6]">
                                    Versatile vials{' '}
                                    <span className="font-mono text-[#62C38E]">
                                      {activeCombatant.daily.vials.current}/{activeCombatant.daily.vials.max}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-[#9CA3AF]">Quick Alchemy (1◆) spends a vial to make an alchemical item or quick vial.</div>
                                </div>
                                <button
                                  type="button"
                                  disabled={activeActionsRemaining < 1 || activeCombatant.daily.vials.current <= 0}
                                  onClick={() => {
                                    spendActions(activeCombatant.id, 1);
                                    setCombatants((prev) =>
                                      prev.map((c) => (c.id === activeCombatant.id ? { ...c, daily: spendVial(c.daily) } : c))
                                    );
                                    pushLog({
                                      actorName: activeCombatant.name,
                                      side: 'pc',
                                      action: 'Quick Alchemy (1◆)',
                                      detail: `Spent a versatile vial (${(activeCombatant.daily?.vials?.current ?? 1) - 1} left). Use the bomb or item it made with Adjudicate.`,
                                    });
                                  }}
                                  className="px-2.5 py-1.5 min-h-[34px] rounded text-[11px] font-semibold bg-[#62C38E]/20 text-[#62C38E] hover:bg-[#62C38E] hover:text-[#11141B] disabled:opacity-35 cursor-pointer"
                                >
                                  Quick Alchemy
                                </button>
                              </div>
                            )}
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
                              activeCombatant.daily?.vials || activeCombatant.daily?.preparedTactics?.length ? null : <p className="text-xs text-[#9CA3AF]">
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
                                  opt.kind === 'cantrip'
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
                                  { key: 'grapple', label: 'Grapple (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('grapple') },
                                  { key: 'disarm', label: 'Disarm (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('disarm') },
                                  { key: 'feint', label: 'Feint (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('feint') },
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
      </div>

      {/* PF2e Remastered / Organized Play Recall Knowledge Modal */}
      {recallModalTargetId && activeCombatant && (() => {
        const rkTarget = combatants.find(
          (c) => c.id === recallModalTargetId && c.side === 'enemy' && !c.defeated
        );
        if (!rkTarget) return null;
        return (
          <RecallKnowledgeModal
            actor={activeCombatant}
            target={rkTarget}
            onCancel={() => setRecallModalTargetId(null)}
            onConfirm={handleConfirmRecallKnowledge}
          />
        );
      })()}
    </div>
    {checkpointBlocked&&<div role="alertdialog" aria-modal="true" className="fixed inset-0 z-[210] bg-black/75 flex items-center justify-center p-4"><div className="w-full max-w-sm rounded-xl p-4 bg-[#1A1F2B] border border-amber-500/60 space-y-3"><h2 className="font-semibold text-white">Encounter checkpoint cannot be restored</h2><p className="text-sm text-amber-200">{checkpointWarning}. Your saved encounter was not overwritten. Restart this encounter only if you intend to discard its saved combat progress.</p><button type="button" className="rounded bg-amber-500 text-black font-semibold px-3 py-2" onClick={()=>{try{if(checkpointKey)localStorage.removeItem(checkpointKey);setRestoration({status:'empty'});setCheckpointWarning('');}catch(e){setCheckpointWarning('Could not remove checkpoint: '+String(e));}}}>Discard checkpoint and restart encounter</button></div></div>}
    {resolverPending&&!checkpointBlocked&&(
      <div role="dialog" aria-modal="true" aria-label="Combat reaction" className="fixed inset-0 z-[200] bg-black/65 flex items-center justify-center p-3">
        <div className="w-full max-w-sm rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/70 p-4 shadow-2xl space-y-3">
          <div className="text-xs uppercase tracking-wide text-[#E5B85C] font-bold">{resolverPending.choices.some(c=>c.actionId==='fortune:hero-point')?'Hero Point':'Reaction window'}</div>
          <div className="text-sm text-[#F3F4F6]"><strong>{resolverPending.reactorName}</strong> may {resolverPending.choices.some(c=>c.actionId==='fortune:hero-point')?'reroll the failed attack':'react'} during {resolverPending.rootActorName}'s {resolverPending.actionLabel}.</div>
          {resolverPending.roll&&<div className="text-xs text-[#F3F4F6]">Original d20: {resolverPending.roll.natural} · Total: {resolverPending.roll.total}. The new result must be used.</div>}
          {resolverPending.position&&resolverPending.actionId==='basic:stride'&&<div className="text-xs text-[#B4BAC6]">Movement paused at square ({resolverPending.position.x}, {resolverPending.position.y}).</div>}
          {pilotError&&<div role="alert" className="text-xs text-red-300">{pilotError}</div>}
          {resolverPending.reactorSide==='enemy'&&!pilotError?<div className="text-xs text-[#B4BAC6]">Resolving enemy reaction…</div>:(
            <div className="flex flex-wrap gap-2">
              {resolverPending.choices.map((choice,i)=><button autoFocus={i===0} key={choice.id} type="button" className="px-4 py-2 rounded bg-[#D4A24C] text-[#11141B] text-sm font-bold" onClick={()=>respondToPilot(choice.id)}>{choice.label}</button>)}
              <button type="button" className="px-4 py-2 rounded bg-white/10 text-sm text-white" onClick={()=>respondToPilot(null)}>{resolverPending.roll?'Keep roll':'Decline'}</button>
            </div>
          )}
        </div>
      </div>
    )}
    </>
  );
};
