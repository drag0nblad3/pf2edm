import React, { Component, ErrorInfo, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Clock,
  Coins,
  Feather,
  Compass,
  Copy,
  Heart,
  MessageSquare,
  Moon,
  Package,
  RotateCcw,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
} from 'lucide-react';
import {
  CampaignState,
  CharacterSheet,
  CompletedSessionRecord,
  ConsumableItem,
  CharacterNote,
  ConversationScene,
  DebriefScene,
  DialogueOption,
  DowntimeScene,
  ExplorationActivity,
  ExplorationScene,
  HubLead,
  HubScene,
  PerCharacterSessionDelta,
  SessionCompletionExtras,
  SessionModule,
  SkillKey,
  StoryChoiceRecord,
  StoryChoiceSpec,
  SpellcasterProfile,
  DailyResources,
  ConditionInstance,
} from '../types/pf2e';
import {
  FATIGUE_WARNING_MINUTES,
  RestClock,
  advanceMinutes,
  canTakeDailyRestNow,
  canTakeShortRestNow,
  formatClock,
  formatDuration,
  isFatiguedFromAwakeTime,
  logTreatWounds,
  newRestClock,
  nightlyRestHp,
  resolveNodeRestRules,
  takeDailyRest,
  takeShortRest,
  treatWoundsCooldown,
} from '../lib/restTracking';
import { buildCastOptions, refreshSlots, slotSummary } from '../lib/spellcasting';
import { planCastResources } from '../lib/rules/integration/spellCastResources';
import { commitHotspotResult, explorationLock, resolveExplorationCheck } from '../lib/campaignExploration';
import { ensureDailyResources, familiarFocusAvailable, refreshDailyResources, regainVials } from '../lib/dailyResources';
import { DailyPreparationsPanel, DailyPrepPatch } from './DailyPreparationsPanel';
import {
  applySubtierTemplate,
  templateForCreature,
  chooseMedicineTier,
  creatureXp,
  degreeLabel,
  evaluateDegreeOfSuccess,
  formatMod,
  formatSessionLevelLabel,
  getBestPcForSkill,
  getLevelDC,
  rollD20,
  rollFormula,
  rollSecretCheck,
  formatSecretRollText,
} from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import { InfluenceSubsystem } from './InfluenceSubsystem';
import { ChaseSubsystem } from './ChaseSubsystem';
import { InfiltrationSubsystem } from './InfiltrationSubsystem';
import { OptionalPuzzlePanel } from './OptionalPuzzlePanel';
import { CombatCompletionPayload, TacticalCombatBoard } from './TacticalCombatBoard';
import { ExplorationMapBoard } from './ExplorationMapBoard';
import { buildChatHandoffPacket } from '../lib/handoffPacket';
import { findNextRoadmapSessionInfo } from '../lib/roadmapSessionBuilder';
import { NPC_PORTRAITS } from '../data/initialCampaign';
import { matchLootToConsumable } from '../data/outfitterCatalog';
import { merchantStock, merchantEquipmentLoot, type MerchantOffer } from '../lib/merchantStock';
import { MerchantShop } from './MerchantShop';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { buildCharacterInspect, buildConsumableInspect, useInspect } from './InspectOverlay';
import { DM_DIM_CLASS, DM_DIM_TEXT_CLASS, DmOnly, DmTag, useDmMode } from '../lib/dmMode';
import {
  buildChoiceNote,
  buildChoiceRecord,
  choiceFlag,
  describeFlagGate,
  isChoiceDecided,
  meetsFlagGate,
  selectReflectionQuestion,
} from '../lib/storyChoices';
import { DowntimeSceneView, DowntimeProgress } from './DowntimeSceneView';
import { ChoiceChronicle } from './ChoiceChronicle';

interface XpLedgerEntry {
  id: string;
  label: string;
  xp: number;
  category: 'combat' | 'accomplishment' | 'discovery';
}

const STARTING_STIPEND_GP = 24;
const OUTFITTER_NODE_IDS = new Set([
  'node-arrival-absalom',
  'node-valsin-oath',
  'node-sparring-conv',
  'node-lodge-absalom-hub',
  'node-masters-influence',
  'node-teahouse-conv',
  'node-teahouse-influence',
  'node-apothecary',
  'node-docks-conv',
  'node-precipice-chase',
]);

interface ConvLogEntry {
  speaker: string;
  speakerRole?: string;
  npcId?: string;
  text: string;
  isSecret?: boolean;
  /** Raw secret roll + DC (DM Mode only) */
  gmDetail?: string;
  isNarrator?: boolean;
  isPc?: boolean;
  hubPrompt?: string;
}

const buildInitialConvLog = (node: ConversationScene): ConvLogEntry[] => {
  const entries: ConvLogEntry[] = [];
  if (node.introNarration?.trim()) {
    entries.push({ speaker: 'Scene', text: node.introNarration, isNarrator: true });
  }
  const startTurn = node.turns[node.startTurnId];
  if (startTurn) {
    entries.push({
      speaker: startTurn.speakerName,
      speakerRole: startTurn.speakerRole,
      npcId: node.npcId,
      text: startTurn.text,
      hubPrompt: startTurn.isTopicHub ? startTurn.hubPrompt : undefined,
    });
  }
  return entries;
};

import {campaignInitiativeAuthority} from '../lib/rules/integration/campaignGeneralAcquisitions';
import {restoreRestrictedSessionCasters,restrictedSpellSessionAuthority} from '../lib/rules/integration/restrictedSpellSession';
import {hasRestrictedSpellCandidate} from '../lib/rules/integration/restrictedSpellAuthority';

interface SessionRunnerProps {
  campaign: CampaignState;
  session: SessionModule;
  party: CharacterSheet[];
  onUpdateExplorationActivity: (pcId: string, activity: ExplorationActivity) => void;
  onCompleteSession: (
    record: CompletedSessionRecord,
    newFlags: string[],
    noticedSeedIds: string[],
    reputationGain: { faction: DebriefScene['factionAffected']; amount: number },
    survivingHp: Record<string, number>,
    extras: SessionCompletionExtras,
    options?: { continueToNextSession?: boolean }
  ) => void;
  onExitToLodge: () => void;
  /** Saves prepared spells and daily choices back to the roster. */
  onUpdateCharacter?: (char: CharacterSheet) => void;
}

/** Fresh casters from the sheet, keeping slot usage and preparations saved for this session. */
function reconcileCasters(fresh: SpellcasterProfile[], saved?: SpellcasterProfile[]): SpellcasterProfile[] {
  return fresh.map((sc, i) => {
    const old = saved?.[i];
    if (!old || old.name !== sc.name) return refreshSlots(sc);
    return { ...sc, slotsUsed: old.slotsUsed, preparedSlots: old.preparedSlots ?? sc.preparedSlots, signatureSpells: old.signatureSpells ?? sc.signatureSpells, preparedCantrips: old.preparedCantrips ?? sc.preparedCantrips };
  });
}

const EXPLORATION_ACTIVITIES: ExplorationActivity[] = [
  'Scout',
  'Avoid Notice',
  'Defend',
  'Investigate',
  'Search',
  'Detect Magic',
  'Repeat a Spell',
  'Follow the Expert',
];

const EXPLORATION_ACTIVITY_HINTS: Record<ExplorationActivity, string> = {
  Scout: '+1 circ Initiative to whole party',
  'Avoid Notice': 'Roll Stealth for Init; start Hidden if >= enemy Perc DC',
  Defend: 'Start combat Shield Raised (or Taking Cover)',
  Investigate: 'Free Round-0 Organized Play Recall Knowledge check',
  Search: 'Expose hidden ambushes, traps & enemy armament',
  'Detect Magic': 'Sense & reveal magical traits/auras at combat start',
  'Repeat a Spell': 'Sustain Shield, Anthem, Bless, or Light into R1',
  'Follow the Expert': 'Match squad Stealth/Scout lead with +1/+2 circ',
};

const SESSION_PROGRESS_PREFIX = 'wayfinder_session_progress_v1:';

interface SavedSessionProgress {
  schemaVersion?: number;
  trialActiveMs?: number;
  trialTimingPartial?: boolean;
  currentNodeId: string;
  visitedNodes: string[];
  visitedLeadIds: string[];
  timeSegmentsUsed: number;
  sessionFlags: string[];
  noticedSeeds: string[];
  adjudicationNotes: string[];
  consumablesUsedByPc: Record<string, string[]>;
  lootFound: Array<{ id: string; name: string; gpValue: number; description: string; assignedToPcId: string; equipmentSourceId?: string }>;
  partyHp: Record<string, number>;
  partyFocus: Record<string, number>;
  partyCasters?: Record<string, SpellcasterProfile[]>;
  partyDaily?: Record<string, DailyResources>;
  /** Hero Points for this session (everyone starts a session with 1; max 3). */
  partyHeroPoints?: Record<string, number>;
  /** Conditions that outlast an encounter (Wounded, Doomed, Drained, Fatigued). */
  partyConditions?: Record<string, ConditionInstance[]>;
  /** patient id → medic ids whose Battle Medicine they're immune to until the next daily preparations. */
  battleMedicineImmunity?: Record<string, string[]>;
  /** Current shield HP per PC (shields stay damaged until Repaired). */
  partyShieldHp?: Record<string, number>;
  /** GM's per-creature Weak/Elite choices, by combat node and enemy id. */
  creatureTemplatesByNode?: Record<string, Record<string, 'none' | 'weak' | 'elite'>>;
  restClock?: RestClock;
  shortRestsAtNode?: Record<string, number>;
  hotspotResults: Record<string, string>;
  convTurnId: string | null;
  convTranscript: ConvLogEntry[];
  convCompleted: boolean;
  askedOptionIds: string[];
  discoveredMarkerIds?: string[];
  xpLedger?: XpLedgerEntry[];
  goldPurseGp?: number;
  purchasedConsumablesByPc?: Record<string, ConsumableItem[]>;
  storyChoices?: StoryChoiceRecord[];
  sessionNotes?: CharacterNote[];
  reflectionAnswers?: Record<string, string>;
  downtimeProgress?: DowntimeProgress;
}

function sessionProgressKey(campaignId: string, sessionId: string): string {
  return `${SESSION_PROGRESS_PREFIX}${campaignId}:${sessionId}`;
}

