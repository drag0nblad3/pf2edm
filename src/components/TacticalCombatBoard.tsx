import { terrainStalkerSneak } from '../lib/skillStealth';
import { toolkit } from '../lib/skillToolkits';
import { scrollSpellName, scrollLevel, magicTraditions, trickSkills, scrollCaster, scrollTrickster, trickOutcome, trickAttackBonus } from '../lib/skillTrickMagic';
import { lookupCompendiumSpell } from '../lib/pf2eRulesCompendium';
import { resolveSpellEntry } from '../lib/pf2eCompendium';
import { treatableConditions, treatConditionDC, treatConditionResult } from '../lib/skillTreatCondition';
import { canAttemptTrainedAction } from '../lib/skillProficiency';
import { crawlDistance, movementAllowedWhileProne, jumpCells, jumpLimits, jumpFallback, quickJump, leapLimits, climbDistance, canClimbWithHands } from '../lib/skillMobility';
import { automaticKnowledgeOptions, automaticKnowledgeAvailable } from '../lib/skillAutomaticKnowledge';
import { medicalHealingBonus, battleMedicineMinutes, battleMedicineImmune, medicOverrideMinutes } from '../lib/skillMedicalFeats';
import { applyBonMot, bonMotEligible, retort } from '../lib/skillSocial';
import { isBleeding, removeBleeding, stabilizationDC, stabilizePatient } from '../lib/skillFirstAid';
import { clearOwnGrapple, demoralizeLanguagePenalty, maneuverEligibility, netCircumstance, repositionCells, intimidatingProwessBonus } from '../lib/skillManeuvers';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { assuranceSkills, assuranceTotal, assuredMedicineTier, escapeOptions, resolveSkillCheck, skillCheckText } from '../lib/skillAssurance';
import { detectionFor, setDetectionFor, hideOutcome, seekOutcome, sneakOutcome, sharedSecretRoll } from '../lib/skillStealth';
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
  applySaveFeatures,
  buildTileMap,
  cannotAct,
  checkLineAndCover,
  getAreaCoverBonus,
  getEffectivePerception,
  getEffectiveSkill,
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
  getRecallSkillOptions,
  mergeBound,
  RecallSkillOption,
  resolveOrganizedPlayRecallKnowledge,
  updateCombatantsWithEnemyIntel,
} from '../lib/enemyIntel';
import { createSummonedMinionCombatant } from '../lib/pf2eCompanions';
import { getCritSpecDescription } from '../lib/pf2eCompendium';
import {
  calculateFallingDamage,
  chooseMedicineTier,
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
  formatSecretRollText,
} from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import { CastOption, buildCastOptions, expendSlot, heightenSpell, slotSummary } from '../lib/spellcasting';
import { spendStaffCharges, spendVial } from '../lib/dailyResources';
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

interface CombatAvatarThumbProps {
  src?: string;
  name: string;
  color: string;
  className?: string;
}

const CombatAvatarThumb: React.FC<CombatAvatarThumbProps> = ({ src, name, color, className = 'w-5 h-5' }) => {
  const transparentSrc = useTransparentTokenSrc(src);
  if (transparentSrc) {
    return (
      <img
        src={transparentSrc}
        alt={name}
        draggable={false}
        referrerPolicy="no-referrer"
        className={`${className} rounded-full object-cover object-top bg-[#141824] shrink-0`}
      />
    );
  }
  return (
    <span
      style={{ backgroundColor: color }}
      className={`${className} rounded-full inline-flex items-center justify-center text-[9px] font-bold text-[#11141B] shrink-0 select-none`}
    >
      {getCharacterInitials(name)}
    </span>
  );
};

interface CombatantStandeeTokenProps {
  combatant: Combatant;
  tilePx: number;
  isActive: boolean;
  isTarget: boolean;
  flanked: boolean;
  moveTransitionMs?: number;
  isSpellTargetable?: boolean;
  spellTargetTone?: 'enemy' | 'ally';
  onSelect: () => void;
  onInspect?: () => void;
}

