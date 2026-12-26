import type {InfusionPick} from '../lib/rules/integration/weaponInfusion';
import {extendsRange,spellshapeKind} from '../lib/rules/integration/spellshapes';
import type {AreaAbility} from '../lib/rules/integration/playerSaveAbilities';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
/** A square the option stands for; options of one group are drawn on one small map. */
export type BoardChoiceSquare={x:number;y:number;group:string};
export type BoardChoice={title:string;text?:string;options:readonly {label:string;square?:BoardChoiceSquare}[];onPick:(index:number)=>void};
import type { CombatEncounterData, CombatLogEntry, SkillKey, ConditionName, DarknessZone, FloatingText, ImportedFeat, MapLightSource, PendingHeroReroll, PendingReaction, SpellEntry } from '../types/pf2e';
import { partyTriggeredTrapKeys, projectVisibleTiles } from '../lib/rules/integration/mapHazardKnowledge';
import { readMapPreference, writeMapPreference, isMapLayerPreference } from '../lib/battleMapPreferences';
import { combatLightsForState } from '../lib/rules/integration/wispAbilities';
import { terrainConcealmentZones } from '../lib/rules/integration/temporaryBattlefieldTerrain';
import type { BoardMoveMode, ChargePreviewDraft } from '../lib/rules/integration/combatTargetingPreview';
import type { PsiBurstMode } from '../lib/rules/integration/psychicFeats';
import type { CastSelection } from '../lib/rules/integration/spellCastResources';
import { type ActionListQuery, DEFAULT_ACTION_LIST_QUERY } from '../lib/rulesFilter';
import { loadPinnedActions } from './CombatActionFilter';
import type { CombatResultBanner, CombatVfxEvent } from './CombatVfxLayer';
import { useTacticalCamera } from './useTacticalCamera';
import type { useTacticalEncounterState } from './useTacticalEncounterState';
import { createEnemyBattleMemory, recordPublicCombatObservation, syncEnemyMemoryFromReceipts, type EnemyBattleMemory, type PublicCombatObservation } from '../lib/rules/combat/enemyBattleMemory';
import type { EnemySpeechBubble } from '../lib/rules/combat/enemyCombatBarks';

type MapLayerMode = 'art_rules' | 'rules_high' | 'clean_art';
type ActionTab = 'strikes' | 'move' | 'feats' | 'spells' | 'tactics' | 'log';

type EncounterPresentationInputs = Pick<ReturnType<typeof useTacticalEncounterState>,
  'restored' | 'initBundle' | 'storedCombatants' | 'combatantSnapshot' | 'tileMap'>;