function loadSessionProgress(campaignId: string, session: SessionModule): SavedSessionProgress | null {
  try {
    const scopedRaw = localStorage.getItem(sessionProgressKey(campaignId, session.id));
    const raw =
      scopedRaw ??
      (campaignId === 'camp-starstone-echoes'
        ? localStorage.getItem(`${SESSION_PROGRESS_PREFIX}${session.id}`)
        : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSessionProgress;
    if (
      parsed &&
      (parsed.schemaVersion ?? 0) === (session.schemaVersion ?? 0) &&
      parsed.currentNodeId &&
      session.nodes[parsed.currentNodeId]
    ) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function clearSessionProgress(campaignId: string, sessionId: string) {
  try {
    const scopedKey = sessionProgressKey(campaignId, sessionId);
    localStorage.removeItem(scopedKey);
    if (campaignId === 'camp-starstone-echoes') {
      localStorage.removeItem(`${SESSION_PROGRESS_PREFIX}${sessionId}`);
    }
    const subPrefix = `${scopedKey}:`;
    const legacyPrefix = campaignId === 'camp-starstone-echoes' ? `${SESSION_PROGRESS_PREFIX}${sessionId}:` : null;
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith(subPrefix) || (legacyPrefix && k.startsWith(legacyPrefix)))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
}

interface SceneErrorBoundaryProps {
  sceneKey: string;
  onRecoverToHub?: () => void;
  children: ReactNode;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, SceneErrorBoundaryState> {
  constructor(props: SceneErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): SceneErrorBoundaryState {
    return { hasError: true, message: error?.message || 'An unexpected scene error occurred.' };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Prevent scene render errors from bubbling up and wiping the active session
  }

  componentDidUpdate(prevProps: SceneErrorBoundaryProps) {
    if (prevProps.sceneKey !== this.props.sceneKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl bg-[#1A1F2B] border border-[#E26A66]/45 p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#E26A66] font-display font-bold text-base">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Scene Interrupted — Progress Preserved</span>
          </div>
          <p className="text-xs text-[#B4BAC6]">
            {this.state.message} Your session progress and earned flags are safely saved.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-3.5 py-2 rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
            >
              Retry Scene
            </button>
            {this.props.onRecoverToHub && (
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  this.props.onRecoverToHub?.();
                }}
                className="px-3.5 py-2 rounded-md bg-white/10 text-[#F3F4F6] text-xs font-semibold cursor-pointer"
              >
                Return to District Hub
              </button>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Validate saved restricted resources before mounting any auto-saving session state. */
export const SessionRunner: React.FC<SessionRunnerProps> = (props) => {
  const [initial] = useState(() => {
    const {campaign,session,party}=props;
    const saved=loadSessionProgress(campaign.id,session);
    const hasCandidate=party.some(p=>p.spellcasters.some(hasRestrictedSpellCandidate));
    if(!saved&&hasCandidate){
      try {
        const existing=localStorage.getItem(sessionProgressKey(campaign.id,session.id))!==null||
          (campaign.id==='camp-starstone-echoes'&&localStorage.getItem(`${SESSION_PROGRESS_PREFIX}${session.id}`)!==null);
        if(existing)return {ok:false as const,reason:'unreadable-restricted-session-progress'};
      } catch {return {ok:false as const,reason:'unavailable-session-storage'};}
    }
    const restored=restoreRestrictedSessionCasters(campaign,party,saved?(saved.partyCasters??{}):undefined,saved?'resume':'new-session');
    if(!restored.ok)return restored;
    const casters=Object.fromEntries(restored.party.map(p=>{
      const expected=restored.authority.get('comb-pc-'+p.id);
      const legacy=reconcileCasters(p.spellcasters,saved?.partyCasters?.[p.id]);
      return [p.id,p.spellcasters.map((sc,i)=>expected?.has(i)?sc:legacy[i])];
    }));
    return {ok:true as const,saved,casters};
  });
  if(!initial.ok)return <div role="alert" className="p-6 space-y-3">
    <p>Restricted spell resources could not be restored: {initial.reason}. Saved session progress has not been overwritten.</p>
    <button type="button" onClick={props.onExitToLodge}>Return to Grand Lodge</button>
  </div>;
  return <SessionRunnerReady {...props} initialProgress={initial.saved} initialCasters={initial.casters}/>;
};

const SessionRunnerReady: React.FC<SessionRunnerProps & {
  initialProgress:SavedSessionProgress|null; initialCasters:Record<string,SpellcasterProfile[]>
}> = ({
  campaign,
  session,
  party,
  onUpdateExplorationActivity,
  onCompleteSession,
  onExitToLodge,
  onUpdateCharacter,
  initialProgress: savedProgress,
  initialCasters,
}) => {
  const { longPressProps } = useInspect();
  const { dmMode } = useDmMode();

  // Local timing for the session-length trial. Count foreground activity, not
  // background time or more than two minutes of inactivity. Persist with progress.
  const [trialActiveMs, setTrialActiveMs] = useState(() => Math.max(0, savedProgress?.trialActiveMs ?? 0));
  const [trialTimingPartial, setTrialTimingPartial] = useState(() => savedProgress?.trialTimingPartial ?? Boolean(savedProgress && savedProgress.trialActiveMs === undefined));
  const trialClock = useRef({ tick: performance.now(), activity: performance.now(), visible: document.visibilityState === 'visible' });
  useEffect(() => {
    const clock = trialClock.current;
    clock.tick = clock.activity = performance.now();
    clock.visible = document.visibilityState === 'visible';
    const sample = () => {
      const now = performance.now();
      const elapsed = clock.visible ? Math.max(0, Math.min(now, clock.activity + 120000) - clock.tick) : 0;
      clock.tick = now;
      // Bound the sample to avoid charging for a suspended process.
      if (elapsed > 0) setTrialActiveMs(prev => prev + Math.min(elapsed, 20000));
    };
    const activity = () => { const now = performance.now(); if (now - clock.activity > 120000) sample(); clock.activity = now; };
    const visibility = () => {
      sample();
      clock.visible = document.visibilityState === 'visible';
      if (clock.visible) clock.activity = performance.now();
    };
    const timer = window.setInterval(sample, 15000);
    window.addEventListener('pointerdown', activity, {passive:true});
    window.addEventListener('keydown', activity);
    window.addEventListener('wheel', activity, {passive:true});
    window.addEventListener('touchstart', activity, {passive:true});
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pointerdown', activity);
      window.removeEventListener('keydown', activity);
      window.removeEventListener('wheel', activity);
      window.removeEventListener('touchstart', activity);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  const [currentNodeId, setCurrentNodeId] = useState<string>(
    () => savedProgress?.currentNodeId ?? session.startNodeId
  );
  const [visitedNodes, setVisitedNodes] = useState<string[]>(
    () => savedProgress?.visitedNodes ?? [session.startNodeId]
  );
  const [visitedLeadIds, setVisitedLeadIds] = useState<string[]>(
    () => savedProgress?.visitedLeadIds ?? []
  );
  const [timeSegmentsUsed, setTimeSegmentsUsed] = useState<number>(
    () => savedProgress?.timeSegmentsUsed ?? 0
  );
  const [sessionFlags, setSessionFlags] = useState<string[]>(
    () => savedProgress?.sessionFlags ?? [...campaign.worldFlags]
  );
  const [noticedSeeds, setNoticedSeeds] = useState<string[]>(
    () => savedProgress?.noticedSeeds ?? []
  );
  const [adjudicationNotes, setAdjudicationNotes] = useState<string[]>(
    () => savedProgress?.adjudicationNotes ?? []
  );
  const [consumablesUsedByPc, setConsumablesUsedByPc] = useState<Record<string, string[]>>(
    () => savedProgress?.consumablesUsedByPc ?? {}
  );
  const [lootFound, setLootFound] = useState<
    Array<{ id: string; name: string; gpValue: number; description: string; assignedToPcId: string; equipmentSourceId?: string }>
  >(() => savedProgress?.lootFound ?? []);
  const [partyHp, setPartyHp] = useState<Record<string, number>>(() => {
    const defaults = Object.fromEntries(party.map((p) => [p.id, p.maxHp]));
    return savedProgress?.partyHp ? { ...defaults, ...savedProgress.partyHp } : defaults;
  });
  const [partyFocus, setPartyFocus] = useState<Record<string, number>>(() => {
    const defaults = Object.fromEntries(party.map((p) => [p.id, p.focusPointsMax]));
    return savedProgress?.partyFocus ? { ...defaults, ...savedProgress.partyFocus } : defaults;
  });
  // Spell slots & prepared spells for this session (spent slots stay spent until a daily rest)
  const [partyCasters, setPartyCasters] = useState<Record<string, SpellcasterProfile[]>>(() =>
    initialCasters
  );
  const restrictedAuthority = useMemo(()=>restrictedSpellSessionAuthority(campaign,party.map(p=>({...p,spellcasters:partyCasters[p.id]??p.spellcasters}))),[campaign,party,partyCasters]);
  // Staff charges, versatile vials, prepared tactics, Familiar Focus (reset at daily preparations)
  const [partyDaily, setPartyDaily] = useState<Record<string, DailyResources>>(() =>
    Object.fromEntries(party.map((p) => [p.id, ensureDailyResources({ ...p, daily: savedProgress?.partyDaily?.[p.id] ?? p.daily })]))
  );
  // Hero Points: every PC starts a session with 1 (max 3); spending carries across scenes.
  const [partyHeroPoints, setPartyHeroPoints] = useState<Record<string, number>>(() => {
    const defaults = Object.fromEntries(party.map((p) => [p.id, 1]));
    return savedProgress?.partyHeroPoints ? { ...defaults, ...savedProgress.partyHeroPoints } : defaults;
  });
  // Conditions that outlast a fight (Wounded, Doomed, Drained, Fatigued)
  const [partyConditions, setPartyConditions] = useState<Record<string, ConditionInstance[]>>(() => {
    const defaults = Object.fromEntries(party.map((p) => [p.id, p.persistentConditions ?? []]));
    return savedProgress?.partyConditions ? { ...defaults, ...savedProgress.partyConditions } : defaults;
  });
  const [battleMedicineImmunity, setBattleMedicineImmunity] = useState<Record<string, string[]>>(
    () => savedProgress?.battleMedicineImmunity ?? {}
  );
  const [creatureTemplatesByNode, setCreatureTemplatesByNode] = useState<Record<string, Record<string, 'none' | 'weak' | 'elite'>>>(
    () => savedProgress?.creatureTemplatesByNode ?? {}
  );
  const [partyShieldHp, setPartyShieldHp] = useState<Record<string, number>>(() => {
    const defaults = Object.fromEntries(party.filter((p) => p.shield).map((p) => [p.id, p.shield!.currentHp]));
    return savedProgress?.partyShieldHp ? { ...defaults, ...savedProgress.partyShieldHp } : defaults;
  });
  // In-game time since the session began (a session starts after daily preparations)
  const [restClock, setRestClock] = useState<RestClock>(() => savedProgress?.restClock ?? newRestClock());
  const [shortRestsAtNode, setShortRestsAtNode] = useState<Record<string, number>>(
    () => savedProgress?.shortRestsAtNode ?? {}
  );
  const [dailyPrep, setDailyPrep] = useState<{ summary: string[] } | null>(null);
  const [confirmDailyRest, setConfirmDailyRest] = useState(false);
  const [showRecoveryBar, setShowRecoveryBar] = useState(false);
  const [recoveryLog, setRecoveryLog] = useState<string[]>([]);
  const [confirmRestart, setConfirmRestart] = useState(false);

  // Exploration & Conversation Agent Selection ('auto' defaults to highest skill bonus)
  const [selectedPcId, setSelectedPcId] = useState<string>('auto');
  const [hotspotResults, setHotspotResults] = useState<Record<string, string>>(
    () => savedProgress?.hotspotResults ?? {}
  );
  // Behind-the-screen roll details for secret hotspot checks (DM Mode only, not saved)
  const [hotspotGmDetails, setHotspotGmDetails] = useState<Record<string, string>>({});
  const [discoveredMarkerIds, setDiscoveredMarkerIds] = useState<string[]>(
    () => savedProgress?.discoveredMarkerIds ?? []
  );
  const [xpLedger, setXpLedger] = useState<XpLedgerEntry[]>(
    () => savedProgress?.xpLedger ?? []
  );
  const [goldPurseGp, setGoldPurseGp] = useState<number>(
    () => savedProgress?.goldPurseGp ?? campaign.treasuryGp ?? STARTING_STIPEND_GP
  );
  const [purchasedConsumablesByPc, setPurchasedConsumablesByPc] = useState<
    Record<string, ConsumableItem[]>
  >(() => savedProgress?.purchasedConsumablesByPc ?? {});
  const [showOutfitter, setShowOutfitter] = useState(false);
  const [outfitterPcId, setOutfitterPcId] = useState<string>(() => party[0]?.id ?? '');
  const [showXpDrawer, setShowXpDrawer] = useState(false);

  const awardXp = (entry: XpLedgerEntry) => {
    setXpLedger((prev) => (prev.some((e) => e.id === entry.id) ? prev : [...prev, entry]));
  };

  const totalEarnedXp = xpLedger.reduce((sum, e) => sum + e.xp, 0);

  const handleDiscoverMarker = (markerId: string) => {
    setDiscoveredMarkerIds((prev) => {
      if (prev.includes(markerId)) return prev;
      awardXp({
        id: `xp-discover-${markerId}`,
        label: 'Hidden Waypoint Discovered',
        xp: 10,
        category: 'discovery',
      });
      return [...prev, markerId];
    });
  };

  const handleBuySupply = (offer: MerchantOffer, targetPcId: string) => {
    const item=merchantStock(campaign.id,session.sessionNumber,Math.max(1,...party.map(p=>p.level))).find(i=>i.id===offer.id);
    if (!item || goldPurseGp < item.priceGp || !party.some(p=>p.id===targetPcId)) return;
    setGoldPurseGp((g) => Math.round((g - item.priceGp)*100)/100);
    if(item.kind==='equipment'){
      const id='bought-gear-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
      setLootFound(prev=>[...prev,merchantEquipmentLoot(item,id,targetPcId)]);
      playSfx('click');return;
    }
    const supply=item.supply;
    setPurchasedConsumablesByPc((prev) => {
      const existing = prev[targetPcId] ?? [];
      const newConsumable: ConsumableItem = {
        id: `bought-${supply.catalogId}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        quantity: 1,
        usedThisSession: 0,
        ...supply.template,
      };
      return {
        ...prev,
        [targetPcId]: [...existing, newConsumable],
      };
    });
    playSfx('click');
  };

  const handleRefundSupply = (targetPcId: string, consumableId: string) => {
    const existing = purchasedConsumablesByPc[targetPcId] ?? [];
    const target = existing.find((c) => c.id === consumableId);
    if (!target || (consumablesUsedByPc[targetPcId]??[]).includes(target.name)) return;
    const refund = target.priceGp ?? 0;
    setGoldPurseGp((g) => g + refund);
    setPurchasedConsumablesByPc((prev) => ({
      ...prev,
      [targetPcId]: (prev[targetPcId] ?? []).filter((c) => c.id !== consumableId),
    }));
    playSfx('click');
  };

  // Multi-Turn & Multi-Topic Conversation State (Unified Chat Log)
  const [convTurnId, setConvTurnId] = useState<string | null>(() => {
    if (savedProgress) return savedProgress.convTurnId;
    const startNode = session.nodes[session.startNodeId];
    return startNode?.type === 'conversation' ? startNode.startTurnId : null;
  });
  const [convTranscript, setConvTranscript] = useState<ConvLogEntry[]>(() => {
    if (savedProgress) return savedProgress.convTranscript;
    const startNode = session.nodes[session.startNodeId];
    return startNode?.type === 'conversation' ? buildInitialConvLog(startNode) : [];
  });
  const [convCompleted, setConvCompleted] = useState<boolean>(
    () => savedProgress?.convCompleted ?? false
  );
  const [askedOptionIds, setAskedOptionIds] = useState<string[]>(
    () => savedProgress?.askedOptionIds ?? []
  );
  const convLogEndRef = useRef<HTMLDivElement | null>(null);

  // Role-play choices, downtime moments and end-of-session reflection
  const [storyChoices, setStoryChoices] = useState<StoryChoiceRecord[]>(
    () => savedProgress?.storyChoices ?? []
  );
  const [sessionNotes, setSessionNotes] = useState<CharacterNote[]>(
    () => savedProgress?.sessionNotes ?? []
  );
  const [reflectionAnswers, setReflectionAnswers] = useState<Record<string, string>>(
    () => savedProgress?.reflectionAnswers ?? {}
  );
  const [downtimeProgress, setDowntimeProgress] = useState<DowntimeProgress>(
    () => savedProgress?.downtimeProgress ?? {}
  );

  // Collapsible UI Sections (compact defaults to reduce scrolling)
  const [showSquadDossier, setShowSquadDossier] = useState(false);
  const [showExplorationBar, setShowExplorationBar] = useState(false);
  const [showDebriefDeltas, setShowDebriefDeltas] = useState(true);
  const [showHubLeadCards, setShowHubLeadCards] = useState(true);
  const [showSceneProse, setShowSceneProse] = useState(true);

  // Debrief Copy feedback
  const [copiedHandoff, setCopiedHandoff] = useState(false);

  // Auto-save active session progress so switching tabs, pausing, or refreshing never restarts the session
  useEffect(() => {
    if(!restrictedAuthority.ok)return;
    try {
      const payload: SavedSessionProgress = {
        schemaVersion: session.schemaVersion ?? 0,
        trialActiveMs,
        trialTimingPartial,
        currentNodeId,
        visitedNodes,
        visitedLeadIds,
        timeSegmentsUsed,
        sessionFlags,
        noticedSeeds,
        adjudicationNotes,
        consumablesUsedByPc,
        lootFound,
        partyHp,
        partyFocus,
        partyCasters,
        partyDaily,
        partyHeroPoints,
        partyConditions,
        battleMedicineImmunity,
        partyShieldHp,
        creatureTemplatesByNode,
        restClock,
        shortRestsAtNode,
        hotspotResults,
        convTurnId,
        convTranscript,
        convCompleted,
        askedOptionIds,
        discoveredMarkerIds,
        xpLedger,
        goldPurseGp,
        purchasedConsumablesByPc,
        storyChoices,
        sessionNotes,
        reflectionAnswers,
        downtimeProgress,
      };
      localStorage.setItem(sessionProgressKey(campaign.id, session.id), JSON.stringify(payload));
      // Remove completed/abandoned node checkpoints only after the new
      // parent session progress has actually been written successfully.
      const combatPrefix=sessionProgressKey(campaign.id,session.id)+':combat:';
      const currentKey=combatPrefix+encodeURIComponent(currentNodeId)+':v'+(session.schemaVersion??0);
      const obsolete:string[]=[];
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(key&&key.startsWith(combatPrefix)&&key!==currentKey)obsolete.push(key);
      }
      for(const key of obsolete)localStorage.removeItem(key);

    } catch {
      // ignore storage quota errors
    }
  }, [
    campaign.id,
    session.id,
    session.schemaVersion,
    restrictedAuthority.ok,
    trialActiveMs,
    trialTimingPartial,
    currentNodeId,
    visitedNodes,
    visitedLeadIds,
    timeSegmentsUsed,
    sessionFlags,
    noticedSeeds,
    adjudicationNotes,
    consumablesUsedByPc,
    lootFound,
    partyHp,
    partyFocus,
    partyCasters,
    partyDaily,
    partyHeroPoints,
    partyConditions,
    battleMedicineImmunity,
    partyShieldHp,
    creatureTemplatesByNode,
    restClock,
    shortRestsAtNode,
    hotspotResults,
    convTurnId,
    convTranscript,
    convCompleted,
    askedOptionIds,
    discoveredMarkerIds,
    xpLedger,
    goldPurseGp,
    purchasedConsumablesByPc,
    storyChoices,
    sessionNotes,
    reflectionAnswers,
    downtimeProgress,
  ]);

  const handleRestartSession = () => {
    clearSessionProgress(campaign.id, session.id);
    setTrialActiveMs(0);
    setTrialTimingPartial(false);
    trialClock.current.tick = trialClock.current.activity = performance.now();
    const startNode = session.nodes[session.startNodeId];
    setCurrentNodeId(session.startNodeId);
    setVisitedNodes([session.startNodeId]);
    setVisitedLeadIds([]);
    setTimeSegmentsUsed(0);
    setSessionFlags([...campaign.worldFlags]);
    setNoticedSeeds([]);
    setAdjudicationNotes([]);
    setConsumablesUsedByPc({});
    setLootFound([]);
    setPartyHp(Object.fromEntries(party.map((p) => [p.id, p.maxHp])));
    setPartyFocus(Object.fromEntries(party.map((p) => [p.id, p.focusPointsMax])));
    setPartyCasters(Object.fromEntries(party.map((p) => [p.id, p.spellcasters.map(refreshSlots)])));
    setPartyHeroPoints(Object.fromEntries(party.map((p) => [p.id, 1])));
    setPartyConditions(Object.fromEntries(party.map((p) => [p.id, p.persistentConditions ?? []])));
    setBattleMedicineImmunity({});
    setPartyShieldHp(Object.fromEntries(party.filter((p) => p.shield).map((p) => [p.id, p.shield!.maxHp])));
    setRestClock(newRestClock());
    setShortRestsAtNode({});
    setDailyPrep(null);
    setHotspotResults({});
    setDiscoveredMarkerIds([]);
    setXpLedger([]);
    setGoldPurseGp(campaign.treasuryGp ?? STARTING_STIPEND_GP);
    setPurchasedConsumablesByPc({});
    setShowOutfitter(false);
    setShowXpDrawer(false);
    setConvTurnId(startNode?.type === 'conversation' ? startNode.startTurnId : null);
    setConvTranscript(startNode?.type === 'conversation' ? buildInitialConvLog(startNode) : []);
    setConvCompleted(false);
    setAskedOptionIds([]);
    setStoryChoices([]);
    setSessionNotes([]);
    setReflectionAnswers({});
    setDowntimeProgress({});
    setShowRecoveryBar(false);
    setConfirmRestart(false);
  };

  const currentNode = session.nodes[currentNodeId];
  const isAutoBest = selectedPcId === 'auto';
  const activePc = party.find((p) => p.id === selectedPcId) ?? party[0];

  const resolveSkillActor = (skill?: SkillKey, bgKeyword?: string): CharacterSheet | undefined => {
    if (isAutoBest) {
      if (skill) return getBestPcForSkill(party, skill) ?? party[0];
      if (bgKeyword) {
        const kw = bgKeyword.toLowerCase();
        const match = party.find((pc) =>
          `${pc.background} ${pc.backgroundSummary} ${pc.personalHooks} ${pc.className}`
            .toLowerCase()
            .includes(kw)
        );
        if (match) return match;
      }
      return party[0];
    }
    return activePc;
  };

  useEffect(() => {
    if (currentNode?.type === 'conversation') {
      convLogEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [convTranscript.length, currentNode?.type]);

  const renderAvatar = (
    src: string | null | undefined,
    name: string,
    color: string,
    className: string
  ) =>
    src ? (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${className} object-cover object-top bg-[#1A1F2B]`}
      />
    ) : (
      <div
        className={`${className} flex items-center justify-center font-display font-bold text-[10px] text-[#F3F4F6]`}
        style={{ backgroundColor: color || '#2A3347' }}
      >
        {getCharacterInitials(name)}
      </div>
    );

  const resolveNpcPortrait = (npcId?: string, speakerName?: string): string | null => {
    const cleanName = speakerName?.trim().toLowerCase() ?? '';
    if (npcId) {
      const fromKnown = campaign.knownNpcs.find((n) => n.id === npcId)?.portraitUrl;
      if (fromKnown) return fromKnown;
      if (NPC_PORTRAITS[npcId]) return NPC_PORTRAITS[npcId];
    }
    if (cleanName) {
      const byName = campaign.knownNpcs.find(
        (n) => n.name.toLowerCase() === cleanName || cleanName.includes(n.name.toLowerCase())
      )?.portraitUrl;
      if (byName) return byName;
      if (NPC_PORTRAITS[cleanName]) return NPC_PORTRAITS[cleanName];
      const partialKey = Object.keys(NPC_PORTRAITS).find((k) => cleanName.includes(k));
      if (partialKey) return NPC_PORTRAITS[partialKey];
    }
    return null;
  };

  // Subtier scaling based on average level vs session.subtierSplit
  const avgLevel = party.reduce((s, p) => s + p.level, 0) / Math.max(1, party.length);
  const subtierTemplate: 'none' | 'weak' | 'elite' =
    session.subtierSplit && avgLevel < session.subtierSplit
      ? 'weak'
      : session.subtierSplit && avgLevel > session.subtierSplit
      ? 'elite'
      : 'none';

  const routeFor = (targetId: string) => session.alternateRoutes?.find(
    (route) => route.fromNodeId === currentNodeId && route.defaultTargetId === targetId && sessionFlags.includes(route.requiresFlag)
  );
  const navigateToNode = (targetId: string) => {
    const alternate = routeFor(targetId);
    if (alternate && session.nodes[alternate.targetNodeId]) {
      targetId = alternate.targetNodeId;
      awardXp({ id: `xp-route-${alternate.requiresFlag}`, label: alternate.label, xp: 80, category: 'accomplishment' });
    }
    const target = session.nodes[targetId];
    if (!target) return;
    if (currentNode?.type === 'exploration' && currentNode.nextNodeId === (alternate?.defaultTargetId ?? targetId)) {
      if (explorationLock(currentNode, hotspotResults)) return;
      const flags = (currentNode.derivedFlags ?? []).filter(rule => rule.requiresAll.every(flag => sessionFlags.includes(flag))).map(rule => rule.setsFlag);
      if (flags.length) addFlagsAndSeeds(flags, []);
    }

    // Award PF2e Remastered Accomplishment XP when completing milestone exploration/conversation scenes
    if (currentNodeId === 'node-valsin-oath' && targetId !== 'node-arrival-absalom') {
      awardXp({
        id: 'xp-milestone-valsin',
        label: 'Confirmation Writ & Briefing (Minor)',
        xp: 10,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-apothecary' && targetId === 'node-lodge-absalom-hub') {
      awardXp({
        id: 'xp-lead-apothecary',
        label: 'Amber Mortar Investigation (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-teahouse-conv' && targetId === 'node-lodge-absalom-hub') {
      awardXp({
        id: 'xp-lead-teahouse',
        label: 'Sunken Lantern Parley (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-cairnlands-approach' && targetId === 'node-tower-cellar-conv') {
      awardXp({
        id: 'xp-milestone-tower-recon',
        label: 'Siege Tower Seven Perimeter Recon (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-inner-sanctum-explore' && targetId === 'node-sanctum-boss-combat') {
      awardXp({
        id: 'xp-milestone-calibration',
        label: 'Azlanti Calibration Gallery (Minor)',
        xp: 10,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-victory-parley' && targetId !== 'node-victory-parley') {
      awardXp({
        id: 'xp-milestone-core-secured',
        label: 'Resonance Core Secured & Factor Captured (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s2-tessa-commission' && targetId === 'node-s2-prec-hub') {
      awardXp({
        id: 'xp-s2-tessa-commission',
        label: 'Grand Archive Commission Accepted (Minor)',
        xp: 10,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s2-sorrina-reading' && targetId === 'node-s2-prec-hub') {
      awardXp({
        id: 'xp-s2-sorrina-reading',
        label: 'Astral Gallery Harmonic Consultation (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s2-lantern-resolution' && targetId !== 'node-s2-lantern-resolution') {
      awardXp({
        id: 'xp-s2-lantern-resolution',
        label: 'Emerald Lantern & Puddles Debt-Bonds Resolved (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s2-downtime' && targetId === 'node-s2-debrief') {
      awardXp({
        id: 'xp-s2-commission-closed',
        label: 'Vaelen’s Astrolabe Rubbings Delivered (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-evidence-room' && targetId === 'node-s3-briefing') {
      awardXp({
        id: 'xp-s3-evidence-room',
        label: 'Skyreach Pyrite-Seal Evidence Audit (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-briefing' && targetId === 'node-s3-puddles-hub') {
      awardXp({
        id: 'xp-s3-briefing',
        label: 'Valsin’s Puddles Raid Briefing (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-archive-cipher' && targetId === 'node-s3-puddles-hub') {
      awardXp({
        id: 'xp-s3-archive-cipher',
        label: 'Alkenstar Pyrite Cipher Decoded (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-puddles-hub' && targetId === 'node-s3-pier-ambush') {
      awardXp({
        id: 'xp-s3-pier-approach',
        label: 'Transfer House Four Pier Approach (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-transfer-approach' && targetId === 'node-s3-warehouse-breach') {
      awardXp({
        id: 'xp-s3-transfer-approach',
        label: 'Transfer House Four Perimeter Recon (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-ledger-parley' && targetId !== 'node-s3-ledger-parley') {
      awardXp({
        id: 'xp-s3-ledger-parley',
        label: 'Overseer Vexen & Alkenstar Ledger Secured (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-downtime' && targetId === 'node-s3-debrief') {
      awardXp({
        id: 'xp-s3-chronicle-closed',
        label: 'Alkenstar Ledger Delivered to Grand Archive (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-horizon-prep' && targetId === 'node-s4-dalen-briefing') {
      awardXp({
        id: 'xp-s4-horizon-prep',
        label: 'North Gate Wreckage & Track Inspection (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-dalen-briefing' && (targetId === 'node-s4-cairn-hub' || targetId === 'node-s4-overland-travel')) {
      awardXp({
        id: 'xp-s4-dalen-briefing',
        label: 'Dalen Korr’s Cairnlands Commission (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-stake-study' && targetId === 'node-s4-cairn-hub') {
      awardXp({
        id: 'xp-s4-stake-study',
        label: 'First Age Brass Survey Shard Decoded (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-cairn-hub' && (targetId === 'node-s4-caravan-ambush' || targetId === 'node-s4-caravan-rescue')) {
      awardXp({
        id: 'xp-s4-caravan-intercept',
        label: 'Bonekeep Watch-Road Caravan Intercept (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-watchfort-approach' && targetId === 'node-s4-watchfort-breach') {
      awardXp({
        id: 'xp-s4-watchfort-approach',
        label: 'Bonekeep Watch-Fort Ridge Recon (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-stake-resolution' && targetId !== 'node-s4-stake-resolution') {
      awardXp({
        id: 'xp-s4-stake-resolution',
        label: 'First Age Brass Survey Stake Neutralized (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-downtime' && targetId === 'node-s4-debrief') {
      awardXp({
        id: 'xp-s4-act1-closed',
        label: 'Act I Complete: Cairnlands Watch-Road Secured (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-sea-arrival' && targetId === 'node-s5-calisro-briefing') {
      awardXp({
        id: 'xp-s5-sea-arrival',
        label: 'Diobel Harbor Undercover Landfall (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-calisro-briefing' && targetId === 'node-s5-wharf-hub') {
      awardXp({
        id: 'xp-s5-calisro-briefing',
        label: 'Wave-Chaser Harbor Briefing (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-shanty-tavern' && targetId === 'node-s5-wharf-hub') {
      awardXp({
        id: 'xp-s5-shanty-tavern',
        label: 'Barnacle & Bell Cantina Heist-Prep (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-wharf-hub' && targetId === 'node-s5-skiff-chase') {
      awardXp({
        id: 'xp-s5-wharf-launch',
        label: 'Midnight Skiff Launch Across the Oyster Flats (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-cove-approach' && (targetId === 'node-s5-cove-picket' || targetId === 'node-s5-cove-slipped-past')) {
      awardXp({
        id: 'xp-s5-cove-approach',
        label: 'Smuggler Cove Anchorage Infiltration (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-prism-stabilize' && targetId === 'node-s5-harbor-reckoning') {
      awardXp({
        id: 'xp-s5-prism-stabilize',
        label: 'Quarterdeck Parley & Azlanti Prism Secured (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-harbor-reckoning' && targetId === 'node-s5-downtime') {
      awardXp({
        id: 'xp-s5-harbor-reckoning',
        label: 'Gilded Barnacle Brought Safely to Port (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-downtime' && targetId === 'node-s5-debrief') {
      awardXp({
        id: 'xp-s5-chronicle-closed',
        label: 'Shadows Over Diobel Chronicle Closed (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s6-distress-buoy' && targetId === 'node-s6-fogfen-crossing') {
      awardXp({
        id: 'xp-s6-distress-buoy',
        label: 'Otari Distress Buoy Briefing (Minor)',
        xp: 10,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s6-fogfen-crossing' && (targetId === 'node-s6-marsh-ambush' || targetId === 'node-s6-marsh-slipped-past')) {
      awardXp({
        id: 'xp-s6-fogfen-crossing',
        label: 'Fogfen Salt-Marsh Boardwalk Crossing (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s6-reef-cave-entry' && targetId === 'node-s6-cartographer-parley') {
      awardXp({
        id: 'xp-s6-reef-cave-entry',
        label: 'Tide-Locked Sea Cave & Wreck Rigging (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s6-chart-extraction' && targetId === 'node-s6-downtime') {
      awardXp({
        id: 'xp-s6-chart-extraction',
        label: 'Corin Vance & Inner Sea Soundings Rescued (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s6-downtime' && targetId === 'node-s6-debrief') {
      awardXp({
        id: 'xp-s6-chronicle-closed',
        label: 'The Cartographer’s Reef Side Story Closed (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (
      currentNodeId === 'node-s5-customs-walkin' ||
      currentNodeId === 'node-s5-cove-slipped-past' ||
      currentNodeId === 'node-s6-marsh-slipped-past'
    ) {
      // Bypass exploration rooms already awarded 80 XP on alternateRoutes entry
    } else if (session.sessionNumber > 1 && currentNode) {
      if (currentNode.type === 'exploration' && targetId === currentNode.nextNodeId) {
        awardXp({
          id: `xp-explore-${currentNode.id}`,
          label: `${currentNode.title} (Moderate)`,
          xp: 30,
          category: 'accomplishment',
        });
      } else if (target.type === 'debrief' && currentNode.type !== 'combat' && currentNode.type !== 'downtime') {
        awardXp({
          id: `xp-climax-resolve-${currentNode.id}`,
          label: `${currentNode.title} (Moderate)`,
          xp: 30,
          category: 'accomplishment',
        });
      }
    }

    if (target.type === 'exploration' && target.travelMinutes && !visitedNodes.includes(targetId)) {
      advanceClockWithFatigue(target.travelMinutes, `Travel to ${target.title} (${formatDuration(target.travelMinutes)}).`);
    }
    setCurrentNodeId(targetId);
    setVisitedNodes((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
    setShowRecoveryBar(false);
    setConfirmDailyRest(false);
    setShowOutfitter(false);
    if (target.type === 'conversation') {
      setConvTurnId(target.startTurnId);
      setConvTranscript(buildInitialConvLog(target));
      setConvCompleted(false);
      setAskedOptionIds([]);
    }
  };

  const addFlagsAndSeeds = (flags: string[], seeds: string[]) => {
    if (flags.length > 0) {
      setSessionFlags((prev) => Array.from(new Set([...prev, ...flags])));
    }
    if (seeds.length > 0) {
      setNoticedSeeds((prev) => Array.from(new Set([...prev, ...seeds])));
    }
  };

  /** Choices made this session plus every earlier one, for gating and "already decided" checks. */
  const allKnownChoices: StoryChoiceRecord[] = [...(campaign.choiceLog ?? []), ...storyChoices];

  const recordStoryChoice = (
    spec: StoryChoiceSpec,
    actor: CharacterSheet | undefined,
    sceneTitle: string,
    source?: string,
    noteKind: CharacterNote['kind'] = 'choice'
  ): StoryChoiceRecord | null => {
    if (isChoiceDecided(spec, allKnownChoices, actor?.id)) return null;
    const record = buildChoiceRecord(spec, { session, nodeId: currentNodeId, sceneTitle, actor });
    setStoryChoices((prev) => [...prev, record]);
    addFlagsAndSeeds([choiceFlag(spec.id, spec.value)], []);
    const note = buildChoiceNote(spec, record, noteKind, source);
    if (note) setSessionNotes((prev) => [...prev, note]);
    return record;
  };

  /** Option visibility: flag gates and already-decided choices. */
  const optionAvailability = (
    opt: Pick<DialogueOption, 'choice' | 'requiresFlag' | 'requiresAllFlags' | 'requiresAnyFlag' | 'hiddenIfAnyFlag'>,
    actor?: CharacterSheet
  ): 'open' | 'gated' | 'decided' => {
    if (!meetsFlagGate(opt, sessionFlags)) return 'gated';
    if (opt.choice && isChoiceDecided(opt.choice, allKnownChoices, actor?.id)) return 'decided';
    return 'open';
  };

  const handleGrantExplorationExtras = (payload: {
    flags?: string[];
    seeds?: string[];
    loot?: { name: string; gpValue: number; description: string; assignedToPcId: string };
  }) => {
    addFlagsAndSeeds(payload.flags ?? [], payload.seeds ?? []);
    if (payload.loot) {
      setLootFound((prev) => [
        ...prev,
        { id: `map-loot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...payload.loot! },
      ]);
    }
  };

  const currentRestRules = resolveNodeRestRules(currentNode);
  const shortRestsHere = shortRestsAtNode[currentNode.id] ?? 0;
  const shortRestCheck = canTakeShortRestNow(shortRestsHere, currentRestRules);
  const dailyRestCheck = canTakeDailyRestNow(restClock, currentRestRules);

  /** Advance the session clock and apply PF2e 16-hour Fatigue if the party pushes past a full day without rest. */
  const advanceClockWithFatigue = (minutes: number, note?: string) => {
    if (minutes <= 0) return;
    const wasFatigued = isFatiguedFromAwakeTime(restClock);
    const updated = advanceMinutes(restClock, minutes, note);
    const nowFatigued = isFatiguedFromAwakeTime(updated);
    setRestClock(
      !wasFatigued && nowFatigued
        ? advanceMinutes(restClock, minutes, `${note ? `${note} ` : ''}16+ hours awake without rest — party becomes Fatigued!`)
        : updated
    );
    if (!wasFatigued && nowFatigued) {
      setPartyConditions((prev) => {
        const next: Record<string, ConditionInstance[]> = {};
        for (const p of party) {
          const cur = prev[p.id] ?? [];
          next[p.id] = cur.some((c) => c.name === 'Fatigued') ? cur : [...cur, { name: 'Fatigued' }];
        }
        return next;
      });
      setRecoveryLog((prev) => [
        '16 hours without an 8-hour rest: the squad becomes Fatigued until resting for the night.',
        ...prev.slice(0, 12),
      ]);
    }
  };

  /** Parallel PF2e 10-minute exploration recovery for party members not busy with Medicine/Crafting. */
  const runParallel10MinRecovery = (busyPcId?: string): string[] => {
    const notes: string[] = [];
    const gained: string[] = [];
    setPartyFocus((prev) => {
      const next = { ...prev };
      for (const p of party) {
        if (p.id === busyPcId) continue;
        const cur = prev[p.id] ?? p.focusPointsMax;
        if (p.focusPointsMax > 0 && cur < p.focusPointsMax) {
          next[p.id] = cur + 1;
          gained.push(p.name);
        }
      }
      return next;
    });
    const vialers = party.filter((p) => {
      if (p.id === busyPcId) return false;
      const v = partyDaily[p.id]?.vials;
      return v && v.current < v.max;
    });
    if (vialers.length) {
      setPartyDaily((prev) => {
        const next = { ...prev };
        for (const p of vialers) next[p.id] = regainVials(prev[p.id]) ?? prev[p.id];
        return next;
      });
    }
    const healed = party.filter(
      (p) =>
        p.id !== busyPcId &&
        (partyHp[p.id] ?? p.maxHp) >= p.maxHp &&
        (partyConditions[p.id] ?? []).some((c) => c.name === 'Wounded')
    );
    if (healed.length) {
      setPartyConditions((prev) => {
        const next = { ...prev };
        for (const p of healed) next[p.id] = (prev[p.id] ?? []).filter((c) => c.name !== 'Wounded');
        return next;
      });
    }
    if (gained.length) notes.push(`${gained.join(', ')} Refocus (+1 Focus)`);
    if (vialers.length) notes.push(`${vialers.map((p) => p.name).join(', ')} gather 2 vials`);
    if (healed.length) notes.push(`${healed.map((p) => p.name).join(', ')} clear Wounded`);
    return notes;
  };

  /**
   * 10-Minute Between-Combat Recovery Actions (Treat Wounds, Refocus, Repair Shield)
   */
  const handleTreatWounds = (medic: CharacterSheet, patient: CharacterSheet) => {
    if (!shortRestCheck.allowed) return;
    if (treatWoundsCooldown(restClock, patient.id) > 0) return;
    const rank = medic.skills?.medicine?.profRank ?? 0;
    if (rank < 2) return; // Treat Wounds requires being trained in Medicine.
    const mod = medic.skills?.medicine?.modifier ?? 0;
    // DC tiers by proficiency: trained 15, expert 20 (+10 HP), master 30 (+30), legendary 40 (+50).
    const tier = chooseMedicineTier(mod, rank);
    const nat = rollD20();
    const deg = evaluateDegreeOfSuccess(nat, nat + mod, tier.dc);
    let heal = 0;
    if (deg === 'criticalSuccess') heal = rollFormula('4d8').total + tier.bonus;
    else if (deg === 'success') heal = rollFormula('2d8').total + tier.bonus;
    else if (deg === 'criticalFailure') heal = -rollFormula('1d8').total;

    setPartyHp((prev) => ({
      ...prev,
      [patient.id]: Math.max(0, Math.min(patient.maxHp, (prev[patient.id] ?? patient.maxHp) + heal)),
    }));
    // A successful Treat Wounds also removes the wounded condition.
    if (deg === 'success' || deg === 'criticalSuccess') {
      setPartyConditions((prev) => ({ ...prev, [patient.id]: (prev[patient.id] ?? []).filter((c) => c.name !== 'Wounded') }));
    }
    // Other party members Refocus / gather vials in parallel during the same 10-minute window!
    const parallelNotes = runParallel10MinRecovery(medic.id);
    playSfx(heal > 0 ? 'heal' : 'miss');
    const line = `${medic.name} Treat Wounds on ${patient.name} (Medicine ${nat + mod} vs DC ${tier.dc} → ${degreeLabel(deg)}): ${heal >= 0 ? `+${heal}` : heal} HP${
      deg === 'success' || deg === 'criticalSuccess' ? ', wounded removed' : ''
    }. ${patient.name} immune 1 h.${parallelNotes.length ? ` Meanwhile: ${parallelNotes.join('; ')}.` : ''}`;
    setShortRestsAtNode((prev) => ({ ...prev, [currentNode.id]: (prev[currentNode.id] ?? 0) + 1 }));
    // Treat Wounds takes 10 minutes; the patient is then immune to it for 1 hour.
    const wasFatigued = isFatiguedFromAwakeTime(restClock);
    const nextClock = logTreatWounds(takeShortRest(restClock, `${medic.name} spends 10 minutes treating ${patient.name}.`), patient.id, line);
    setRestClock(nextClock);
    if (!wasFatigued && isFatiguedFromAwakeTime(nextClock)) {
      setPartyConditions((prev) =>
        Object.fromEntries(
          party.map((p) => {
            const cur = prev[p.id] ?? [];
            return [p.id, cur.some((c) => c.name === 'Fatigued') ? cur : [...cur, { name: 'Fatigued' }]];
          })
        )
      );
    }
    setRecoveryLog((prev) => [line, ...prev.slice(0, 12)]);
  };

  /** Repair (10 minutes, Crafting): restores HP to a damaged shield. */
  const handleRepairShield = (crafter: CharacterSheet, owner: CharacterSheet) => {
    if (!shortRestCheck.allowed) return;
    if (!owner.shield) return;
    const rank = crafter.skills?.crafting?.profRank ?? 0;
    if (rank < 2) return;
    const mod = crafter.skills?.crafting?.modifier ?? 0;
    // The Repair DC is the item's level DC; the app assumes a level 0 shield (DC 14).
    const dc = getLevelDC(0);
    const nat = rollD20();
    const deg = evaluateDegreeOfSuccess(nat, nat + mod, dc);
    const steps = rank / 2; // trained 1, expert 2, master 3, legendary 4
    const delta =
      deg === 'criticalSuccess' ? 10 + 10 * steps : deg === 'success' ? 5 + 5 * steps : deg === 'criticalFailure' ? -rollFormula('2d6').total : 0;
    const cur = partyShieldHp[owner.id] ?? owner.shield.currentHp;
    const next = Math.max(0, Math.min(owner.shield.maxHp, cur + delta));
    setPartyShieldHp((prev) => ({ ...prev, [owner.id]: next }));
    const parallelNotes = runParallel10MinRecovery(crafter.id);
    playSfx(delta > 0 ? 'heal' : 'miss');
    const line = `${crafter.name} Repairs ${owner.name}'s ${owner.shield.name} (Crafting ${nat + mod} vs DC ${dc} → ${degreeLabel(deg)}): ${
      delta >= 0 ? `+${delta}` : delta
    } HP (${next}/${owner.shield.maxHp}).${parallelNotes.length ? ` Meanwhile: ${parallelNotes.join('; ')}.` : ''}`;
    setShortRestsAtNode((prev) => ({ ...prev, [currentNode.id]: (prev[currentNode.id] ?? 0) + 1 }));
    setRestClock((c) => takeShortRest(c, line));
    setRecoveryLog((prev) => [line, ...prev.slice(0, 12)]);
  };

  /** 10-minute rest: each character with a focus pool Refocuses (+1 Focus Point). Shields need the Repair action. */
  const handleShortRest = () => {
    if (!shortRestCheck.allowed) return;
    const parallelNotes = runParallel10MinRecovery();
    playSfx('heal');
    const line = parallelNotes.length ? `10-minute rest: ${parallelNotes.join('; ')}.` : '10-minute rest (clock +10 min).';
    setShortRestsAtNode((prev) => ({ ...prev, [currentNode.id]: (prev[currentNode.id] ?? 0) + 1 }));
    const wasFatigued = isFatiguedFromAwakeTime(restClock);
    const nextClock = takeShortRest(restClock, line);
    setRestClock(nextClock);
    if (!wasFatigued && isFatiguedFromAwakeTime(nextClock)) {
      setPartyConditions((prev) =>
        Object.fromEntries(
          party.map((p) => {
            const cur = prev[p.id] ?? [];
            return [p.id, cur.some((c) => c.name === 'Fatigued') ? cur : [...cur, { name: 'Fatigued' }]];
          })
        )
      );
    }
    setRecoveryLog((prev) => [line, ...prev.slice(0, 12)]);
  };

  /** Familiar Focus: once per day the familiar restores 1 Focus Point. */
  const handleFamiliarFocus = (pc: CharacterSheet) => {
    if (!familiarFocusAvailable(pc, partyDaily[pc.id], restClock.day)) return;
    setPartyFocus((prev) => ({ ...prev, [pc.id]: Math.min(pc.focusPointsMax, (prev[pc.id] ?? pc.focusPointsMax) + 1) }));
    setPartyDaily((prev) => ({ ...prev, [pc.id]: { ...prev[pc.id], familiarFocusDay: restClock.day } }));
    const line = `${pc.name}'s familiar uses Familiar Focus: +1 Focus Point.`;
    setRestClock((c) => ({ ...c, log: [{ at: c.totalMinutes, day: c.day, kind: 'note' as const, text: line }, ...c.log].slice(0, 40) }));
    setRecoveryLog((prev) => [line, ...prev.slice(0, 12)]);
  };

  /** Rest for the night (8 hours) and make daily preparations. */
  const handleDailyRest = () => {
    if (!dailyRestCheck.allowed) return;
    const summary: string[] = [];
    setPartyHp((prev) => {
      const next = { ...prev };
      for (const p of party) {
        const cur = prev[p.id] ?? p.maxHp;
        const gain = Math.min(p.maxHp - cur, nightlyRestHp(p));
        next[p.id] = cur + Math.max(0, gain);
        if (gain > 0) summary.push(`${p.name} regains ${gain} HP (${next[p.id]}/${p.maxHp}).`);
      }
      return next;
    });
    // A full night's rest: fatigued ends, doomed and drained drop by 1, wounded ends at full HP.
    setPartyConditions((prev) => {
      const next: Record<string, ConditionInstance[]> = {};
      for (const p of party) {
        const restedHp = Math.min(p.maxHp, (partyHp[p.id] ?? p.maxHp) + nightlyRestHp(p));
        next[p.id] = (prev[p.id] ?? [])
          .filter((c) => c.name !== 'Fatigued')
          .filter((c) => !(c.name === 'Wounded' && restedHp >= p.maxHp))
          .map((c) => (c.name === 'Doomed' || c.name === 'Drained' ? { ...c, value: (c.value ?? 1) - 1 } : c))
          .filter((c) => !((c.name === 'Doomed' || c.name === 'Drained') && (c.value ?? 0) <= 0));
      }
      return next;
    });
    setBattleMedicineImmunity({});
    setPartyFocus(Object.fromEntries(party.map((p) => [p.id, p.focusPointsMax])));
    setPartyCasters((prev) =>
      Object.fromEntries(party.map((p) => [p.id, (prev[p.id] ?? p.spellcasters).map(refreshSlots)]))
    );
    setPartyDaily((prev) => Object.fromEntries(party.map((p) => [p.id, refreshDailyResources({ ...p, spellcasters: partyCasters[p.id] ?? p.spellcasters }, prev[p.id])])));
    if (party.some((p) => partyDaily[p.id]?.vials)) summary.push('Versatile vials refilled.');
    if (party.some((p) => partyDaily[p.id]?.staff)) summary.push('Prepared staves recharged.');
    if (party.some((p) => p.focusPointsMax > 0)) summary.push('Focus Points refilled.');
    if (party.some((p) => p.spellcasters.length > 0)) summary.push('All spell slots restored.');
    const nextDay = restClock.day + 1;
    setRestClock((c) => takeDailyRest(c, `The party rests 8 hours. Day ${nextDay} begins with daily preparations.`));
    setRecoveryLog((prev) => [`Night's rest: Day ${nextDay} begins.`, ...prev.slice(0, 12)]);
    setConfirmDailyRest(false);
    playSfx('heal');
    setDailyPrep({ summary: [`Day ${nextDay} begins.`, ...summary] });
  };

  const handleSaveDailyPrep = (patches: Record<string, DailyPrepPatch>) => {
    setPartyCasters((prev) => {
      const next = { ...prev };
      for (const [id, patch] of Object.entries(patches)) next[id] = patch.spellcasters;
      return next;
    });
    setPartyDaily((prev) => {
      const next = { ...prev };
      for (const [id, patch] of Object.entries(patches)) if (patch.daily) next[id] = patch.daily;
      return next;
    });
    for (const [id, patch] of Object.entries(patches)) {
      const pc = party.find((p) => p.id === id);
      if (!pc || !onUpdateCharacter) continue;
      // Save the preparations (not today's spent slots) so they carry into future days and sessions.
      onUpdateCharacter({
        ...pc,
        spellcasters: patch.spellcasters.map(refreshSlots),
        feats: patch.feats,
        companions: patch.companions ?? pc.companions,
        daily: patch.daily ?? pc.daily,
      });
    }
    setDailyPrep(null);
  };

  // ---------- Exploration Node Handlers ----------
  const handleInspectHotspot = (scene: ExplorationScene, hsId: string) => {
    const hs = scene.hotspots.find((h) => h.id === hsId);
    const check = hs ? resolveExplorationCheck(hs, party, selectedPcId) : undefined;
    const actor = check?.actor ?? activePc;
    if (!hs || hs.utilitySpell || !actor || hotspotResults[hsId]) return;
    if (hs.exclusiveGroup && scene.hotspots.some((other) => other.id !== hsId && other.exclusiveGroup === hs.exclusiveGroup && hotspotResults[other.id])) return;

    let resultText = hs.outcomes.success;
    let succeeded = true;

    if (check) {
      const mod = check.modifier;
      if (hs.isSecret) {
        const secretRoll = rollSecretCheck(mod, check.dc);
        const { degree } = secretRoll;
        const gmLine = `${actor.name} · ${check.label}: ${formatSecretRollText(secretRoll)}${
          degree === 'criticalFailure' ? ' (finding may be misleading)' : ''
        }`;
        setHotspotGmDetails((prev) => ({ ...prev, [hsId]: gmLine }));
        succeeded = degree === 'success' || degree === 'criticalSuccess';
        resultText =
          (degree === 'criticalSuccess' && hs.outcomes.criticalSuccess) ||
          (degree === 'success' && hs.outcomes.success) ||
          (degree === 'criticalFailure' && hs.outcomes.criticalFailure) ||
          hs.outcomes.failure ||
          hs.outcomes.success;
      } else {
        const nat = rollD20();
        const deg = evaluateDegreeOfSuccess(nat, nat + mod, check.dc);
        succeeded = deg === 'success' || deg === 'criticalSuccess';
        const narrative =
          (deg === 'criticalSuccess' && hs.outcomes.criticalSuccess) ||
          (deg === 'success' && hs.outcomes.success) ||
          (deg === 'criticalFailure' && hs.outcomes.criticalFailure) ||
          hs.outcomes.failure ||
          hs.outcomes.success;
        resultText = `${actor.name} rolled ${nat + mod} (${check.label} vs DC ${check.dc}, ${degreeLabel(deg)}): ${narrative}`;
      }
    }

    if (succeeded) {
      playSfx('hit');
      addFlagsAndSeeds(
        hs.setFlagOnSuccess ? [hs.setFlagOnSuccess] : [],
        hs.noticesSeedId ? [hs.noticesSeedId] : []
      );
      if (hs.lootFound) {
        setLootFound((prev) => [
          ...prev,
          { id: `loot-${Date.now()}`, ...hs.lootFound!, assignedToPcId: actor.id },
        ]);
      }
    } else {
      playSfx('miss');
    }

    setHotspotResults(prev => commitHotspotResult(scene, prev, hs, resultText));
  };

  const utilityActor = (pc: CharacterSheet) => ({
    ...pc, spellcasters: partyCasters[pc.id] ?? pc.spellcasters,
    focusPointsCurrent: partyFocus[pc.id] ?? pc.focusPointsCurrent, daily: partyDaily[pc.id] ?? pc.daily,
  });
  const utilityChoices = (hs: ExplorationScene['hotspots'][number]) => {
    const spec = hs.utilitySpell;
    if (!spec || (spec.maxTargets !== undefined && party.length > spec.maxTargets)) return [];
    return party.flatMap(pc => buildCastOptions(utilityActor(pc)).flatMap(option => {
      if (!option.usable || !spec.names.some(name => name.toLowerCase() === option.spell.name.toLowerCase()) ||
        (option.kind === 'innate' && option.spell.innateUsesPerDay === undefined)) return [];
      const rank = option.defaultRank ?? option.spell.rank;
      if (rank < spec.minRank) return [];
      return [{ pc, option, rank }];
    }));
  };
  const handleUtilitySpell = (scene: ExplorationScene, hsId: string, pcId: string, optionKey: string, rank: number) => {
    const hs = scene.hotspots.find(h => h.id === hsId);
    if (!hs?.utilitySpell || hotspotResults[hsId] ||
      (hs.exclusiveGroup && scene.hotspots.some(other => other.id !== hsId && other.exclusiveGroup === hs.exclusiveGroup && hotspotResults[other.id]))) return;
    const choice = utilityChoices(hs).find(c => c.pc.id === pcId && c.option.key === optionKey && c.rank === rank);
    if (!choice) return;
    const plan = planCastResources(utilityActor(choice.pc), { actorId: pcId, optionKey, rank });
    if (!plan.ok) return;
    if (plan.resources.spellcasters) setPartyCasters(prev => ({ ...prev, [pcId]: plan.resources.spellcasters! }));
    if (plan.resources.focusPointsCurrent !== undefined) setPartyFocus(prev => ({ ...prev, [pcId]: plan.resources.focusPointsCurrent! }));
    if (plan.resources.daily) setPartyDaily(prev => ({ ...prev, [pcId]: plan.resources.daily! }));
    if (hs.utilitySpell.minutes) setRestClock(clock => advanceMinutes(clock, hs.utilitySpell!.minutes!));
    addFlagsAndSeeds(hs.setFlagOnSuccess ? [hs.setFlagOnSuccess] : [], hs.noticesSeedId ? [hs.noticesSeedId] : []);
    setHotspotResults(prev => commitHotspotResult(scene, prev, hs, `${choice.pc.name} casts ${plan.spell.name}: ${hs.outcomes.success}`));
  };

  // ---------- Hub Lead Launch ----------
  const handleSelectLead = (hub: HubScene, lead: HubLead) => {
    const alreadyVisited = visitedLeadIds.includes(lead.id);
    if (!alreadyVisited && timeSegmentsUsed + lead.timeCostSegments > hub.maxTimeSegments) return;
    if (!alreadyVisited) {
      setVisitedLeadIds((prev) => [...prev, lead.id]);
      setTimeSegmentsUsed((t) => t + lead.timeCostSegments);
      const elapsed = lead.timeCostSegments * (hub.segmentMinutes ?? 60);
      if (elapsed > 0) {
        advanceClockWithFatigue(elapsed, `Lead: ${lead.title} (${formatDuration(elapsed)}).`);
      }
    }
    navigateToNode(lead.targetNodeId);
  };

  // ---------- Multi-Turn & Multi-Topic Conversation Option ----------
  const handleDialogueOption = (scene: ConversationScene, optId: string) => {
    const turn = convTurnId ? scene.turns[convTurnId] : null;
    const opt = turn?.options.find((o) => o.id === optId);
    const actor = opt ? resolveSkillActor(opt.skill, opt.requiresTraitOrBgKeyword) : undefined;
    if (!turn || !opt || !actor) return;
    if (askedOptionIds.includes(opt.id)) return;

    let text = opt.outcomes.success;
    let succeeded = true;
    const secret = Boolean(opt.isSecret);
    let gmDetail: string | undefined;

    if (opt.skill && opt.dc) {
      const mod = actor.skills?.[opt.skill]?.modifier ?? 0;
      if (opt.isSecret) {
        const secretRoll = rollSecretCheck(mod, opt.dc);
        const { degree } = secretRoll;
        gmDetail = `${actor.name} · ${opt.skill}: ${formatSecretRollText(secretRoll)}${
          degree === 'criticalFailure' ? ' (impression may be misleading)' : ''
        }`;
        succeeded = degree === 'success' || degree === 'criticalSuccess';
        text =
          (degree === 'criticalSuccess' && opt.outcomes.criticalSuccess) ||
          (degree === 'success' && opt.outcomes.success) ||
          (degree === 'criticalFailure' && opt.outcomes.criticalFailure) ||
          opt.outcomes.failure ||
          opt.outcomes.success;
      } else {
        const nat = rollD20();
        const deg = evaluateDegreeOfSuccess(nat, nat + mod, opt.dc);
        succeeded = deg === 'success' || deg === 'criticalSuccess';
        const narrative =
          (deg === 'criticalSuccess' && opt.outcomes.criticalSuccess) ||
          (deg === 'success' && opt.outcomes.success) ||
          (deg === 'criticalFailure' && opt.outcomes.criticalFailure) ||
          opt.outcomes.failure ||
          opt.outcomes.success;
        text = `[${actor.name}: ${opt.skill} ${nat + mod} vs DC ${opt.dc} → ${degreeLabel(deg)}] ${narrative}`;
      }
    }

    if (opt.choice) {
      // A party decision only gets a named speaker when the player picked one (or a skill picked one).
      const voicedBy =
        (opt.choice.scope ?? 'party') === 'party' && isAutoBest && !opt.skill ? undefined : actor;
      recordStoryChoice(opt.choice, voicedBy, scene.title, turn.speakerName);
    }

    if (succeeded) {
      addFlagsAndSeeds(
        opt.setsFlag ? [opt.setsFlag] : [],
        opt.noticesSeedId ? [opt.noticesSeedId] : []
      );
      playSfx('hit');
    } else {
      playSfx('miss');
    }

    setAskedOptionIds((prev) => (prev.includes(opt.id) ? prev : [...prev, opt.id]));

    const nextEntries: ConvLogEntry[] = [
      { speaker: actor.name, text: opt.label, isPc: true },
      {
        speaker: secret ? 'Impression' : turn.speakerName,
        speakerRole: secret ? undefined : turn.speakerRole,
        npcId: secret ? undefined : scene.npcId,
        text,
        isSecret: secret,
        gmDetail,
      },
    ];

    if (opt.stayOnTurn) {
      setConvCompleted(false);
    } else if (opt.nextTurnId && scene.turns[opt.nextTurnId]) {
      const nextTurn = scene.turns[opt.nextTurnId];
      setConvTurnId(opt.nextTurnId);
      nextEntries.push({
        speaker: nextTurn.speakerName,
        speakerRole: nextTurn.speakerRole,
        npcId: scene.npcId,
        text: nextTurn.text,
        hubPrompt: nextTurn.isTopicHub ? nextTurn.hubPrompt : undefined,
      });
    } else {
      setConvCompleted(true);
    }

    setConvTranscript((prev) => [...prev, ...nextEntries]);
  };

  // ---------- End-of-Session Reflection ----------
  const reflection = selectReflectionQuestion(session, sessionFlags, storyChoices);

  const buildReflectionNotes = (): CharacterNote[] =>
    party
      .filter((pc) => reflectionAnswers[pc.id]?.trim())
      .map((pc) => ({
        id: `note-reflection-${session.id}-${pc.id}`,
        characterId: pc.id,
        characterName: pc.name,
        sessionNumber: session.sessionNumber,
        kind: 'reflection' as const,
        prompt: reflection.question,
        text: reflectionAnswers[pc.id].trim(),
        source: session.title,
        createdAt: new Date().toISOString(),
      }));

  // ---------- Build Debrief Record & Per-Character Changes ----------
  const buildCompletedRecord = (debrief: DebriefScene): CompletedSessionRecord => {
    const hubNode = Object.values(session.nodes).find((n): n is HubScene => n.type === 'hub');
    const skippedLeads = hubNode
      ? hubNode.leads.filter((l) => !visitedLeadIds.includes(l.id)).map((l) => l.title)
      : [];

    const allSeedIds = session.foreshadowingSeeds.map((s) => s.id);
    const missedSeeds = allSeedIds.filter((id) => !noticedSeeds.includes(id));

    const earnedXpFinal = session.advancementXp ?? (totalEarnedXp > 0 ? totalEarnedXp : debrief.xpAward);

    const perCharacterDeltas: PerCharacterSessionDelta[] = party.map((pc) => {
      const nextXp = pc.xp + earnedXpFinal;
      const leveledUp = nextXp >= 1000;
      const newLevel = leveledUp ? pc.level + 1 : pc.level;
      const claimed = lootFound.filter((l) => l.assignedToPcId === pc.id).map((l) => l.name);
      const bought = (purchasedConsumablesByPc[pc.id] ?? []).map((b) => `${b.name} (Purchased)`);
      const used = consumablesUsedByPc[pc.id] ?? [];
      const ties: string[] = [];
      if (
        sessionFlags.includes('valsin_impressed') ||
        sessionFlags.includes('s3_vexen_captured') ||
        sessionFlags.includes('s3_watch_warrant') ||
        session.sessionNumber === 1
      ) {
        ties.push('Venture-Captain Ambrus Valsin (Friendly)');
      }
      if (sessionFlags.includes('masters_tactics_boon') || sessionFlags.includes('sparring_trial_won')) {
        ties.push('Master Marcos Farabellus (Impressed)');
      }
      if (sessionFlags.includes('kreighton_bypass_rubbing')) {
        ties.push('Master Kreighton Shaine (Friendly)');
      }
      if (
        sessionFlags.includes('tessa_vault_key') ||
        sessionFlags.includes('tessa_scholar_bond') ||
        sessionFlags.includes('s2_cellar_climax_won') ||
        sessionFlags.includes('s3_ledger_intact') ||
        sessionFlags.includes('s3_vault_cipher_known') ||
        sessionFlags.includes('s4_stake_preserved')
      ) {
        ties.push('Archivist Tessa Vane (Friendly)');
      }
      if (
        sessionFlags.includes('secret_stair_discovered') ||
        sessionFlags.includes('s2_bonds_burned') ||
        sessionFlags.includes('s2_bonds_split') ||
        sessionFlags.includes('s2_lantern_key_gained') ||
        sessionFlags.includes('s4_dalen_loyal')
      ) {
        ties.push('Scout Dalen Korr (Helpful)');
      }
      if (sessionFlags.includes('s2_calisro_ally') || sessionFlags.includes('s3_diobel_ship_named') || sessionFlags.includes('s4_act1_complete')) {
        ties.push('Venture-Captain Calisro Benarry (Friendly)');
      }
      if (sessionFlags.includes('s2_lantern_ward_known')) {
        ties.push('Master Sorrina Westyr (Friendly)');
      }
      if (sessionFlags.includes('s2_milo_forgiven') || sessionFlags.includes('s2_milo_tribunal') || sessionFlags.includes('s2_milo_spotter')) {
        ties.push('Courier Milo Fenwick (Grateful)');
      }
      if (sessionFlags.includes('s3_floorplan_secured')) {
        ties.push('Puddles Dockfolk & Barge-Pilots (Friendly)');
      }
      if (sessionFlags.includes('s4_caravan_guild_ally') || sessionFlags.includes('s4_caravan_ambush_cleared')) {
        ties.push('Kortos Pilgrim Caravan Guild (Grateful)');
      }

      return {
        characterId: pc.id,
        characterName: pc.name,
        previousLevel: pc.level,
        newLevel,
        leveledUp,
        xpGained: earnedXpFinal,
        goldGained: debrief.goldAwardPerPc,
        lootClaimed: [...claimed, ...bought],
        consumablesUsed: used,
        reputationChange: `+${debrief.reputationAward} ${debrief.factionAffected}`,
        newNpcTies: ties,
      };
    });

    return {
      sessionId: session.id,
      sessionNumber: session.sessionNumber,
      title: session.title,
      completedAt: new Date().toISOString(),
      trialMetrics: {
        schemaVersion: session.schemaVersion ?? 0,
        activeSeconds: Math.round(trialActiveMs / 1000),
        timingPartial: trialTimingPartial,
        earnedXp: totalEarnedXp,
        combatsCompleted: xpLedger.filter(entry => entry.category === 'combat').length,
        bypassesCompleted: xpLedger.filter(entry => entry.id.startsWith('xp-route-')).length,
      },
      partyIds: party.map((p) => p.id),
      partyNames: party.map((p) => p.name),
      visitedNodes,
      skippedLeads,
      flagsEarned: sessionFlags.filter((f) => !campaign.worldFlags.includes(f)),
      noticedSeeds,
      missedSeeds,
      adjudicationNotes,
      chronicleSummary: debrief.baseSummary,
      perCharacterDeltas,
      storyChoices,
      reflectionQuestion: reflection.question,
    };
  };

  if (!restrictedAuthority.ok) return <div role="alert" className="p-6 space-y-3"><p>Restricted spell resources are invalid: {restrictedAuthority.reason}. Session progress was not overwritten.</p><button type="button" onClick={onExitToLodge}>Return to Grand Lodge</button></div>;

  if (!currentNode) {
    return (
      <div className="max-w-3xl mx-auto p-6 text-center space-y-3">
        <p className="text-sm text-[#9CA3AF]">Scene node not found.</p>
        <button type="button" onClick={onExitToLodge} className="px-4 py-2 rounded-md bg-[#D4A24C] text-[#11141B] text-sm font-semibold">
          Return to Grand Lodge
        </button>
      </div>
    );
  }

  const isCombatScene = currentNode.type === 'combat';
  const highestPartyLevel = Math.max(...party.map((p) => p.level), 1);
  const canAccessOutfitter =
    OUTFITTER_NODE_IDS.has(currentNode.id) ||
    (session.sessionNumber > 1 && (currentNode.type === 'hub' || currentNode.type === 'conversation'));

  return (
    <div
      className={
        isCombatScene
          ? 'max-w-[1440px] mx-auto px-1.5 sm:px-4 py-1 pb-1.5 space-y-1.5'
          : 'max-w-[1440px] mx-auto px-2.5 md:px-5 py-2 pb-4 space-y-2.5'
      }
    >
      {/* Slim Single-Row Session Context Bar */}
      <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF] pb-1 border-b border-white/10 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-display font-bold text-[#F3F4F6] whitespace-nowrap">
            S{session.sessionNumber}: <span className="hidden sm:inline">{session.title}</span>
            <span className="sm:hidden">{session.title.split(' ').slice(0, 2).join(' ')}</span>
          </span>
          <span className="hidden md:inline whitespace-nowrap">
            · {formatSessionLevelLabel(session.levelRange, true)}
          </span>
          {subtierTemplate !== 'none' && (
            <span className="text-[#E5B85C] capitalize whitespace-nowrap">· {subtierTemplate}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            {...longPressProps(() => ({
              title: 'Expedition XP Progress',
              subtitle: 'PF2e Remastered Advancement',
              badge: `${totalEarnedXp} / ${session.advancementXp ?? 500} XP`,
              accent: 'gold',
              stats: [
                { label: 'Earned', value: `${totalEarnedXp} XP` },
                { label: 'Target', value: `${session.advancementXp ?? 500} XP` },
                { label: 'Entries', value: `${xpLedger.length}` },
              ],
              sections: [
                {
                  heading: 'Earned Milestones',
                  body:
                    xpLedger.length > 0
                      ? xpLedger.map((e) => `• +${e.xp} XP — ${e.label}`).join('\n')
                      : 'Complete briefings, encounters, investigations, and discoveries to earn XP.',
                },
              ],
            }))}
            onClick={() => setShowXpDrawer((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 min-h-[28px] rounded bg-[#1A1F2B] border border-[#D4A24C]/35 text-[#E5B85C] font-mono tabular-nums text-[11px] whitespace-nowrap cursor-pointer"
            title="View PF2e Remastered XP breakdown earned so far"
          >
            <Award className="w-3 h-3 shrink-0" />
            <span>{totalEarnedXp}/{session.advancementXp ?? 500}</span>
          </button>
          {canAccessOutfitter && (
            <button
              type="button"
              {...longPressProps(() => ({
                title: 'Quartermaster & Outfitter',
                subtitle: 'Absalom Expedition Supplies',
                badge: `${goldPurseGp} gp`,
                accent: 'gold',
                sections: [
                  {
                    heading: 'Supply Stipend',
                    body: `Your squad currently holds ${goldPurseGp} gp for rotating supplies and equipment. Combat-ready supplies appear inside combat; other equipment goes to the vault.`,
                  },
                ],
              }))}
              onClick={() => {
                setShowOutfitter((v) => !v);
                setShowRecoveryBar(false);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 min-h-[28px] rounded bg-[#D4A24C]/15 hover:bg-[#D4A24C]/25 border border-[#D4A24C]/45 text-[#E5B85C] font-semibold text-[11px] whitespace-nowrap cursor-pointer"
              title="Buy potions, bombs, scrolls, and talismans for your squad"
            >
              <ShoppingBag className="w-3 h-3 shrink-0" />
              <span className="font-mono tabular-nums">
                <span className="hidden sm:inline">Outfitter </span>
                {goldPurseGp} gp
              </span>
            </button>
          )}
          {currentNode.type !== 'combat' && currentNode.type !== 'debrief' && (
            currentRestRules.availability === 'none' ? (
              <span
                className="inline-flex items-center gap-1 px-2 py-1 min-h-[28px] rounded bg-[#1A1F2B] border border-white/10 text-[#9CA3AF] text-[11px] whitespace-nowrap"
                title={currentRestRules.reason}
              >
                <Clock className="w-3 h-3 shrink-0 text-[#E5B85C]" />
                <span className="hidden sm:inline">Day {restClock.day} · No Rest</span>
                <span className="sm:hidden">No Rest</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowRecoveryBar((v) => !v);
                  setShowOutfitter(false);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 min-h-[28px] rounded border text-[11px] whitespace-nowrap cursor-pointer ${
                  currentRestRules.recommendLongRest
                    ? 'bg-[#7C8CF0]/20 border-[#7C8CF0]/60 text-[#C7D2FE] font-semibold'
                    : restClock.minutesSinceDailyPrep >= FATIGUE_WARNING_MINUTES
                    ? 'bg-[#D4A24C]/20 border-[#D4A24C]/50 text-[#E5B85C]'
                    : 'bg-[#1A1F2B] border-white/15 text-[#62C38E]'
                }`}
                title={currentRestRules.reason}
              >
                {currentRestRules.recommendLongRest ? (
                  <Moon className="w-3 h-3 shrink-0" />
                ) : (
                  <Heart className="w-3 h-3 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {currentRestRules.recommendLongRest
                    ? `Camp Rest · Day ${restClock.day}`
                    : `Rest · Day ${restClock.day}`}
                </span>
                <span className="sm:hidden">Rest</span>
              </button>
            )
          )}
          {confirmRestart ? (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={handleRestartSession}
                className="px-2 py-1 min-h-[28px] rounded bg-[#E26A66]/20 border border-[#E26A66]/50 text-[#E26A66] text-[11px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestart(false)}
                className="px-2 py-1 min-h-[28px] rounded bg-white/5 text-[#9CA3AF] text-[11px] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRestart(true)}
              className="inline-flex items-center gap-1 px-2 py-1 min-h-[28px] rounded bg-white/5 hover:bg-white/10 text-[#9CA3AF] text-[11px] whitespace-nowrap cursor-pointer"
              title="Reset this session back to the beginning"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span className="hidden sm:inline">Restart</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExitToLodge}
            className="px-2 py-1 min-h-[28px] rounded bg-white/5 hover:bg-white/10 text-[#B4BAC6] text-[11px] whitespace-nowrap cursor-pointer"
          >
            <span className="hidden sm:inline">Pause to Lodge</span>
            <span className="sm:hidden">Lodge</span>
          </button>
        </div>
      </div>

      {/* Collapsible PF2e Remastered Live XP Ledger */}
      {showXpDrawer && (
        <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/40 p-3.5 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#E5B85C]">
                Expedition XP Ledger (PF2e Remastered)
              </h3>
              <p className="text-[11px] text-[#9CA3AF]">
                Earned from combats (60 Low · 80 Moderate · 120 Severe), accomplishments (10 Minor · 30 Moderate), and hidden discoveries (10 XP).
              </p>
            </div>
            <span className="font-mono tabular-nums text-sm font-bold text-[#62C38E]">
              {totalEarnedXp} / {session.advancementXp ?? 500} XP
            </span>
          </div>
          {xpLedger.length === 0 ? (
            <p className="text-[#9CA3AF]">
              No XP logged yet—complete briefings, combats, Absalom leads, and discoveries to earn XP toward your Confirmation.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
              {xpLedger.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded bg-[#11141B] border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <span className="text-[#D1D5DB] truncate">{entry.label}</span>
                  <span className="font-mono tabular-nums font-semibold text-[#62C38E] shrink-0">
                    +{entry.xp} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Quartermaster Bramble & Grand Bazaar Outfitter Shop */}
      {showOutfitter && (
        <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#E5B85C] flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span>Quartermaster Bramble &amp; Grand Bazaar Outfitter</span>
              </h3>
              <p className="text-xs text-[#B4BAC6]">
                Buy rotating supplies and equipment. Combat-ready supplies enter the agent’s pack; other gear is held for the vault after the expedition.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#11141B] border border-[#D4A24C]/45 text-xs font-mono tabular-nums text-[#E5B85C]">
              <Coins className="w-3.5 h-3.5 shrink-0" />
              <span>Party Purse: {goldPurseGp} gp</span>
            </div>
          </div>

          {/* Recipient Agent Selector */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span className="text-[11px] font-semibold text-[#9CA3AF] shrink-0">Equip:</span>
            {party.map((pc) => {
              const targetId = outfitterPcId || party[0]?.id || '';
              const isSelected = targetId === pc.id;
              const boughtCount = (purchasedConsumablesByPc[pc.id] ?? []).length;
              return (
                <button
                  key={pc.id}
                  type="button"
                  {...longPressProps(() => buildCharacterInspect(pc))}
                  onClick={() => setOutfitterPcId(pc.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[32px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#D4A24C] text-[#11141B]'
                      : 'bg-[#11141B] text-[#F3F4F6] border border-white/15 hover:bg-white/5'
                  }`}
                >
                  <span>{pc.name}</span>
                  <span className={`font-mono text-[10px] ${isSelected ? 'text-[#11141B]/80' : 'text-[#9CA3AF]'}`}>
                    ({pc.className}{boughtCount > 0 ? ` · +${boughtCount}` : ''})
                  </span>
                </button>
              );
            })}
          </div>

          <MerchantShop campaignId={campaign.id} sessionNumber={session.sessionNumber} partyLevel={highestPartyLevel}
            gold={goldPurseGp} recipient={party.find(p=>p.id===outfitterPcId)?.id??party[0]?.id??''} onBuy={handleBuySupply}/>
          {lootFound.some(l=>l.equipmentSourceId)&&<div className="text-xs text-[#9CA3AF]">Purchased gear for the vault: {lootFound.filter(l=>l.equipmentSourceId).map(l=>l.name).join(', ')}</div>}

          {/* Squad Purchased Pack Summary with Refund Option */}
          {Object.values(purchasedConsumablesByPc).some((list) => list.length > 0) && (
            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className="text-xs font-semibold text-[#62C38E]">
                Purchased Expedition Supplies (Ready for Combat)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {party.flatMap((pc) =>
                  (purchasedConsumablesByPc[pc.id] ?? []).map((bought) => (
                    <div
                      key={bought.id}
                      {...longPressProps(() => buildConsumableInspect(bought))}
                      className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#11141B] border border-white/10 text-[11px] text-[#D1D5DB]"
                    >
                      <span>
                        <strong className="text-[#F3F4F6]">{pc.name}:</strong> {bought.name}
                      </span>
                      <button
                        type="button"
                        disabled={(consumablesUsedByPc[pc.id]??[]).includes(bought.name)}
                        onClick={() => handleRefundSupply(pc.id, bought.id)}
                        className="text-[#E5B85C] hover:underline font-medium cursor-pointer"
                      >
                        Refund +{bought.priceGp ?? 0} gp
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {dailyPrep && (
        <DailyPreparationsPanel
          characters={party.map((p) => ({ ...p, spellcasters: partyCasters[p.id] ?? p.spellcasters, daily: partyDaily[p.id] }))}
          mode="daily"
          restSummary={dailyPrep.summary}
          onSave={handleSaveDailyPrep}
          onClose={() => setDailyPrep(null)}
        />
      )}

      {/* Rests (10-minute and nightly) & Loot Drawer */}
      {showRecoveryBar && (
        <section className="rounded-xl bg-[#1A1F2B] border border-[#62C38E]/40 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <h3 className="font-display text-sm font-bold text-[#62C38E]">Rest, Recovery &amp; Loot</h3>
              <p className="text-xs text-[#9CA3AF]">
                10-minute rests run in parallel: while one medic Treats Wounds or Repairs a shield, allies Refocus (+1 Focus) and gather vials.
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#9DB4FF]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formatClock(restClock)}
                  {restClock.shortRestsToday > 0 && ` · ${restClock.shortRestsToday} short rest${restClock.shortRestsToday === 1 ? '' : 's'} today`}
                </span>
                {currentRestRules.maxShortRests !== null && currentRestRules.availability !== 'none' && (
                  <span className="text-[#E5B85C] font-semibold">
                    Window here: {shortRestCheck.remaining ?? 0}/{currentRestRules.maxShortRests} short rests ({(shortRestCheck.remaining ?? 0) * 10} min left)
                  </span>
                )}
                {restClock.minutesSinceDailyPrep >= FATIGUE_WARNING_MINUTES && (
                  <span className="text-[#F87171] font-semibold">
                    {isFatiguedFromAwakeTime(restClock)
                      ? 'Fatigued (16h+ awake — needs 8-hour rest)'
                      : 'Approaching 16-hour Fatigue — plan an overnight rest'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#B4BAC6]">
                {currentRestRules.reason}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={!shortRestCheck.allowed}
                onClick={handleShortRest}
                title={shortRestCheck.reason ?? '10-minute rest: Refocus +1 Focus Point, gather vials, and clear Wounded if at full HP'}
                className="px-3 py-2 min-h-[38px] rounded-md bg-[#62C38E]/20 border border-[#62C38E]/40 text-xs font-semibold text-[#62C38E] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                10-minute rest (Refocus +1)
              </button>
              {confirmDailyRest && dailyRestCheck.allowed ? (
                <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-[#7C8CF0]/40 bg-[#7C8CF0]/10 px-2 py-1">
                  <button
                    type="button"
                    onClick={handleDailyRest}
                    className="px-2.5 py-1.5 min-h-[32px] rounded bg-[#7C8CF0] text-[#11141B] text-[11px] font-semibold cursor-pointer"
                  >
                    Rest 8 hours
                  </button>
                  <button type="button" onClick={() => setConfirmDailyRest(false)} className="px-2 py-1.5 text-[11px] text-[#9CA3AF] cursor-pointer">
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!dailyRestCheck.allowed}
                  onClick={() => setConfirmDailyRest(true)}
                  className={`inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-md border text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    currentRestRules.recommendLongRest && dailyRestCheck.allowed
                      ? 'bg-[#7C8CF0] border-[#9DB4FF] text-[#11141B]'
                      : 'bg-[#7C8CF0]/15 border-[#7C8CF0]/40 text-[#9DB4FF]'
                  }`}
                  title={
                    dailyRestCheck.reason ??
                    '8 hours of rest: regain Con mod × level HP, refill Focus Points and spell slots, then daily preparations'
                  }
                >
                  <Moon className="w-3.5 h-3.5" /> Rest for the night (8 h)
                </button>
              )}
              {currentNode.type === 'combat' && (
                <button
                  type="button"
                  onClick={() => setShowRecoveryBar(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-bold cursor-pointer"
                >
                  <span>Begin {currentNode.encounter.title}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {party.map((pc) => {
              const hp = partyHp[pc.id] ?? pc.maxHp;
              const bestMedic = [...party]
                .filter((a) => (a.skills?.medicine?.profRank ?? 0) >= 2)
                .sort((a, b) => (b.skills?.medicine?.modifier ?? 0) - (a.skills?.medicine?.modifier ?? 0))[0];
              const bestCrafter = [...party]
                .filter((a) => (a.skills?.crafting?.profRank ?? 0) >= 2)
                .sort((a, b) => (b.skills?.crafting?.modifier ?? 0) - (a.skills?.crafting?.modifier ?? 0))[0];
              const shieldHp = pc.shield ? partyShieldHp[pc.id] ?? pc.shield.currentHp : 0;
              const lasting = (partyConditions[pc.id] ?? []).filter((c) => (c.value ?? 1) > 0);
              const cooldown = treatWoundsCooldown(restClock, pc.id);
              const casters = (partyCasters[pc.id] ?? pc.spellcasters).filter((sc) => sc.castingType !== 'innate');
              return (
                <div
                  key={pc.id}
                  {...longPressProps(() => buildCharacterInspect({ ...pc, currentHp: hp }))}
                  className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-[#F3F4F6] truncate">{pc.name}</span>
                    <span className="font-mono tabular-nums text-[#62C38E] shrink-0">
                      {hp}/{pc.maxHp}
                    </span>
                  </div>
                  {pc.focusPointsMax > 0 && (
                    <div className="text-[11px] text-[#9CA3AF]">
                      Focus: {partyFocus[pc.id] ?? pc.focusPointsMax}/{pc.focusPointsMax}
                    </div>
                  )}
                  {partyDaily[pc.id]?.staff && (
                    <div className="text-[10px] text-[#9CA3AF]">
                      {partyDaily[pc.id].staff!.name}: {partyDaily[pc.id].staff!.charges}/{partyDaily[pc.id].staff!.maxCharges} charges
                    </div>
                  )}
                  {partyDaily[pc.id]?.vials && (
                    <div className="text-[10px] text-[#9CA3AF]">
                      Vials: {partyDaily[pc.id].vials!.current}/{partyDaily[pc.id].vials!.max}
                    </div>
                  )}
                  {familiarFocusAvailable(pc, partyDaily[pc.id], restClock.day) &&
                    (partyFocus[pc.id] ?? pc.focusPointsMax) < pc.focusPointsMax && (
                      <button
                        type="button"
                        onClick={() => handleFamiliarFocus(pc)}
                        className="w-full py-1.5 min-h-[34px] rounded bg-[#7C8CF0]/15 text-[#9DB4FF] font-medium cursor-pointer"
                        title="Once per day, the familiar uses 2 actions to restore 1 Focus Point"
                      >
                        Familiar Focus (+1 Focus Point)
                      </button>
                    )}
                  {casters.map((sc, i) => {
                    const slots = slotSummary(sc);
                    if (slots.length === 0) return null;
                    return (
                      <div key={i} className="text-[10px] text-[#9CA3AF] flex flex-wrap gap-x-1.5">
                        <span>{sc.castingType === 'prepared' ? 'Prepared' : 'Slots'}:</span>
                        {slots.map((r) => (
                          <span key={r.rank} className={`tabular-nums ${r.free === 0 ? 'text-[#6B7280] line-through' : ''}`}>
                            R{r.rank} {r.free}/{r.max}
                          </span>
                        ))}
                      </div>
                    );
                  })}
                  {lasting.length > 0 && (
                    <div className="text-[10px] text-[#E5B85C]">
                      {lasting.map((c) => `${c.name}${c.value ? ` ${c.value}` : ''}`).join(', ')}
                    </div>
                  )}
                  {pc.shield && (
                    <div className="text-[10px] text-[#9CA3AF]">
                      {pc.shield.name}: {shieldHp}/{pc.shield.maxHp} HP
                      {shieldHp <= (pc.shield.brokenThreshold ?? Math.floor(pc.shield.maxHp / 2)) ? ' (broken)' : ''}
                    </div>
                  )}
                  {pc.shield && shieldHp < pc.shield.maxHp && bestCrafter && (
                    <button
                      type="button"
                      disabled={!shortRestCheck.allowed}
                      onClick={() => handleRepairShield(bestCrafter, pc)}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#8A96A8]/20 text-[#C7D2E0] font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Repair shield ({bestCrafter.name} {formatMod(bestCrafter.skills?.crafting?.modifier ?? 0)}, 10 min)
                    </button>
                  )}
                  {(hp < pc.maxHp || lasting.some((c) => c.name === 'Wounded')) && bestMedic && (
                    <button
                      type="button"
                      disabled={cooldown > 0 || !shortRestCheck.allowed}
                      onClick={() => handleTreatWounds(bestMedic, pc)}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#D4A24C]/20 text-[#E5B85C] font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {cooldown > 0
                        ? `Treated · again in ${formatDuration(cooldown)}`
                        : !shortRestCheck.allowed
                        ? 'No recovery window left'
                        : `Treat (${bestMedic.name} ${formatMod(bestMedic.skills?.medicine?.modifier ?? 0)}, 10 min)`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {restClock.log.length > 0 && (
            <details className="text-[11px] text-[#9CA3AF]">
              <summary className="cursor-pointer text-[#B4BAC6]">Rest log ({restClock.log.length})</summary>
              <ul className="mt-1 space-y-0.5">
                {restClock.log.map((e, i) => (
                  <li key={i}>
                    <span className="tabular-nums text-[#6B7280]">Day {e.day}, +{formatDuration(e.at)}:</span> {e.text}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {lootFound.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="text-xs font-semibold text-[#E5B85C] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" /> Recovered Expedition Loot
              </div>
              {lootFound.map((item) => (
                <div
                  key={item.id}
                  {...longPressProps(() => ({
                    title: item.name,
                    subtitle: 'Recovered Expedition Loot',
                    badge: `${item.gpValue} gp`,
                    accent: 'gold',
                    stats: [
                      { label: 'Value', value: `${item.gpValue} gp` },
                      {
                        label: 'Assigned To',
                        value: party.find((p) => p.id === item.assignedToPcId)?.name ?? 'Unassigned',
                      },
                    ],
                    sections: [{ heading: 'Description', body: item.description }],
                  }))}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#11141B] px-3 py-2 rounded"
                >
                  <span>
                    <strong className="text-[#F3F4F6]">{item.name}</strong> ({item.gpValue} gp) — <span className="text-[#9CA3AF]">{item.description}</span>
                  </span>
                  <select
                    value={item.assignedToPcId}
                    onChange={(e) =>
                      setLootFound((prev) =>
                        prev.map((l) => (l.id === item.id ? { ...l, assignedToPcId: e.target.value } : l))
                      )
                    }
                    className="px-2 py-1 rounded bg-[#1A1F2B] border border-white/15 text-[#E5B85C]"
                  >
                    {party.map((p) => (
                      <option key={p.id} value={p.id}>Claimed by {p.name}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {recoveryLog.length > 0 && (
            <div className="text-xs text-[#B4BAC6] space-y-0.5">
              {recoveryLog.slice(0, 4).map((l, i) => (
                <div key={i}>• {l}</div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ==================== NODE TYPE: EXPLORATION ==================== */}
      {currentNode.type === 'exploration' && (
        <div className="space-y-3">
          {/* Scene Narrative Card (Collapsible when Explorable Map is present) */}
          <div className="rounded-xl overflow-hidden bg-[#1A1F2B] border border-white/10">
            {currentNode.backdropUrl && !currentNode.mapConfig && (
              <div className="h-28 md:h-36 relative">
                <img src={currentNode.backdropUrl} alt={currentNode.title} referrerPolicy="no-referrer" className="w-full h-full object-cover opacity-80" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2B] via-[#1A1F2B]/35 to-transparent" />
                <div className="absolute bottom-2.5 left-3.5 right-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-[#E5B85C]">{currentNode.location}</div>
                  <h2 className="font-display text-lg md:text-xl font-bold text-[#F3F4F6]">{currentNode.title}</h2>
                </div>
              </div>
            )}
            {currentNode.mapConfig ? (
              <div className="px-3.5 py-2.5 space-y-1.5">
                <button
                  type="button"
                  onClick={() => setShowSceneProse((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#E5B85C] flex items-center gap-1.5">
                    {showSceneProse ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                    <span>Scene Narration · {currentNode.location}</span>
                  </span>
                  <span className="text-[11px] text-[#9CA3AF]">{showSceneProse ? 'Collapse' : 'Expand'}</span>
                </button>
                {showSceneProse && (
                  <p className="text-xs md:text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line">{currentNode.narration}</p>
                )}
              </div>
            ) : (
              <p className="p-3.5 text-xs md:text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line">{currentNode.narration}</p>
            )}
          </div>

          {currentRestRules.recommendLongRest && (
            <div className="rounded-xl bg-[#1D2436] border border-[#7C8CF0]/50 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#9DB4FF] flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5" /> Safe Camp · Overnight Rest &amp; Daily Preparations Available
                </div>
                <p className="text-xs text-[#D1D5DB]">
                  {currentRestRules.reason}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRecoveryBar(true);
                  setShowOutfitter(false);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#7C8CF0] hover:bg-[#93A3F8] text-[#11141B] text-xs font-bold cursor-pointer shrink-0"
              >
                <Moon className="w-3.5 h-3.5" /> Open Camp Rest (8 h)
              </button>
            </div>
          )}

          {/* Interactive Single-Party-Token Explorable Map */}
          {currentNode.mapConfig && activePc && (() => {
            const resolvedHere = currentNode.hotspots.filter((h) => Boolean(hotspotResults[h.id])).length;
            const reqHotspots = currentNode.minHotspotsRequired ?? 0;
            const lockReason = explorationLock(currentNode, hotspotResults);
            return (
              <ExplorationMapBoard
                key={currentNode.id}
                sceneId={currentNode.id}
                sceneTitle={currentNode.title}
                location={currentNode.location}
                mapConfig={currentNode.mapConfig}
                party={party}
                activePc={activePc}
                selectedPcId={selectedPcId}
                onSelectPc={setSelectedPcId}
                hotspots={currentNode.hotspots}
                hotspotResults={hotspotResults}
                hotspotGmDetails={hotspotGmDetails}
                onInspectHotspot={(hsId) => handleInspectHotspot(currentNode, hsId)}
                onGrantFlagsSeedsLoot={handleGrantExplorationExtras}
                storyChoices={allKnownChoices}
                onRecordChoice={(spec, actor, sourceName) =>
                  recordStoryChoice(spec, actor, currentNode.title, sourceName)
                }
                resolveNpcPortrait={resolveNpcPortrait}
                onNavigateNode={navigateToNode}
                climaxLockedReason={lockReason}
                exitLockedReason={lockReason}
                sessionFlags={sessionFlags}
                discoveredMarkerIds={discoveredMarkerIds}
                onDiscoverMarker={handleDiscoverMarker}
                partyGoldGp={goldPurseGp}
                onOpenOutfitter={
                  canAccessOutfitter
                    ? () => {
                        setShowOutfitter(true);
                        setShowRecoveryBar(false);
                      }
                    : undefined
                }
              />
            );
          })()}

          {/* Squad Story & Background Weave on Opening Scene */}
          {currentNode.id === session.startNodeId && (
            <div className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/25 px-3.5 py-2.5 space-y-2">
              <button
                type="button"
                onClick={() => setShowSquadDossier((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left"
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-[#E5B85C] flex items-center gap-1.5">
                  {showSquadDossier ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                  <span>Your Squad · {session.golarionRegion}</span>
                </span>
                <span className="text-[11px] text-[#9CA3AF]">{showSquadDossier ? 'Hide' : `${party.length} Agents`}</span>
              </button>
              {showSquadDossier && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs pt-0.5">
                  {party.map((pc) => (
                    <div key={pc.id} className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 flex items-start gap-2.5">
                      {renderAvatar(pc.portraitUrl, pc.name, pc.portraitColor, 'w-10 h-10 rounded-full ring-1 ring-[#D4A24C]/60 shrink-0')}
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold text-[#F3F4F6]">
                          {pc.name}{' '}
                          <span className="font-normal text-[#9CA3AF]">
                            · {pc.ancestry} {pc.className} ({pc.faction})
                          </span>
                        </div>
                        {pc.physicalDescription && (
                          <p className="text-[#B4BAC6] leading-snug">{pc.physicalDescription}</p>
                        )}
                        {pc.backgroundSummary && (
                          <p className="text-[#9CA3AF] leading-snug">{pc.backgroundSummary}</p>
                        )}
                        {pc.personalHooks && (
                          <p className="text-[#E5B85C]/90 italic">Hook: {pc.personalHooks}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Exploration Activity Picker (available on every exploration scene!) */}
          <div className="rounded-xl bg-[#1A1F2B] border border-white/10 px-3.5 py-2.5 space-y-2">
            <button
              type="button"
              onClick={() => setShowExplorationBar((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1.5 min-w-0">
                {showExplorationBar ? <ChevronDown className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" />}
                <span className="truncate">Exploration Activities ({party.map((p) => `${p.name}: ${p.explorationActivity}`).join(' · ')})</span>
              </span>
              <span className="text-[11px] text-[#9CA3AF] shrink-0">{showExplorationBar ? 'Hide' : 'Edit'}</span>
            </button>
            {showExplorationBar && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                {party.map((pc) => (
                  <div key={pc.id} className="rounded-lg bg-[#11141B] border border-white/10 p-2 space-y-1">
                    <div className="text-xs font-semibold text-[#F3F4F6] truncate">{pc.name}</div>
                    <select
                      value={pc.explorationActivity}
                      onChange={(e) => onUpdateExplorationActivity(pc.id, e.target.value as ExplorationActivity)}
                      className="w-full px-2 py-1.5 min-h-[34px] rounded bg-[#1A1F2B] border border-white/15 text-xs text-[#E5B85C]"
                    >
                      {EXPLORATION_ACTIVITIES.map((act) => (
                        <option key={act} value={act}>{act}</option>
                      ))}
                    </select>
                    <div className="text-[10px] text-[#9CA3AF] leading-snug">
                      {EXPLORATION_ACTIVITY_HINTS[pc.explorationActivity]}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {currentNode.hotspots.some(h => h.utilitySpell) && (
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3 space-y-2">
              <h3 className="text-sm font-semibold text-[#E5B85C]">Magical approaches</h3>
              {currentNode.hotspots.filter(h => h.utilitySpell).map(h => (
                <div key={h.id} className="rounded bg-[#11141B] p-2 space-y-1.5 text-xs">
                  <p className="text-[#F3F4F6] font-semibold">{h.label}</p><p className="text-[#9CA3AF]">{h.description}</p>
                  {hotspotResults[h.id] ? <p className="text-[#E5B85C]">{hotspotResults[h.id]}</p> : utilityChoices(h).length ? (
                    <div className="flex flex-wrap gap-1">{utilityChoices(h).map(({pc,option,rank}) => (
                      <button key={pc.id+option.key+rank} type="button" onClick={() => handleUtilitySpell(currentNode,h.id,pc.id,option.key,rank)} className="px-2 py-2 rounded bg-[#D4A24C] text-[#11141B] font-semibold">{pc.name} · {option.spell.name}{option.kind === 'cantrip' ? ' (cantrip)' : ` (rank ${rank})`}</button>
                    ))}</div>
                  ) : <p className="text-[#9CA3AF]">No eligible prepared or available spell; use the ordinary approaches.</p>}
                </div>
              ))}
            </div>
          )}
          {/* Classic Hotspot List (when scene has no spatial map) + Always-Available Continue Bar */}
          {!currentNode.mapConfig ? (
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] shrink-0">
                  Agent:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPcId('auto')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    isAutoBest ? 'bg-[#D4A24C] text-[#11141B]' : 'bg-[#11141B] text-[#F3F4F6] border border-white/10'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Auto</span>
                </button>
                {party.map((pc) => (
                  <button
                    key={pc.id}
                    type="button"
                    {...longPressProps(() => buildCharacterInspect(pc))}
                    onClick={() => setSelectedPcId(pc.id)}
                    className={`px-2.5 py-1 min-h-[32px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      !isAutoBest && activePc?.id === pc.id ? 'bg-[#D4A24C] text-[#11141B]' : 'bg-[#11141B] text-[#F3F4F6] border border-white/10'
                    }`}
                  >
                    {pc.name}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {currentNode.hotspots.filter(hs => !hs.utilitySpell).map((hs) => {
                  const res = hotspotResults[hs.id];
                  const check = resolveExplorationCheck(hs, party, selectedPcId);
                  const actor = check?.actor ?? activePc;
                  const mod = check?.modifier ?? 0;
                  return (
                    <div
                      key={hs.id}
                      {...longPressProps(() => ({
                        title: hs.label,
                        subtitle: hs.skill ? `${(check?.label ?? hs.skill).toUpperCase()} Investigation` : 'Scene Hotspot',
                        badge: hs.skill ? `${formatMod(mod)}${hs.isSecret ? ' (Secret)' : ` vs DC ${(check?.dc ?? hs.dc)}`}` : undefined,
                        accent: res ? 'green' : 'gold',
                        stats: hs.isSecret ? [{ label: 'True DC', value: `DC ${(check?.dc ?? hs.dc) ?? '—'}`, dmOnly: true }] : undefined,
                        sections: [
                          { heading: 'Description', body: hs.description },
                          ...(res ? [{ heading: 'Findings', body: res }] : []),
                        ],
                      }))}
                      className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-1.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-[#F3F4F6]">{hs.label}</div>
                          <p className="text-xs text-[#9CA3AF] mt-0.5">{hs.description}</p>
                        </div>
                        {!res && (
                          <button
                            type="button"
                            onClick={() => handleInspectHotspot(currentNode, hs.id)}
                            className="px-3 py-1.5 min-h-[36px] rounded-md bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] border border-[#D4A24C]/45 text-xs font-semibold text-[#E5B85C] shrink-0 cursor-pointer"
                          >
                            {hs.skill
                              ? `${isAutoBest && actor ? `${actor.name} · ` : ''}${check?.label ?? hs.skill} (${formatMod(mod)}${hs.isSecret ? '' : ` vs DC ${(check?.dc ?? hs.dc)}`})`
                              : 'Inspect'}
                            {dmMode && hs.isSecret && <span className="ml-1 opacity-60 italic">[DM: DC {(check?.dc ?? hs.dc)}]</span>}
                          </button>
                        )}
                      </div>
                      {res && (
                        <div className="text-xs text-[#E5B85C] bg-[#D4A24C]/10 border border-[#D4A24C]/25 rounded p-2 leading-relaxed">
                          {res}
                        </div>
                      )}
                      {dmMode && hotspotGmDetails[hs.id] && (
                        <div className={`text-[11px] ${DM_DIM_TEXT_CLASS}`}>
                          <DmTag /> {hotspotGmDetails[hs.id]}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {(() => {
                const resolvedHere = currentNode.hotspots.filter((h) => Boolean(hotspotResults[h.id])).length;
                const reqHotspots = currentNode.minHotspotsRequired ?? 0;
                const locked = Boolean(explorationLock(currentNode, hotspotResults));
                return (
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                    {locked ? (
                      <span className="text-xs text-[#E5B85C]">
                        {currentNode.minHotspotsHint ||
                          `Investigate at least ${reqHotspots} clue(s) before proceeding (${resolvedHere}/${reqHotspots}).`}
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => navigateToNode(currentNode.nextNodeId)}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] disabled:cursor-not-allowed text-[#11141B] text-sm font-semibold"
                    >
                      <span>{routeFor(currentNode.nextNodeId)?.label ?? (currentNode.nextLabel || 'Continue')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                );
              })()}
            </div>
          ) : (() => {
            const resolvedHere = currentNode.hotspots.filter((h) => Boolean(hotspotResults[h.id])).length;
            const reqHotspots = currentNode.minHotspotsRequired ?? 0;
            const locked = Boolean(explorationLock(currentNode, hotspotResults));
            return (
              <div className="flex flex-wrap items-center justify-between gap-2">
                {locked ? (
                  <span className="text-xs text-[#E5B85C]">
                    {currentNode.minHotspotsHint ||
                      `Investigate at least ${reqHotspots} clue(s) on the map before advancing (${resolvedHere}/${reqHotspots}).`}
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => navigateToNode(currentNode.nextNodeId)}
                  className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] disabled:cursor-not-allowed text-[#11141B] text-sm font-semibold whitespace-nowrap cursor-pointer"
                >
                  <span>{routeFor(currentNode.nextNodeId)?.label ?? (currentNode.nextLabel || 'Continue')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })()}

          {currentNode.optionalPuzzle && (
            <OptionalPuzzlePanel
              key={currentNode.optionalPuzzle.id}
              puzzle={currentNode.optionalPuzzle}
              party={party}
              sessionFlags={sessionFlags}
              solved={sessionFlags.includes(currentNode.optionalPuzzle.setsFlagOnSolve)}
              onBypassAttempt={(hint) => {
                const id = currentNode.optionalPuzzle!.id;
                addFlagsAndSeeds(['puzzle-bypass-attempt:' + id, ...(hint ? ['puzzle-bypass-hint:' + id] : [])], []);
              }}
              onSolve={(res) => {
                addFlagsAndSeeds([res.flag], res.noticesSeedId ? [res.noticesSeedId] : []);
                awardXp({
                  id: `xp-puzzle-${currentNode.optionalPuzzle!.id}`,
                  label: `Secret Solved: ${currentNode.optionalPuzzle!.title}`,
                  xp: 30,
                  category: 'discovery',
                });
                if (res.lootReward) {
                  const gpMatch = res.lootReward.name.match(/(\d+)\s*gp/i);
                  if (gpMatch) setGoldPurseGp((g) => g + parseInt(gpMatch[1], 10));
                  setLootFound((prev) => [
                    ...prev,
                    {
                      id: `puzzle-loot-${Date.now()}`,
                      ...res.lootReward!,
                      assignedToPcId: party[0]?.id ?? '',
                    },
                  ]);
                }
              }}
            />
          )}
        </div>
      )}

      {/* ==================== NODE TYPE: NON-LINEAR HUB ==================== */}
      {currentNode.type === 'hub' && (
        <div className="space-y-3">
          <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#E5B85C]">{currentNode.location}</div>
                <h2 className="font-display text-lg md:text-xl font-bold text-[#F3F4F6]">{currentNode.title}</h2>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#11141B] border border-[#D4A24C]/40 text-xs font-mono tabular-nums text-[#E5B85C]">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  Time: {Math.max(0, currentNode.maxTimeSegments - timeSegmentsUsed)} / {currentNode.maxTimeSegments} Segments
                </span>
              </div>
            </div>
            <p className="text-xs md:text-sm text-[#B4BAC6] leading-relaxed whitespace-pre-line">{currentNode.narration}</p>
          </div>

          {/* Interactive Single-Party-Token Absalom District Exploration Map */}
          {currentNode.mapConfig && activePc && (() => {
            const minReq = currentNode.minTimeSegmentsRequired ?? 0;
            const remainingReq = Math.max(0, minReq - timeSegmentsUsed);
            const climaxLockReason =
              remainingReq > 0
                ? `Complete at least ${remainingReq} more Absalom Confirmation lead${remainingReq === 1 ? '' : 's'} before marching north (${timeSegmentsUsed}/${minReq} required).`
                : null;
            return (
              <ExplorationMapBoard
                key={currentNode.id}
                sceneId={currentNode.id}
                sceneTitle={currentNode.title}
                location={currentNode.location}
                mapConfig={currentNode.mapConfig}
                party={party}
                activePc={activePc}
                selectedPcId={selectedPcId}
                onSelectPc={setSelectedPcId}
                onGrantFlagsSeedsLoot={handleGrantExplorationExtras}
                storyChoices={allKnownChoices}
                onRecordChoice={(spec, actor, sourceName) =>
                  recordStoryChoice(spec, actor, currentNode.title, sourceName)
                }
                resolveNpcPortrait={resolveNpcPortrait}
                hubLeads={currentNode.leads}
                visitedLeadIds={visitedLeadIds}
                timeRemaining={Math.max(0, currentNode.maxTimeSegments - timeSegmentsUsed)}
                onSelectHubLead={(lead) => handleSelectLead(currentNode, lead)}
                onNavigateNode={navigateToNode}
                climaxLockedReason={climaxLockReason}
                sessionFlags={sessionFlags}
                discoveredMarkerIds={discoveredMarkerIds}
                onDiscoverMarker={handleDiscoverMarker}
                partyGoldGp={goldPurseGp}
                onOpenOutfitter={() => {
                  setShowOutfitter(true);
                  setShowRecoveryBar(false);
                }}
              />
            );
          })()}

          {/* Collapsible Leads Grid */}
          <div className="rounded-xl bg-[#1A1F2B] border border-white/10 px-3.5 py-2.5 space-y-2.5">
            <button
              type="button"
              onClick={() => setShowHubLeadCards((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-[#E5B85C] flex items-center gap-1.5">
                {showHubLeadCards ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                <span>Confirmation Docket Leads ({visitedLeadIds.length}/{currentNode.leads.length} Visited)</span>
              </span>
              <span className="text-[11px] text-[#9CA3AF]">{showHubLeadCards ? 'Collapse' : 'Expand List'}</span>
            </button>

            {showHubLeadCards && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {currentNode.leads.map((lead) => {
                  const visited = visitedLeadIds.includes(lead.id);
                  const outOfTime = !visited && timeSegmentsUsed + lead.timeCostSegments > currentNode.maxTimeSegments;
                  return (
                    <div
                      key={lead.id}
                      {...longPressProps(() => ({
                        title: lead.title,
                        subtitle: `${lead.category} · ${lead.location}`,
                        badge: visited ? 'Completed' : `${lead.timeCostSegments} Seg`,
                        accent: visited ? 'green' : 'gold',
                        stats: [
                          { label: 'Category', value: lead.category },
                          { label: 'Location', value: lead.location },
                          { label: 'Time Cost', value: `${lead.timeCostSegments} Segment` },
                        ],
                        sections: [{ heading: 'Docket Brief', body: lead.description }],
                      }))}
                      className={`rounded-lg p-3 border flex flex-col justify-between gap-2.5 ${
                        visited
                          ? 'bg-[#11141B]/70 border-[#62C38E]/35'
                          : outOfTime
                          ? 'bg-[#11141B]/40 border-white/5 opacity-60'
                          : 'bg-[#11141B] border-white/15 hover:border-[#D4A24C]/50'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-[11px] text-[#E5B85C]">
                          <span>{lead.category} · {lead.location}</span>
                          <span className="font-mono tabular-nums">
                            {visited ? 'Completed' : `${lead.timeCostSegments} Segment`}
                          </span>
                        </div>
                        <h3 className="font-display text-sm md:text-base font-bold text-[#F3F4F6]">{lead.title}</h3>
                        <p className="text-xs text-[#B4BAC6] leading-snug">{lead.description}</p>
                      </div>
                      <button
                        type="button"
                        disabled={outOfTime}
                        onClick={() => handleSelectLead(currentNode, lead)}
                        className={`w-full py-2 min-h-[36px] rounded-md text-xs font-semibold transition-colors ${
                          visited
                            ? 'bg-white/5 text-[#62C38E]'
                            : outOfTime
                            ? 'bg-white/5 text-[#6B7280] cursor-not-allowed'
                            : 'bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] border border-[#D4A24C]/40 text-[#E5B85C]'
                        }`}
                      >
                        {visited ? 'Revisit Lead' : outOfTime ? 'No Time Remaining' : 'Pursue Lead'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Act II Expedition Launch Banner (Unlocked once minimum leads completed) */}
          {(() => {
            const minReq = currentNode.minTimeSegmentsRequired ?? 0;
            const remainingReq = Math.max(0, minReq - timeSegmentsUsed);
            const climaxLocked = remainingReq > 0;
            return (
              <div
                className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  climaxLocked
                    ? 'bg-[#161B26] border-white/15'
                    : 'bg-[#1F2636] border-[#D4A24C]/55'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="text-xs uppercase tracking-wider text-[#E5B85C] font-semibold flex items-center gap-1.5">
                    <Swords className="w-3.5 h-3.5" />
                    <span>
                      {climaxLocked
                        ? `Act II Locked · Complete ${remainingReq} More Lead${remainingReq === 1 ? '' : 's'} (${timeSegmentsUsed}/${minReq})`
                        : 'Cairnlands Expedition Ready'}
                    </span>
                  </div>
                  <p className="text-xs text-[#D1D5DB]">
                    {climaxLocked
                      ? `Pursue at least ${minReq} Absalom Confirmation leads before dusk unlocks the North Gate—you have ${currentNode.maxTimeSegments} total hours before marching into the Cairnlands.`
                      : timeSegmentsUsed >= currentNode.maxTimeSegments
                      ? `All ${currentNode.maxTimeSegments} Absalom hours have elapsed—march north along the Cairnlands Causeway!`
                      : `North Gate is open! March into the Cairnlands now, or spend your final hour (${currentNode.maxTimeSegments - timeSegmentsUsed} left) on one last Absalom lead.`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={climaxLocked}
                  onClick={() => navigateToNode(currentNode.climaxNodeId)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] disabled:cursor-not-allowed text-[#11141B] text-sm font-semibold shrink-0"
                >
                  <span>{currentNode.climaxLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })()}
        </div>
      )}

      {/* ==================== NODE TYPE: MULTI-TURN CONVERSATION (VIEWPORT-FITTED CHAT) ==================== */}
      {currentNode.type === 'conversation' && (
        <div className="rounded-xl overflow-hidden bg-[#1A1F2B] border border-white/10 h-[calc(100dvh-100px)] sm:h-[calc(100dvh-124px)] min-h-[400px] flex flex-col">
          {currentNode.backdropUrl && (
            <div className="h-14 sm:h-24 relative shrink-0">
              <img src={currentNode.backdropUrl} alt={currentNode.title} referrerPolicy="no-referrer" className="w-full h-full object-cover opacity-75" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2B] via-[#1A1F2B]/55 to-transparent" />
              <div className="absolute bottom-1.5 sm:bottom-2.5 left-3 right-3">
                <div className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#E5B85C] truncate">{currentNode.location}</div>
                <h2 className="font-display text-base sm:text-xl font-bold text-[#F3F4F6] truncate">{currentNode.title}</h2>
              </div>
            </div>
          )}

          {/* Unified Conversation Chat Log (Scrolls independently inside the viewport card) */}
          <div className="flex-1 min-h-0 p-2.5 sm:p-3.5 space-y-2 overflow-y-auto border-b border-white/10">
            {convTranscript.map((entry, idx) => {
              if (entry.isNarrator) {
                return (
                  <p key={idx} className="text-xs md:text-sm text-[#B4BAC6] leading-relaxed italic px-1 pb-1 border-b border-white/5 whitespace-pre-line">
                    {entry.text}
                  </p>
                );
              }
              if (entry.isPc) {
                const speakingPc = party.find((p) => p.name === entry.speaker);
                return (
                  <div key={idx} className="flex items-start justify-end gap-2">
                    <div
                      {...(speakingPc ? longPressProps(() => buildCharacterInspect(speakingPc)) : {})}
                      className="rounded-lg bg-[#D4A24C]/12 border border-[#D4A24C]/30 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs md:text-sm text-[#F3F4F6] max-w-[85%] leading-relaxed"
                    >
                      <div className="text-[10px] uppercase tracking-wider text-[#E5B85C] font-semibold mb-0.5">
                        {entry.speaker}
                      </div>
                      {entry.text}
                    </div>
                    {speakingPc &&
                      renderAvatar(
                        speakingPc.portraitUrl,
                        speakingPc.name,
                        speakingPc.portraitColor,
                        'w-7 h-7 rounded-full ring-1 ring-[#D4A24C]/60 shrink-0 mt-0.5'
                      )}
                  </div>
                );
              }

              const npcSrc = entry.isSecret ? null : resolveNpcPortrait(entry.npcId, entry.speaker);
              return (
                <div
                  key={idx}
                  {...longPressProps(() => ({
                    title: entry.speaker,
                    subtitle: entry.speakerRole || (entry.isSecret ? 'Secret Impression' : currentNode.location),
                    accent: entry.isSecret ? 'gold' : 'blue',
                    sections: [{ heading: 'Dialogue Entry', body: entry.text }],
                  }))}
                  className={`rounded-lg p-2.5 sm:p-3 flex items-start gap-2.5 ${
                    entry.isSecret
                      ? 'bg-[#D4A24C]/10 border border-[#D4A24C]/30 text-[#E5B85C] italic'
                      : 'bg-[#11141B] border border-white/10 text-[#F3F4F6]'
                  }`}
                >
                  {!entry.isSecret &&
                    renderAvatar(
                      npcSrc,
                      entry.speaker,
                      '#3B4A66',
                      'w-9 h-9 sm:w-10 sm:h-10 rounded-full ring-1 ring-[#D4A24C]/65 shrink-0 mt-0.5'
                    )}
                  <div className="min-w-0 space-y-1 flex-1">
                    <div className="text-[11px] font-semibold text-[#E5B85C]">
                      {entry.speaker}
                      {entry.speakerRole && (
                        <span className="text-[#9CA3AF] font-normal"> · {entry.speakerRole}</span>
                      )}
                    </div>
                    <p className="text-xs md:text-sm leading-relaxed whitespace-pre-line">
                      {entry.text}
                    </p>
                    {dmMode && entry.gmDetail && (
                      <p className={`text-[11px] not-italic ${DM_DIM_TEXT_CLASS}`}>
                        <DmTag /> {entry.gmDetail}
                      </p>
                    )}
                    {entry.hubPrompt && (
                      <p className="text-xs text-[#E5B85C]/90 italic pt-0.5">{entry.hubPrompt}</p>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={convLogEndRef} />
          </div>

          {/* Pinned Bottom Decisions & PC Speaker Picker */}
          <div className="shrink-0 max-h-[48%] overflow-y-auto p-2.5 sm:p-3.5 space-y-2 bg-[#151923]">
            {(() => {
              const activeTurn = !convCompleted && convTurnId ? currentNode.turns[convTurnId] : null;
              const unaskedOptions = activeTurn
                ? activeTurn.options.filter((opt) => !askedOptionIds.includes(opt.id))
                : [];
              const remainingOptions = unaskedOptions.filter(
                (opt) => optionAvailability(opt, resolveSkillActor(opt.skill, opt.requiresTraitOrBgKeyword)) === 'open'
              );
              const gatedOptions = dmMode
                ? unaskedOptions.filter(
                    (opt) => optionAvailability(opt, resolveSkillActor(opt.skill, opt.requiresTraitOrBgKeyword)) === 'gated'
                  )
                : [];

              if (activeTurn && remainingOptions.length > 0) {
                return (
                  <>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      <span className="text-[11px] text-[#9CA3AF] shrink-0">Speaker:</span>
                      <button
                        type="button"
                        onClick={() => setSelectedPcId('auto')}
                        className={`inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          isAutoBest ? 'bg-[#D4A24C] text-[#11141B]' : 'bg-[#11141B] text-[#F3F4F6] border border-white/10'
                        }`}
                        title="Automatically pick the party member with the highest bonus for each skill check"
                      >
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span>Auto</span>
                      </button>
                      {party.map((pc) => (
                        <button
                          key={pc.id}
                          type="button"
                          {...longPressProps(() => buildCharacterInspect(pc))}
                          onClick={() => setSelectedPcId(pc.id)}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 min-h-[30px] rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                            !isAutoBest && activePc?.id === pc.id ? 'bg-[#D4A24C] text-[#11141B]' : 'bg-[#11141B] text-[#F3F4F6] border border-white/10'
                          }`}
                        >
                          {renderAvatar(pc.portraitUrl, pc.name, pc.portraitColor, 'w-4 h-4 rounded-full shrink-0')}
                          <span>{pc.name}</span>
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1.5">
                      {remainingOptions.map((opt) => {
                        const actor = resolveSkillActor(opt.skill, opt.requiresTraitOrBgKeyword);
                        const bgMatch =
                          opt.requiresTraitOrBgKeyword &&
                          actor &&
                          `${actor.background} ${actor.backgroundSummary} ${actor.personalHooks} ${actor.className}`
                            .toLowerCase()
                            .includes(opt.requiresTraitOrBgKeyword.toLowerCase());
                        const mod = opt.skill && actor ? actor.skills?.[opt.skill]?.modifier ?? 0 : 0;

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            {...longPressProps(() => ({
                              title: opt.label,
                              subtitle: `${activeTurn.speakerName}${opt.topicTag ? ` · ${opt.topicTag}` : ''}`,
                              badge: opt.skill ? formatMod(mod) : opt.concludesConversation ? 'Conclude' : 'Free',
                              accent: 'gold',
                              stats: [
                                { label: 'Speaker', value: actor?.name ?? 'Party' },
                                ...(opt.skill
                                  ? [
                                      { label: 'Skill', value: `${opt.skill} ${formatMod(mod)}` },
                                      { label: 'Target DC', value: opt.isSecret ? 'Secret' : `DC ${opt.dc ?? '—'}` },
                                      ...(opt.isSecret ? [{ label: 'True DC', value: `DC ${opt.dc ?? '—'}`, dmOnly: true }] : []),
                                    ]
                                  : [{ label: 'Check', value: 'No roll required' }]),
                              ],
                              sections: [
                                {
                                  heading: 'Dialogue Option',
                                  body: opt.skill
                                    ? opt.isSecret
                                      ? `Secret ${opt.skill} check rolled by ${actor?.name ?? 'agent'} (${formatMod(mod)}).`
                                      : `Open ${opt.skill} check (${formatMod(mod)}) against DC ${opt.dc}.`
                                    : 'Direct dialogue reply with no roll required.',
                                },
                                ...(bgMatch
                                  ? [
                                      {
                                        heading: 'Background Tie-In',
                                        body: `${actor?.name} has a personal or background connection to this topic!`,
                                      },
                                    ]
                                  : []),
                              ],
                            }))}
                            onClick={() => handleDialogueOption(currentNode, opt.id)}
                            className={`w-full text-left px-3 py-2 min-h-[38px] rounded-lg border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-1 cursor-pointer ${
                              opt.concludesConversation
                                ? 'bg-[#D4A24C]/12 hover:bg-[#D4A24C]/22 border-[#D4A24C]/55 text-[#F3F4F6]'
                                : bgMatch
                                ? 'bg-[#D4A24C]/15 border-[#D4A24C]/55 text-[#F3F4F6]'
                                : 'bg-[#11141B] hover:bg-white/5 border-white/10 text-[#F3F4F6]'
                            }`}
                          >
                            <div className="text-xs sm:text-sm font-semibold flex items-center gap-1.5 flex-wrap">
                              {opt.concludesConversation ? (
                                <ArrowRight className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />
                              ) : (
                                <MessageSquare className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" />
                              )}
                              {opt.topicTag && (
                                <span className="text-[11px] font-medium text-[#E5B85C]">
                                  {opt.topicTag} ·
                                </span>
                              )}
                              <span>{opt.label}</span>
                              {opt.choice && (
                                <span
                                  className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded bg-[#62C38E]/15 text-[#8FD9AE] text-[10px] font-bold uppercase tracking-wider"
                                  title="A role-play decision. The chronicle remembers it."
                                >
                                  <Feather className="w-2.5 h-2.5" />
                                  Choice
                                </span>
                              )}
                              {bgMatch && (
                                <span className="text-[11px] text-[#E5B85C]">· {actor?.name} Tie</span>
                              )}
                            </div>
                            {opt.skill && (
                              <span className="text-[11px] font-mono tabular-nums text-[#E5B85C] shrink-0">
                                {isAutoBest && actor ? `${actor.name} · ` : ''}
                                {opt.isSecret ? `${opt.skill} (${formatMod(mod)})` : `${opt.skill} ${formatMod(mod)} vs DC ${opt.dc}`}
                                {dmMode && opt.isSecret && (
                                  <span className={`ml-1 ${DM_DIM_TEXT_CLASS}`}>[DM: DC {opt.dc}]</span>
                                )}
                              </span>
                            )}
                          </button>
                        );
                      })}
                      {gatedOptions.map((opt) => (
                        <div
                          key={opt.id}
                          className={`${DM_DIM_CLASS} px-3 py-2 text-xs text-[#DDD6FE] flex items-start gap-1.5`}
                        >
                          <DmTag label="Locked" className="mt-[1px]" />
                          <div className="min-w-0">
                            <div className="font-semibold">{opt.label}</div>
                            <div className="text-[11px] opacity-80">{describeFlagGate(opt)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                );
              }

              return (
                <div className="flex flex-wrap justify-end gap-2">
                  {currentNode.returnNodeId && currentNode.returnNodeId !== currentNode.nextNodeId && (
                    <button
                      type="button"
                      onClick={() => navigateToNode(currentNode.returnNodeId)}
                      className="px-3.5 py-2 min-h-[38px] rounded-md bg-white/10 text-xs font-semibold text-[#F3F4F6] cursor-pointer"
                    >
                      Return to {session.nodes[currentNode.returnNodeId]?.title ?? 'Hub'}
                    </button>
                  )}
                  {currentNode.nextNodeId && (
                    <button
                      type="button"
                      onClick={() => navigateToNode(currentNode.nextNodeId!)}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-semibold cursor-pointer"
                    >
                      <span>{routeFor(currentNode.nextNodeId)?.label ?? `Proceed to ${session.nodes[currentNode.nextNodeId]?.title ?? 'Next Scene'}`}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ==================== NODE TYPE: INFLUENCE ==================== */}
      {currentNode.type === 'influence' && (
        <SceneErrorBoundary
          sceneKey={currentNode.id}
          onRecoverToHub={() => navigateToNode(currentNode.nextNodeId)}
        >
          <InfluenceSubsystem
            key={currentNode.id}
            scene={currentNode}
            party={party.map((p) => ({ ...p, heroPoints: partyHeroPoints[p.id] ?? 1 }))}
            storageKey={`${sessionProgressKey(campaign.id, session.id)}:influence:${currentNode.id}`}
            onComplete={(res) => {
              setPartyHeroPoints((prev) => ({ ...prev, ...res.heroPointsByPc }));
              addFlagsAndSeeds(res.flagsEarned, res.noticedSeeds);
              const isMajorSubsystem =
                currentNode.id.startsWith('node-s3-') ||
                currentNode.id.startsWith('node-s4-') ||
                currentNode.id.startsWith('node-s5-');
              awardXp({
                id:
                  currentNode.id === 'node-teahouse-influence'
                    ? 'xp-lead-teahouse'
                    : `xp-influence-${currentNode.id}`,
                label: `${currentNode.title} (${isMajorSubsystem ? 'Major' : 'Moderate'})`,
                xp: isMajorSubsystem ? 80 : 30,
                category: 'accomplishment',
              });
              advanceClockWithFatigue(
                currentNode.durationMinutes ?? 30,
                `Completed ${currentNode.title} (${formatDuration(currentNode.durationMinutes ?? 30)}).`
              );
              navigateToNode(currentNode.nextNodeId);
            }}
          />
        </SceneErrorBoundary>
      )}

      {/* ==================== NODE TYPE: INFILTRATION HEIST ==================== */}
      {currentNode.type === 'infiltration' && (
        <SceneErrorBoundary
          sceneKey={currentNode.id}
          onRecoverToHub={() => navigateToNode(currentNode.blownNextNodeId)}
        >
          <InfiltrationSubsystem
            key={currentNode.id}
            scene={currentNode}
            party={party.map((p) => ({ ...p, heroPoints: partyHeroPoints[p.id] ?? 1 }))}
            storageKey={`${sessionProgressKey(campaign.id, session.id)}:infil:${currentNode.id}`}
            onComplete={(res) => {
              setPartyHeroPoints((prev) => ({ ...prev, ...res.heroPointsByPc }));
              addFlagsAndSeeds(res.flagsEarned, []);
              if (res.lootEarned.length > 0) {
                let coinGain = 0;
                const drops = res.lootEarned.map((d, idx) => {
                  const gpMatch = d.name.match(/(\d+)\s*gp/i);
                  if (gpMatch) coinGain += parseInt(gpMatch[1], 10);
                  return {
                    id: `infil-loot-${Date.now()}-${idx}`,
                    ...d,
                    assignedToPcId: party[idx % Math.max(1, party.length)]?.id ?? party[0]?.id ?? '',
                  };
                });
                if (coinGain > 0) setGoldPurseGp((g) => g + coinGain);
                setLootFound((prev) => [...prev, ...drops]);
              }
              awardXp({
                id: `xp-infil-${currentNode.id}`,
                label: `${currentNode.title} (${res.clean ? 'Clean Infiltration' : 'Cover Blown'})`,
                xp: res.clean ? 100 : 60,
                category: 'accomplishment',
              });
              advanceClockWithFatigue(
                res.minutesElapsed,
                `Completed ${currentNode.title} (${formatDuration(res.minutesElapsed)}).`
              );
              navigateToNode(res.clean ? currentNode.cleanNextNodeId : currentNode.blownNextNodeId);
            }}
          />
        </SceneErrorBoundary>
      )}

      {/* ==================== NODE TYPE: CHASE ==================== */}
      {currentNode.type === 'chase' && (
        <SceneErrorBoundary
          sceneKey={currentNode.id}
          onRecoverToHub={() => navigateToNode(currentNode.nextNodeId)}
        >
          <ChaseSubsystem
            key={currentNode.id}
            scene={currentNode}
            party={party.map((p) => ({ ...p, heroPoints: partyHeroPoints[p.id] ?? 1 }))}
            storageKey={`${sessionProgressKey(campaign.id, session.id)}:chase:${currentNode.id}`}
            onComplete={(res) => {
              setPartyHeroPoints((prev) => ({ ...prev, ...res.heroPointsByPc }));
              addFlagsAndSeeds([res.flagEarned], []);
              const isMajorSubsystem =
                currentNode.id.startsWith('node-s3-') ||
                currentNode.id.startsWith('node-s4-') ||
                currentNode.id.startsWith('node-s5-');
              awardXp({
                id: `xp-chase-${currentNode.id}`,
                label: `${currentNode.title} (${isMajorSubsystem ? 'Major' : 'Moderate'})`,
                xp: isMajorSubsystem ? 80 : 30,
                category: 'accomplishment',
              });
              advanceClockWithFatigue(
                currentNode.durationMinutes ?? 10,
                `Completed ${currentNode.title} (${formatDuration(currentNode.durationMinutes ?? 10)}).`
              );
              navigateToNode(currentNode.nextNodeId);
            }}
          />
        </SceneErrorBoundary>
      )}

      {/* ==================== NODE TYPE: 24x30 FLIP-MAT COMBAT ==================== */}
      {currentNode.type === 'combat' && !showRecoveryBar && (
        <SceneErrorBoundary
          sceneKey={currentNode.id}
          onRecoverToHub={() => navigateToNode(currentNode.nextNodeId)}
        >
          <DmOnly label="Weak / Elite" className="mb-2">
            <div className="space-y-1">
              <div>GM Core templates are per creature. Changing one restarts the encounter; existing saved combat progress requires explicit discard confirmation.</div>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {currentNode.encounter.enemies.map((enemy) => {
                  const chosen = templateForCreature(enemy, creatureTemplatesByNode[currentNode.id], subtierTemplate);
                  return (
                    <label key={enemy.id} className="inline-flex items-center gap-1">
                      <span>{enemy.name} (L{enemy.level})</span>
                      {enemy.appliedTemplate ? (
                        <span className="capitalize">· {enemy.appliedTemplate} (built in)</span>
                      ) : (
                        <select
                          value={chosen}
                          onChange={(e) =>
                            setCreatureTemplatesByNode((prev) => ({
                              ...prev,
                              [currentNode.id]: { ...(prev[currentNode.id] ?? {}), [enemy.id]: e.target.value as 'none' | 'weak' | 'elite' },
                            }))
                          }
                          className="bg-[#11141B] border border-white/15 rounded px-1 py-0.5"
                        >
                          <option value="none">Normal</option>
                          <option value="weak">Weak</option>
                          <option value="elite">Elite</option>
                        </select>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          </DmOnly>
          <TacticalCombatBoard
            key={currentNode.id + ':' + JSON.stringify(Object.entries(creatureTemplatesByNode[currentNode.id] ?? {}).sort())}
            checkpointKey={sessionProgressKey(campaign.id,session.id)+':combat:'+encodeURIComponent(currentNode.id)+':v'+(session.schemaVersion??0)}
            encounter={{ ...currentNode.encounter, creatureTemplates: creatureTemplatesByNode[currentNode.id] }}
            reviewedInitiativeAuthority={campaignInitiativeAuthority(campaign,party)}
            restrictedSpellAuthority={restrictedAuthority.authority}
            party={party.map((p) => {
              const usedNames = [...(consumablesUsedByPc[p.id] ?? [])];
              const lootConsumables = lootFound
                .filter((l) => l.assignedToPcId === p.id)
                .map((l) => l.equipmentSourceId ? null : matchLootToConsumable(l.name, l.id))
                .filter((c): c is ConsumableItem => Boolean(c));
              const combinedConsumables: ConsumableItem[] = [
                ...(p.consumables ?? []),
                ...(purchasedConsumablesByPc[p.id] ?? []),
                ...lootConsumables,
              ].map((ci) => {
                let alreadyUsed = ci.usedThisSession;
                for (let u = usedNames.length - 1; u >= 0; u--) {
                  if (usedNames[u] === ci.name && alreadyUsed < ci.quantity) {
                    alreadyUsed += 1;
                    usedNames.splice(u, 1);
                  }
                }
                return { ...ci, usedThisSession: alreadyUsed };
              });
              return {
                ...p,
                currentHp: partyHp[p.id] ?? p.maxHp,
                focusPointsCurrent: partyFocus[p.id] ?? p.focusPointsMax,
                spellcasters: partyCasters[p.id] ?? p.spellcasters,
                daily: partyDaily[p.id],
                consumables: combinedConsumables,
                heroPoints: partyHeroPoints[p.id] ?? 1,
                persistentConditions: partyConditions[p.id] ?? [],
                battleMedicineImmuneFrom: battleMedicineImmunity[p.id] ?? [],
                shield: p.shield ? { ...p.shield, currentHp: partyShieldHp[p.id] ?? p.shield.currentHp } : undefined,
              };
            })}
            worldFlags={sessionFlags}
            subtierTemplate={subtierTemplate}
            onComplete={(payload: CombatCompletionPayload) => {
              setPartyHp((prev) => ({ ...prev, ...payload.survivingHp }));
              if (payload.spellcastersByPc) setPartyCasters((prev) => ({ ...prev, ...payload.spellcastersByPc }));
              if (payload.focusByPc) setPartyFocus((prev) => ({ ...prev, ...payload.focusByPc }));
              if (payload.dailyByPc) setPartyDaily((prev) => ({ ...prev, ...payload.dailyByPc }));
              if (payload.heroPointsByPc) setPartyHeroPoints((prev) => ({ ...prev, ...payload.heroPointsByPc }));
              if (payload.conditionsByPc) setPartyConditions((prev) => ({ ...prev, ...payload.conditionsByPc }));
              if (payload.battleMedicineImmunity) setBattleMedicineImmunity((prev) => ({ ...prev, ...payload.battleMedicineImmunity }));
              if (payload.shieldHpByPc) setPartyShieldHp((prev) => ({ ...prev, ...payload.shieldHpByPc }));
              if (payload.adjudicationNotes.length > 0) {
                setAdjudicationNotes((prev) => [...prev, ...payload.adjudicationNotes]);
              }
              for (const [pcId, items] of Object.entries(payload.consumablesUsedByPc)) {
                setConsumablesUsedByPc((prev) => ({
                  ...prev,
                  [pcId]: [...(prev[pcId] ?? []), ...items],
                }));
              }
              if (payload.victory) {
                // Conditional creatures already belong to the encounter roster.
                const extraReinforcementXp = 0;
                // XP comes from each creature's level against the party's level (after Weak/Elite adjustments).
                const partyLevel = Math.round(avgLevel);
                const creatureXpTotal = currentNode.encounter.enemies.filter((enemy) => !enemy.conditionalFlag || sessionFlags.includes(enemy.conditionalFlag) === (enemy.spawnOnlyIfFlag !== false)).reduce(
                  (sum, e) => sum + creatureXp(applySubtierTemplate(e, templateForCreature(e, creatureTemplatesByNode[currentNode.id], subtierTemplate)).level, partyLevel),
                  0
                );
                awardXp({
                  id: `xp-combat-${currentNode.id}`,
                  label: `${currentNode.encounter.title} (${currentNode.encounter.severity})`,
                  xp: (currentNode.encounter.enemies.length > 0 ? creatureXpTotal : currentNode.encounter.xpReward) + extraReinforcementXp,
                  category: 'combat',
                });
                addFlagsAndSeeds(
                  [currentNode.victoryFlag, ...(payload.completedObjectiveFlags ?? [])],
                  currentNode.noticesSeedOnVictoryId ? [currentNode.noticesSeedOnVictoryId] : []
                );
                if (payload.completedObjectiveFlags && payload.completedObjectiveFlags.length > 0) {
                  awardXp({
                    id: `xp-obj-${currentNode.id}`,
                    label: `Secondary Combat Objective (${currentNode.encounter.title})`,
                    xp: payload.completedObjectiveFlags.length * 20,
                    category: 'accomplishment',
                  });
                }
                const combinedDrops = [
                  ...(currentNode.encounter.lootDrops ?? []),
                  ...(payload.bonusObjectiveLoot ?? []),
                ];
                if (combinedDrops.length > 0) {
                  let coinGain = 0;
                  const newDrops = combinedDrops.map((d, idx) => {
                    const gpMatch = d.name.match(/(\d+)\s*gp/i);
                    if (gpMatch) coinGain += parseInt(gpMatch[1], 10);
                    return {
                      id: `drop-${Date.now()}-${idx}`,
                      ...d,
                      assignedToPcId: party[idx % Math.max(1, party.length)]?.id ?? party[0]?.id ?? '',
                    };
                  });
                  if (coinGain > 0) {
                    setGoldPurseGp((g) => g + coinGain);
                  }
                  setLootFound((prev) => [...prev, ...newDrops]);
                }
              }
              advanceClockWithFatigue(10, `Combat: ${currentNode.encounter.title} (10 min).`);
              navigateToNode(currentNode.nextNodeId);
              const nextNode = session.nodes[currentNode.nextNodeId];
              const nextRules = nextNode ? resolveNodeRestRules(nextNode) : null;
              if (
                currentNode.allowPostCombatRecovery &&
                nextNode?.type !== 'debrief' &&
                nextRules?.availability !== 'none'
              ) {
                setShowRecoveryBar(true);
              }
            }}
          />
        </SceneErrorBoundary>
      )}

      {/* ==================== NODE TYPE: DOWNTIME (NPC VIGNETTES) ==================== */}
      {currentNode.type === 'downtime' && (
        <SceneErrorBoundary sceneKey={currentNode.id} onRecoverToHub={() => navigateToNode(currentNode.nextNodeId)}>
          <DowntimeSceneView
            scene={currentNode as DowntimeScene}
            sessionNumber={session.sessionNumber}
            party={party}
            sessionFlags={sessionFlags}
            storyChoices={allKnownChoices}
            progress={downtimeProgress}
            onProgressChange={setDowntimeProgress}
            onRecordChoice={(spec, actor, source) =>
              recordStoryChoice(spec, actor, currentNode.title, source, 'downtime')
            }
            onSetFlag={(flag) => addFlagsAndSeeds([flag], [])}
            onAddNote={(note) =>
              setSessionNotes((prev) => [...prev.filter((n) => n.id !== note.id), note])
            }
            resolveNpcPortrait={resolveNpcPortrait}
            onContinue={() => navigateToNode(currentNode.nextNodeId)}
            continueLabel={
              currentNode.nextLabel ?? `Continue to ${session.nodes[currentNode.nextNodeId]?.title ?? 'Next Scene'}`
            }
          />
        </SceneErrorBoundary>
      )}

      {/* ==================== NODE TYPE: DEBRIEF & PER-CHARACTER CHANGES ==================== */}
      {currentNode.type === 'debrief' && (() => {
        const record = buildCompletedRecord(currentNode);
        const handoffText = buildChatHandoffPacket(
          {
            ...campaign,
            worldFlags: Array.from(new Set([...campaign.worldFlags, ...sessionFlags])),
            foreshadowingLedger: campaign.foreshadowingLedger.map((s) =>
              noticedSeeds.includes(s.id) ? { ...s, status: 'noticed' } : s
            ),
            choiceLog: [...(campaign.choiceLog ?? []), ...storyChoices],
            characterNotes: [...(campaign.characterNotes ?? []), ...sessionNotes, ...buildReflectionNotes()],
          },
          record
        );

        return (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/45 p-5 space-y-3">
              <div className="text-xs uppercase tracking-wider text-[#E5B85C] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Chronicle Complete · {currentNode.location}
              </div>
              <h2 className="font-display text-2xl font-bold text-[#F3F4F6]">{currentNode.title}</h2>
              <p className="text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line">{currentNode.baseSummary}</p>
              <p className="text-xs text-[#9CA3AF]">Session-length trial: {Math.round(trialActiveMs / 60000)} min active foreground time{trialTimingPartial ? ' (partial timing)' : ''} · {totalEarnedXp} earned XP · {xpLedger.filter(e => e.category === 'combat').length} completed combats · {xpLedger.filter(e => e.id.startsWith('xp-route-')).length} bypassed encounters. Time excludes background and prolonged inactivity; Lodge time is not included.</p>
            </div>

            {/* PF2e Remastered Earned XP Ledger Breakdown */}
            {xpLedger.length > 0 && (
              <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#E5B85C] flex items-center gap-1.5">
                    <Award className="w-4 h-4 shrink-0" />
                    <span>PF2e Remastered XP Earned This Session</span>
                  </h3>
                  <span className="font-mono tabular-nums text-sm font-bold text-[#62C38E]">
                    Encounter & accomplishment XP: {totalEarnedXp}; advancement: +{session.advancementXp ?? totalEarnedXp} XP per Agent
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                  {xpLedger.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded bg-[#11141B] border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-[#D1D5DB] truncate">{entry.label}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#62C38E] shrink-0">
                        +{entry.xp} XP
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Per-Character Post-Session Changes (Pathbuilder Sync Card!) */}
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 md:p-5 space-y-3">
              <button
                type="button"
                onClick={() => setShowDebriefDeltas((v) => !v)}
                className="w-full flex items-center justify-between flex-wrap gap-2 text-left"
              >
                <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                  {showDebriefDeltas ? <ChevronDown className="w-4 h-4 text-[#D4A24C]" /> : <ChevronRight className="w-4 h-4 text-[#D4A24C]" />}
                  <Shield className="w-4 h-4 text-[#D4A24C]" />
                  <span>Per-Character Summary of Changes</span>
                </h3>
                <span className="text-xs text-[#9CA3AF]">{showDebriefDeltas ? 'Collapse' : `${record.perCharacterDeltas.length} Agents`}</span>
              </button>
              {showDebriefDeltas && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {record.perCharacterDeltas.map((d) => {
                    const pcObj = party.find((p) => p.id === d.characterId);
                    const totalXpNow = (pcObj?.xp ?? 0) + d.xpGained;
                    return (
                    <div key={d.characterId} className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#F3F4F6]">{d.characterName}</span>
                        <span className="font-mono text-[#62C38E] tabular-nums">
                          +{d.xpGained} XP ({Math.min(1000, totalXpNow)}/1000) · +{d.goldGained} gp
                        </span>
                      </div>
                      {d.leveledUp && (
                        <div className="text-[#E5B85C] font-semibold">
                          Level Up Ready: Level {d.previousLevel} → Level {d.newLevel}! (Apply automatically in-app or sync via Pathbuilder)
                        </div>
                      )}
                      <div className="text-[#B4BAC6]">
                        <strong>Loot Claimed:</strong> {d.lootClaimed.length ? d.lootClaimed.join(', ') : 'None'}
                      </div>
                      <div className="text-[#B4BAC6]">
                        <strong>Consumables Expended:</strong> {d.consumablesUsed.length ? d.consumablesUsed.join(', ') : 'None'}
                      </div>
                      <div className="text-[#9CA3AF]">
                        <strong>Faction Reputation:</strong> {d.reputationChange}
                        {d.newNpcTies.length > 0 ? ` · Ties: ${d.newNpcTies.join(', ')}` : ''}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Uncovered Clues & Unvisited District Leads (Spoiler-Free) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-1.5 text-xs">
                <div className="font-semibold text-[#E5B85C] uppercase tracking-wider">Field Notes &amp; Clues</div>
                {(() => {
                  const uncovered = session.foreshadowingSeeds.filter((s) => noticedSeeds.includes(s.id));
                  if (uncovered.length === 0) {
                    return (
                      <p className="text-[#9CA3AF]">
                        Your squad completed the assignment cleanly; no unusual extra clues were logged in your field journal.
                      </p>
                    );
                  }
                  return uncovered.map((seed) => (
                    <div key={seed.id} className="text-[#D1D5DB]">
                      <strong className="text-[#62C38E]">{seed.title}</strong>
                      <p className="text-[#9CA3AF] mt-0.5">{seed.hintText}</p>
                    </div>
                  ));
                })()}
              </div>
              <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-1.5 text-xs">
                <div className="font-semibold text-[#E5B85C] uppercase tracking-wider">District Leads</div>
                <p className="text-[#9CA3AF]">
                  {record.skippedLeads.length > 0
                    ? `Unvisited today: ${record.skippedLeads.join(' · ')}.`
                    : 'Your squad visited every lead in this district.'}
                </p>
                {adjudicationNotes.length > 0 && (
                  <div className="pt-1.5 border-t border-white/10">
                    <div className="font-semibold text-[#F3F4F6] mb-1">Table Rulings:</div>
                    {adjudicationNotes.map((n, i) => (
                      <div key={i} className="text-[#9CA3AF]">• {n}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Role-Play Choices This Session */}
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#E5B85C] flex items-center gap-1.5">
                <Feather className="w-4 h-4 shrink-0" />
                <span>Choices the Chronicle Remembers</span>
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                These decisions carry into later chapters. People you helped, crossed, or confided in will remember.
              </p>
              <ChoiceChronicle records={storyChoices} emptyText="No role-play choices were made this session." />
            </div>

            {/* End-of-Session Reflection */}
            <div className="rounded-xl bg-[#1A1F2B] border border-[#62C38E]/35 p-4 space-y-3">
              <div className="space-y-1">
                <h3 className="font-display text-sm font-bold text-[#8FD9AE] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>End-of-Session Reflection</span>
                </h3>
                <p className="text-sm md:text-base text-[#F3F4F6] leading-relaxed">{reflection.question}</p>
                <p className="text-xs text-[#9CA3AF]">
                  Answer in each character's voice. Answers are saved to their journal and shape how future chapters treat them.
                </p>
                <DmOnly>
                  {reflection.reason}
                  {reflection.dmNote ? ` ${reflection.dmNote}` : ''}
                </DmOnly>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {party.map((pc) => (
                  <label key={pc.id} className="block rounded-lg bg-[#11141B] border border-white/10 p-2.5 space-y-1.5">
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#E5B85C]">
                      {renderAvatar(pc.portraitUrl, pc.name, pc.portraitColor, 'w-6 h-6 rounded-full shrink-0')}
                      {pc.name}
                    </span>
                    <textarea
                      rows={3}
                      value={reflectionAnswers[pc.id] ?? ''}
                      onChange={(e) => setReflectionAnswers((prev) => ({ ...prev, [pc.id]: e.target.value }))}
                      placeholder={`How does ${pc.name} answer?`}
                      className="w-full px-2.5 py-2 rounded-md bg-[#1A1F2B] border border-white/15 text-sm text-[#F3F4F6]"
                    />
                  </label>
                ))}
              </div>
              <p className="text-[11px] text-[#9CA3AF] tabular-nums">
                {party.filter((pc) => reflectionAnswers[pc.id]?.trim()).length} of {party.length} answered. Blank answers are skipped.
              </p>
            </div>

            {/* Continue Directly to Next Session or Return to Lodge */}
            {(() => {
              const nextSessionInfo = findNextRoadmapSessionInfo(campaign, session.sessionNumber);
              const finishPayload = () => {
                clearSessionProgress(campaign.id, session.id);
                return {
                  remainingGoldGp: goldPurseGp,
                  debriefGoldAwardPerPc: currentNode.goldAwardPerPc,
                  lootFound,
                  purchasedConsumablesByPc,
                  consumablesUsedByPc,
                  storyChoices,
                  characterNotes: [...sessionNotes, ...buildReflectionNotes()],
                };
              };

              return (
                <div className="rounded-xl bg-[#1F2636] border border-[#D4A24C]/50 p-4 space-y-3">
                  <p className="text-xs md:text-sm text-[#D1D5DB]">{currentNode.nextArcTeaser}</p>
                  <div className="flex flex-wrap gap-2.5">
                    {nextSessionInfo && !session.downtimeDays && (
                      <button
                        type="button"
                        onClick={() => {
                          const extras = finishPayload();
                          onCompleteSession(
                            record,
                            sessionFlags,
                            noticedSeeds,
                            { faction: currentNode.factionAffected, amount: currentNode.reputationAward },
                            partyHp,
                            extras,
                            { continueToNextSession: true }
                          );
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-bold transition-colors cursor-pointer"
                      >
                        <ArrowRight className="w-4 h-4" />
                        <span>
                          Continue to Session {nextSessionInfo.sessionNumber}: {nextSessionInfo.title}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const extras = finishPayload();
                        onCompleteSession(
                          record,
                          sessionFlags,
                          noticedSeeds,
                          { faction: currentNode.factionAffected, amount: currentNode.reputationAward },
                          partyHp,
                          extras
                        );
                      }}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                        nextSessionInfo
                          ? 'bg-white/10 hover:bg-white/15 border border-[#D4A24C]/45 text-[#F3F4F6]'
                          : 'bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B]'
                      }`}
                    >
                      <Compass className="w-4 h-4" />
                      <span>{session.downtimeDays ? `Record Chronicle · ${session.downtimeDays} days at the Lodge` : 'Record Chronicle & Return to Lodge'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(handoffText);
                        setCopiedHandoff(true);
                        setTimeout(() => setCopiedHandoff(false), 2500);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-xs md:text-sm font-semibold text-[#E5B85C] cursor-pointer"
                    >
                      {copiedHandoff ? <Check className="w-4 h-4 text-[#62C38E]" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedHandoff ? 'Copied Chat Handoff Packet!' : 'Copy Handoff Packet (Optional)'}</span>
                    </button>
                  </div>
                  {nextSessionInfo && (
                    <p className="text-[11px] text-[#9CA3AF]">
                      {session.downtimeDays ? `The next expedition leaves after ${session.downtimeDays} days of leave. Return to the Lodge to spend them on training, work, preparations or personal projects; you may depart without spending every day.` : `Continuing saves this chronicle and launches Session ${nextSessionInfo.sessionNumber} directly in-app. Return to the Lodge for downtime or the Rune Forge first.`}
                    </p>
                  )}
                </div>
              );
            })()}
          </div>
        );
      })()}
    </div>
  );
};