const CombatantStandeeToken: React.FC<CombatantStandeeTokenProps> = ({
  combatant: c,
  tilePx,
  isActive,
  isTarget,
  flanked,
  moveTransitionMs,
  isSpellTargetable,
  spellTargetTone,
  onSelect,
  onInspect,
}) => {
  const transparentSrc = useTransparentTokenSrc(c.portraitUrl);
  const { longPressProps } = useInspect();
  const tokenLongPress = longPressProps(() => (onInspect ? null : buildCombatantInspect(c, flanked)));
  const hpPct =
    c.side === 'enemy'
      ? getEnemyWoundStatus(c).barPct
      : Math.round((c.currentHp / Math.max(1, c.maxHp)) * 100);
  const isMountedRider = Boolean(c.mountedOnId);
  const isCompanionUnit = Boolean(c.masterCombatantId);
  const isDying = hasCondition(c, 'Dying');
  const condSummary = useMemo(() => getCombatantConditionSummary(c, flanked), [c, flanked]);
  const debuffBadges = condSummary.statBadges.filter((b) => b.polarity === 'debuff').slice(0, 2);

  const tokenW = isMountedRider ? Math.max(16, tilePx - 10) : tilePx;
  const tokenH = tokenW;
  const leftPx = isMountedRider ? c.x * tilePx + 8 : c.x * tilePx;
  const topPx = isMountedRider ? c.y * tilePx - 4 : c.y * tilePx;

  const roleTag =
    c.companionKind === 'eidolon'
      ? 'EID'
      : c.companionKind === 'animal_companion'
      ? c.mountedRiderId
        ? 'MNT'
        : 'CMP'
      : c.isSummoned
      ? 'SUM'
      : c.companionKind === 'familiar'
      ? 'FAM'
      : null;

  const baseRingColor = isSpellTargetable
    ? spellTargetTone === 'ally'
      ? '#62C38E'
      : '#F5C563'
    : isActive
    ? '#E5B85C'
    : isTarget
    ? '#F3F4F6'
    : isCompanionUnit
    ? '#60A5FA'
    : c.side === 'pc'
    ? '#62C38E'
    : '#E26A66';

  const transitionStyle =
    moveTransitionMs && moveTransitionMs > 0
      ? `left ${moveTransitionMs}ms cubic-bezier(0.22, 1, 0.36, 1), top ${moveTransitionMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms ease`
      : 'transform 180ms ease';

  const tokenTitle =
    c.side === 'enemy'
      ? `${c.name} (${formatEnemyHpStatus(c)} · AC ${formatEnemyAcLabel(c)}) — Hold or right-click to inspect`
      : `${c.name} (HP ${c.currentHp}/${c.maxHp} · AC ${c.ac}) — Hold or right-click to inspect`;

  return (
    <button
      type="button"
      title={tokenTitle}
      onPointerDown={(e) => {
        tokenLongPress.onPointerDown(e);
      }}
      onPointerMove={tokenLongPress.onPointerMove}
      onPointerUp={tokenLongPress.onPointerUp}
      onPointerCancel={tokenLongPress.onPointerCancel}
      onPointerLeave={tokenLongPress.onPointerLeave}
      onContextMenu={(e) => {
        if (onInspect) {
          e.preventDefault();
          e.stopPropagation();
          onInspect();
        } else {
          tokenLongPress.onContextMenu(e);
        }
      }}
      onClickCapture={tokenLongPress.onClickCapture}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      style={{
        left: leftPx,
        top: topPx,
        width: tokenW,
        height: tokenH,
        transition: transitionStyle,
      }}
      className={`absolute overflow-visible bg-transparent ${
        isSpellTargetable ? 'z-35 cursor-crosshair' : isActive ? 'z-30 scale-[1.06]' : isTarget ? 'z-25' : isMountedRider ? 'z-20' : 'z-15'
      } ${isDying ? 'opacity-60 grayscale' : ''}`}
    >
      {/* Pulsing Spell Target Reticle */}
      {isSpellTargetable && (
        <span
          className={`absolute -inset-1.5 rounded-full border-2 border-dashed animate-pulse pointer-events-none ${
            spellTargetTone === 'ally'
              ? 'border-[#62C38E] bg-[#62C38E]/15 shadow-[0_0_16px_rgba(98,195,142,0.55)]'
              : 'border-[#F5C563] bg-[#F5C563]/15 shadow-[0_0_16px_rgba(245,197,99,0.6)]'
          }`}
        />
      )}

      {/* Subtle Ground Base Disc (under feet) */}
      <span
        style={{
          borderColor: baseRingColor,
          boxShadow: isActive
            ? '0 0 10px rgba(229,184,92,0.85), inset 0 0 6px rgba(229,184,92,0.35)'
            : isTarget
            ? '0 0 8px rgba(243,244,246,0.65)'
            : '0 2px 4px rgba(0,0,0,0.7)',
        }}
        className="absolute bottom-[2px] left-[8%] right-[8%] h-[34%] rounded-full border-2 bg-[#0B0E16]/65 pointer-events-none"
      />

      {/* Full-Body Transparent Standee Figure (or crisp monogram disc if custom unit has no art yet) */}
      {transparentSrc ? (
        <img
          src={transparentSrc}
          alt={c.name}
          draggable={false}
          referrerPolicy="no-referrer"
          style={{
            filter: isActive
              ? 'drop-shadow(0 0 2px rgba(229,184,92,0.95)) drop-shadow(0 2px 3px rgba(0,0,0,0.9))'
              : 'drop-shadow(0 2px 3px rgba(0,0,0,0.92))',
          }}
          className="absolute left-1/2 -translate-x-1/2 bottom-[4px] w-[114%] h-[132%] max-w-none object-contain object-bottom pointer-events-none select-none"
        />
      ) : (
        <span
          style={{
            backgroundColor: c.tokenColor,
            borderColor: baseRingColor,
          }}
          className="absolute inset-1 rounded-full border-2 flex items-center justify-center text-[10px] font-bold text-[#11141B] shadow-md pointer-events-none"
        >
          {getCharacterInitials(c.name)}
        </span>
      )}

      {/* Compact Stat Debuff & Persistent Damage Icon Strip Above Token */}
      {tilePx >= 24 && (condSummary.persistentDamages.length > 0 || debuffBadges.length > 0) && (
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 flex items-center gap-0.5 whitespace-nowrap pointer-events-none z-20">
          {condSummary.persistentDamages.slice(0, 1).map((pd) => (
            <PersistentDamageIcon key={pd.id} item={pd} compact />
          ))}
          {debuffBadges.map((b) => (
            <StatModifierIcon key={b.id} item={b} compact />
          ))}
        </div>
      )}

      {/* Slim HP Bar Along Base */}
      {tilePx >= 22 && !isMountedRider && (
        <div className="absolute -bottom-[2px] left-[10%] right-[10%] h-[4px] rounded-full bg-black/85 overflow-hidden border border-black/70 pointer-events-none">
          <div
            className={`h-full ${
              isCompanionUnit
                ? 'bg-[#60A5FA]'
                : c.side === 'pc'
                ? 'bg-[#62C38E]'
                : 'bg-[#E26A66]'
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
      )}

      {roleTag && tilePx >= 26 && (
        <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 text-[7px] font-mono bg-[#11141B]/95 text-[#E5B85C] border border-[#E5B85C]/60 px-1 rounded leading-tight pointer-events-none">
          {roleTag}
        </span>
      )}
    </button>
  );
};

export interface CombatCompletionPayload {
  victory: boolean;
  rounds: number;
  survivingHp: Record<string, number>;
  consumablesUsedByPc: Record<string, string[]>;
  adjudicationNotes: string[];
  summary: string;
  /** Spell slots and prepared spells after the fight, so spent slots stay spent until daily preparations. */
  spellcastersByPc?: Record<string, SpellcasterProfile[]>;
  /** Focus Points left after the fight. */
  focusByPc?: Record<string, number>;
  /** Staff charges, vials and other daily resources left after the fight. */
  dailyByPc?: Record<string, DailyResources>;
  /** Hero Points left after the fight (they carry across scenes). */
  heroPointsByPc?: Record<string, number>;
  /** Lasting conditions (Wounded, Doomed, Drained, Fatigued) that outlive the encounter. */
  conditionsByPc?: Record<string, ConditionInstance[]>;
  /** For each PC, the PCs they are now immune to Battle Medicine from (until daily rest). */
  battleMedicineImmunity?: Record<string, string[]>;
  battleMedicineImmunityUntil?: Record<string, Record<string, number>>;
  battleMedicineOverrideUntil?: Record<string, number>;
  /** Shield HP after the fight (damaged shields stay damaged until Repaired). */
  shieldHpByPc?: Record<string, number>;
}

interface TacticalCombatBoardProps {
  encounter: CombatEncounterData;
  party: CharacterSheet[];
  worldFlags: string[];
  sessionMinutes?: number;
  subtierTemplate?: 'none' | 'weak' | 'elite';
  onComplete: (payload: CombatCompletionPayload) => void;
}

const MIN_TILE_PX = 12;
const MAX_TILE_PX = 64;
type MapLayerMode = 'art_rules' | 'rules_high' | 'clean_art';
type ActionTab = 'strikes' | 'move' | 'feats' | 'spells' | 'tactics' | 'log';

export const TacticalCombatBoard: React.FC<TacticalCombatBoardProps> = ({
  encounter,
  party,
  worldFlags,
  sessionMinutes = 0,
  subtierTemplate = 'none',
  onComplete,
}) => {
  const { inspect, longPressProps } = useInspect();
  const { dmMode } = useDmMode();
  const tileMap = useMemo(() => buildTileMap(encounter.terrainTiles), [encounter]);
  const encounterLevel = Math.round(party.reduce((sum, p) => sum + p.level, 0) / Math.max(1, party.length));

  const [initBundle] = useState(() =>
    initializeEncounterWithExploration(party, encounter, worldFlags, subtierTemplate)
  );
  const [combatants, setCombatants] = useState<Combatant[]>(() => initBundle.combatants);
  const [turnIndex, setTurnIndex] = useState(0);
  const turnIndexRef = useRef<number>(turnIndex);
  turnIndexRef.current = turnIndex;
  const [round, setRound] = useState(1);
  const [diversionAttempts, setDiversionAttempts] = useState<Record<string, number>>({});
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [pendingReposition, setPendingReposition] = useState<{ actorId: string; targetId: string; distance: number; reach: number } | null>(null);
  const [visitCondition,setVisitCondition] = useState<ConditionInstance|null>(null);
  const [visitTargetId,setVisitTargetId] = useState<string|null>(null);
  const [visitUsedRound,setVisitUsedRound] = useState<Record<string,number>>({});
  const [pendingVisit,setPendingVisit] = useState<{actorId:string;patientId:string;round:number;mode:'medicine'|'stabilize'|'bleeding'|'condition'; condition?:ConditionInstance}|null>(null);
  const [moveMode, setMoveMode] = useState<'none' | 'stride' | 'step' | 'sneak' | 'tumble' | 'climb' | 'fly' | 'crawl' | 'leap' | 'quick_long_jump' | 'quick_high_jump' | 'visit_medicine' | 'visit_stabilize' | 'visit_bleeding' | 'visit_condition' | 'sudden_charge'>('none');
  const [assuranceChoice, setAssuranceChoice] = useState<Record<string, SkillKey | undefined>>({});
  const [actionTab, setActionTab] = useState<ActionTab>('strikes');
  const [reachSpellActive, setReachSpellActive] = useState(false);

  // Dynamic per-square lighting state (mutable via Light & Darkness spells + Exploration Repeat a Spell!)
  const [lightSources, setLightSources] = useState<MapLightSource[]>(() => [
    ...(encounter.lightSources ?? []),
    ...initBundle.extraLightSources,
  ]);
  const [darknessZones, setDarknessZones] = useState<DarknessZone[]>(() => encounter.darknessZones ?? []);

  // Pan & Pinch-Zoom Flip-Mat Viewport + Map Layer & Tile Inspector
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [tilePx, setTilePx] = useState<number>(36);
  const [mapLayerMode, setMapLayerMode] = useState<MapLayerMode>('art_rules');
  const [inspectedTile, setInspectedTile] = useState<{ x: number; y: number } | null>(null);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const tilePxRef = useRef<number>(tilePx);
  const panRef = useRef<{ x: number; y: number }>(pan);
  tilePxRef.current = tilePx;
  panRef.current = pan;

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    initialDist: number;
    initialTilePx: number;
    mapWorldX: number;
    mapWorldY: number;
  } | null>(null);
  const dragStateRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  // Collapsible UI Sections
  const [showCombatLog, setShowCombatLog] = useState<boolean>(true);
  const [showCompanionsBar, setShowCompanionsBar] = useState<boolean>(true);

  // Combat UX state (seeded with Exploration Activity Round-0 triggers!)
  const [logs, setLogs] = useState<CombatLogEntry[]>(() => [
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
  const castChoiceRef = useRef<{ option: CastOption; rank: number } | null>(null);
  const scrollCastRef = useRef<{actorId:string;itemId:string;spellId:string;turn:string;attackBonus:number;spellDC:number}|null>(null);
  const [trickAttempts,setTrickAttempts] = useState<Record<string,{turn:string;skill:SkillKey;successful:boolean}>>({});
  const [actionQuery, setActionQuery] = useState<ActionListQuery>(DEFAULT_ACTION_LIST_QUERY);
  const [pinnedActions, setPinnedActions] = useState<Record<string, string[]>>(() => loadPinnedActions());
  const [spellHoverTile, setSpellHoverTile] = useState<{ x: number; y: number } | null>(null);

  const bannerTimerRef = useRef<number | null>(null);
  const cameraAnimRafRef = useRef<number | null>(null);
  const cameraReturnTimerRef = useRef<number | null>(null);
  const savedCameraRef = useRef<{ tilePx: number; pan: { x: number; y: number } } | null>(null);
  const enemyStepDelayRef = useRef<number>(620);

  const [pendingReaction, setPendingReaction] = useState<PendingReaction | null>(null);
  const [pendingHeroReroll, setPendingHeroReroll] = useState<PendingHeroReroll | null>(null);
  const [consumablesUsedByPc, setConsumablesUsedByPc] = useState<Record<string, string[]>>({});
  const [adjudicationNotes, setAdjudicationNotes] = useState<string[]>([]);
  const [showAdjudicate, setShowAdjudicate] = useState(false);
  const [adjNote, setAdjNote] = useState('');
  const [adjHpDelta, setAdjHpDelta] = useState<number>(0);
  const [adjCondition, setAdjCondition] = useState<'' | ConditionName>('');
  const [controlledUnitId, setControlledUnitId] = useState<string | null>(null);
  const [automaticRecall, setAutomaticRecall] = useState(false);
  const [automaticRecallRound, setAutomaticRecallRound] = useState<Record<string, number>>({});
  const [recallModalTargetId, setRecallModalTargetId] = useState<string | null>(null);
  const [battleOutcome, setBattleOutcome] = useState<'active' | 'victory' | 'defeat'>('active');

  const turnOwner = combatants[turnIndex];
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

  const useAssuranceFor = (actor: Combatant, skill: SkillKey) => assuranceChoice[actor.id] === skill && assuranceTotal(actor, skill) !== undefined;
  const checkSkill = (actor: Combatant, skill: SkillKey, mod: number, dc: number, natural?: number) => resolveSkillCheck(actor, skill, mod, dc, natural ?? (useAssuranceFor(actor, skill) ? 10 : rollD20()), useAssuranceFor(actor, skill));

  const getEffectiveActions = (unit: Combatant | undefined): number => {
    if (!unit) return 0;
    if (unit.companionKind === 'eidolon') {
      const master = combatants.find((c) => c.id === unit.masterCombatantId);
      return (master?.actionsRemaining ?? 0) + (unit.tandemBonusAction ? 1 : 0);
    }
    return unit.actionsRemaining + (unit.tandemBonusAction ? 1 : 0);
  };

  const activeActionsRemaining = getEffectiveActions(activeCombatant);
  const ownerActionsRemaining = getEffectiveActions(turnOwner);
  const selectedTarget = combatants.find((c) => c.id === selectedTargetId) ?? null;

  const pushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => {
    setLogs((prev) => [
      { ...entry, id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, round },
      ...prev.slice(0, 80),
    ]);
  };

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
  const clampPan = (rawX: number, rawY: number, size: number): { x: number; y: number } => {
    const vp = viewportRef.current;
    if (!vp) return { x: Math.round(rawX), y: Math.round(rawY) };
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const mapW = encounter.gridWidth * size;
    const mapH = encounter.gridHeight * size;
    const clampedX =
      mapW <= vw
        ? Math.round((vw - mapW) / 2)
        : Math.max(Math.round(vw - mapW), Math.min(0, Math.round(rawX)));
    const clampedY =
      mapH <= vh
        ? Math.round((vh - mapH) / 2)
        : Math.max(Math.round(vh - mapH), Math.min(0, Math.round(rawY)));
    return { x: clampedX, y: clampedY };
  };

  // Re-clamp map cleanly whenever the viewport resizes (e.g. rotating phone portrait <-> landscape)
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      setPan((prev) => clampPan(prev.x, prev.y, tilePxRef.current));
    });
    ro.observe(vp);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encounter.gridWidth, encounter.gridHeight]);

  // Smooth Camera Animation Engine (always yields immediately to user drag/wheel/pinch!)
  const cancelCameraAnimation = (clearSavedReturn = false) => {
    if (cameraAnimRafRef.current !== null) {
      cancelAnimationFrame(cameraAnimRafRef.current);
      cameraAnimRafRef.current = null;
    }
    if (clearSavedReturn) {
      if (cameraReturnTimerRef.current !== null) {
        window.clearTimeout(cameraReturnTimerRef.current);
        cameraReturnTimerRef.current = null;
      }
      savedCameraRef.current = null;
    }
  };

  const animateCameraTo = (targetTilePx: number, targetPanX: number, targetPanY: number, durationMs = 420) => {
    cancelCameraAnimation(false);
    const startTilePx = tilePxRef.current;
    const startPanX = panRef.current.x;
    const startPanY = panRef.current.y;
    const clampedTargetSize = Math.max(MIN_TILE_PX, Math.min(MAX_TILE_PX, targetTilePx));
    const clampedTarget = clampPan(targetPanX, targetPanY, clampedTargetSize);

    if (
      durationMs <= 16 ||
      (Math.abs(startTilePx - clampedTargetSize) < 0.25 &&
        Math.abs(startPanX - clampedTarget.x) < 2 &&
        Math.abs(startPanY - clampedTarget.y) < 2)
    ) {
      setTilePx(Math.round(clampedTargetSize * 10) / 10);
      setPan(clampedTarget);
      return;
    }

    const startTime = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3); // cubic ease-out
      const curSize = startTilePx + (clampedTargetSize - startTilePx) * eased;
      const curX = startPanX + (clampedTarget.x - startPanX) * eased;
      const curY = startPanY + (clampedTarget.y - startPanY) * eased;
      setTilePx(Math.round(curSize * 10) / 10);
      setPan(clampPan(curX, curY, curSize));
      if (t < 1) {
        cameraAnimRafRef.current = requestAnimationFrame(step);
      } else {
        cameraAnimRafRef.current = null;
      }
    };
    cameraAnimRafRef.current = requestAnimationFrame(step);
  };

  const computeCenteredPan = (gx: number, gy: number, size: number): { x: number; y: number } | null => {
    const vp = viewportRef.current;
    if (!vp) return null;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const desiredX = vw / 2 - (gx + 0.5) * size;
    const desiredY = vh / 2 - (gy + 0.5) * size;
    return clampPan(desiredX, desiredY, size);
  };

  // Auto-center camera smoothly on a grid coordinate
  const centerCameraOn = (gx: number, gy: number, customTilePx?: number, durationMs = 340) => {
    const size = customTilePx ?? tilePxRef.current;
    const nextPan = computeCenteredPan(gx, gy, size);
    if (!nextPan) return;
    animateCameraTo(size, nextPan.x, nextPan.y, durationMs);
  };

  // Frame action points dynamically (zooming out smoothly only if needed) and smoothly return to prior zoom
  const focusActionAndReturn = (points: Array<{ x: number; y: number }>, holdMs = 950) => {
    const vp = viewportRef.current;
    if (!vp || points.length === 0) return;

    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const curSize = tilePxRef.current;
    const curPan = panRef.current;

    const minX = Math.min(...points.map((p) => p.x));
    const maxX = Math.max(...points.map((p) => p.x));
    const minY = Math.min(...points.map((p) => p.y));
    const maxY = Math.max(...points.map((p) => p.y));

    const pad = 54;
    const allVisibleNow = points.every((p) => {
      const sx = curPan.x + (p.x + 0.5) * curSize;
      const sy = curPan.y + (p.y + 0.5) * curSize;
      return sx >= pad && sx <= vw - pad && sy >= pad && sy <= vh - pad;
    });
    if (allVisibleNow) return;

    if (!savedCameraRef.current) {
      savedCameraRef.current = { tilePx: curSize, pan: { ...curPan } };
    }
    const restoreSize = savedCameraRef.current.tilePx;

    const spanTilesX = Math.max(4, maxX - minX + 4);
    const spanTilesY = Math.max(4, maxY - minY + 4);
    const fitSize = Math.min((vw - 64) / spanTilesX, (vh - 64) / spanTilesY);
    const targetSize = Math.max(MIN_TILE_PX, Math.min(curSize, fitSize));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const targetPan = computeCenteredPan(midX, midY, targetSize);
    if (!targetPan) return;

    animateCameraTo(targetSize, targetPan.x, targetPan.y, 400);

    if (cameraReturnTimerRef.current !== null) {
      window.clearTimeout(cameraReturnTimerRef.current);
    }
    cameraReturnTimerRef.current = window.setTimeout(() => {
      cameraReturnTimerRef.current = null;
      const saved = savedCameraRef.current;
      savedCameraRef.current = null;
      if (!saved) return;
      const finalFocus = points[points.length - 1];
      const returnPan = computeCenteredPan(finalFocus.x, finalFocus.y, restoreSize) ?? saved.pan;
      animateCameraTo(restoreSize, returnPan.x, returnPan.y, 520);
    }, Math.max(600, holdMs));
  };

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

  // Clean up camera/banner timers on unmount
  useEffect(() => {
    return () => {
      cancelCameraAnimation(true);
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setControlledUnitId(null);
    scrollCastRef.current=null;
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

  // Smooth zoom around a viewport point (used by wheel zoom, +/- buttons, and pinch-to-zoom)
  const applyZoomAtPoint = (nextSizeRaw: number, focalVpX?: number, focalVpY?: number) => {
    cancelCameraAnimation(true);
    const vp = viewportRef.current;
    const clamped = Math.max(MIN_TILE_PX, Math.min(MAX_TILE_PX, Math.round(nextSizeRaw * 10) / 10));
    const prevSize = tilePxRef.current;
    if (!vp) {
      setTilePx(clamped);
      return;
    }
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const fx = focalVpX ?? vw / 2;
    const fy = focalVpY ?? vh / 2;
    const worldX = (fx - panRef.current.x) / prevSize;
    const worldY = (fy - panRef.current.y) / prevSize;
    const nextPanX = fx - worldX * clamped;
    const nextPanY = fy - worldY * clamped;
    setTilePx(clamped);
    setPan(clampPan(nextPanX, nextPanY, clamped));
  };

  const handleFitFullMat = () => {
    cancelCameraAnimation(true);
    const vp = viewportRef.current;
    if (!vp) {
      setTilePx(16);
      return;
    }
    const fitW = (vp.clientWidth - 16) / encounter.gridWidth;
    const fitH = (vp.clientHeight - 16) / encounter.gridHeight;
    const fitSize = Math.max(MIN_TILE_PX, Math.min(MAX_TILE_PX, Math.floor(Math.min(fitW, fitH))));
    setTilePx(fitSize);
    const mapW = encounter.gridWidth * fitSize;
    const mapH = encounter.gridHeight * fitSize;
    setPan({
      x: Math.round((vp.clientWidth - mapW) / 2),
      y: Math.round((vp.clientHeight - mapH) / 2),
    });
  };

  // Non-passive mouse-wheel / trackpad pinch zoom centered on cursor
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelCameraAnimation(true);
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      applyZoomAtPoint(tilePxRef.current * factor, cx, cy);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encounter.id]);

  // Spell Target Selection helper info (valid tokens & live AoE/Cone/Line/Emanation preview cells with LoE!)
  const spellTargetingInfo = useMemo(() => {
    if (!pendingSpellCast || !activeCombatant) {
      return {
        mode: 'none' as 'none' | 'enemy' | 'ally' | 'tile',
        effectiveRangeFt: 0,
        validTargets: [] as Combatant[],
        previewCells: new Set<string>(),
        previewEnemyCount: 0,
        previewAllyCount: 0,
        shapeLabel: '',
      };
    }
    const { spell, actionCost } = pendingSpellCast;
    const lower = spell.name.toLowerCase();
    const baseRange =
      lower === 'heal'
        ? actionCost === 1
          ? 5
          : 30
        : spell.rangeFt > 0
        ? spell.rangeFt
        : 30;
    const effectiveRangeFt = baseRange + (reachSpellActive ? 30 : 0);

    const isTileSpell =
      spell.targetType === 'aoeBurst' ||
      spell.targetType === 'aoeCone' ||
      spell.targetType === 'aoeLine' ||
      spell.lightEffect === 'darkness' ||
      Boolean(spell.summonSubtype);

    const isAllySpell =
      !isTileSpell &&
      (lower === 'heal' || Boolean(spell.healFormula) || spell.targetType === 'singleAlly');

    const mode: 'enemy' | 'ally' | 'tile' = isTileSpell ? 'tile' : isAllySpell ? 'ally' : 'enemy';

    const shapeLabel =
      spell.targetType === 'aoeCone'
        ? `${spell.areaRadiusFt ?? effectiveRangeFt}-ft Cone`
        : spell.targetType === 'aoeLine'
        ? `${effectiveRangeFt}-ft Line`
        : spell.targetType === 'aoeBurst'
        ? `${spell.areaRadiusFt ?? 15}-ft Burst`
        : '';

    const validTargets = combatants.filter((c) => {
      if (c.defeated) return false;
      if (mode === 'ally' && c.side !== 'pc') return false;
      if ((mode === 'enemy' || mode === 'tile') && c.side !== 'enemy') return false;
      const d = getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, c.x, c.y, c.zFt);
      if (d > effectiveRangeFt) return false;
      const los = checkLineAndCover(activeCombatant.x, activeCombatant.y, c.x, c.y, tileMap);
      return !los.blocked;
    });

    const previewCells = new Set<string>();
    if (mode === 'tile' && spellHoverTile) {
      if (spell.targetType === 'aoeCone') {
        // Directional 90° cone from caster toward hover tile (any direction tile works to aim!)
        if (spellHoverTile.x !== activeCombatant.x || spellHoverTile.y !== activeCombatant.y) {
          getConeCells(
            activeCombatant.x,
            activeCombatant.y,
            spellHoverTile.x,
            spellHoverTile.y,
            spell.areaRadiusFt ?? effectiveRangeFt,
            encounter,
            tileMap
          ).forEach((k) => previewCells.add(k));
        }
      } else if (spell.targetType === 'aoeLine') {
        if (spellHoverTile.x !== activeCombatant.x || spellHoverTile.y !== activeCombatant.y) {
          getLineCells(
            activeCombatant.x,
            activeCombatant.y,
            spellHoverTile.x,
            spellHoverTile.y,
            effectiveRangeFt,
            encounter,
            tileMap
          ).forEach((k) => previewCells.add(k));
        }
      } else {
        const hoverDist = getPf2eDistanceFt3D(
          activeCombatant.x,
          activeCombatant.y,
          activeCombatant.zFt,
          spellHoverTile.x,
          spellHoverTile.y,
          getTileElevationFt(spellHoverTile.x, spellHoverTile.y, tileMap)
        );
        if (hoverDist <= effectiveRangeFt) {
          if (spell.summonSubtype) {
            previewCells.add(tileKey(spellHoverTile.x, spellHoverTile.y));
          } else {
            getBurstCells(spellHoverTile.x, spellHoverTile.y, spell.areaRadiusFt ?? 15, encounter, tileMap).forEach((k) =>
              previewCells.add(k)
            );
          }
        }
      }
    }

    const previewEnemyCount =
      previewCells.size > 0
        ? combatants.filter((c) => c.side === 'enemy' && !c.defeated && previewCells.has(tileKey(c.x, c.y))).length
        : 0;
    const previewAllyCount =
      previewCells.size > 0 && !spell.summonSubtype && spell.lightEffect !== 'darkness'
        ? combatants.filter(
            (c) => c.side === 'pc' && !c.defeated && c.id !== activeCombatant.id && previewCells.has(tileKey(c.x, c.y))
          ).length
        : 0;

    return { mode, effectiveRangeFt, validTargets, previewCells, previewEnemyCount, previewAllyCount, shapeLabel };
  }, [pendingSpellCast, activeCombatant, combatants, tileMap, encounter, reachSpellActive, spellHoverTile]);

  // Check victory / defeat (only primary PCs count toward party defeat, not minions/companions)
  useEffect(() => {
    if (battleOutcome !== 'active') return;
    const liveEnemies = combatants.filter((c) => c.side === 'enemy' && !c.defeated);
    const livePcs = combatants.filter(
      (c) => c.side === 'pc' && !c.masterCombatantId && !c.defeated && !hasCondition(c, 'Dying')
    );
    if (liveEnemies.length === 0) {
      setBattleOutcome('victory');
      playSfx('victory');
    } else if (livePcs.length === 0) {
      setBattleOutcome('defeat');
    }
  }, [combatants, battleOutcome]);

  // Reachable cells for active PC movement mode
  const reachableCells = useMemo<Map<string, { cost: number; passedEnemyId?: string; dropFt?: number }>>(() => {
    if (pendingReposition && activeCombatant?.id === pendingReposition.actorId) {
      const target = combatants.find(c => c.id === pendingReposition.targetId && !c.defeated);
      return target ? repositionCells(activeCombatant, target, pendingReposition.distance, pendingReposition.reach, encounter.gridWidth, encounter.gridHeight, tileMap, combatants) : new Map<string, {cost:number; passedEnemyId?: string; dropFt?:number}>();
    }
    if (!activeCombatant || activeCombatant.side !== 'pc' || moveMode === 'none') {
      return new Map<string, { cost: number; passedEnemyId?: string; dropFt?: number }>();
    }
    if (!movementAllowedWhileProne(hasCondition(activeCombatant,'Prone'),moveMode)) return new Map();
    if (moveMode === 'leap' || moveMode === 'quick_long_jump' || moveMode === 'quick_high_jump') {
      if (moveMode !== 'leap' && !quickJump(activeCombatant)) return new Map();
      return jumpCells(activeCombatant,jumpLimits(activeCombatant,moveMode),encounter.gridWidth,encounter.gridHeight,tileMap,combatants);
    }
    if (moveMode === 'visit_medicine' || moveMode === 'visit_stabilize' || moveMode === 'visit_bleeding' || moveMode === 'visit_condition') {
      const patient = combatants.find(c=>c.id===visitTargetId && c.side==='pc' && !c.defeated);
      if (!patient || visitUsedRound[activeCombatant.id]===round) return new Map();
      return new Map([...computeReachableCells(activeCombatant,encounter,tileMap,combatants,'stride')].filter(([key])=>{
        const [x,y]=key.split(',').map(Number);
        return getPf2eDistanceFt3D(x,y,getTileElevationFt(x,y,tileMap),patient.x,patient.y,patient.zFt)<=5 && !checkLineAndCover(x,y,patient.x,patient.y,tileMap).blocked;
      }));
    }
    const mode = moveMode === 'sudden_charge' || moveMode === 'sneak' ? 'stride' : moveMode;
    const speed = moveMode === 'sudden_charge' ? activeCombatant.speedFt * 2 : moveMode === 'sneak' ? Math.floor(activeCombatant.speedFt / 2) : undefined;
    return computeReachableCells(activeCombatant, encounter, tileMap, combatants, mode, speed);
  }, [activeCombatant, moveMode, encounter, tileMap, combatants, pendingReposition, visitTargetId, visitUsedRound, round]);

  // Precompute per-square light grid ONLY when lightSources / darknessZones / overrides exist
  const lightGrid = useMemo(() => {
    const map = new Map<string, 'bright' | 'dim' | 'dark'>();
    const hasLightVariation =
      encounter.ambientLight !== 'bright' ||
      lightSources.length > 0 ||
      darknessZones.length > 0 ||
      encounter.terrainTiles.some((t) => Boolean(t.lightOverride));
    if (!hasLightVariation) return map;

    for (let y = 0; y < encounter.gridHeight; y++) {
      for (let x = 0; x < encounter.gridWidth; x++) {
        const lvl = computeSquareLightLevel(x, y, encounter, tileMap, lightSources, darknessZones);
        if (lvl !== 'bright') {
          map.set(tileKey(x, y), lvl);
        }
      }
    }
    return map;
  }, [encounter, tileMap, lightSources, darknessZones]);

  /**
   * Mathematically tightens an enemy's deduced Base AC / Save / Perception bounds
   * from public combat roll outcomes without ever revealing un-deduced values.
   */
  const recordEnemyAcDeduction = (
    target: Combatant,
    nat: number,
    total: number,
    degree: DegreeOfSuccess,
    effAc: number
  ): string => {
    if (target.side !== 'enemy') return '';
    const prevBound = getEnemyKnowledge(target).baseAc;
    const prevStr = formatNumericBound(prevBound, false);
    const incoming = deduceBaseTargetFromRoll(nat, total, degree, effAc - target.ac);
    const merged = mergeBound(prevBound, incoming);
    const nextStr = formatNumericBound(merged, false);

    setCombatants((prev) =>
      updateCombatantsWithEnemyIntel(prev, target.id, (intel) => ({
        ...intel,
        baseAc: mergeBound(intel.baseAc, incoming),
      }))
    );

    if (nextStr !== '?' && nextStr !== prevStr) {
      return merged.exact !== undefined
        ? ` (Deduced Base AC ${merged.exact})`
        : ` (Base AC narrowed to ${nextStr})`;
    }
    return '';
  };

  const recordEnemySaveOrPercDeduction = (
    target: Combatant,
    stat: SaveKey | 'perception',
    nat: number,
    total: number,
    degree: DegreeOfSuccess,
    effDc: number
  ): string => {
    if (target.side !== 'enemy') return '';
    const baseDc = 10 + (stat === 'perception' ? target.perception : target.saves[stat]);
    const dcIncoming = deduceBaseTargetFromRoll(nat, total, degree, effDc - baseDc);
    const modIncoming = dcBoundToModBound(dcIncoming);
    const prevIntel = getEnemyKnowledge(target);
    const prevBound = stat === 'perception' ? prevIntel.perception : prevIntel.saves[stat];
    const prevStr = formatNumericBound(prevBound, true);
    const merged = mergeBound(prevBound, modIncoming);
    const nextStr = formatNumericBound(merged, true);

    setCombatants((prev) =>
      updateCombatantsWithEnemyIntel(prev, target.id, (intel) =>
        stat === 'perception'
          ? { ...intel, perception: mergeBound(intel.perception, modIncoming) }
          : {
              ...intel,
              saves: {
                ...intel.saves,
                [stat]: mergeBound(intel.saves[stat], modIncoming),
              },
            }
      )
    );

    const label = stat === 'perception' ? 'Perception' : stat.charAt(0).toUpperCase() + stat.slice(1);
    if (nextStr !== '?' && nextStr !== prevStr) {
      return ` (${label} narrowed to ${nextStr})`;
    }
    return '';
  };

  const isWallTile = (x: number, y: number): boolean =>
    x < 0 || y < 0 || x >= encounter.gridWidth || y >= encounter.gridHeight || tileMap.get(tileKey(x, y))?.terrain === 'wall';

  /** Forced movement straight away from (fromX, fromY), stopping at walls, edges and creatures. */
  const forcedMoveAway = (targetId: string, fromX: number, fromY: number, squares: number) => {
    const t = combatants.find((c) => c.id === targetId);
    if (!t || squares <= 0) return;
    const dx = Math.sign(t.x - fromX);
    const dy = Math.sign(t.y - fromY);
    if (!dx && !dy) return;
    let destX = t.x;
    let destY = t.y;
    for (let step = 1; step <= squares; step++) {
      const nx = t.x + dx * step;
      const ny = t.y + dy * step;
      if (isWallTile(nx, ny)) break;
      if (combatants.some((c) => !c.defeated && c.id !== t.id && c.x === nx && c.y === ny)) break;
      destX = nx;
      destY = ny;
    }
    if (destX === t.x && destY === t.y) return;
    triggerUnitSlide([t.id], t.x, t.y, destX, destY, t.side);
    const nz = getTileElevationFt(destX, destY, tileMap);
    setCombatants((prev) => prev.map((c) => (c.id === t.id ? { ...c, x: destX, y: destY, zFt: nz } : c)));
  };

  const applyDamageToCombatant = (
    targetId: string,
    rawDamage: number,
    damageType: string,
    isCrit = false,
    sourceName = 'Attack',
    extra?: { precision?: number; attackerId?: string; physicalAttack?: boolean }
  ): number => {
    let finalApplied = 0;
    setCombatants((prev) => {
      const target = prev.find((c) => c.id === targetId);
      if (!target) return prev;

      // Identify Summoner <-> Eidolon Shared HP Pool partner
      const sharedPartnerId =
        target.companionKind === 'eidolon'
          ? target.masterCombatantId
          : prev.find((x) => x.masterCombatantId === target.id && x.companionKind === 'eidolon')?.id;

      let dmg = Math.max(0, rawDamage);
      const dt = damageType.toLowerCase();
      const triggeredWeaknesses: Array<{ type: string; value: number }> = [];
      const triggeredResistances: Array<{ type: string; value: number }> = [];
      const triggeredImmunities: string[] = [];

      // Precision damage is ignored by creatures immune to precision (or to critical hits).
      const precision = Math.min(dmg, Math.max(0, extra?.precision ?? 0));
      const precisionImmune =
        target.hasPrecisionImmunity ||
        (target.immunities ?? []).some((im) => /precision|critical/i.test(im));
      if (precision > 0 && precisionImmune) {
        dmg -= precision;
        triggeredImmunities.push('precision');
      }

      const isPhysical = ['slashing', 'piercing', 'bludgeoning'].some((p) => dt.includes(p));
      const typeMatches = (t: string) => {
        const k = t.toLowerCase();
        return (
          dt.includes(k) ||
          k === 'all' ||
          k === 'all-damage' ||
          (k === 'physical' && isPhysical) ||
          (k === 'precision' && precision > 0)
        );
      };

      if (target.immunities && target.immunities.some((im) => !/precision|critical/i.test(im) && dt.includes(im.toLowerCase()))) {
        for (const im of target.immunities) {
          if (dt.includes(im.toLowerCase())) triggeredImmunities.push(im);
        }
        dmg = 0;
      } else if (dmg > 0) {
        // Only the highest applicable weakness and the highest applicable resistance apply.
        const weak = (target.weaknesses ?? []).filter((w) => typeMatches(w.type)).sort((a, b) => b.value - a.value)[0];
        if (weak) {
          dmg += weak.value;
          triggeredWeaknesses.push(weak);
        }
        const res = (target.resistances ?? []).filter((r) => typeMatches(r.type)).sort((a, b) => b.value - a.value)[0];
        if (res) {
          dmg = Math.max(0, dmg - res.value);
          triggeredResistances.push(res);
        }
      }

      finalApplied = dmg;
      let remDmg = dmg;
      let newTemp = target.tempHp;
      if (newTemp > 0) {
        const absorbed = Math.min(newTemp, remDmg);
        newTemp -= absorbed;
        remDmg -= absorbed;
      }
      const newHp = Math.max(0, target.currentHp - remDmg);

      if (triggeredImmunities.length > 0) {
        spawnFloat(target.x, target.y, 'IMMUNE!', 'miss');
      } else {
        const tag =
          triggeredWeaknesses.length > 0
            ? ` (WEAK +${triggeredWeaknesses.reduce((s, w) => s + w.value, 0)})`
            : triggeredResistances.length > 0
            ? ` (RESIST)`
            : '';
        spawnFloat(target.x, target.y, `-${dmg}${tag}`, isCrit ? 'crit' : 'hit');
      }

      // Track whether a primary PC newly transitions to Dying (PF2e Remastered RAW: Initiative shifts directly before current turn owner!)
      let newlyDyingPcId: string | null = null;
      let newlyDyingPcName = '';

      let updatedList = prev.map((c) => {
        if (c.id !== targetId && c.id !== sharedPartnerId) return c;
        let nextConditions = [...c.conditions];
        let defeated = c.defeated;
        let nextActions = c.actionsRemaining;

        // Damage can snap a creature out of confusion (DC 11 flat check).
        if (remDmg > 0 && hasCondition(c, 'Confused') && c.id === targetId && newHp > 0) {
          if (rollD20() >= 11) nextConditions = removeCondition(nextConditions, 'Confused');
        }

        if (newHp === 0 && (remDmg > 0 || c.currentHp > 0)) {
          if (c.side === 'enemy' || c.isSummoned || c.companionKind === 'familiar') {
            defeated = true;
          } else if (c.companionKind === 'eidolon') {
            // Eidolon unmanifests when shared HP hits 0
            defeated = true;
          } else {
            const wasDying = hasCondition(c, 'Dying');
            const wounded = getConditionValue(c, 'Wounded');
            const currentDying = getConditionValue(c, 'Dying');
            // Knocked out: dying 1 (2 on a crit) + wounded. Already dying: +1 (+2 on a crit); wounded isn't added again.
            const newDying = wasDying ? currentDying + (isCrit ? 2 : 1) : (isCrit ? 2 : 1) + wounded;
            const deathAt = Math.max(1, 4 - getConditionValue(c, 'Doomed'));
            nextConditions = addOrUpdateCondition(removeCondition(nextConditions, 'Dying'), { name: 'Dying', value: Math.min(deathAt, newDying) });
            nextConditions = addOrUpdateCondition(nextConditions, { name: 'Prone' });
            nextConditions = addOrUpdateCondition(nextConditions, { name: 'Unconscious' });
            nextActions = 0;
            if (newDying >= deathAt) {
              defeated = true;
            } else if (!wasDying && !c.masterCombatantId) {
              newlyDyingPcId = c.id;
              newlyDyingPcName = c.name;
            }
          }
        }

        return {
          ...c,
          tempHp: newTemp,
          currentHp: newHp,
          actionsRemaining: nextActions,
          conditions: nextConditions,
          defeated,
        };
      });

      // PF2e Remastered RAW: Move newly Dying PC's initiative slot directly BEFORE the turn owner!
      let initShiftLogDetail: string | null = null;
      if (newlyDyingPcId) {
        const curIdx = turnIndexRef.current;
        const currentOwner = updatedList[curIdx];
        if (currentOwner && currentOwner.id !== newlyDyingPcId) {
          const dyingPcObj = updatedList.find((x) => x.id === newlyDyingPcId);
          if (dyingPcObj) {
            const withoutDying = updatedList.filter((x) => x.id !== newlyDyingPcId);
            const ownerNewIdx = withoutDying.findIndex((x) => x.id === currentOwner.id);
            if (ownerNewIdx >= 0) {
              const shiftedDying = { ...dyingPcObj, initiative: currentOwner.initiative };
              withoutDying.splice(ownerNewIdx, 0, shiftedDying);
              updatedList = withoutDying;
              const nextOwnerIdx = ownerNewIdx + 1;
              turnIndexRef.current = nextOwnerIdx;
              setTurnIndex(nextOwnerIdx);
              spawnFloat(dyingPcObj.x, dyingPcObj.y, 'INIT SHIFT', 'condition');
              initShiftLogDetail = `${newlyDyingPcName} fell Dying and moves in Initiative directly before ${currentOwner.name} (PF2e RAW).`;
            }
          }
        }
      }

      if (initShiftLogDetail) {
        setLogs((prevLogs) => [
          ...prevLogs,
          {
            id: `log-dying-init-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            round,
            actorName: newlyDyingPcName,
            side: 'system',
            action: 'Initiative Shift (Dying)',
            detail: initShiftLogDetail!,
          },
        ]);
      }

      // Record observed damage taken, Max HP bounds, and triggered weaknesses/resistances/immunities on enemies!
      if (target.side === 'enemy') {
        const becameDefeated = newHp === 0;
        updatedList = updateCombatantsWithEnemyIntel(
          updatedList,
          target.id,
          (intel) => {
            const knownWeaknesses = [...intel.knownWeaknesses];
            for (const w of triggeredWeaknesses) {
              const idx = knownWeaknesses.findIndex((kw) => kw.type.toLowerCase() === w.type.toLowerCase());
              if (idx >= 0) knownWeaknesses[idx] = { type: w.type, value: w.value, exact: true };
              else knownWeaknesses.push({ type: w.type, value: w.value, exact: true });
            }
            const knownResistances = [...intel.knownResistances];
            for (const r of triggeredResistances) {
              const idx = knownResistances.findIndex((kr) => kr.type.toLowerCase() === r.type.toLowerCase());
              if (idx >= 0) knownResistances[idx] = { type: r.type, value: r.value, exact: true };
              else knownResistances.push({ type: r.type, value: r.value, exact: true });
            }
            const knownImmunities = Array.from(new Set([...intel.knownImmunities, ...triggeredImmunities]));
            return {
              ...intel,
              knownWeaknesses,
              knownResistances,
              knownImmunities,
            };
          },
          (intel) => {
            const nextDamageTaken = intel.damageTaken + remDmg;
            const nextMaxHp = becameDefeated
              ? mergeBound(intel.maxHp, { max: Math.max(1, nextDamageTaken) })
              : nextDamageTaken > 0
              ? mergeBound(intel.maxHp, { min: nextDamageTaken + 1 })
              : intel.maxHp;
            return {
              ...intel,
              damageTaken: nextDamageTaken,
              maxHp: nextMaxHp,
            };
          }
        );
      }

      return updatedList;
    });
    if (sourceName && finalApplied >= 0) {
      // logged by caller
    }
    return finalApplied;
  };

  const healCombatant = (targetId: string, amount: number) => {
    setCombatants((prev) => {
      const target = prev.find((c) => c.id === targetId);
      if (!target) return prev;
      const sharedPartnerId =
        target.companionKind === 'eidolon'
          ? target.masterCombatantId
          : prev.find((x) => x.masterCombatantId === target.id && x.companionKind === 'eidolon')?.id;

      spawnFloat(target.x, target.y, `+${amount} HP`, 'heal');
      spawnVfx(
        {
          kind: 'heal_aura',
          fromX: target.x,
          fromY: target.y,
          toX: target.x,
          toY: target.y,
          color: '#62C38E',
          secondaryColor: '#DCFCE7',
        },
        820
      );
      return prev.map((c) => {
        if (c.id !== targetId && c.id !== sharedPartnerId) return c;
        // The dead stay dead; healing doesn't revive.
        if (c.defeated) return c;
        const wasDying = hasCondition(c, 'Dying');
        let nextCond = c.conditions;
        if (wasDying) {
          nextCond = removeCondition(nextCond, 'Dying');
          const wounded = getConditionValue(c, 'Wounded') + 1;
          nextCond = addOrUpdateCondition(nextCond, { name: 'Wounded', value: wounded });
        }
        // Drained lowers maximum HP by level × drained value.
        const maxHp = Math.max(1, c.maxHp - c.level * getConditionValue(c, 'Drained'));
        const nextHp = Math.min(maxHp, c.currentHp + amount);
        if (nextHp > 0) nextCond = removeCondition(nextCond, 'Unconscious');
        return { ...c, currentHp: nextHp, conditions: nextCond };
      });
    });
    playSfx('heal');
  };

  const spendActions = (actorId: string, cost: number, addAttacks = 0, preserveDiversion = false) => {
    setCombatants((prev) => {
      const actor = prev.find((c) => c.id === actorId);
      if (!actor) return prev;

      const isEidolon = actor.companionKind === 'eidolon';
      const eidolonMasterId = isEidolon ? actor.masterCombatantId : undefined;
      const linkedEidolonId = !isEidolon
        ? prev.find((x) => x.masterCombatantId === actor.id && x.companionKind === 'eidolon')?.id
        : undefined;
      const mountedPartnerId = actor.mountedOnId ?? actor.mountedRiderId;

      // Consume Act Together +1 Tandem Bonus Action if available on a 1-action activity
      const useTandem = Boolean(actor.tandemBonusAction && cost === 1);
      const poolCost = useTandem ? 0 : cost;
      const actionPoolOwnerId = isEidolon && eidolonMasterId ? eidolonMasterId : actor.id;

      return prev.map((c) => {
        let next = c;
        if (c.id === actor.id && cost > 0 && !preserveDiversion) next = { ...next, conditions: next.conditions.filter(k => !(k.name === 'Hidden' && k.sourceId === 'skill:diversion')) };
        if (c.id === actor.id && useTandem) {
          next = { ...next, tandemBonusAction: false };
        }
        if (c.id === actionPoolOwnerId && poolCost > 0) {
          next = { ...next, actionsRemaining: Math.max(0, next.actionsRemaining - poolCost) };
        }
        if (addAttacks > 0) {
          const sharesMap =
            c.id === actor.id ||
            (eidolonMasterId && c.id === eidolonMasterId) ||
            (linkedEidolonId && c.id === linkedEidolonId) ||
            (mountedPartnerId && c.id === mountedPartnerId);
          if (sharesMap) {
            next = { ...next, attacksThisTurn: next.attacksThisTurn + addAttacks };
          }
        }
        return next;
      });
    });
  };

  /**
   * Core Strike Executor (handles Sure Strike, Devise a Stratagem, Concealed/Hidden flat checks,
   * Property Runes, Sneak Attack, Rage bonus, Weapon Crit Specializations, Hero Point Rerolls,
   * and Reactive Shield Block / Nimble Dodge / Champion's Reaction!)
   */
  /**
   * Aid (RAW): an ally who prepared to Aid this creature uses their reaction when it attempts the check.
   * DC 15; success +1, critical success +2 (+3 master, +4 legendary), critical failure -1.
   */
  const resolvePreparedAid = (helped: Combatant, skill?: SkillKey): { value: number; aiderName?: string } => {
    const aider = combatants.find(
      (c) => c.preparedAidForId === helped.id && c.id !== helped.id && c.reactionAvailable && !cannotAct(c)
    );
    if (!aider) return { value: 0 };
    const mod = skill
      ? getEffectiveSkill(aider, skill)
      : Math.max(0, ...aider.weapons.map((w) => w.attackBonus)) - statusPenalty(aider, 'attack-melee');
    const rank = skill ? aider.skillRanks?.[skill] ?? 2 : aider.attackProfRank ?? 2;
    const aidNat = rollD20();
    const aidDeg = evaluateDegreeOfSuccess(aidNat, aidNat + mod, 15);
    const value =
      aidDeg === 'criticalSuccess' ? (rank >= 8 ? 4 : rank >= 6 ? 3 : 2) : aidDeg === 'success' ? 1 : aidDeg === 'criticalFailure' ? -1 : 0;
    setCombatants((prev) => prev.map((c) => (c.id === aider.id ? { ...c, reactionAvailable: false, preparedAidForId: undefined } : c)));
    pushLog({
      actorName: aider.name,
      side: aider.side,
      action: 'Aid ↺',
      detail: `Aids ${helped.name}: ${aidNat + mod} vs DC 15 → ${degreeLabel(aidDeg)} (${value >= 0 ? '+' : ''}${value} circumstance).`,
      degree: aidDeg,
    });
    return { value, aiderName: aider.name };
  };

  /**
   * Reactive Strike (RAW): triggers when a creature within reach uses a manipulate or move action,
   * makes a ranged attack, or leaves a square during a move action. Every foe (PC or enemy) with the
   * reaction available and in reach responds with a melee Strike.
   */
  const triggerReactiveStrikes = (
    actor: Combatant,
    from: { x: number; y: number; zFt: number },
    reason: string,
    strikeTarget: Combatant = actor
  ) => {
    const reactors = combatants.filter((c) => {
      if (c.side === actor.side || c.defeated || !c.hasReactiveStrike || !c.reactionAvailable || cannotAct(c)) return false;
      const melee = c.weapons.find((w) => !w.isRanged);
      if (!melee) return false;
      return getPf2eDistanceFt3D(from.x, from.y, from.zFt, c.x, c.y, c.zFt) <= melee.reachFt;
    });
    for (const r of reactors) {
      const melee = r.weapons.find((w) => !w.isRanged)!;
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

  const executeStrike = (
    attacker: Combatant,
    target: Combatant,
    weapon: WeaponAttack,
    options?: {
      actionCost?: number;
      extraDice?: number;
      mapOverride?: number;
      mapIncrement?: number;
      bonusPrecisionDice?: number;
      halfPrecisionOnFail?: boolean;
      autoTripOnHit?: boolean;
      frightenOnHit?: boolean;
      extraSpellDamage?: { formula: string; type: string };
      /** Flat modifier to this attack roll (e.g. Double Slice's -2 on a non-agile second weapon). */
      attackBonusMod?: number;
      skipHeroPrompt?: boolean;
      labelOverride?: string;
    }
  ): boolean => {
    const actionCost = options?.actionCost ?? 1;
    const mapInc = options?.mapIncrement ?? 1;

    if (hasCondition(attacker, 'Restrained')) {
      pushLog({
        actorName: attacker.name,
        side: attacker.side,
        action: weapon.name,
        detail: 'Restrained! Must Escape (1◆) before making Strikes.',
      });
      return false;
    }

    if (weapon.reload > 0 && weapon.loaded === false) {
      pushLog({
        actorName: attacker.name,
        side: attacker.side,
        action: weapon.name,
        detail: `${weapon.name} must be Reloaded (1◆) before firing.`,
      });
      return false;
    }

    // Disarm critical success: the weapon is on the ground until picked up (Interact).
    const isUnarmedWeapon = weapon.traits.some((t) => t.toLowerCase().includes('unarmed')) || weapon.group === 'brawling';
    if (!isUnarmedWeapon && attacker.conditions.some((c) => c.name === 'Disarmed' && (c.value ?? 1) >= 2)) {
      pushLog({
        actorName: attacker.name,
        side: attacker.side,
        action: weapon.name,
        detail: `${weapon.name} was knocked to the ground. Pick it up (Interact 1◆) first.`,
      });
      return false;
    }
    if (cannotAct(attacker)) return false;

    const dist = getPf2eDistanceFt3D(attacker.x, attacker.y, attacker.zFt, target.x, target.y, target.zFt);
    const maxDist = weapon.isRanged ? (weapon.rangeIncrementFt ?? 60) * 6 : weapon.reachFt;
    if (dist > maxDist) {
      pushLog({
        actorName: attacker.name,
        side: attacker.side,
        action: weapon.name,
        detail: `${target.name} is out of reach/range (${dist} ft vs ${maxDist} ft).`,
      });
      return false;
    }

    const los = checkLineAndCover(attacker.x, attacker.y, target.x, target.y, tileMap);
    if (los.blocked) {
      pushLog({
        actorName: attacker.name,
        side: attacker.side,
        action: weapon.name,
        detail: `Line of sight to ${target.name} is blocked by solid stone.`,
      });
      return false;
    }

    // An attacker the target can't see (hidden or undetected) makes the target off-guard; attacking reveals it.
    const attackedFromHidden = unseenStateFor(attacker, target) !== null;

    // Spend actions (handles Eidolon shared pool/MAP, Act Together tandem action, Mounted shared MAP) & consume Sure Strike / Aided / Hidden
    spendActions(attacker.id, actionCost, mapInc);
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id !== attacker.id) return c;
        let nextConds = removeCondition(removeCondition(c.conditions, 'Sure Strike'), 'Aided');
        nextConds = nextConds.filter((k) => k.name !== 'Hidden' && k.name !== 'Undetected' && k.name !== 'Unnoticed');
        return {
          ...c,
          devisedRoll: null,
          aidBonus: undefined,
          conditions: nextConds,
          weapons:
            weapon.reload > 0
              ? c.weapons.map((w) => (w.id === weapon.id ? { ...w, loaded: false } : w))
              : c.weapons,
        };
      })
    );

    // Smoothly frame attacker & target if either is near/off the viewport edge
    focusActionAndReturn([{ x: attacker.x, y: attacker.y }, { x: target.x, y: target.y }], 900);
    const wpnVfxColors = vfxColorForDamageType(weapon.damageType);

    // Concealed / Hidden Flat Check from Lighting or Conditions!
    const hasSureStrike = hasCondition(attacker, 'Sure Strike');
    const vis = getTargetVisibilityState(attacker, target, encounter, tileMap, lightSources, darknessZones);
    // Sure Strike ignores the flat check for a concealed or hidden target.
    if (vis.flatCheckDC > 0 && !hasSureStrike) {
      const flatRoll = rollD20();
      if (flatRoll < vis.flatCheckDC) {
        playSfx('miss');
        spawnVfx(
          {
            kind: weapon.isRanged ? 'arrow' : 'miss_slash',
            fromX: attacker.x,
            fromY: attacker.y,
            toX: target.x,
            toY: target.y,
            color: '#94A3B8',
          },
          620
        );
        spawnFloat(target.x, target.y, 'MISSED (LIGHT)', 'miss');
        showResultBanner({
          actorName: attacker.name,
          actionName: options?.labelOverride ?? weapon.name,
          headline: `Missed in Shadow vs ${target.name}`,
          highlightValue: `Flat ${flatRoll}/${vis.flatCheckDC}`,
          detail: `${vis.reason} — flat check missed!`,
          tone: 'miss',
          degree: 'failure',
        });
        pushLog({
          actorName: attacker.name,
          side: attacker.side,
          action: options?.labelOverride ?? weapon.name,
          detail: `${vis.reason} — Flat check rolled ${flatRoll} vs DC ${vis.flatCheckDC} and missed!`,
          degree: 'failure',
        });
        return true;
      }
    }

    const atkRes = getEffectiveAttackBonus(attacker, weapon, target, options?.mapOverride, {
      ignoreCircumstancePenalties: hasSureStrike,
    });
    let bonus = atkRes.bonus + (options?.attackBonusMod ?? 0);
    const traitsLower = weapon.traits.map((t) => t.toLowerCase());
    const extraAtkNotes: string[] = [];
    // Sweep: +1 circumstance if you already attacked a different target this turn.
    if (traitsLower.includes('sweep') && (attacker.targetsAttackedThisTurn ?? []).some((id) => id !== target.id)) {
      bonus += 1;
      extraAtkNotes.push('+1 Sweep');
    }
    // Volley X: -2 when the target is within X ft.
    const volley = weapon.traits.map((t) => t.toLowerCase().match(/volley\s*(\d+)/)).find(Boolean);
    if (volley && !hasSureStrike && dist <= Number(volley[1])) {
      bonus -= 2;
      extraAtkNotes.push('-2 Volley');
    }
    // A ranged attack provokes Reactive Strike from foes that have the attacker in reach.
    if (weapon.isRanged && (options?.actionCost ?? 1) > 0) {
      triggerReactiveStrikes(attacker, attacker, 'ranged attack');
    }

    // Aid reaction from an ally who prepared to help with this attack.
    const aidRes = resolvePreparedAid(attacker);
    if (aidRes.value !== 0 && !(aidRes.value < 0 && hasSureStrike)) {
      bonus += aidRes.value;
      extraAtkNotes.push(`${aidRes.value > 0 ? '+' : ''}${aidRes.value} Aid (${aidRes.aiderName})`);
    }

    // Nimble Dodge: +2 circumstance AC against the first attack that targets a PC who has it (reaction).
    let nimbleDodgeUsed = false;
    if (
      target.side === 'pc' &&
      target.hasNimbleDodge &&
      target.reactionAvailable &&
      !cannotAct(target) &&
      !(target.hasShieldBlock && hasCondition(target, 'Shield Raised'))
    ) {
      nimbleDodgeUsed = true;
      setCombatants((prev) => prev.map((c) => (c.id === target.id ? { ...c, reactionAvailable: false } : c)));
    }
    const baseAcRes = getEffectiveAC(target, attacker, combatants, tileMap, { ranged: weapon.isRanged });
    if (nimbleDodgeUsed) {
      baseAcRes.ac += 2;
      extraAtkNotes.push(`${target.name} Nimble Dodge +2 AC`);
    }
    const isOffGuard = baseAcRes.isOffGuard || attackedFromHidden;
    const ac = baseAcRes.ac - (attackedFromHidden && !baseAcRes.isOffGuard ? 2 : 0);

    let nat = rollD20();
    let rollNote = `d20=${nat}`;
    if (attacker.devisedRoll) {
      nat = attacker.devisedRoll;
      rollNote = `Devised=${nat}`;
    } else if (hasCondition(attacker, 'Sure Strike')) {
      const r2 = rollD20();
      nat = Math.max(nat, r2);
      rollNote = `Sure Strike max(${nat},${r2})`;
    }

    const total = nat + bonus;
    const degree = evaluateDegreeOfSuccess(nat, total, ac);

    // An attack ends Take Cover; a melee attack uses up a Feint against this target; remember the target (sweep).
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id === attacker.id) {
          return {
            ...c,
            conditions: removeCondition(c.conditions, 'Taking Cover'),
            targetsAttackedThisTurn: Array.from(new Set([...(c.targetsAttackedThisTurn ?? []), target.id])),
          };
        }
        if (c.id === target.id && !weapon.isRanged) {
          return { ...c, conditions: c.conditions.filter((k) => !(k.consumeOnAttack && k.vsId === attacker.id)) };
        }
        return c;
      })
    );

    // Record observed enemy weapon or tighten enemy AC deduction bounds
    if (attacker.side === 'enemy') {
      setCombatants((prev) =>
        updateCombatantsWithEnemyIntel(prev, attacker.id, (intel) => ({
          ...intel,
          observedWeapons: Array.from(new Set([...intel.observedWeapons, weapon.name])),
        }))
      );
    }
    const acDeducedNote =
      target.side === 'enemy' ? recordEnemyAcDeduction(target, nat, total, degree, ac) : '';
    const vsAcDisplay = target.side === 'enemy' ? '' : ` vs AC ${ac}`;
    const rollBreakdown =
      attacker.side === 'enemy'
        ? `Rolled ${total}${vsAcDisplay}${isOffGuard ? ' (Off-Guard)' : ''}`
        : `Rolled ${total} (${rollNote} ${formatMod(bonus)}${vsAcDisplay}${isOffGuard ? ', Off-Guard' : ''}${extraAtkNotes.length ? `; ${extraAtkNotes.join(', ')}` : ''})`;

    // Hero Point Reroll offer for failed non-secret PC Strikes!
    if (
      attacker.side === 'pc' &&
      !options?.skipHeroPrompt &&
      (degree === 'failure' || degree === 'criticalFailure') &&
      attacker.heroPoints > 0
    ) {
      setPendingHeroReroll({
        pcId: attacker.id,
        pcName: attacker.name,
        label: `${options?.labelOverride ?? weapon.name} vs ${target.name}`,
        previousTotal: total,
        previousNat: nat,
        dc: ac,
        onReroll: () => {
          setCombatants((prev) =>
            prev.map((c) => (c.id === attacker.id ? { ...c, heroPoints: Math.max(0, c.heroPoints - 1) } : c))
          );
          executeStrike(attacker, target, weapon, {
            ...options,
            actionCost: 0,
            mapIncrement: 0,
            mapOverride: attacker.attacksThisTurn,
            skipHeroPrompt: true,
          });
        },
      });
    }

    if (degree === 'failure' || degree === 'criticalFailure') {
      if (options?.halfPrecisionOnFail && options.bonusPrecisionDice) {
        const halfDmg = Math.max(1, Math.floor(rollFormula(`${options.bonusPrecisionDice}d6`).total / 2));
        spawnVfx(
          {
            kind: 'slash',
            fromX: attacker.x,
            fromY: attacker.y,
            toX: target.x,
            toY: target.y,
            color: '#F5C563',
          },
          680
        );
        applyDamageToCombatant(target.id, halfDmg, weapon.damageType, false, attacker.name);
        showResultBanner({
          actorName: attacker.name,
          actionName: options.labelOverride ?? weapon.name,
          headline: `Glancing Finisher on ${target.name}`,
          highlightValue: `-${halfDmg} HP`,
          detail: `${rollBreakdown} — Confident Finisher still deals ${halfDmg} precision damage!${acDeducedNote}`,
          tone: 'hit',
          degree,
        });
        pushLog({
          actorName: attacker.name,
          side: attacker.side,
          action: options.labelOverride ?? weapon.name,
          detail: `${rollBreakdown} — Confident Finisher still deals ${halfDmg} precision damage!${acDeducedNote}`,
          degree,
        });
        return true;
      }
      playSfx('miss');
      spawnVfx(
        {
          kind: weapon.isRanged ? 'arrow' : 'miss_slash',
          fromX: attacker.x,
          fromY: attacker.y,
          toX: target.x,
          toY: target.y,
          color: '#94A3B8',
        },
        620
      );
      spawnFloat(target.x, target.y, degree === 'criticalFailure' ? 'CRIT MISS' : 'MISS', 'miss');
      showResultBanner({
        actorName: attacker.name,
        actionName: options?.labelOverride ?? weapon.name,
        headline: `${degreeLabel(degree)} vs ${target.name}`,
        highlightValue: target.side === 'enemy' ? `Roll ${total}` : `${total} vs AC ${ac}`,
        detail: `${rollBreakdown}.${acDeducedNote}`,
        tone: 'miss',
        degree,
      });
      pushLog({
        actorName: attacker.name,
        side: attacker.side,
        action: options?.labelOverride ?? weapon.name,
        detail: `${rollBreakdown} — ${degreeLabel(degree)}.${acDeducedNote}`,
        degree,
      });
      return true;
    }

    // Calculate Damage (weapon dice, traits, status modifiers, Rage, precision, crits)
    const isCrit = degree === 'criticalSuccess';
    const fatalDie = isCrit ? extractCritTraitDie(weapon.traits, 'fatal') : null;
    const deadlyDie = isCrit ? extractCritTraitDie(weapon.traits, 'deadly') : null;
    // Two-hand dX: the bigger die applies when both hands are on the weapon (no shield carried).
    const twoHandDie = extractCritTraitDie(weapon.traits, 'two-hand');
    const usesTwoHands = Boolean(twoHandDie && !attacker.shield);
    const dieSides = fatalDie ?? (usesTwoHands && twoHandDie ? twoHandDie : weapon.damageDie);
    const totalDice = weapon.damageDice + (options?.extraDice ?? 0);
    const isAgile = traitsLower.some((t) => t.includes('agile'));
    const isFinesse = traitsLower.some((t) => t.includes('finesse'));
    const isThrown = traitsLower.some((t) => t.startsWith('thrown'));
    const attacksBefore = options?.mapOverride ?? attacker.attacksThisTurn;

    let diceRolled = 0;
    for (let i = 0; i < weapon.damageDice; i++) diceRolled += rollDie(dieSides);
    let baseDmg = weapon.damageBonus + diceRolled;
    for (let i = weapon.damageDice; i < totalDice; i++) baseDmg += rollDie(dieSides);

    // Status modifiers: Courageous (+1 status) and Enfeebled (status penalty to Str-based damage).
    const dmgStatusBonus = statusBonus(attacker, 'damage');
    const dmgStatusPen = !weapon.isRanged || isThrown ? statusPenalty(attacker, 'damage-str') : 0;
    baseDmg += dmgStatusBonus - dmgStatusPen;
    // Rage: +2 on melee Strikes, halved for agile attacks.
    if (hasCondition(attacker, 'Raging') && !weapon.isRanged) baseDmg += isAgile ? 1 : 2;
    // Forceful: +1 per weapon die on your second attack this turn, +2 per die on later ones.
    if (traitsLower.includes('forceful') && attacksBefore >= 1) baseDmg += (attacksBefore >= 2 ? 2 : 1) * weapon.damageDice;

    // Precision damage (doubled on a crit; ignored by precision-immune targets).
    let precisionDmg = 0;
    const sneakWeaponOk = weapon.isRanged || isAgile || isFinesse;
    if (attacker.sneakAttackDice > 0 && isOffGuard && sneakWeaponOk) {
      precisionDmg += rollFormula(`${attacker.sneakAttackDice}d${attacker.sneakAttackDie ?? 6}`).total;
    }
    if (options?.bonusPrecisionDice) {
      precisionDmg += rollFormula(`${options.bonusPrecisionDice}d6`).total;
    }
    // Backstabber: +1 precision against off-guard targets (+2 with greater striking).
    if (traitsLower.includes('backstabber') && isOffGuard) precisionDmg += weapon.damageDice >= 3 ? 2 : 1;
    baseDmg += precisionDmg;
    if (isCrit) {
      baseDmg *= 2;
      precisionDmg *= 2;
      if (fatalDie) baseDmg += rollDie(fatalDie);
      // Deadly: 1 die, 2 with greater striking, 3 with major striking.
      if (deadlyDie) {
        const deadlyCount = weapon.damageDice >= 4 ? 3 : weapon.damageDice >= 3 ? 2 : 1;
        for (let i = 0; i < deadlyCount; i++) baseDmg += rollDie(deadlyDie);
      }
    }
    // Thaumaturge personal antithesis: weakness to this thaumaturge's Strikes.
    if (target.antithesis && target.antithesis.byId === attacker.id) baseDmg += target.antithesis.amount;

    // Property Runes + Boost Eidolon + Animal Companion Support Benefits
    let runeBonus = 0;
    const runeNotes: string[] = [];
    if (hasCondition(attacker, 'Boosted')) {
      const boostDmg = 2 * totalDice * (isCrit ? 2 : 1);
      runeBonus += boostDmg;
      runeNotes.push(`+${boostDmg} Boost Eidolon`);
    }
    for (const rune of weapon.propertyRunes) {
      if (rune.damageFormula) {
        const rDmg = rollFormula(rune.damageFormula).total * (isCrit ? 2 : 1);
        runeBonus += rDmg;
        runeNotes.push(`+${rDmg} ${rune.damageType ?? ''}`);
      }
    }

    // Active Animal Companion Support Benefit triggers on Master's Strike!
    const activeSupporters =
      attacker.side === 'pc' && !attacker.masterCombatantId
        ? combatants.filter(
            (c) =>
              c.masterCombatantId === attacker.id &&
              c.companionKind === 'animal_companion' &&
              !c.defeated &&
              c.supportBenefitActive
          )
        : [];
    const supportConditionsToApply: Array<{ name: ConditionName; durationRounds?: number; damageFormula?: string; damageType?: string; label: string }> = [];
    for (const sup of activeSupporters) {
      const key = sup.supportEffectKey;
      if (key === 'bear_bonus_damage') {
        const isDrake = sup.subtitle.toLowerCase().includes('drake');
        const supDmg = rollFormula(isDrake ? '1d4' : '1d8').total * (isCrit ? 2 : 1);
        runeBonus += supDmg;
        runeNotes.push(`+${supDmg} ${isDrake ? 'fire' : 'slashing'} (${sup.name} Support)`);
      } else if (key === 'badger_rage_damage') {
        const supDmg = rollFormula('1d4').total * (isCrit ? 2 : 1);
        runeBonus += supDmg;
        runeNotes.push(`+${supDmg} piercing (${sup.name} Support)`);
      } else if (key === 'horse_charge_bonus') {
        const supDmg = 2 * totalDice * (isCrit ? 2 : 1);
        runeBonus += supDmg;
        runeNotes.push(`+${supDmg} charge (${sup.name} Support)`);
      } else if (key === 'wolf_offguard' || key === 'cat_offguard') {
        supportConditionsToApply.push({ name: 'Off-Guard', durationRounds: 1, label: `${sup.name} Support → Off-Guard` });
      } else if (key === 'bird_dazzle_bleed') {
        supportConditionsToApply.push({ name: 'Dazzled', durationRounds: 1, label: `${sup.name} Support → Dazzled` });
        supportConditionsToApply.push({
          name: 'Persistent Damage',
          damageFormula: '1d4',
          damageType: 'bleed',
          label: '1d4 bleed',
        });
      }
    }

    // Spellstrike bonus spell damage
    let spellExtra = 0;
    if (options?.extraSpellDamage) {
      spellExtra = rollFormula(options.extraSpellDamage.formula).total * (isCrit ? 2 : 1);
      runeNotes.push(`+${spellExtra} ${options.extraSpellDamage.type} (Spellstrike)`);
    }

    // Critical specialization (only for creatures with the feature)
    let critSpecText = '';
    const critSpecActive =
      attacker.hasCritSpecialization &&
      (!/barbarian/i.test(attacker.className ?? '') || (hasCondition(attacker, 'Raging') && !weapon.isRanged));
    if (isCrit && critSpecActive) {
      const spec = getCritSpecDescription(weapon.group);
      if (spec.label) critSpecText = ` ${spec.label}`;
      const classDc = attacker.classDC ?? weapon.attackBonus + 10;
      const saved = (() => {
        if (!spec.saveType) return false;
        const sm = getEffectiveSave(target, spec.saveType);
        const sn = rollD20();
        const sd = evaluateDegreeOfSuccess(sn, sn + sm, classDc);
        critSpecText += ` (${spec.saveType === 'fortitude' ? 'Fort' : 'Reflex'} ${sn + sm} vs DC ${classDc}: ${degreeLabel(sd)})`;
        return sd === 'success' || sd === 'criticalSuccess';
      })();
      if (spec.extraDamagePerDie) {
        baseDmg += spec.extraDamagePerDie * weapon.damageDice;
      }
      const nearSurface =
        !spec.needsAdjacentSurface ||
        [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => (dx || dy) && isWallTile(target.x + dx, target.y + dy)));
      if (spec.condition && !saved && nearSurface) {
        const timing =
          spec.until === 'startOfYourNextTurn'
            ? { durationRounds: 1, expiresOnId: attacker.id, expiresAt: 'start' as const }
            : spec.until === 'endOfYourNextTurn'
            ? { durationRounds: 2, expiresOnId: attacker.id, expiresAt: 'end' as const }
            : {};
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(
                    c.conditions,
                    { name: spec.condition!, value: spec.conditionValue, sourceId: spec.needsAdjacentSurface ? 'pinned-missile' : attacker.id, ...timing },
                    c.hasBravery
                  ),
                }
              : c
          )
        );
      } else if (spec.needsAdjacentSurface && !nearSurface) {
        critSpecText += ' (no surface to pin to)';
      }
      if (spec.bleedDice) {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Persistent Damage',
                    damageFormula: spec.bleedDice,
                    damageType: 'bleed',
                  }),
                }
              : c
          )
        );
      }
      if (spec.pushFt) {
        forcedMoveAway(target.id, attacker.x, attacker.y, Math.floor(spec.pushFt / 5));
      }
      if (spec.splashToAdjacent) {
        const reach = weapon.reachFt;
        const second = combatants.find(
          (c) =>
            c.id !== target.id &&
            c.id !== attacker.id &&
            !c.defeated &&
            Math.max(Math.abs(c.x - target.x), Math.abs(c.y - target.y)) === 1 &&
            getPf2eDistanceFt3D(attacker.x, attacker.y, attacker.zFt, c.x, c.y, c.zFt) <= reach &&
            c.side !== attacker.side &&
            getEffectiveAC(c, attacker, combatants, tileMap).ac < total
        );
        if (second) {
          applyDamageToCombatant(second.id, diceRolled, weapon.damageType, false, `${weapon.name} (axe)`);
          critSpecText += ` ${second.name} takes ${diceRolled}.`;
        }
      }
    }

    const totalRawDmg = Math.max(1, baseDmg + runeBonus + spellExtra);
    const precisionPart = Math.min(totalRawDmg, precisionDmg);

    // Check PC Defensive Reactions (Shield Block / Nimble Dodge / Champion's Reaction) when an enemy hits a PC!
    if (attacker.side === 'enemy' && target.side === 'pc') {
      const attackSummary = `${attacker.name}’s ${weapon.name} rolled ${total} vs AC ${ac}${isOffGuard ? ' (Off-Guard)' : ''} → ${degreeLabel(degree)} for ${totalRawDmg} ${weapon.damageType}!`;
      if (target.reactionAvailable && target.hasShieldBlock && target.shield && hasCondition(target, 'Shield Raised') && target.shield.currentHp > 0) {
        setPendingReaction({
          type: 'shield_block',
          reactorId: target.id,
          triggerActorId: attacker.id,
          triggerActionLabel: `${attacker.name}’s ${weapon.name} (${totalRawDmg} ${weapon.damageType}${isCrit ? ', CRIT' : ''})`,
          incomingDamage: totalRawDmg,
          precisionDamage: precisionPart,
          damageType: weapon.damageType,
          isCrit,
          degree,
          attackSummary,
        });
        return true;
      }
      // Champion's Reaction from an ally within 15 ft
      const champion = combatants.find(
        (c) =>
          c.side === 'pc' &&
          c.id !== target.id &&
          !c.defeated &&
          c.reactionAvailable &&
          c.hasChampionsReaction &&
          getPf2eDistanceFt3D(c.x, c.y, c.zFt, target.x, target.y, target.zFt) <= 15
      );
      if (champion) {
        setPendingReaction({
          type: 'champions_reaction',
          reactorId: champion.id,
          triggerActorId: attacker.id,
          allyProtectedId: target.id,
          triggerActionLabel: `${attacker.name} struck ${target.name} for ${totalRawDmg} dmg${isCrit ? ' (CRIT)' : ''}`,
          incomingDamage: totalRawDmg,
          precisionDamage: precisionPart,
          damageType: weapon.damageType,
          isCrit,
          degree,
          attackSummary,
        });
        return true;
      }
    }

    playSfx(isCrit ? 'crit' : 'hit');
    spawnVfx(
      {
        kind: weapon.isRanged ? 'arrow' : isCrit ? 'crit_slash' : 'slash',
        fromX: attacker.x,
        fromY: attacker.y,
        toX: target.x,
        toY: target.y,
        color: isCrit ? '#F5C563' : wpnVfxColors.primary,
        secondaryColor: wpnVfxColors.secondary,
      },
      isCrit ? 820 : 680
    );
    applyDamageToCombatant(target.id, totalRawDmg, weapon.damageType, isCrit, attacker.name, {
      precision: precisionPart,
      attackerId: attacker.id,
    });

    // Extra feat & Companion Support follow-ups (Slam Down / Intimidating Strike / Wolf / Cat / Bird Support)
    let extraNote = '';
    if (supportConditionsToApply.length > 0) {
      setCombatants((prev) =>
        prev.map((c) => {
          if (c.id !== target.id) return c;
          let conds = c.conditions;
          for (const sc of supportConditionsToApply) {
            conds = addOrUpdateCondition(conds, {
              name: sc.name,
              durationRounds: sc.durationRounds,
              damageFormula: sc.damageFormula,
              damageType: sc.damageType,
            });
          }
          return { ...c, conditions: conds };
        })
      );
      extraNote += ` (${supportConditionsToApply.map((s) => s.label).join(', ')})!`;
    }
    if (options?.frightenOnHit) {
      const fVal = isCrit ? 2 : 1;
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === target.id
            ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Frightened', value: fVal }, c.hasBravery) }
            : c
        )
      );
      extraNote += ` Target is Frightened ${fVal}!`;
    }
    if (options?.autoTripOnHit) {
      const ath = attacker.skills.athletics ?? 0;
      const tripNat = rollD20();
      const tripTotal = tripNat + ath;
      const refDC = 10 + getEffectiveSave(target, 'reflex');
      const tripDeg = evaluateDegreeOfSuccess(tripNat, tripTotal, refDC);
      if (target.side === 'enemy') {
        recordEnemySaveOrPercDeduction(target, 'reflex', tripNat, tripTotal, tripDeg, refDC);
      }
      if (tripDeg === 'success' || tripDeg === 'criticalSuccess') {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Prone' }) } : c
          )
        );
        extraNote += ` Slam Down Trips ${target.name} Prone!`;
      }
    }

    const detailLine = `${rollBreakdown} → ${degreeLabel(degree)} for ${totalRawDmg} ${weapon.damageType}${runeNotes.length ? ` (${runeNotes.join(', ')})` : ''}!${critSpecText}${extraNote}${acDeducedNote}`;
    showResultBanner({
      actorName: attacker.name,
      actionName: options?.labelOverride ?? weapon.name,
      headline: isCrit ? `CRITICAL HIT on ${target.name}!` : `Hit ${target.name}`,
      highlightValue: `-${totalRawDmg} ${weapon.damageType.slice(0, 4).toUpperCase()}`,
      detail: detailLine,
      tone: isCrit ? 'crit' : 'hit',
      degree,
    });
    pushLog({
      actorName: attacker.name,
      side: attacker.side,
      action: options?.labelOverride ?? weapon.name,
      detail: detailLine,
      degree,
    });
    return true;
  };

  /**
   * Handle Tile Click (Movement, Tumble Through, Climb, Fly, Sudden Charge, or Selecting Token)
   */
  const handleTileClick = (x: number, y: number) => {
    if (dragStateRef.current.moved) return;
    if (pendingReposition && activeCombatant?.id === pendingReposition.actorId) {
      if (!reachableCells.has(tileKey(x,y))) return;
      const target = combatants.find(c => c.id === pendingReposition.targetId && !c.defeated);
      if (!target) { setPendingReposition(null); return; }
      triggerUnitSlide([target.id], target.x, target.y, x, y, target.side);
      setCombatants(prev => prev.map(c => c.id === target.id ? { ...c, x, y, zFt: getTileElevationFt(x,y,tileMap), conditions: removeCondition(c.conditions, 'Taking Cover') } : c));
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Reposition', detail: `${target.name} moved to (${x}, ${y}).` });
      setPendingReposition(null);
      return;
    }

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

    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    if (activeCombatant.mountedOnId) {
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Mounted',
        detail: 'Switch to your Mount to move together, or Dismount (1◆) first.',
      });
      setMoveMode('none');
      return;
    }
    if (activeActionsRemaining < (moveMode === 'sudden_charge' || moveMode === 'visit_stabilize' || moveMode === 'visit_bleeding' || moveMode === 'visit_condition' ? 2 : 1) || !movementAllowedWhileProne(hasCondition(activeCombatant,'Prone'),moveMode)) return;
    let cellInfo = reachableCells.get(tileKey(x, y));
    if (!cellInfo) return;
    if (moveMode === 'quick_long_jump' || moveMode === 'quick_high_jump') {
      if (!quickJump(activeCombatant)) return;
      const dc = moveMode === 'quick_long_jump' ? 15 : 30;
      const check = checkSkill(activeCombatant,'athletics',getEffectiveSkill(activeCombatant,'athletics'),dc);
      const cells = jumpCells(activeCombatant,jumpLimits(activeCombatant,moveMode,check.degree,check.total),encounter.gridWidth,encounter.gridHeight,tileMap,combatants);
      const destination = jumpFallback(activeCombatant,x,y,cells);
      if (check.degree === 'criticalFailure') setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Prone'})}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:moveMode==='quick_long_jump'?'Quick Long Jump':'Quick High Jump',detail:`Athletics ${skillCheckText(check)} vs DC ${dc} — ${degreeLabel(check.degree)}.${destination?'':' No legal landing.'}`,degree:check.degree});
      if (!destination) {
        spendActions(activeCombatant.id,1);
        triggerReactiveStrikes(activeCombatant,activeCombatant,'movement');
        setMoveMode('none');
        return;
      }
      x=destination.x; y=destination.y; cellInfo=cells.get(tileKey(x,y))!;
    }

    const nextZ = moveMode === 'fly' ? Math.max(getTileElevationFt(x, y, tileMap), activeCombatant.zFt) : getTileElevationFt(x, y, tileMap);

    // Tumble Through Acrobatics check
    if (moveMode === 'tumble' && cellInfo.passedEnemyId) {
      const foe = combatants.find((c) => c.id === cellInfo.passedEnemyId);
      if (foe) {
        const acro = getEffectiveSkill(activeCombatant, 'acrobatics');
        const refDC = 10 + getEffectiveSave(foe, 'reflex');
        const check = checkSkill(activeCombatant, 'acrobatics', acro, refDC);
        const deg = check.degree;
        spendActions(activeCombatant.id, 1);
        if (deg === 'failure' || deg === 'criticalFailure') {
          playSfx('miss');
          pushLog({
            actorName: activeCombatant.name,
            side: 'pc',
            action: 'Tumble Through',
            detail: `Acrobatics ${skillCheckText(check)} vs ${foe.name}’s Reflex DC ${refDC} failed — movement halted.`,
            degree: deg,
          });
          setMoveMode('none');
          return;
        }
        // Tumble Behind feat makes foe Off-Guard!
        const hasTumbleBehind = activeCombatant.feats?.some((f) => f.name.toLowerCase().includes('tumble behind'));
        if (hasTumbleBehind) {
          setCombatants((prev) =>
            prev.map((c) =>
              c.id === foe.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Off-Guard', vsId: activeCombatant.id, consumeOnAttack: true, durationRounds: 1, expiresOnId: activeCombatant.id }) } : c
            )
          );
        }
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Tumble Through',
          detail: `Acrobatics ${skillCheckText(check)} vs DC ${refDC} succeeded past ${foe.name}${hasTumbleBehind ? ' (Tumble Behind → Off-Guard!)' : ''}!`,
          degree: deg,
        });
      }
    } else if (moveMode === 'climb') {
      if (!canClimbWithHands(activeCombatant)) return;
      const ath = getEffectiveSkill(activeCombatant, 'athletics');
      const check = checkSkill(activeCombatant, 'athletics', ath, 15);
      const deg = check.degree;
      spendActions(activeCombatant.id, 1);
      if (deg === 'failure' || deg === 'criticalFailure' || cellInfo.cost > climbDistance(activeCombatant,deg)) {
        if (deg === 'criticalFailure') setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Prone'})}:c));
        triggerReactiveStrikes(activeCombatant,activeCombatant,'movement');
        playSfx('miss');
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Climb',
          detail: `Athletics ${skillCheckText(check)} vs DC 15 did not reach the selected ledge.`,
          degree: deg,
        });
        setMoveMode('none');
        return;
      }
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Climb',
        detail: `Scaled elevation to ${nextZ > 0 ? `+${nextZ}` : nextZ} ft (Athletics ${skillCheckText(check)} vs DC 15).`,
        degree: deg,
      });
    } else {
      const cost = moveMode === 'sudden_charge' || moveMode === 'visit_stabilize' || moveMode === 'visit_bleeding' || moveMode === 'visit_condition' ? 2 : 1;
      spendActions(activeCombatant.id, cost, 0, moveMode === 'step' || moveMode === 'sneak');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action:
          moveMode.startsWith('visit_') ? "Doctor's Visitation"
            : moveMode === 'leap' || moveMode === 'quick_long_jump' || moveMode === 'quick_high_jump'
            ? 'Leap'
            : moveMode === 'crawl'
            ? 'Crawl'
            : moveMode === 'step'
            ? 'Step'
            : moveMode === 'sneak'
            ? 'Sneak'
            : moveMode === 'fly'
            ? 'Fly'
            : moveMode === 'sudden_charge'
            ? 'Sudden Charge'
            : 'Stride',
        detail: `Moved to (${x}, ${y}) at ${nextZ >= 0 ? `+${nextZ}` : nextZ} ft elevation (${cellInfo.cost} ft).`,
      });
    }

    // Apply Falling Damage if dropping >= 5 ft voluntarily without Flying
    if (cellInfo.dropFt && cellInfo.dropFt >= 5 && moveMode !== 'fly') {
      const fallDmg = calculateFallingDamage(cellInfo.dropFt, activeCombatant.hasCatFall, activeCombatant.skillRanks?.acrobatics ?? 2);
      if (fallDmg > 0) {
        applyDamageToCombatant(activeCombatant.id, fallDmg, 'bludgeoning', false, 'Falling');
        setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Prone'})}:c));
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Drop',
          detail: `Dropped ${cellInfo.dropFt} ft and took ${fallDmg} falling damage.`,
        });
      }
    }

    // Move token smoothly (and carry mounted rider simultaneously if moving a Mount!)
    const movedActor: Combatant = { ...activeCombatant, x, y, zFt: nextZ };
    const opponents = combatants.filter(c => c.side === 'enemy' && !c.defeated);
    const observerIds = opponents.map(c => c.id);
    let movedConditions = removeCondition(activeCombatant.conditions, 'Taking Cover');
    const stalker = moveMode === 'sneak' && terrainStalkerSneak(activeCombatant,movedActor,tileMap,combatants);
    const sneakNatural = moveMode === 'sneak' && !stalker && !useAssuranceFor(activeCombatant, 'stealth') ? rollD20() : 10;
    const sneakDetails: string[] = [];
    for (const foe of opponents) {
      const before = detectionFor(activeCombatant.conditions, foe.id);
      if (before === 'observed') continue;
      const shelter = stealthShelter(movedActor, foe);
      const degree = stalker ? 'success' : moveMode === 'sneak' ? checkSkill(activeCombatant, 'stealth', getEffectiveSkill(activeCombatant, 'stealth'), 10 + getEffectivePerception(foe), sneakNatural).degree : 'success';
      const next = moveMode === 'sneak' ? stalker ? 'undetected' : sneakOutcome(before, degree, shelter.eligible, shelter.unseen) : moveMode === 'step' && shelter.eligible ? before : 'observed';
      if (moveMode !== 'step' || next !== before) movedConditions = setDetectionFor(movedConditions, foe.id, next, observerIds);
      if (moveMode === 'sneak') sneakDetails.push(`${foe.name}: ${next} (${stalker ? 'Terrain Stalker; no check' : degree})`);
    }
    if (moveMode === 'sneak') pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Sneak (Secret)', detail: 'You move carefully, trying to avoid detection.', isSecret: true, gmDetail: sneakDetails.join(' · ') || 'No observer was already unaware of you.' });
    const riderId = activeCombatant.mountedRiderId;
    const movingIds = riderId ? [activeCombatant.id, riderId] : [activeCombatant.id];
    triggerUnitSlide(movingIds, activeCombatant.x, activeCombatant.y, x, y, activeCombatant.side);
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id === activeCombatant.id || (riderId && c.id === riderId)) {
          // Moving ends Take Cover.
          return { ...c, x, y, zFt: nextZ, conditions: c.id === activeCombatant.id ? [...c.conditions.filter(k => !['Taking Cover', 'Hidden', 'Undetected', 'Unnoticed'].includes(k.name)), ...movedConditions.filter(k => k.name === 'Hidden' || k.name === 'Undetected' || k.name === 'Unnoticed')] : removeCondition(c.conditions, 'Taking Cover') };
        }
        // A grappler that moves away releases its hold (Grabbed/Restrained end).
        if (c.conditions.some((k) => (k.name === 'Grabbed' || k.name === 'Restrained') && k.sourceId === activeCombatant.id)) {
          return {
            ...c,
            conditions: c.conditions.filter(
              (k) => !((k.name === 'Grabbed' || k.name === 'Restrained') && k.sourceId === activeCombatant.id)
            ),
          };
        }
        return c;
      })
    );
    playSfx('move');

    // Check Arcane Sigil Hazard
    const destTile = tileMap.get(tileKey(x, y));
    if (destTile?.terrain === 'hazard') {
      const saveMod = getEffectiveSave(movedActor, 'reflex');
      const nat = rollD20();
      const hazDc = destTile.hazardDC ?? getLevelDC(encounterLevel);
      const deg = evaluateDegreeOfSuccess(nat, nat + saveMod, hazDc);
      const dmg = rollFormula(destTile.hazardDamage ?? '1d8').total;
      const final = deg === 'criticalSuccess' ? 0 : deg === 'success' ? Math.floor(dmg / 2) : deg === 'criticalFailure' ? dmg * 2 : dmg;
      if (final > 0) applyDamageToCombatant(movedActor.id, final, 'force', deg === 'criticalFailure', destTile.label ?? 'Hazard');
      pushLog({
        actorName: movedActor.name,
        side: 'pc',
        action: destTile.label ?? 'Hazard Triggered',
        detail: `Reflex ${nat + saveMod} vs DC ${hazDc} → ${degreeLabel(deg)} (${final} damage).`,
        degree: deg,
      });
    }

    // Sudden Charge immediate melee Strike if adjacent to an enemy!
    if (moveMode === 'sudden_charge') {
      const meleeWpn = movedActor.weapons.find((w) => !w.isRanged) ?? movedActor.weapons[0];
      const adjacentFoe = combatants.find(
        (c) =>
          c.side === 'enemy' &&
          !c.defeated &&
          getPf2eDistanceFt3D(x, y, nextZ, c.x, c.y, c.zFt) <= meleeWpn.reachFt
      );
      if (adjacentFoe && meleeWpn) {
        executeStrike(movedActor, adjacentFoe, meleeWpn, { actionCost: 0, labelOverride: 'Sudden Charge Strike' });
      }
    }

    // Reactive Strike: leaving a square within reach during a move action (Step doesn't trigger).
    if (moveMode !== 'step') {
      // Resolved as the creature leaves its square, so the Strike uses its starting position.
      triggerReactiveStrikes(activeCombatant, activeCombatant, 'movement');
    }

    if (visitTargetId && (moveMode==='visit_medicine'||moveMode==='visit_stabilize'||moveMode==='visit_bleeding'||moveMode==='visit_condition')) {
      setVisitUsedRound(prev=>({...prev,[activeCombatant.id]:round}));
      setPendingVisit({actorId:activeCombatant.id,patientId:visitTargetId,round,mode:moveMode==='visit_medicine'?'medicine':moveMode==='visit_stabilize'?'stabilize':moveMode==='visit_condition'?'condition':'bleeding',condition:visitCondition??undefined});
      setVisitTargetId(null);
      setVisitCondition(null);
    }
    setMoveMode('none');
  };

  /**
   * Spell Casting Entry Point: enters interactive target selection on the Flip-Mat
   * for targeted / AoE / Darkness / Summon / Single-Ally spells, or casts immediately for Self/Emanation/Light.
   */
  const initiateSpellCast = (
    spellOrOption: SpellEntry | CastOption,
    actionOverride?: 1 | 2 | 3,
    slotRank?: number,
    scroll?: NonNullable<typeof scrollCastRef.current>
  ) => {
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    const option: CastOption | null = 'kind' in spellOrOption && 'spell' in spellOrOption ? spellOrOption : null;
    const rank = slotRank ?? option?.defaultRank ?? undefined;
    const spell: SpellEntry = option
      ? rank !== undefined && rank !== option.spell.rank
        ? heightenSpell(option.spell, rank)
        : option.spell
      : (spellOrOption as SpellEntry);
    const cost = (actionOverride ?? (typeof spell.actions === 'number' ? spell.actions : 2)) as 1 | 2 | 3;
    if (activeActionsRemaining < cost) return;

    if (spell.isFocus && (activeCombatant.focusPointsCurrent ?? 0) <= 0) return;
    if (option && (option.kind === 'prepared' || option.kind === 'spontaneous')) {
      const choice = option.ranks.find((r) => r.rank === rank);
      if (!choice || choice.free <= 0) return;
    }
    castChoiceRef.current = option ? { option, rank: rank ?? spell.rank } : null;
    scrollCastRef.current = scroll ?? null;

    const lower = spell.name.toLowerCase();
    const isImmediateNoTarget =
      spell.targetType === 'self' ||
      spell.targetType === 'emanation' ||
      (lower === 'heal' && cost === 3) ||
      (Boolean(spell.lightEffect) && typeof spell.lightEffect === 'object') ||
      lower.includes('eidolon');

    if (isImmediateNoTarget) {
      setPendingSpellCast(null);
      setSpellHoverTile(null);
      executeSpellCast(spell, cost, null, null);
      return;
    }

    setMoveMode('none');
    setPendingSpellCast({ spell, actionCost: cost });
    setSpellHoverTile(null);

    // Smoothly zoom/pan if needed so the caster & closest potential targets are clearly visible
    const isAlly =
      !spell.summonSubtype &&
      spell.lightEffect !== 'darkness' &&
      spell.targetType !== 'aoeBurst' &&
      spell.targetType !== 'aoeLine' &&
      spell.targetType !== 'aoeCone' &&
      (lower === 'heal' || Boolean(spell.healFormula) || spell.targetType === 'singleAlly');
    const cands = combatants.filter((c) => !c.defeated && (isAlly ? c.side === 'pc' : c.side === 'enemy'));
    if (cands.length > 0) {
      focusActionAndReturn(
        [{ x: activeCombatant.x, y: activeCombatant.y }, ...cands.slice(0, 3).map((c) => ({ x: c.x, y: c.y }))],
        1200
      );
    }
  };

  /**
   * Spell Casting Execution Engine (called after target selection or immediately for Self/Emanation spells)
   */
  /** Incapacitation: creatures above twice the spell's rank get a better result (cantrips use half level, rounded up). */
  const spellRankFor = (spell: SpellEntry, caster: Combatant) =>
    spell.isCantrip || spell.rank === 0 ? Math.ceil(caster.level / 2) : spell.rank;
  let incapSpellCtx: { spell: SpellEntry; caster: Combatant } | null = null;
  const isIncapacitationVs = (target: Combatant) =>
    Boolean(
      incapSpellCtx &&
        (incapSpellCtx.spell.traits ?? []).includes('incapacitation') &&
        target.level > 2 * spellRankFor(incapSpellCtx.spell, incapSpellCtx.caster)
    );
  const DEG_ORDER: DegreeOfSuccess[] = ['criticalFailure', 'failure', 'success', 'criticalSuccess'];
  const improveDegree = (d: DegreeOfSuccess) => DEG_ORDER[Math.min(3, DEG_ORDER.indexOf(d) + 1)];
  const worsenDegree = (d: DegreeOfSuccess) => DEG_ORDER[Math.max(0, DEG_ORDER.indexOf(d) - 1)];

  const executeSpellCast = (
    spell: SpellEntry,
    cost: 1 | 2 | 3,
    chosenTarget?: Combatant | null,
    chosenTile?: { x: number; y: number } | null
  ) => {
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    if (activeActionsRemaining < cost) return;
    incapSpellCtx = { spell, caster: activeCombatant };
    if (hasCondition(activeCombatant, 'Restrained')) {
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: 'Restrained! Must Escape (1◆) before casting spells.',
      });
      return;
    }

    const castChoice = castChoiceRef.current;
    const scroll = scrollCastRef.current;
    const scrollItem = scroll ? activeCombatant.consumables?.find(i=>i.id===scroll.itemId && i.quantity>i.usedThisSession) : undefined;
    if(scroll && (scroll.actorId!==activeCombatant.id || scroll.spellId!==spell.id || scroll.turn!==`${round}:${turnOwner?.id}` || !scrollItem || activeCombatant.daily?.trickMagicLocked?.includes(scroll.itemId)))return;
    const sc =
      (castChoice && castChoice.option.casterIndex >= 0
        ? activeCombatant.spellcasters?.[castChoice.option.casterIndex]
        : undefined) ?? activeCombatant.spellcasters?.[0];
    const spellDC = scroll?.spellDC ?? sc?.spellDC ?? 10 + activeCombatant.level + 6;
    const spellAtk = scroll?.attackBonus ?? sc?.attackBonus ?? activeCombatant.level + 6;
    const lowerSpellName = spell.name.toLowerCase();
    const baseRange =
      lowerSpellName === 'heal'
        ? cost === 1
          ? 5
          : 30
        : spell.rangeFt > 0
        ? spell.rangeFt
        : 30;
    const effectiveRange = baseRange + (reachSpellActive ? 30 : 0);

    // Validate chosen tile/target range & LOS before spending slots/focus/actions
    // Cones & Lines originate from caster and use chosenTile purely as aim direction!
    const isDirectionalFromCaster = spell.targetType === 'aoeCone' || spell.targetType === 'aoeLine';
    if (chosenTile && !isDirectionalFromCaster) {
      const distTile = getPf2eDistanceFt3D(
        activeCombatant.x,
        activeCombatant.y,
        activeCombatant.zFt,
        chosenTile.x,
        chosenTile.y,
        getTileElevationFt(chosenTile.x, chosenTile.y, tileMap)
      );
      if (distTile > effectiveRange) {
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: 'Target Out of Range',
          highlightValue: `${distTile}/${effectiveRange} ft`,
          detail: `Pick a target or square within ${effectiveRange} ft.`,
          tone: 'info',
        });
        return;
      }
    }
    if (chosenTarget) {
      const distT = getPf2eDistanceFt3D(
        activeCombatant.x,
        activeCombatant.y,
        activeCombatant.zFt,
        chosenTarget.x,
        chosenTarget.y,
        chosenTarget.zFt
      );
      if (distT > effectiveRange) {
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: `${chosenTarget.name} Out of Range`,
          highlightValue: `${distT}/${effectiveRange} ft`,
          detail: `Move closer or use Reach Spell (max ${effectiveRange} ft).`,
          tone: 'info',
        });
        return;
      }
      const los = checkLineAndCover(activeCombatant.x, activeCombatant.y, chosenTarget.x, chosenTarget.y, tileMap);
      if (los.blocked) {
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: 'Line of Sight Blocked',
          detail: `Solid stone blocks your line of sight to ${chosenTarget.name}.`,
          tone: 'info',
        });
        return;
      }
    }

    // Clear targeting mode once validated
    setPendingSpellCast(null);
    setSpellHoverTile(null);

    // Spend the activating scroll, or a normal slot/focus resource, never both.
    if (scroll && scrollItem) {
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,consumables:c.consumables?.map(i=>i.id===scroll.itemId?{...i,usedThisSession:i.usedThisSession+1}:i)}:c));
      if(activeCombatant.sourceCharacterId)setConsumablesUsedByPc(prev=>({...prev,[activeCombatant.sourceCharacterId!]:[...(prev[activeCombatant.sourceCharacterId!]??[]),scrollItem.name]}));
      pushLog({actorName:activeCombatant.name,side:'pc',action:scrollItem.name,detail:'Scroll expended to cast the spell without using a spell slot.'});
    } else if (spell.isFocus) {
      if ((activeCombatant.focusPointsCurrent ?? 0) <= 0) return;
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? { ...c, focusPointsCurrent: Math.max(0, (c.focusPointsCurrent ?? 1) - 1) }
            : c
        )
      );
    } else if (castChoice && (castChoice.option.kind === 'prepared' || castChoice.option.kind === 'spontaneous')) {
      const choice = castChoice.option.ranks.find((r) => r.rank === castChoice.rank);
      if (!choice || choice.free <= 0) return;
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? { ...c, spellcasters: expendSlot(c.spellcasters ?? [], castChoice.option, castChoice.rank) }
            : c
        )
      );
    } else if (castChoice && castChoice.option.kind === 'staff') {
      const cost = castChoice.option.staffCost ?? 0;
      if ((activeCombatant.daily?.staff?.charges ?? 0) < cost) return;
      setCombatants((prev) =>
        prev.map((c) => (c.id === activeCombatant.id ? { ...c, daily: spendStaffCharges(c.daily, cost) } : c))
      );
    } else if (!castChoice && !spell.isCantrip && !spell.isInnate && sc) {
      const used = sc.slotsUsed[spell.rank] ?? 0;
      const max = sc.slotsMax[spell.rank] ?? 0;
      if (used >= max) return;
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? {
                ...c,
                spellcasters: c.spellcasters?.map((s, i) =>
                  i === 0 ? { ...s, slotsUsed: { ...s.slotsUsed, [spell.rank]: used + 1 } } : s
                ),
              }
            : c
        )
      );
    }
    castChoiceRef.current = null;
    scrollCastRef.current = null;

    spendActions(activeCombatant.id, cost);
    setReachSpellActive(false);

    // Casting a spell reveals a hidden or undetected caster.
    setCombatants((prev) =>
      prev.map((c) =>
        c.id === activeCombatant.id ? { ...c, conditions: c.conditions.filter((k) => k.name !== 'Hidden' && k.name !== 'Undetected' && k.name !== 'Unnoticed') } : c
      )
    );
    // Casting a spell (manipulate) provokes Reactive Strike.
    triggerReactiveStrikes(activeCombatant, activeCombatant, `casting ${spell.name}`);
    // Grabbed: manipulate actions need a DC 5 flat check; on a failure the spell is lost (slot and actions spent).
    if (hasCondition(activeCombatant, 'Grabbed')) {
      const flat = rollD20();
      if (flat < 5) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: spell.name, detail: `Grabbed: flat check ${flat} vs DC 5 failed, so the spell is lost.` });
        return;
      }
    }

    const spellColors = vfxColorForDamageType(spell.damageType);

    // Summon Spells
    if (spell.summonSubtype && turnOwner) {
      const anchor = chosenTile ?? (chosenTarget ? { x: chosenTarget.x, y: chosenTarget.y } : { x: activeCombatant.x, y: activeCombatant.y });
      const openPos = findOpenTileNear(anchor.x, anchor.y, encounter, tileMap, combatants);
      const spawnZ = getTileElevationFt(openPos.x, openPos.y, tileMap);
      const summoned = createSummonedMinionCombatant(
        spell.summonSubtype,
        Math.max(1, spell.rank),
        turnOwner,
        openPos.x,
        openPos.y,
        spawnZ
      );
      setCombatants((prev) => [...prev, summoned]);
      setControlledUnitId(summoned.id);
      spawnVfx(
        {
          kind: 'buff_aura',
          fromX: openPos.x,
          fromY: openPos.y,
          toX: openPos.x,
          toY: openPos.y,
          color: '#A78BFA',
          secondaryColor: '#EDE9FE',
        },
        860
      );
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, openPos], 950);
      playSfx('heal');
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: `${spell.name} (${cost}◆)`,
        headline: `Summoned ${summoned.name}!`,
        highlightValue: `${summoned.maxHp} HP`,
        detail: `Conjured with 2 immediate Minion actions! Sustain (1◆) on future turns.`,
        tone: 'buff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: `${spell.name} (${cost}◆)`,
        detail: `Conjured ${summoned.name} (HP ${summoned.maxHp}, AC ${summoned.ac}) with 2 immediate Minion actions! Sustain (1◆) on future turns to keep it manifested.`,
      });
      return;
    }

    // Dynamic Light / Darkness Spells
    if (spell.lightEffect === 'darkness') {
      const tx = chosenTile?.x ?? chosenTarget?.x ?? activeCombatant.x;
      const ty = chosenTile?.y ?? chosenTarget?.y ?? activeCombatant.y;
      setDarknessZones((prev) => [
        ...prev,
        { id: `dz-${Date.now()}`, x: tx, y: ty, radiusFt: spell.areaRadiusFt ?? 20, level: 'dark' },
      ]);
      spawnVfx(
        {
          kind: 'spell_burst',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: tx,
          toY: ty,
          color: '#6366F1',
          secondaryColor: '#C4B5FD',
          radiusFt: spell.areaRadiusFt ?? 20,
        },
        860
      );
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: tx, y: ty }], 950);
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Magical Darkness Conjured',
        highlightValue: `${spell.areaRadiusFt ?? 20} ft`,
        detail: `Centered at (${tx}, ${ty}).`,
        tone: 'debuff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Conjured a ${spell.areaRadiusFt ?? 20}-ft sphere of magical Darkness centered at (${tx}, ${ty})!`,
      });
      return;
    }
    if (spell.lightEffect && typeof spell.lightEffect === 'object') {
      setLightSources((prev) => [
        ...prev.filter((l) => l.attachedToCombatantId !== activeCombatant.id),
        {
          id: `ls-spell-${Date.now()}`,
          x: activeCombatant.x,
          y: activeCombatant.y,
          brightRadiusFt: spell.lightEffect && typeof spell.lightEffect === 'object' ? spell.lightEffect.brightRadiusFt : 20,
          dimRadiusFt: spell.lightEffect && typeof spell.lightEffect === 'object' ? spell.lightEffect.dimRadiusFt : 40,
          label: `${activeCombatant.name}’s Light`,
          attachedToCombatantId: activeCombatant.id,
        },
      ]);
      spawnVfx(
        {
          kind: 'buff_aura',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: activeCombatant.x,
          toY: activeCombatant.y,
          color: '#F5C563',
          secondaryColor: '#FEF9C3',
        },
        820
      );
      playSfx('heal');
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Light Orb Illuminated',
        highlightValue: '20/40 ft',
        detail: 'Sheds 20 ft bright light and 40 ft dim light around the caster.',
        tone: 'buff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Created a glowing Light orb (20 ft bright / 40 ft dim) illuminating nearby squares!`,
      });
      return;
    }

    // Variable 1/2/3-action Heal!
    if (lowerSpellName === 'heal') {
      const die = activeCombatant.feats?.some((f) => f.name.toLowerCase().includes('healing hands')) ? 'd10' : 'd8';
      const rank = Math.max(1, spell.rank);
      if (cost === 3) {
        const amt = rollFormula(`${rank}${die}`).total;
        const allies = combatants.filter(
          (c) =>
            c.side === 'pc' &&
            getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, c.x, c.y, c.zFt) <= 30
        );
        spawnVfx(
          {
            kind: 'spell_burst',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: activeCombatant.x,
            toY: activeCombatant.y,
            color: '#62C38E',
            secondaryColor: '#DCFCE7',
            radiusFt: 30,
          },
          880
        );
        allies.forEach((a) => healCombatant(a.id, amt));
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: 'Heal (3◆ Emanation)',
          headline: `Restored ${allies.length} Allies`,
          highlightValue: `+${amt} HP`,
          detail: `30-ft wave of vitality restored ${amt} HP to every ally in range.`,
          tone: 'heal',
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Heal (3◆ Emanation)',
          detail: `Restored ${amt} HP to ${allies.length} allies within 30 ft.`,
        });
        return;
      }
      const target = chosenTarget && chosenTarget.side === 'pc' ? chosenTarget : activeCombatant;
      const formula = cost === 2 ? `${rank}${die}+${rank * 8}` : `${rank}${die}`;
      const amt = rollFormula(formula).total;
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 900);
      healCombatant(target.id, amt);
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: `Heal (${cost}◆)`,
        headline: `Healed ${target.name}`,
        highlightValue: `+${amt} HP`,
        detail: `Restored ${amt} HP (${formula}).`,
        tone: 'heal',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: `Heal (${cost}◆)`,
        detail: `Restored ${amt} HP to ${target.name}.`,
      });
      return;
    }

    // Variable 1/2/3-action Force Barrage (auto-hit!)
    if (lowerSpellName === 'force barrage' || lowerSpellName === 'magic missile') {
      const target =
        chosenTarget && chosenTarget.side === 'enemy' && !chosenTarget.defeated
          ? chosenTarget
          : combatants.find((c) => c.side === 'enemy' && !c.defeated);
      if (!target) return;
      let total = 0;
      for (let i = 0; i < cost; i++) total += rollFormula(spell.damageFormula ?? '1d4+1').total;
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 900);
      spawnVfx(
        {
          kind: 'spell_bolt',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: target.x,
          toY: target.y,
          color: '#A78BFA',
          secondaryColor: '#EDE9FE',
        },
        760
      );
      playSfx('hit');
      applyDamageToCombatant(target.id, total, 'force', false, spell.name);
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: `${spell.name} (${cost}◆)`,
        headline: `Unerring Force Struck ${target.name}!`,
        highlightValue: `-${total} FORCE`,
        detail: `${cost} shard(s) automatically dealt ${total} force damage.`,
        tone: 'hit',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: `${spell.name} (${cost}◆)`,
        detail: `${cost} unerring force shard(s) struck ${target.name} for ${total} force damage!`,
      });
      return;
    }

    // Healing spells (Soothe, Lay on Hands)
    if (spell.healFormula) {
      const target = chosenTarget && chosenTarget.side === 'pc' ? chosenTarget : activeCombatant;
      const amt = rollFormula(spell.healFormula).total;
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 900);
      healCombatant(target.id, amt);
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: `Restored ${target.name}`,
        highlightValue: `+${amt} HP`,
        detail: `${spell.name} restored ${amt} HP.`,
        tone: 'heal',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Restored ${amt} HP to ${target.name}.`,
      });
      return;
    }

    // Self / Ally / Friendly Emanation Buff Spells
    if (
      spell.targetType === 'self' ||
      spell.targetType === 'singleAlly' ||
      (spell.targetType === 'emanation' && !spell.saveType && !spell.damageFormula)
    ) {
      if (spell.conditionApplied) {
        const isEidolonSpell = lowerSpellName.includes('eidolon');
        const linkedEidolon = isEidolonSpell
          ? combatants.find((c) => c.masterCombatantId === turnOwner?.id && c.companionKind === 'eidolon' && !c.defeated)
          : undefined;
        const emanationCells =
          spell.targetType === 'emanation'
            ? getEmanationCells(activeCombatant.x, activeCombatant.y, effectiveRange, encounter, tileMap, true)
            : null;
        const targets = linkedEidolon
          ? [linkedEidolon]
          : emanationCells
          ? combatants.filter((c) => c.side === 'pc' && !c.defeated && emanationCells.has(tileKey(c.x, c.y)))
          : [spell.targetType === 'singleAlly' && chosenTarget?.side === 'pc' ? chosenTarget : activeCombatant];
        const targetIds = new Set(targets.map((t) => t.id));
        setCombatants((prev) =>
          prev.map((c) =>
            targetIds.has(c.id)
              ? { ...c, conditions: addOrUpdateCondition(c.conditions, { ...spell.conditionApplied! }) }
              : c
          )
        );
        targets.forEach((t) => {
          spawnVfx(
            {
              kind: 'buff_aura',
              fromX: t.x,
              fromY: t.y,
              toX: t.x,
              toY: t.y,
              color: '#60A5FA',
              secondaryColor: '#DBEAFE',
            },
            800
          );
          spawnFloat(t.x, t.y, spell.conditionApplied!.name.toUpperCase(), 'condition');
        });
        playSfx('heal');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: `${spell.conditionApplied.name} Granted`,
          highlightValue: `${targets.length} Ally`,
          detail: `Affected: ${targets.map((t) => t.name).join(', ')}.`,
          tone: 'buff',
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Granted ${spell.conditionApplied.name} to ${targets.map((t) => t.name).join(', ')}.`,
        });
      }
      return;
    }

    // Offensive Spells (Single, Multi, True AoE Burst, Directional 90° Cone, LoE Line, Offensive Emanation)
    const primaryTarget =
      chosenTarget && chosenTarget.side === 'enemy' && !chosenTarget.defeated
        ? chosenTarget
        : combatants.find((c) => c.side === 'enemy' && !c.defeated);
    const originTile = chosenTile ?? (primaryTarget ? { x: primaryTarget.x, y: primaryTarget.y } : null);
    if (!originTile) return;

    let targets: Combatant[] = primaryTarget ? [primaryTarget] : [];
    if (spell.targetType === 'multiEnemy') {
      const others = combatants.filter(
        (c) =>
          c.side === 'enemy' &&
          !c.defeated &&
          c.id !== primaryTarget?.id &&
          getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, c.x, c.y, c.zFt) <=
            effectiveRange
      );
      targets = [...(primaryTarget ? [primaryTarget] : []), ...others].slice(0, 2);
    } else if (spell.targetType === 'aoeBurst') {
      const cells = getBurstCells(originTile.x, originTile.y, spell.areaRadiusFt ?? 15, encounter, tileMap);
      // PF2e RAW: Bursts affect ALL creatures in the area (friendly fire applies!)
      targets = combatants.filter((c) => !c.defeated && cells.has(tileKey(c.x, c.y)));
    } else if (spell.targetType === 'aoeCone') {
      const coneLen = spell.areaRadiusFt ?? effectiveRange;
      const cells = getConeCells(
        activeCombatant.x,
        activeCombatant.y,
        originTile.x,
        originTile.y,
        coneLen,
        encounter,
        tileMap
      );
      // PF2e RAW: Cones originate from caster and affect all other creatures caught in the 90° wedge
      targets = combatants.filter(
        (c) => !c.defeated && c.id !== activeCombatant.id && cells.has(tileKey(c.x, c.y))
      );
    } else if (spell.targetType === 'aoeLine') {
      const cells = getLineCells(
        activeCombatant.x,
        activeCombatant.y,
        originTile.x,
        originTile.y,
        effectiveRange,
        encounter,
        tileMap
      );
      targets = combatants.filter(
        (c) => !c.defeated && c.id !== activeCombatant.id && cells.has(tileKey(c.x, c.y))
      );
    } else if (spell.targetType === 'emanation') {
      const cells = getEmanationCells(activeCombatant.x, activeCombatant.y, effectiveRange, encounter, tileMap, false);
      // Areas affect every creature inside, allies included (the caster is excluded from its own emanation).
      targets = combatants.filter((c) => !c.defeated && c.id !== activeCombatant.id && cells.has(tileKey(c.x, c.y)));
    }

    focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, originTile], 950);

    // Spawn Elemental Spell VFX matching exact AoE shape!
    if (spell.targetType === 'aoeCone') {
      spawnVfx(
        {
          kind: 'spell_cone',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: originTile.x,
          toY: originTile.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
          radiusFt: spell.areaRadiusFt ?? effectiveRange,
        },
        880
      );
    } else if (spell.targetType === 'aoeBurst' || spell.targetType === 'emanation') {
      const burstOrigin = spell.targetType === 'emanation' ? activeCombatant : originTile;
      spawnVfx(
        {
          kind: 'spell_burst',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: burstOrigin.x,
          toY: burstOrigin.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
          radiusFt: spell.areaRadiusFt ?? effectiveRange,
        },
        880
      );
    } else if (spell.targetType === 'aoeLine') {
      spawnVfx(
        {
          kind: 'spell_line',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: originTile.x,
          toY: originTile.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
        },
        820
      );
    } else {
      const vfxTargets = targets.length > 0 ? targets : primaryTarget ? [primaryTarget] : [];
      vfxTargets.forEach((t) => {
        spawnVfx(
          {
            kind: spell.damageFormula ? 'spell_bolt' : 'debuff_pulse',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: t.x,
            toY: t.y,
            color: spell.damageFormula ? spellColors.primary : '#C084FC',
            secondaryColor: spellColors.secondary,
          },
          780
        );
      });
    }

    if (spell.isSpellAttack && primaryTarget) {
      // Spell attacks are attacks: multiple attack penalty, status penalties/bonuses, and concealment flat checks apply.
      const spellMap = computeMAP(activeCombatant.attacksThisTurn, []);
      const atkMod =
        spellAtk + spellMap - statusPenalty(activeCombatant, 'attack-spell') + statusBonus(activeCombatant, 'attack');
      setCombatants((prev) =>
        prev.map((c) => (c.id === activeCombatant.id ? { ...c, attacksThisTurn: c.attacksThisTurn + 1 } : c))
      );
      const spellVis = getTargetVisibilityState(activeCombatant, primaryTarget, encounter, tileMap, lightSources, darknessZones);
      if (spellVis.flatCheckDC > 0) {
        const flat = rollD20();
        if (flat < spellVis.flatCheckDC) {
          playSfx('miss');
          spawnFloat(primaryTarget.x, primaryTarget.y, 'MISSED (FLAT)', 'miss');
          pushLog({
            actorName: activeCombatant.name,
            side: 'pc',
            action: spell.name,
            detail: `${spellVis.reason} — flat check ${flat} vs DC ${spellVis.flatCheckDC} failed.`,
            degree: 'failure',
          });
          return;
        }
      }
      const nat = rollD20();
      const total = nat + atkMod;
      const { ac } = getEffectiveAC(primaryTarget, activeCombatant, combatants, tileMap, { ranged: true });
      let deg = evaluateDegreeOfSuccess(nat, total, ac);
      if (isIncapacitationVs(primaryTarget)) deg = worsenDegree(deg);
      const acNote = recordEnemyAcDeduction(primaryTarget, nat, total, deg, ac);
      if (deg === 'success' || deg === 'criticalSuccess') {
        const dmg = rollFormula(spell.damageFormula ?? '2d6').total * (deg === 'criticalSuccess' ? 2 : 1);
        applyDamageToCombatant(primaryTarget.id, dmg, spell.damageType ?? 'force', deg === 'criticalSuccess', spell.name);
        if (deg === 'criticalSuccess' && spell.persistentDamage) {
          setCombatants((prev) =>
            prev.map((c) =>
              c.id === primaryTarget.id
                ? {
                    ...c,
                    conditions: addOrUpdateCondition(c.conditions, {
                      name: 'Persistent Damage',
                      damageFormula: spell.persistentDamage!.formula,
                      damageType: spell.persistentDamage!.type,
                    }),
                  }
                : c
            )
          );
          spawnFloat(primaryTarget.x, primaryTarget.y, `+${spell.persistentDamage.formula} ${spell.persistentDamage.type.toUpperCase()}`, 'condition');
        }
        playSfx(deg === 'criticalSuccess' ? 'crit' : 'hit');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: deg === 'criticalSuccess' ? `CRITICAL SPELL HIT on ${primaryTarget.name}!` : `Spell Hit ${primaryTarget.name}`,
          highlightValue: `-${dmg} ${(spell.damageType ?? 'MAG').slice(0, 4).toUpperCase()}`,
          detail: `Spell attack ${total} (d20=${nat} ${formatMod(atkMod)}${spellMap ? `, MAP ${spellMap}` : ''}) → ${degreeLabel(deg)}!${acNote}`,
          tone: deg === 'criticalSuccess' ? 'crit' : 'hit',
          degree: deg,
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Spell attack ${total} → ${degreeLabel(deg)} for ${dmg} ${spell.damageType ?? 'magic'} damage!${acNote}`,
          degree: deg,
        });
      } else {
        playSfx('miss');
        spawnFloat(primaryTarget.x, primaryTarget.y, 'MISS', 'miss');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: `Spell Missed ${primaryTarget.name}`,
          highlightValue: `Roll ${total}`,
          detail: `Spell attack rolled ${total} (d20=${nat} ${formatMod(atkMod)}${spellMap ? `, MAP ${spellMap}` : ''}).${acNote}`,
          tone: 'miss',
          degree: deg,
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Spell attack ${total} missed.${acNote}`,
          degree: deg,
        });
      }
      return;
    }

    // Saving Throw Spells
    if (targets.length === 0) {
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Spell Detonated — No Foes Caught',
        detail: `No hostile targets were inside the area centered at (${originTile.x}, ${originTile.y}).`,
        tone: 'info',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Cast at (${originTile.x}, ${originTile.y}) — no enemies caught in area.`,
      });
      return;
    }

    const summaryParts: string[] = [];
    let totalDamageDealt = 0;
    let hadCritFail = false;
    // Area damage is rolled once and applied to every creature (each saves separately).
    const sharedBaseDamage = spell.damageFormula ? rollFormula(spell.damageFormula).total : 0;
    const isFear = (spell.traits ?? []).includes('fear') || spell.conditionApplied?.name === 'Frightened';
    const isArea = spell.targetType === 'aoeBurst' || spell.targetType === 'aoeCone' || spell.targetType === 'aoeLine' || spell.targetType === 'emanation';
    for (const foe of targets) {
      const saveKey = spell.saveType ?? 'reflex';
      // Cover between the area's origin and the creature adds to Reflex saves.
      const areaOrigin = spell.targetType === 'aoeBurst' ? originTile : activeCombatant;
      const coverBonus = saveKey === 'reflex' && isArea ? getAreaCoverBonus(foe, areaOrigin.x, areaOrigin.y, tileMap) : 0;
      const saveMod = getEffectiveSave(foe, saveKey) + coverBonus + (isFear ? statusBonus(foe, 'save-fear') : 0);
      const nat = rollD20();
      let deg = evaluateDegreeOfSuccess(nat, nat + saveMod, spellDC);
      deg = applySaveFeatures(foe, saveKey, deg, { fear: isFear });
      if (isIncapacitationVs(foe)) deg = improveDegree(deg);
      if (deg === 'criticalFailure') hadCritFail = true;
      if (foe.side === 'enemy') {
        const hiddenBound = deduceSaveModFromHiddenSave(spellDC, deg, saveMod - foe.saves[saveKey]);
        if (hiddenBound.min !== undefined || hiddenBound.max !== undefined) {
          setCombatants((prev) =>
            updateCombatantsWithEnemyIntel(prev, foe.id, (intel) => ({
              ...intel,
              saves: {
                ...intel.saves,
                [saveKey]: mergeBound(intel.saves[saveKey], hiddenBound),
              },
            }))
          );
        }
      }

      if (spell.damageFormula) {
        const base = targets.length > 1 ? sharedBaseDamage : rollFormula(spell.damageFormula).total;
        const dmg = deg === 'criticalSuccess' ? 0 : deg === 'success' ? Math.floor(base / 2) : deg === 'criticalFailure' ? base * 2 : base;
        totalDamageDealt += dmg;
        if (dmg > 0) applyDamageToCombatant(foe.id, dmg, spell.damageType ?? 'force', deg === 'criticalFailure', spell.name);
        else spawnFloat(foe.x, foe.y, 'SAVED!', 'miss');
        summaryParts.push(`${foe.name}: ${degreeLabel(deg)} (${dmg} dmg)`);
      }

      if (spell.conditionApplied) {
        const shouldApply =
          deg === 'failure' ||
          deg === 'criticalFailure' ||
          (deg === 'success' && spell.conditionApplied.onSuccess);
        if (shouldApply) {
          // Use the spell's own values; only Fear (1/2/3) scales by degree here.
          const val =
            lowerSpellName === 'fear'
              ? deg === 'criticalFailure'
                ? 3
                : deg === 'failure'
                ? 2
                : 1
              : spell.conditionApplied.value ?? 1;
          setCombatants((prev) =>
            prev.map((c) =>
              c.id === foe.id
                ? { ...c, conditions: addOrUpdateCondition(c.conditions, { ...spell.conditionApplied!, value: val, sourceId:activeCombatant.id, sourceLevel:spellRankFor(spell,activeCombatant)*2-1, sourceDC:spellDC }, c.hasBravery) }
                : c
            )
          );
          spawnFloat(foe.x, foe.y, `${spell.conditionApplied.name.toUpperCase()} ${val}`, 'condition');
          if (!spell.damageFormula) summaryParts.push(`${foe.name}: ${spell.conditionApplied.name} ${val}`);
        } else if (!spell.damageFormula) {
          spawnFloat(foe.x, foe.y, 'RESISTED', 'miss');
          summaryParts.push(`${foe.name}: Resisted`);
        }
      }
    }
    playSfx(hadCritFail ? 'crit' : 'hit');
    showResultBanner({
      actorName: activeCombatant.name,
      actionName: spell.name,
      headline:
        targets.length === 1
          ? `${spell.name} on ${targets[0].name}`
          : `${spell.name} Hit ${targets.length} Foes`,
      highlightValue:
        totalDamageDealt > 0
          ? `-${totalDamageDealt} ${(spell.damageType ?? 'DMG').slice(0, 4).toUpperCase()}`
          : `DC ${spellDC}`,
      detail: `DC ${spellDC} ${spell.saveType ?? 'save'} — ${summaryParts.join(' · ')}.`,
      tone: hadCritFail ? 'crit' : totalDamageDealt > 0 ? 'hit' : 'debuff',
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: spell.name,
      detail: `DC ${spellDC} ${spell.saveType ?? 'save'} — ${summaryParts.join(' · ')}.`,
    });
  };

  /**
   * Class Feats Execution (Sudden Charge, Vicious Swing, Double Slice, Slam Down,
   * Intimidating Strike, Rage, Hunt Prey, Hunted Shot, Flurry of Blows, Confident Finisher,
   * Spellstrike, Elemental Blast, Exploit Vulnerability, Devise a Stratagem, Reach Spell, Custom Resolved!)
   */
  const performBattleMedicine = (medic: Combatant, ally: Combatant, actionCost = 1) => {
      if (actionCost > getEffectiveActions(medic) || cannotAct(medic) || hasCondition(medic,'Restrained') || (medic.skillRanks?.medicine ?? 2) < 2) return;
      if (ally.defeated) return;
      const sheet = party.find(p => p.id === medic.sourceCharacterId);
      if (medic.freeHands === 0 || (toolkit(sheet?.equipment,'medicine').present===false)) {
        pushLog({ actorName: medic.name, side: 'pc', action: 'Battle Medicine', detail: 'Requires a free hand and healer’s toolkit.' });
        return;
      }
      if (ally.id !== medic.id && (getPf2eDistanceFt3D(medic.x, medic.y, medic.zFt, ally.x, ally.y, ally.zFt) > 5 || checkLineAndCover(medic.x,medic.y,ally.x,ally.y,tileMap).blocked)) {
        pushLog({ actorName: medic.name, side: 'pc', action: 'Battle Medicine', detail: `${ally.name} must be adjacent (or yourself).` });
        return;
      }
      const now = sessionMinutes + (round - 1) / 10;
      const immune = battleMedicineImmune(medic.battleMedicineUsedOn, medic.battleMedicineUntil, ally.id, now);
      const overrideMinutes = medicOverrideMinutes(medic, medic.skillRanks?.medicine ?? 2);
      const overrideAvailable = overrideMinutes !== undefined && now >= (medic.battleMedicineOverrideUntil ?? 0);
      if (immune && !overrideAvailable) {
        pushLog({ actorName: medic.name, side: 'pc', action: 'Battle Medicine', detail: `${ally.name} is still immune to your Battle Medicine.` });
        return;
      }
      if (actionCost) spendActions(medic.id, actionCost);
      triggerReactiveStrikes(medic, medic, 'manipulate');
      if (hasCondition(medic, 'Grabbed') && rollD20() < 5) {
        pushLog({ actorName: medic.name, side: 'pc', action: 'Battle Medicine', detail: 'Grabbed: failed DC 5 manipulate flat check.' });
        return;
      }
      if (immune && overrideAvailable) {
        setCombatants(prev => prev.map(c => c.id === medic.id ? { ...c, battleMedicineOverrideUntil: now + overrideMinutes! } : c));
        pushLog({ actorName: medic.name, side:'pc', action:'Medic Dedication', detail:'Used the immunity override on an already-treated patient.' });
      }
      const med = getEffectiveSkill(medic, 'medicine') + toolkit(sheet?.equipment,'medicine').bonus;
      const rank = medic.skillRanks?.medicine ?? 2;
      const fixed = useAssuranceFor(medic, 'medicine') ? assuranceTotal(medic, 'medicine') : undefined;
      const tier = fixed === undefined ? chooseMedicineTier(med, rank) : assuredMedicineTier(fixed, rank);
      const check = checkSkill(medic, 'medicine', med, tier.dc);
      const deg = check.degree;
      const bonus = medicalHealingBonus(medic, ally, tier.dc, true);
      const immuneMinutes = battleMedicineMinutes(medic, ally);
      const heal =
        deg === 'criticalSuccess' ? rollFormula('4d8').total + tier.bonus + bonus : deg === 'success' ? rollFormula('2d8').total + tier.bonus + bonus : 0;
      if (heal > 0) healCombatant(ally.id, heal);
      let hurt = 0;
      if (deg === 'criticalFailure') {
        hurt = rollFormula('1d8').total;
        applyDamageToCombatant(ally.id, hurt, 'untyped', false, 'Battle Medicine');
      }
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === medic.id
            ? { ...c, battleMedicineUsedOn: [...new Set([...c.battleMedicineUsedOn, ally.id])], battleMedicineUntil: { ...c.battleMedicineUntil, [ally.id]: now + immuneMinutes } }
            : c
        )
      );
      pushLog({
        actorName: medic.name,
        side: 'pc',
        action: actionCost ? 'Battle Medicine (1◆)' : 'Battle Medicine (Visitation)',
        detail: `Medicine ${skillCheckText(check)} vs DC ${tier.dc} → ${degreeLabel(deg)}${heal > 0 ? ` (+${heal} HP to ${ally.name})` : ''}${hurt > 0 ? ` (${ally.name} takes ${hurt} damage)` : ''}. ${ally.name} is immune to this medic's Battle Medicine for ${immuneMinutes === 60 ? '1 hour' : '1 day'}.`,
        degree: deg,
      });
      return;
  };

  const handleClassFeat = (feat: ImportedFeat) => {
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    const key = feat.combatActionKey;
    const target = selectedTarget && selectedTarget.side === 'enemy' && !selectedTarget.defeated ? selectedTarget : null;
    const meleeWpn = activeCombatant.weapons.find((w) => !w.isRanged) ?? activeCombatant.weapons[0];
    const rangedWpn = activeCombatant.weapons.find((w) => w.isRanged) ?? activeCombatant.weapons[0];

    if (key === 'sudden_charge') {
      if (activeActionsRemaining < 2) return;
      setMoveMode('sudden_charge');
      return;
    }
    if (key === 'rage') {
      // Rage (1 action): temporary HP equal to level + Con modifier, lasts 1 minute; can't Rage while fatigued or already raging.
      if (activeActionsRemaining < 1) return;
      if (hasCondition(activeCombatant, 'Raging') || hasCondition(activeCombatant, 'Fatigued')) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Rage', detail: 'You can’t Rage while already raging or fatigued.' });
        return;
      }
      spendActions(activeCombatant.id, 1);
      const rageTemp = activeCombatant.level + (activeCombatant.conMod ?? 0);
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? {
                ...c,
                tempHp: Math.max(c.tempHp, rageTemp),
                conditions: addOrUpdateCondition(c.conditions, { name: 'Raging', durationRounds: 10 }),
              }
            : c
        )
      );
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Rage (1◆)', detail: `Rages for 1 minute: ${rageTemp} temporary HP and +2 melee damage (+1 agile), with no AC penalty in the remaster.` });
      return;
    }
    if (key === 'reach_spell') {
      if (activeActionsRemaining < 1) return;
      spendActions(activeCombatant.id, 1);
      setReachSpellActive(true);
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Reach Spell (1◆)', detail: 'Next spell this turn gains +30 ft range.' });
      return;
    }
    if (key === 'battle_medicine') {
      performBattleMedicine(activeCombatant, selectedTarget?.side === 'pc' ? selectedTarget : activeCombatant);
      return;
    }

    if (!target) {
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: feat.name, detail: 'Tap an enemy token on the Flip-Mat first.' });
      return;
    }

    if (key === 'vicious_swing' && activeActionsRemaining >= 2 && meleeWpn) {
      executeStrike(activeCombatant, target, meleeWpn, { actionCost: 2, extraDice: 1, mapIncrement: 2, labelOverride: 'Vicious Swing' });
    } else if (key === 'double_slice' && activeActionsRemaining >= 2 && meleeWpn) {
      // Double Slice: one Strike with each of two melee weapons, both at the current MAP; -2 on the second unless it is agile.
      const melee = activeCombatant.weapons.filter((w) => !w.isRanged);
      if (melee.length < 2) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Double Slice', detail: 'Requires a melee weapon in each hand.' });
        return;
      }
      const [first, second] = melee;
      const curMap = activeCombatant.attacksThisTurn;
      const secondAgile = second.traits.some((t) => t.toLowerCase() === 'agile');
      executeStrike(activeCombatant, target, first, { actionCost: 2, mapOverride: curMap, mapIncrement: 1, labelOverride: `Double Slice (${first.name})` });
      executeStrike(activeCombatant, target, second, {
        actionCost: 0,
        mapOverride: curMap,
        mapIncrement: 1,
        attackBonusMod: secondAgile ? 0 : -2,
        labelOverride: `Double Slice (${second.name}${secondAgile ? '' : ', -2'})`,
      });
    } else if (key === 'slam_down' && activeActionsRemaining >= 2 && meleeWpn) {
      executeStrike(activeCombatant, target, meleeWpn, { actionCost: 2, autoTripOnHit: true, labelOverride: 'Slam Down' });
    } else if (key === 'intimidating_strike' && activeActionsRemaining >= 2 && meleeWpn) {
      executeStrike(activeCombatant, target, meleeWpn, { actionCost: 2, frightenOnHit: true, labelOverride: 'Intimidating Strike' });
    } else if (key === 'hunt_prey' && activeActionsRemaining >= 1) {
      spendActions(activeCombatant.id, 1);
      setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, huntedPreyId: target.id } : c)));
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Hunt Prey (1◆)', detail: `Designated ${target.name} as Hunted Prey!` });
    } else if (key === 'hunted_shot' && activeActionsRemaining >= 1 && rangedWpn) {
      executeStrike(activeCombatant, target, rangedWpn, { actionCost: 1, labelOverride: 'Hunted Shot (1st)' });
      executeStrike(activeCombatant, target, rangedWpn, { actionCost: 0, mapOverride: activeCombatant.attacksThisTurn + 1, labelOverride: 'Hunted Shot (2nd)' });
    } else if (key === 'flurry_of_blows' && activeActionsRemaining >= 1 && meleeWpn) {
      executeStrike(activeCombatant, target, meleeWpn, { actionCost: 1, labelOverride: 'Flurry of Blows (1st)' });
      executeStrike(activeCombatant, target, meleeWpn, { actionCost: 0, mapOverride: activeCombatant.attacksThisTurn + 1, labelOverride: 'Flurry of Blows (2nd)' });
    } else if (key === 'confident_finisher' && activeActionsRemaining >= 1 && meleeWpn) {
      executeStrike(activeCombatant, target, meleeWpn, { actionCost: 1, bonusPrecisionDice: 2, halfPrecisionOnFail: true, labelOverride: 'Confident Finisher' });
    } else if (key === 'spellstrike' && activeCombatant.spellstrikeSpent && activeActionsRemaining >= 1) {
      // Recharge Spellstrike (1 action).
      spendActions(activeCombatant.id, 1);
      setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, spellstrikeSpent: false } : c)));
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Recharge Spellstrike (1◆)', detail: 'Spellstrike is ready again.' });
    } else if (key === 'spellstrike' && activeActionsRemaining >= 2 && meleeWpn) {
      // Spellstrike: cast a real damaging spell (1-2 actions) through a melee Strike. Prefers the highest free slot, else a cantrip.
      const opts = buildCastOptions(activeCombatant)
        .filter((o) => o.usable && o.kind !== 'focus' && o.spell.damageFormula && (o.spell.actions === 1 || o.spell.actions === 2))
        .sort((a, b) => (b.defaultRank ?? b.spell.rank) - (a.defaultRank ?? a.spell.rank));
      const pick = opts[0];
      if (!pick) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Spellstrike', detail: 'No damaging spell of 1–2 actions is available to channel.' });
        return;
      }
      const rank = pick.defaultRank ?? pick.spell.rank;
      const spell = pick.defaultRank ? heightenSpell(pick.spell, pick.defaultRank) : pick.spell;
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? {
                ...c,
                spellstrikeSpent: true,
                spellcasters: pick.defaultRank && c.spellcasters ? expendSlot(c.spellcasters, pick, rank) : c.spellcasters,
              }
            : c
        )
      );
      executeStrike(activeCombatant, target, meleeWpn, {
        actionCost: 2,
        extraSpellDamage: { formula: spell.damageFormula!, type: spell.damageType ?? 'force' },
        labelOverride: `Spellstrike (${spell.name}${pick.defaultRank ? `, rank ${rank}` : ''})`,
      });
    } else if (key === 'devise_stratagem' && activeActionsRemaining >= 1) {
      const preRoll = rollD20();
      spendActions(activeCombatant.id, 1);
      setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, devisedRoll: preRoll } : c)));
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Devise a Stratagem (1◆)', detail: `Pre-rolled d20 = ${preRoll} for your next Strike against ${target.name}!` });
    } else if (key === 'exploit_vulnerability' && activeActionsRemaining >= 1) {
      // Exploit Vulnerability: Esoteric Lore check vs the creature's level DC; success applies personal antithesis
      // (weakness 2 + half your level to your Strikes against it).
      spendActions(activeCombatant.id, 1);
      const lore = (activeCombatant.lores ?? []).find((l) => /esoteric/i.test(l.name));
      const loreMod = (lore?.modifier ?? activeCombatant.level + 2) - statusPenalty(activeCombatant, 'skill-mental');
      const dc = getLevelDC(target.level);
      const nat = rollD20();
      const deg = evaluateDegreeOfSuccess(nat, nat + loreMod, dc);
      const amount = 2 + Math.floor(activeCombatant.level / 2);
      if (deg === 'success' || deg === 'criticalSuccess') {
        setCombatants((prev) =>
          prev.map((c) => {
            if (c.id === activeCombatant.id) return c;
            // Only one creature can be your antithesis at a time.
            if (c.antithesis?.byId === activeCombatant.id) return { ...c, antithesis: undefined };
            return c;
          }).map((c) => (c.id === target.id ? { ...c, antithesis: { byId: activeCombatant.id, amount } } : c))
        );
      } else if (deg === 'criticalFailure') {
        setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Off-Guard', durationRounds: 1, expiresAt: 'start' }) } : c)));
      }
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Exploit Vulnerability (1◆)',
        detail: `Esoteric Lore ${nat + loreMod} vs DC ${dc} → ${degreeLabel(deg)}${deg === 'success' || deg === 'criticalSuccess' ? `: ${target.name} has weakness ${amount} to your Strikes (personal antithesis).` : deg === 'criticalFailure' ? ': you are off-guard until your next turn.' : '.'}`,
        degree: deg,
      });
    } else if (key === 'custom_active' && feat.customRule) {
      const cr = feat.customRule;
      const cost = typeof cr.actions === 'number' ? cr.actions : 0;
      if (activeActionsRemaining < cost) return;
      spendActions(activeCombatant.id, cost);
      if (cr.damageFormula) {
        const dmg = rollFormula(cr.damageFormula).total;
        applyDamageToCombatant(target.id, dmg, cr.damageType ?? 'force', false, feat.name);
      }
      if (cr.conditionName) {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: cr.conditionName!, value: cr.conditionValue ?? 1 }) } : c
          )
        );
      }
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: feat.name, detail: cr.notes });
    }
  };

  /**
   * PF2e Remastered / Organized Play Recall Knowledge confirmation handler
   */
  const handleConfirmRecallKnowledge = (
    primaryQuestion: RecallQuestionKey,
    bonusQuestion: RecallQuestionKey | null,
    skillOption: RecallSkillOption
  ) => {
    if (!activeCombatant || activeCombatant.side !== 'pc' || cannotAct(activeCombatant) || (!automaticRecall && activeActionsRemaining < 1)) {
      setRecallModalTargetId(null);
      return;
    }
    const target = combatants.find(
      (c) => c.id === recallModalTargetId && c.side === 'enemy' && !c.defeated
    );
    setRecallModalTargetId(null);
    if (!target) return;
    const availableOptions = getRecallSkillOptions(activeCombatant,target);
    if (automaticRecall) {
      if (!automaticKnowledgeAvailable(automaticRecallRound[activeCombatant.id],round) || !automaticKnowledgeOptions(activeCombatant,availableOptions).some(o=>o.id===skillOption.id)) return;
      setAutomaticRecallRound(prev=>({...prev,[activeCombatant.id]:round}));
    } else spendActions(activeCombatant.id, 1);
    const verifiedOption = availableOptions.find(o=>o.id===skillOption.id);
    if (!verifiedOption) return;
    playSfx('click');

    const res = resolveOrganizedPlayRecallKnowledge(
      activeCombatant,
      target,
      primaryQuestion,
      bonusQuestion,
      verifiedOption
    );

    setCombatants((prev) =>
      updateCombatantsWithEnemyIntel(prev, target.id, res.applyToIntel)
    );

    showResultBanner({
      actorName: activeCombatant.name,
      actionName: `Recall Knowledge (${skillOption.label})`,
      headline: res.visiblyFailed
        ? `No New Insight on ${target.name}`
        : `Recalled Lore on ${target.name}`,
      detail: res.logText,
      tone: 'info',
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: `Recall Knowledge (${skillOption.label} · Secret)`,
      detail: res.logText,
      isSecret: true,
      gmDetail: res.gmDetail,
    });
  };

  /**
   * Behind-the-DM-Screen Secret Checks in Combat (Recall Knowledge, Hide, Seek)
   * NEVER leaks raw d20, modifier, or DC!
   */
  function stealthShelter(actor: Combatant, observer: Combatant) {
    const line = checkLineAndCover(observer.x, observer.y, actor.x, actor.y, tileMap);
    // Ignore existing Hidden/Undetected markers when checking physical shelter.
    const visibleActor = { ...actor, conditions: actor.conditions.filter(c => c.name !== 'Hidden' && c.name !== 'Undetected') };
    const visibility = getTargetVisibilityState(observer, visibleActor, encounter, tileMap, lightSources, darknessZones);
    const coverBonus = line.coverBonus >= 2 ? (hasCondition(actor, 'Taking Cover') ? 4 : 2) : 0;
    return { eligible: line.blocked || coverBonus > 0 || visibility.state !== 'observed', coverBonus, unseen: line.blocked || visibility.state === 'hidden' };
  }

  const handleSecretCombatCheck = (kind: 'recall' | 'hide' | 'seek') => {
    if (!activeCombatant || activeCombatant.side !== 'pc' || activeActionsRemaining < 1) return;
    const recallTarget =
      kind === 'recall' && selectedTarget && selectedTarget.side === 'enemy' && !selectedTarget.defeated
        ? selectedTarget
        : null;
    if (kind === 'recall') {
      if (!recallTarget) return;
      // Open PF2e Remastered / Organized Play question picker BEFORE spending the action!
      setAutomaticRecall(false);
      setRecallModalTargetId(recallTarget.id);
      return;
    }

    spendActions(activeCombatant.id, 1, 0, kind === 'hide');
    playSfx('click');

    if (kind === 'hide') {
      const opponents = combatants.filter(c => c.side === 'enemy' && !c.defeated);
      const observerIds = opponents.map(c => c.id);
      const natural = useAssuranceFor(activeCombatant, 'stealth') ? 10 : rollD20();
      let conditions = activeCombatant.conditions;
      const details: string[] = [];
      for (const foe of opponents) {
        const shelter = stealthShelter(activeCombatant, foe);
        if (!shelter.eligible) continue;
        const result = checkSkill(activeCombatant, 'stealth', getEffectiveSkill(activeCombatant, 'stealth') + shelter.coverBonus, 10 + getEffectivePerception(foe), natural);
        const before = detectionFor(conditions, foe.id);
        const next = hideOutcome(before, result.degree);
        if (next !== before || ((result.degree === 'success' || result.degree === 'criticalSuccess') && before === 'hidden' && conditions.some(c => c.name === 'Hidden' && c.vsId === foe.id && c.sourceId === 'skill:diversion'))) conditions = setDetectionFor(conditions, foe.id, next, observerIds);
        details.push(`${foe.name}: ${skillCheckText(result)} vs DC ${10 + getEffectivePerception(foe)} (${next})`);
      }
      setCombatants(prev => prev.map(c => c.id === activeCombatant.id ? { ...c, conditions } : c));
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Hide (Secret)', detail: 'You try to conceal yourself from nearby observers.', isSecret: true, gmDetail: details.join(' · ') || 'No observer against whom you have cover or concealment.' });
      return;
    }

    if (kind === 'seek') {
      const observerIds = combatants.filter(c => c.side !== 'enemy' && !c.defeated).map(c => c.id);
      const foes = combatants.filter(c => c.side === 'enemy' && !c.defeated && detectionFor(c.conditions, activeCombatant.id) !== 'observed' &&
        getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, c.x, c.y, c.zFt) <= 15 &&
        !checkLineAndCover(activeCombatant.x, activeCombatant.y, c.x, c.y, tileMap).blocked);
      const natural = rollD20();
      let revealed = 0;
      const changes = new Map<string, 'observed' | 'hidden' | 'undetected'>();
      const details: string[] = [];
      for (const foe of foes) {
        const result = sharedSecretRoll(natural, getEffectivePerception(activeCombatant), 10 + getEffectiveSkill(foe, 'stealth'));
        const before = detectionFor(foe.conditions, activeCombatant.id);
        const next = seekOutcome(before, result.degree);
        if (next !== before) { changes.set(foe.id, next); revealed++; }
        details.push(`${foe.name}: ${formatSecretRollText(result)} (${next})`);
      }
      setCombatants(prev => prev.map(c => changes.has(c.id) ? { ...c, conditions: setDetectionFor(c.conditions, activeCombatant.id, changes.get(c.id)!, observerIds) } : c));
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Seek (Secret)', detail: revealed ? 'You detect signs of a nearby creature.' : 'You scan the nearby area and notice nothing new.', isSecret: true, gmDetail: details.join(' · ') || 'No hidden or undetected foes in the 15-foot search area.' });
    }
  };

  /**
   * PF2e Remastered Tactical Maneuvers & Skill Actions:
   * Demoralize (10-min immunity), Trip, Shove (hazard/fall trigger), Grapple, Disarm,
   * Feint, Escape (MAP + Crit Fail lock), Aid (DC 15 -> +1/+2/+3/+4 circ), Take Cover, Regrip!
   * Full MAP, Agile/Flurry/Weapon Maneuver Traits, Status penalties, and RAW Crit Failure penalties!
   */
  const handleDirtyTrick = () => {
    const actor = activeCombatant, target = selectedTarget;
    if (!actor || actor.side !== 'pc' || activeActionsRemaining < 1 || pendingReposition || cannotAct(actor) ||
        hasCondition(actor,'Restrained') || actor.freeHands === 0 || !actor.feats?.some(f => f.name.trim().toLowerCase() === 'dirty trick') ||
        (actor.skillRanks?.thievery ?? 0) < 2 || !target || target.side !== 'enemy' || target.defeated) return;
    if (getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,target.x,target.y,target.zFt) > 5 ||
        checkLineAndCover(actor.x,actor.y,target.x,target.y,tileMap).blocked) {
      pushLog({actorName:actor.name,side:'pc',action:'Dirty Trick',detail:'Requires a free hand and an opponent within natural melee reach.'});
      return;
    }
    spendActions(actor.id,1,1);
    triggerReactiveStrikes(actor,actor,'manipulate');
    if (hasCondition(actor,'Grabbed') && rollD20() < 5) {
      pushLog({actorName:actor.name,side:'pc',action:'Dirty Trick',detail:'Grabbed: failed DC 5 manipulate flat check.'});
      return;
    }
    const dc = 10 + getEffectiveSave(target,'reflex');
    const aid = useAssuranceFor(actor,'thievery') ? 0 : resolvePreparedAid(actor,'thievery').value;
    const check = checkSkill(actor,'thievery',getEffectiveSkill(actor,'thievery') + computeMAP(actor.attacksThisTurn,[]) + aid,dc);
    if (check.degree === 'success' || check.degree === 'criticalSuccess') {
      setCombatants(prev => prev.map(c => {
        if(c.id !== target.id) return c;
        const existing = c.conditions.find(k => k.name === 'Dirty Trick');
        if(existing && existing.durationRounds === undefined && check.degree === 'success') return c;
        const effect: ConditionInstance = { name:'Dirty Trick',value:1,sourceId:actor.id,
          ...(check.degree === 'success' ? {durationRounds:1,expiresOnId:actor.id,expiresAt:'start' as const} : {}) };
        return {...c,conditions:[...c.conditions.filter(k=>k.name !== 'Dirty Trick'),effect]};
      }));
    } else if(check.degree === 'criticalFailure') {
      setCombatants(prev=>prev.map(c=>c.id===actor.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Prone'})}:c));
    }
    pushLog({actorName:actor.name,side:'pc',action:'Dirty Trick (1◆)',detail:`${skillCheckText(check)} vs Reflex DC ${dc} — ${degreeLabel(check.degree)}.`,degree:check.degree});
  };
  const handleClearDirtyTrick = () => {
    const actor=activeCombatant;
    if(!actor||actor.side!=='pc'||activeActionsRemaining<1||cannotAct(actor)||hasCondition(actor,'Restrained')||!hasCondition(actor,'Dirty Trick'))return;
    spendActions(actor.id,1);
    triggerReactiveStrikes(actor,actor,'manipulate');
    if(hasCondition(actor,'Grabbed')&&rollD20()<5)return;
    setCombatants(prev=>prev.map(c=>c.id===actor.id?{...c,conditions:removeCondition(c.conditions,'Dirty Trick')}:c));
    pushLog({actorName:actor.name,side:'pc',action:'Interact (1◆)',detail:'Removed the Dirty Trick impediment.'});
  };

  const handleBonMot = () => {
    const actor = activeCombatant, target = selectedTarget;
    if (!actor || actor.side !== 'pc' || activeActionsRemaining < 1 || pendingReposition || cannotAct(actor) ||
        !actor.feats?.some(f => f.name.trim().toLowerCase() === 'bon mot') ||
        (actor.skillRanks?.diplomacy ?? 0) < 2 || !target || target.side !== 'enemy') return;
    if (!bonMotEligible(actor,target) || getPf2eDistanceFt3D(actor.x, actor.y, actor.zFt, target.x, target.y, target.zFt) > 30 ||
        checkLineAndCover(actor.x, actor.y, target.x, target.y, tileMap).blocked) {
      pushLog({ actorName: actor.name, side: 'pc', action: 'Bon Mot', detail: 'The target must be within 30 feet and able to understand your quip.' });
      return;
    }
    spendActions(actor.id,1);
    const dc = 10 + getEffectiveSave(target,'will');
    const aid = useAssuranceFor(actor,'diplomacy') ? 0 : resolvePreparedAid(actor,'diplomacy').value;
    const check = checkSkill(actor,'diplomacy',getEffectiveSkill(actor,'diplomacy') + aid,dc);
    setCombatants(prev => {
      const a = prev.find(c => c.id === actor.id), t = prev.find(c => c.id === target.id);
      if (!a || !t) return prev;
      const next = applyBonMot(a,t,check.degree);
      return prev.map(c => c.id === a.id ? next.actor : c.id === t.id ? next.target : c);
    });
    const detail = check.degree === 'criticalFailure' ? 'Your own Will and Perception take a -2 status penalty.' :
      check.degree === 'success' || check.degree === 'criticalSuccess' ? `${target.name} takes a -${check.degree === 'criticalSuccess' ? 3 : 2} status penalty to Will and Perception.` : 'No effect.';
    pushLog({actorName: actor.name,side:'pc',action:'Bon Mot (1◆)',detail:`${skillCheckText(check)} vs Will DC ${dc} — ${degreeLabel(check.degree)}. ${detail}`,degree:check.degree});
  };

  const handleRetort = () => {
    const actor = activeCombatant;
    if (!actor || actor.side !== 'pc' || activeActionsRemaining < 1 || cannotAct(actor)) return;
    const effect = actor.conditions.find(c => c.name === 'Bon Mot' && c.sourceId && c.sourceId !== 'bon-mot:self');
    if (!effect?.sourceId) return;
    spendActions(actor.id,1);
    setCombatants(prev => prev.map(c => c.id === actor.id ? retort(c,effect.sourceId!) : c));
    pushLog({actorName: actor.name,side:'pc',action:'Retort (1◆)',detail:'Ends one opponent’s Bon Mot.'});
  };

  const handleCreateDiversion = () => {
    const actor = activeCombatant;
    if (!actor || actor.side !== 'pc' || activeActionsRemaining < 1 || pendingReposition || cannotAct(actor) || hasCondition(actor, 'Restrained')) return;
    // Gestures/tricks: use the manipulate version, requiring the target to see the actor.
    const foes = combatants.filter(c => c.side === 'enemy' && !c.defeated && !hasCondition(c, 'Blinded') &&
      !c.immunities?.some(i => i.trim().toLowerCase() === 'mental') &&
      !checkLineAndCover(c.x, c.y, actor.x, actor.y, tileMap).blocked &&
      stealthShelter(actor,c).unseen === false);
    if (!foes.length) return;
    spendActions(actor.id, 1);
    triggerReactiveStrikes(actor, actor, 'manipulate');
    if (hasCondition(actor, 'Grabbed') && rollD20() < 5) {
      pushLog({ actorName: actor.name, side: 'pc', action: 'Create a Diversion', detail: 'Grabbed: failed manipulate flat check.' });
      return;
    }
    const natural = useAssuranceFor(actor, 'deception') ? 10 : rollD20();
    const observers = combatants.filter(c => c.side === 'enemy' && !c.defeated).map(c => c.id);
    let conditions = actor.conditions.filter(c => !(c.name === 'Hidden' && c.sourceId === 'skill:diversion'));
    const attempts = {...diversionAttempts};
    const details: string[] = [];
    for (const foe of foes) {
      const key = `${actor.id}:${foe.id}`;
      const repeat = (attempts[key] ?? 0) > round;
      const dc = 10 + getEffectivePerception(foe) + (repeat ? 4 : 0);
      const check = checkSkill(actor, 'deception', getEffectiveSkill(actor, 'deception'), dc, natural);
      const success = check.degree === 'success' || check.degree === 'criticalSuccess';
      if (success && detectionFor(conditions, foe.id) === 'observed') {
        conditions = setDetectionFor(conditions, foe.id, 'hidden', observers).map(c => c.name === 'Hidden' && c.vsId === foe.id ? { ...c, sourceId: 'skill:diversion', durationRounds: 1, expiresOnId: actor.id, expiresAt: 'end' as const } : c);
      }
      attempts[key] = round + 10;
      details.push(`${foe.name}: ${skillCheckText(check)} vs DC ${dc} (${success ? 'diverted' : 'not diverted'})`);
    }
    setDiversionAttempts(attempts);
    setCombatants(prev => prev.map(c => c.id === actor.id ? { ...c, conditions: [...c.conditions.filter(k => k.name !== 'Hidden' && k.name !== 'Undetected' && k.name !== 'Unnoticed'), ...conditions.filter(k => k.name === 'Hidden' || k.name === 'Undetected' || k.name === 'Unnoticed')] } : c));
    pushLog({ actorName: actor.name, side: 'pc', action: 'Create a Diversion (1◆)', detail: 'You attempt to distract nearby observers. Hide or Sneak before the end of the turn.', isSecret: true, gmDetail: details.join(' · ') });
  };

  const handleFirstAid = (mode: 'stabilize' | 'bleeding', medic = activeCombatant, patient = selectedTarget, actionCost = 2) => {
    if (!medic || medic.side !== 'pc' || getEffectiveActions(medic) < actionCost || pendingReposition || cannotAct(medic) || !patient || patient.side === 'enemy' || patient.defeated || hasCondition(medic, 'Restrained')) return;
    if (getPf2eDistanceFt3D(medic.x, medic.y, medic.zFt, patient.x, patient.y, patient.zFt) > 5 ||
      checkLineAndCover(medic.x, medic.y, patient.x, patient.y, tileMap).blocked) return;
    const bleeds = patient.conditions.filter(isBleeding);
    if (mode === 'stabilize' ? (patient.currentHp !== 0 || !hasCondition(patient, 'Dying')) : !bleeds.length) return;
    const sheet = party.find(p => p.id === medic.sourceCharacterId);
    if (medic.freeHands === 0 || (toolkit(sheet?.equipment,'medicine').present===false)) {
      pushLog({ actorName: medic.name, side: 'pc', action: 'Administer First Aid', detail: "A healer's toolkit is required." });
      return;
    }
    if (actionCost) spendActions(medic.id, actionCost);
    triggerReactiveStrikes(medic, medic, 'manipulate');
    if (hasCondition(medic, 'Grabbed') && rollD20() < 5) {
      pushLog({ actorName: medic.name, side: 'pc', action: 'Administer First Aid', detail: 'Grabbed: failed DC 5 flat check to manipulate.' });
      return;
    }
    // Persistent bleed effects do not consistently retain their source DC.
    const dc = mode === 'stabilize' ? stabilizationDC(patient) : (bleeds[0].sourceDC ?? getLevelDC(patient.level));
    const check = checkSkill(medic, 'medicine', getEffectiveSkill(medic, 'medicine') + toolkit(sheet?.equipment,'medicine').bonus, dc);
    let outcome = '';
    if (mode === 'stabilize') {
      setCombatants(prev => prev.map(c => c.id === patient.id ? stabilizePatient(c, check.degree) : c));
      outcome = check.degree === 'success' || check.degree === 'criticalSuccess' ? 'Stabilized at 0 HP; remains unconscious and gains Wounded.' : check.degree === 'criticalFailure' ? 'Dying increases by 1.' : 'No change.';
    } else if (check.degree === 'success' || check.degree === 'criticalSuccess') {
      const flat = rollD20();
      if (flat >= 10) setCombatants(prev => prev.map(c => c.id === patient.id ? { ...c, conditions: removeBleeding(c.conditions) } : c));
      outcome = `Assisted recovery: ${flat} vs DC 10 → ${flat >= 10 ? 'bleeding stopped' : 'bleeding continues'}.`;
    } else if (check.degree === 'criticalFailure') {
      const damage = bleeds.reduce((sum, b) => sum + rollFormula(b.damageFormula ?? '0').total, 0);
      if (damage > 0) applyDamageToCombatant(patient.id, damage, 'bleed', false, 'First Aid');
      outcome = `Bleeding worsens: ${damage} damage.`;
    } else outcome = 'Bleeding continues.';
    pushLog({ actorName: medic.name, side: 'pc', action: actionCost ? 'Administer First Aid (2◆)' : 'Administer First Aid (Visitation)', detail: `${patient.name}: ${skillCheckText(check)} vs DC ${dc} → ${degreeLabel(check.degree)}. ${outcome}`, degree: check.degree });
  };

  const performTreatCondition = (medic:Combatant, patient:Combatant, chosen:ConditionInstance, actionCost=2) => {
    if(cannotAct(medic)||patient.defeated||medic.freeHands===0||hasCondition(medic,'Restrained')||getEffectiveActions(medic)<actionCost)return;
    const condition=treatableConditions(medic,patient).find(c=>c.name===chosen.name&&c.sourceId===chosen.sourceId&&c.sourceDC===chosen.sourceDC);
    if(!condition)return;
    if(getPf2eDistanceFt3D(medic.x,medic.y,medic.zFt,patient.x,patient.y,patient.zFt)>5||checkLineAndCover(medic.x,medic.y,patient.x,patient.y,tileMap).blocked)return;
    const sheet=party.find(p=>p.id===medic.sourceCharacterId);
    if(toolkit(sheet?.equipment,'medicine').present===false)return;
    const source=combatants.find(c=>c.id===condition.sourceId);
    const sourceLevel=condition.sourceLevel??source?.level;
    if(sourceLevel!==undefined&&sourceLevel>20&&!medic.feats?.some(f=>f.name.trim().toLowerCase()==='legendary medic'))return;
    const dc=treatConditionDC(condition,source);
    if(dc===undefined){pushLog({actorName:medic.name,side:'pc',action:'Treat Condition',detail:'The originating effect DC is unknown. Adjudicate the source before attempting treatment.'});return;}
    if(actionCost)spendActions(medic.id,actionCost);
    triggerReactiveStrikes(medic,medic,'manipulate');
    if(hasCondition(medic,'Grabbed')&&rollD20()<5){pushLog({actorName:medic.name,side:'pc',action:'Treat Condition',detail:'Grabbed: failed DC 5 manipulate flat check.'});return;}
    const check=checkSkill(medic,'medicine',getEffectiveSkill(medic,'medicine') + toolkit(sheet?.equipment,'medicine').bonus,dc);
    setCombatants(prev=>prev.map(c=>c.id===patient.id?{...c,conditions:treatConditionResult(c.conditions,condition,check.degree)}:c));
    pushLog({actorName:medic.name,side:'pc',action:actionCost?'Treat Condition (2◆)':'Treat Condition (Visitation)',detail:`${patient.name} · ${condition.name}: ${skillCheckText(check)} vs DC ${dc} — ${degreeLabel(check.degree)}.`,degree:check.degree});
  };

  // Resolve the bundled treatment only after movement and pending defensive reactions.
  useEffect(() => {
    if (!pendingVisit || pendingReaction || pendingHeroReroll) return;
    setPendingVisit(null);
    const medic=combatants.find(c=>c.id===pendingVisit.actorId), patient=combatants.find(c=>c.id===pendingVisit.patientId);
    if (!medic || !patient || cannotAct(medic) || patient.defeated || activeCombatant?.id!==medic.id || pendingVisit.round!==round || battleOutcome!=='active') return;
    if (pendingVisit.mode==='medicine') performBattleMedicine(medic,patient,0);
    else if(pendingVisit.mode==='condition'){if(pendingVisit.condition)performTreatCondition(medic,patient,pendingVisit.condition,0);}
    else handleFirstAid(pendingVisit.mode,medic,patient,0);
    // The follow-up is one bundled action and must be resolved once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingVisit,pendingReaction,pendingHeroReroll,combatants,round,battleOutcome]);

  const startVisitation = (mode:'medicine'|'stabilize'|'bleeding'|'condition', chosen?:ConditionInstance) => {
    if (!activeCombatant || !selectedTarget || selectedTarget.side!=='pc' || selectedTarget.id===activeCombatant.id || selectedTarget.defeated ||
        cannotAct(activeCombatant) || hasCondition(activeCombatant,'Prone') || pendingVisit || visitUsedRound[activeCombatant.id]===round ||
        activeActionsRemaining<(mode==='medicine'?1:2)) return;
    const medic=activeCombatant, patient=selectedTarget;
    const hasFeat=(name:string)=>medic.feats?.some(f=>f.name.trim().toLowerCase().replace(/’/g,"'")===name);
    if (!hasFeat("doctor's visitation") || !hasFeat('medic dedication')) return;
    if (mode==='medicine' && (!medic.hasBattleMedicine && !hasFeat('battle medicine') || (medic.skillRanks?.medicine??2)<2)) return;
    const sheet=party.find(p=>p.id===medic.sourceCharacterId);
    if (sheet?.equipment?.length && !sheet.equipment.some(e=>/healer.?s (toolkit|tools|kit)/i.test(e))) return;
    const now=sessionMinutes+(round-1)/10;
    if (mode==='medicine' && battleMedicineImmune(medic.battleMedicineUsedOn,medic.battleMedicineUntil,patient.id,now) && (medicOverrideMinutes(medic,medic.skillRanks?.medicine??2)===undefined || now<(medic.battleMedicineOverrideUntil??0))) {
      pushLog({actorName:medic.name,side:'pc',action:"Doctor's Visitation",detail:`${patient.name} is still immune to your Battle Medicine.`});
      return;
    }
    if (mode==='stabilize' && !hasCondition(patient,'Dying'))return;
    if (mode==='bleeding' && !patient.conditions.some(isBleeding))return;
    if (medic.freeHands===0 || hasCondition(medic,'Restrained') || hasCondition(medic,'Grabbed'))return;
    if(mode==='condition'&&(!chosen||!treatableConditions(medic,patient).includes(chosen)||treatConditionDC(chosen,combatants.find(c=>c.id===chosen.sourceId))===undefined))return;
    setVisitCondition(chosen??null);
    setVisitTargetId(patient.id);
    setMoveMode(mode==='medicine'?'visit_medicine':mode==='stabilize'?'visit_stabilize':mode==='condition'?'visit_condition':'visit_bleeding');
  };

  const handleTacticalSkill = (
    kind: 'demoralize' | 'trip' | 'shove' | 'grapple' | 'disarm' | 'reposition' | 'feint' | 'escape' | 'aid' | 'take_cover' | 'regrip'
  ) => {
    if (!activeCombatant || activeCombatant.side !== 'pc' || activeActionsRemaining < 1 || pendingReposition) return;

    // Restrained blocks attack and manipulate actions other than Escape.
    if (hasCondition(activeCombatant, 'Restrained') && ['trip', 'shove', 'grapple', 'disarm', 'reposition', 'regrip'].includes(kind)) {
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: kind.charAt(0).toUpperCase() + kind.slice(1),
        detail: 'Restrained! You must Escape (1◆) before taking other Attack or Manipulate actions.',
      });
      return;
    }

    // 1. Regrip Weapon (1◆ Interact — clears Disarmed)
    if (kind === 'regrip') {
      if (!hasCondition(activeCombatant, 'Disarmed')) return;
      spendActions(activeCombatant.id, 1);
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id ? { ...c, conditions: removeCondition(c.conditions, 'Disarmed') } : c
        )
      );
      playSfx('click');
      spawnFloat(activeCombatant.x, activeCombatant.y, 'REGRIPPED', 'info');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Interact (Regrip)',
        detail: `${activeCombatant.name} adjusts their grip, clearing the Disarmed (-2) penalty.`,
      });
      return;
    }

    // 2. Take Cover (1◆ — Greater Cover +4 AC if beside cover/wall, or Standard Cover brace)
    if (kind === 'take_cover') {
      spendActions(activeCombatant.id, 1);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const besideCover = dirs.some(([dx, dy]) => {
        const t = tileMap.get(tileKey(activeCombatant.x + dx, activeCombatant.y + dy));
        return t?.terrain === 'cover' || t?.terrain === 'wall';
      });
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Taking Cover' }) }
            : c
        )
      );
      playSfx('shieldBlock');
      spawnVfx(
        {
          kind: 'shield_ward',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: activeCombatant.x,
          toY: activeCombatant.y,
          color: '#60A5FA',
          secondaryColor: '#DBEAFE',
        },
        720
      );
      spawnFloat(activeCombatant.x, activeCombatant.y, besideCover ? 'TAKE COVER (+4 vs cover)' : 'TAKE COVER (+2)', 'condition');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Take Cover (1◆)',
        detail: besideCover
          ? 'Takes Cover behind adjacent cover (standard cover becomes greater: +4 circumstance to AC until moving or attacking).'
          : 'Takes Cover with no cover nearby (+2 circumstance to AC until moving or attacking; +4 against ranged attacks while prone).',
      });
      return;
    }

    // 3. Escape (1◆ Attack — Athletics / Acrobatics / Unarmed vs Grappler Athletics DC with MAP!)
    if (kind === 'escape') {
      if (!hasCondition(activeCombatant, 'Grabbed') && !hasCondition(activeCombatant, 'Restrained') && !hasCondition(activeCombatant, 'Immobilized')) {
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Escape',
          detail: 'You are not Grabbed, Restrained, or Immobilized.',
        });
        return;
      }
      if (activeCombatant.escapeLockedThisTurn) {
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Escape',
          detail: 'Critical Failure earlier this turn prevents another Escape attempt until your next turn.',
        });
        return;
      }
      const holdCond = activeCombatant.conditions.find(
        (k) => (k.name === 'Grabbed' || k.name === 'Restrained' || k.name === 'Immobilized') && k.sourceId
      );
      const sourceGrappler = holdCond ? combatants.find((c) => c.id === holdCond.sourceId && !c.defeated) : undefined;
      const grappler = sourceGrappler ?? combatants
        .filter((c) => c.side !== activeCombatant.side && !c.defeated)
        .sort(
          (a, b) =>
            getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, a.x, a.y, a.zFt) -
            getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, b.x, b.y, b.zFt)
        )[0];
      const escapeDc = grappler
        ? 10 + (grappler.skills.athletics === undefined ? grappler.level + 6 : getEffectiveSkill(grappler, 'athletics'))
        : 15 + activeCombatant.level;

      const ath = getEffectiveSkill(activeCombatant, 'athletics');
      const acr = getEffectiveSkill(activeCombatant, 'acrobatics');
      const options = escapeOptions(activeCombatant, ath, acr, w => getEffectiveAttackBonus(activeCombatant, w, grappler ?? null).bonus);
      const preferred = options.find(o => o.skill && useAssuranceFor(activeCombatant, o.skill));
      const option = preferred ?? options[0];
      const skillName = option.label;
      spendActions(activeCombatant.id, 1, 1);
      const check = option.skill ? checkSkill(activeCombatant, option.skill, option.modifier, escapeDc) :
        (() => { const natural = rollD20(); const total = natural + option.modifier; return { natural, total, modifier: option.modifier, degree: evaluateDegreeOfSuccess(natural, total, escapeDc), assured: false }; })();
      const { total, degree: deg } = check;
      const succeeded = deg === 'success' || deg === 'criticalSuccess';
      playSfx(succeeded ? 'heal' : 'miss');

      if (succeeded) {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? {
                  ...c,
                  conditions: removeCondition(
                    removeCondition(removeCondition(c.conditions, 'Grabbed'), 'Restrained'),
                    'Immobilized'
                  ),
                }
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, deg === 'criticalSuccess' ? 'ESCAPED!' : 'BROKE FREE', 'heal');
      } else if (deg === 'criticalFailure') {
        setCombatants((prev) =>
          prev.map((c) => (c.id === activeCombatant.id ? { ...c, escapeLockedThisTurn: true } : c))
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'PINNED!', 'miss');
      } else {
        spawnFloat(activeCombatant.x, activeCombatant.y, 'STILL HELD', 'miss');
      }

      showResultBanner({
        actorName: activeCombatant.name,
        actionName: 'Escape',
        headline: succeeded ? `${activeCombatant.name} Escaped!` : 'Escape Failed',
        highlightValue: succeeded ? 'FREE' : `Roll ${total}`,
        detail: `${skillName}: ${skillCheckText(check)} → ${degreeLabel(deg)}${
          deg === 'criticalFailure' ? ' (Cannot Escape again this turn!)' : ''
        }.`,
        tone: succeeded ? 'buff' : 'miss',
        degree: deg,
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Escape (1◆)',
        detail: `${skillName}: ${skillCheckText(check)} → ${degreeLabel(deg)}${
          deg === 'criticalFailure' ? ' — locked out of Escape for the rest of this turn!' : '.'
        }`,
        degree: deg,
      });
      return;
    }

    // 4. Aid (RAW): spend 1 action preparing to help an ally; your reaction rolls DC 15 when they attempt the check.
    if (kind === 'aid') {
      const chosenAlly =
        selectedTarget && selectedTarget.side === 'pc' && selectedTarget.id !== activeCombatant.id && !selectedTarget.defeated
          ? selectedTarget
          : combatants
              .filter((c) => c.side === 'pc' && c.id !== activeCombatant.id && !c.defeated && !hasCondition(c, 'Dying'))
              .sort(
                (a, b) =>
                  getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, a.x, a.y, a.zFt) -
                  getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, b.x, b.y, b.zFt)
              )[0];
      if (!chosenAlly) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Aid', detail: 'No standing ally available to Aid.' });
        return;
      }
      spendActions(activeCombatant.id, 1);
      setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, preparedAidForId: chosenAlly.id } : c)));
      spawnFloat(chosenAlly.x, chosenAlly.y, 'AID READY', 'condition');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Prepare to Aid (1◆)',
        detail: `Ready to help ${chosenAlly.name}. When ${chosenAlly.name} next Strikes or attempts a maneuver, ${activeCombatant.name} uses their reaction to roll vs DC 15 (+1, crit +2/+3/+4, crit fail -1).`,
      });
      return;
    }

    // Enemy-targeted maneuvers: Demoralize, Trip, Shove, Grapple, Disarm, Feint
    const target = selectedTarget && selectedTarget.side === 'enemy' && !selectedTarget.defeated ? selectedTarget : null;
    if (!target) return;

    // PF2e RAW: Demoralize 10-minute per-target temporary immunity!
    if (kind === 'demoralize' && activeCombatant.demoralizedTargetIds?.includes(target.id)) {
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Demoralize',
        detail: `${target.name} is temporarily immune to ${activeCombatant.name}’s Demoralize for 10 minutes.`,
      });
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: 'Demoralize',
        headline: `${target.name} Immune to Demoralize`,
        detail: 'Per PF2e rules, a creature is temporarily immune to your Demoralize for 10 minutes after an attempt.',
        tone: 'info',
      });
      return;
    }

    if (kind === 'feint' && !canAttemptTrainedAction(activeCombatant.skillRanks?.deception,activeCombatant.feats)) {
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Feint', detail: 'Feint requires trained Deception.' });
      return;
    }
    const distFt = getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, target.x, target.y, target.zFt);
    const isAttackManeuver = kind === 'trip' || kind === 'shove' || kind === 'grapple' || kind === 'disarm' || kind === 'reposition';
    const eligibility: ReturnType<typeof maneuverEligibility> = isAttackManeuver ? maneuverEligibility(activeCombatant, target, kind, distFt) : {};
    const traitWeapon = eligibility.weapon;
    const meleeReachFt = Math.max(5, ...activeCombatant.weapons.filter(w => !w.isRanged).map(w => w.reachFt));
    const maxSkillDistFt = kind === 'demoralize' ? 30 : meleeReachFt;
    const blocked = checkLineAndCover(activeCombatant.x, activeCombatant.y, target.x, target.y, tileMap).blocked;
    const error = eligibility.error ?? (!isAttackManeuver && distFt > maxSkillDistFt ? 'Target is out of range.' : undefined) ??
      (blocked ? 'A solid obstacle blocks the target.' : undefined);
    if (error) {
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: kind.charAt(0).toUpperCase() + kind.slice(1), detail: error });
      return;
    }
    if (kind === 'demoralize' && target.immunities?.some(i => ['mental', 'fear', 'emotion', 'frightened'].includes(i.trim().toLowerCase()))) {
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Demoralize', detail: 'This target is immune to Demoralize.' });
      return;
    }

    const isFlurryTarget =
      activeCombatant.rangerEdge === 'flurry' && activeCombatant.huntedPreyId === target.id;
    const mapPenalty = isAttackManeuver
      ? computeMAP(activeCombatant.attacksThisTurn, traitWeapon?.traits ?? ['agile'], isFlurryTarget)
      : 0;
    const maneuverSkill: SkillKey =
      kind === 'demoralize' ? 'intimidation' : kind === 'feint' ? 'deception' : 'athletics';
    const aidRes: { value: number; aiderName?: string } = useAssuranceFor(activeCombatant, maneuverSkill) ? { value: 0 } : resolvePreparedAid(activeCombatant, maneuverSkill);
    const aidCircBonus = aidRes.value;
    // Demoralize without a shared language: -4 circumstance penalty (RAW).
    const prowess = kind === 'demoralize' ? intimidatingProwessBonus(activeCombatant, party.find(p => p.id === activeCombatant.sourceCharacterId)?.attributes.str ?? 0, distFt <= 5 && !hasCondition(target,'Blinded') && !stealthShelter(activeCombatant,target).unseen) : 0;
    const noSharedLanguage = kind === 'demoralize' && !prowess && demoralizeLanguagePenalty(activeCombatant, target) < 0;
    // A creature already Disarmed (weakened grip) is easier to Disarm again: +2 circumstance.
    const disarmBonus = kind === 'disarm' && getConditionValue(target, 'Disarmed') === 1 ? 2 : 0;

    spendActions(activeCombatant.id, 1, isAttackManeuver ? 1 : 0);

    // Consume Aided bonus & track Demoralize immunity
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id !== activeCombatant.id) return c;
        return {
          ...c,
          // Using an attack or manipulate action ends Take Cover's benefit only when attacking.
          conditions: isAttackManeuver ? removeCondition(c.conditions, 'Taking Cover') : c.conditions,
          demoralizedTargetIds:
            kind === 'demoralize'
              ? Array.from(new Set([...(c.demoralizedTargetIds ?? []), target.id]))
              : c.demoralizedTargetIds,
        };
      })
    );

    const skillMap = {
      demoralize: { baseMod: getEffectiveSkill(activeCombatant, 'intimidation'), dc: 10 + getEffectiveSave(target, 'will'), stat: 'will' as const, label: 'Demoralize' },
      trip: { baseMod: getEffectiveSkill(activeCombatant, 'athletics'), dc: 10 + getEffectiveSave(target, 'reflex'), stat: 'reflex' as const, label: 'Trip' },
      shove: { baseMod: getEffectiveSkill(activeCombatant, 'athletics'), dc: 10 + getEffectiveSave(target, 'fortitude'), stat: 'fortitude' as const, label: 'Shove' },
      grapple: { baseMod: getEffectiveSkill(activeCombatant, 'athletics'), dc: 10 + getEffectiveSave(target, 'fortitude'), stat: 'fortitude' as const, label: 'Grapple' },
      reposition: { baseMod: getEffectiveSkill(activeCombatant, 'athletics'), dc: 10 + getEffectiveSave(target, 'fortitude'), stat: 'fortitude' as const, label: 'Reposition' },
      disarm: { baseMod: getEffectiveSkill(activeCombatant, 'athletics'), dc: 10 + getEffectiveSave(target, 'reflex'), stat: 'reflex' as const, label: 'Disarm' },
      feint: { baseMod: getEffectiveSkill(activeCombatant, 'deception'), dc: 10 + getEffectivePerception(target), stat: 'perception' as const, label: 'Feint' },
    }[kind];

    const effectiveMod = skillMap.baseMod + mapPenalty + netCircumstance(aidCircBonus, disarmBonus, prowess, noSharedLanguage ? -4 : 0);
    const check = checkSkill(activeCombatant, maneuverSkill, effectiveMod, skillMap.dc);
    const { total, degree: deg } = check;
    const statDeducedNote = check.natural === null ? '' : recordEnemySaveOrPercDeduction(target, skillMap.stat, check.natural, total, deg, skillMap.dc);
    const succeeded = deg === 'success' || deg === 'criticalSuccess';
    playSfx(succeeded ? 'hit' : 'miss');
    focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 880);

    spawnVfx(
      {
        kind: kind === 'demoralize' || kind === 'feint' ? 'debuff_pulse' : 'shockwave',
        fromX: activeCombatant.x,
        fromY: activeCombatant.y,
        toX: target.x,
        toY: target.y,
        color: succeeded ? (kind === 'demoralize' || kind === 'feint' ? '#C084FC' : '#F5C563') : '#94A3B8',
      },
      740
    );

    let extraNote = '';
    let appliedLabel = '';
    if (kind === 'grapple') {
      setCombatants(prev => prev.map(c => c.id === target.id ? { ...c, conditions: clearOwnGrapple(c.conditions, activeCombatant.id) } : c));
    }
    if (succeeded) {
      if (kind === 'demoralize') {
        const val = deg === 'criticalSuccess' ? 2 : 1;
        appliedLabel = `FRIGHTENED ${val}`;
        setCombatants((prev) =>
          prev.map((c) => (c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Frightened', value: val }, c.hasBravery) } : c))
        );
      } else if (kind === 'trip') {
        appliedLabel = 'PRONE';
        setCombatants((prev) =>
          prev.map((c) => (c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Prone' }) } : c))
        );
        if (deg === 'criticalSuccess') {
          const tripDmg = rollDie(6);
          applyDamageToCombatant(target.id, tripDmg, 'bludgeoning', false, 'Trip');
          extraNote = ` Critical Trip dealt ${tripDmg} bludgeoning damage!`;
        }
      } else if (kind === 'shove') {
        const dx = Math.sign(target.x - activeCombatant.x);
        const dy = Math.sign(target.y - activeCombatant.y);
        const steps = deg === 'criticalSuccess' ? 2 : 1;
        let destX = target.x;
        let destY = target.y;
        for (let s = 1; s <= steps; s++) {
          const nx = target.x + dx * s;
          const ny = target.y + dy * s;
          if (nx < 0 || ny < 0 || nx >= encounter.gridWidth || ny >= encounter.gridHeight) break;
          const tile = tileMap.get(tileKey(nx, ny));
          if (tile?.terrain === 'wall') break;
          if (combatants.some((c) => !c.defeated && c.id !== target.id && c.x === nx && c.y === ny)) break;
          destX = nx;
          destY = ny;
        }
        if (destX !== target.x || destY !== target.y) {
          const prevZ = target.zFt;
          const nz = getTileElevationFt(destX, destY, tileMap);
          triggerUnitSlide([target.id], target.x, target.y, destX, destY, target.side);
          setCombatants((prev) =>
            prev.map((c) => (c.id === target.id ? { ...c, x: destX, y: destY, zFt: nz } : c))
          );
          appliedLabel = `SHOVED ${steps * 5}FT`;
          extraNote = ` Pushed back to (${destX}, ${destY})!`;

          // Check Shove into Elevation Drop or Hazard!
          const dropFt = prevZ - nz;
          if (dropFt >= 5) {
            const fallDmg = calculateFallingDamage(dropFt, target.hasCatFall, target.skillRanks?.acrobatics ?? 2);
            if (fallDmg > 0) {
              applyDamageToCombatant(target.id, fallDmg, 'bludgeoning', false, 'Shove Fall');
              setCombatants((prev) =>
                prev.map((c) => (c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Prone' }) } : c))
              );
              extraNote += ` Dropped ${dropFt} ft (${fallDmg} fall dmg & Prone)!`;
            }
          }
          const destTile = tileMap.get(tileKey(destX, destY));
          if (destTile?.terrain === 'hazard') {
            // Unstatted hazard tiles use a simple hazard of the encounter's level: level-based DC (GM Core).
            const hazDc = destTile.hazardDC ?? getLevelDC(encounterLevel);
            const hazRoll = rollD20();
            const hazDeg = evaluateDegreeOfSuccess(hazRoll, hazRoll + getEffectiveSave(target, 'reflex'), hazDc);
            const rawHaz = rollFormula(destTile.hazardDamage ?? '1d8').total;
            const hazDmg = hazDeg === 'criticalSuccess' ? 0 : hazDeg === 'success' ? Math.floor(rawHaz / 2) : hazDeg === 'criticalFailure' ? rawHaz * 2 : rawHaz;
            if (hazDmg > 0) {
              applyDamageToCombatant(target.id, hazDmg, 'force', hazDeg === 'criticalFailure', destTile.label ?? 'Hazard');
              extraNote += ` Triggered ${destTile.label ?? 'Hazard'} (${hazDmg} dmg)!`;
            }
          }
        } else {
          extraNote = ' Blocked from moving further back.';
        }
      } else if (kind === 'reposition') {
        const distance = deg === 'criticalSuccess' ? 10 : 5;
        const reach = traitWeapon?.reachFt ?? 5;
        const cells = repositionCells(activeCombatant, target, distance, reach, encounter.gridWidth, encounter.gridHeight, tileMap, combatants);
        if (cells.size) {
          setMoveMode('none');
          setPendingReposition({ actorId: activeCombatant.id, targetId: target.id, distance, reach });
          extraNote = ' Choose a highlighted safe destination within reach.';
        } else extraNote = ' No legal relocation destination.';
      } else if (kind === 'grapple') {
        const cond: ConditionName = deg === 'criticalSuccess' ? 'Restrained' : 'Grabbed';
        appliedLabel = cond.toUpperCase();
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  // Until the end of the grappler's next turn (or until the grappler moves or Escape succeeds).
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: cond,
                    durationRounds: 2,
                    expiresOnId: activeCombatant.id,
                    expiresAt: 'end',
                    sourceId: activeCombatant.id,
                  }),
                }
              : c
          )
        );
      } else if (kind === 'disarm') {
        appliedLabel = deg === 'criticalSuccess' ? 'WEAPON DROPPED' : 'DISARMED (-2)';
        setCombatants((prev) =>
          prev.map((c) => {
            if (c.id !== target.id) return c;
            const withoutOld = removeCondition(c.conditions, 'Disarmed');
            return {
              ...c,
              conditions: addOrUpdateCondition(
                withoutOld,
                deg === 'criticalSuccess'
                  ? { name: 'Disarmed', value: 2 }
                  : { name: 'Disarmed', value: 1 }
              ),
            };
          })
        );
        extraNote =
          deg === 'criticalSuccess'
            ? ' The weapon falls to the ground (it must be picked up with an Interact before it can Strike again).'
            : ' Weakened grip: -2 circumstance to attacks with that weapon until regripped (and +2 to further Disarms).'
      } else if (kind === 'feint') {
        appliedLabel = 'OFF-GUARD';
        // Success: off-guard against your next melee attack this turn. Crit: against your melee attacks until the end of your next turn.
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Off-Guard',
                    vsId: activeCombatant.id,
                    consumeOnAttack: deg !== 'criticalSuccess',
                    durationRounds: deg === 'criticalSuccess' ? 2 : 1,
                    expiresOnId: activeCombatant.id,
                    expiresAt: 'end',
                  }),
                }
              : c
          )
        );
      }
      if (appliedLabel) spawnFloat(target.x, target.y, appliedLabel, 'condition');
    } else if (deg === 'criticalFailure') {
      // PF2e Remastered RAW Critical Failure penalties!
      if (kind === 'trip' || kind === 'shove') {
        setCombatants((prev) =>
          prev.map((c) => (c.id === activeCombatant.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Prone' }) } : c))
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'FELL PRONE!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} loses balance and falls Prone!`;
      } else if (kind === 'grapple') {
        // The target can grab you (or knock you prone); the app has it grab you until the end of its next turn.
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Grabbed',
                    durationRounds: 1,
                    expiresOnId: target.id,
                    expiresAt: 'end',
                    sourceId: target.id,
                  }),
                }
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'GRABBED!', 'miss');
        extraNote = ` Critical Failure: ${target.name} turns the hold around and grabs ${activeCombatant.name}!`;
      } else if (kind === 'reposition') {
        const cells = repositionCells(target, activeCombatant, 5, 5, encounter.gridWidth, encounter.gridHeight, tileMap, combatants);
        const destination = cells.keys().next().value;
        if (destination) {
          const [x,y] = destination.split(',').map(Number);
          triggerUnitSlide([activeCombatant.id], activeCombatant.x, activeCombatant.y, x, y, activeCombatant.side);
          setCombatants(prev => prev.map(c => c.id === activeCombatant.id ? { ...c, x, y, zFt: getTileElevationFt(x,y,tileMap), conditions: removeCondition(c.conditions, 'Taking Cover') } : c));
          extraNote = ` ${target.name} counter-repositions you.`;
        }
      } else if (kind === 'disarm') {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Off-Guard', durationRounds: 1, expiresAt: 'start' }) }
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'OFF-GUARD!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} overextends and is off-guard until the start of their next turn!`;
      } else if (kind === 'feint') {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Off-Guard',
                    vsId: target.id,
                    durationRounds: 2,
                    expiresAt: 'end',
                  }),
                }
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'OFF-GUARD!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} is off-guard against ${target.name}'s melee attacks until the end of their next turn!`;
      } else {
        spawnFloat(target.x, target.y, 'RESISTED', 'miss');
      }
    } else {
      spawnFloat(target.x, target.y, 'RESISTED', 'miss');
    }

    const modNotes: string[] = [];
    if (mapPenalty !== 0) modNotes.push(`MAP ${mapPenalty}`);
    if (traitWeapon) modNotes.push(traitWeapon.name);
    if (aidCircBonus !== 0) modNotes.push(`${aidCircBonus > 0 ? '+' : ''}${aidCircBonus} Aid (${aidRes.aiderName})`);
    if (noSharedLanguage) modNotes.push('-4 no shared language');
    const modDetail = modNotes.length > 0 ? `, ${modNotes.join(', ')}` : '';

    showResultBanner({
      actorName: activeCombatant.name,
      actionName: skillMap.label,
      headline: succeeded ? `${skillMap.label} Succeeded on ${target.name}` : `${skillMap.label} ${deg === 'criticalFailure' ? 'Critically Failed!' : 'Failed'}`,
      highlightValue: appliedLabel || `Roll ${total}`,
      detail: `${skillCheckText(check)}${check.assured ? '' : modDetail} → ${degreeLabel(deg)}.${extraNote}${statDeducedNote}`,
      tone: succeeded ? 'debuff' : 'miss',
      degree: deg,
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: skillMap.label,
      detail: `${skillCheckText(check)}${check.assured ? '' : modDetail} → ${degreeLabel(deg)} on ${target.name}.${extraNote}${statDeducedNote}`,
      degree: deg,
    });
  };

  /**
   * Use Consumable (tracks expended items for Post-Session Character Changes!)
   */
  const handleScroll = (itemId:string, activationActions?:1|2|3) => {
    const actor=activeCombatant;
    if(!actor||actor.side!=='pc'||cannotAct(actor)||activeActionsRemaining<1||hasCondition(actor,'Restrained')||actor.freeHands===0)return;
    const item=actor.consumables?.find(i=>i.id===itemId&&i.category==='scroll'&&i.quantity>i.usedThisSession);
    if(!item)return;
    const parsed=scrollSpellName(item.name);
    const hit=parsed?lookupCompendiumSpell(parsed.name):null;
    const traditions=hit?magicTraditions(hit.tr??[]):[];
    const rank=parsed?.rank??hit?.r??0;
    const note=(detail:string)=>pushLog({actorName:actor.name,side:'pc',action:item.name,detail});
    if(!parsed||!hit||hit.fo||rank<hit.r||rank<1||rank>10||!traditions.length){note('Scroll spell or rank could not be resolved from the compendium; manual adjudication required.');return;}
    const turn=`${round}:${turnOwner?.id}`, key=`${actor.id}:${item.id}`;
    const caster=scrollCaster(actor,traditions);
    const attempt=trickAttempts[key];
    if(actor.daily?.trickMagicLocked?.includes(item.id)){note('This scroll cannot be tricked again until daily preparations.');return;}
    if(!caster && !(attempt?.turn===turn&&attempt.successful)){
      if(attempt?.turn===turn){note('This scroll cannot be tricked again this turn.');return;}
      const skills=trickSkills(actor,traditions);
      if(!skills.length){note('Requires a matching spellcasting tradition or Trick Magic Item with an eligible trained skill.');return;}
      const skill=skills.sort((a,b)=>(useAssuranceFor(actor,b)?assuranceTotal(actor,b)??0:10.5+getEffectiveSkill(actor,b))-(useAssuranceFor(actor,a)?assuranceTotal(actor,a)??0:10.5+getEffectiveSkill(actor,a)))[0];
      const dc=getLevelDC(scrollLevel(rank));
      spendActions(actor.id,1);
      triggerReactiveStrikes(actor,actor,'Trick Magic Item');
      if(hasCondition(actor,'Grabbed')&&rollD20()<5){note('Grabbed: failed manipulate flat check.');return;}
      const check=checkSkill(actor,skill,getEffectiveSkill(actor,skill)+(scrollTrickster(actor)?2:0),dc);
      const degree=trickOutcome(actor,check.degree);
      const successful=degree==='success'||degree==='criticalSuccess';
      setTrickAttempts(prev=>({...prev,[key]:{turn,skill,successful}}));
      if(degree==='criticalFailure')setCombatants(prev=>prev.map(c=>c.id===actor.id?{...c,daily:{...c.daily,trickMagicLocked:[...new Set([...(c.daily?.trickMagicLocked??[]),item.id])]}}:c));
      pushLog({actorName:actor.name,side:'pc',action:'Trick Magic Item (1◆)',detail:`${item.name} · ${skill}: ${skillCheckText(check)} vs DC ${dc} — ${degreeLabel(degree)}. ${successful?'Activate this scroll before the end of the turn.':degree==='criticalFailure'?'Locked until daily preparations.':'Try again on a later turn.'}`,degree});
      return;
    }
    const tradition=caster?.tradition==='innate'?traditions[0]:caster?.tradition??traditions.find(t=>({arcane:'arcana',divine:'religion',occult:'occultism',primal:'nature'}[t])===attempt?.skill)??traditions[0];
    const spell=resolveSpellEntry(hit.n,rank,tradition,actor.level);
    if(spell.ruleStatus==='custom'||spell.targetType==='utility'||(!spell.damageFormula&&!spell.healFormula&&!spell.conditionApplied&&!spell.lightEffect)){note('This spell effect is not automated. Use manual adjudication; the scroll has not been consumed.');return;}
    if(spell.actions==='reaction'||spell.actions==='free'){note('This activation timing is not yet supported.');return;}
    const cost=spell.actions==='variable'?(activationActions??Math.min(2,activeActionsRemaining) as 1|2):spell.actions;
    if(activeActionsRemaining<cost){note(`Activation requires ${cost} actions.`);return;}
    const sheet=party.find(p=>p.id===actor.sourceCharacterId);
    const mental=Math.max(sheet?.attributes.int??0,sheet?.attributes.wis??0,sheet?.attributes.cha??0);
    const existing=(actor.spellcasters??[]).filter(sc=>sc.castingType!=='innate').sort((a,b)=>b.attackBonus-a.attackBonus)[0];
    const attackBonus=caster?.attackBonus??existing?.attackBonus??trickAttackBonus(actor.level,actor.skillRanks?.[attempt?.skill??'arcana']??0,mental);
    initiateSpellCast(spell,cost,undefined,{actorId:actor.id,itemId:item.id,spellId:spell.id,turn,attackBonus,spellDC:caster?.spellDC??existing?.spellDC??10+attackBonus});
  };

  const handleUseConsumable = (itemId: string) => {
    if (!activeCombatant || activeCombatant.side !== 'pc' || activeActionsRemaining < 1) return;
    const item = activeCombatant.consumables?.find((i) => i.id === itemId && i.quantity > i.usedThisSession);
    if (!item) return;
    if(item.category==='scroll'){handleScroll(itemId);return;}

    const distBetween = (a: Combatant, b: Combatant) =>
      getPf2eDistanceFt3D(a.x, a.y, a.zFt, b.x, b.y, b.zFt);

    // Offensive consumable (bomb or attack scroll)
    if (item.damageFormula) {
      const rangeLimit = item.autoHit ? 60 : 25;
      const aliveEnemies = combatants.filter((c) => c.side === 'enemy' && !c.defeated);
      const explicitTarget =
        selectedTarget && selectedTarget.side === 'enemy' && !selectedTarget.defeated
          ? selectedTarget
          : null;
      const target =
        explicitTarget && distBetween(activeCombatant, explicitTarget) <= rangeLimit
          ? explicitTarget
          : aliveEnemies
              .filter((e) => distBetween(activeCombatant, e) <= rangeLimit)
              .sort((a, b) => distBetween(activeCombatant, a) - distBetween(activeCombatant, b))[0] ?? null;

      if (!target) {
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: item.name,
          headline: 'No Target in Range',
          detail: `${item.name} requires an enemy within ${rangeLimit} ft.`,
          tone: 'info',
        });
        return;
      }

      spendActions(activeCombatant.id, 1);
      focusActionAndReturn(
        [
          { x: activeCombatant.x, y: activeCombatant.y },
          { x: target.x, y: target.y },
        ],
        1050
      );

      const dType = item.damageType || 'force';
      const elemCol = vfxColorForDamageType(dType);

      spawnVfx(
        {
          kind: 'spell_bolt',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: target.x,
          toY: target.y,
          color: elemCol.primary,
          secondaryColor: elemCol.secondary,
        },
        780
      );

      if (item.autoHit) {
        const dmg = rollFormula(item.damageFormula).total;
        applyDamageToCombatant(target.id, dmg, dType, false, item.name);
        playSfx('hit');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: item.name,
          headline: `${item.name} Strikes ${target.name}`,
          highlightValue: `${dmg} ${dType}`,
          detail: `Automatic unerring hit (${item.damageFormula}) on ${target.name}.`,
          tone: 'hit',
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: `Use ${item.name} (1◆)`,
          detail: `Unerring bolts deal ${dmg} ${dType} damage to ${target.name}!`,
        });
      } else {
        const nat = rollD20();
        const baseBombBonus = Math.max(
          activeCombatant.weapons.reduce((m, w) => Math.max(m, w.attackBonus), 5),
          activeCombatant.level + 5
        );
        const bombProfile: WeaponAttack = {
          id: `bomb-${item.id}`,
          name: item.name,
          group: 'other',
          attackBonus: baseBombBonus,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 0,
          damageType: dType,
          propertyRunes: [],
          traits: ['Alchemical', 'Bomb', 'Splash'],
          isRanged: true,
          rangeIncrementFt: 20,
          reachFt: 5,
          reload: 0,
        };
        const atkInfo = getEffectiveAttackBonus(activeCombatant, bombProfile, target);
        const effAcInfo = getEffectiveAC(target, activeCombatant, combatants, tileMap);
        const total = nat + atkInfo.bonus;
        const deg = evaluateDegreeOfSuccess(nat, total, effAcInfo.ac);
        const bombAcNote = recordEnemyAcDeduction(target, nat, total, deg, effAcInfo.ac);
        const isHit = deg === 'success' || deg === 'criticalSuccess';
        const isCrit = deg === 'criticalSuccess';
        const baseRoll = rollFormula(item.damageFormula).total;
        const splash = item.splashDamage ?? 0;

        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id ? { ...c, attacksThisTurn: c.attacksThisTurn + 1 } : c
          )
        );

        if (isHit) {
          const totalDmg = (isCrit ? baseRoll * 2 : baseRoll) + splash;
          applyDamageToCombatant(target.id, totalDmg, dType, isCrit, item.name);
          setCombatants((prev) =>
            prev.map((c) => {
              if (c.id !== target.id) return c;
              let nextConds = c.conditions;
              if (item.persistentDamage) {
                nextConds = addOrUpdateCondition(nextConds, {
                  name: 'Persistent Damage',
                  damageFormula: item.persistentDamage.formula,
                  damageType: item.persistentDamage.type,
                });
              }
              if (item.appliesConditionToTarget) {
                nextConds = addOrUpdateCondition(nextConds, item.appliesConditionToTarget);
              }
              return { ...c, conditions: nextConds };
            })
          );
          playSfx(isCrit ? 'crit' : 'hit');
          showResultBanner({
            actorName: activeCombatant.name,
            actionName: item.name,
            headline: `${isCrit ? 'Critical ' : ''}${item.name} Hits ${target.name}`,
            highlightValue: `${totalDmg} ${dType}`,
            detail: `Rolled ${total} (d20=${nat} ${formatMod(atkInfo.bonus)}).${
              item.persistentDamage ? ` + ${item.persistentDamage.formula} persistent ${item.persistentDamage.type}.` : ''
            }${item.appliesConditionToTarget ? ` Applied ${item.appliesConditionToTarget.name}.` : ''}${bombAcNote}`,
            tone: isCrit ? 'crit' : 'hit',
            degree: deg,
          });
          pushLog({
            actorName: activeCombatant.name,
            side: 'pc',
            action: `Throw ${item.name} (1◆)`,
            degree: deg,
            rollSummary: `Roll ${total}`,
            detail: `Deals ${totalDmg} ${dType} damage to ${target.name}${
              item.persistentDamage ? ` + ${item.persistentDamage.formula} persistent ${item.persistentDamage.type}` : ''
            }${item.appliesConditionToTarget ? ` & ${item.appliesConditionToTarget.name}` : ''}!${bombAcNote}`,
          });
        } else {
          if (deg === 'failure' && splash > 0) {
            applyDamageToCombatant(target.id, splash, dType, false, `${item.name} Splash`);
          }
          playSfx('miss');
          showResultBanner({
            actorName: activeCombatant.name,
            actionName: item.name,
            headline: `${item.name}: ${degreeLabel(deg)}`,
            highlightValue: deg === 'failure' && splash > 0 ? `${splash} ${dType} Splash` : `Roll ${total}`,
            detail:
              deg === 'failure' && splash > 0
                ? `Rolled ${total} — Splash still deals ${splash} ${dType} to ${target.name}.${bombAcNote}`
                : `Rolled ${total} — Explodes wide of ${target.name}.${bombAcNote}`,
            tone: 'miss',
            degree: deg,
          });
          pushLog({
            actorName: activeCombatant.name,
            side: 'pc',
            action: `Throw ${item.name} (1◆)`,
            degree: deg,
            rollSummary: `Roll ${total}`,
            detail:
              deg === 'failure' && splash > 0
                ? `Misses direct hit, dealing ${splash} ${dType} splash damage to ${target.name}.${bombAcNote}`
                : `Explodes wide of ${target.name}.${bombAcNote}`,
          });
        }
      }
    } else {
      spendActions(activeCombatant.id, 1);
      const effects: string[] = [];

      if (item.healFormula) {
        const amt = rollFormula(item.healFormula).total;
        healCombatant(activeCombatant.id, amt);
        effects.push(`Restored ${amt} HP`);
      }

      if (item.removesConditions && item.removesConditions.length > 0) {
        setCombatants((prev) =>
          prev.map((c) => {
            if (c.id !== activeCombatant.id) return c;
            let nextConds = c.conditions;
            for (const condName of item.removesConditions!) {
              nextConds = removeCondition(nextConds, condName);
            }
            return { ...c, conditions: nextConds };
          })
        );
        effects.push(`Cleared ${item.removesConditions.join('/')}`);
      }

      if (item.appliesConditionToSelf) {
        const cond = item.appliesConditionToSelf;
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? {
                  ...c,
                  tempHp: item.category === 'talisman' ? Math.max(c.tempHp, 5) : c.tempHp,
                  conditions: addOrUpdateCondition(c.conditions, cond),
                }
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, cond.name, 'condition');
        spawnVfx(
          {
            kind: 'buff_aura',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: activeCombatant.x,
            toY: activeCombatant.y,
            color: '#E5B85C',
            secondaryColor: '#FEF3C7',
          },
          780
        );
        effects.push(`Gained ${cond.name}`);
      }

      if (item.partyBuffCondition) {
        const cond = item.partyBuffCondition;
        setCombatants((prev) =>
          prev.map((c) =>
            c.side === 'pc' && !c.defeated
              ? { ...c, conditions: addOrUpdateCondition(c.conditions, cond) }
              : c
          )
        );
        spawnVfx(
          {
            kind: 'buff_aura',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: activeCombatant.x,
            toY: activeCombatant.y,
            color: '#E5B85C',
            secondaryColor: '#FEF3C7',
          },
          900
        );
        effects.push(`Party gained ${cond.name}`);
      }

      playSfx('heal');
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: item.name,
        headline: `${activeCombatant.name} Uses ${item.name}`,
        highlightValue: effects[0] ?? 'Activated',
        detail: effects.length > 0 ? effects.join(' · ') : item.effectNote || 'Consumable activated.',
        tone: item.healFormula ? 'heal' : 'buff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: `Use ${item.name} (1◆)`,
        detail: effects.length > 0 ? `${effects.join('; ')}.` : item.effectNote || 'Consumable activated.',
      });
    }

    setCombatants((prev) =>
      prev.map((c) =>
        c.id === activeCombatant.id
          ? {
              ...c,
              consumables: c.consumables?.map((ci) =>
                ci.id === itemId ? { ...ci, usedThisSession: ci.usedThisSession + 1 } : ci
              ),
            }
          : c
      )
    );
    if (activeCombatant.sourceCharacterId) {
      setConsumablesUsedByPc((prev) => ({
        ...prev,
        [activeCombatant.sourceCharacterId!]: [...(prev[activeCombatant.sourceCharacterId!] ?? []), item.name],
      }));
    }
  };

  /**
   * PF2e Remastered Companion, Eidolon & Minion RAW Controls
   */
  const handleCommandOrSustainMinion = (comp: Combatant) => {
    if (!turnOwner || ownerActionsRemaining < 1 || comp.commandedThisTurn) return;
    spendActions(turnOwner.id, 1);
    setCombatants((prev) =>
      prev.map((c) =>
        c.id === comp.id
          ? {
              ...c,
              actionsRemaining: 2,
              commandedThisTurn: true,
              sustainedThisTurn: c.isSummoned ? true : c.sustainedThisTurn,
            }
          : c
      )
    );
    setControlledUnitId(comp.id);
    setMoveMode('none');
    centerCameraOn(comp.x, comp.y);
    playSfx('click');
    pushLog({
      actorName: turnOwner.name,
      side: 'pc',
      action: comp.isSummoned ? `Sustain ${comp.name} (1◆)` : `Command ${comp.name} (1◆)`,
      detail: `${comp.name} gained 2 Minion actions (◆ ◆) for this turn!`,
    });
  };

  const handleMatureFreeAction = (comp: Combatant) => {
    if (!turnOwner || !comp.isMature || comp.commandedThisTurn || comp.matureFreeActionUsed) return;
    setCombatants((prev) =>
      prev.map((c) =>
        c.id === comp.id
          ? { ...c, actionsRemaining: 1, matureFreeActionUsed: true }
          : c
      )
    );
    setControlledUnitId(comp.id);
    setMoveMode('none');
    centerCameraOn(comp.x, comp.y);
    playSfx('click');
    pushLog({
      actorName: turnOwner.name,
      side: 'pc',
      action: `Mature Companion (0◆)`,
      detail: `${comp.name} was not Commanded and takes 1 free action to Stride or Strike!`,
    });
  };

  const handleActTogether = () => {
    if (!turnOwner || turnOwner.actTogetherUsedThisTurn) return;
    const eidolon = linkedCompanions.find((c) => c.companionKind === 'eidolon');
    if (!eidolon) return;
    // Grant the +1 Tandem Bonus Action to whichever partner you are NOT currently focused on (default: Eidolon)
    const recipient = activeCombatant?.id === eidolon.id ? turnOwner : eidolon;
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id === turnOwner.id) {
          return {
            ...c,
            actTogetherUsedThisTurn: true,
            tandemBonusAction: recipient.id === turnOwner.id ? true : c.tandemBonusAction,
          };
        }
        if (c.id === eidolon.id) {
          return {
            ...c,
            tandemBonusAction: recipient.id === eidolon.id ? true : c.tandemBonusAction,
          };
        }
        return c;
      })
    );
    playSfx('heal');
    pushLog({
      actorName: turnOwner.name,
      side: 'pc',
      action: 'Act Together (1/rd)',
      detail: `Tandem bond activated! ${recipient.name} gains +1 bonus Tandem action (1◆) this turn.`,
    });
  };

  const handleCompanionSupport = (comp: Combatant) => {
    if (comp.companionKind !== 'animal_companion' || comp.actionsRemaining < 1 || comp.supportBenefitActive) return;
    spendActions(comp.id, 1);
    setCombatants((prev) =>
      prev.map((c) => (c.id === comp.id ? { ...c, supportBenefitActive: true } : c))
    );
    playSfx('heal');
    pushLog({
      actorName: comp.name,
      side: 'pc',
      action: 'Support Benefit (1◆)',
      detail: comp.supportBenefitText || 'Supporting master’s Strikes until start of next turn!',
    });
  };

  const handleToggleMount = (comp: Combatant) => {
    if (!turnOwner || !comp.isMount || ownerActionsRemaining < 1) return;
    if (turnOwner.mountedOnId === comp.id) {
      const dismountPos = findOpenTileNear(comp.x, comp.y, encounter, tileMap, combatants);
      const dz = getTileElevationFt(dismountPos.x, dismountPos.y, tileMap);
      spendActions(turnOwner.id, 1);
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === turnOwner.id
            ? { ...c, x: dismountPos.x, y: dismountPos.y, zFt: dz, mountedOnId: undefined }
            : c.id === comp.id
            ? { ...c, mountedRiderId: undefined }
            : c
        )
      );
      playSfx('move');
      pushLog({
        actorName: turnOwner.name,
        side: 'pc',
        action: 'Dismount (1◆)',
        detail: `Dismounted ${comp.name} into adjacent square (${dismountPos.x}, ${dismountPos.y}).`,
      });
      return;
    }

    const dist = getPf2eDistanceFt3D(turnOwner.x, turnOwner.y, turnOwner.zFt, comp.x, comp.y, comp.zFt);
    if (dist > 5) {
      pushLog({
        actorName: turnOwner.name,
        side: 'pc',
        action: 'Mount',
        detail: `Must be adjacent (within 5 ft) to mount ${comp.name} (currently ${dist} ft away).`,
      });
      return;
    }
    spendActions(turnOwner.id, 1);
    setCombatants((prev) =>
      prev.map((c) =>
        c.id === turnOwner.id
          ? { ...c, x: comp.x, y: comp.y, zFt: comp.zFt, mountedOnId: comp.id }
          : c.id === comp.id
          ? { ...c, mountedRiderId: turnOwner.id }
          : c
      )
    );
    playSfx('move');
    pushLog({
      actorName: turnOwner.name,
      side: 'pc',
      action: 'Mount (1◆)',
      detail: `Mounted ${comp.name}! Rider and Mount now move together and share MAP per PF2e RAW.`,
    });
  };

  /**
   * End Turn: Handles Persistent Damage + DC 15 Flat Check, Frightened decay,
   * Auto-Dismissal of unsustained Summons, and Turn Advance (skipping minions/companions/eidolons!)
   */
  const handleEndTurn = () => {
    setPendingReposition(null);
    setVisitTargetId(null);
    setVisitCondition(null);
    setPendingVisit(null);
    if (!turnOwner || battleOutcome !== 'active') return;
    setMoveMode('none');
    scrollCastRef.current=null;
    setPendingSpellCast(null);
    setSpellHoverTile(null);
    setPendingHeroReroll(null);
    setReachSpellActive(false);
    setControlledUnitId(null);

    // End-of-turn Persistent Damage & Frightened -1 for turnOwner and linked units
    const endingUnits = [turnOwner, ...combatants.filter((c) => c.masterCombatantId === turnOwner.id && !c.defeated)];
    for (const unit of endingUnits) {
      for (const persistent of unit.conditions.filter(c => c.name === 'Persistent Damage' && c.damageFormula)) {
        if (!persistent.damageFormula) continue;
        const pdmg = rollFormula(persistent.damageFormula).total;
        const pType = persistent.damageType ?? 'bleed';
        const pCol = vfxColorForDamageType(pType);
        spawnVfx(
          {
            kind: 'persistent_tick',
            fromX: unit.x,
            fromY: unit.y,
            toX: unit.x,
            toY: unit.y,
            color: pCol.primary,
            secondaryColor: pCol.secondary,
          },
          780
        );
        applyDamageToCombatant(unit.id, pdmg, pType, false, 'Persistent Damage');
        const flat = rollD20();
        const recovered = flat >= 15;
        if (recovered) {
          setCombatants((prev) =>
            prev.map((c) =>
              c.id === unit.id ? { ...c, conditions: c.conditions.filter(k => k.name !== 'Persistent Damage' || (k.damageType ?? 'bleed') !== (persistent.damageType ?? 'bleed')) } : c
            )
          );
          spawnFloat(unit.x, unit.y, 'RECOVERED!', 'heal');
        }
        showResultBanner({
          actorName: unit.name,
          actionName: `Persistent ${pType}`,
          headline: recovered ? `${unit.name} Shook Off Persistent ${pType}!` : `Persistent ${pType} Burned ${unit.name}`,
          highlightValue: `-${pdmg} HP`,
          detail: `Took ${pdmg} ${pType} damage · Recovery flat check ${flat} vs DC 15 → ${recovered ? 'Stopped!' : 'Continues.'}`,
          tone: 'hit',
        });
        pushLog({
          actorName: unit.name,
          side: unit.side,
          action: 'Persistent Damage',
          detail: `Took ${pdmg} ${pType} damage. Recovery flat check ${flat} vs DC 15 → ${recovered ? 'Stopped!' : 'Continues.'}`,
        });
      }
    }

    // Auto-dismiss any Summoned Minion that was NOT Sustained this turn!
    const unsustainedSummons = combatants.filter(
      (c) => c.masterCombatantId === turnOwner.id && c.isSummoned && !c.defeated && !c.sustainedThisTurn
    );
    for (const sum of unsustainedSummons) {
      pushLog({
        actorName: sum.name,
        side: 'system',
        action: 'Summon Expired',
        detail: `${turnOwner.name} did not Sustain ${sum.name} this turn — it vanished back to its home plane.`,
      });
    }
    const unsustainedIds = new Set(unsustainedSummons.map((s) => s.id));
    const endingUnitIds = new Set(endingUnits.map((u) => u.id));

    // Advance to next non-defeated PRIMARY combatant (Minions/Companions/Eidolons never get separate turns!)
    let nextIdx = turnIndex;
    let wrapped = false;
    for (let step = 1; step <= combatants.length; step++) {
      const candidateIdx = (turnIndex + step) % combatants.length;
      if (candidateIdx <= turnIndex) wrapped = true;
      const cand = combatants[candidateIdx];
      if (!cand.defeated && !cand.masterCombatantId) {
        nextIdx = candidateIdx;
        break;
      }
    }

    if (wrapped) setRound((r) => r + 1);

    const nextActor = combatants[nextIdx];
    if (!nextActor) return;
    // Regain actions: 3 (+1 quickened), minus stunned (which overrides slowed) or slowed.
    const slowed = getConditionValue(nextActor, 'Slowed');
    const stunned = getConditionValue(nextActor, 'Stunned');
    const quickened = hasCondition(nextActor, 'Quickened') ? 1 : 0;
    const regain = 3 + quickened;
    const helpless = cannotAct(nextActor);
    const lostToStun = Math.min(regain, stunned);
    const baseActions = helpless ? 0 : Math.max(0, regain - Math.max(lostToStun, stunned > 0 ? 0 : slowed));
    const nextLinkedIds = combatants.filter((c) => c.masterCombatantId === nextActor.id).map((c) => c.id);

    if (!helpless) {
      const behaviour = (['Confused', 'Controlled', 'Fleeing', 'Fascinated'] as ConditionName[]).filter((n) =>
        hasCondition(nextActor, n)
      );
      if (behaviour.length > 0) {
        pushLog({
          actorName: nextActor.name,
          side: 'system',
          action: behaviour.join(', '),
          detail: behaviour
            .map((n) =>
              n === 'Confused'
                ? 'Confused: can\'t use reactions; it Strikes or harms the nearest creature, friend or foe (DC 11 flat check when damaged to end it).'
                : n === 'Controlled'
                ? 'Controlled: the controller decides its actions.'
                : n === 'Fleeing'
                ? 'Fleeing: it must spend its actions moving away from the source of fear.'
                : 'Fascinated: −2 status to Perception and skill checks; no concentrate actions unrelated to the fascination.'
            )
            .join(' '),
        });
      }
    }

    setCombatants((prev) => {
      const mapped = prev.map((c, idx) => {
        let updated = c;

        // Expire unsustained summons
        if (unsustainedIds.has(c.id)) {
          updated = { ...updated, currentHp: 0, defeated: true, actionsRemaining: 0 };
        }

        // Frightened decreases by 1 at end of turn
        if (endingUnitIds.has(c.id)) {
          const fr = getConditionValue(updated, 'Frightened');
          if (fr > 0) {
            const nextCond =
              fr === 1
                ? removeCondition(updated.conditions, 'Frightened')
                : addOrUpdateCondition(updated.conditions, { name: 'Frightened', value: fr - 1 });
            updated = { ...updated, conditions: nextCond };
          }
        }

        // Start of nextActor's turn
        if (idx === nextIdx) {
          let conds = removeCondition(removeCondition(updated.conditions, 'Shield Raised'), 'Sure Strike');
          if (stunned > 0) {
            const left = stunned - lostToStun;
            conds = left > 0 ? addOrUpdateCondition(removeCondition(conds, 'Stunned'), { name: 'Stunned', value: left }) : removeCondition(conds, 'Stunned');
          }
          return {
            ...updated,
            actionsRemaining: baseActions,
            reactionAvailable: !helpless && !hasCondition(updated, 'Confused'),
            attacksThisTurn: 0,
            targetsAttackedThisTurn: [],
            // A prepared Aid that wasn't used lapses when your next turn starts.
            preparedAidForId: undefined,
            escapeLockedThisTurn: false,
            actTogetherUsedThisTurn: false,
            tandemBonusAction: false,
            conditions: conds,
          };
        }

        // Start of turn reset for nextActor's linked Companions, Eidolon & Summons
        if (updated.masterCombatantId === nextActor.id && !updated.defeated) {
          return {
            ...updated,
            actionsRemaining: 0,
            attacksThisTurn: 0,
            reactionAvailable: !cannotAct(updated),
            commandedThisTurn: false,
            matureFreeActionUsed: false,
            supportBenefitActive: false,
            sustainedThisTurn: false,
            tandemBonusAction: false,
            conditions: removeCondition(removeCondition(updated.conditions, 'Boosted'), 'Shield Raised'),
          };
        }

        return updated;
      });
      // Condition durations: count down those that end at the end of this turn, then those that end at the start of the next.
      const endTick = tickConditionDurations(mapped, [...endingUnitIds], 'end');
      const startTick = tickConditionDurations(endTick.combatants, [nextActor.id, ...nextLinkedIds], 'start');
      return startTick.combatants;
    });
    setTurnIndex(nextIdx);
  };

  /**
   * Dying Recovery Check or Hero Point Stabilize
   */
  const handleDyingRecovery = (spendHeroPoint: boolean) => {
    if (!activeCombatant || !hasCondition(activeCombatant, 'Dying')) return;
    if (spendHeroPoint && activeCombatant.heroPoints > 0) {
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? {
                ...c,
                heroPoints: 0,
                currentHp: 0,
                conditions: removeCondition(c.conditions, 'Dying'),
              }
            : c
        )
      );
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Heroic Recovery',
        detail: 'Spent remaining Hero Points to immediately stabilize (no Wounded increase)!',
      });
      handleEndTurn();
      return;
    }

    const dyingVal = getConditionValue(activeCombatant, 'Dying');
    const dc = stabilizationDC(activeCombatant) - 5;
    const nat = rollD20();
    const deg = evaluateDegreeOfSuccess(nat, nat, dc);
    const deathAt = Math.max(1, 4 - getConditionValue(activeCombatant, 'Doomed'));
    let newDying = dyingVal;
    if (deg === 'criticalSuccess') newDying = Math.max(0, dyingVal - 2);
    else if (deg === 'success') newDying = Math.max(0, dyingVal - 1);
    else if (deg === 'failure') newDying = Math.min(deathAt, dyingVal + 1);
    else newDying = Math.min(deathAt, dyingVal + 2);

    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id !== activeCombatant.id) return c;
        const nextCond =
          newDying === 0
            ? addOrUpdateCondition(removeCondition(c.conditions, 'Dying'), {
                name: 'Wounded',
                value: getConditionValue(c, 'Wounded') + 1,
              })
            : addOrUpdateCondition(removeCondition(c.conditions, 'Dying'), { name: 'Dying', value: newDying });
        return { ...c, conditions: nextCond, defeated: newDying >= deathAt };
      })
    );
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: 'Recovery Check',
      detail: `Flat check ${nat} vs DC ${dc} → ${degreeLabel(deg)} (Dying ${newDying}).`,
      degree: deg,
    });
    handleEndTurn();
  };

  /**
   * Resolve Pending PC Reaction (Shield Block / Champion's Reaction)
   */
  const handleResolveReaction = (accept: boolean) => {
    if (!pendingReaction) return;
    const pr = pendingReaction;
    setPendingReaction(null);

    const reactor = combatants.find((c) => c.id === pr.reactorId);
    const targetId = pr.allyProtectedId ?? pr.reactorId;
    let dmg = pr.incomingDamage ?? 0;

    if (accept && reactor) {
      if (pr.type === 'shield_block' && reactor.shield) {
        const hard = reactor.shield.hardness;
        const reduced = Math.max(0, dmg - hard);
        const shieldDmg = Math.max(0, dmg - hard);
        dmg = reduced;
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === reactor.id && c.shield
              ? {
                  ...c,
                  reactionAvailable: false,
                  shield: { ...c.shield, currentHp: Math.max(0, c.shield.currentHp - shieldDmg) },
                }
              : c
          )
        );
        spawnVfx(
          {
            kind: 'shield_ward',
            fromX: reactor.x,
            fromY: reactor.y,
            toX: reactor.x,
            toY: reactor.y,
            color: '#60A5FA',
            secondaryColor: '#DBEAFE',
          },
          820
        );
        showResultBanner({
          actorName: reactor.name,
          actionName: 'Shield Block ↺',
          headline: `Blocked ${hard} Damage!`,
          highlightValue: `-${dmg} HP`,
          detail: `Hardness ${hard} absorbed blow (${dmg} HP to self & shield).`,
          tone: 'buff',
        });
        pushLog({
          actorName: reactor.name,
          side: 'pc',
          action: 'Shield Block ↺',
          detail: `Hardness ${hard} absorbed damage (${dmg} HP to self & shield).`,
        });
      } else if (pr.type === 'champions_reaction') {
        // Each champion cause has its own reaction. Most give the ally resistance 2 + level.
        const cause = (reactor.championCause ?? 'justice').toLowerCase();
        const res = 2 + reactor.level;
        const protectedUnit = combatants.find((c) => c.id === targetId) ?? reactor;
        const foe = combatants.find((c) => c.id === pr.triggerActorId);
        let detail = '';
        let enfeebleFoe = false;
        if (cause.includes('redemption')) {
          // Glimpse of Redemption: the foe chooses — the ally is unharmed, or the ally gains resistance and the foe is Enfeebled 2 until the end of its turn.
          if (dmg - res > 0) {
            dmg = Math.max(0, dmg - res);
            enfeebleFoe = true;
            detail = `Glimpse of Redemption: ${foe?.name ?? 'the foe'} presses on — ${protectedUnit.name} resists ${res} and the foe is Enfeebled 2 until the end of its turn.`;
          } else {
            dmg = 0;
            detail = `Glimpse of Redemption: ${foe?.name ?? 'the foe'} relents — ${protectedUnit.name} takes no damage.`;
          }
        } else if (cause.includes('liberation')) {
          dmg = Math.max(0, dmg - res);
          detail = `Liberating Step: ${protectedUnit.name} resists ${res} damage and may Step as a free action (or attempt to Escape if grabbed, restrained or immobilized).`;
        } else if (cause.includes('justice') || cause === '') {
          dmg = Math.max(0, dmg - res);
          detail = `Retributive Strike: ${protectedUnit.name} resists ${res} damage.`;
        } else {
          dmg = Math.max(0, dmg - res);
          detail = `${reactor.championCause} reaction: ${protectedUnit.name} resists ${res} damage. Apply the rest of your cause's reaction by hand.`;
        }
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === reactor.id
              ? { ...c, reactionAvailable: false }
              : c.id === pr.triggerActorId && enfeebleFoe
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Enfeebled',
                    value: 2,
                    durationRounds: 1,
                    expiresOnId: c.id,
                    expiresAt: 'end',
                  }),
                }
              : c
          )
        );
        spawnVfx(
          {
            kind: 'shield_ward',
            fromX: reactor.x,
            fromY: reactor.y,
            toX: protectedUnit.x,
            toY: protectedUnit.y,
            color: '#F5C563',
            secondaryColor: '#FEF9C3',
          },
          840
        );
        showResultBanner({
          actorName: reactor.name,
          actionName: 'Champion’s Reaction ↺',
          headline: `Shielded ${protectedUnit.name}!`,
          highlightValue: `-${res} DMG`,
          detail,
          tone: 'buff',
        });
        pushLog({ actorName: reactor.name, side: 'pc', action: 'Champion’s Reaction ↺', detail });
        // Retributive Strike: Strike the foe if it's within reach.
        if ((cause.includes('justice') || cause === '') && foe && !foe.defeated) {
          const melee = reactor.weapons.find((w) => !w.isRanged);
          if (melee && getPf2eDistanceFt3D(reactor.x, reactor.y, reactor.zFt, foe.x, foe.y, foe.zFt) <= melee.reachFt) {
            window.setTimeout(() => {
              executeStrike(reactor, foe, melee, { actionCost: 0, mapIncrement: 0, mapOverride: 0, labelOverride: 'Retributive Strike' });
            }, 0);
          }
        }
      }
    }

    const attacker = combatants.find((c) => c.id === pr.triggerActorId);
    if (pr.attackSummary) {
      pushLog({
        actorName: attacker?.name ?? 'Enemy',
        side: attacker?.side ?? 'enemy',
        action: 'Strike',
        detail: pr.attackSummary,
        degree: pr.degree,
      });
    }

    if (dmg > 0) {
      playSfx(pr.isCrit ? 'crit' : 'hit');
      applyDamageToCombatant(targetId, dmg, pr.damageType ?? 'slashing', Boolean(pr.isCrit), attacker?.name ?? 'Enemy Strike', { precision: Math.min(dmg, pr.precisionDamage ?? 0) });
    } else if (accept) {
      playSfx('shieldBlock');
    }
  };

  /**
   * Safety auto-advance if the current turn owner becomes defeated mid-turn
   */
  useEffect(() => {
    if (battleOutcome !== 'active' || pendingReaction || pendingHeroReroll) return;
    if (!turnOwner || !turnOwner.defeated) return;
    const timer = setTimeout(() => {
      handleEndTurn();
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnOwner?.id, turnOwner?.defeated, battleOutcome, pendingReaction, pendingHeroReroll]);

  /**
   * Automated Enemy AI Turn Step
   */
  useEffect(() => {
    if (battleOutcome !== 'active' || pendingReaction || pendingHeroReroll) return;
    if (!activeCombatant || activeCombatant.side !== 'enemy' || activeCombatant.defeated) return;

    const delayMs = enemyStepDelayRef.current;
    enemyStepDelayRef.current = 620;

    const timer = setTimeout(() => {
      if (activeCombatant.actionsRemaining >= 2 && !cannotAct(activeCombatant) && !hasCondition(activeCombatant,'Restrained') &&
          !hasCondition(activeCombatant,'Grabbed') && activeCombatant.conditions.some(c => c.name === 'Dirty Trick' && c.durationRounds === undefined)) {
        spendActions(activeCombatant.id,1);
        setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:removeCondition(c.conditions,'Dirty Trick')}:c));
        pushLog({actorName:activeCombatant.name,side:'enemy',action:'Interact (1◆)',detail:'Removed the Dirty Trick impediment.'});
        return;
      }
      // An affected, language-capable foe can choose a one-action retort.
      // Prefer it for severe penalties when there are still two actions to use.
      const mot = activeCombatant.conditions.find(c => c.name === 'Bon Mot' && c.sourceId && c.sourceId !== 'bon-mot:self' && (c.value ?? 2) >= 3);
      const speaker = mot && combatants.find(c => c.id === mot.sourceId && !c.defeated);
      if (mot?.sourceId && speaker && activeCombatant.actionsRemaining >= 2 &&
          activeCombatant.languages?.length && bonMotEligible(activeCombatant, speaker)) {
        spendActions(activeCombatant.id,1);
        setCombatants(prev => prev.map(c => c.id === activeCombatant.id ? retort(c,mot.sourceId!) : c));
        pushLog({actorName:activeCombatant.name,side:'enemy',action:'Retort (1◆)',detail:'Ends the severe Bon Mot penalty.'});
        return;
      }
      const decision = decideEnemyAction(activeCombatant, combatants, encounter, tileMap);
      if (decision.type === 'end') {
        handleEndTurn();
        return;
      }
      if (decision.type === 'stand') {
        spendActions(activeCombatant.id, 1);
        setCombatants((prev) =>
          prev.map((c) => (c.id === activeCombatant.id ? { ...c, conditions: removeCondition(c.conditions, 'Prone') } : c))
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'STOOD UP', 'info');
        pushLog({ actorName: activeCombatant.name, side: 'enemy', action: 'Stand', detail: 'Stood up from Prone.' });
        return;
      }
      if (decision.type === 'regrip') {
        spendActions(activeCombatant.id, 1);
        setCombatants((prev) =>
          prev.map((c) => (c.id === activeCombatant.id ? { ...c, conditions: removeCondition(c.conditions, 'Disarmed') } : c))
        );
        playSfx('click');
        spawnFloat(activeCombatant.x, activeCombatant.y, 'REGRIP', 'info');
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: 'Interact (Regrip)',
          detail: 'Spent 1◆ to adjust weapon grip and clear Disarmed.',
        });
        return;
      }
      if (decision.type === 'escape') {
        const grappler = combatants
          .filter((c) => c.side === 'pc' && !c.defeated && !hasCondition(c, 'Dying'))
          .sort(
            (a, b) =>
              getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, a.x, a.y, a.zFt) -
              getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, b.x, b.y, b.zFt)
          )[0];
        const escapeDc = grappler ? 10 + (grappler.skills.athletics ?? grappler.level + 5) : 16;
        const mapPen = computeMAP(activeCombatant.attacksThisTurn, ['Agile']);
        const bestMod = Math.max(activeCombatant.skills.athletics ?? 0, activeCombatant.skills.acrobatics ?? 0) + mapPen;
        spendActions(activeCombatant.id, 1, 1);
        const nat = rollD20();
        const total = nat + bestMod;
        const deg = evaluateDegreeOfSuccess(nat, total, escapeDc);
        const freed = deg === 'success' || deg === 'criticalSuccess';
        playSfx(freed ? 'hit' : 'miss');
        if (freed) {
          setCombatants((prev) =>
            prev.map((c) =>
              c.id === activeCombatant.id
                ? {
                    ...c,
                    conditions: removeCondition(
                      removeCondition(removeCondition(c.conditions, 'Grabbed'), 'Restrained'),
                      'Immobilized'
                    ),
                  }
                : c
            )
          );
          spawnFloat(activeCombatant.x, activeCombatant.y, 'ESCAPED', 'condition');
        } else if (deg === 'criticalFailure') {
          setCombatants((prev) =>
            prev.map((c) => (c.id === activeCombatant.id ? { ...c, escapeLockedThisTurn: true } : c))
          );
          spawnFloat(activeCombatant.x, activeCombatant.y, 'STILL HELD', 'miss');
        } else {
          spawnFloat(activeCombatant.x, activeCombatant.y, 'STILL HELD', 'miss');
        }
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: 'Escape (1◆)',
          detail: `Rolled ${total} vs Athletics DC ${escapeDc} → ${degreeLabel(deg)}.`,
          degree: deg,
        });
        return;
      }
      if (decision.type === 'reload' && decision.weapon) {
        const reloadCost = Math.max(1, decision.weapon.reload);
        spendActions(activeCombatant.id, reloadCost);
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? {
                  ...c,
                  weapons: c.weapons.map((w) => (w.id === decision.weapon!.id ? { ...w, loaded: true } : w)),
                }
              : c
          )
        );
        playSfx('click');
        spawnFloat(activeCombatant.x, activeCombatant.y, 'RELOAD', 'info');
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: `Reload (${reloadCost}◆)`,
          detail: `Reloaded ${decision.weapon.name}.`,
        });
        return;
      }
      if (decision.type === 'move' && decision.destX !== undefined && decision.destY !== undefined) {
        const nz = getTileElevationFt(decision.destX, decision.destY, tileMap);
        const movedDistFt = getPf2eDistanceFt3D(
          activeCombatant.x,
          activeCombatant.y,
          activeCombatant.zFt,
          decision.destX,
          decision.destY,
          nz
        );
        const slideMs = triggerUnitSlide(
          [activeCombatant.id],
          activeCombatant.x,
          activeCombatant.y,
          decision.destX,
          decision.destY,
          'enemy'
        );
        enemyStepDelayRef.current = slideMs + 260;
        spendActions(activeCombatant.id, 1);
        triggerReactiveStrikes(activeCombatant, activeCombatant, 'movement');
        setCombatants((prev) => {
          const moved = prev.map((c) =>
            c.id === activeCombatant.id ? { ...c, x: decision.destX!, y: decision.destY!, zFt: nz } : c
          );
          if (movedDistFt <= 0) return moved;
          return updateCombatantsWithEnemyIntel(moved, activeCombatant.id, (intel) => ({
            ...intel,
            observedSpeedFt: Math.max(intel.observedSpeedFt ?? 0, movedDistFt),
          }));
        });
        playSfx('move');
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: 'Stride',
          detail: `Moved ${movedDistFt} ft to (${decision.destX}, ${decision.destY}) at ${nz >= 0 ? `+${nz}` : nz} ft.`,
        });
        return;
      }
      if (decision.type === 'strike' && decision.targetId && decision.weapon) {
        const target = combatants.find((c) => c.id === decision.targetId);
        if (target) {
          enemyStepDelayRef.current = 880;
          const acted = executeStrike(activeCombatant, target, decision.weapon);
          if (acted) return;
        }
      }
      if (decision.type === 'ability' && decision.abilityIndex !== undefined) {
        const ab = activeCombatant.abilities?.[decision.abilityIndex];
        if (ab) {
          const cost = typeof ab.actions === 'number' ? ab.actions : 2;
          enemyStepDelayRef.current = 940;
          spendActions(activeCombatant.id, cost);
          setCombatants((prev) =>
            updateCombatantsWithEnemyIntel(prev, activeCombatant.id, (intel) => ({
              ...intel,
              observedAbilities: Array.from(new Set([...intel.observedAbilities, ab.name])),
            }))
          );
          if (ab.type === 'aoe') {
            const centerTarget = decision.targetId ? combatants.find((c) => c.id === decision.targetId) : null;
            const shape = ab.areaShape ?? ((ab.rangeFt ?? 0) > (ab.areaRadiusFt ?? 15) ? 'burst' : 'emanation');
            const radiusFt = ab.areaRadiusFt ?? 15;
            const aimPoint = centerTarget
              ? { x: centerTarget.x, y: centerTarget.y, zFt: centerTarget.zFt }
              : { x: activeCombatant.x, y: activeCombatant.y, zFt: activeCombatant.zFt };
            const origin =
              shape === 'burst' && centerTarget
                ? aimPoint
                : { x: activeCombatant.x, y: activeCombatant.y, zFt: activeCombatant.zFt };

            const affectedCells =
              shape === 'cone'
                ? getConeCells(activeCombatant.x, activeCombatant.y, aimPoint.x, aimPoint.y, radiusFt, encounter, tileMap)
                : shape === 'line'
                ? getLineCells(activeCombatant.x, activeCombatant.y, aimPoint.x, aimPoint.y, ab.rangeFt ?? 30, encounter, tileMap)
                : shape === 'emanation'
                ? getEmanationCells(activeCombatant.x, activeCombatant.y, radiusFt, encounter, tileMap, false)
                : getBurstCells(origin.x, origin.y, radiusFt, encounter, tileMap);

            const victims = combatants.filter(
              (c) => c.side === 'pc' && !c.defeated && affectedCells.has(tileKey(c.x, c.y))
            );
            const abCol = vfxColorForDamageType(ab.damageType ?? 'fire');
            spawnVfx(
              {
                kind: shape === 'cone' ? 'spell_cone' : shape === 'line' ? 'spell_line' : 'spell_burst',
                fromX: activeCombatant.x,
                fromY: activeCombatant.y,
                toX: shape === 'cone' || shape === 'line' ? aimPoint.x : origin.x,
                toY: shape === 'cone' || shape === 'line' ? aimPoint.y : origin.y,
                color: abCol.primary,
                secondaryColor: abCol.secondary,
                radiusFt,
              },
              880
            );
            focusActionAndReturn(
              [{ x: activeCombatant.x, y: activeCombatant.y }, { x: origin.x, y: origin.y }, ...victims.map((v) => ({ x: v.x, y: v.y }))],
              1050
            );

            // PF2e Summoner RAW: If Summoner & Eidolon are both caught in an AoE, both roll saves and their Shared HP pool takes ONLY the worse damage once!
            const poolResults = new Map<string, { targetId: string; dmg: number; isCritFail: boolean; notes: string[] }>();
            const persistentVictimIds: string[] = [];
            for (const pc of victims) {
              const saveMod = getEffectiveSave(pc, ab.saveType ?? 'reflex');
              const nat = rollD20();
              const deg = evaluateDegreeOfSuccess(nat, nat + saveMod, ab.dc ?? 17);
              const base = rollFormula(ab.damageFormula ?? '2d6').total;
              const dmg = deg === 'criticalSuccess' ? 0 : deg === 'success' ? Math.floor(base / 2) : deg === 'criticalFailure' ? base * 2 : base;
              if (ab.persistentDamage && (deg === 'failure' || deg === 'criticalFailure')) {
                persistentVictimIds.push(pc.id);
              }
              const poolKey =
                pc.companionKind === 'eidolon' && pc.masterCombatantId
                  ? pc.masterCombatantId
                  : combatants.some((x) => x.masterCombatantId === pc.id && x.companionKind === 'eidolon')
                  ? pc.id
                  : pc.id;
              const prevRes = poolResults.get(poolKey);
              if (!prevRes) {
                poolResults.set(poolKey, {
                  targetId: pc.id,
                  dmg,
                  isCritFail: deg === 'criticalFailure',
                  notes: [`${pc.name} ${degreeLabel(deg)} (${dmg})`],
                });
              } else {
                prevRes.notes.push(`${pc.name} ${degreeLabel(deg)} (${dmg} — Shared HP takes worse once)`);
                if (dmg > prevRes.dmg) {
                  prevRes.dmg = dmg;
                  prevRes.isCritFail = deg === 'criticalFailure';
                }
              }
            }
            const parts: string[] = [];
            let maxDmg = 0;
            for (const res of poolResults.values()) {
              if (res.dmg > 0) {
                maxDmg = Math.max(maxDmg, res.dmg);
                applyDamageToCombatant(res.targetId, res.dmg, ab.damageType ?? 'fire', res.isCritFail, ab.name);
              }
              parts.push(res.notes.join(' / '));
            }
            if (ab.persistentDamage && persistentVictimIds.length > 0) {
              const pIds = new Set(persistentVictimIds);
              setCombatants((prev) =>
                prev.map((c) =>
                  pIds.has(c.id)
                    ? {
                        ...c,
                        conditions: addOrUpdateCondition(c.conditions, {
                          name: 'Persistent Damage',
                          damageFormula: ab.persistentDamage!.formula,
                          damageType: ab.persistentDamage!.type,
                        }),
                      }
                    : c
                )
              );
              victims
                .filter((v) => pIds.has(v.id))
                .forEach((v) =>
                  spawnFloat(v.x, v.y, `+${ab.persistentDamage!.formula} ${ab.persistentDamage!.type.toUpperCase()}`, 'condition')
                );
            }
            playSfx('hit');
            showResultBanner({
              actorName: activeCombatant.name,
              actionName: ab.name,
              headline: `${ab.name} Caught ${victims.length} Hero${victims.length === 1 ? '' : 'es'}!`,
              highlightValue: maxDmg > 0 ? `Up to -${maxDmg}` : `DC ${ab.dc ?? 16}`,
              detail: parts.join(' · ') || 'No targets caught.',
              tone: 'hit',
            });
            pushLog({ actorName: activeCombatant.name, side: 'enemy', action: ab.name, detail: parts.join(' · ') });
            return;
          }
          if (ab.type === 'debuff' && decision.targetId && ab.conditionApplied) {
            const pc = combatants.find((c) => c.id === decision.targetId);
            if (pc) {
              const saveMod = getEffectiveSave(pc, ab.saveType ?? 'will');
              const nat = rollD20();
              const deg = evaluateDegreeOfSuccess(nat, nat + saveMod, ab.dc ?? 16);
              const failed = deg === 'failure' || deg === 'criticalFailure';
              spawnVfx(
                {
                  kind: 'debuff_pulse',
                  fromX: activeCombatant.x,
                  fromY: activeCombatant.y,
                  toX: pc.x,
                  toY: pc.y,
                  color: failed ? '#C084FC' : '#94A3B8',
                },
                760
              );
              focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: pc.x, y: pc.y }], 900);
              if (failed) {
                setCombatants((prev) =>
                  prev.map((c) =>
                    c.id === pc.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { ...ab.conditionApplied!, sourceId:activeCombatant.id, sourceLevel:activeCombatant.level, sourceDC:ab.dc??16 }, c.hasBravery) } : c
                  )
                );
                spawnFloat(
                  pc.x,
                  pc.y,
                  `${ab.conditionApplied.name.toUpperCase()}${ab.conditionApplied.value ? ` ${ab.conditionApplied.value}` : ''}`,
                  'condition'
                );
              } else {
                spawnFloat(pc.x, pc.y, 'RESISTED', 'miss');
              }
              showResultBanner({
                actorName: activeCombatant.name,
                actionName: ab.name,
                headline: failed
                  ? `${pc.name} Afflicted: ${ab.conditionApplied.name}${ab.conditionApplied.value ? ` ${ab.conditionApplied.value}` : ''}`
                  : `${pc.name} Resisted ${ab.name}`,
                highlightValue: `${nat + saveMod} vs DC ${ab.dc ?? 16}`,
                detail: `${pc.name} ${ab.saveType ?? 'Will'} save → ${degreeLabel(deg)}.`,
                tone: failed ? 'debuff' : 'miss',
                degree: deg,
              });
              pushLog({
                actorName: activeCombatant.name,
                side: 'enemy',
                action: ab.name,
                detail: `${pc.name} ${ab.saveType ?? 'Will'} ${nat + saveMod} vs DC ${ab.dc ?? 16} → ${degreeLabel(deg)}.`,
                degree: deg,
              });
              return;
            }
          }
        }
      }
      handleEndTurn();
    }, delayMs);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCombatant, combatants, battleOutcome, pendingReaction, pendingHeroReroll]);

  /**
   * Inline GM Adjudication Drawer Apply
   */
  const handleApplyAdjudication = () => {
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
    const survivingHp: Record<string, number> = {};
    const spellcastersByPc: Record<string, SpellcasterProfile[]> = {};
    const focusByPc: Record<string, number> = {};
    const dailyByPc: Record<string, DailyResources> = {};
    const heroPointsByPc: Record<string, number> = {};
    const conditionsByPc: Record<string, ConditionInstance[]> = {};
    const battleMedicineImmunity: Record<string, string[]> = {};
    const battleMedicineImmunityUntil: Record<string, Record<string, number>> = {};
    const battleMedicineOverrideUntil: Record<string, number> = {};
    const shieldHpByPc: Record<string, number> = {};
    const LASTING_CONDITIONS: ConditionName[] = ['Wounded', 'Doomed', 'Drained', 'Fatigued'];
    for (const c of combatants) {
      if (c.side === 'pc' && c.sourceCharacterId && !c.masterCombatantId) {
        survivingHp[c.sourceCharacterId] = Math.max(1, c.currentHp);
        if (c.spellcasters) spellcastersByPc[c.sourceCharacterId] = c.spellcasters;
        if (typeof c.focusPointsCurrent === 'number') focusByPc[c.sourceCharacterId] = c.focusPointsCurrent;
        if (c.daily) dailyByPc[c.sourceCharacterId] = c.daily;
        heroPointsByPc[c.sourceCharacterId] = Math.max(0, Math.min(3, c.heroPoints ?? 0));
        conditionsByPc[c.sourceCharacterId] = c.conditions
          .filter((cond) => LASTING_CONDITIONS.includes(cond.name))
          .map((cond) => ({ name: cond.name, value: cond.value }));
        battleMedicineImmunity[c.sourceCharacterId] = [];
        battleMedicineImmunityUntil[c.sourceCharacterId] = {};
        if (c.battleMedicineOverrideUntil !== undefined) battleMedicineOverrideUntil[c.sourceCharacterId] = c.battleMedicineOverrideUntil;
        if (c.shield) shieldHpByPc[c.sourceCharacterId] = c.shield.currentHp;
      }
    }
    // Battle Medicine immunity is tracked on the medic by combat id; map it back to sheet ids per patient.
    for (const medic of combatants) {
      if (medic.side !== 'pc' || !medic.sourceCharacterId) continue;
      for (const patientId of medic.battleMedicineUsedOn ?? []) {
        const patient = combatants.find((x) => x.id === patientId);
        if (!patient?.sourceCharacterId || !battleMedicineImmunity[patient.sourceCharacterId]) continue;
        const until = medic.battleMedicineUntil?.[patientId];
        if (until !== undefined) battleMedicineImmunityUntil[patient.sourceCharacterId][medic.sourceCharacterId] = until;
        if (!battleMedicineImmunity[patient.sourceCharacterId].includes(medic.sourceCharacterId)) {
          battleMedicineImmunity[patient.sourceCharacterId].push(medic.sourceCharacterId);
        }
      }
    }
    onComplete({
      heroPointsByPc,
      conditionsByPc,
      battleMedicineImmunity,
      battleMedicineImmunityUntil,
      battleMedicineOverrideUntil,
      shieldHpByPc,
      spellcastersByPc,
      focusByPc,
      dailyByPc,
      victory: battleOutcome === 'victory',
      rounds: round,
      survivingHp,
      consumablesUsedByPc,
      adjudicationNotes,
      summary: `${encounter.title} concluded in ${round} rounds (${battleOutcome === 'victory' ? 'Victory' : 'Retreat'}).`,
    });
  };

  // Multi-touch pinch-to-zoom & single-pointer drag-to-pan handlers
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    cancelCameraAnimation(true);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2 && viewportRef.current) {
      const pts = Array.from(activePointersRef.current.values()) as Array<{ x: number; y: number }>;
      const rect = viewportRef.current.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      pinchStateRef.current = {
        initialDist: dist,
        initialTilePx: tilePxRef.current,
        mapWorldX: (midX - panRef.current.x) / tilePxRef.current,
        mapWorldY: (midY - panRef.current.y) / tilePxRef.current,
      };
      dragStateRef.current.active = false;
      dragStateRef.current.moved = true;
      return;
    }

    if (activePointersRef.current.size === 1) {
      dragStateRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origX: panRef.current.x,
        origY: panRef.current.y,
        moved: false,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size >= 2 && pinchStateRef.current && viewportRef.current) {
      const pts = Array.from(activePointersRef.current.values()) as Array<{ x: number; y: number }>;
      const rect = viewportRef.current.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const nextTilePx = Math.max(
        MIN_TILE_PX,
        Math.min(MAX_TILE_PX, pinchStateRef.current.initialTilePx * (dist / pinchStateRef.current.initialDist))
      );
      const nextPanX = midX - pinchStateRef.current.mapWorldX * nextTilePx;
      const nextPanY = midY - pinchStateRef.current.mapWorldY * nextTilePx;
      const roundedSize = Math.round(nextTilePx * 10) / 10;
      setTilePx(roundedSize);
      setPan(clampPan(nextPanX, nextPanY, roundedSize));
      dragStateRef.current.moved = true;
      return;
    }

    if (!dragStateRef.current.active) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    if (Math.hypot(dx, dy) > 6) dragStateRef.current.moved = true;
    if (!dragStateRef.current.moved) return;
    setPan(clampPan(dragStateRef.current.origX + dx, dragStateRef.current.origY + dy, tilePxRef.current));
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);

    if (activePointersRef.current.size < 2) {
      pinchStateRef.current = null;
    }

    if (activePointersRef.current.size === 1) {
      const remaining = Array.from(activePointersRef.current.values())[0] as { x: number; y: number };
      dragStateRef.current = {
        active: true,
        startX: remaining.x,
        startY: remaining.y,
        origX: panRef.current.x,
        origY: panRef.current.y,
        moved: true,
      };
      return;
    }

    dragStateRef.current.active = false;
    setTimeout(() => {
      dragStateRef.current.moved = false;
    }, 45);
  };

  const castOptions: CastOption[] = activeCombatant && activeCombatant.side === 'pc' ? buildCastOptions(activeCombatant) : [];
  const activeFeats = (activeCombatant?.feats ?? []).filter(
    (f) => f.combatActionKey && !['reactive_strike', 'shield_block', 'nimble_dodge', 'champions_reaction'].includes(f.combatActionKey)
  );
  const pinKey = activeCombatant?.sourceCharacterId ?? activeCombatant?.name ?? '';
  const pinnedSet = new Set(pinnedActions[pinKey] ?? []);
  const togglePin = (name: string) => {
    setPinnedActions((prev) => {
      const list = prev[pinKey] ?? [];
      const next = { ...prev, [pinKey]: list.includes(name) ? list.filter((n) => n !== name) : [...list, name] };
      savePinnedActions(next);
      return next;
    });
  };
  const actionCostOf = (a: unknown) => (typeof a === 'number' ? a : a === 'reaction' || a === 'free' ? 0 : 2);
  const visibleFeats = activeFeats
    .filter((f) =>
      matchesActionQuery(
        {
          name: f.name,
          actions: f.customRule?.actions ?? f.actions,
          text: `${f.summary} ${f.rulesText ?? ''}`,
          traits: f.traits,
          usable: activeActionsRemaining >= actionCostOf(f.customRule?.actions ?? f.actions),
        },
        actionQuery
      )
    )
    .sort((a, b) => Number(pinnedSet.has(`feat:${b.name}`)) - Number(pinnedSet.has(`feat:${a.name}`)));
  const castRankKey = (o: CastOption) => (o.kind === 'cantrip' ? 0 : o.kind === 'focus' ? -1 : o.defaultRank ?? o.spell.rank);
  const spellRanksPresent = Array.from(new Set(castOptions.map(castRankKey))).sort((a, b) => (a < 0 ? 99 : a) - (b < 0 ? 99 : b));
  const visibleCasts = castOptions
    .filter((o) =>
      matchesActionQuery(
        {
          name: o.spell.name,
          actions: o.spell.actions,
          text: o.spell.description,
          usable: o.usable && activeActionsRemaining >= (typeof o.spell.actions === 'number' ? o.spell.actions : 1),
          rank: castRankKey(o),
        },
        actionQuery
      )
    )
    .sort(
      (a, b) =>
        Number(pinnedSet.has(`spell:${b.spell.name}`)) - Number(pinnedSet.has(`spell:${a.spell.name}`)) ||
        Number(b.usable) - Number(a.usable) ||
        castRankKey(b) - castRankKey(a) ||
        a.spell.name.localeCompare(b.spell.name)
    );

  const cycleMapLayerMode = () => {
    setMapLayerMode((prev) =>
      prev === 'art_rules' ? 'rules_high' : prev === 'rules_high' ? 'clean_art' : 'art_rules'
    );
  };

  const inspectTileDetail = (x: number, y: number) => {
    const tile = tileMap.get(tileKey(x, y));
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
      rulesList.push(`Hazard: Reflex DC ${tile?.hazardDC ?? getLevelDC(encounterLevel)} (${tile?.hazardDamage ?? '1d8'} damage).`);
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

  const movementActions: Array<{
    mode: 'stride' | 'step' | 'sneak' | 'tumble' | 'climb' | 'fly' | 'crawl' | 'leap' | 'quick_long_jump' | 'quick_high_jump';
    label: string;
    shortDesc: string;
    rules: string;
  }> = [
    { mode:'leap',label:'Leap',shortDesc:activeCombatant?`${leapLimits(activeCombatant).horizontal} ft / ${leapLimits(activeCombatant).vertical} ft up`:'Short jump',rules:'One-action direct Leap, no Athletics check. Powerful Leap increases horizontal and vertical reach. Select an unobstructed landing.' },
    { mode:'quick_long_jump',label:'Quick Long Jump',shortDesc:'Athletics DC 15',rules:'Quick Jump removes the initial Stride. Roll Athletics; successful jump distance equals the result rounded down to 5 feet, capped by Speed. Failure falls back to normal Leap; critical failure also lands prone.' },
    { mode:'quick_high_jump',label:'Quick High Jump',shortDesc:'Athletics DC 30',rules:'Quick Jump removes the initial Stride. Success permits a 5-foot vertical jump, critical success 8 feet. Failure permits a normal Leap; critical failure falls prone.' },
    {
      mode: 'crawl',
      label: 'Crawl',
      shortDesc: `${activeCombatant ? crawlDistance(activeCombatant) : 5} ft`,
      rules: 'Move while prone without standing. Normally 5 feet; Nimble Crawl permits half Speed at expert Acrobatics or full Speed at master.',
    },
    {
      mode: 'stride',
      label: 'Stride',
      shortDesc: `${activeCombatant?.speedFt ?? 25} ft`,
      rules: `Move up to your Speed (${activeCombatant?.speedFt ?? 25} ft). Difficult terrain and +2.5 ft step-ups cost 10 ft per square. Triggers Reactive Strike if leaving a threatened square.`,
    },
    {
      mode: 'step',
      label: 'Step',
      shortDesc: '5 ft Safe',
      rules: 'Carefully move 5 feet into an open square without triggering reactions such as Reactive Strike. Cannot Step into difficult terrain.',
    },
    {
      mode: 'sneak',
      label: 'Sneak',
      shortDesc: 'Half Speed',
      rules: 'Move up to half Speed and attempt a secret Stealth check against foes you were already hidden from. End in cover or concealment to remain unseen.',
    },
    {
      mode: 'tumble',
      label: 'Tumble',
      shortDesc: 'Acrobatics',
      rules: 'Stride up to your Speed and attempt an Acrobatics check vs an enemy’s Reflex DC to move through their space. On a failure, movement ends and triggers reactions.',
    },
    {
      mode: 'climb',
      label: 'Climb',
      shortDesc: activeCombatant ? `${climbDistance(activeCombatant,'success')}/${climbDistance(activeCombatant,'criticalSuccess')} ft` : 'Athletics',
      rules: 'Climb an adjacent represented ledge using Athletics. The distance depends on the degree of success. Normally requires both hands free; Combat Climber requires one.',
    },
    {
      mode: 'fly',
      label: 'Fly',
      shortDesc: 'Ignore floor',
      rules: 'Move through the air ignoring ground difficult terrain, hazards, and elevation step-ups.',
    },
  ];

  const tacticalSkillInfos: Record<
    'recall' | 'hide' | 'seek' | 'demoralize' | 'trip' | 'shove' | 'grapple' | 'disarm' | 'reposition' | 'feint' | 'escape' | 'aid' | 'take_cover' | 'regrip',
    { title: string; subtitle: string; body: string }
  > = {
    recall: {
      title: 'Recall Knowledge (1◆)',
      subtitle: 'Secret Check · PFS Organized Play Rules',
      body: 'Choose a specific question (Lowest/Highest Save, Weaknesses, Resistances/Immunities, Special Abilities, Armor/AC, Attacks, or Speed/Senses) and roll a secret Knowledge or Lore check (-2 Unspecific / -5 Specific Lore). Critical Success answers 2 questions. Repeat checks escalate (+0 → +2 → +5 → +10); a failed PC cannot retry on the same foe.',
    },
    hide: {
      title: 'Hide (1◆)',
      subtitle: 'Secret Stealth vs Enemy Perception DC',
      body: 'Attempt to become Hidden while behind cover or concealed. Hidden targets require a DC 11 flat check to target and make foes Off-Guard against your next attack.',
    },
    seek: {
      title: 'Seek (1◆)',
      subtitle: 'Secret Perception Check',
      body: 'Scan within 15 feet for hidden or undetected foes. Success improves your own detection; critical success reveals them to you.',
    },
    demoralize: {
      title: 'Demoralize (1◆)',
      subtitle: 'Intimidation vs Target Will DC (30 ft)',
      body: 'Success: Target becomes Frightened 1 (-1 status penalty to all checks & AC). Critical Success: Frightened 2. Target becomes temporarily immune to your Demoralize for 10 minutes.',
    },
    trip: {
      title: 'Trip (1◆)',
      subtitle: 'Athletics vs Target Reflex DC (Attack · MAP)',
      body: 'Success: Target falls Prone (-2 circ attacks, Off-Guard, must spend 1◆ to Stand). Crit Success: +1d6 bludgeoning. Crit Failure: You fall Prone!',
    },
    shove: {
      title: 'Shove (1◆)',
      subtitle: 'Athletics vs Target Fortitude DC (Attack · MAP)',
      body: 'Push a foe 5 ft away (10 ft on Crit Success), triggering hazards or ledge falls. Crit Failure: You fall Prone!',
    },
    grapple: {
      title: 'Grapple (1◆)',
      subtitle: 'Athletics vs Target Fortitude DC (Attack · MAP)',
      body: 'Success: Grabbed. Crit Success: Restrained. Failure releases your existing hold; on Crit Failure the target can counter-grab or knock you prone (the app chooses counter-grab).',
    },
    reposition: {
      title: 'Reposition (1◆)', subtitle: 'Athletics vs Fortitude DC (Attack · MAP)', body: 'Success: move the target 5 ft (10 ft on critical success) within reach, through legal squares. Critical failure permits a counter-reposition.',
    },
    disarm: {
      title: 'Disarm (1◆)',
      subtitle: 'Athletics vs Target Reflex DC (Attack · MAP)',
      body: 'Remastered Disarm: Success inflicts Disarmed (-2 circ to weapon attacks until 1◆ Interact regrip, and +2 to further Disarms). Crit Success: the weapon is dropped and must be recovered. Crit Failure: You become Off-Guard!',
    },
    feint: {
      title: 'Feint (1◆)',
      subtitle: 'Deception vs Target Perception DC (Melee)',
      body: 'Success: Target is Off-Guard (-2 AC) against your next melee Strike. Crit Success: Off-Guard until end of next turn. Crit Failure: You become Off-Guard!',
    },
    escape: {
      title: 'Escape (1◆)',
      subtitle: 'Athletics or Acrobatics vs Grappler DC (Attack · MAP)',
      body: 'Break free of Grabbed, Restrained, or Immobilized. Crit Failure: You cannot attempt Escape again this turn.',
    },
    aid: {
      title: 'Aid Ally (1◆)',
      subtitle: 'Remastered DC 15 · Grants +1/+2/+3/+4 Circ',
      body: 'Roll against DC 15 to assist an ally’s next Strike or maneuver (+1 circumstance bonus on Success, +2/+3/+4 on Critical Success).',
    },
    take_cover: {
      title: 'Take Cover (1◆)',
      subtitle: 'Defensive Stance · +4 Circ AC',
      body: 'Press behind cover to gain Greater Cover (+4 circumstance bonus to AC) until you move or strike.',
    },
    regrip: {
      title: 'Interact · Regrip (1◆)',
      subtitle: 'Clears Disarmed (-2 Attack Penalty)',
      body: 'Adjust your grip on a loosened weapon to immediately remove the Disarmed condition.',
    },
  };

  return (
    <div className="combat-workspace gap-1.5 select-none">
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
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveReaction(true)}
                      className="px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                    >
                      {pendingReaction.type === 'shield_block' ? 'Shield Block' : 'Champion’s ↺'}
                    </button>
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
                    {pendingHeroReroll.previousTotal} (d20={pendingHeroReroll.previousNat}) and missed.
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
                      onClick={() => setPendingHeroReroll(null)}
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
                        scrollCastRef.current=null;
                        setPendingSpellCast(null);
                        setSpellHoverTile(null);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-[#F3F4F6] shrink-0 cursor-pointer"
                    >
                      <X className="w-3 h-3" /> Cancel
                    </button>
                  </div>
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
                            spellTargetingInfo.mode === 'ally'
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

              {pendingReposition && activeCombatant?.id === pendingReposition.actorId && (
                <div className="pointer-events-auto rounded-lg bg-[#0F1E18] border border-[#62C38E] px-3 py-1.5 flex items-center gap-2 text-xs">
                  <span>Reposition: tap a highlighted destination (up to {pendingReposition.distance} ft).</span>
                  <button type="button" onClick={() => setPendingReposition(null)} className="px-2 py-1 rounded bg-white/10">Finish without moving</button>
                </div>
              )}
              {/* Active Movement Mode Strip */}
              {!pendingSpellCast && moveMode !== 'none' && activeCombatant && (
                <div className="pointer-events-auto rounded-lg bg-[#0F1E18]/94 backdrop-blur-md border border-[#62C38E]/65 px-3 py-1.5 flex items-center gap-2.5 text-xs shadow-lg">
                  <Footprints className="w-3.5 h-3.5 text-[#62C38E] shrink-0" />
                  <span className="text-[#D1FAE5] font-medium">
                    Tap a green square to <strong className="capitalize">{moveMode.replace('_', ' ')}</strong>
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
                      } else if (terrain === 'hazard') {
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
                            {activeCombatant.reactionAvailable ? ' · ↺' : ''}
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
                          setPendingReposition(null);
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
                    {activeCombatant && ['move', 'feats', 'tactics'].includes(actionTab) && assuranceSkills(activeCombatant).length > 0 && (
                      <label className="flex items-center justify-between gap-2 text-xs text-[#B4BAC6]">
                        <span>Assurance</span>
                        <select className="bg-[#11141B] border border-white/15 rounded px-2 py-1.5" value={assuranceChoice[activeCombatant.id] ?? ''} onChange={e => setAssuranceChoice(prev => ({ ...prev, [activeCombatant.id]: (e.target.value || undefined) as SkillKey | undefined }))}>
                          <option value="">Roll normally</option>
                          {assuranceSkills(activeCombatant).map(skill => <option key={skill} value={skill}>{skill} · {assuranceTotal(activeCombatant, skill)}</option>)}
                        </select>
                      </label>
                    )}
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
                            {activeCombatant.weapons.map((w) => {
                              const atkInfo = getEffectiveAttackBonus(activeCombatant, w, selectedTarget);
                              const needsReload = w.reload > 0 && w.loaded === false;
                              const wLp = longPressProps(() =>
                                buildWeaponInspect(w, atkInfo.bonus, atkInfo.breakdown)
                              );
                              return (
                                <div key={w.id} className="flex gap-1.5">
                                  <button
                                    type="button"
                                    {...wLp}
                                    disabled={activeActionsRemaining < 1 || !selectedTarget || selectedTarget.side !== 'enemy' || needsReload}
                                    onClick={() => selectedTarget && executeStrike(activeCombatant, selectedTarget, w)}
                                    className="flex-1 text-left px-2.5 py-2 min-h-[44px] rounded-lg bg-[#11141B] hover:bg-white/5 disabled:opacity-45 border border-white/10 text-xs flex items-center justify-between gap-2 cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-semibold text-[#F3F4F6] truncate">{w.name} (1◆)</div>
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
                                  {needsReload && (
                                    <button
                                      type="button"
                                      disabled={activeActionsRemaining < 1}
                                      onClick={() => {
                                        spendActions(activeCombatant.id, 1);
                                        setCombatants((prev) =>
                                          prev.map((c) =>
                                            c.id === activeCombatant.id
                                              ? { ...c, weapons: c.weapons.map((wp) => (wp.id === w.id ? { ...wp, loaded: true } : wp)) }
                                              : c
                                          )
                                        );
                                        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Reload (1◆)', detail: `Reloaded ${w.name}.` });
                                      }}
                                      className="px-3 min-h-[44px] rounded-lg bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                                    >
                                      Reload
                                    </button>
                                  )}
                                </div>
                              );
                            })}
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
                                disabled={activeActionsRemaining < 1 || hasCondition(activeCombatant, 'Shield Raised')}
                                onClick={() => {
                                  spendActions(activeCombatant.id, 1);
                                  setCombatants((prev) =>
                                    prev.map((c) =>
                                      c.id === activeCombatant.id
                                        ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Shield Raised', durationRounds: 1, expiresAt: 'start' }) }
                                        : c
                                    )
                                  );
                                  pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Raise Shield (1◆)', detail: `+${activeCombatant.shield!.acBonus} circumstance AC.` });
                                }}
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
                            {movementActions.filter(m=>movementAllowedWhileProne(hasCondition(activeCombatant,'Prone'),m.mode)&&(!m.mode.startsWith('quick_')||quickJump(activeCombatant))).map((m) => (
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
                                disabled={activeActionsRemaining < 1}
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
                                disabled={activeActionsRemaining < 1}
                                onClick={() => {
                                  spendActions(activeCombatant.id, 1);
                                  setCombatants((prev) =>
                                    prev.map((c) => (c.id === activeCombatant.id ? { ...c, conditions: removeCondition(c.conditions, 'Prone') } : c))
                                  );
                                  triggerReactiveStrikes(activeCombatant,activeCombatant,'movement');
                                  pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Stand (1◆)', detail: 'Stood up from Prone.' });
                                }}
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
                              visibleCasts.map((opt) => {
                                const sp = opt.spell;
                                const isVar = sp.actions === 'variable';
                                const spLp = longPressProps(() => buildSpellInspect(sp));
                                const chosenRank = castRankChoice[opt.key] ?? opt.defaultRank ?? undefined;
                                const chosen = opt.ranks.find((r) => r.rank === chosenRank);
                                const canCast = opt.ranks.length ? (chosen?.free ?? 0) > 0 : opt.usable;
                                const badge =
                                  opt.kind === 'cantrip'
                                    ? 'C'
                                    : opt.kind === 'focus'
                                    ? 'Focus'
                                    : opt.kind === 'innate'
                                    ? 'Innate'
                                    : opt.kind === 'staff'
                                    ? `Staff${opt.staffCost ? ` · ${opt.staffCost} ch` : ''}`
                                    : opt.kind === 'prepared'
                                    ? `R${opt.defaultRank} · ${opt.remaining}/${opt.prepared} prep`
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
                                        {([1, 2, 3] as const).map((a) => (
                                          <button
                                            key={a}
                                            type="button"
                                            disabled={activeActionsRemaining < a || !canCast}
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
                                        disabled={activeActionsRemaining < (typeof sp.actions === 'number' ? sp.actions : 2) || !canCast}
                                        onClick={() => initiateSpellCast(opt, undefined, chosenRank)}
                                        className={`px-2.5 py-1.5 min-h-[34px] rounded text-[11px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-35 cursor-pointer ${
                                          isPending
                                            ? 'bg-[#F5C563] text-[#11141B]'
                                            : 'bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#E5B85C]'
                                        }`}
                                      >
                                        {isPending ? 'Target…' : `Cast ${sp.actions}◆`}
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
                            {selectedTarget?.side === 'enemy' && !selectedTarget.defeated && automaticKnowledgeOptions(activeCombatant,getRecallSkillOptions(activeCombatant,selectedTarget)).length > 0 && (
                              <button type="button" disabled={cannotAct(activeCombatant) || !automaticKnowledgeAvailable(automaticRecallRound[activeCombatant.id],round) || getRecallEscalationInfo(getEnemyKnowledge(selectedTarget)).exhausted || getEnemyKnowledge(selectedTarget).rkFailedPcIds.includes(activeCombatant.id)} onClick={() => {setAutomaticRecall(true);setRecallModalTargetId(selectedTarget.id);}} className="w-full rounded border border-white/10 p-2 text-xs disabled:opacity-40">Automatic Knowledge (free · once/round)</button>
                            )}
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
                                  { key: 'reposition', label: 'Reposition (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('reposition') },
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

                            {activeCombatant.feats?.some(f => f.name.trim().toLowerCase() === 'dirty trick') && (activeCombatant.skillRanks?.thievery ?? 0) >= 2 && (
                              <button type="button" disabled={activeActionsRemaining < 1 || selectedTarget?.side !== 'enemy'} onClick={handleDirtyTrick} className="w-full rounded border border-white/10 p-2 text-xs disabled:opacity-40">Dirty Trick (1◆)</button>
                            )}
                            {hasCondition(activeCombatant,'Dirty Trick') && <button type="button" disabled={activeActionsRemaining<1} onClick={handleClearDirtyTrick} className="w-full rounded border border-white/10 p-2 text-xs disabled:opacity-40">Clear impediment (1◆)</button>}
                            {activeCombatant.feats?.some(f => f.name.trim().toLowerCase() === 'bon mot') && (activeCombatant.skillRanks?.diplomacy ?? 0) >= 2 && (
                              <button type="button" disabled={activeActionsRemaining < 1 || selectedTarget?.side !== 'enemy'} onClick={handleBonMot} className="w-full rounded border border-white/10 p-2 text-xs disabled:opacity-40">Bon Mot (1◆)</button>
                            )}
                            {activeCombatant.conditions.some(c => c.name === 'Bon Mot' && c.sourceId && c.sourceId !== 'bon-mot:self') && (
                              <button type="button" disabled={activeActionsRemaining < 1} onClick={handleRetort} className="w-full rounded border border-white/10 p-2 text-xs disabled:opacity-40">Retort (1◆)</button>
                            )}
                            <button type="button" disabled={activeActionsRemaining < 1} onClick={handleCreateDiversion} className="w-full rounded border border-white/10 p-2 text-xs disabled:opacity-40" title="Deception vs each observer's Perception DC; repeat attempts increase DC by 4 for 1 minute.">Create a Diversion (1◆)</button>
                            {selectedTarget && selectedTarget.side !== 'enemy' && !selectedTarget.defeated && (
                              <div className="grid grid-cols-2 gap-1.5">
                                {hasCondition(selectedTarget, 'Dying') && <button type="button" disabled={activeActionsRemaining < 2} onClick={() => handleFirstAid('stabilize')} className="rounded border border-white/10 p-2 text-xs disabled:opacity-40">Stabilize (2◆)</button>}
                                {selectedTarget.conditions.some(isBleeding) && <button type="button" disabled={activeActionsRemaining < 2} onClick={() => handleFirstAid('bleeding')} className="rounded border border-white/10 p-2 text-xs disabled:opacity-40">Stop Bleeding (2◆)</button>}
                              </div>
                            )}
                            {selectedTarget?.side==='pc' && selectedTarget.id!==activeCombatant.id && !selectedTarget.defeated && activeCombatant.feats?.some(f=>f.name.trim().toLowerCase().replace(/’/g,"'")==="doctor's visitation") && (
                              <div className="grid grid-cols-2 gap-1.5">
                                <button type="button" disabled={activeActionsRemaining<1 || visitUsedRound[activeCombatant.id]===round} onClick={()=>startVisitation('medicine')} className="rounded border border-white/10 p-2 text-xs disabled:opacity-40">Visitation: heal (1◆)</button>
                                {hasCondition(selectedTarget,'Dying') && <button type="button" disabled={activeActionsRemaining<2 || visitUsedRound[activeCombatant.id]===round} onClick={()=>startVisitation('stabilize')} className="rounded border border-white/10 p-2 text-xs disabled:opacity-40">Visitation: stabilize (2◆)</button>}
                                {selectedTarget.conditions.some(isBleeding) && <button type="button" disabled={activeActionsRemaining<2 || visitUsedRound[activeCombatant.id]===round} onClick={()=>startVisitation('bleeding')} className="rounded border border-white/10 p-2 text-xs disabled:opacity-40">Visitation: stop bleed (2◆)</button>}
                              </div>
                            )}
                            {selectedTarget?.side==='pc' && !selectedTarget.defeated && treatableConditions(activeCombatant,selectedTarget).map((condition,i)=> {
                              const dcKnown=treatConditionDC(condition,combatants.find(c=>c.id===condition.sourceId))!==undefined;
                              return <div key={`treat-${condition.name}-${i}`} className="grid grid-cols-2 gap-1.5">
                                <button type="button" disabled={activeActionsRemaining<2 || !dcKnown} title={dcKnown?'Medicine vs originating effect DC':'Source DC unknown; GM adjudication required'} onClick={()=>performTreatCondition(activeCombatant,selectedTarget,condition)} className="rounded border border-white/10 p-2 text-xs disabled:opacity-40">Treat {condition.name} (2◆)</button>
                                {selectedTarget.id!==activeCombatant.id && activeCombatant.feats?.some(f=>f.name.trim().toLowerCase().replace(/’/g,"'")==="doctor's visitation") && <button type="button" disabled={activeActionsRemaining<2 || !dcKnown || visitUsedRound[activeCombatant.id]===round} onClick={()=>startVisitation('condition',condition)} className="rounded border border-white/10 p-2 text-xs disabled:opacity-40">Visitation: {condition.name} (2◆)</button>}
                              </div>;
                            })}
                            {/* Consumables */}
                            {activeCombatant.consumables && activeCombatant.consumables.some((i) => i.quantity > i.usedThisSession) && (
                              <div className="space-y-1">
                                <div className="text-[10px] font-semibold text-[#9CA3AF]">
                                  Supplies &amp; Consumables (scrolls use spell actions · hold to inspect)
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
                                        <span className="truncate">{item.name}{item.category==='scroll' ? (trickAttempts[`${activeCombatant.id}:${item.id}`]?.turn===`${round}:${turnOwner?.id}` && trickAttempts[`${activeCombatant.id}:${item.id}`]?.successful ? ' · Ready to activate' : ' · Activate/Trick') : ''}</span>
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
            automatic={automaticRecall}
            onCancel={() => setRecallModalTargetId(null)}
            onConfirm={handleConfirmRecallKnowledge}
          />
        );
      })()}
    </div>
  );
};