/** Board-local state only; authoritative actions and checkpoints remain in the existing rules pipeline. */
export function useTacticalBoardPresentationState(encounter: CombatEncounterData, dmMode: boolean,
  { restored, initBundle, storedCombatants, combatantSnapshot, tileMap }: EncounterPresentationInputs) {
  const [round, setRound] = useState(restored?.round??1);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [scoundrelStepDraft,setScoundrelStepDraft]=useState<{actorId:string;round:number;x:number;y:number}|null>(null);
  /** A player decision the board needs before dispatching an action. */
  const [boardChoice,setBoardChoice]=useState<BoardChoice|null>(null);
  const [repositionDraft,setRepositionDraft]=useState<{actorId:string;targetId:string;assuranceSkill?:SkillKey}|null>(null);
  const [repositionAim,setRepositionAim]=useState<string|null>(null);
  useEffect(()=>setRepositionAim(null),[repositionDraft]);
  const [moveMode, setMoveModeRaw] = useState<BoardMoveMode>('none');
  /** Player's lethality choice for Strikes; a weapon used against its own nonlethal trait takes -2. */
  const [nonlethalStrikes, setNonlethalStrikes] = useState(false);
  const [moveAssurance,setMoveAssurance]=useState<{actorId:string;mode:'climb'|'tumble'|'quick_jump'|'sneak'}|null>(null);
  const setMoveMode=useCallback((mode:BoardMoveMode)=>{setMoveAssurance(null);setMoveModeRaw(mode);},[]);
  const [chargeDraft,setChargeDraft]=useState<ChargePreviewDraft|null>(null);
  const [reloadMoveChoice,setReloadMoveChoice]=useState<{actorId:string;weaponId:string;switchForm?:boolean}|null>(null);
  const [actionTab, setActionTab] = useState<ActionTab>('strikes');
  const [spellshapeActive,setSpellshapeActive]=useState<import('../lib/rules/spellcasting/wizardSpellshape').SpellshapeMode|null>(null);
  const reachSpellActive=extendsRange(spellshapeKind(spellshapeActive)),widenSpellActive=spellshapeKind(spellshapeActive)==='widen';
  const setReachSpellActive=(active:boolean)=>setSpellshapeActive(active?'reach':null);
  const setWidenSpellActive=(active:boolean)=>setSpellshapeActive(active?'widen':null);
  const [blastChoice,setBlastChoice]=useState<{actorId:string;channel:boolean;targetId:string|null;infusion?:InfusionPick}|null>(null);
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
  const [storedDarknessZones, setDarknessZones] = useState<DarknessZone[]>(() => restored?.darknessZones??encounter.darknessZones??[]);
  // Concealing clouds come from combatant terrain grants and are never stored with map darkness.
  const darknessZones=useMemo(()=>{const clouds=terrainConcealmentZones(storedCombatants);return clouds.length?[...storedDarknessZones,...clouds]:storedDarknessZones;},[storedDarknessZones,storedCombatants]);
  const [objectiveProgress, setObjectiveProgress] = useState<Record<string, number>>(restored?.objectiveProgress??{});
  const [completedObjectiveIds, setCompletedObjectiveIds] = useState<string[]>(restored?.completedObjectiveIds??[]);
  const [hazardsDisabled, setHazardsDisabled] = useState(()=>!!encounter.objectives?.some(o=>o.tacticalReward==='disable_hazards'&&restored?.completedObjectiveIds?.includes(o.id)));

  // Pan & Pinch-Zoom Flip-Mat Viewport + Map Layer & Tile Inspector
  const { viewportRef, tilePx, getCameraView, watchCamera, boardLayerRef, tableLayerRef, squareAt, tabletop, setTabletop, camera, dragStateRef, centerCameraOn, focusActionAndReturn, zoomBy, handleFitFullMat, onPointerDown, onPointerMove, onPointerUp } = useTacticalCamera(encounter);
  const knownTrapKeys=useMemo(()=>partyTriggeredTrapKeys(combatantSnapshot),[combatantSnapshot]);
  const visibleTileMap=useMemo(()=>projectVisibleTiles(tileMap,knownTrapKeys,dmMode),[tileMap,knownTrapKeys,dmMode]);
  const [mapLayerMode, setMapLayerMode] = useState<MapLayerMode>(()=>readMapPreference('layer','art_rules',isMapLayerPreference));
  useEffect(()=>writeMapPreference('layer',mapLayerMode),[mapLayerMode]);
  const [inspectedTile, setInspectedTile] = useState<{ x: number; y: number } | null>(null);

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
  const [pendingSpellCast, setPendingSpellCast] = useState<{ deliveryId?:string; spell: SpellEntry; actionCost: 1 | 2 | 3 } | null>(null);
  const [bloodMagicSelection,setBloodMagicSelection]=useState('');
  /** Which caster/slot the pending spell is cast from (set by initiateSpellCast, read when it resolves). */
  const [castRankChoice, setCastRankChoice] = useState<Record<string, number>>({});
  const castChoiceRef = useRef<CastSelection | null>(null);
  const [actionQuery, setActionQuery] = useState<ActionListQuery>(DEFAULT_ACTION_LIST_QUERY);
  const [pinnedActions, setPinnedActions] = useState<Record<string, string[]>>(() => loadPinnedActions());
  const [abilityAimDraft,setAbilityAimDraft]=useState<{kind:'breath'|'psi'|'area';mode?:PsiBurstMode;ability?:AreaAbility;aim:{x:number;y:number}|null;first?:{x:number;y:number};path?:readonly {x:number;y:number}[]}|null>(null);
  const [boardAim,setBoardAim]=useState<{x:number;y:number}|null>(null);
  const [spellAimTargetId,setSpellAimTargetId]=useState<string|null>(null);
  const [spellHoverTile, setSpellHoverTile] = useState<{ x: number; y: number } | null>(null);

  const bannerTimerRef = useRef<number | null>(null);
  const enemyStepDelayRef = useRef<number>(620);
  const [enemyBattleMemory, setEnemyBattleMemory] = useState<EnemyBattleMemory>(() => createEnemyBattleMemory(storedCombatants, tileMap, hazardsDisabled));
  const enemyBattleMemoryRef = useRef<EnemyBattleMemory>(enemyBattleMemory);
  useEffect(() => {
    enemyBattleMemoryRef.current = enemyBattleMemory;
  }, [enemyBattleMemory]);
  useEffect(() => {
    setEnemyBattleMemory((prev) => {
      const synced = syncEnemyMemoryFromReceipts(prev, combatantSnapshot.receipts, storedCombatants, tileMap, round, hazardsDisabled);
      enemyBattleMemoryRef.current = synced;
      return synced;
    });
  }, [combatantSnapshot.receipts, storedCombatants, tileMap, round, hazardsDisabled]);
  const recordEnemyObservation = useCallback((observation: PublicCombatObservation) => {
    setEnemyBattleMemory((prev) => {
      const next = recordPublicCombatObservation(prev, observation, storedCombatants);
      enemyBattleMemoryRef.current = next;
      return next;
    });
  }, [storedCombatants]);

  const [enemyBarks, setEnemyBarks] = useState<EnemySpeechBubble[]>([]);
  const barkTimersRef = useRef<Map<string, number>>(new Map());
  const emitEnemyBark = useCallback((bubble: EnemySpeechBubble) => {
    setEnemyBarks((prev) => [...prev.filter((b) => b.speakerId !== bubble.speakerId), bubble]);
    const existingTimer = barkTimersRef.current.get(bubble.speakerId);
    if (existingTimer !== undefined) window.clearTimeout(existingTimer);
    const ttl = Math.max(1200, bubble.expiresAtMs - bubble.createdAtMs);
    const timer = window.setTimeout(() => {
      setEnemyBarks((prev) => prev.filter((b) => b.id !== bubble.id));
      barkTimersRef.current.delete(bubble.speakerId);
    }, ttl);
    barkTimersRef.current.set(bubble.speakerId, timer);
  }, []);
  useEffect(() => () => {
    for (const timer of barkTimersRef.current.values()) window.clearTimeout(timer);
    barkTimersRef.current.clear();
  }, []);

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

  return {
    round, setRound, selectedTargetId, setSelectedTargetId, scoundrelStepDraft, setScoundrelStepDraft, boardChoice, setBoardChoice,
    repositionDraft, setRepositionDraft, repositionAim, setRepositionAim, moveMode, setMoveModeRaw,
    nonlethalStrikes, setNonlethalStrikes, moveAssurance, setMoveAssurance, setMoveMode, chargeDraft,
    setChargeDraft, reloadMoveChoice, setReloadMoveChoice, actionTab, setActionTab, spellshapeActive,
    setSpellshapeActive, reachSpellActive, widenSpellActive, setReachSpellActive, setWidenSpellActive,
    blastChoice, setBlastChoice, medicineChoice, setMedicineChoice, runicTargetId,
    setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, spellstrikeTarget, setSpellstrikeTarget, storedLightSources, storedDarknessZones,
    setLightSources, lightSources, darknessZones, setDarknessZones, objectiveProgress, setObjectiveProgress,
    completedObjectiveIds, setCompletedObjectiveIds, hazardsDisabled, setHazardsDisabled, viewportRef, tilePx,
    getCameraView, watchCamera, boardLayerRef, tableLayerRef, squareAt, tabletop, setTabletop, camera, dragStateRef, centerCameraOn, focusActionAndReturn, zoomBy, handleFitFullMat,
    onPointerDown, onPointerMove, onPointerUp, knownTrapKeys, visibleTileMap, mapLayerMode,
    setMapLayerMode, inspectedTile, setInspectedTile, logs, setLogs, floatingTexts,
    setFloatingTexts, movingUnits, setMovingUnits, vfxEvents, setVfxEvents, resultBanner,
    setResultBanner, overtureSkill, setOvertureSkill, pendingSpellCast, setPendingSpellCast, bloodMagicSelection,
    setBloodMagicSelection, castRankChoice, setCastRankChoice, castChoiceRef, actionQuery, setActionQuery,
    pinnedActions, setPinnedActions, abilityAimDraft, setAbilityAimDraft, boardAim, setBoardAim,
    spellAimTargetId, setSpellAimTargetId, spellHoverTile, setSpellHoverTile, bannerTimerRef, enemyStepDelayRef,
    pendingReaction, setPendingReaction, pendingHeroReroll, setPendingHeroReroll, consumablesUsedByPc, setConsumablesUsedByPc,
    adjudicationNotes, setAdjudicationNotes, showAdjudicate, setShowAdjudicate, adjNote, setAdjNote,
    adjHpDelta, setAdjHpDelta, adjCondition, setAdjCondition, controlledUnitId, setControlledUnitId,
    recallSelection, setRecallSelection, recallModalTargetId, setRecallModalTargetId, battleOutcome, setBattleOutcome,
    enemyBattleMemory, setEnemyBattleMemory, enemyBattleMemoryRef, recordEnemyObservation, enemyBarks, emitEnemyBark,
  };
}
