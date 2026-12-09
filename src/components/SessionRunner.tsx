import {dialogueAttemptKey,dialogueOptionAsked,availableDialogueSpeakers} from '../lib/storyChoices';
import {companionVitality,type CompanionHpByOwner} from '../lib/campaigns/companionVitality';
import {useRestAutosave} from './useRestAutosave';
import {flushSync} from 'react-dom';
import {ordinarySideOfficeProjection,sideOfficeChoices,sideOfficeSceneId} from '../lib/campaigns/sideOfficeHazard';
import {executeCampaignHazardAttempt,resolvePendingCampaignHazard} from '../lib/campaigns/hazardInteraction';
import {sessionResumeIssue} from '../lib/campaigns/sessionResume';
import {resolveSceneRoute,sceneExitIssue,combatCompletionFlag,combatVictoryRecorded} from '../lib/campaigns/sceneRoutes';
import {hubLeadAvailable,hubSegmentsSpent} from '../lib/campaigns/hubProgress';
import {buyExpeditionSupply,refundExpeditionSupply} from '../lib/campaigns/sessionCommerce';
import {useSessionCommerce} from './useSessionCommerce';
import {canParticipate,projectSessionParty,bestChallengeActor} from '../lib/campaigns/challengeChecks';
import {campaignStorage} from '../lib/campaigns/indexedSaveStorage';
import {awardSessionMilestoneXp} from '../lib/campaigns/sessionMilestoneXp';
import { EXPLORATION_TIME, dialogueMinutes, hotspotMinutes, sceneTravel, utilityCastMinutes, remainingLeadMinutes, type LeadTimeWindow } from '../lib/campaigns/explorationTime';
import { readSessionProgressRaw,sessionProgressKey } from '../lib/campaigns/storageKeys';
import {useExplorationAttempts,pendingHazardIssue} from '../lib/campaigns/explorationAttempts';
import {chapterEntryRecovery,chapterEntryConditions} from '../lib/campaigns/chapterRecovery';
import {challengeResumeIssue,challengeHeroPointsValid} from '../lib/campaigns/challengeCheckpoint';
import {reserveChallengeCompletion} from '../lib/campaigns/challengeSettlement';
import { useSessionTrialClock } from './useSessionTrialClock';
import { canAccessSessionOutfitter, resolveCampaignNpcPortrait } from '../lib/campaigns/sessionPresentation';
import { createSessionRecoveryActions } from '../lib/campaigns/sessionRecovery';
import { buildCompletedSessionRecord, buildSessionReflectionNotes } from '../lib/campaigns/sessionDebrief';
import { buildInitialConvLog, clearSessionProgress, loadSessionProgress, type ConvLogEntry, type SavedSessionProgress, type XpLedgerEntry } from '../lib/campaigns/sessionProgress';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Shield,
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
import { buildCastOptions, slotSummary } from '../lib/spellcasting';
import { planCastResources } from '../lib/rules/integration/spellCastResources';
import { resolveSqueeze, squeezeEligibility } from '../lib/rules/exploration/squeeze';
import {createHazardSearchActions,useSessionHazardProgress} from '../lib/campaigns/hazardSearch';
import { explorationLock, resolveExplorationCheck, resolveExplorationAssurance, resolveExplorationAttempt, requiresExplorationCheck, resolveDialogueCheck, resolveDialogueNarration } from '../lib/campaignExploration';
import { familiarFocusAvailable, regainVials } from '../lib/dailyResources';
import {sessionEntryResources,reconcileSessionCasters} from '../lib/campaigns/sessionEntryResources';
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
import { merchantStock, type MerchantOffer } from '../lib/merchantStock';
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


import {restoreRestrictedSessionCasters,restrictedSpellSessionAuthority} from '../lib/rules/integration/restrictedSpellSession';
import {ENEMY_DIFFICULTIES,type EnemyDifficulty} from '../lib/rules/combat/enemyCognition';

