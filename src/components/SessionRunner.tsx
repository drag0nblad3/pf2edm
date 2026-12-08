import {campaignStorage} from '../lib/campaigns/indexedSaveStorage';
import {awardSessionMilestoneXp} from '../lib/campaigns/sessionMilestoneXp';
import { EXPLORATION_TIME, dialogueMinutes, hotspotMinutes, sceneTravel, utilityCastMinutes, initialSessionClock, remainingLeadMinutes, type LeadTimeWindow } from '../lib/campaigns/explorationTime';
import { readSessionProgressRaw } from '../lib/campaigns/storageKeys';
import { useSessionTrialClock } from './useSessionTrialClock';
import { canAccessSessionOutfitter, resolveCampaignNpcPortrait } from '../lib/campaigns/sessionPresentation';
import { createSessionRecoveryActions } from '../lib/campaigns/sessionRecovery';
import { buildCompletedSessionRecord, buildSessionReflectionNotes } from '../lib/campaigns/sessionDebrief';
import { buildInitialConvLog, clearSessionProgress, loadSessionProgress, saveSessionProgress, type ConvLogEntry, type SavedSessionProgress, type XpLedgerEntry } from '../lib/campaigns/sessionProgress';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  battleMedicineActive,
  recordForensicMedicine,
  canTakeDailyRestNow,
  canTakeShortRestNow,
  formatClock,
  formatDuration,
  isFatiguedFromAwakeTime,
  logTreatWounds,
  newRestClock,
  nightlyRestHp,
  hillockHealingBonus,
  resolveNodeRestRules,
  takeDailyRest,
  takeShortRest,
  treatWoundsCooldown,
  wardMedicCapacity,
  treatWoundsImmunityMinutes,
} from '../lib/restTracking';
import { battleMedicineEncounterRounds, settleBattleMedicineClock } from '../lib/restTracking';
import {repairMinutes,repairAssurance} from '../lib/rules/exploration/repairFeats';
import { assuranceResult, canUseRiskySurgery, canUseNaturalMedicine } from '../lib/rules/exploration/medicineFeats';
import { buildCastOptions, refreshSlots, slotSummary } from '../lib/spellcasting';
import { planCastResources } from '../lib/rules/integration/spellCastResources';
import { resolveSqueeze, squeezeEligibility, type SqueezeProgress } from '../lib/rules/exploration/squeeze';
import type {SimpleHazardState} from '../lib/rules/exploration/hazardState';
import {hazardSearchChoices,attemptHazardSearch} from '../lib/campaigns/hazardSearch';
import { commitHotspotResult, explorationLock, resolveExplorationCheck, resolveExplorationAssurance, resolveExplorationAttempt, requiresExplorationCheck, resolveDialogueCheck, resolveDialogueAttempt } from '../lib/campaignExploration';
import { applyEncounterTerrainModifications } from '../lib/rules/combat/gridGeometry';
import { ensureDailyResources, familiarFocusAvailable, refreshDailyResources, regainVials } from '../lib/dailyResources';
import { ArchetypeItemCounters } from './ArchetypeItemCounters';
import { DailyPreparationsPanel, DailyPrepPatch } from './DailyPreparationsPanel';
import {WizardSubstitutionPanel} from './WizardSubstitutionPanel';
import {
  applySubtierTemplate,
  templateForCreature,
  chooseMedicineTier,
  creatureXp,
  degreeLabel,
  formatMod,
  formatSessionLevelLabel,
  getBestPcForSkill,
  getLevelDC,
  rollD20,
  rollFormula,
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


const STARTING_STIPEND_GP = 24;


import {campaignInitiativeAuthority} from '../lib/rules/integration/campaignGeneralAcquisitions';
import {restoreRestrictedSessionCasters,restrictedSpellSessionAuthority} from '../lib/rules/integration/restrictedSpellSession';
import {hasRestrictedSpellCandidate} from '../lib/rules/integration/restrictedSpellAuthority';
import {ENEMY_DIFFICULTIES,type EnemyDifficulty} from '../lib/rules/combat/enemyCognition';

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
  'Deception Initiative (GM)',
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
  'Deception Initiative (GM)': 'GM-approved deception at encounter start; roll Deception, without Avoid Notice benefits',
  Defend: 'Start combat Shield Raised (or Taking Cover)',
  Investigate: 'Free Round-0 Organized Play Recall Knowledge check',
  Search: 'Expose hidden ambushes, traps & enemy armament',
  'Detect Magic': 'Sense & reveal magical traits/auras at combat start',
  'Repeat a Spell': 'Sustain Shield, Anthem, Bless, or Light into R1',
  'Follow the Expert': 'Match squad Stealth/Scout lead with +1/+2 circ',
};