interface SessionRunnerProps {
  settling?:boolean;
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
  onRestoreRest: () => void;
  /** Saves prepared spells and daily choices back to the roster. */
  onUpdateCharacter?: (char: CharacterSheet) => void;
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
    if(!saved){
      try {
        const existing=readSessionProgressRaw(campaignStorage,campaign.id,session.id)!==null;
        if(existing)return {ok:false as const,reason:'unreadable-session-progress'};
      } catch {return {ok:false as const,reason:'unavailable-session-storage'};}
    }
    if(saved){
      const issue=sessionResumeIssue(saved,session,party)??(!saved.sessionFlags.includes('challenge-complete:'+saved.currentNodeId)?challengeResumeIssue(sessionProgressKey(campaign.id,session.id),session.nodes[saved.currentNodeId],campaignStorage,saved):undefined);
      if(issue)return {ok:false as const,reason:issue};
    }
    try{chapterEntryRecovery(campaign,session,party);}catch{return {ok:false as const,reason:'Invalid committed recovery clock'};}
    const restored=restoreRestrictedSessionCasters(campaign,party,saved?(saved.partyCasters??{}):undefined,saved?'resume':'new-session');
    if(!restored.ok)return restored;
    const casters=Object.fromEntries(restored.party.map(p=>{
      const expected=restored.authority.get('comb-pc-'+p.id);
      const legacy=reconcileSessionCasters(p.spellcasters,saved?.partyCasters?.[p.id]);
      return [p.id,p.spellcasters.map((sc,i)=>expected?.has(i)?sc:legacy[i])];
    }));
    return {ok:true as const,saved,casters};
  });
  if(!initial.ok)return <div role="alert" className="p-6 space-y-3">
    <p>Expedition checkpoint could not be restored: {initial.reason}. Saved session progress has not been overwritten.</p>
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
  onRestoreRest,
  onUpdateCharacter,
  initialProgress: savedProgress,
  initialCasters,settling,
}: SessionRunnerReadyProps) {
  const { longPressProps } = useInspect();
  const { dmMode } = useDmMode();

  const { trialActiveMs, trialTimingPartial, resetTrialClock } = useSessionTrialClock(savedProgress);

  const [currentNodeId, setCurrentNodeId] = useState<string>(
    () => savedProgress?.currentNodeId ?? session.startNodeId
  );
  const nodeNow=useRef(currentNodeId);
  const [visitedNodes, setVisitedNodes] = useState<string[]>(
    () => savedProgress?.visitedNodes ?? [session.startNodeId]
  );
  const [visitedLeadIds, setVisitedLeadIds] = useState<string[]>(
    () => savedProgress?.visitedLeadIds ?? []
  );
  const timeSegmentsUsed=hubSegmentsSpent(session.nodes[currentNodeId],visitedLeadIds);
  const [activeLeadTime,setActiveLeadTime]=useState<LeadTimeWindow|null>(()=>savedProgress?.activeLeadTime??null);
  const [sessionFlags, setSessionFlags] = useState<string[]>(
    () => savedProgress?.sessionFlags ?? [...campaign.worldFlags]
  );
  const flagsNow=useRef(sessionFlags);
  const [noticedSeeds, setNoticedSeeds] = useState<string[]>(
    () => savedProgress?.noticedSeeds ?? []
  );
  const [adjudicationNotes, setAdjudicationNotes] = useState<string[]>(
    () => savedProgress?.adjudicationNotes ?? []
  );
  const [consumablesUsedByPc, setConsumablesUsedByPc] = useState<Record<string, string[]>>(
    () => savedProgress?.consumablesUsedByPc ?? {}
  );
  const commerce=useSessionCommerce(()=>({gold:savedProgress?.goldPurseGp??campaign.treasuryGp??STARTING_STIPEND_GP,purchases:savedProgress?.purchasedConsumablesByPc??{},loot:savedProgress?.lootFound??[]}));
  const {gold:goldPurseGp,purchases:purchasedConsumablesByPc,loot:lootFound}=commerce.state;
  const setLootFound=(value:React.SetStateAction<SavedSessionProgress['lootFound']>)=>commerce.setField('loot',value);
  const setGoldPurseGp=(value:React.SetStateAction<number>)=>commerce.setField('gold',value);
  const setPurchasedConsumablesByPc=(value:React.SetStateAction<Record<string,ConsumableItem[]>>)=>commerce.setField('purchases',value);
  const [entryResources]=useState(()=>sessionEntryResources(party,savedProgress));
  const [partyHp, setPartyHp] = useState<Record<string, number>>(entryResources.hp);
  const [partyFocus, setPartyFocus] = useState<Record<string, number>>(entryResources.focus);

  const [partyCompanionHp,setPartyCompanionHp]=useState<CompanionHpByOwner>(()=>savedProgress?.partyCompanionHp??companionVitality(party));
  const [partyCasters, setPartyCasters] = useState<Record<string, SpellcasterProfile[]>>(() =>
    initialCasters
  );
  const restrictedAuthority = useMemo(()=>restrictedSpellSessionAuthority(campaign,party.map(p=>({...p,spellcasters:partyCasters[p.id]??p.spellcasters}))),[campaign,party,partyCasters]);

  const [partyDaily, setPartyDaily] = useState<Record<string, DailyResources>>(entryResources.daily);

  const [partyHeroPoints, setPartyHeroPoints] = useState<Record<string, number>>(() => {
    const defaults = Object.fromEntries(party.map((p) => [p.id, 1]));
    return savedProgress?.partyHeroPoints ? { ...defaults, ...savedProgress.partyHeroPoints } : defaults;
  });

  const entryRecovery=chapterEntryRecovery(campaign,session,party);
  const [partyConditions, setPartyConditions] = useState<Record<string, ConditionInstance[]>>(() => {
    const defaults = chapterEntryConditions(party,entryRecovery.clock);
    return savedProgress?.partyConditions ? { ...defaults, ...savedProgress.partyConditions } : defaults;
  });
  const [battleMedicineImmunity, setBattleMedicineImmunity] = useState<Record<string, string[]>>(
    () => savedProgress?.battleMedicineImmunity ?? entryRecovery.battleMedicineImmunity
  );
  const [creatureTemplatesByNode, setCreatureTemplatesByNode] = useState<Record<string, Record<string, 'none' | 'weak' | 'elite'>>>(
    () => savedProgress?.creatureTemplatesByNode ?? {}
  );
  const [enemyDifficulty, setEnemyDifficulty] = useState<EnemyDifficulty | undefined>(() => savedProgress?.enemyDifficulty);
  const [partyShieldHp, setPartyShieldHp] = useState<Record<string, number>>(() => {
    const defaults = Object.fromEntries(party.filter((p) => p.shield).map((p) => [p.id, p.shield!.currentHp]));
    return savedProgress?.partyShieldHp ? { ...defaults, ...savedProgress.partyShieldHp } : defaults;
  });

  const [restClock, setRestClock] = useState<RestClock>(() => savedProgress?.restClock ?? entryRecovery.clock);
  const [shortRestsAtNode, setShortRestsAtNode] = useState<Record<string, number>>(
    () => savedProgress?.shortRestsAtNode ?? {}
  );
  const [dailyPrep, setDailyPrep] = useState<{ summary: string[] } | null>(savedProgress?.dailyPrep??null);
  const [confirmDailyRest, setConfirmDailyRest] = useState(false);
  const [showRecoveryBar, setShowRecoveryBar] = useState(savedProgress?.showRecoveryBar??false);
  const [recoveryLog, setRecoveryLog] = useState<string[]>([]);
  const [confirmRestart, setConfirmRestart] = useState(false);

  const [selectedPcId, setSelectedPcId] = useState<string>('auto');
  const {hotspotResults,squeezeProgress,resultsNow,squeezeNow,claimHotspot,publishSqueeze,resetExplorationAttempts}=useExplorationAttempts(savedProgress);
  const {simpleHazardStates,setSimpleHazardStates,simpleHazardReceipts,setSimpleHazardReceipts,hazardSearchRef,resetHazards}=useSessionHazardProgress(savedProgress);
  const [hazardBusy,setHazardBusy]=useState(false),[hazardMessage,setHazardMessage]=useState('');
  const hazardLock=useRef(false);
  // Secret check details are not saved.
  const [hotspotGmDetails, setHotspotGmDetails] = useState<Record<string, string>>(()=>savedProgress?.hotspotGmDetails??{});
  const [discoveredMarkerIds, setDiscoveredMarkerIds] = useState<string[]>(
    () => savedProgress?.discoveredMarkerIds ?? []
  );
  const [xpLedger, setXpLedger] = useState<XpLedgerEntry[]>(
    () => savedProgress?.xpLedger ?? []
  );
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

  const handleBuySupply=(offer:MerchantOffer,targetPcId:string)=>{
    if(!canAccessOutfitter)return;
    const stock=merchantStock(campaign.id,session.sessionNumber,Math.max(1,...party.map(p=>p.level)));
    const id='expedition-purchase-'+Date.now()+'-'+Math.random().toString(36).slice(2,9);
    const next=buyExpeditionSupply(commerce.current.current,stock,offer.id,party,targetPcId,id);
    if(!next)return;
    commerce.publish(next);
    advanceExplorationTime(EXPLORATION_TIME.purchase,'Purchase equipment or supplies');
    playSfx('click');
  };
  const handleRefundSupply=(targetPcId:string,consumableId:string)=>{
    if(!canAccessOutfitter)return;
    const next=refundExpeditionSupply(commerce.current.current,party,targetPcId,consumableId,consumablesUsedByPc[targetPcId]??[]);
    if(!next)return;
    commerce.publish(next);
    playSfx('click');
  };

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

  const [showSquadDossier, setShowSquadDossier] = useState(false);
  const [showExplorationBar, setShowExplorationBar] = useState(false);
  const [showDebriefDeltas, setShowDebriefDeltas] = useState(true);
  const [showHubLeadCards, setShowHubLeadCards] = useState(true);
  const [showSceneProse, setShowSceneProse] = useState(true);

  // Debrief Copy feedback
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [inlineDialogueResults,setInlineDialogueResults]=useState<NonNullable<SavedSessionProgress['inlineDialogueResults']>>(()=>savedProgress?.inlineDialogueResults??{});

  const autosavePayload:SavedSessionProgress={
        schemaVersion: session.schemaVersion ?? 0,partyIds:party.map(p=>p.id),dailyPrep,showRecoveryBar,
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
        partyCompanionHp,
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
        hotspotResults,hotspotGmDetails,
        squeezeProgress,
        simpleHazardStates,simpleHazardReceipts,
        inlineDialogueResults,convTurnId,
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
  const {reset:resetRestAutosave,warning:restAutosaveWarning}=useRestAutosave(campaign,session,party,savedProgress,autosavePayload,!!settling||hazardBusy||!restrictedAuthority.ok);

  const handleRestartSession = () => {
    clearSessionProgress(campaign.id, session.id);
    resetRestAutosave();
    resetTrialClock();
    const startNode = session.nodes[session.startNodeId];
    nodeNow.current=session.startNodeId;
    setCurrentNodeId(session.startNodeId);
    setVisitedNodes([session.startNodeId]);
    setVisitedLeadIds([]);
    setActiveLeadTime(null);
    flagsNow.current=[...campaign.worldFlags];setSessionFlags(flagsNow.current);
    setNoticedSeeds([]);
    setAdjudicationNotes([]);
    setConsumablesUsedByPc({});
    setLootFound([]);
    const baseline=sessionEntryResources(party);
    setPartyHp(baseline.hp);
    setPartyCompanionHp(companionVitality(party));
    setPartyFocus(baseline.focus);
    setPartyCasters(baseline.casters);
    setPartyHeroPoints(Object.fromEntries(party.map((p) => [p.id, 1])));
    setPartyConditions(chapterEntryConditions(party,entryRecovery.clock));
    setBattleMedicineImmunity(entryRecovery.battleMedicineImmunity);
    setPartyDaily(baseline.daily);
    setHotspotGmDetails({});
    setRecoveryLog([]);
    setPartyShieldHp(Object.fromEntries(party.filter((p) => p.shield).map((p) => [p.id, p.shield!.currentHp])));
    setRestClock(entryRecovery.clock);
    setShortRestsAtNode({});
    setDailyPrep(null);
    resetExplorationAttempts();
    resetHazards();
    setDiscoveredMarkerIds([]);
    setXpLedger([]);
    setGoldPurseGp(campaign.treasuryGp ?? STARTING_STIPEND_GP);
    setPurchasedConsumablesByPc({});
    setShowOutfitter(false);
    setShowXpDrawer(false);
    setConvTurnId(startNode?.type === 'conversation' ? startNode.startTurnId : null);
    setConvTranscript(startNode?.type === 'conversation' ? buildInitialConvLog(startNode) : []);
    setConvCompleted(false);
    setAskedOptionIds([]);setInlineDialogueResults({});
    setStoryChoices([]);
    setSessionNotes([]);
    setReflectionAnswers({});
    setDowntimeProgress({});
    setShowRecoveryBar(false);
    setConfirmRestart(false);
  };

  const currentNode = session.nodes[currentNodeId];
  const liveParty=projectSessionParty(party,partyHp,partyConditions);
  const isAutoBest = selectedPcId === 'auto';
  const activePc = party.find((p) => p.id === selectedPcId) ?? party[0];

  const resolveSkillActor = (skill?: SkillKey, bgKeyword?: string): CharacterSheet | undefined => {
    if (isAutoBest) {
      if (skill) return bestChallengeActor(liveParty,skill);
      if (bgKeyword) {
        const kw = bgKeyword.toLowerCase();
        const match = liveParty.filter(canParticipate).find((pc) =>
          `${pc.background} ${pc.backgroundSummary} ${pc.personalHooks} ${pc.className}`
            .toLowerCase()
            .includes(kw)
        );
        if (match) return match;
      }
      return liveParty.find(canParticipate);
    }
    return liveParty.find(pc=>pc.id===activePc?.id&&canParticipate(pc));
  };

  const dialogueSpeakers=(opt:DialogueOption)=>availableDialogueSpeakers(opt,liveParty.filter(canParticipate),askedOptionIds,[...(campaign.choiceLog??[]),...storyChoices]);
  const dialogueCheck=(opt:DialogueOption)=>resolveDialogueCheck(opt,dialogueSpeakers(opt),selectedPcId);
  const dialogueActor=(opt:DialogueOption)=>{
    if(opt.skill||opt.isSecret||opt.dc!==undefined)return dialogueCheck(opt)?.actor;
    const eligible=dialogueSpeakers(opt);
    const preferred=resolveSkillActor(undefined,opt.requiresTraitOrBgKeyword);
    return eligible.find(p=>p.id===preferred?.id)??(isAutoBest?eligible[0]:undefined);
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

  const resolveNpcPortrait = (npcId?: string, speakerName?: string) => resolveCampaignNpcPortrait(campaign, npcId, speakerName);

  const avgLevel = party.reduce((s, p) => s + p.level, 0) / Math.max(1, party.length);
  const subtierTemplate: 'none' | 'weak' | 'elite' =
    session.subtierSplit && avgLevel < session.subtierSplit
      ? 'weak'
      : session.subtierSplit && avgLevel > session.subtierSplit
      ? 'elite'
      : 'none';

  const routeFor=(targetId:string)=>resolveSceneRoute(session,currentNodeId,targetId,flagsNow.current).alternate;
  const navigateToNode = (targetId: string,authorizedLeadId?:string) => {
    if(nodeNow.current!==currentNodeId)return;
    if(sceneExitIssue(session,currentNodeId,targetId,{flags:flagsNow.current,visitedLeadIds,discoveredMarkerIds,hotspotResults:resultsNow.current,squeezeProgress:squeezeNow.current,simpleHazardStates,xpLedger},authorizedLeadId))return;
    const route=resolveSceneRoute(session,currentNodeId,targetId,flagsNow.current);
    targetId=route.targetId;
    const target=session.nodes[targetId];
    if(!target||targetId===currentNodeId)return;
    nodeNow.current=targetId;
    addFlagsAndSeeds(route.earned,[]);
    if(route.alternate){const routeXp=route.alternate.xpReward??80;if(routeXp>0)awardXp({id:'xp-route-'+route.alternate.requiresFlag,label:route.alternate.label,xp:routeXp,category:'accomplishment'});}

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
      flagsNow.current=[...new Set([...flagsNow.current,...flags])];
      setSessionFlags(flagsNow.current);
    }
    if (seeds.length > 0) {
      setNoticedSeeds((prev) => Array.from(new Set([...prev, ...seeds])));
    }
  };

  const claimCombatVictory=()=>{
    if(currentNode.type!=='combat'||nodeNow.current!==currentNode.id||combatVictoryRecorded(session.id,currentNode.id,flagsNow.current,xpLedger))return false;
    addFlagsAndSeeds([combatCompletionFlag(session.id,currentNode.id)],[]);return true;
  };
  const claimChallengeCompletion=(heroPoints:Record<string,number>,clean=false)=>{
    const flags=reserveChallengeCompletion(currentNode,nodeNow.current,flagsNow.current,clean);
    if(!flags||!challengeHeroPointsValid(heroPoints,party.map(p=>p.id),partyHeroPoints))return false;
    addFlagsAndSeeds(flags,[]);
    return true;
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
    if(opt.choice&&(opt.choice.scope==='character'?!actor||isChoiceDecided(opt.choice,allKnownChoices,actor.id):isChoiceDecided(opt.choice,allKnownChoices)))return 'decided';
    return 'open';
  };

  const handleGrantExplorationExtras = (payload: {
    flags?: string[];
    seeds?: string[];
    loot?: { name: string; gpValue: number; description: string; assignedToPcId: string };
    rewardId?:string;
  }) => {
    addFlagsAndSeeds(payload.flags ?? [], payload.seeds ?? []);
    if (payload.loot) {
      const id='map-loot-'+session.id+'-'+payload.rewardId;
      if(payload.rewardId)setLootFound(prev=>prev.some(l=>l.id===id)?prev:[...prev,{id,...payload.loot!}]);
    }
  };

  const { currentRestRules, shortRestsHere, shortRestCheck, dailyRestCheck, clockNow, advanceClockWithFatigue, handleTreatWounds, handleRepairShield, handleShortRest, handleFamiliarFocus, handleDailyRest, handleSaveDailyPrep, handleWizardSubstitution } = createSessionRecoveryActions({ party, currentNode, restClock, shortRestsAtNode, partyHp, partyFocus, partyDaily, partyConditions, partyShieldHp, partyCasters, partyCompanionHp, setRestClock, setPartyHp, setPartyCompanionHp, setPartyFocus, setPartyDaily, setPartyConditions, setPartyShieldHp, setPartyCasters, setShortRestsAtNode, setBattleMedicineImmunity, setRecoveryLog, setConfirmDailyRest, setDailyPrep, onUpdateCharacter });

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

  const {hazardSearch,handleHazardSearch}=createHazardSearchActions({currentNode,party,partyHp,partyConditions,squeezeProgress,simpleHazardStates,setSimpleHazardStates,sessionFlags,hazardSearchRef,addFlagsAndSeeds,advanceExplorationTime,roll:rollD20});

  const hazardChoices=currentNode?.type==='exploration'?sideOfficeChoices(currentNode,autosavePayload,party):[];
  const pendingHazard=!!pendingHazardIssue(simpleHazardStates);
  const adoptHazard=(progress:SavedSessionProgress)=>{
    setPartyHp(progress.partyHp);setPartyConditions(progress.partyConditions??{});
    setSimpleHazardStates(progress.simpleHazardStates??{});setSimpleHazardReceipts(progress.simpleHazardReceipts??{});
    flagsNow.current=progress.sessionFlags;setSessionFlags(progress.sessionFlags);
    setXpLedger(progress.xpLedger??[]);if(progress.restClock)setRestClock(progress.restClock);
  };
  const handleSideOfficeHazard=async(kind:'entry'|'disable'|'resume',actorId?:string)=>{
    if(hazardLock.current||currentNode?.type!=='exploration'||currentNode.id!==sideOfficeSceneId)return;
    const choice=hazardChoices.find(p=>p.id===actorId),actor=party.find(p=>p.id===actorId);
    if(kind==='resume'?!pendingHazard:!choice||!actor||pendingHazard||kind==='disable'&&!choice.disable)return;
    if(!window.confirm('Proceed with this approach without using optional defensive reactions?'))return;
    hazardLock.current=true;
    flushSync(()=>{setHazardBusy(true);setHazardMessage('');});
    try{
      const progress=loadSessionProgress(campaign.id,session);
      if(!progress||progress.currentNodeId!==currentNode.id||
         JSON.stringify(progress.partyHp)!==JSON.stringify(partyHp)||
         JSON.stringify(progress.partyConditions??{})!==JSON.stringify(partyConditions)||
         JSON.stringify(progress.simpleHazardStates??{})!==JSON.stringify(simpleHazardStates)||
         JSON.stringify(progress.sessionFlags)!==JSON.stringify(sessionFlags))throw Error('Expedition checkpoint not current; try again.');
      const random={next:Math.random};
      if(kind==='resume'){
        const result=await resolvePendingCampaignHazard(campaign.id,session,progress,party,ordinarySideOfficeProjection,random);
        adoptHazard(result.progress);setHazardMessage('The spear launcher is spent.');
      }else{
        const transactionId=crypto.randomUUID();
        // Access is the authored solo entry or safe-side socket action, not a
        // fabricated map collision. The native eligibility is checked again.
        const liveChoice=sideOfficeChoices(currentNode,progress,party).find(p=>p.id===actorId);
        if(!actor||!liveChoice||kind==='disable'&&!liveChoice.disable)throw Error('Approach unavailable');
        const request=kind==='entry'?{kind,actor,transactionId,pressureConfirmed:true,triggerSettlementReady:true}:
          {kind,actor,transactionId,authority:{accessAndToolkitReady:true,triggerSettlementReady:true}};
        const result=await executeCampaignHazardAttempt(campaign.id,session,progress,party,request,ordinarySideOfficeProjection,random,adoptHazard);
        adoptHazard(result.progress);
        const phase=result.progress.simpleHazardStates?.['hazard-s2-vaelen-spear']?.phase;
        setHazardMessage(phase==='disabled'?'The spear launcher is disabled.':phase==='spent'?'The spear launcher is spent.':'The socket remains armed; you may try again or leave.');
      }
    }catch(error){setHazardMessage(String(error));}
    finally{hazardLock.current=false;setHazardBusy(false);}
  };

  const grantHotspotLoot = (hs: ExplorationScene['hotspots'][number], pcId: string) => {
    const drops = [...(hs.lootFound ? [hs.lootFound] : []), ...(hs.additionalLootFound ?? [])];
    if (drops.length) {
      setLootFound(prev => [...prev, ...drops.map((drop, index) => ({
        ...drop, id: `hotspot-${session.id}-${currentNode.id}-${hs.id}-${index}`, assignedToPcId: pcId,
      }))]);
    }
    if (hs.goldFoundGp && hs.goldFoundGp > 0) setGoldPurseGp(gp => gp + hs.goldFoundGp!);
  };
  const handleInspectHotspot = (scene: ExplorationScene, hsId: string, useAssurance=false) => {
    if(pendingHazardIssue(simpleHazardStates))return;
    const hs = scene.hotspots.find((h) => h.id === hsId);
    const assurance = hs&&useAssurance ? resolveExplorationAssurance(hs,liveParty,selectedPcId) : undefined;
    if(useAssurance&&!assurance)return;
    const check = assurance??(hs ? resolveExplorationCheck(hs, liveParty, selectedPcId) : undefined);
    const actor = check?.actor ?? resolveSkillActor();
    if (nodeNow.current!==scene.id || !hs || hs.utilitySpell || hs.squeeze || !actor || !canParticipate(actor) || resultsNow.current[hsId] || scene.hotspots.some(h=>squeezeNow.current[h.id]?.stuck)) return;
    if(hs.animalEmpathy&&(!check||(partyHp[actor.id]??actor.currentHp)<=0))return;
    if (hs.exclusiveGroup && scene.hotspots.some((other) => other.id !== hsId && other.exclusiveGroup === hs.exclusiveGroup && resultsNow.current[other.id])) return;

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

    if(!claimHotspot(scene,hsId,resultText))return;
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

  };

  const handleSqueeze=(scene:ExplorationScene,hsId:string,pcId:string,useAssurance=false)=>{
    const hs=scene.hotspots.find(h=>h.id===hsId),pc=liveParty.find(p=>p.id===pcId);
    if(nodeNow.current!==scene.id||!hs?.squeeze||!pc||resultsNow.current[hsId]||!canParticipate(pc))return;
    if(pendingHazardIssue(simpleHazardStates)||resultsNow.current[hsId])return;
    const previous=squeezeNow.current[hsId];
    if(scene.hotspots.some(h=>h.id!==hsId&&squeezeNow.current[h.id]?.stuck)||hs.exclusiveGroup&&scene.hotspots.some(h=>h.id!==hsId&&h.exclusiveGroup===hs.exclusiveGroup&&resultsNow.current[h.id]))return;
    const eligibility=squeezeEligibility(pc,hs.squeeze);
    if(!eligibility.ok)return;
    const outcome=resolveSqueeze(pc,hs.squeeze,previous,!useAssurance&&(previous?.stuck||eligibility.requiresCheck)?rollD20():undefined,useAssurance);
    if(!outcome.ok)return;
    const roll=outcome.degree?` · Acrobatics${useAssurance?' Assurance':''} ${outcome.total} (${degreeLabel(outcome.degree)})`:'';
    const message=outcome.crossed?`${pc.name} crosses${roll}${outcome.rounds!==undefined?' in '+outcome.rounds+' round(s) (Quick Squeeze)':''}. ${hs.outcomes.success}`:outcome.stuck?`${pc.name} is stuck${roll}. Spend 1 minute to attempt to get free.`:previous?.stuck?`${pc.name} is free${roll}; the passage remains untraversed.`:`${pc.name} makes no progress${roll}.`;
    if(outcome.crossed&&!claimHotspot(scene,hsId,message))return;
    publishSqueeze(hsId,{actorId:pc.id,stuck:outcome.stuck,message});
    advanceExplorationTime(outcome.rounds!==undefined?outcome.rounds/10:outcome.minutes??0,`Squeeze: ${hs.label}`);
    if(!outcome.crossed){playSfx('miss');return;}
    playSfx('hit');
    addFlagsAndSeeds(hs.setFlagOnSuccess?[hs.setFlagOnSuccess]:[],hs.noticesSeedId?[hs.noticesSeedId]:[]);
    grantHotspotLoot(hs, pc.id);

  };

  const utilityActor = (pc: CharacterSheet) => ({
    ...pc, spellcasters: partyCasters[pc.id] ?? pc.spellcasters,
    focusPointsCurrent: partyFocus[pc.id] ?? pc.focusPointsCurrent, daily: partyDaily[pc.id] ?? pc.daily,
  });
  const utilityChoices = (hs: ExplorationScene['hotspots'][number]) => {
    const spec = hs.utilitySpell;
    if (!spec || (spec.maxTargets !== undefined && party.length > spec.maxTargets)) return [];
    return liveParty.flatMap(pc => buildCastOptions(utilityActor(pc)).flatMap(option => {
      if (!canParticipate(pc) || !option.usable || !spec.names.some(name => name.toLowerCase() === option.spell.name.toLowerCase()) ||
        (option.kind === 'innate' && option.spell.innateUsesPerDay === undefined)) return [];
      const rank = option.defaultRank ?? option.spell.rank;
      if (rank < spec.minRank) return [];
      return [{ pc, option, rank }];
    }));
  };
  const handleUtilitySpell = (scene: ExplorationScene, hsId: string, pcId: string, optionKey: string, rank: number) => {
    const hs = scene.hotspots.find(h => h.id === hsId);
    if (nodeNow.current!==scene.id || !hs?.utilitySpell || resultsNow.current[hsId] || scene.hotspots.some(h=>squeezeNow.current[h.id]?.stuck) ||
      (hs.exclusiveGroup && scene.hotspots.some(other => other.id !== hsId && other.exclusiveGroup === hs.exclusiveGroup && resultsNow.current[other.id]))) return;
    const choice = utilityChoices(hs).find(c => c.pc.id === pcId && c.option.key === optionKey && c.rank === rank);
    if (!choice) return;
    const plan = planCastResources(utilityActor(choice.pc), { actorId: pcId, optionKey, rank });
    if (!plan.ok||pendingHazardIssue(simpleHazardStates)||!claimHotspot(scene,hsId,`${choice.pc.name} casts ${plan.spell.name}: ${hs.outcomes.success}`)) return;
    if (plan.resources.spellcasters) setPartyCasters(prev => ({ ...prev, [pcId]: plan.resources.spellcasters! }));
    if (plan.resources.focusPointsCurrent !== undefined) setPartyFocus(prev => ({ ...prev, [pcId]: plan.resources.focusPointsCurrent! }));
    if (plan.resources.daily) setPartyDaily(prev => ({ ...prev, [pcId]: plan.resources.daily! }));
    advanceExplorationTime(utilityCastMinutes(plan.spell,hs.utilitySpell.minutes),`Cast ${plan.spell.name}`);
    addFlagsAndSeeds(hs.setFlagOnSuccess ? [hs.setFlagOnSuccess] : [], hs.noticesSeedId ? [hs.noticesSeedId] : []);
    grantHotspotLoot(hs, pcId);

  };

  const handleSelectLead = (hub: HubScene, lead: HubLead) => {
    if(currentNode?.id!==hub.id||currentNode.type!=='hub')return;
    const authored=currentNode.leads.find(l=>l.id===lead.id);
    if(!authored||!session.nodes[authored.targetNodeId]||!hubLeadAvailable(currentNode,authored,visitedLeadIds,sessionFlags))return;
    lead=authored;
    const alreadyVisited=visitedLeadIds.includes(lead.id);
    if (!alreadyVisited) {
      setVisitedLeadIds((prev) => [...prev, lead.id]);
      const elapsed = lead.timeCostSegments * (hub.segmentMinutes ?? 60);
      if (elapsed > 0) {
        setActiveLeadTime({hubId:hub.id,leadId:lead.id,startedAtMinutes:restClock.totalMinutes,minimumMinutes:elapsed});
      }
    }
    navigateToNode(lead.targetNodeId,lead.id);
  };

  const handleDialogueOption = (scene: ConversationScene, optId: string) => {
    const turn = convTurnId ? scene.turns[convTurnId] : null;
    const opt = turn?.options.find((o) => o.id === optId);
    const actor = opt ? dialogueActor(opt) : undefined;
    if (!turn || !opt || !actor || convCompleted || currentNode?.id!==scene.id) return;
    if (dialogueOptionAsked(opt,askedOptionIds,actor.id) || optionAvailability(opt,actor)!=='open') return;

    const outcome=resolveDialogueNarration(opt,actor,dialogueSpeakers(opt),actor.id,rollD20);
    if(!outcome)return;
    const {text,succeeded,secret,gmDetail}=outcome;

    if (opt.choice) {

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
    const attempt=dialogueAttemptKey(opt,actor.id);
    setAskedOptionIds(prev=>prev.includes(attempt)?prev:[...prev,attempt]);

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

  return {ok:true as const,context:{ campaign, session, party, liveParty, onUpdateCharacter, onUpdateExplorationActivity, onCompleteSession, onExitToLodge, onRestoreRest, restAutosaveWarning, EXPLORATION_ACTIVITIES, EXPLORATION_ACTIVITY_HINTS, longPressProps, dmMode, trialActiveMs, trialTimingPartial, visitedLeadIds, timeSegmentsUsed, activeLeadTime, sessionFlags, noticedSeeds, adjudicationNotes, setAdjudicationNotes, consumablesUsedByPc, setConsumablesUsedByPc, lootFound, setLootFound, partyHp, setPartyHp, partyCompanionHp, setPartyCompanionHp, partyFocus, setPartyFocus, partyCasters, setPartyCasters, restrictedAuthority, partyDaily, setPartyDaily, partyHeroPoints, setPartyHeroPoints, partyConditions, setPartyConditions, battleMedicineImmunity, setBattleMedicineImmunity, creatureTemplatesByNode, setCreatureTemplatesByNode, enemyDifficulty, setEnemyDifficulty, partyShieldHp, setPartyShieldHp, restClock, setRestClock, dailyPrep, setDailyPrep, confirmDailyRest, setConfirmDailyRest, showRecoveryBar, setShowRecoveryBar, recoveryLog, confirmRestart, setConfirmRestart, selectedPcId, setSelectedPcId, hotspotResults, squeezeProgress, hazardSearch, handleHazardSearch, hazardChoices, hazardBusy, hazardMessage, pendingHazard, handleSideOfficeHazard, hotspotGmDetails, discoveredMarkerIds, xpLedger, goldPurseGp, setGoldPurseGp, purchasedConsumablesByPc, showOutfitter, setShowOutfitter, outfitterPcId, setOutfitterPcId, showXpDrawer, setShowXpDrawer, awardXp, totalEarnedXp, handleDiscoverMarker, handleBuySupply, handleRefundSupply, convTurnId, convTranscript, convCompleted, askedOptionIds, convLogEndRef, storyChoices, sessionNotes, setSessionNotes, reflectionAnswers, setReflectionAnswers, downtimeProgress, setDowntimeProgress, showSquadDossier, setShowSquadDossier, showExplorationBar, setShowExplorationBar, showDebriefDeltas, setShowDebriefDeltas, showHubLeadCards, setShowHubLeadCards, showSceneProse, setShowSceneProse, copiedHandoff, setCopiedHandoff, handleRestartSession, currentNode, isAutoBest, activePc, resolveSkillActor, dialogueCheck, dialogueActor, dialogueSpeakers, renderAvatar, resolveNpcPortrait, avgLevel, subtierTemplate, routeFor, navigateToNode, addFlagsAndSeeds, claimChallengeCompletion, claimCombatVictory, allKnownChoices, recordStoryChoice, optionAvailability, handleGrantExplorationExtras, inlineDialogueResults,setInlineDialogueResults,currentRestRules, shortRestCheck, dailyRestCheck, advanceClockWithFatigue, handleTreatWounds, handleRepairShield, handleShortRest, handleFamiliarFocus, handleDailyRest, handleSaveDailyPrep, handleWizardSubstitution, advanceExplorationTime, previewTravel, waitInScene, handleInspectHotspot, handleSqueeze, utilityChoices, handleUtilitySpell, handleSelectLead, handleDialogueOption, reflection, buildReflectionNotes, buildCompletedRecord, isCombatScene, highestPartyLevel, canAccessOutfitter }};
}

export type SessionRunnerViewContext = Extract<ReturnType<typeof useSessionRunnerController>,{ok:true}>['context'];
import {SessionVitalityGate,needsSessionVitalityGate} from './SessionVitalityGate';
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
  if(props.settling)return <div role="status" className="p-6">Saving expedition state…</div>;
  if(context.hazardBusy)return <div role="status" className="p-6">Resolving side-office approach…</div>;
  if(context.pendingHazard)return <section className="p-6 space-y-3"><h2>Resolve the reserved hazard</h2><p>{context.hazardMessage||'The trap has triggered. Settle its response before continuing.'}</p><button type="button" onClick={()=>void context.handleSideOfficeHazard('resume')}>Resolve trap</button><button type="button" onClick={context.onRestoreRest}>Reload last rest</button></section>;
  if(needsSessionVitalityGate(context))return <SessionVitalityGate context={context}/>;
  if(context.dailyPrep)return <>{context.restAutosaveWarning&&<p role="alert">{context.restAutosaveWarning}</p>}<DailyPreparationsPanel characters={context.party.map(p=>({...p,spellcasters:context.partyCasters[p.id]??p.spellcasters,daily:context.partyDaily[p.id]??p.daily}))} mode="daily" restSummary={context.dailyPrep.summary} onSave={context.handleSaveDailyPrep} onClose={()=>context.setDailyPrep(null)}/></>;
  return (
    <div
      className={
        isCombatScene
          ? 'max-w-[1440px] mx-auto px-1.5 sm:px-4 py-1 pb-1.5 space-y-1.5'
          : 'max-w-[1440px] mx-auto px-2.5 md:px-5 py-2 pb-4 space-y-2.5'
      }
    >
      {context.restAutosaveWarning&&<p role="alert" className="text-red-400 text-xs">{context.restAutosaveWarning}</p>}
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