/** Validate saved restricted resources before mounting any auto-saving session state. */
export const SessionRunner: React.FC<SessionRunnerProps> = (props) => {
  const [initial] = useState(() => {
    const {campaign,session,party}=props;
    const saved=loadSessionProgress(campaign.id,session);
    const hasCandidate=party.some(p=>p.spellcasters.some(hasRestrictedSpellCandidate));
    if(!saved&&hasCandidate){
      try {
        const existing=readSessionProgressRaw(campaignStorage,campaign.id,session.id)!==null;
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

type SessionRunnerReadyProps = SessionRunnerProps & {
  initialProgress:SavedSessionProgress|null; initialCasters:Record<string,SpellcasterProfile[]>
};
function useSessionRunnerController({
  campaign,
  session,
  party,
  onUpdateExplorationActivity,
  onCompleteSession,
  onExitToLodge,
  onUpdateCharacter,
  initialProgress: savedProgress,
  initialCasters,
}: SessionRunnerReadyProps) {
  const { longPressProps } = useInspect();
  const { dmMode } = useDmMode();

  const { trialActiveMs, trialTimingPartial, resetTrialClock } = useSessionTrialClock(savedProgress);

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
  const [activeLeadTime,setActiveLeadTime]=useState<LeadTimeWindow|null>(()=>savedProgress?.activeLeadTime??null);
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
  const [enemyDifficulty, setEnemyDifficulty] = useState<EnemyDifficulty | undefined>(() => savedProgress?.enemyDifficulty);
  const [partyShieldHp, setPartyShieldHp] = useState<Record<string, number>>(() => {
    const defaults = Object.fromEntries(party.filter((p) => p.shield).map((p) => [p.id, p.shield!.currentHp]));
    return savedProgress?.partyShieldHp ? { ...defaults, ...savedProgress.partyShieldHp } : defaults;
  });
  // In-game time since the session began (a session starts after daily preparations)
  const [restClock, setRestClock] = useState<RestClock>(() => savedProgress?.restClock ?? initialSessionClock(session));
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
  const [squeezeProgress,setSqueezeProgress]=useState<Record<string,SqueezeProgress>>(()=>savedProgress?.squeezeProgress??{});
  const [simpleHazardStates,setSimpleHazardStates]=useState<Record<string,SimpleHazardState>>(()=>savedProgress?.simpleHazardStates??{});
  const hazardSearchRef=useRef(new Set<string>());
  // Secret check details are not saved.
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
    advanceExplorationTime(EXPLORATION_TIME.purchase,`Purchase ${item.kind==='equipment'?'equipment':'supplies'}`);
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

  // Autosave expedition progress.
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
        activeLeadTime,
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
        enemyDifficulty,
        restClock,
        shortRestsAtNode,
        hotspotResults,
        squeezeProgress,
        simpleHazardStates,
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
      saveSessionProgress(campaign.id, session, payload);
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
    activeLeadTime,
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
    enemyDifficulty,
    restClock,
    shortRestsAtNode,
    hotspotResults,
    squeezeProgress,
    simpleHazardStates,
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
    resetTrialClock();
    const startNode = session.nodes[session.startNodeId];
    setCurrentNodeId(session.startNodeId);
    setVisitedNodes([session.startNodeId]);
    setVisitedLeadIds([]);
    setTimeSegmentsUsed(0);setActiveLeadTime(null);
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
    setRestClock(initialSessionClock(session));
    setShortRestsAtNode({});
    setDailyPrep(null);
    setHotspotResults({});
    setSqueezeProgress({});
    setSimpleHazardStates({});
    hazardSearchRef.current.clear();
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

  const dialogueCheck = (opt:DialogueOption) => resolveDialogueCheck(opt,party.map(pc=>({...pc,currentHp:partyHp[pc.id]??pc.currentHp})),selectedPcId);
  const dialogueActor = (opt:DialogueOption) => opt.skill||opt.isSecret||opt.dc!==undefined?dialogueCheck(opt)?.actor:resolveSkillActor(undefined,opt.requiresTraitOrBgKeyword);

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

  const resolveNpcPortrait = (npcId?: string, speakerName?: string) => resolveCampaignNpcPortrait(campaign, npcId, speakerName);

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
    if(currentNode?.type==='exploration'&&currentNode.hotspots.some(h=>squeezeProgress[h.id]?.stuck))return;
    const alternate = routeFor(targetId);
    if (alternate && session.nodes[alternate.targetNodeId]) {
      targetId = alternate.targetNodeId;
      awardXp({ id: `xp-route-${alternate.requiresFlag}`, label: alternate.label, xp: 80, category: 'accomplishment' });
    }
    const target = session.nodes[targetId];
    if (!target || targetId===currentNodeId) return;
    if (currentNode?.type === 'exploration' && currentNode.nextNodeId === (alternate?.defaultTargetId ?? targetId)) {
      if (explorationLock(currentNode, hotspotResults, squeezeProgress)) return;
      const flags = (currentNode.derivedFlags ?? []).filter(rule => rule.requiresAll.every(flag => sessionFlags.includes(flag))).map(rule => rule.setsFlag);
      if (flags.length) addFlagsAndSeeds(flags, []);
    }

    awardSessionMilestoneXp(session,currentNodeId,currentNode,targetId,target,awardXp);

    const travel=sceneTravel(currentNode,target,visitedNodes.includes(targetId));
    if(travel.minutes>0)advanceClockWithFatigue(travel.minutes,`Travel to ${target.title} (${formatDuration(travel.minutes)}; ${travel.basis==='authored'?'authored':'estimated'}).`);
    if(activeLeadTime&&(target.id===activeLeadTime.hubId||target.type==='hub'||target.type==='debrief')){
      const remaining=remainingLeadMinutes(activeLeadTime,clockNow());
      if(remaining>0)advanceExplorationTime(remaining,'Complete reserved lead time');
      setActiveLeadTime(null);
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

  const { currentRestRules, shortRestsHere, shortRestCheck, dailyRestCheck, clockNow, advanceClockWithFatigue, handleTreatWounds, handleRepairShield, handleShortRest, handleFamiliarFocus, handleDailyRest, handleSaveDailyPrep, handleWizardSubstitution } = createSessionRecoveryActions({ party, currentNode, restClock, shortRestsAtNode, partyHp, partyFocus, partyDaily, partyConditions, partyShieldHp, partyCasters, setRestClock, setPartyHp, setPartyFocus, setPartyDaily, setPartyConditions, setPartyShieldHp, setPartyCasters, setShortRestsAtNode, setBattleMedicineImmunity, setRecoveryLog, setConfirmDailyRest, setDailyPrep, onUpdateCharacter });

  const advanceExplorationTime=(minutes:number,label:string)=>{
    if(minutes>0)advanceClockWithFatigue(minutes,`${label} (+${formatDuration(minutes)}).`);
  };
  const previewTravel=(targetId:string)=>{
    const target=session.nodes[routeFor(targetId)?.targetNodeId??targetId];
    return target?sceneTravel(currentNode,target,visitedNodes.includes(target.id)):undefined;
  };
  const waitInScene=(minutes:number)=>{
    if(!currentNode||['combat','chase','influence','infiltration','debrief'].includes(currentNode.type)||currentRestRules.availability==='none')return;
    if(![1,10,30,60].includes(minutes))return;
    advanceExplorationTime(minutes,'Wait');
  };

  const searchParty=party.map(pc=>({...pc,currentHp:partyHp[pc.id]??pc.currentHp}));
  const hazardSearch=currentNode?.type==='exploration'?hazardSearchChoices(currentNode,{states:simpleHazardStates,flags:sessionFlags},searchParty,partyConditions):undefined;
  const handleHazardSearch=(actorId:string)=>{
    if(currentNode?.type!=='exploration'||currentNode.hotspots.some(h=>squeezeProgress[h.id]?.stuck))return;
    const key=currentNode.id+':'+actorId;
    if(hazardSearchRef.current.has(key)||hazardSearchRef.current.has(currentNode.id+':found'))return;
    const attempt=attemptHazardSearch(currentNode,{states:simpleHazardStates,flags:sessionFlags},searchParty,partyConditions,actorId,rollD20);
    if(!attempt)return;
    hazardSearchRef.current.add(key);
    if(attempt.discovered)hazardSearchRef.current.add(currentNode.id+':found');
    setSimpleHazardStates(prev=>prev[attempt.placementId]&&prev[attempt.placementId].phase!=='hidden'?prev:{...prev,[attempt.placementId]:attempt.state});
    addFlagsAndSeeds([attempt.flag],[]);
    advanceExplorationTime(attempt.minutes,'Search side area');
  };

  // ---------- Exploration Node Handlers ----------
  const grantHotspotLoot = (hs: ExplorationScene['hotspots'][number], pcId: string) => {
    const drops = [...(hs.lootFound ? [hs.lootFound] : []), ...(hs.additionalLootFound ?? [])];
    if (drops.length) {
      setLootFound(prev => [...prev, ...drops.map((drop, index) => ({
        ...drop, id: `loot-${Date.now()}-${hs.id}-${index}`, assignedToPcId: pcId,
      }))]);
    }
    if (hs.goldFoundGp && hs.goldFoundGp > 0) setGoldPurseGp(gp => gp + hs.goldFoundGp!);
  };
  const handleInspectHotspot = (scene: ExplorationScene, hsId: string, useAssurance=false) => {
    const hs = scene.hotspots.find((h) => h.id === hsId);
    const assurance = hs&&useAssurance ? resolveExplorationAssurance(hs,party.map(p=>({...p,currentHp:partyHp[p.id]??p.currentHp})),selectedPcId) : undefined;
    if(useAssurance&&!assurance)return;
    const check = assurance??(hs ? resolveExplorationCheck(hs, party.map(p=>({...p,currentHp:partyHp[p.id]??p.currentHp})), selectedPcId) : undefined);
    const actor = check?.actor ?? activePc;
    if (!hs || hs.utilitySpell || hs.squeeze || !actor || (partyHp[actor.id]??actor.currentHp)<=0 || hotspotResults[hsId] || scene.hotspots.some(h=>squeezeProgress[h.id]?.stuck)) return;
    if(hs.animalEmpathy&&(!check||(partyHp[actor.id]??actor.currentHp)<=0))return;
    if (hs.exclusiveGroup && scene.hotspots.some((other) => other.id !== hsId && other.exclusiveGroup === hs.exclusiveGroup && hotspotResults[other.id])) return;

    const result=resolveExplorationAttempt(hs,check,()=>rollD20(),assurance?.fixedTotal);
    if(!result)return;
    let resultText=result.narrative;
    const succeeded=result.succeeded;
    if(check&&result.check){
      const resolved=result.check;
      if(hs.isSecret){
        const gmLine=`${actor.name} · ${check.label}: ${assurance?'Assurance '+assurance.fixedTotal+' vs DC '+check.dc+' → '+degreeLabel(resolved.degree):formatSecretRollText(resolved)}${resolved.degree==='criticalFailure'?' (finding may be misleading)':''}`;
        setHotspotGmDetails(prev=>({...prev,[hsId]:gmLine}));
      }else resultText=`${actor.name} ${assurance?'uses Assurance for':'rolled'} ${resolved.total} (${check.label} vs DC ${check.dc}, ${degreeLabel(resolved.degree)}): ${result.narrative}`;
    }

    if (succeeded) {
      if(!hs.isSecret)playSfx('hit');
      addFlagsAndSeeds(
        hs.setFlagOnSuccess ? [hs.setFlagOnSuccess] : [],
        hs.noticesSeedId ? [hs.noticesSeedId] : []
      );
      grantHotspotLoot(hs, actor.id);
    } else {
      if(!hs.isSecret)playSfx('miss');
    }

    advanceExplorationTime(hotspotMinutes(hs),`Investigate: ${hs.label}`);
    setHotspotResults(prev => commitHotspotResult(scene, prev, hs, resultText));
  };

  const handleSqueeze=(scene:ExplorationScene,hsId:string,pcId:string,useAssurance=false)=>{
    const hs=scene.hotspots.find(h=>h.id===hsId),pc=party.find(p=>p.id===pcId);
    if(!hs?.squeeze||!pc||hotspotResults[hsId]||(partyHp[pc.id]??pc.currentHp)<=0)return;
    const previous=squeezeProgress[hsId];
    if(scene.hotspots.some(h=>h.id!==hsId&&squeezeProgress[h.id]?.stuck)||hs.exclusiveGroup&&scene.hotspots.some(h=>h.id!==hsId&&h.exclusiveGroup===hs.exclusiveGroup&&hotspotResults[h.id]))return;
    const eligibility=squeezeEligibility(pc,hs.squeeze);
    if(!eligibility.ok)return;
    const outcome=resolveSqueeze(pc,hs.squeeze,previous,!useAssurance&&(previous?.stuck||eligibility.requiresCheck)?rollD20():undefined,useAssurance);
    if(!outcome.ok)return;
    const roll=outcome.degree?` · Acrobatics${useAssurance?' Assurance':''} ${outcome.total} (${degreeLabel(outcome.degree)})`:'';
    const message=outcome.crossed?`${pc.name} crosses${roll}${outcome.rounds!==undefined?' in '+outcome.rounds+' round(s) (Quick Squeeze)':''}. ${hs.outcomes.success}`:outcome.stuck?`${pc.name} is stuck${roll}. Spend 1 minute to attempt to get free.`:previous?.stuck?`${pc.name} is free${roll}; the passage remains untraversed.`:`${pc.name} makes no progress${roll}.`;
    setSqueezeProgress(old=>({...old,[hsId]:{actorId:pc.id,stuck:outcome.stuck,message}}));
    advanceExplorationTime(outcome.rounds!==undefined?outcome.rounds/10:outcome.minutes??0,`Squeeze: ${hs.label}`);
    if(!outcome.crossed){playSfx('miss');return;}
    playSfx('hit');
    addFlagsAndSeeds(hs.setFlagOnSuccess?[hs.setFlagOnSuccess]:[],hs.noticesSeedId?[hs.noticesSeedId]:[]);
    grantHotspotLoot(hs, pc.id);
    setHotspotResults(prev=>commitHotspotResult(scene,prev,hs,message));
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
    if (!hs?.utilitySpell || hotspotResults[hsId] || scene.hotspots.some(h=>squeezeProgress[h.id]?.stuck) ||
      (hs.exclusiveGroup && scene.hotspots.some(other => other.id !== hsId && other.exclusiveGroup === hs.exclusiveGroup && hotspotResults[other.id]))) return;
    const choice = utilityChoices(hs).find(c => c.pc.id === pcId && c.option.key === optionKey && c.rank === rank);
    if (!choice) return;
    const plan = planCastResources(utilityActor(choice.pc), { actorId: pcId, optionKey, rank });
    if (!plan.ok) return;
    if (plan.resources.spellcasters) setPartyCasters(prev => ({ ...prev, [pcId]: plan.resources.spellcasters! }));
    if (plan.resources.focusPointsCurrent !== undefined) setPartyFocus(prev => ({ ...prev, [pcId]: plan.resources.focusPointsCurrent! }));
    if (plan.resources.daily) setPartyDaily(prev => ({ ...prev, [pcId]: plan.resources.daily! }));
    advanceExplorationTime(utilityCastMinutes(plan.spell,hs.utilitySpell.minutes),`Cast ${plan.spell.name}`);
    addFlagsAndSeeds(hs.setFlagOnSuccess ? [hs.setFlagOnSuccess] : [], hs.noticesSeedId ? [hs.noticesSeedId] : []);
    grantHotspotLoot(hs, pcId);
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
        setActiveLeadTime({hubId:hub.id,leadId:lead.id,startedAtMinutes:restClock.totalMinutes,minimumMinutes:elapsed});
      }
    }
    navigateToNode(lead.targetNodeId);
  };

  // ---------- Multi-Turn & Multi-Topic Conversation Option ----------
  const handleDialogueOption = (scene: ConversationScene, optId: string) => {
    const turn = convTurnId ? scene.turns[convTurnId] : null;
    const opt = turn?.options.find((o) => o.id === optId);
    const actor = opt ? dialogueActor(opt) : undefined;
    if (!turn || !opt || !actor || convCompleted || currentNode?.id!==scene.id) return;
    if (askedOptionIds.includes(opt.id) || optionAvailability(opt,actor)!=='open') return;

    let text = opt.outcomes.success;
    let succeeded = true;
    const secret = Boolean(opt.isSecret);
    let gmDetail: string | undefined;

    if (opt.skill || opt.isSecret || opt.dc!==undefined) {
      const attempt=resolveDialogueAttempt(opt,party.map(pc=>({...pc,currentHp:partyHp[pc.id]??pc.currentHp})),selectedPcId,rollD20);
      if(!attempt||attempt.actor.id!==actor.id)return;
      const check=attempt.check;
      succeeded=attempt.succeeded;
      text=attempt.narrative;
      if(secret)gmDetail=`${actor.name} · ${opt.skill}: ${formatSecretRollText(check)}${check.degree==='criticalFailure'?' (impression may be misleading)':''}`;
      else text=`[${actor.name}: ${opt.skill} ${check.total} vs DC ${check.dc} → ${degreeLabel(check.degree)}] ${text}`;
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
      if(!secret)playSfx('hit');
    } else {
      if(!secret)playSfx('miss');
    }

    advanceExplorationTime(dialogueMinutes(opt),`Conversation: ${turn.speakerName}`);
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

  const buildReflectionNotes = () => buildSessionReflectionNotes(party, session, reflectionAnswers, reflection);

  const buildCompletedRecord = (debrief: DebriefScene) => buildCompletedSessionRecord({ campaign, session, party, visitedLeadIds, noticedSeeds, totalEarnedXp, lootFound, purchasedConsumablesByPc, consumablesUsedByPc, sessionFlags, trialActiveMs, trialTimingPartial, xpLedger, visitedNodes, adjudicationNotes, storyChoices, reflection }, debrief);

  if (!restrictedAuthority.ok) return {ok:false as const,element:<div role="alert" className="p-6 space-y-3"><p>Restricted spell resources are invalid: {restrictedAuthority.reason}. Session progress was not overwritten.</p><button type="button" onClick={onExitToLodge}>Return to Grand Lodge</button></div>};

  if (!currentNode) {
    return {ok:false as const,element:(
      <div className="max-w-3xl mx-auto p-6 text-center space-y-3">
        <p className="text-sm text-[#9CA3AF]">Scene node not found.</p>
        <button type="button" onClick={onExitToLodge} className="px-4 py-2 rounded-md bg-[#D4A24C] text-[#11141B] text-sm font-semibold">
          Return to Grand Lodge
        </button>
      </div>
    )};
  }

  const isCombatScene = currentNode.type === 'combat';
  const highestPartyLevel = Math.max(...party.map((p) => p.level), 1);
  const canAccessOutfitter = canAccessSessionOutfitter(campaign, session.sessionNumber, currentNode);

  return {ok:true as const,context:{ campaign, session, party, onUpdateExplorationActivity, onCompleteSession, onExitToLodge, EXPLORATION_ACTIVITIES, EXPLORATION_ACTIVITY_HINTS, longPressProps, dmMode, trialActiveMs, trialTimingPartial, visitedLeadIds, timeSegmentsUsed, activeLeadTime, sessionFlags, noticedSeeds, adjudicationNotes, setAdjudicationNotes, consumablesUsedByPc, setConsumablesUsedByPc, lootFound, setLootFound, partyHp, setPartyHp, partyFocus, setPartyFocus, partyCasters, setPartyCasters, restrictedAuthority, partyDaily, setPartyDaily, partyHeroPoints, setPartyHeroPoints, partyConditions, setPartyConditions, battleMedicineImmunity, setBattleMedicineImmunity, creatureTemplatesByNode, setCreatureTemplatesByNode, enemyDifficulty, setEnemyDifficulty, partyShieldHp, setPartyShieldHp, restClock, setRestClock, dailyPrep, setDailyPrep, confirmDailyRest, setConfirmDailyRest, showRecoveryBar, setShowRecoveryBar, recoveryLog, confirmRestart, setConfirmRestart, selectedPcId, setSelectedPcId, hotspotResults, squeezeProgress, simpleHazardStates, setSimpleHazardStates, hazardSearch, handleHazardSearch, hotspotGmDetails, discoveredMarkerIds, xpLedger, goldPurseGp, setGoldPurseGp, purchasedConsumablesByPc, showOutfitter, setShowOutfitter, outfitterPcId, setOutfitterPcId, showXpDrawer, setShowXpDrawer, awardXp, totalEarnedXp, handleDiscoverMarker, handleBuySupply, handleRefundSupply, convTurnId, convTranscript, convCompleted, askedOptionIds, convLogEndRef, storyChoices, sessionNotes, setSessionNotes, reflectionAnswers, setReflectionAnswers, downtimeProgress, setDowntimeProgress, showSquadDossier, setShowSquadDossier, showExplorationBar, setShowExplorationBar, showDebriefDeltas, setShowDebriefDeltas, showHubLeadCards, setShowHubLeadCards, showSceneProse, setShowSceneProse, copiedHandoff, setCopiedHandoff, handleRestartSession, currentNode, isAutoBest, activePc, resolveSkillActor, dialogueCheck, dialogueActor, renderAvatar, resolveNpcPortrait, avgLevel, subtierTemplate, routeFor, navigateToNode, addFlagsAndSeeds, allKnownChoices, recordStoryChoice, optionAvailability, handleGrantExplorationExtras, currentRestRules, shortRestCheck, dailyRestCheck, advanceClockWithFatigue, handleTreatWounds, handleRepairShield, handleShortRest, handleFamiliarFocus, handleDailyRest, handleSaveDailyPrep, handleWizardSubstitution, advanceExplorationTime, previewTravel, waitInScene, handleInspectHotspot, handleSqueeze, utilityChoices, handleUtilitySpell, handleSelectLead, handleDialogueOption, reflection, buildReflectionNotes, buildCompletedRecord, isCombatScene, highestPartyLevel, canAccessOutfitter }};
}

export type SessionRunnerViewContext = Extract<ReturnType<typeof useSessionRunnerController>,{ok:true}>['context'];
import { SessionContextBar } from './SessionContextBar';
import { SessionTimePanel } from './SessionTimePanel';
import { SessionXpLedger } from './SessionXpLedger';
import { SessionOutfitterView } from './SessionOutfitterView';
import { SessionRecoveryView } from './SessionRecoveryView';
import { SessionExplorationView } from './SessionExplorationView';
import { SessionHubView } from './SessionHubView';
import { SessionConversationView } from './SessionConversationView';
import { SessionChallengeViews } from './SessionChallengeViews';
import { SessionCombatView } from './SessionCombatView';
import { SessionDowntimeView } from './SessionDowntimeView';
import { SessionDebriefView } from './SessionDebriefView';

const SessionRunnerReady: React.FC<SessionRunnerReadyProps> = (props) => {
  const result = useSessionRunnerController(props);
  if(!result.ok)return result.element;
  const context=result.context;
  const { isCombatScene } = context;
  return (
    <div
      className={
        isCombatScene
          ? 'max-w-[1440px] mx-auto px-1.5 sm:px-4 py-1 pb-1.5 space-y-1.5'
          : 'max-w-[1440px] mx-auto px-2.5 md:px-5 py-2 pb-4 space-y-2.5'
      }
    >
      <SessionContextBar context={context}/>
      <SessionTimePanel context={context}/>

      <SessionXpLedger context={context}/>

      <SessionOutfitterView context={context}/>

      <SessionRecoveryView context={context}/>

      <SessionExplorationView context={context}/>

      <SessionHubView context={context}/>

      <SessionConversationView context={context}/>

      <SessionChallengeViews context={context}/>

      <SessionCombatView context={context}/>

      <SessionDowntimeView context={context}/>

      <SessionDebriefView context={context}/>
    </div>
  );
};
